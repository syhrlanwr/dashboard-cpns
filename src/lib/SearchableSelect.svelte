<script>
  import { tick } from 'svelte';
  import { Check, ChevronDown, Search, X } from '@lucide/svelte';

  let {
    options = [],
    value = $bindable(''),
    label = 'Pilih opsi',
    placeholder = 'Pilih...',
    searchPlaceholder = 'Cari...',
  } = $props();

  let open = $state(false);
  let query = $state('');
  let activeIndex = $state(-1);
  let containerEl = $state(null);
  let inputEl = $state(null);
  let triggerEl = $state(null);
  let listboxEl = $state(null);

  const uid = Math.random().toString(36).slice(2, 9);
  const listboxId = `listbox-${uid}`;

  const MAX_VISIBLE_OPTIONS = 100;

  const filteredOptions = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  });

  const visibleOptions = $derived(filteredOptions.slice(0, MAX_VISIBLE_OPTIONS));

  // Index 0 represents "All / placeholder", 1..N represent visibleOptions
  const totalSelectable = $derived(1 + visibleOptions.length);
  const activeOptionId = $derived(
    open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
  );

  function scrollActiveIntoView() {
    if (!listboxEl || activeIndex < 0) return;
    const el = listboxEl.querySelector(`#${listboxId}-opt-${activeIndex}`);
    el?.scrollIntoView({ block: 'nearest' });
  }

  async function toggleOpen() {
    open = !open;
    if (open) {
      query = '';
      activeIndex = value ? filteredOptions.indexOf(value) + 1 : 0;
      await tick();
      inputEl?.focus();
      scrollActiveIntoView();
    }
  }

  function closePopover(restoreFocus = false) {
    open = false;
    query = '';
    if (restoreFocus) triggerEl?.focus();
  }

  function selectOption(opt) {
    value = opt;
    closePopover(true);
  }

  function clearValue() {
    value = '';
    query = '';
    triggerEl?.focus();
  }

  function handleWindowClick(e) {
    if (open && containerEl && !containerEl.contains(e.target)) {
      closePopover(false);
    }
  }

  async function handleKeydown(e) {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closePopover(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % totalSelectable;
      await tick();
      scrollActiveIntoView();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + totalSelectable) % totalSelectable;
      await tick();
      scrollActiveIntoView();
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      selectOption(activeIndex === 0 ? '' : visibleOptions[activeIndex - 1]);
    }
  }
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div class="relative w-full" bind:this={containerEl}>
  <div class="join w-full">
    <button
      bind:this={triggerEl}
      type="button"
      class="input input-sm input-bordered join-item flex-1 min-w-0 flex items-center justify-between gap-1.5 bg-base-100 text-left cursor-pointer"
      aria-label={label}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listboxId}
      onclick={toggleOpen}
    >
      <span class="truncate text-xs {value ? 'text-base-content font-medium' : 'text-base-content/75'}">
        {value || placeholder}
      </span>
      <ChevronDown
        class="w-3.5 h-3.5 text-base-content/75 shrink-0 transition-transform motion-reduce:transition-none {open ? 'rotate-180' : ''}"
        aria-hidden="true"
      />
    </button>

    {#if value}
      <button
        type="button"
        class="btn btn-sm btn-outline border-base-300 join-item px-2"
        onclick={clearValue}
        aria-label={`Hapus ${label}`}
      >
        <X class="w-3.5 h-3.5 text-base-content/70" aria-hidden="true" />
      </button>
    {/if}
  </div>

  {#if open}
    <div class="absolute left-0 right-0 mt-1 z-50 rounded-box bg-base-100 border border-base-300 shadow-lg overflow-hidden">
      <div class="p-2 border-b border-base-200">
        <label class="input input-xs input-bordered flex items-center gap-1.5 w-full">
          <Search class="w-3.5 h-3.5 text-base-content/70 shrink-0" aria-hidden="true" />
          <input
            bind:this={inputEl}
            type="text"
            class="grow"
            aria-label={searchPlaceholder}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            placeholder={searchPlaceholder}
            bind:value={query}
            oninput={() => (activeIndex = 0)}
          />
        </label>
      </div>

      <ul
        bind:this={listboxEl}
        id={listboxId}
        role="listbox"
        aria-label={label}
        class="max-h-60 overflow-y-auto p-1 text-xs"
      >
        <li id={`${listboxId}-opt-0`} role="option" aria-selected={!value}>
          <button
            type="button"
            class="w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between gap-2 hover:bg-base-200 {activeIndex === 0 ? 'bg-base-200' : ''} {!value
              ? 'bg-primary/15 text-lime-800 dark:text-lime-300 font-semibold'
              : ''}"
            onclick={() => selectOption('')}
          >
            <span class="truncate">{placeholder}</span>
            {#if !value}
              <Check class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {/if}
          </button>
        </li>

        {#if visibleOptions.length === 0}
          <li class="px-2.5 py-3 text-center text-base-content/70">Tidak ditemukan</li>
        {:else}
          {#each visibleOptions as opt, idx}
            <li id={`${listboxId}-opt-${idx + 1}`} role="option" aria-selected={value === opt}>
              <button
                type="button"
                class="w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between gap-2 hover:bg-base-200 {activeIndex === idx + 1 ? 'bg-base-200' : ''} {value === opt
                  ? 'bg-primary/15 text-lime-800 dark:text-lime-300 font-semibold'
                  : ''}"
                onclick={() => selectOption(opt)}
              >
                <span class="break-words">{opt}</span>
                {#if value === opt}
                  <Check class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {/if}
              </button>
            </li>
          {/each}
          {#if filteredOptions.length > MAX_VISIBLE_OPTIONS}
            <li class="px-2.5 py-1.5 text-center text-[11px] text-base-content/70 border-t border-base-200">
              Menampilkan {MAX_VISIBLE_OPTIONS} dari {filteredOptions.length} — ketik untuk mempersempit
            </li>
          {/if}
        {/if}
      </ul>
    </div>
  {/if}
</div>
