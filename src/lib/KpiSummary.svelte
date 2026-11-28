<script>
  import { Bookmark, Briefcase, Building2, Users } from '@lucide/svelte';
  import { formatNumber } from './formatters.js';

  let { filteredCount = 0, totalCount = 0, totalKuota = 0, instansiCount = 0, favoriteCount = 0 } =
    $props();
</script>

<section aria-labelledby="kpi-heading" class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
  <h2 id="kpi-heading" class="sr-only">Ringkasan Data Formasi</h2>

  <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
    <div class="stat-figure text-primary" aria-hidden="true">
      <Briefcase class="w-6 h-6" />
    </div>
    <div class="stat-title text-xs">Formasi Ditampilkan</div>
    <div class="stat-value text-2xl">{formatNumber(filteredCount)}</div>
    <div class="stat-desc">dari {formatNumber(totalCount)} total</div>
  </div>

  <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
    <div class="stat-figure text-secondary" aria-hidden="true">
      <Users class="w-6 h-6" />
    </div>
    <div class="stat-title text-xs">Total Kuota</div>
    <div class="stat-value text-2xl">{formatNumber(totalKuota)}</div>
    <div class="stat-desc">kebutuhan CPNS</div>
  </div>

  <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
    <div class="stat-figure text-info" aria-hidden="true">
      <Building2 class="w-6 h-6" />
    </div>
    <div class="stat-title text-xs">Instansi</div>
    <div class="stat-value text-2xl">{formatNumber(instansiCount)}</div>
    <div class="stat-desc">kementerian / lembaga</div>
  </div>

  <div class="stat bg-base-100 border border-base-300 rounded-box p-4 shadow-xs">
    <div class="stat-figure text-warning" aria-hidden="true">
      <Bookmark class="w-6 h-6" />
    </div>
    <div class="stat-title text-xs">Tersimpan</div>
    <div class="stat-value text-2xl">{formatNumber(favoriteCount)}</div>
    <div class="stat-desc">formasi favorit</div>
  </div>
</section>
