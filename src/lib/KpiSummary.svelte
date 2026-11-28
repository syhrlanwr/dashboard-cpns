<script>
  import { Bookmark, Briefcase, Building2, Users } from '@lucide/svelte';
  import { formatNumber } from './formatters.js';

  let { filteredCount = 0, totalCount = 0, totalKuota = 0, instansiCount = 0, favoriteCount = 0 } =
    $props();
</script>

<section aria-labelledby="kpi-heading" class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
  <h2 id="kpi-heading" class="sr-only">Ringkasan Data Formasi</h2>

  <div class="bg-base-100 border border-base-300 rounded-box p-3.5 sm:p-4 shadow-xs min-w-0">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="text-xs text-base-content/65 truncate">Formasi Ditampilkan</div>
        <div class="text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5">
          {formatNumber(filteredCount)}
        </div>
        <div class="text-xs text-base-content/60 truncate">dari {formatNumber(totalCount)} total</div>
      </div>
      <div class="text-primary shrink-0 mt-0.5" aria-hidden="true">
        <Briefcase class="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
    </div>
  </div>

  <div class="bg-base-100 border border-base-300 rounded-box p-3.5 sm:p-4 shadow-xs min-w-0">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="text-xs text-base-content/65 truncate">Total Kuota</div>
        <div class="text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5">
          {formatNumber(totalKuota)}
        </div>
        <div class="text-xs text-base-content/60 truncate">kebutuhan CPNS</div>
      </div>
      <div class="text-secondary shrink-0 mt-0.5" aria-hidden="true">
        <Users class="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
    </div>
  </div>

  <div class="bg-base-100 border border-base-300 rounded-box p-3.5 sm:p-4 shadow-xs min-w-0">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="text-xs text-base-content/65 truncate">Instansi</div>
        <div class="text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5">
          {formatNumber(instansiCount)}
        </div>
        <div class="text-xs text-base-content/60 truncate">kementerian / lembaga</div>
      </div>
      <div class="text-info shrink-0 mt-0.5" aria-hidden="true">
        <Building2 class="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
    </div>
  </div>

  <div class="bg-base-100 border border-base-300 rounded-box p-3.5 sm:p-4 shadow-xs min-w-0">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="text-xs text-base-content/65 truncate">Tersimpan</div>
        <div class="text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5">
          {formatNumber(favoriteCount)}
        </div>
        <div class="text-xs text-base-content/60 truncate">formasi favorit</div>
      </div>
      <div class="text-warning shrink-0 mt-0.5" aria-hidden="true">
        <Bookmark class="w-5 h-5 sm:w-6 sm:h-6" />
      </div>
    </div>
  </div>
</section>
