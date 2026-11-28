<script>
  import { tick } from 'svelte';
  import { Check, ChevronDown, Search, X } from '@lucide/svelte';

  let {
    options = [],
    value = $bindable(''),
    placeholder = 'Pilih...',
    searchPlaceholder = 'Cari...',
  } = $props();

  let open = $state(false);
  let query = $state('');
  let containerEl = $state(null);
  let inputEl = $state(null);

  const filteredOptions = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  });

  async function toggleOpen() {
    open = !open;
    if (open) {
      query = '';
      await tick();
      inputEl?.focus();
    }
  }

  function selectOption(opt) {
    value = opt;
    open = false;
    query = '';
  }

  function clearValue(e) {
    e.stopPropagation();
    value = '';
    query = '';
  }

  function handleWindowClick(e) {
    if (open && containerEl && !containerEl.contains(e.target)) {
      open = false;
    }
  }

  function handleKeydown(e) {
    if (e.key === 'Escape' && open) {
      open = false;
    }
  }
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div class="relative w-full" bind:this={containerEl}>
  <div
    role="button"
    tabindex="0"
    class="input input-sm input-bordered w-full flex items-center justify-between gap-1.5 cursor-pointer bg-base-100 pr-2"
    onclick={toggleOpen}
    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggleOpen())}
  >
    <span class="truncate text-xs {value ? 'text-base-content font-medium' : 'text-base-content/60'}">
      {value || placeholder}
    </span>

    <div class="flex items-center gap-0.5 shrink-0">
      {#if value}
        <button
          type="button"
          class="btn btn-ghost btn-xs btn-square h-5 w-5 min-h-0"
          onclick={clearValue}
          aria-label="Hapus pilihan"
        >
          <X class="w-3 h-3 text-base-content/60" />
        </button>
      {/if}
      <ChevronDown class="w-3.5 h-3.5 text-base-content/60 transition-transform {open ? 'rotate-180' : ''}" />
    </div>
  </div>

  {#if open}
    <div class="absolute left-0 right-0 mt-1 z-50 rounded-box bg-base-100 border border-base-300 shadow-lg overflow-hidden">
      <div class="p-2 border-b border-base-200">
        <label class="input input-xs input-bordered flex items-center gap-1.5 w-full">
          <Search class="w-3.5 h-3.5 text-base-content/50 shrink-0" />
          <input
            bind:this={inputEl}
            type="text"
            class="grow"
            placeholder={searchPlaceholder}
            bind:value={query}
          />
        </label>
      </div>

      <ul class="max-h-60 overflow-y-auto p-1 text-xs">
        <li>
          <button
            type="button"
            class="w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between gap-2 hover:bg-base-200 {!value
              ? 'bg-primary/10 text-primary font-semibold'
              : ''}"
            onclick={() => selectOption('')}
          >
            <span class="truncate">{placeholder}</span>
            {#if !value}
              <Check class="w-3.5 h-3.5 shrink-0" />
            {/if}
          </button>
        </li>

        {#if filteredOptions.length === 0}
          <li class="px-2.5 py-3 text-center text-base-content/50">Tidak ditemukan</li>
        {:else}
          {#each filteredOptions as opt}
            <li>
              <button
                type="button"
                class="w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between gap-2 hover:bg-base-200 {value === opt
                  ? 'bg-primary/10 text-primary font-semibold'
                  : ''}"
                onclick={() => selectOption(opt)}
              >
                <span class="break-words">{opt}</span>
                {#if value === opt}
                  <Check class="w-3.5 h-3.5 shrink-0" />
                {/if}
              </button>
            </li>
          {/each}
        {/if}
      </ul>
    </div>
  {/if}
</div>
