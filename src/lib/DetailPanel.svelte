<script>
  import {
    Bookmark,
    Briefcase,
    Building2,
    Calendar,
    CheckCircle2,
    Dices,
    FileText,
    GraduationCap,
    MapPin,
    Save,
    StickyNote,
    Users,
    Wallet,
    X,
  } from '@lucide/svelte';
  import { formatNumber, formatSalaryRange, splitEducationList } from './formatters.js';

  let {
    item = null,
    isFavorite = false,
    isRandomPick = false,
    note = '',
    onToggleFavorite,
    onSaveNote,
    onClose = null,
  } = $props();

  let activeTab = $state('ringkasan');
  let draftNote = $state('');
  let savingNote = $state(false);
  let noteSaved = $state(false);
  let lastItemId = $state(null);

  const tabs = [
    { id: 'ringkasan', label: 'Ringkasan & Tugas' },
    { id: 'persyaratan', label: 'Persyaratan' },
    { id: 'catatan', label: 'Catatan' },
  ];

  $effect(() => {
    const currentId = item?.id ?? null;
    if (currentId !== lastItemId) {
      lastItemId = currentId;
      noteSaved = false;
    }
    draftNote = note || '';
  });

  async function handleSaveNote() {
    if (!item || !onSaveNote) return;
    savingNote = true;
    noteSaved = false;
    try {
      await onSaveNote(item.id, draftNote);
      noteSaved = true;
    } finally {
      savingNote = false;
    }
  }

  function handleTabKeydown(e, idx) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      activeTab = tabs[(idx + 1) % tabs.length].id;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      activeTab = tabs[(idx - 1 + tabs.length) % tabs.length].id;
    }
  }

  const educationList = $derived(splitEducationList(item?.nama_pendidikan));
  const reqCount = $derived(item?.persyaratan?.length || 0);
  const hasNote = $derived(Boolean((note || '').trim()));
</script>

