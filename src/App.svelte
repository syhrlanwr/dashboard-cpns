<script>
  import { onMount } from 'svelte';
  import {
    AlertCircle,
    BarChart3,
    Briefcase,
    Calendar,
    Download,
    GitCompareArrows,
    Landmark,
    Moon,
    RefreshCw,
    Sun,
    X,
  } from '@lucide/svelte';
  import CompareModal from './lib/CompareModal.svelte';
  import DetailPanel from './lib/DetailPanel.svelte';
  import FilterBar from './lib/FilterBar.svelte';
  import FormasiList from './lib/FormasiList.svelte';
  import InstansiAnalytics from './lib/InstansiAnalytics.svelte';
  import KpiSummary from './lib/KpiSummary.svelte';
  import TahapanView from './lib/TahapanView.svelte';
  import {
    exportFormasiCsv,
    extractEducationOptions,
    formatTimestamp,
    matchesEducation,
  } from './lib/formatters.js';

  const PAGE_SIZE = 20;
  const THEME_KEY = 'casn-2026-theme';
  const FAVORITES_KEY = 'casn-2026-favorites-v1';

  let theme = $state('corporate');
  let activeView = $state('formasi');
  let allFormasi = $state([]);
  let loading = $state(true);
  let refreshing = $state(false);
  let errorMsg = $state('');
  let fetchedAt = $state(null);
  let tahapanData = $state([]);
  let tahapanLoading = $state(true);
  let tahapanError = $state('');

  // Filters
  let searchQuery = $state('');
  let selectedInstansi = $state('');
  let selectedJenisFormasi = $state('');
  let selectedPendidikan = $state('');
  let selectedLokasi = $state('');
  let userAge = $state('');
  let minSalary = $state('');
  let onlyFavorites = $state(false);
  let sortBy = $state('kuota-desc');

  // Selection, compare, mobile modal & pagination
  let selectedId = $state(null);
  let compareIds = $state([]);
  let compareModalOpen = $state(false);
  let mobileDetailOpen = $state(false);
  let mobileDialogEl = $state(null);
  let currentPage = $state(1);
  let favoritesMap = $state({});

  const favoriteIds = $derived(Object.keys(favoritesMap));

  function persistFavorites(nextMap) {
    favoritesMap = nextMap;
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(nextMap));
    } catch {
      errorMsg = 'Gagal menyimpan ke penyimpanan browser.';
    }
  }

  function loadFavorites() {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        favoritesMap = parsed;
      }
    } catch {
      favoritesMap = {};
    }
  }

  function toggleFavorite(id) {
    if (favoritesMap[id]) {
      const copy = { ...favoritesMap };
      delete copy[id];
      persistFavorites(copy);
    } else {
      persistFavorites({
        ...favoritesMap,
        [id]: { note: '', updated_at: Date.now() },
      });
    }
  }

  function saveNote(id, note) {
    persistFavorites({
      ...favoritesMap,
      [id]: { note: String(note || ''), updated_at: Date.now() },
    });
  }

  function exportFavoritesBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: favoritesMap,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `favorit-casn-2026-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function importFavoritesBackup(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      errorMsg = 'Ukuran file backup terlalu besar (maksimal 2 MB).';
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = parsed?.favorites;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        throw new Error('Format file backup tidak valid.');
      }
      const merged = { ...favoritesMap };
      for (const [id, entry] of Object.entries(incoming)) {
        if (id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
        if (entry && typeof entry === 'object') {
          merged[id] = {
            note: typeof entry.note === 'string' ? entry.note : '',
            updated_at: Number(entry.updated_at) || Date.now(),
          };
        }
      }
      persistFavorites(merged);
      errorMsg = '';
    } catch (err) {
      errorMsg = err?.message || 'Gagal membaca file backup.';
    }
  }

  async function fetchData(forceRefresh = false) {
    if (forceRefresh) {
      refreshing = true;
    } else {
      loading = true;
      tahapanLoading = true;
    }
    errorMsg = '';
    tahapanError = '';

    const suffix = forceRefresh ? '?refresh=1' : '';
    const [formasiRes, tahapanRes] = await Promise.allSettled([
      fetch(`/api/formasi${suffix}`).then(async (res) => {
        const payload = await res.json();
        if (!res.ok || payload.error) {
          throw new Error(payload.message || `HTTP ${res.status}`);
        }
        return payload;
      }),
      fetch(`/api/tahapan${suffix}`).then(async (res) => {
        const payload = await res.json();
        if (!res.ok || payload.error) {
          throw new Error(payload.message || `HTTP ${res.status}`);
        }
        return payload;
      }),
    ]);

    if (formasiRes.status === 'fulfilled') {
      const payload = formasiRes.value;
      allFormasi = (payload.data || []).map((item) => ({
        ...item,
        _searchText: [
          item.nama_jabatan,
          item.instansi,
          item.lokasi_formasi,
          item.nama_pendidikan,
          item.jabatan_kode,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase(),
      }));
      fetchedAt = payload.fetchedAt || Date.now();
      if (!selectedId && allFormasi.length > 0) {
        selectedId = allFormasi[0].id;
      }
    } else {
      errorMsg = formasiRes.reason?.message || 'Gagal memuat data formasi.';
    }

    if (tahapanRes.status === 'fulfilled') {
      tahapanData = tahapanRes.value.data || [];
    } else {
      tahapanError = tahapanRes.reason?.message || 'Gagal memuat jadwal seleksi.';
    }

    loading = false;
    tahapanLoading = false;
    refreshing = false;
  }

  function handleSelectFormasi(id) {
    selectedId = id;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      mobileDetailOpen = true;
    }
  }

  function applyTheme(nextTheme) {
    theme = nextTheme;
    document.documentElement.setAttribute('data-theme', nextTheme);
    try {
      localStorage.setItem(THEME_KEY, nextTheme);
    } catch {
      // Ignore storage errors
    }
  }

  onMount(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark' || savedTheme === 'corporate') {
        applyTheme(savedTheme);
      }
    } catch {
      // Ignore storage errors
    }
    loadFavorites();
    fetchData(false);
  });

  $effect(() => {
    if (!mobileDialogEl) return;
    if (mobileDetailOpen && !mobileDialogEl.open) {
      mobileDialogEl.showModal();
    } else if (!mobileDetailOpen && mobileDialogEl.open) {
      mobileDialogEl.close();
    }
  });

  const instansiOptions = $derived(
    [...new Set(allFormasi.map((x) => x.instansi).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'id')
    )
  );

  const jenisFormasiOptions = $derived(
    [...new Set(allFormasi.map((x) => x.jenis_formasi).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'id')
    )
  );

  const lokasiOptions = $derived(
    [...new Set(allFormasi.map((x) => x.lokasi_formasi).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'id')
    )
  );

  const pendidikanOptions = $derived(extractEducationOptions(allFormasi));

  const filteredFormasi = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    const favSet = new Set(favoriteIds);
    const parsedAge = userAge !== '' && userAge !== null ? Number(userAge) : null;
    const parsedMinSalary = minSalary !== '' ? Number(minSalary) : null;

    const result = allFormasi.filter((item) => {
      if (onlyFavorites && !favSet.has(item.id)) return false;
      if (selectedInstansi && item.instansi !== selectedInstansi) return false;
      if (selectedJenisFormasi && item.jenis_formasi !== selectedJenisFormasi) return false;
      if (selectedLokasi && item.lokasi_formasi !== selectedLokasi) return false;
      if (!matchesEducation(item.nama_pendidikan, selectedPendidikan)) return false;

      if (parsedAge !== null && !Number.isNaN(parsedAge)) {
        const minAge = item.usia_min ?? 0;
        const maxAge = item.usia_max ?? 100;
        if (parsedAge < minAge || parsedAge > maxAge) return false;
      }

      if (parsedMinSalary !== null && !Number.isNaN(parsedMinSalary)) {
        const maxSal = item.penghasilan_max || item.penghasilan_min || 0;
        if (maxSal < parsedMinSalary) return false;
      }

      if (q && !item._searchText.includes(q)) return false;
      return true;
    });

    return [...result].sort((a, b) => {
      if (sortBy === 'kuota-desc') return (b.jumlah || 0) - (a.jumlah || 0);
      if (sortBy === 'gaji-desc') return (b.penghasilan_max || 0) - (a.penghasilan_max || 0);
      if (sortBy === 'jabatan-asc')
        return (a.nama_jabatan || '').localeCompare(b.nama_jabatan || '', 'id');
      if (sortBy === 'instansi-asc')
        return (a.instansi || '').localeCompare(b.instansi || '', 'id');
      return 0;
    });
  });

  const totalPages = $derived(Math.max(1, Math.ceil(filteredFormasi.length / PAGE_SIZE)));

  const paginatedFormasi = $derived.by(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredFormasi.slice(start, start + PAGE_SIZE);
  });

  const selectedItem = $derived(
    filteredFormasi.find((x) => x.id === selectedId) || filteredFormasi[0] || null
  );

  const totalKuotaFiltered = $derived(
    filteredFormasi.reduce((sum, item) => sum + (Number(item.jumlah) || 0), 0)
  );

  const hasActiveFilters = $derived(
    Boolean(
      searchQuery ||
        selectedInstansi ||
        selectedJenisFormasi ||
        selectedPendidikan ||
        selectedLokasi ||
        userAge !== '' ||
        minSalary !== '' ||
        onlyFavorites
    )
  );

  const compareItems = $derived(
    compareIds.map((id) => allFormasi.find((x) => x.id === id)).filter(Boolean)
  );

  function toggleCompare(id) {
    if (compareIds.includes(id)) {
      compareIds = compareIds.filter((x) => x !== id);
    } else if (compareIds.length < 3) {
      compareIds = [...compareIds, id];
    }
  }

  function resetFilters() {
    searchQuery = '';
    selectedInstansi = '';
    selectedJenisFormasi = '';
    selectedPendidikan = '';
    selectedLokasi = '';
    userAge = '';
    minSalary = '';
    onlyFavorites = false;
    currentPage = 1;
  }

  $effect(() => {
    searchQuery;
    selectedInstansi;
    selectedJenisFormasi;
    selectedPendidikan;
    selectedLokasi;
    userAge;
    minSalary;
    onlyFavorites;
    sortBy;
    currentPage = 1;
  });
</script>

<div class="min-h-screen flex flex-col">
  <header class="sticky top-0 z-30 border-b border-base-300 bg-base-100/90 backdrop-blur-md">
    <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
      <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div
          class="w-9 h-9 sm:w-10 sm:h-10 rounded-box bg-primary text-primary-content flex items-center justify-center shrink-0 shadow-xs"
          aria-hidden="true"
        >
          <Landmark class="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
        <div class="min-w-0">
          <h1 class="font-bold text-sm sm:text-lg leading-tight truncate">
            <span class="sm:hidden">Formasi CASN 2026</span>
            <span class="hidden sm:inline">Dashboard Formasi CASN Nasional 2026</span>
          </h1>
          <p class="text-[11px] sm:text-xs text-base-content/65 truncate">
            <span class="hidden sm:inline">Data resmi SSCASN BKN</span>
            {#if fetchedAt}
              <span class="hidden sm:inline"> · </span>Diperbarui {formatTimestamp(fetchedAt)}
            {:else}
              <span class="sm:hidden">Data resmi SSCASN BKN</span>
            {/if}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          class="btn btn-sm btn-ghost btn-square"
          aria-label={theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
          onclick={() => applyTheme(theme === 'dark' ? 'corporate' : 'dark')}
        >
          {#if theme === 'dark'}
            <Sun class="w-4 h-4" aria-hidden="true" />
          {:else}
            <Moon class="w-4 h-4" aria-hidden="true" />
          {/if}
        </button>

        <button
          type="button"
          class="btn btn-sm btn-outline border-base-300"
          aria-label="Unduh data formasi"
          onclick={() => exportFormasiCsv(filteredFormasi)}
          disabled={filteredFormasi.length === 0}
        >
          <Download class="w-4 h-4" aria-hidden="true" />
          <span class="hidden sm:inline">Unduh Data</span>
        </button>

        <button
          type="button"
          class="btn btn-sm btn-primary"
          aria-label="Perbarui data formasi"
          onclick={() => fetchData(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw
            class="w-4 h-4 {refreshing ? 'animate-spin motion-reduce:animate-none' : ''}"
            aria-hidden="true"
          />
          <span class="hidden sm:inline">{refreshing ? 'Memperbarui...' : 'Perbarui'}</span>
        </button>
      </div>
    </div>
  </header>

  <main
    class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5 {compareIds.length >
    0
      ? 'pb-20'
      : ''}"
  >
    {#if errorMsg}
      <div role="alert" class="alert alert-error">
        <AlertCircle class="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>{errorMsg}</span>
        <button type="button" class="btn btn-sm" onclick={() => fetchData(true)}>Coba lagi</button>
      </div>
    {/if}

    <KpiSummary
      filteredCount={filteredFormasi.length}
      totalCount={allFormasi.length}
      totalKuota={totalKuotaFiltered}
      instansiCount={instansiOptions.length}
      favoriteCount={favoriteIds.length}
    />

    <!-- Main View Tabs -->
    <nav
      aria-label="Menu utama"
      class="bg-base-100 border border-base-300 rounded-box p-1 inline-flex items-center gap-1 w-full sm:w-auto shadow-xs"
    >
      <button
        type="button"
        class="btn btn-sm border-0 gap-1.5 flex-1 sm:flex-initial {activeView === 'formasi'
          ? 'btn-primary shadow-xs'
          : 'btn-ghost text-base-content/75 hover:text-base-content'}"
        aria-current={activeView === 'formasi' ? 'page' : undefined}
        onclick={() => (activeView = 'formasi')}
      >
        <Briefcase class="w-4 h-4" aria-hidden="true" />
        <span>Formasi</span>
      </button>
      <button
        type="button"
        class="btn btn-sm border-0 gap-1.5 flex-1 sm:flex-initial {activeView === 'instansi'
          ? 'btn-primary shadow-xs'
          : 'btn-ghost text-base-content/75 hover:text-base-content'}"
        aria-current={activeView === 'instansi' ? 'page' : undefined}
        onclick={() => (activeView = 'instansi')}
      >
        <BarChart3 class="w-4 h-4" aria-hidden="true" />
        <span>Instansi</span>
      </button>
      <button
        type="button"
        class="btn btn-sm border-0 gap-1.5 flex-1 sm:flex-initial {activeView === 'jadwal'
          ? 'btn-primary shadow-xs'
          : 'btn-ghost text-base-content/75 hover:text-base-content'}"
        aria-current={activeView === 'jadwal' ? 'page' : undefined}
        onclick={() => (activeView = 'jadwal')}
      >
        <Calendar class="w-4 h-4" aria-hidden="true" />
        <span>Jadwal</span>
      </button>
    </nav>

    {#if activeView === 'formasi'}
      <FilterBar
        bind:searchQuery
        bind:selectedInstansi
        bind:selectedPendidikan
        bind:selectedJenisFormasi
        bind:selectedLokasi
        bind:userAge
        bind:minSalary
        bind:onlyFavorites
        bind:sortBy
        {instansiOptions}
        {pendidikanOptions}
        {jenisFormasiOptions}
        {lokasiOptions}
        favoriteCount={favoriteIds.length}
        {hasActiveFilters}
        onReset={resetFilters}
        onExportBackup={exportFavoritesBackup}
        onImportBackup={importFavoritesBackup}
      />

      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-5">
          <FormasiList
            items={paginatedFormasi}
            {loading}
            {selectedId}
            {favoriteIds}
            {compareIds}
            {currentPage}
            {totalPages}
            onSelect={handleSelectFormasi}
            onToggleFavorite={toggleFavorite}
            onToggleCompare={toggleCompare}
            onPageChange={(p) => (currentPage = p)}
          />
        </div>

        <div class="hidden lg:block lg:col-span-7 lg:sticky lg:top-20">
          <DetailPanel
            item={selectedItem}
            isFavorite={selectedItem ? Boolean(favoritesMap[selectedItem.id]) : false}
            note={selectedItem ? favoritesMap[selectedItem.id]?.note || '' : ''}
            onToggleFavorite={toggleFavorite}
            onSaveNote={saveNote}
          />
        </div>
      </section>
    {:else if activeView === 'instansi'}
      <InstansiAnalytics
        items={allFormasi}
        onSelectInstansi={(inst) => {
          selectedInstansi = inst;
          activeView = 'formasi';
        }}
      />
    {:else}
      <TahapanView
        instansiList={tahapanData}
        allInstansi={instansiOptions}
        loading={tahapanLoading}
        errorMsg={tahapanError}
        onRetry={() => fetchData(true)}
      />
    {/if}
  </main>

  {#if compareIds.length > 0}
    <div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md">
      <div class="bg-base-100 border border-primary/40 shadow-lg rounded-box px-4 py-2.5 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 text-xs sm:text-sm font-medium">
          <GitCompareArrows class="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          <span>{compareIds.length}/3 formasi dipilih</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="btn btn-xs btn-ghost"
            aria-label="Bersihkan pilihan perbandingan"
            onclick={() => (compareIds = [])}
          >
            <X class="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="btn btn-sm btn-primary"
            disabled={compareIds.length < 2}
            onclick={() => (compareModalOpen = true)}
          >
            Bandingkan
          </button>
        </div>
      </div>
    </div>
  {/if}

  <CompareModal
    open={compareModalOpen}
    items={compareItems}
    onRemove={(id) => (compareIds = compareIds.filter((x) => x !== id))}
    onClose={() => (compareModalOpen = false)}
  />

  <dialog
    bind:this={mobileDialogEl}
    class="modal modal-bottom sm:modal-middle lg:hidden"
    onclose={() => (mobileDetailOpen = false)}
  >
    {#if selectedItem}
      <div class="modal-box p-0 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <DetailPanel
          item={selectedItem}
          isFavorite={Boolean(favoritesMap[selectedItem.id])}
          note={favoritesMap[selectedItem.id]?.note || ''}
          onToggleFavorite={toggleFavorite}
          onSaveNote={saveNote}
          onClose={() => (mobileDetailOpen = false)}
        />
      </div>
    {/if}
    <form method="dialog" class="modal-backdrop">
      <button type="submit">Tutup</button>
    </form>
  </dialog>
</div>
