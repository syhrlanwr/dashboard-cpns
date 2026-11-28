<script>
  import { onMount } from 'svelte';
  import { AlertCircle, Check, ExternalLink, RefreshCw } from '@lucide/svelte';

  let instansiList = $state([]);
  let selectedInstansi = $state('');
  let loading = $state(true);
  let errorMsg = $state('');

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function parseDate(raw) {
    if (!raw) return null;
    const match = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  function formatDateRange(startRaw, endRaw) {
    const start = parseDate(startRaw);
    const end = parseDate(endRaw);
    if (!start) return '-';
    const fmt = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (!end || start.getTime() === end.getTime()) return fmt(start);
    return `${fmt(start)} – ${fmt(end)}`;
  }

  function getStatus(startRaw, endRaw) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const start = parseDate(startRaw);
    const end = parseDate(endRaw) || (start ? new Date(start) : null);
    if (!start || !end) return 'future';
    end.setHours(23, 59, 59, 999);
    if (now > end) return 'past';
    if (now >= start && now <= end) return 'active';
    return 'future';
  }

  function normalizeLink(raw) {
    const link = (raw || '').trim();
    if (!link) return null;
    if (/^https?:\/\//i.test(link)) return link;
    return `https://${link.replace(/^\/+/, '')}`;
  }

  async function fetchTahapan(force = false) {
    loading = true;
    errorMsg = '';
    try {
      const res = await fetch(force ? '/api/tahapan?refresh=1' : '/api/tahapan');
      const payload = await res.json();
      if (!res.ok || payload.error) {
        throw new Error(payload.message || 'Gagal memuat jadwal seleksi.');
      }
      instansiList = payload.data || [];
      if (!selectedInstansi && instansiList.length > 0) {
        selectedInstansi = instansiList[0].rekrutmen_instansi_nama;
      }
    } catch (err) {
      errorMsg = err?.message || 'Gagal memuat jadwal seleksi.';
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    fetchTahapan(false);
  });

  const instansiOptions = $derived(
    instansiList.map((inst) => inst.rekrutmen_instansi_nama).filter(Boolean)
  );

  const activeTahapan = $derived.by(() => {
    const found = instansiList.find((x) => x.rekrutmen_instansi_nama === selectedInstansi);
    if (!found || !Array.isArray(found.rekrutmen_tahapan)) return [];
    return [...found.rekrutmen_tahapan]
      .filter((t) => (t.nama || '').trim() !== '' || (t.link || '').trim() !== '')
      .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  });
</script>

<section aria-labelledby="jadwal-heading" class="space-y-4">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 id="jadwal-heading" class="text-base sm:text-lg font-bold">
        Jadwal & Tahapan Seleksi CASN 2026
      </h2>
      <p class="text-xs text-base-content/65">
        Jadwal resmi per instansi sesuai pengumuman SSCASN BKN.
      </p>
    </div>

    <button
      type="button"
      class="btn btn-sm btn-outline shrink-0"
      aria-label="Perbarui jadwal seleksi"
      onclick={() => fetchTahapan(true)}
      disabled={loading}
    >
      <RefreshCw class="w-4 h-4 {loading ? 'animate-spin motion-reduce:animate-none' : ''}" aria-hidden="true" />
      <span class="hidden sm:inline">Perbarui</span>
    </button>
  </div>

  {#if instansiOptions.length > 0}
    <div role="group" aria-label="Pilih instansi" class="flex flex-wrap gap-2">
      {#each instansiOptions as inst (inst)}
        {@const active = selectedInstansi === inst}
        <button
          type="button"
          class="btn btn-sm {active ? 'btn-primary shadow-xs' : 'btn-outline'}"
          aria-pressed={active}
          onclick={() => (selectedInstansi = inst)}
        >
          {inst}
        </button>
      {/each}
    </div>
  {/if}

  {#if errorMsg}
    <div role="alert" class="alert alert-error">
      <AlertCircle class="w-5 h-5 shrink-0" aria-hidden="true" />
      <span>{errorMsg}</span>
      <button type="button" class="btn btn-sm" onclick={() => fetchTahapan(true)}>Coba lagi</button>
    </div>
  {:else if loading}
    <div class="bg-base-100 border border-base-300 rounded-box p-4 sm:p-5 space-y-4" role="status" aria-busy="true" aria-label="Memuat jadwal seleksi">
      {#each Array.from({ length: 5 }) as _, i (i)}
        <div class="flex items-center gap-3">
          <div class="w-5 h-5 rounded-full bg-base-300/70 animate-pulse motion-reduce:animate-none shrink-0"></div>
          <div class="flex-1 space-y-1.5">
            <div class="h-3.5 w-1/2 bg-base-300/70 rounded animate-pulse motion-reduce:animate-none"></div>
            <div class="h-3 w-1/3 bg-base-300/50 rounded animate-pulse motion-reduce:animate-none"></div>
          </div>
        </div>
      {/each}
    </div>
  {:else if activeTahapan.length === 0}
    <div role="status" class="bg-base-100 border border-base-300 rounded-box p-8 text-center text-sm text-base-content/75">
      Belum ada jadwal tahapan yang dipublikasikan untuk instansi ini.
    </div>
  {:else}
    <div class="bg-base-100 border border-base-300 rounded-box p-4 sm:p-5 shadow-xs">
      <ol class="relative">
        {#each activeTahapan as step, idx (step.id || idx)}
          {@const status = getStatus(step.tanggal_mulai, step.tanggal_akhir)}
          {@const link = normalizeLink(step.link)}
          {@const isLast = idx === activeTahapan.length - 1}
          <li class="relative pl-8 {isLast ? 'pb-0' : 'pb-4'}">
            {#if !isLast}
              <span
                class="absolute left-[9px] top-5 bottom-0 w-0.5 {status === 'past'
                  ? 'bg-primary/50'
                  : 'bg-base-300'}"
                aria-hidden="true"
              ></span>
            {/if}

            <!-- Timeline Dot -->
            <span
              class="absolute left-0 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold {status === 'active'
                ? 'bg-primary text-primary-content ring-4 ring-primary/20'
                : status === 'past'
                  ? 'bg-primary/20 text-lime-800 dark:text-lime-300'
                  : 'bg-base-100 border-2 border-base-300 text-base-content/75'}"
              aria-hidden="true"
            >
              {#if status === 'past'}
                <Check class="w-3 h-3" />
              {:else}
                {idx + 1}
              {/if}
            </span>

            <!-- Compact Content Row -->
            <div
              class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4 rounded-field px-2.5 py-1.5 -mt-1 {status === 'active'
                ? 'bg-primary/10'
                : ''}"
            >
              <div class="min-w-0">
                <h3
                  class="text-sm leading-snug break-words {status === 'active'
                    ? 'font-bold text-lime-900 dark:text-lime-200'
                    : status === 'past'
                      ? 'font-medium text-base-content/65'
                      : 'font-semibold text-base-content'}"
                >
                  {step.nama || 'Pengumuman & Portal Resmi Instansi'}
                </h3>
                <p class="text-xs text-base-content/75 tabular-nums mt-0.5">
                  {formatDateRange(step.tanggal_mulai, step.tanggal_akhir)}
                </p>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                {#if status === 'active'}
                  <span class="badge badge-xs badge-primary font-semibold">Berlangsung</span>
                {:else if status === 'past'}
                  <span class="badge badge-xs badge-ghost text-base-content/75">Selesai</span>
                {:else}
                  <span class="badge badge-xs badge-outline">Akan Datang</span>
                {/if}

                {#if link}
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn btn-xs btn-outline"
                  >
                    <span>Buka</span>
                    <ExternalLink class="w-3 h-3" aria-hidden="true" />
                  </a>
                {/if}
              </div>
            </div>
          </li>
        {/each}
      </ol>
    </div>
  {/if}
</section>