{#if !item}
  <div class="card bg-base-100 border border-base-300 shadow-sm h-full min-h-96 flex items-center justify-center p-8 text-center">
    <div class="max-w-xs space-y-2">
      <Briefcase class="w-10 h-10 mx-auto text-base-content/30" aria-hidden="true" />
      <h2 class="font-semibold text-base">Pilih Formasi</h2>
      <p class="text-sm text-base-content/75">
        Klik salah satu formasi di daftar untuk melihat rincian kuota, gaji, kualifikasi pendidikan, deskripsi pekerjaan, dan persyaratannya.
      </p>
    </div>
  </div>
{:else}
  <div class="card bg-base-100 border border-base-300 shadow-sm">
    <div class="card-body gap-4 p-5 sm:p-6">
      <!-- Header -->
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-1.5 min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="badge badge-primary badge-sm font-semibold">{item.jenis_pengadaan}</span>
            <span class="badge badge-outline badge-sm">{item.jenis_formasi}</span>
            {#if item.jabatan_kode}
              <span class="badge badge-ghost badge-sm font-mono">{item.jabatan_kode}</span>
            {/if}
            {#if isRandomPick}
              <span class="badge badge-accent badge-sm gap-1 font-medium">
                <Dices class="w-3 h-3" aria-hidden="true" />
                Dipilih Acak
              </span>
            {/if}
          </div>
          <h2 class="text-lg sm:text-xl font-bold leading-snug break-words">{item.nama_jabatan}</h2>
          <p class="text-sm text-base-content/70 flex items-center gap-1.5">
            <Building2 class="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{item.instansi}</span>
          </p>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            class="btn btn-sm {isFavorite ? 'btn-warning' : 'btn-outline'}"
            onclick={() => onToggleFavorite?.(item.id)}
            title={isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          >
            <Bookmark class="w-4 h-4 {isFavorite ? 'fill-current' : ''}" aria-hidden="true" />
            <span class="hidden sm:inline">{isFavorite ? 'Tersimpan' : 'Simpan'}</span>
          </button>
          {#if onClose}
            <button
              type="button"
              class="btn btn-sm btn-ghost btn-square lg:hidden"
              onclick={onClose}
              aria-label="Tutup detail"
            >
              <X class="w-4 h-4" aria-hidden="true" />
            </button>
          {/if}
        </div>
      </div>

      <!-- Tabs -->
      <div role="tablist" aria-label="Detail formasi" class="tabs tabs-border border-b border-base-200">
        {#each tabs as tab, idx}
          {@const selected = activeTab === tab.id}
          <button
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabindex={selected ? 0 : -1}
            class="tab text-xs sm:text-sm font-medium gap-1.5 {selected ? 'tab-active text-lime-700 dark:text-lime-400 font-semibold' : ''}"
            onclick={() => (activeTab = tab.id)}
            onkeydown={(e) => handleTabKeydown(e, idx)}
          >
            <span>{tab.label}</span>
            {#if tab.id === 'persyaratan'}
              <span class="badge badge-xs {selected ? 'badge-primary' : 'badge-ghost'}">{reqCount}</span>
            {:else if tab.id === 'catatan' && hasNote}
              <span class="w-2 h-2 rounded-full bg-warning" aria-label="Memiliki catatan"></span>
            {/if}
          </button>
        {/each}
      </div>

      <!-- Tab Panels -->
      {#if activeTab === 'ringkasan'}
        <div
          role="tabpanel"
          id="panel-ringkasan"
          aria-labelledby="tab-ringkasan"
          class="space-y-4 pt-1"
        >
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="rounded-box bg-base-200/70 p-3 flex items-start gap-2.5">
              <Users class="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
              <div class="min-w-0">
                <div class="text-xs text-base-content/75">Kuota Kebutuhan</div>
                <div class="font-bold text-sm">{formatNumber(item.jumlah)} orang</div>
              </div>
            </div>

            <div class="rounded-box bg-base-200/70 p-3 flex items-start gap-2.5">
              <Wallet class="w-4 h-4 text-success mt-0.5 shrink-0" aria-hidden="true" />
              <div class="min-w-0">
                <div class="text-xs text-base-content/75">Rentang Penghasilan</div>
                <div class="font-bold text-sm">{formatSalaryRange(item.penghasilan_min, item.penghasilan_max)}</div>
              </div>
            </div>

            <div class="rounded-box bg-base-200/70 p-3 flex items-start gap-2.5">
              <MapPin class="w-4 h-4 text-secondary mt-0.5 shrink-0" aria-hidden="true" />
              <div class="min-w-0">
                <div class="text-xs text-base-content/75">Lokasi Formasi</div>
                <div class="font-semibold text-sm break-words">{item.lokasi_formasi || '-'}</div>
              </div>
            </div>

            <div class="rounded-box bg-base-200/70 p-3 flex items-start gap-2.5">
              <Calendar class="w-4 h-4 text-info mt-0.5 shrink-0" aria-hidden="true" />
              <div class="min-w-0">
                <div class="text-xs text-base-content/75">Batas Usia</div>
                <div class="font-semibold text-sm">
                  {item.usia_min ?? '-'} – {item.usia_max ?? '-'} tahun
                </div>
              </div>
            </div>
          </div>

          {#if educationList.length > 0}
            <div class="space-y-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-base-content/75 flex items-center gap-1.5">
                <GraduationCap class="w-4 h-4" aria-hidden="true" />
                Kualifikasi Pendidikan ({educationList.length})
              </h3>
              <div class="flex flex-wrap gap-1.5">
                {#each educationList as edu}
                  <span class="inline-block rounded-field bg-base-200 border border-base-300 px-2.5 py-1 text-xs font-medium text-base-content leading-snug">
                    {edu}
                  </span>
                {/each}
              </div>
            </div>
          {/if}

          {#if item.jobdesc}
            <div class="space-y-1.5">
              <h3 class="text-xs font-bold uppercase tracking-wider text-base-content/75 flex items-center gap-1.5">
                <FileText class="w-4 h-4" aria-hidden="true" />
                Deskripsi Pekerjaan
              </h3>
              <p class="text-sm leading-relaxed text-base-content/85 bg-base-200/40 rounded-box p-3.5 break-words">
                {item.jobdesc}
              </p>
            </div>
          {/if}
        </div>
      {:else if activeTab === 'persyaratan'}
        <div
          role="tabpanel"
          id="panel-persyaratan"
          aria-labelledby="tab-persyaratan"
          class="space-y-2.5 pt-1"
        >
          <h3 class="text-xs font-bold uppercase tracking-wider text-base-content/75 flex items-center gap-1.5">
            <CheckCircle2 class="w-4 h-4" aria-hidden="true" />
            Daftar Persyaratan ({reqCount})
          </h3>
          {#if reqCount > 0}
            <ul class="space-y-2">
              {#each item.persyaratan as req, idx (req.id || idx)}
                <li class="text-sm bg-base-200/40 rounded-box p-3 flex items-start gap-2.5">
                  <span class="badge badge-xs badge-primary mt-1.5 shrink-0">{idx + 1}</span>
                  <div class="space-y-1.5 min-w-0">
                    <p class="leading-relaxed text-base-content/85 break-words">{req.nama}</p>
                    {#if req.jenis_formasi_nama}
                      <span class="inline-block rounded-field bg-error/15 text-error px-2 py-0.5 text-xs font-medium">
                        Wajib bagi {req.jenis_formasi_nama}
                      </span>
                    {/if}
                  </div>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="text-sm text-base-content/75">Tidak ada rincian persyaratan khusus.</p>
          {/if}
        </div>
      {:else}
        <div
          role="tabpanel"
          id="panel-catatan"
          aria-labelledby="tab-catatan"
          class="space-y-2.5 pt-1"
        >
          <h3 class="text-xs font-bold uppercase tracking-wider text-base-content/75 flex items-center gap-1.5">
            <StickyNote class="w-4 h-4" aria-hidden="true" />
            Catatan Pribadi
          </h3>
          <textarea
            class="textarea textarea-bordered textarea-sm w-full leading-relaxed"
            rows="4"
            aria-label="Catatan pribadi untuk formasi ini"
            placeholder="Tulis catatan pribadi untuk formasi ini (otomatis tersimpan ke favorit)..."
            bind:value={draftNote}
          ></textarea>
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs text-success font-medium">
              {noteSaved ? 'Catatan tersimpan' : ''}
            </span>
            <button
              type="button"
              class="btn btn-sm lg:btn-xs btn-primary"
              onclick={handleSaveNote}
              disabled={savingNote || draftNote === (note || '')}
            >
              <Save class="w-3.5 h-3.5" aria-hidden="true" />
              {savingNote ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}
