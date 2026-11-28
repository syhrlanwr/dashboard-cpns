<script>
  import { Bookmark, Briefcase, Building2, Users } from '@lucide/svelte';
  import { formatNumber } from './formatters.js';

  let { filteredCount = 0, totalCount = 0, totalKuota = 0, instansiCount = 0, favoriteCount = 0 } =
    $props();

  const cards = $derived([
    {
      label: 'Formasi Ditampilkan',
      value: formatNumber(filteredCount),
      desc: `dari ${formatNumber(totalCount)} total`,
      icon: Briefcase,
    },
    {
      label: 'Total Kuota',
      value: formatNumber(totalKuota),
      desc: 'kebutuhan CPNS',
      icon: Users,
    },
    {
      label: 'Instansi',
      value: formatNumber(instansiCount),
      desc: 'kementerian / lembaga',
      icon: Building2,
    },
    {
      label: 'Tersimpan',
      value: formatNumber(favoriteCount),
      desc: 'formasi favorit',
      icon: Bookmark,
    },
  ]);
</script>

<section aria-labelledby="kpi-heading" class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
  <h2 id="kpi-heading" class="sr-only">Ringkasan Data Formasi</h2>

  {#each cards as card (card.label)}
    {@const Icon = card.icon}
    <div class="bg-base-100 border border-base-300 rounded-box p-3.5 sm:p-4 shadow-xs min-w-0">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs text-base-content/65 truncate">{card.label}</div>
          <div class="text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5">
            {card.value}
          </div>
          <div class="text-xs text-base-content/75 truncate">{card.desc}</div>
        </div>
        <div
          class="bg-primary/15 text-lime-800 dark:text-lime-300 rounded-field p-2 shrink-0"
          aria-hidden="true"
        >
          <Icon class="w-5 h-5" />
        </div>
      </div>
    </div>
  {/each}
</section>
