<script lang="ts">
  import type { SuppliesReply } from './lib/api';
  import type { SupplyPlace } from './Supplies.svelte';
  let {
    slots,
    data,
    names,
    browse,
  }: {
    slots?: string;
    data: SuppliesReply;
    names: Record<string, string>;
    browse: (place: SupplyPlace) => void;
  } = $props();
  let missing = $derived.by(() => {
    const ids = slots?.split(',') ?? [];
    return data.stock.flatMap(({ item, quantity }) => {
      const deficit = ids.filter((id) => id === item).length - quantity;
      return deficit > 0 ? [{ item, deficit }] : [];
    });
  });
</script>

{#if !data.items.some((jar) => jar.available)}
  <div class="pana-empty-state">
    <div class="pana-empty-state__text">
      <h2 class="pana-empty-state__title">The Vault is empty</h2>
      <p class="pana-empty-state__description">
        Select a jar to find its source or ask Pana “Where can I find a pearl?”
      </p>
    </div>
  </div>
{/if}
{#if missing.length}
  <article>
    <h3>Missing from your draft</h3>
    <ul class="pana-list pana-list--wrap" role="list">
      {#each missing as { item, deficit } (item)}
        <li>
          <button
            type="button"
            id={'missing-' + item}
            class="pana-list__item pana-list__item--emphasized"
            onclick={() => browse({ scene: 'vault', item })}
          >
            <span class="pana-list__content">
              <span class="pana-list__title">Missing {deficit} · {names[item]}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </article>
{/if}
{#if data.reserve.length}
  <article>
    <h3 id="town-supplies" tabindex="-1">Town supplies</h3>
    <p>Tree only · These gifts can’t be woven or traded.</p>
    <p>{data.reserve.map((j) => names[j.item] + ' × ' + j.quantity).join(' · ')}</p>
  </article>
{/if}

<style>
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
</style>
