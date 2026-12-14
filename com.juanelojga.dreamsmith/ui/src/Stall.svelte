<script lang="ts">
  import Jar from './Jar.svelte';
  import type { Ingredient, SuppliesReply, Summary } from './lib/api';
  import type { SupplyPlace } from './Supplies.svelte';

  let {
    data,
    summary,
    item,
    stock,
    place,
    browse,
  }: {
    data: SuppliesReply;
    summary: Summary;
    item: Ingredient;
    stock: Record<string, number>;
    place: SupplyPlace;
    browse: (place: SupplyPlace) => void;
  } = $props();

  let quantity = $state('1');
  let units = $derived(Number(quantity));
  let valid = $derived(/^\d+$/.test(quantity) && units >= 1 && units <= 99);
  let total = $derived(units * (item.price ?? 0));
  let common = $derived(data.items.filter((j) => j.source === 'Common'));
  let bundle = $derived(common[0].sources.find((s) => s.id === 'bundle')?.status);
  let barter = $derived(data.items.find((j) => j.id === 'ECH')?.sources[0].status);
</script>

<div class="pana-card">
  <div class="quote">
    {#if place.scene === 'barter'}
      <h2 tabindex="-1">Market of Memories</h2>
      <p>One Silent Pearl for one Echo of the Passing Year. Once per cycle.</p>
      {#if data.barterAvailable}
        <p>{stock.PEA} → {stock.PEA - 1} Silent Pearl</p>
        <p>{stock.ECH} → {stock.ECH + 1} Echo of the Passing Year</p>
        <p>Gold stays at {summary.gold} G. No AP needed.</p>
      {:else if barter === 'traded'}<p>You have already made this trade.</p>
      {:else if barter === 'night'}<p>The market reopens at dawn.</p>
      {:else}<p>You need one Silent Pearl from the Vault.</p>{/if}
      <button
        class="pana-button pana-button--secondary"
        type="button"
        onclick={() => browse({ ...place, scene: 'stall' })}
      >
        Keep pearl
      </button>
    {:else}
      <Jar {item} large />
      <h2 tabindex="-1" id="jar-detail">{item.name}</h2>
      <p>{item.price} G each · {stock[item.id]} in stock</p>
      <div class="pana-field">
        <div class="pana-field__labels">
          <label class="pana-field__label" for="units">Quantity</label>
        </div>
        <div class="pana-field__control">
          <div class="pana-text-input pana-number-input">
            <input
              class="pana-text-input__input pana-number-input__input"
              type="text"
              inputmode="numeric"
              id="units"
              role="spinbutton"
              aria-valuemin="1"
              aria-valuemax="99"
              aria-valuenow={valid ? units : 1}
              aria-invalid={!valid}
              bind:value={quantity}
              onblur={() => {
                if (!valid) quantity = '1';
              }}
              onchange={(e) => (quantity = e.currentTarget.value)}
            />
          </div>
        </div>
      </div>
      <div role="status">
        {#if !valid}
          <p>Choose a quantity from 1 to 99.</p>
        {:else}
          <p>Total · {total} G</p>
          {#if total > summary.gold}<p>You do not have enough gold.</p>
          {:else}<p>Balance · {summary.gold} G → {summary.gold - total} G</p>{/if}
        {/if}
      </div>
      {#if summary.phase === 'night'}<p>The stall reopens at dawn.</p>{/if}
      <h3>Free bundle</h3>
      {#if data.bundleAvailable}
        <p>Available today · One of each common ingredient, even at night.</p>
        <p>{common.map((j) => j.name).join(' · ')}</p>
      {:else if bundle === 'claimed'}<p>Already claimed today.</p>
      {:else}<p>Available once a day at zero gold.</p>{/if}
      <h3>Market of Memories</h3>
      {#if barter === 'locked'}
        <p>Opens after your first trip or second delivery.</p>
      {:else}
        <button
          type="button"
          id="barter"
          class="pana-button pana-button--secondary"
          onclick={() => browse({ ...place, scene: 'barter' })}
        >
          Barter
        </button>
      {/if}
    {/if}
    <p class="hint">Preview only. No gold or ingredients change hands.</p>
  </div>
</div>

<style>
  .quote {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--pana-space-2);
  }
  .hint {
    font-size: var(--pana-font-size-secondary);
    color: var(--pana-color-text-secondary);
  }
</style>
