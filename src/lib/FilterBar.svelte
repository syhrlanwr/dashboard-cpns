<script>
  import { Bookmark, FilterX, Search } from '@lucide/svelte';
  import SearchableSelect from './SearchableSelect.svelte';

  let {
    searchQuery = $bindable(''),
    selectedInstansi = $bindable(''),
    selectedPendidikan = $bindable(''),
    selectedJenisFormasi = $bindable(''),
    selectedLokasi = $bindable(''),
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
</script>

<section aria-labelledby="filter-heading" class="card bg-base-100 border border-base-300 shadow-xs">
  <h2 id="filter-heading" class="sr-only">Filter dan Urutkan Formasi</h2>
  <div class="card-body p-4 gap-3">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
      <label class="input input-sm input-bordered flex items-center gap-2 lg:col-span-2 w-full">
        <Search class="w-4 h-4 text-base-content/50 shrink-0" aria-hidden="true" />
        <input
          type="search"
          class="grow"
          aria-label="Cari jabatan, instansi, pendidikan, atau lokasi"
          placeholder="Cari jabatan, instansi, pendidikan, lokasi..."
          bind:value={searchQuery}
        />
      </label>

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
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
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
            Reset Filter
          </button>
        {/if}
      </div>

      <div class="flex items-center gap-2">
        <label for="sort-by" class="text-xs text-base-content/60">Urutkan:</label>
        <select id="sort-by" class="select select-xs select-bordered" bind:value={sortBy}>
          <option value="kuota-desc">Kuota Terbanyak</option>
          <option value="gaji-desc">Gaji Tertinggi</option>
          <option value="jabatan-asc">Jabatan (A–Z)</option>
          <option value="instansi-asc">Instansi (A–Z)</option>
        </select>
      </div>
    </div>
  </div>
</section>
