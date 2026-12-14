<script lang="ts">
  import type { SuppliesReply, Summary } from './lib/api';
  import type { SupplyPlace } from './Supplies.svelte';
  import LetterArt from './LetterArt.svelte';
  let {
    routes,
    place,
    browse,
    names,
    summary,
  }: {
    routes: SuppliesReply['routes'];
    place: SupplyPlace;
    browse: (place: SupplyPlace) => void;
    names: Record<string, string>;
    summary: Summary;
  } = $props();
  let selected = $derived(routes.find((r) => r.id === place.route) ?? routes[0]);
</script>

<div class="panes">
  <div class="pana-card">
    <LetterArt visitor="ROW" known={false} />
    <h2 id="jar-detail" tabindex="-1">{selected.name}</h2>
    <p>Guaranteed · {names[selected.guarantee]}</p>
    <p>One bonus · {selected.bonuses.map((id) => names[id]).join(' · ')}</p>
    <p>{selected.apCost} AP per trip · Free to inspect</p>
    {#if summary.ap < selected.apCost}<p>You do not have enough action points.</p>{/if}
    {#if summary.phase === 'night'}<p>Trips resume in the morning.</p>{/if}
    <button
      type="button"
      id="find"
      class="pana-button pana-button--secondary"
      onclick={() => browse({ scene: 'vault', item: selected.guarantee, route: selected.id })}
    >
      Open Vault
    </button>
  </div>
  <div>
    <h2>Routes</h2>
    <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
      {#each routes as route (route.id)}
        <li>
          <button
            id={route.id}
            type="button"
            class="pana-list__item pana-list__item--emphasized"
            aria-current={route.id === selected.id ? 'true' : undefined}
            onclick={() => browse({ ...place, route: route.id })}
          >
            <span class="pana-list__content">
              <span class="pana-list__title">{route.name} · {route.apCost} AP</span>
              <span class="pana-list__description">{names[route.guarantee]} guaranteed</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </div>
</div>

<style>
  h2,
  p {
    margin-block: var(--pana-space-2);
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
</style>
