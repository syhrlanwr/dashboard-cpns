<script>
  import { X } from '@lucide/svelte';
  import { formatNumber, formatSalaryRange, splitEducationList } from './formatters.js';

  let { open = false, items = [], onRemove, onClose } = $props();

  let dialogEl = $state(null);

  $effect(() => {
    if (!dialogEl) return;
    if (open && !dialogEl.open) {
      dialogEl.showModal();
    } else if (!open && dialogEl.open) {
      dialogEl.close();
    }
  });
</script>

<dialog bind:this={dialogEl} class="modal" onclose={onClose}>
  <div class="modal-box w-full max-w-6xl max-h-[90vh] p-4 sm:p-6 space-y-4">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold">Perbandingan Formasi ({items.length})</h2>
        <p class="text-xs text-base-content/65">
          Bandingkan kuota, penghasilan, batas usia, dan rincian persyaratan sebelum menentukan pilihan.
        </p>
      </div>
      <button
        type="button"
        class="btn btn-sm btn-ghost btn-square"
        aria-label="Tutup perbandingan"
        onclick={onClose}
      >
        <X class="w-4 h-4" aria-hidden="true" />
      </button>
    </div>

    {#if items.length === 0}
      <p class="text-sm text-base-content/75 py-6 text-center">
        Belum ada formasi yang dipilih untuk dibandingkan.
      </p>
    {:else}
      <div class="grid grid-cols-1 {items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-4 items-start">
        {#each items as item (item.id)}
          {@const eduList = splitEducationList(item.nama_pendidikan)}
          {@const reqList = item.persyaratan || []}
          <div class="card bg-base-200/50 border border-base-300">
            <div class="card-body p-4 gap-3 text-xs">
              <div class="flex items-start justify-between gap-2">
                <div class="space-y-1 min-w-0">
                  <span class="badge badge-xs badge-primary">{item.jenis_formasi}</span>
                  <h3 class="font-bold text-sm leading-snug break-words">{item.nama_jabatan}</h3>
                  <p class="text-base-content/70">{item.instansi}</p>
                </div>
                <button
                  type="button"
                  class="btn btn-ghost btn-xs btn-square shrink-0"
                  aria-label={`Hapus ${item.nama_jabatan} dari perbandingan`}
                  onclick={() => onRemove?.(item.id)}
                >
                  <X class="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <dl class="space-y-2.5 border-t border-base-300 pt-2.5">
                <div class="flex justify-between gap-2">
                  <dt class="text-base-content/65">Kuota</dt>
                  <dd class="font-bold text-primary tabular-nums">{formatNumber(item.jumlah)} orang</dd>
                </div>
                <div class="flex justify-between gap-2">
                  <dt class="text-base-content/65">Penghasilan</dt>
                  <dd class="font-semibold text-right">
                    {formatSalaryRange(item.penghasilan_min, item.penghasilan_max)}
                  </dd>
                </div>
                <div class="flex justify-between gap-2">
                  <dt class="text-base-content/65">Batas Usia</dt>
                  <dd class="font-medium">{item.usia_min ?? '-'} – {item.usia_max ?? '-'} tahun</dd>
                </div>
                <div>
                  <dt class="text-base-content/65 mb-0.5">Lokasi Penempatan</dt>
                  <dd class="font-medium break-words">{item.lokasi_formasi || '-'}</dd>
                </div>
                <div>
                  <dt class="text-base-content/65 mb-1">Pendidikan ({eduList.length})</dt>
                  <dd class="flex flex-wrap gap-1">
                    {#each eduList.slice(0, 6) as edu}
                      <span class="inline-block rounded-field bg-base-100 border border-base-300 px-1.5 py-0.5 text-[11px]">
                        {edu}
                      </span>
                    {/each}
                    {#if eduList.length > 6}
                      <span class="text-[11px] text-base-content/75">+{eduList.length - 6} lainnya</span>
                    {/if}
                  </dd>
                </div>
                <div class="border-t border-base-300 pt-2.5">
                  <dt class="text-base-content/75 font-semibold mb-1.5">
                    Persyaratan ({reqList.length})
                  </dt>
                  {#if reqList.length === 0}
                    <dd class="text-base-content/75">Tidak ada rincian persyaratan khusus.</dd>
                  {:else}
                    <dd>
                      <ol class="space-y-1.5">
                        {#each reqList as req, idx (req.id || idx)}
                          <li class="bg-base-100 border border-base-300 rounded-field p-2 flex items-start gap-2">
                            <span class="badge badge-xs badge-primary mt-0.5 shrink-0">{idx + 1}</span>
                            <div class="space-y-1 min-w-0">
                              <p class="leading-relaxed text-base-content/85 break-words">{req.nama}</p>
                              {#if req.jenis_formasi_nama}
                                <span class="inline-block rounded-field bg-error/15 text-error px-1.5 py-0.5 text-[11px] font-medium">
                                  Wajib bagi {req.jenis_formasi_nama}
                                </span>
                              {/if}
                            </div>
                          </li>
                        {/each}
                      </ol>
                    </dd>
                  {/if}
                </div>
              </dl>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
  <form method="dialog" class="modal-backdrop">
    <button type="submit">Tutup</button>
  </form>
</dialog>
