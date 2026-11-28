<script>
  import { onMount } from 'svelte';
  import {
    Bookmark,
    Building2,
    Download,
    FilterX,
    MapPin,
    RefreshCw,
    Search,
    Users,
    Briefcase,
    ChevronLeft,
    ChevronRight,
    AlertCircle,
  } from '@lucide/svelte';
  import DetailPanel from './lib/DetailPanel.svelte';
  import SearchableSelect from './lib/SearchableSelect.svelte';
  import {
    exportFormasiCsv,
    extractEducationOptions,
    formatNumber,
    formatSalaryRange,
    formatTimestamp,
    matchesEducation,
  } from './lib/formatters.js';

  const PAGE_SIZE = 20;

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

  // Selection & pagination
  let selectedId = $state(null);
  let currentPage = $state(1);
  // Map of formasi_id -> { note, updated_at }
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
    const currentlyFav = Boolean(favoritesMap[id]);
    const nextFav = !currentlyFav;
    const res = await fetch(`/api/favorites/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite: nextFav }),
    });
    const payload = await res.json();
    if (res.ok && !payload.error) {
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
    }
  }

  async function saveNote(id, note) {
    const res = await fetch(`/api/favorites/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite: true, note }),
    });
    const payload = await res.json();
    if (res.ok && !payload.error && payload.item) {
      favoritesMap = {
        ...favoritesMap,
        [id]: { note: payload.item.note || '', updated_at: payload.item.updated_at },
      };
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

  onMount(() => {
    loadFavorites();
    fetchData(false);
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
    // Reset to page 1 whenever filter criteria change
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
  <!-- Navbar -->
  <header class="navbar bg-base-100 border-b border-base-300 px-4 lg:px-8 sticky top-0 z-30">
    <div class="flex-1 gap-3">
      <div class="w-9 h-9 rounded-lg bg-primary text-primary-content flex items-center justify-center font-bold">
        CP
      </div>
      <div>
        <h1 class="font-bold text-base sm:text-lg leading-tight">Dashboard Formasi CASN Nasional 2026</h1>
        <p class="text-xs text-base-content/60">
          Sumber: api-rekrutmen.bkn.go.id
          {#if fetchedAt}
            · Diperbarui {formatTimestamp(fetchedAt)} {isCached ? '(cache)' : ''}
          {/if}
        </p>
      </div>
    </div>

    <div class="flex-none flex items-center gap-2">
      <button
        type="button"
        class="btn btn-sm btn-outline"
        onclick={() => exportFormasiCsv(filteredFormasi)}
        disabled={filteredFormasi.length === 0}
      >
        <Download class="w-4 h-4" />
        <span class="hidden sm:inline">Ekspor CSV</span>
      </button>

      <button
        type="button"
        class="btn btn-sm btn-primary"
        onclick={() => fetchData(true)}
        disabled={loading || refreshing}
      >
        <RefreshCw class="w-4 h-4 {refreshing ? 'animate-spin' : ''}" />
        <span class="hidden sm:inline">{refreshing ? 'Memuat...' : 'Refresh'}</span>
      </button>
    </div>
  </header>

  <main class="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 space-y-5">
    {#if errorMsg}
      <div role="alert" class="alert alert-error">
        <AlertCircle class="w-5 h-5" />
        <span>{errorMsg}</span>
        <button type="button" class="btn btn-sm" onclick={() => fetchData(true)}>Coba lagi</button>
      </div>
    {/if}

    <!-- KPI Cards -->
    <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
        <div class="stat-figure text-primary">
          <Briefcase class="w-6 h-6" />
        </div>
        <div class="stat-title text-xs">Formasi Ditampilkan</div>
        <div class="stat-value text-2xl">{formatNumber(filteredFormasi.length)}</div>
        <div class="stat-desc">dari {formatNumber(allFormasi.length)} total</div>
      </div>

      <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
        <div class="stat-figure text-secondary">
          <Users class="w-6 h-6" />
        </div>
        <div class="stat-title text-xs">Total Kuota</div>
        <div class="stat-value text-2xl">{formatNumber(totalKuotaFiltered)}</div>
        <div class="stat-desc">kebutuhan CPNS</div>
      </div>

      <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
        <div class="stat-figure text-info">
          <Building2 class="w-6 h-6" />
        </div>
        <div class="stat-title text-xs">Instansi</div>
        <div class="stat-value text-2xl">{formatNumber(instansiOptions.length)}</div>
        <div class="stat-desc">kementerian / lembaga</div>
      </div>

      <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
        <div class="stat-figure text-warning">
          <Bookmark class="w-6 h-6" />
        </div>
        <div class="stat-title text-xs">Tersimpan</div>
        <div class="stat-value text-2xl">{formatNumber(favoriteIds.length)}</div>
        <div class="stat-desc">formasi favorit</div>
      </div>
    </section>

    <!-- Filter Bar -->
    <section class="card bg-base-100 border border-base-300 shadow-xs">
      <div class="card-body p-4 gap-3">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          <label class="input input-sm input-bordered flex items-center gap-2 lg:col-span-2 w-full">
            <Search class="w-4 h-4 text-base-content/50" />
            <input
              type="text"
              class="grow"
              placeholder="Cari jabatan, instansi, pendidikan, lokasi..."
              bind:value={searchQuery}
            />
          </label>

          <SearchableSelect
            options={instansiOptions}
            bind:value={selectedInstansi}
            placeholder={`Semua Instansi (${instansiOptions.length})`}
            searchPlaceholder="Cari instansi..."
          />

          <SearchableSelect
            options={pendidikanOptions}
            bind:value={selectedPendidikan}
            placeholder={`Semua Pendidikan (${pendidikanOptions.length})`}
            searchPlaceholder="Cari jurusan / pendidikan..."
          />

          <SearchableSelect
            options={jenisFormasiOptions}
            bind:value={selectedJenisFormasi}
            placeholder="Semua Jenis Formasi"
            searchPlaceholder="Cari jenis formasi..."
          />

          <SearchableSelect
            options={lokasiOptions}
            bind:value={selectedLokasi}
            placeholder={`Semua Lokasi (${lokasiOptions.length})`}
            searchPlaceholder="Cari lokasi..."
          />
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="btn btn-xs {onlyFavorites ? 'btn-warning' : 'btn-outline'}"
              onclick={() => (onlyFavorites = !onlyFavorites)}
            >
              <Bookmark class="w-3.5 h-3.5 {onlyFavorites ? 'fill-current' : ''}" />
              Hanya Favorit ({favoriteIds.length})
            </button>

            {#if hasActiveFilters}
              <button type="button" class="btn btn-xs btn-ghost text-error" onclick={resetFilters}>
                <FilterX class="w-3.5 h-3.5" />
                Reset Filter
              </button>
            {/if}
          </div>

          <div class="flex items-center gap-2">
            <span class="text-xs text-base-content/60">Urutkan:</span>
            <select class="select select-xs select-bordered" bind:value={sortBy}>
              <option value="kuota-desc">Kuota Terbanyak</option>
              <option value="gaji-desc">Gaji Tertinggi</option>
              <option value="jabatan-asc">Jabatan (A–Z)</option>
              <option value="instansi-asc">Instansi (A–Z)</option>
            </select>
          </div>
        </div>
      </div>
    </section>

    <!-- Master-Detail Content -->
    {#if loading}
      <div class="card bg-base-100 border border-base-300 p-12 text-center">
        <span class="loading loading-spinner loading-lg text-primary mx-auto"></span>
        <p class="mt-3 text-sm text-base-content/70">Mengambil data formasi CASN Nasional 2026...</p>
      </div>
    {:else}
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Left List -->
        <div class="lg:col-span-5 space-y-2.5">
          {#if paginatedFormasi.length === 0}
            <div class="card bg-base-100 border border-base-300 p-8 text-center space-y-2">
              <p class="font-semibold">Tidak ada formasi yang cocok</p>
              <p class="text-sm text-base-content/60">Ubah kata kunci atau reset filter yang aktif.</p>
            </div>
          {:else}
            {#each paginatedFormasi as item (item.id)}
              {@const active = selectedId === item.id}
              {@const fav = favoriteIds.includes(item.id)}
              <div
                role="button"
                tabindex="0"
                class="card bg-base-100 border transition-all cursor-pointer hover:border-primary/60 {active
                  ? 'border-primary ring-2 ring-primary/20 shadow-sm'
                  : 'border-base-300'}"
                onclick={() => (selectedId = item.id)}
                onkeydown={(e) => e.key === 'Enter' && (selectedId = item.id)}
              >
                <div class="card-body p-4 gap-2">
                  <div class="flex items-start justify-between gap-2">
                    <h3 class="font-bold text-sm leading-snug line-clamp-2">{item.nama_jabatan}</h3>
                    <button
                      type="button"
                      class="btn btn-ghost btn-xs btn-square shrink-0"
                      onclick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(item.id);
                      }}
                      aria-label="Toggle favorit"
                    >
                      <Bookmark
                        class="w-4 h-4 {fav ? 'text-warning fill-warning' : 'text-base-content/40'}"
                      />
                    </button>
                  </div>

                  <p class="text-xs font-medium text-base-content/70 line-clamp-1">
                    {item.instansi}
                  </p>

                  <div class="flex items-center gap-1.5 text-xs text-base-content/60">
                    <MapPin class="w-3.5 h-3.5 shrink-0" />
                    <span class="line-clamp-1">{item.lokasi_formasi}</span>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-base-200 text-xs">
                    <div class="flex items-center gap-1.5">
                      <span class="badge badge-xs badge-outline">{item.jenis_formasi}</span>
                      <span class="font-semibold text-primary">{formatNumber(item.jumlah)} kuota</span>
                    </div>
                    <span class="text-base-content/70 font-medium">
                      {formatSalaryRange(item.penghasilan_min, item.penghasilan_max)}
                    </span>
                  </div>
                </div>
              </div>
            {/each}

            <!-- Pagination -->
            {#if totalPages > 1}
              <div class="flex items-center justify-between pt-2">
                <span class="text-xs text-base-content/60">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <div class="join">
                  <button
                    type="button"
                    class="join-item btn btn-sm"
                    disabled={currentPage <= 1}
                    onclick={() => (currentPage = Math.max(1, currentPage - 1))}
                  >
                    <ChevronLeft class="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    class="join-item btn btn-sm"
                    disabled={currentPage >= totalPages}
                    onclick={() => (currentPage = Math.min(totalPages, currentPage + 1))}
                  >
                    <ChevronRight class="w-4 h-4" />
                  </button>
                </div>
              </div>
            {/if}
          {/if}
        </div>

        <!-- Right Detail Panel (Desktop) -->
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
    {/if}
  </main>

  <!-- Mobile Detail Modal -->
  {#if selectedItem}
    <div class="lg:hidden">
      <dialog class="modal modal-bottom sm:modal-middle" open>
        <div class="modal-box p-0 max-h-[88vh] overflow-y-auto">
          <DetailPanel
            item={selectedItem}
            isFavorite={Boolean(favoritesMap[selectedItem.id])}
            note={favoritesMap[selectedItem.id]?.note || ''}
            onToggleFavorite={toggleFavorite}
            onSaveNote={saveNote}
            onClose={() => (selectedId = null)}
          />
        </div>
        <form method="dialog" class="modal-backdrop">
          <button type="button" onclick={() => (selectedId = null)}>close</button>
        </form>
      </dialog>
    </div>
  {/if}
</div>
