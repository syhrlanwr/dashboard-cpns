<script>
  import { onMount } from 'svelte';
  import { AlertCircle, Calendar, ExternalLink, RefreshCw } from '@lucide/svelte';
  import SearchableSelect from './SearchableSelect.svelte';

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

    <div class="flex items-center gap-2 w-full sm:w-auto">
      {#if instansiOptions.length > 0}
        <div class="flex-1 min-w-0 sm:w-96">
          <SearchableSelect
            options={instansiOptions}
            bind:value={selectedInstansi}
            label="Pilih instansi untuk melihat jadwal"
            placeholder="Pilih instansi..."
            searchPlaceholder="Cari instansi..."
          />
        </div>
      {/if}
      <button
        type="button"
        class="btn btn-sm btn-outline border-base-300 shrink-0"
        aria-label="Perbarui jadwal seleksi"
        onclick={() => fetchTahapan(true)}
        disabled={loading}
      >
        <RefreshCw class="w-4 h-4 {loading ? 'animate-spin motion-reduce:animate-none' : ''}" aria-hidden="true" />
      </button>
    </div>
  </div>

  {#if errorMsg}
    <div role="alert" class="alert alert-error">
      <AlertCircle class="w-5 h-5 shrink-0" aria-hidden="true" />
      <span>{errorMsg}</span>
      <button type="button" class="btn btn-sm" onclick={() => fetchTahapan(true)}>Coba lagi</button>
    </div>
  {:else if loading}
    <div class="space-y-2.5" role="status" aria-busy="true" aria-label="Memuat jadwal seleksi">
      {#each Array.from({ length: 4 }) as _, i (i)}
        <div class="card bg-base-100 border border-base-300 p-4 space-y-2">
          <div class="h-4 w-1/2 bg-base-300/70 rounded animate-pulse motion-reduce:animate-none"></div>
          <div class="h-3 w-1/3 bg-base-300/50 rounded animate-pulse motion-reduce:animate-none"></div>
        </div>
      {/each}
    </div>
  {:else if activeTahapan.length === 0}
    <div role="status" class="card bg-base-100 border border-base-300 p-8 text-center text-sm text-base-content/60">
      Belum ada jadwal tahapan yang dipublikasikan untuk instansi ini.
    </div>
  {:else}
    <ol class="space-y-2.5">
      {#each activeTahapan as step, idx (step.id || idx)}
        {@const status = getStatus(step.tanggal_mulai, step.tanggal_akhir)}
        {@const link = normalizeLink(step.link)}
        <li
          class="card bg-base-100 border {status === 'active'
            ? 'border-primary ring-1 ring-primary/20'
            : 'border-base-300'}"
        >
          <div class="card-body p-4 flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <span
                class="badge badge-sm shrink-0 mt-0.5 {status === 'active'
                  ? 'badge-primary'
                  : status === 'past'
                    ? 'badge-ghost'
                    : 'badge-outline'}"
              >
                {idx + 1}
              </span>
              <div class="space-y-1 min-w-0">
                <h3 class="font-semibold text-sm leading-snug break-words">
                  {step.nama || 'Pengumuman & Portal Resmi Instansi'}
                </h3>
                <p class="text-xs text-base-content/65 flex items-center gap-1.5">
                  <Calendar class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{formatDateRange(step.tanggal_mulai, step.tanggal_akhir)}</span>
                </p>
              </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t border-base-200 sm:border-t-0">
              {#if status === 'active'}
                <span class="badge badge-sm badge-success badge-soft font-semibold">Berlangsung</span>
              {:else if status === 'past'}
                <span class="badge badge-sm badge-ghost">Selesai</span>
              {:else}
                <span class="badge badge-sm badge-info badge-soft">Akan Datang</span>
              {/if}

              {#if link}
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn btn-sm sm:btn-xs btn-outline border-base-300"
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
  {/if}
</section>
