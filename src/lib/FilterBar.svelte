<script>
  import { Bookmark, FilterX, Search, SlidersHorizontal } from '@lucide/svelte';
  import SearchableSelect from './SearchableSelect.svelte';

  let {
    searchQuery = $bindable(''),
    selectedInstansi = $bindable(''),
    selectedPendidikan = $bindable(''),
    selectedJenisFormasi = $bindable(''),
    selectedLokasi = $bindable(''),
    userAge = $bindable(''),
    minSalary = $bindable(''),
    onlyFavorites = $bindable(false),
    sortBy = $bindable('kuota-desc'),
    instansiOptions = [],
    pendidikanOptions = [],
    jenisFormasiOptions = [],
    lokasiOptions = [],
    favoriteCount = 0,
    hasActiveFilters = false,
    onReset,
  } = $props();

  let mobileFiltersOpen = $state(false);

  const activeDropdownCount = $derived(
    [
      selectedInstansi,
      selectedPendidikan,
      selectedJenisFormasi,
      selectedLokasi,
      userAge,
      minSalary,
    ].filter(Boolean).length
  );
</script>

<section aria-labelledby="filter-heading" class="card bg-base-100 border border-base-300 shadow-xs">
  <h2 id="filter-heading" class="sr-only">Filter dan Urutkan Formasi</h2>
  <div class="card-body p-3.5 sm:p-4 gap-3">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
      <!-- Search + Mobile Filter Toggle -->
      <div class="flex items-center gap-2 md:col-span-2">
        <label class="input input-sm input-bordered flex items-center gap-2 flex-1 min-w-0">
          <Search class="w-4 h-4 text-base-content/50 shrink-0" aria-hidden="true" />
          <input
            type="search"
            class="grow min-w-0"
            aria-label="Cari jabatan, instansi, pendidikan, atau lokasi"
            placeholder="Cari jabatan, instansi, pendidikan..."
            bind:value={searchQuery}
          />
        </label>

        <button
          type="button"
          class="btn btn-sm md:hidden shrink-0 {mobileFiltersOpen || activeDropdownCount > 0
            ? 'btn-primary btn-outline'
            : 'btn-outline border-base-300'}"
          aria-expanded={mobileFiltersOpen}
          aria-controls="mobile-filter-dropdowns"
          onclick={() => (mobileFiltersOpen = !mobileFiltersOpen)}
        >
          <SlidersHorizontal class="w-4 h-4" aria-hidden="true" />
          <span>Filter</span>
          {#if activeDropdownCount > 0}
            <span class="badge badge-xs badge-primary">{activeDropdownCount}</span>
          {/if}
        </button>
      </div>

      <!-- Dropdowns + Eligibility: collapsible on mobile, always visible on md+ -->
      <div
        id="mobile-filter-dropdowns"
        class="{mobileFiltersOpen
          ? 'grid'
          : 'hidden'} md:grid grid-cols-1 sm:grid-cols-2 md:col-span-2 lg:col-span-4 lg:grid-cols-4 gap-2.5 sm:gap-3"
      >
        <SearchableSelect
          options={instansiOptions}
          bind:value={selectedInstansi}
          label="Filter instansi"
          placeholder={`Semua Instansi (${instansiOptions.length})`}
          searchPlaceholder="Cari instansi..."
        />

        <SearchableSelect
          options={pendidikanOptions}
          bind:value={selectedPendidikan}
          label="Filter kualifikasi pendidikan"
          placeholder={`Semua Pendidikan (${pendidikanOptions.length})`}
          searchPlaceholder="Cari jurusan / pendidikan..."
        />

        <SearchableSelect
          options={jenisFormasiOptions}
          bind:value={selectedJenisFormasi}
          label="Filter jenis formasi"
          placeholder="Semua Jenis Formasi"
          searchPlaceholder="Cari jenis formasi..."
        />

        <SearchableSelect
          options={lokasiOptions}
          bind:value={selectedLokasi}
          label="Filter lokasi formasi"
          placeholder={`Semua Lokasi (${lokasiOptions.length})`}
          searchPlaceholder="Cari lokasi..."
        />

        <label class="input input-sm input-bordered flex items-center gap-2 w-full sm:col-span-1 lg:col-span-2">
          <span class="text-xs text-base-content/60 shrink-0">Usia Anda:</span>
          <input
            type="number"
            min="18"
            max="60"
            class="grow min-w-0 text-xs"
            aria-label="Usia Anda dalam tahun"
            placeholder="cth. 25"
            bind:value={userAge}
          />
          <span class="text-xs text-base-content/50 shrink-0">thn</span>
        </label>

        <select
          class="select select-sm select-bordered w-full text-xs sm:col-span-1 lg:col-span-2"
          aria-label="Filter gaji minimal"
          bind:value={minSalary}
        >
          <option value="">Semua Rentang Gaji</option>
          <option value="5000000">Gaji ≥ Rp 5 juta</option>
          <option value="8000000">Gaji ≥ Rp 8 juta</option>
          <option value="10000000">Gaji ≥ Rp 10 juta</option>
          <option value="15000000">Gaji ≥ Rp 15 juta</option>
          <option value="18000000">Gaji ≥ Rp 18 juta</option>
        </select>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-base-200/70">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn btn-sm lg:btn-xs {onlyFavorites ? 'btn-warning' : 'btn-outline'}"
          aria-pressed={onlyFavorites}
          onclick={() => (onlyFavorites = !onlyFavorites)}
        >
          <Bookmark class="w-3.5 h-3.5 {onlyFavorites ? 'fill-current' : ''}" aria-hidden="true" />
          Hanya Favorit ({favoriteCount})
        </button>

        {#if hasActiveFilters}
          <button type="button" class="btn btn-sm lg:btn-xs btn-ghost text-error" onclick={onReset}>
            <FilterX class="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        {/if}
      </div>

      <div class="flex items-center gap-2">
        <label for="sort-by" class="text-xs text-base-content/60 shrink-0">Urutkan:</label>
        <select id="sort-by" class="select select-sm lg:select-xs select-bordered" bind:value={sortBy}>
          <option value="kuota-desc">Kuota Terbanyak</option>
          <option value="gaji-desc">Gaji Tertinggi</option>
          <option value="jabatan-asc">Jabatan (A–Z)</option>
          <option value="instansi-asc">Instansi (A–Z)</option>
        </select>
      </div>
    </div>
  </div>
</section>
