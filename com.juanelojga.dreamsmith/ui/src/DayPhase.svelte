<script lang="ts">
  import { tick } from 'svelte';
  import { visitors } from '../../backend/catalog-1.json';
  import type { Summary, WorkshopReply } from './lib/api';
  import { outstanding } from './lib/counter';
  import { needsLesson, nightLocked, phaseTarget } from './lib/phase';
  import type { Workshop } from './lib/workshop.svelte';
  import type { SupplyPlace } from './Supplies.svelte';
  import Ledger from './Ledger.svelte';
  import Icon from './lib/Icon.svelte';

  let {
    room,
    save,
    summary,
    mail,
    browse,
  }: {
    room: Workshop;
    save: WorkshopReply;
    summary: Summary;
    mail: (order: string) => void;
    browse: (place: SupplyPlace) => void;
  } = $props();
  const names: Record<string, { name: string }> = visitors;
  let compact = $derived(save.settings.scale === 200);
  let work = $derived(outstanding(save.letters));
  let night = $derived(summary.phase === 'night');

  let heading: HTMLHeadingElement | undefined = $state();
  async function advance() {
    const from = summary.phase;
    await room.changePhase(save, phaseTarget(from));
    await tick();
    if (from !== summary.phase && document.activeElement === document.body) heading?.focus();
  }
</script>

{#if summary.phase === 'morning'}
  <button
    type="button"
    class="pana-button pana-button--secondary"
    disabled={room.spendingFrozen}
    aria-label="Begin afternoon"
    onclick={advance}
  >
    {compact ? 'Afternoon' : 'Begin afternoon'}
  </button>
{:else}
  <article aria-labelledby="phase-heading">
    <h2 bind:this={heading} tabindex="-1" id="phase-heading">
      {night ? 'Night ledger' : 'Before night'}
    </h2>
    <strong>{summary.ap} unused AP</strong>
    {#if work.length}
      <ul aria-label="Unfinished work">
        {#each work as letter (letter.id)}
          <li>
            {names[letter.visitor].name} · {letter.status === 'crafted'
              ? 'Ready to deliver'
              : 'Needs weaving'}
            {#if night && letter.status === 'crafted'}
              <div>
                <button
                  type="button"
                  class="pana-button pana-button--primary"
                  id={'delivery-' + letter.id}
                  aria-label={'Review ' + names[letter.visitor].name + '’s dream'}
                  onclick={() => mail(letter.id)}
                >
                  {compact ? 'Review' : 'Review delivery'}
                </button>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p>No unfinished letters.</p>
    {/if}
    {#if nightLocked(save)}
      <p>The first delivery is in. Crafting reopens at dawn.</p>
    {:else if !night && needsLesson(save)}
      {#if work.some((l) => l.id === '1ORI')}
        <button
          type="button"
          class="pana-button pana-button--primary"
          id="phase-loom"
          aria-label="Weave for Orion"
          onclick={() => browse({ scene: 'loom', order: '1ORI' })}
        >
          {compact ? 'Weave' : 'Weave for Orion'}
        </button>
      {:else}
        <button
          type="button"
          id="phase-letter"
          class="pana-button pana-button--primary"
          onclick={() => mail('1ORI')}
        >
          {compact ? 'Read letter' : 'Read Orion’s letter'}
        </button>
      {/if}
    {:else}
      <p>
        Crafting pauses at night. Return to the afternoon before your first delivery to weave again.
      </p>
      <button
        type="button"
        class="pana-button pana-button--primary"
        disabled={room.spendingFrozen}
        aria-label={night ? 'Return to afternoon' : undefined}
        onclick={advance}
      >
        {#if night}
          {compact ? 'Return' : 'Return to afternoon'}
        {:else}
          {#if !compact}<Icon name="moon-02" />{/if}
          Begin night
        {/if}
      </button>
    {/if}
    {#if night}
      <Ledger {room} {save} {summary} {mail} />
    {/if}
  </article>
{/if}

<style>
  article {
    grid-template-columns: minmax(0, 1fr);
    display: grid;
    gap: var(--pana-space-2);
    justify-items: start;
  }
  ul {
    padding: 0;
    margin: 0;
    list-style: none;
  }
</style>
