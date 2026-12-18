<script>
  import { Bookmark, Dices, Download, FilterX, GraduationCap, Search, SlidersHorizontal, Upload } from '@lucide/svelte';
  import SearchableSelect from './SearchableSelect.svelte';

  let {
    searchQuery = $bindable(''),
    selectedInstansi = $bindable(''),
    selectedJabatan = $bindable(''),
    selectedPendidikan = $bindable(''),
    maxOtherMajors = $bindable(''),
    selectedJenisFormasi = $bindable(''),
    selectedLokasi = $bindable(''),
    userAge = $bindable(''),
    minSalary = $bindable(''),
    onlyFavorites = $bindable(false),
    sortBy = $bindable('kuota-desc'),
    instansiOptions = [],
    jabatanOptions = [],
    pendidikanOptions = [],
    jenisFormasiOptions = [],
    lokasiOptions = [],
    favoriteCount = 0,
    filteredCount = 0,
    hasActiveFilters = false,
    onReset,
    onRandomPick = null,
    onExportBackup,
    onImportBackup,
  } = $props();

  let fileInputEl = $state(null);

  function handleFileChange(e) {
    const file = e.currentTarget?.files?.[0];
    if (file) {
      onImportBackup?.(file);
      e.currentTarget.value = '';
    }
  }

  let mobileFiltersOpen = $state(false);

  const activeDropdownCount = $derived(
    [
      selectedInstansi,
      selectedJabatan,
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
    <!-- Row 1: Search + Mobile Toggle + Desktop Eligibility -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
      <div class="flex items-center gap-2 md:col-span-2 lg:col-span-3">
        <label class="input input-sm input-bordered flex items-center gap-2 flex-1 min-w-0">
          <Search class="w-4 h-4 text-base-content/70 shrink-0" aria-hidden="true" />
          <input
            type="search"
            class="grow min-w-0"
            aria-label="Cari jabatan, instansi, pendidikan, atau lokasi"
            placeholder="Cari jabatan, instansi, pendidikan, lokasi..."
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

      <div
        class="{mobileFiltersOpen ? 'grid' : 'hidden'} md:grid grid-cols-1 sm:grid-cols-2 md:col-span-2 lg:col-span-3 gap-2.5 sm:gap-3"
      >
        <label class="input input-sm input-bordered flex items-center gap-2 w-full">
          <span class="text-xs text-base-content/65 shrink-0">Usia Anda:</span>
          <input
            type="number"
            min="18"
            max="60"
            class="grow min-w-0 text-xs"
            aria-label="Usia Anda dalam tahun"
            placeholder="cth. 25"
            bind:value={userAge}
          />
          <span class="text-xs text-base-content/70 shrink-0">thn</span>
        </label>

        <select
          class="select select-sm select-bordered w-full text-xs"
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

    <!-- Row 2: 5 Searchable Dropdowns -->
    <div
      id="mobile-filter-dropdowns"
      class="{mobileFiltersOpen ? 'grid' : 'hidden'} md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3"
    >
      <SearchableSelect
        options={instansiOptions}
        bind:value={selectedInstansi}
        label="Filter instansi"
        placeholder={`Semua Instansi (${instansiOptions.length})`}
        searchPlaceholder="Cari instansi..."
      />

      <SearchableSelect
        options={jabatanOptions}
        bind:value={selectedJabatan}
        label="Filter nama jabatan"
        placeholder={`Semua Jabatan (${jabatanOptions.length})`}
        searchPlaceholder="Cari nama jabatan..."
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

    <!-- Row 3: Quick Toggles & Sort -->
    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-base-200">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn btn-sm lg:btn-xs {onlyFavorites ? 'btn-warning' : 'btn-outline border-base-300'}"
          aria-pressed={onlyFavorites}
          onclick={() => (onlyFavorites = !onlyFavorites)}
        >
          <Bookmark class="w-3.5 h-3.5 {onlyFavorites ? 'fill-current' : ''}" aria-hidden="true" />
          Hanya Favorit ({favoriteCount})
        </button>

        <button
          type="button"
          class="btn btn-sm lg:btn-xs btn-outline border-primary/40 text-primary hover:btn-primary"
          disabled={filteredCount === 0}
          title={filteredCount === 0
            ? 'Tidak ada formasi yang cocok untuk diacak'
            : `Acak 1 formasi dari ${filteredCount} kandidat`}
          aria-label="Acak formasi"
          onclick={() => onRandomPick?.()}
        >
          <Dices class="w-3.5 h-3.5" aria-hidden="true" />
          Acak Formasi
        </button>

        {#if selectedPendidikan}
          {@const isAll = maxOtherMajors === '' || maxOtherMajors === null}
          {@const isExact = !isAll && Number(maxOtherMajors) === 0}
          {@const isCustomMax = !isAll && Number(maxOtherMajors) > 0}
          <div role="group" aria-label="Cakupan jurusan pendidikan" class="flex flex-wrap items-center gap-1.5">
            <div class="join">
              <button
                type="button"
                class="join-item btn btn-sm lg:btn-xs {isAll
                  ? 'btn-primary'
                  : 'btn-outline border-base-300'}"
                aria-pressed={isAll}
                onclick={() => (maxOtherMajors = '')}
              >
                Semua
              </button>
              <button
                type="button"
                class="join-item btn btn-sm lg:btn-xs {isExact
                  ? 'btn-primary'
                  : 'btn-outline border-base-300'}"
                aria-pressed={isExact}
                title="Hanya formasi dengan 1 jurusan ini saja"
                onclick={() => (maxOtherMajors = '0')}
              >
                <GraduationCap class="w-3.5 h-3.5" aria-hidden="true" />
                Khusus (0)
              </button>
            </div>

            <label
              class="input input-sm lg:input-xs input-bordered flex items-center gap-1.5 w-auto {isCustomMax
                ? 'border-primary ring-1 ring-primary/30'
                : ''}"
            >
              <span class="text-xs text-base-content/75 shrink-0">Maks. +</span>
              <input
                type="number"
                min="0"
                max="100"
                class="w-12 text-xs text-center font-semibold tabular-nums"
                aria-label="Maksimal jumlah jurusan lain berdampingan"
                placeholder="5"
                value={isCustomMax ? maxOtherMajors : ''}
                onfocus={() => {
                  if (isAll || isExact) maxOtherMajors = '5';
                }}
                oninput={(e) => {
                  const val = e.currentTarget.value;
                  maxOtherMajors = val === '' ? '' : String(Math.max(0, Number(val)));
                }}
              />
              <span class="text-xs text-base-content/75 shrink-0">jurusan lain</span>
            </label>
          </div>
        {/if}

        {#if hasActiveFilters}
          <button type="button" class="btn btn-sm lg:btn-xs btn-ghost text-error" onclick={onReset}>
            <FilterX class="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        {/if}

        {#if favoriteCount > 0}
          <button
            type="button"
            class="btn btn-sm lg:btn-xs btn-ghost text-base-content/75"
            title="Simpan backup favorit & catatan ke file"
            onclick={onExportBackup}
          >
            <Download class="w-3.5 h-3.5" aria-hidden="true" />
            <span class="hidden sm:inline">Backup</span>
          </button>
        {/if}

        <input
          bind:this={fileInputEl}
          type="file"
          accept="application/json,.json"
          class="hidden"
          onchange={handleFileChange}
        />
        <button
          type="button"
          class="btn btn-sm lg:btn-xs btn-ghost text-base-content/75"
          title="Pulihkan favorit & catatan dari file backup"
          onclick={() => fileInputEl?.click()}
        >
          <Upload class="w-3.5 h-3.5" aria-hidden="true" />
          <span class="hidden sm:inline">Pulihkan</span>
        </button>
      </div>

      <div class="flex items-center gap-2">
        <label for="sort-by" class="text-xs text-base-content/65 shrink-0">Urutkan:</label>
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
