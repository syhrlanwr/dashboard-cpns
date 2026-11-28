<script>
  import { ArrowRight, Building2 } from '@lucide/svelte';
  import { formatNumber, formatSalaryRange } from './formatters.js';

  let { items = [], onSelectInstansi } = $props();

  const stats = $derived.by(() => {
    const map = new Map();
    for (const item of items) {
      const name = item.instansi || 'Lainnya';
      if (!map.has(name)) {
        map.set(name, {
          instansi: name,
          formasiCount: 0,
          totalKuota: 0,
          minSalary: Infinity,
          maxSalary: 0,
        });
      }
      const entry = map.get(name);
      entry.formasiCount += 1;
      entry.totalKuota += Number(item.jumlah) || 0;
      if (item.penghasilan_min) entry.minSalary = Math.min(entry.minSalary, item.penghasilan_min);
      if (item.penghasilan_max) entry.maxSalary = Math.max(entry.maxSalary, item.penghasilan_max);
    }

    const list = [...map.values()].sort((a, b) => b.totalKuota - a.totalKuota);
    const maxKuota = list[0]?.totalKuota || 1;
    return list.map((row) => ({
      ...row,
      minSalary: row.minSalary === Infinity ? 0 : row.minSalary,
      sharePct: Math.max(4, Math.round((row.totalKuota / maxKuota) * 100)),
    }));
  });
</script>

<section aria-labelledby="instansi-analytics-heading" class="space-y-4">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div>
      <h2 id="instansi-analytics-heading" class="text-base sm:text-lg font-bold">
        Ringkasan Kuota & Gaji per Instansi
      </h2>
      <p class="text-xs text-base-content/65">
        Klik salah satu instansi untuk langsung melihat daftar formasinya.
      </p>
    </div>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
    {#each stats as row (row.instansi)}
      <button
        type="button"
        class="card bg-base-100 border border-base-300 shadow-xs text-left hover:border-primary/60 transition-colors cursor-pointer"
        onclick={() => onSelectInstansi?.(row.instansi)}
      >
        <div class="card-body p-4 gap-3">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-2.5 min-w-0">
              <Building2 class="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
              <div class="min-w-0">
                <h3 class="font-bold text-sm leading-snug">{row.instansi}</h3>
                <p class="text-xs text-base-content/75 mt-0.5">
                  {formatNumber(row.formasiCount)} posisi dibuka
                </p>
              </div>
            </div>
            <ArrowRight class="w-4 h-4 text-base-content/40 shrink-0 mt-0.5" aria-hidden="true" />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <span class="text-base-content/65">Total Kuota</span>
              <span class="font-bold text-lime-700 dark:text-lime-400 tabular-nums">{formatNumber(row.totalKuota)} orang</span>
            </div>
            <div class="w-full h-2 rounded-full bg-base-200 overflow-hidden">
              <div
                class="h-full rounded-full bg-primary transition-all motion-reduce:transition-none"
                style={`width: ${row.sharePct}%`}
              ></div>
            </div>
          </div>

          <div class="flex items-center justify-between text-xs pt-1 border-t border-base-200">
            <span class="text-base-content/75">Rentang Penghasilan</span>
            <span class="font-semibold">{formatSalaryRange(row.minSalary, row.maxSalary)}</span>
          </div>
        </div>
      </button>
    {/each}
  </div>
</section>
