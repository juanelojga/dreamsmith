<script module lang="ts">
  export interface SupplyPlace {
    scene: 'vault' | 'loom' | 'map' | 'stall' | 'barter' | 'tree';
    order?: string;
    reserve?: boolean;
    route?: string;
    item?: string;
  }
</script>

<script lang="ts">
  import type { Workshop } from './lib/workshop.svelte';
  import type { Draft, Summary } from './lib/api';
  import Tree from './Tree.svelte';
  import Loom from './Loom.svelte';
  import { traits } from './lib/traits';
  import VaultNotes from './VaultNotes.svelte';
  import Jar from './Jar.svelte';
  import Routes from './Routes.svelte';
  import Stall from './Stall.svelte';
  import ReadError from './ReadError.svelte';

  let {
    room,
    summary: current,
    draft,
    place,
    browse,
    leave,
  }: {
    room: Workshop;
    summary: Summary;
    draft: Draft | null;
    place: SupplyPlace;
    browse: (place: SupplyPlace) => void;
    leave: () => void;
  } = $props();
  const sourceNames: Record<string, string> = {
    stall: 'Stall',
    bundle: 'Free bundle',
    barter: 'Market of Memories',
    tree: 'Tree gift',
    forest: 'Forest',
    sea: 'Sea',
    library: 'Library',
  };
  const statusLabels = {
    open: 'available',
    locked: 'locked',
    night: 'opens at dawn',
    lowAP: 'needs 2 AP',
    needsZeroGold: 'available at zero gold',
    claimed: 'claimed today',
    needsPearl: 'needs a Silent Pearl',
    traded: 'traded this cycle',
    granted: 'granted this cycle',
  };
  let data = $derived(room.supplies);
  let summary = $derived(data?.summary ?? current);
  const titles = {
    vault: 'Dream Vault',
    loom: 'Loom',
    map: 'Town map',
    stall: 'Stall',
    barter: 'Barter',
    tree: 'Shared dream',
  };
  let selling = $derived(place.scene === 'stall' || place.scene === 'barter');
  let jars = $derived(data?.items.filter((jar) => !selling || jar.price !== null) ?? []);
  let names = $derived(Object.fromEntries(data?.items.map((j) => [j.id, j.name]) ?? []));
  let item = $derived(jars.find((jar) => jar.id === place.item) ?? jars[0]);
  let stock = $derived(Object.fromEntries(data?.stock.map((j) => [j.item, j.quantity]) ?? []));
  let slots = $derived(room.loom?.slots ?? draft?.slots);
  let loom = $derived(place.scene === 'loom');
</script>

