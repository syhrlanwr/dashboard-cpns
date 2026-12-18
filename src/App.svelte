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
  import { getPageForIndex, pickRandomItem } from './lib/random.js';
  import { readLocalCache, writeLocalCache } from './lib/cache.js';

  const PAGE_SIZE = 20;
  const THEME_KEY = 'casn-2026-theme';
  const FAVORITES_KEY = 'casn-2026-favorites-v1';

  let theme = $state('corporate');
  let activeView = $state('formasi');
  let allFormasi = $state([]);
  let loading = $state(true);
  let errorMsg = $state('');
  let fetchedAt = $state(null);
  let tahapanData = $state([]);
  let tahapanLoading = $state(true);
  let tahapanError = $state('');

  // Filters
  let searchQuery = $state('');
  let selectedInstansi = $state('');
  let selectedJabatan = $state('');
  let selectedJenisFormasi = $state('');
  let selectedPendidikan = $state('');
  let maxOtherMajors = $state('');
  let selectedLokasi = $state('');
  let userAge = $state('');
  let minSalary = $state('');
  let onlyFavorites = $state(false);
  let sortBy = $state('kuota-desc');

  // Selection, compare, mobile modal & pagination
  let selectedId = $state(null);
  let randomPickedId = $state(null);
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

  async function fetchJsonSafe(url, fallbackError) {
    const res = await fetch(url);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`${fallbackError} (HTTP ${res.status})`);
    }
    const payload = await res.json();
    if (!res.ok || payload.error) {
      throw new Error(payload.message || `HTTP ${res.status}`);
    }
    return payload;
  }

  function hydrateFormasi(rawList) {
    return (rawList || []).map((item) => ({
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
  }

  async function fetchData({ formasiCachedAt = null, tahapanCachedAt = null } = {}) {
    const hasFormasi = allFormasi.length > 0;
    const hasTahapan = tahapanData.length > 0;
    loading = !hasFormasi;
    tahapanLoading = !hasTahapan;
    errorMsg = '';
    tahapanError = '';

    const [formasiRes, tahapanRes] = await Promise.allSettled([
      fetchJsonSafe('/api/formasi', 'Server formasi sedang tidak dapat dijangkau'),
      fetchJsonSafe('/api/tahapan', 'Server jadwal sedang tidak dapat dijangkau'),
    ]);

    if (formasiRes.status === 'fulfilled') {
      const payload = formasiRes.value;
      const nextData = payload.data || [];
      const nextFetchedAt = payload.fetchedAt || Date.now();
      const shouldUpdate =
        !hasFormasi || nextFetchedAt !== formasiCachedAt || nextData.length !== allFormasi.length;

      if (shouldUpdate) {
        allFormasi = hydrateFormasi(nextData);
        fetchedAt = nextFetchedAt;
        if (!selectedId && allFormasi.length > 0) {
          selectedId = allFormasi[0].id;
        }
        void writeLocalCache('formasi', { data: nextData, fetchedAt: nextFetchedAt });
      }
    } else if (!hasFormasi) {
      errorMsg = formasiRes.reason?.message || 'Gagal memuat data formasi.';
    }

    if (tahapanRes.status === 'fulfilled') {
      const payload = tahapanRes.value;
      const nextTahapan = payload.data || [];
      const nextTahapanAt = payload.fetchedAt || Date.now();
      const shouldUpdate =
        !hasTahapan || nextTahapanAt !== tahapanCachedAt || nextTahapan.length !== tahapanData.length;

      if (shouldUpdate) {
        tahapanData = nextTahapan;
        void writeLocalCache('tahapan', { data: nextTahapan, fetchedAt: nextTahapanAt });
      }
    } else if (!hasTahapan) {
      tahapanError = tahapanRes.reason?.message || 'Gagal memuat jadwal seleksi.';
    }

    loading = false;
    tahapanLoading = false;
  }

  async function initData() {
    const [cachedFormasi, cachedTahapan] = await Promise.all([
      readLocalCache('formasi'),
      readLocalCache('tahapan'),
    ]);

    if (Array.isArray(cachedFormasi?.data) && cachedFormasi.data.length > 0) {
      allFormasi = hydrateFormasi(cachedFormasi.data);
      fetchedAt = cachedFormasi.fetchedAt || null;
      if (!selectedId && allFormasi.length > 0) {
        selectedId = allFormasi[0].id;
      }
      loading = false;
    }

    if (Array.isArray(cachedTahapan?.data) && cachedTahapan.data.length > 0) {
      tahapanData = cachedTahapan.data;
      tahapanLoading = false;
    }

    await fetchData({
      formasiCachedAt: cachedFormasi?.fetchedAt ?? null,
      tahapanCachedAt: cachedTahapan?.fetchedAt ?? null,
    });
  }

  function handleSelectFormasi(id, { isRandom = false } = {}) {
    selectedId = id;
    randomPickedId = isRandom ? id : null;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      mobileDetailOpen = true;
    }
  }

  function handleRandomPick() {
    const result = pickRandomItem(filteredFormasi);
    if (!result) return;
    currentPage = getPageForIndex(result.index, PAGE_SIZE);
    handleSelectFormasi(result.item.id, { isRandom: true });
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
    initData();
  });

  $effect(() => {
    if (!mobileDialogEl) return;
    if (mobileDetailOpen && !mobileDialogEl.open) {
      mobileDialogEl.showModal();
    } else if (!mobileDetailOpen && mobileDialogEl.open) {
      mobileDialogEl.close();
    }
  });

  function uniqueSorted(values) {
    return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
  }

  function filterByCriteria(items, omitKey = null) {
    const q = searchQuery.trim().toLowerCase();
    const favSet = new Set(favoriteIds);
    const parsedAge = userAge !== '' && userAge !== null ? Number(userAge) : null;
    const parsedMinSalary = minSalary !== '' ? Number(minSalary) : null;

    return items.filter((item) => {
      if (onlyFavorites && !favSet.has(item.id)) return false;
      if (omitKey !== 'instansi' && selectedInstansi && item.instansi !== selectedInstansi) return false;
      if (omitKey !== 'jabatan' && selectedJabatan && item.nama_jabatan !== selectedJabatan) return false;
      if (
        omitKey !== 'jenisFormasi' &&
        selectedJenisFormasi &&
        item.jenis_formasi !== selectedJenisFormasi
      ) {
        return false;
      }
      if (omitKey !== 'lokasi' && selectedLokasi && item.lokasi_formasi !== selectedLokasi) return false;
      if (
        omitKey !== 'pendidikan' &&
        !matchesEducation(item.nama_pendidikan, selectedPendidikan, maxOtherMajors)
      ) {
        return false;
      }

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
  }

  const allInstansiList = $derived(uniqueSorted(allFormasi.map((x) => x.instansi)));

  const instansiOptions = $derived(
    uniqueSorted(filterByCriteria(allFormasi, 'instansi').map((x) => x.instansi))
  );

  const jabatanOptions = $derived(
    uniqueSorted(filterByCriteria(allFormasi, 'jabatan').map((x) => x.nama_jabatan))
  );

  const jenisFormasiOptions = $derived(
    uniqueSorted(filterByCriteria(allFormasi, 'jenisFormasi').map((x) => x.jenis_formasi))
  );

  const lokasiOptions = $derived(
    uniqueSorted(filterByCriteria(allFormasi, 'lokasi').map((x) => x.lokasi_formasi))
  );

  const pendidikanOptions = $derived(
    extractEducationOptions(filterByCriteria(allFormasi, 'pendidikan'))
  );

  const filteredFormasi = $derived.by(() => {
    const result = filterByCriteria(allFormasi);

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

  $effect(() => {
    if (allFormasi.length === 0) return;
    if (selectedInstansi && !instansiOptions.includes(selectedInstansi)) selectedInstansi = '';
    if (selectedJabatan && !jabatanOptions.includes(selectedJabatan)) selectedJabatan = '';
    if (selectedJenisFormasi && !jenisFormasiOptions.includes(selectedJenisFormasi)) {
      selectedJenisFormasi = '';
    }
    if (selectedLokasi && !lokasiOptions.includes(selectedLokasi)) selectedLokasi = '';
    if (selectedPendidikan && !pendidikanOptions.includes(selectedPendidikan)) {
      selectedPendidikan = '';
    }
    if (!selectedPendidikan && maxOtherMajors !== '') {
      maxOtherMajors = '';
    }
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
        selectedJabatan ||
        selectedJenisFormasi ||
        selectedPendidikan ||
        (maxOtherMajors !== '' && maxOtherMajors !== null) ||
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
    selectedJabatan = '';
    selectedJenisFormasi = '';
    selectedPendidikan = '';
    maxOtherMajors = '';
    selectedLokasi = '';
    userAge = '';
    minSalary = '';
    onlyFavorites = false;
    currentPage = 1;
  }

  $effect(() => {
    searchQuery;
    selectedInstansi;
    selectedJabatan;
    selectedJenisFormasi;
    selectedPendidikan;
    maxOtherMajors;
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
        <a
          href="https://github.com/syhrlanwr/dashboard-cpns"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-sm btn-ghost btn-square"
          aria-label="Lihat repositori di GitHub"
          title="GitHub Repository"
        >
          <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
          </svg>
        </a>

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
        <button type="button" class="btn btn-sm" onclick={() => fetchData()}>Coba lagi</button>
      </div>
    {/if}

    <KpiSummary
      filteredCount={filteredFormasi.length}
      totalCount={allFormasi.length}
      totalKuota={totalKuotaFiltered}
      instansiCount={allInstansiList.length}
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
        bind:selectedJabatan
        bind:selectedPendidikan
        bind:maxOtherMajors
        bind:selectedJenisFormasi
        bind:selectedLokasi
        bind:userAge
        bind:minSalary
        bind:onlyFavorites
        bind:sortBy
        {instansiOptions}
        {jabatanOptions}
        {pendidikanOptions}
        {jenisFormasiOptions}
        {lokasiOptions}
        favoriteCount={favoriteIds.length}
        filteredCount={filteredFormasi.length}
        {hasActiveFilters}
        onReset={resetFilters}
        onRandomPick={handleRandomPick}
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
            isRandomPick={Boolean(selectedItem && selectedItem.id === randomPickedId)}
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
        allInstansi={allInstansiList}
        loading={tahapanLoading}
        errorMsg={tahapanError}
        onRetry={() => fetchData()}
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
          isRandomPick={Boolean(selectedItem && selectedItem.id === randomPickedId)}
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
