<script lang="ts">
  import type { WorkshopReply } from './lib/api';
  import { destinations, shortcut } from './lib/shortcuts';
  import Icon from './lib/Icon.svelte';

  import { milestones } from '../../backend/catalog-1.json';

  import type { SupplyPlace } from './Supplies.svelte';
  let {
    save,
    openLetters,
    openLedger,
    browse,
  }: {
    browse: (place: SupplyPlace) => void;
    openLetters: () => void;
    openLedger: () => void;
    save: WorkshopReply;
  } = $props();
  let repaired = $derived(save.summary?.repaired);
  let stations = $derived([
    ['wrench-01', 'Loom', repaired ? 'Shuttle mended' : 'The shuttle needs mending'],
    ['mail-01', 'Correspondence', repaired ? 'Visitor letters' : 'Opens when the Loom is mended'],
    [
      'archive-02',
      'Vault',
      repaired ? 'Ingredient jars and supplies' : 'Opens when the Loom is mended',
    ],
    [
      'bookmark-02',
      'Grimoire',
      save.unlocks.includes('journal') ? 'Recipes and reactions' : 'Recipes and discoveries',
    ],
    [
      'sent',
      'Map',
      save.unlocks.includes('map') ? 'Three routes open' : 'Opens after Orion’s first reply',
    ],
    ...(save.unlocks.includes('stall') ? [['archive-02', 'Stall', 'Prices and exchanges']] : []),
    [
      'clipboard',
      'Ledger',
      save.summary?.phase === 'night'
        ? 'Gold, supplies and the day’s work'
        : 'Review the day’s work at night',
    ],
  ]);
  let destinationsByStation = $derived<Record<string, SupplyPlace['scene'] | undefined>>({
    Loom: 'loom',
    Vault: 'vault',
    Map: save.unlocks.includes('map') ? 'map' : undefined,
    Stall: 'stall',
  });
  let blooming = $derived(save.unlocks.includes('blooming'));
  let rooted = $derived(save.unlocks.includes('rooted'));
  function navigate(event: KeyboardEvent) {
    const key = shortcut(event);
    if (!key || document.querySelector('dialog[open], [aria-modal="true"], [popover]:popover-open'))
      return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        'input, textarea, select, [contenteditable], [role="textbox"], [role="dialog"], [role="menu"]',
      )
    )
      return;
    const index = save.settings.keys.indexOf(key);
    if (index < 0) return;
    event.preventDefault();
    document.getElementById('station-' + index)?.focus();
  }
</script>

<svelte:window onkeydown={navigate} />

<section aria-labelledby="station-0">
  <h2 id="station-0" tabindex="-1" aria-keyshortcuts={save.settings.keys[0]}>
    Workshop stations
    <span class="key-label" class:optional={!save.settings.labels}>
      <span class="pana-badge">{save.settings.keys[0]}</span>
    </span>
  </h2>
  <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
    {#each stations as [icon, title, detail] (title)}
      {#snippet stationLabel()}
        {#if save.settings.scale < 200}<span class="pana-list__start" aria-hidden="true">
            <Icon name={icon} />
          </span>{/if}
        <span class="pana-list__content">
          <span class="pana-list__title">{title}</span>
          <span class="pana-list__description">{detail}</span>
        </span>
      {/snippet}
      {@const index = destinations.indexOf(title)}
      {@const key = save.settings.keys[index]}
      {@const scene = destinationsByStation[title]}
      {@const ledger = title === 'Ledger' && save.summary?.phase === 'night'}
      {#if repaired && (title === 'Correspondence' || scene || ledger)}
        <li>
          <button
            type="button"
            class="pana-list__item pana-list__item--emphasized"
            id={key ? 'station-' + index : (scene ?? (ledger ? 'ledger' : 'letters'))}
            aria-keyshortcuts={key}
            onclick={scene ? () => browse({ scene }) : ledger ? openLedger : openLetters}
          >
            {@render stationLabel()}
            {#if key}<span class="key-label" class:optional={!save.settings.labels}>
                <span class="pana-badge">{key}</span>
              </span>{/if}
            <span class="pana-list__end" aria-hidden="true"><Icon name="arrow-right-01" /></span>
          </button>
        </li>
      {:else}
        <li
          class="pana-list__item pana-list__item--emphasized"
          id={key ? 'station-' + index : undefined}
          tabindex="-1"
          aria-keyshortcuts={key}
        >
          {@render stationLabel()}
          {#if key}
            <span class="key-label" class:optional={!save.settings.labels}>
              <span class="pana-badge">{key}</span>
            </span>
          {/if}
        </li>
      {/if}
    {/each}
  </ul>
  <div class="tree">
    <h3>
      Midnight Tree <span class="pana-badge">
        {blooming ? 'Blooming' : rooted ? 'Rooted' : 'Locked'}
      </span>
    </h3>
    {#if rooted || blooming}
      <button
        type="button"
        class="pana-button pana-button--primary"
        onclick={() => browse({ scene: 'tree' })}
      >
        Shared dream
      </button>
    {/if}
    {#if blooming}
      <button
        type="button"
        class="pana-button pana-button--secondary"
        id="reserve"
        onclick={() => browse({ scene: 'vault', reserve: true })}
      >
        Town supplies
      </button>
    {:else}
      {#if !rooted}<p>
          Takes root after {milestones.rooted.deliveries} deliveries or {milestones.rooted.routes} distinct
          routes.
        </p>{/if}
      <p>
        Blooms after {milestones.blooming.deliveries} deliveries or all {milestones.blooming.routes} routes
        in a cycle.
      </p>
    {/if}
  </div>
  <details class="pana-collapsible">
    <summary class="pana-collapsible__trigger">
      <span class="pana-collapsible__title">Field guide</span>
      <Icon name="arrow-down-01" class="pana-collapsible__chevron" />
    </summary>
    <div class="pana-collapsible__content">
      Read letters in the morning, weave in the afternoon and deliver at night. Closing the ledger
      brings dawn. To check your progress, ask Pana “Where did I leave off?”
    </div>
  </details>
</section>

<style>
  :is(h2, li, button):not(:hover, :focus) .optional {
    visibility: hidden;
  }
  h2:focus {
    outline: var(--pana-focus-ring-width) solid currentColor;
  }
</style>
