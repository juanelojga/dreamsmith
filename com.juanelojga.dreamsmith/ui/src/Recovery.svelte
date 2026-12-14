<script lang="ts">
  import { ingredients, visitors } from '../../backend/catalog-1.json';
  import Icon from './lib/Icon.svelte';
  import { decisionEvent, repairEvent } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';

  let { room }: { room: Workshop } = $props();
  const names: Record<string, { name: string }> = visitors;
  const jars: Record<string, { name: string }> = ingredients;
  let state = $derived(room.recovery);
  let result = $derived(state?.phase === 'confirmed' ? state.result : null);
  let slots = $derived(state?.phase === 'confirmed' ? result?.dream?.slots : state?.slots);
  let busyLabel = $derived(
    state?.phase === 'sending'
      ? 'Saving'
      : state?.phase === 'checking'
        ? 'Checking your receipt'
        : undefined,
  );
  let problem = $derived(state?.phase === 'uncertain' || state?.phase === 'failed');
</script>

{#if state}
  <div class="pana-banner-frame" role={problem ? 'alert' : 'status'}>
    <div
      class="pana-banner"
      role="group"
      aria-busy={busyLabel ? 'true' : undefined}
      aria-label={busyLabel}
      class:pana-banner--info={!problem && !result}
      class:pana-banner--success={!!result}
      class:pana-banner--warning={state.phase === 'uncertain'}
      class:pana-banner--error={state.phase === 'failed'}
    >
      <div class="pana-banner__icon-wrap" aria-hidden="true">
        <span class="pana-banner__icon">
          <Icon
            name={problem ? 'alert-02' : result ? 'checkmark-circle-02' : 'information-circle'}
          />
        </span>
      </div>
      <div class="pana-banner__content">
        <div class="pana-banner__title">
          {#if state.phase === 'confirmed'}
            {#if state.event === 'new_game'}
              Workshop started
            {:else if state.event === repairEvent}
              Loom mended
            {:else if state.event === decisionEvent && result?.letter}
              {names[result.letter.visitor].name}’s letter {result.letter.status}
            {:else}
              {result?.dream ? 'Dream woven' : 'Save confirmed'}
            {/if}
          {:else if state.phase === 'failed'}
            Review your action
          {:else if state.phase === 'uncertain'}
            Save not yet confirmed
          {:else}
            {busyLabel}…
          {/if}
        </div>
        {#if 'message' in state}
          <div class="pana-banner__description">{state.message}</div>
        {:else if state.phase === 'confirmed' && state.event === repairEvent && result?.letter}
          <div class="pana-banner__description">
            The gold stitch revealed Orion’s letter in the Grimoire.
          </div>
        {:else if state.phase === 'confirmed' && state.recovered && result?.placesLeft !== undefined}
          <div class="pana-banner__description">
            Receipt · {result.placesLeft} of 3 places free at the time
          </div>
        {:else if result?.run}
          <div class="pana-banner__description">Workshop {result.run} · First morning</div>
        {:else if result?.dream}
          <div class="pana-banner__description">
            Dream {result.dream.id} · {result.dream.match}% match
          </div>
        {:else if result?.changes && (result.changes.gold || result.changes.ap)}
          <div class="pana-banner__description">
            Change · {result.changes.gold} G · {result.changes.ap} AP
          </div>
        {/if}
        {#if slots}
          <ol class="pana-banner__description" aria-label="Loom selections">
            {#each slots.split(',') as item, i (i)}
              <li>{item === '-' ? 'Empty' : jars[item]?.name}</li>
            {/each}
          </ol>
        {/if}
      </div>
      {#if state.phase === 'uncertain'}
        <div class="pana-banner__end">
          <button
            type="button"
            class="pana-button pana-button--secondary"
            onclick={() => room.checkAgain()}
          >
            Check again
          </button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .pana-banner__content {
    flex-basis: 14rem;
  }
  ol {
    display: flex;
    flex-wrap: wrap;
    gap: var(--pana-space-1) var(--pana-space-4);
    padding: 0;
    list-style: decimal inside;
  }
  @container (max-width: 540px) {
    ol {
      flex-direction: column;
    }
  }
</style>
