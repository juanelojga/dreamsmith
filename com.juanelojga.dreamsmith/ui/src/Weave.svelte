<script lang="ts">
  import { tick } from 'svelte';
  import { visitors } from '../../backend/catalog-1.json';
  import type { Workshop } from './lib/workshop.svelte';
  import Jar from './Jar.svelte';

  let { room, ready, scale }: { room: Workshop; ready: boolean; scale: number } = $props();
  let dialog: HTMLDialogElement;
  let opener = $state<HTMLButtonElement>();
  let preparing = $state(false);
  let review = $state.raw<Awaited<ReturnType<Workshop['reviewWeave']>>>();
  let changed = $derived(
    review &&
      (review.revision !== room.view?.workshop.revision ||
        review.order !== room.loom?.order ||
        review.slots !== room.loom?.slots),
  );
  let ids = $derived(review?.slots.split(',') ?? []);
  let jars = $derived(
    Object.fromEntries(review?.supplies.items.map((item) => [item.id, item]) ?? []),
  );
  let stock = $derived(
    Object.fromEntries(review?.supplies.stock.map((row) => [row.item, row.quantity]) ?? []),
  );

  async function open() {
    if (preparing || dialog.open) return;
    preparing = true;
    review = await room.reviewWeave();
    preparing = false;
    await tick();
    if (!review || !dialog?.isConnected) return;
    opener?.focus({ preventScroll: true });
    dialog.returnValue = '';
    dialog.showModal();
  }

  function close() {
    if (dialog.returnValue === 'confirm' && review && !changed) void room.weave(review);
    review = undefined;
  }
</script>

{#if ready || preparing || review}
  <button
    bind:this={opener}
    type="button"
    class="pana-button pana-button--primary"
    disabled={preparing ||
      room.weaving ||
      room.draftConflict ||
      room.reviewingDraft ||
      !!room.error ||
      !!room.suppliesError ||
      (room.spendingFrozen && !room.checkpointPending)}
    aria-busy={preparing}
    onclick={open}
  >
    Weave for 1 AP
  </button>
{/if}

<dialog
  class="pana-dialog pana-dialog--alert"
  id="weave"
  role="alertdialog"
  aria-labelledby="weave-title"
  aria-describedby="weave-detail"
  style="--pana-dialog-width:440px"
  style:--pana-dialog-max-height={90 / (scale / 100) + 'dvh'}
  style:--pana-dialog-padding={scale >= 150 ? 'var(--pana-space-3)' : undefined}
  bind:this={dialog}
  onclose={close}
>
  {#if review}
    {@const summary = review.supplies.summary}
    {@const visitor = visitors[review.letter.visitor as keyof typeof visitors]}
    <form method="dialog" class="pana-dialog__form">
      <div class="pana-dialog__header">
        <div class="pana-dialog__titles">
          <h2 class="pana-dialog__title" id="weave-title">Weave for {visitor.name}?</h2>
        </div>
      </div>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Allow keyboard scrolling at large text sizes.) -->
      <div
        class="pana-dialog__content"
        id="weave-detail"
        role="region"
        aria-label="Weave costs"
        tabindex="0"
      >
        <div class="review">
          <p>
            {review.order} · {review.result.match}% match · {summary.phase === 'morning'
              ? 'Enters afternoon'
              : 'Afternoon'}
          </p>
          {#if !review.result.stable}
            <p role="alert">
              Stability {review.result.traits[6]} · Below 20. This experimental letter allows an unstable
              dream.
            </p>
          {/if}
          <ol aria-label="Socket order">
            {#each ids as id, i (i)}
              <li>
                <span class="medallion"><Jar item={jars[id]} /></span>
                <span aria-hidden="true">{id}</span><span class="pana-visually-hidden">
                  {jars[id].name}
                </span>
              </li>
            {/each}
          </ol>
          <strong>Vault after weaving</strong>
          {#each [...new Set(ids)] as id (id)}
            {@const count = ids.filter((item) => item === id).length}
            <p class="cost">
              <span>{jars[id].name} × {count}</span><span>{stock[id]} → {stock[id] - count}</span>
            </p>
          {/each}
          <p class="cost total">
            <strong>Spend 1 AP</strong><span>{summary.ap} AP → {summary.ap - 1} AP</span>
          </p>
          <p>This finishes the dream. You can’t undo a weave.</p>
          {#if changed}<p role="alert">The Workshop changed. Review it and try again.</p>
          {:else if room.error}<p role="alert">{room.error}</p>{/if}
        </div>
      </div>
      <div class="pana-dialog__footer">
        <!-- svelte-ignore a11y_autofocus (Start on the free option.) -->
        <button class="pana-button pana-button--secondary" value="cancel" autofocus>Adjust</button>
        <button
          class="pana-button pana-button--primary"
          value="confirm"
          disabled={changed || room.spendingFrozen}
        >
          Weave now
        </button>
      </div>
    </form>
  {/if}
</dialog>

<style>
  .review {
    display: grid;
    gap: var(--pana-space-2);
    font-variant-numeric: tabular-nums;
  }
  ol,
  .cost {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--pana-space-1);
    margin: 0;
    padding: 0;
  }
  ol {
    list-style: none;
    padding-block: var(--pana-space-2);
  }
  li {
    display: grid;
    justify-items: center;
    gap: var(--pana-space-1);
    font-size: var(--pana-font-size-secondary);
  }
  .medallion {
    display: grid;
    place-items: center;
    width: 2.75rem;
    aspect-ratio: 1;
    border: 1px solid var(--pana-color-border);
    background: var(--pana-color-accent-muted);
    border-radius: 50%;
  }
  .total {
    border-top: 1px solid var(--pana-color-border);
    padding-top: var(--pana-space-3);
  }
</style>
