<script>
  import { onMount } from 'svelte';
  import { AlertCircle, Download, Landmark, Moon, RefreshCw, Sun } from '@lucide/svelte';
  import DetailPanel from './lib/DetailPanel.svelte';
  import FilterBar from './lib/FilterBar.svelte';
  import FormasiList from './lib/FormasiList.svelte';
  import KpiSummary from './lib/KpiSummary.svelte';
  import {
    exportFormasiCsv,
    extractEducationOptions,
    formatTimestamp,
    matchesEducation,
  } from './lib/formatters.js';

  const PAGE_SIZE = 20;
  const THEME_KEY = 'casn-2026-theme';

  let theme = $state('corporate');
  let allFormasi = $state([]);
  let loading = $state(true);
  let refreshing = $state(false);
  let errorMsg = $state('');
  let fetchedAt = $state(null);
  let isCached = $state(false);

  // Filters
  let searchQuery = $state('');
  let selectedInstansi = $state('');
  let selectedJenisFormasi = $state('');
  let selectedPendidikan = $state('');
  let selectedLokasi = $state('');
  let onlyFavorites = $state(false);
  let sortBy = $state('kuota-desc');

  // Selection, mobile modal & pagination
  let selectedId = $state(null);
  let mobileDetailOpen = $state(false);
  let mobileDialogEl = $state(null);
  let currentPage = $state(1);
  let favoritesMap = $state({});

  const favoriteIds = $derived(Object.keys(favoritesMap));

  async function loadFavorites() {
    try {
      const res = await fetch('/api/favorites');
      const payload = await res.json();
      if (res.ok && !payload.error && Array.isArray(payload.favorites)) {
        const next = {};
        for (const fav of payload.favorites) {
          next[fav.formasi_id] = { note: fav.note || '', updated_at: fav.updated_at };
        }
        favoritesMap = next;
      }
    } catch {
      // Keep current map if offline
    }
  }

  async function toggleFavorite(id) {
    const nextFav = !favoritesMap[id];
    try {
      const res = await fetch(`/api/favorites/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: nextFav }),
      });
      const payload = await res.json();
      if (!res.ok || payload.error) {
        throw new Error(payload.message || 'Gagal memperbarui favorit.');
      }
      if (nextFav && payload.item) {
        favoritesMap = {
          ...favoritesMap,
          [id]: { note: payload.item.note || '', updated_at: payload.item.updated_at },
        };
      } else {
        const copy = { ...favoritesMap };
        delete copy[id];
        favoritesMap = copy;
      }
    } catch (err) {
      errorMsg = err?.message || 'Gagal memperbarui favorit.';
    }
  }

  async function saveNote(id, note) {
    try {
      const res = await fetch(`/api/favorites/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: true, note }),
      });
      const payload = await res.json();
      if (!res.ok || payload.error || !payload.item) {
        throw new Error(payload.message || 'Gagal menyimpan catatan.');
      }
      favoritesMap = {
        ...favoritesMap,
        [id]: { note: payload.item.note || '', updated_at: payload.item.updated_at },
      };
    } catch (err) {
      errorMsg = err?.message || 'Gagal menyimpan catatan.';
      throw err;
    }
  }

  async function fetchData(forceRefresh = false) {
    if (forceRefresh) {
      refreshing = true;
    } else {
      loading = true;
    }
    errorMsg = '';

    try {
      const res = await fetch(forceRefresh ? '/api/formasi?refresh=1' : '/api/formasi');
      const payload = await res.json();
      if (!res.ok || payload.error) {
        throw new Error(payload.message || `HTTP ${res.status}`);
      }
      allFormasi = payload.data || [];
      fetchedAt = payload.fetchedAt || Date.now();
      isCached = Boolean(payload.cached);
      if (!selectedId && allFormasi.length > 0) {
        selectedId = allFormasi[0].id;
      }
    } catch (err) {
      errorMsg = err?.message || 'Gagal memuat data formasi.';
    } finally {
      loading = false;
      refreshing = false;
    }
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

    const result = allFormasi.filter((item) => {
      if (onlyFavorites && !favSet.has(item.id)) return false;
      if (selectedInstansi && item.instansi !== selectedInstansi) return false;
      if (selectedJenisFormasi && item.jenis_formasi !== selectedJenisFormasi) return false;
      if (selectedLokasi && item.lokasi_formasi !== selectedLokasi) return false;
      if (!matchesEducation(item.nama_pendidikan, selectedPendidikan)) return false;

      if (q) {
        const haystack = [
          item.nama_jabatan,
          item.instansi,
          item.lokasi_formasi,
          item.nama_pendidikan,
          item.jabatan_kode,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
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
    filteredFormasi.find((x) => x.id === selectedId) ||
      allFormasi.find((x) => x.id === selectedId) ||
      null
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
        onlyFavorites
    )
  );

  function resetFilters() {
    searchQuery = '';
    selectedInstansi = '';
    selectedJenisFormasi = '';
    selectedPendidikan = '';
    selectedLokasi = '';
    onlyFavorites = false;
    currentPage = 1;
  }

  $effect(() => {
    searchQuery;
    selectedInstansi;
    selectedJenisFormasi;
    selectedPendidikan;
    selectedLokasi;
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
          class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0"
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

  <main class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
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

    <FilterBar
      bind:searchQuery
      bind:selectedInstansi
      bind:selectedPendidikan
      bind:selectedJenisFormasi
      bind:selectedLokasi
      bind:onlyFavorites
      bind:sortBy
      {instansiOptions}
      {pendidikanOptions}
      {jenisFormasiOptions}
      {lokasiOptions}
      favoriteCount={favoriteIds.length}
      {hasActiveFilters}
      onReset={resetFilters}
    />

    <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div class="lg:col-span-5">
        <FormasiList
          items={paginatedFormasi}
          {loading}
          {selectedId}
          {favoriteIds}
          {currentPage}
          {totalPages}
          onSelect={handleSelectFormasi}
          onToggleFavorite={toggleFavorite}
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
  </main>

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