<section aria-label="Supplies">
  <header>
    <h1 tabindex="-1">{titles[place.scene]}</h1>
    <button
      id="leave-supplies"
      type="button"
      class="pana-button pana-button--secondary"
      onclick={leave}
    >
      Workshop
    </button>
  </header>
  <p>Day {summary.day} · {summary.gold} G · {summary.ap} AP</p>
  {#if room.suppliesError}
    <ReadError
      title="Supplies unavailable"
      error={room.suppliesError}
      loading={room.suppliesLoading}
      retry={() => room.readSupplies(true)}
    />
  {/if}
  {#if !data && room.suppliesLoading}
    <div role="status">
      Checking the Vault…
      <div aria-busy="true" aria-label="Loading supplies">
        <div class="pana-skeleton" aria-hidden="true" style="--pana-skeleton-height:6rem"></div>
      </div>
    </div>
  {:else if data && item}
    {#if place.scene === 'tree'}
      <Tree {room} {data} {names} />
    {:else if loom && room.loom && room.view}
      {#key room.loom}<Loom
          {room}
          loom={room.loom}
          save={room.view.workshop}
          selected={place.item}
          {data}
          {browse}
          {names}
          {stock}
        />{/key}
    {:else}
      <nav aria-label="Supply stations">
        <button
          type="button"
          id="loom"
          class="pana-button pana-button--secondary"
          onclick={() => browse({ scene: 'loom' })}
        >
          Loom
        </button>
        {#if place.scene !== 'vault'}<button
            id="vault"
            type="button"
            class="pana-button pana-button--secondary"
            onclick={() => browse({ ...place, reserve: false, scene: 'vault' })}
          >
            Vault
          </button>{/if}
        {#if data.routes.length}
          {#if place.scene !== 'map'}<button
              id="map"
              type="button"
              class="pana-button pana-button--secondary"
              onclick={() => browse({ ...place, reserve: false, scene: 'map' })}
            >
              Map
            </button>{/if}
          {#if !selling}<button
              id="stall"
              type="button"
              class="pana-button pana-button--secondary"
              onclick={() => browse({ ...place, reserve: false, scene: 'stall' })}
            >
              Stall
            </button>{/if}
        {:else}
          <p>Map and stall open after Orion’s first reply.</p>
        {/if}
      </nav>
      {#if place.scene === 'map'}
        <Routes routes={data.routes} {summary} {place} {names} {browse} />
      {:else}
        <div class="panes">
          <div class="detail">
            {#if selling}
              {#key item.id}
                <Stall {summary} {place} {stock} {item} {data} {browse} />
              {/key}
            {:else}
              <div class="pana-card">
                <Jar {item} large />
                <div class="label">
                  <h2 id="jar-detail" tabindex="-1">{item.name}</h2>
                  <p>{item.family} · {item.motif} motif · {item.domain}</p>
                  <p>
                    <strong>{stock[item.id]} in stock</strong> · Origin · {item.source === 'Common'
                      ? 'Starter jar'
                      : item.source}
                  </p>
                </div>
                {#if item.available}
                  <button
                    type="button"
                    id="take"
                    class="pana-button pana-button--primary"
                    onclick={() => browse({ scene: 'loom', item: item!.id })}
                  >
                    Take to Loom
                  </button>
                {/if}
                <dl>
                  {#each traits as trait, i (trait)}
                    <div>
                      <dt>{trait}</dt>
                      <dd>{item.traits[i]}</dd>
                    </div>
                  {/each}
                </dl>
                <h3>Where to find it</h3>
                <div class="sources">
                  {#each item.sources as source (source.id)}
                    {@const route = data.routes.find((r) => r.id === source.id)}
                    {#if route}
                      <button
                        id="source-route"
                        type="button"
                        class="pana-button pana-button--secondary"
                        onclick={() =>
                          browse({ ...place, reserve: false, scene: 'map', route: route.id })}
                      >
                        {sourceNames[route.id]} · {route.apCost} AP
                      </button>
                      <p>
                        {route.guarantee === item.id ? 'Guaranteed' : 'Possible bonus'} at {route.name}{source.status ===
                        'open'
                          ? ''
                          : ' · ' + statusLabels[source.status]}
                      </p>
                    {:else if source.id === 'stall' && source.status !== 'locked'}
                      <button
                        type="button"
                        id="source-stall"
                        class="pana-button pana-button--secondary"
                        onclick={() => browse({ scene: 'stall', item: item!.id })}
                      >
                        Stall · {item.price} G
                      </button>
                      {#if source.status === 'night'}<p>Stall reopens at dawn.</p>{/if}
                    {:else if source.id === 'barter' && source.status !== 'locked'}
                      <button
                        type="button"
                        id="exchange"
                        class="pana-button pana-button--secondary"
                        onclick={() => browse({ scene: 'barter' })}
                      >
                        Pearl barter
                      </button>
                      <p>Market of Memories · {statusLabels[source.status]}</p>
                    {:else}
                      <p>{sourceNames[source.id]} · {statusLabels[source.status]}</p>
                    {/if}
                  {/each}
                </div>
              </div>
            {/if}
          </div>
          <div>
            {#if !selling}
              <VaultNotes {data} {names} {browse} {slots} />
            {/if}
            <h2>{selling ? 'Stall prices' : 'Ingredient jars'}</h2>
            <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
              {#each jars as jar (jar.id)}
                <li>
                  <button
                    type="button"
                    id={'jar-' + jar.id}
                    class="pana-list__item pana-list__item--emphasized"
                    aria-current={jar.id === item.id ? 'true' : undefined}
                    onclick={() =>
                      browse({
                        ...place,
                        reserve: false,
                        scene: selling ? 'stall' : place.scene,
                        item: jar.id,
                      })}
                  >
                    {#if room.view?.workshop.settings.scale !== 200}
                      <span class="pana-list__start" aria-hidden="true"><Jar item={jar} /></span>
                    {/if}
                    <span class="pana-list__content">
                      <span class="pana-list__title">{jar.name}</span>
                      <span class="pana-list__description">
                        {stock[jar.id]} in stock · {selling ? jar.price + ' G' : jar.motif}
                      </span>
                    </span>
                  </button>
                </li>
              {/each}
            </ul>
          </div>
        </div>
      {/if}
    {/if}
  {/if}
</section>

<style>
  nav {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
    margin-top: var(--pana-space-3);
  }
  header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
    justify-content: space-between;
    margin-bottom: var(--pana-space-2);
  }
  h1 {
    margin: 0;
    font-family: var(--pana-font-family-serif);
    font-weight: var(--pana-font-weight-regular);
  }
  .sources {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
  }
  .sources p {
    font-size: var(--pana-font-size-secondary);
    color: var(--pana-color-text-secondary);
  }
  .label {
    margin-block: var(--pana-space-3);
  }
  .label h2 {
    margin: 0;
  }
  dl {
    font-size: var(--pana-font-size-secondary);
    margin: var(--pana-space-4) 0;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    display: grid;
    gap: var(--pana-space-1);
  }
  dl div {
    padding-inline-end: var(--pana-space-2);
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  @container (max-width:175px) {
    h1 {
      font-size: var(--pana-font-size-heading);
    }
  }
  @container (min-width:720px) {
    section {
      width: 100%;
    }
    .detail {
      position: sticky;
      top: var(--pana-space-4);
    }
  }
</style>
