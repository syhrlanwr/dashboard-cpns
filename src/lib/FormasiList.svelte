<script>
  import { Bookmark, ChevronLeft, ChevronRight, GitCompareArrows, MapPin } from '@lucide/svelte';
  import { formatNumber, formatSalaryRange } from './formatters.js';

  let {
    items = [],
    loading = false,
    selectedId = null,
    favoriteIds = [],
    compareIds = [],
    currentPage = 1,
    totalPages = 1,
    onSelect,
    onToggleFavorite,
    onToggleCompare,
    onPageChange,
  } = $props();
</script>

<div class="space-y-2.5">
  <h2 class="sr-only">Daftar Formasi</h2>

  {#if loading}
    <div class="space-y-2.5" role="status" aria-busy="true" aria-label="Memuat daftar formasi">
      {#each Array.from({ length: 5 }) as _, i (i)}
        <div class="card bg-base-100 border border-base-300 p-4 space-y-2.5">
          <div class="h-4 w-3/4 bg-base-300/70 rounded animate-pulse motion-reduce:animate-none"></div>
          <div class="h-3 w-1/2 bg-base-300/60 rounded animate-pulse motion-reduce:animate-none"></div>
          <div class="h-3 w-2/3 bg-base-300/50 rounded animate-pulse motion-reduce:animate-none"></div>
        </div>
      {/each}
    </div>
  {:else if items.length === 0}
    <div role="status" class="card bg-base-100 border border-base-300 p-8 text-center space-y-2">
      <p class="font-semibold">Tidak ada formasi yang cocok</p>
      <p class="text-sm text-base-content/75">Ubah kata kunci atau reset filter yang aktif.</p>
    </div>
  {:else}
    <ul class="space-y-2.5">
      {#each items as item (item.id)}
        {@const active = selectedId === item.id}
        {@const fav = favoriteIds.includes(item.id)}
        {@const compared = compareIds.includes(item.id)}
        <li
          class="card relative bg-base-100 border transition-all hover:border-primary/60 {active
            ? 'border-primary ring-2 ring-primary/20 shadow-sm'
            : 'border-base-300'}"
        >
          <div class="card-body p-4 gap-2">
            <div class="flex items-start justify-between gap-2">
              <button
                type="button"
                class="text-left flex-1 min-w-0 focus:outline-none focus-visible:underline after:absolute after:inset-0 after:rounded-box"
                aria-current={active ? 'true' : undefined}
                onclick={() => onSelect?.(item.id)}
              >
                <h3 class="font-bold text-sm leading-snug line-clamp-2">{item.nama_jabatan}</h3>
              </button>

              <div class="flex items-center gap-1 shrink-0 relative z-10">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm lg:btn-xs btn-square"
                  aria-label={compared ? `Hapus ${item.nama_jabatan} dari perbandingan` : `Bandingkan ${item.nama_jabatan}`}
                  aria-pressed={compared}
                  title={compared ? 'Hapus dari perbandingan' : 'Pilih untuk dibandingkan (maks. 3)'}
                  disabled={!compared && compareIds.length >= 3}
                  onclick={() => onToggleCompare?.(item.id)}
                >
                  <GitCompareArrows
                    class="w-4 h-4 {compared ? 'text-primary' : 'text-base-content/40'}"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  class="btn btn-ghost btn-sm lg:btn-xs btn-square"
                  aria-label={fav ? `Hapus ${item.nama_jabatan} dari favorit` : `Simpan ${item.nama_jabatan} ke favorit`}
                  aria-pressed={fav}
                  onclick={() => onToggleFavorite?.(item.id)}
                >
                  <Bookmark
                    class="w-4 h-4 {fav ? 'text-warning fill-warning' : 'text-base-content/40'}"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            <p class="text-xs font-medium text-base-content/70 line-clamp-1">
              {item.instansi}
            </p>

            <div class="flex items-center gap-1.5 text-xs text-base-content/75">
              <MapPin class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span class="line-clamp-1">{item.lokasi_formasi}</span>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 border-t border-base-200 text-xs">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="badge badge-xs badge-outline shrink-0">{item.jenis_formasi}</span>
                <span class="font-semibold text-lime-700 dark:text-lime-400 whitespace-nowrap tabular-nums">{formatNumber(item.jumlah)} kuota</span>
              </div>
              <span class="text-base-content/70 font-medium">
                {formatSalaryRange(item.penghasilan_min, item.penghasilan_max)}
              </span>
            </div>
          </div>
        </li>
      {/each}
    </ul>

    {#if totalPages > 1}
      <nav aria-label="Paginasi formasi" class="flex items-center justify-between pt-2">
        <span class="text-xs text-base-content/75">
          Halaman {currentPage} dari {totalPages}
        </span>
        <div class="join">
          <button
            type="button"
            class="join-item btn btn-sm"
            aria-label="Halaman sebelumnya"
            disabled={currentPage <= 1}
            onclick={() => onPageChange?.(Math.max(1, currentPage - 1))}
          >
            <ChevronLeft class="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="join-item btn btn-sm"
            aria-label="Halaman berikutnya"
            disabled={currentPage >= totalPages}
            onclick={() => onPageChange?.(Math.min(totalPages, currentPage + 1))}
          >
            <ChevronRight class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </nav>
    {/if}
  {/if}
</div>
