<script lang="ts">
  import type { WorkshopReply } from './lib/api';
  import Icon from './lib/Icon.svelte';

  import { milestones } from '../../backend/catalog-1.json';

  let { save }: { save: WorkshopReply } = $props();
  let repaired = $derived(save.summary?.repaired);
  let stations = $derived([
    ['wrench-01', 'Loom', repaired ? 'Shuttle mended' : 'The shuttle needs mending'],
    ['mail-01', 'Correspondence', repaired ? 'Visitor letters' : 'Opens when the Loom is mended'],
    ['archive-02', 'Vault', 'Ingredient jars and supplies'],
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
    ['clipboard', 'Ledger', 'Gold, supplies and the day’s work'],
  ]);
  let blooming = $derived(save.unlocks.includes('blooming'));
  let rooted = $derived(save.unlocks.includes('rooted'));
</script>

<section aria-labelledby="stations">
  <h2 id="stations">Workshop stations</h2>
  <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
    {#each stations as [icon, title, detail] (title)}
      <li class="pana-list__item pana-list__item--emphasized">
        {#if save.settings.scale < 200}<span class="pana-list__start" aria-hidden="true">
            <Icon name={icon} />
          </span>{/if}
        <span class="pana-list__content">
          <span class="pana-list__title">{title}</span>
          <span class="pana-list__description">{detail}</span>
        </span>
      </li>
    {/each}
  </ul>
  <div class="tree">
    <h3>
      Midnight Tree <span class="pana-badge">
        {blooming ? 'Blooming' : rooted ? 'Rooted' : 'Locked'}
      </span>
    </h3>
    {#if !blooming}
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
