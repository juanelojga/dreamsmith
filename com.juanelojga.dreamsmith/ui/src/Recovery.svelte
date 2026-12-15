<script lang="ts">
  import { ingredients, visitors, domains } from '../../backend/catalog-1.json';
  import Icon from './lib/Icon.svelte';
  import { endDayEvent, deliverEvent, decisionEvent, repairEvent, phaseEvent } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';

  let { room }: { room: Workshop } = $props();
  const names: Record<string, { name: string }> = visitors;
  const jars: Record<string, { name: string }> = ingredients;
  let status = $derived(room.recovery);
  let result = $derived(status?.phase === 'confirmed' ? status.result : null);
  let slots = $derived(status?.phase === 'confirmed' ? result?.dream?.slots : status?.slots);
  let busyLabel = $derived(
    status?.phase === 'sending'
      ? 'Saving'
      : status?.phase === 'checking'
        ? 'Checking your receipt'
        : undefined,
  );
  let banner = $state<HTMLDivElement>();
  $effect(() => {
    if (!banner) return;
    if (status?.phase === 'uncertain') banner.querySelector('button')?.focus();
    else if (status?.phase === 'failed') banner.scrollIntoView?.({ block: 'nearest' });
  });
  let problem = $derived(status?.phase === 'uncertain' || status?.phase === 'failed');
</script>

{#if status}
  <div bind:this={banner} class="pana-banner-frame" role={problem ? 'alert' : 'status'}>
    <div
      class="pana-banner"
      role="group"
      aria-busy={busyLabel ? 'true' : undefined}
      aria-label={busyLabel}
      class:pana-banner--info={!problem && !result}
      class:pana-banner--success={!!result}
      class:pana-banner--warning={status.phase === 'uncertain'}
      class:pana-banner--error={status.phase === 'failed'}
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
          {#if status.phase === 'confirmed'}
            {#if status.event === endDayEvent && result?.summary}
              {status.recovered ? 'Receipt · ' : ''}Day {result.summary.day} begins · {result
                .summary.gold} G · {result.summary.ap} AP
            {:else if status.event === phaseEvent && result?.summary}
              {status.recovered ? 'Receipt' : 'Saved'} · Day {result.summary.day} · {result.summary
                .phase}
            {:else if status.event === deliverEvent && result?.letter}
              {status.recovered ? 'Receipt · ' : ''}Dream delivered to {names[result.letter.visitor]
                .name}
            {:else if status.event === 'new_game'}
              Workshop started
            {:else if status.event === repairEvent}
              Loom mended
            {:else if status.event === decisionEvent && result?.letter}
              {names[result.letter.visitor].name}’s letter {result.letter.status}
            {:else}
              {result?.dream ? 'Dream woven' : 'Save confirmed'}
            {/if}
          {:else if status.phase === 'failed'}
            Review your action
          {:else if status.phase === 'uncertain'}
            Save not yet confirmed
          {:else}
            {busyLabel}…
          {/if}
        </div>
        {#if 'message' in status}
          <div class="pana-banner__description">{status.message}</div>
        {:else if status.phase === 'confirmed' && status.event === repairEvent && result?.letter}
          <div class="pana-banner__description">
            The gold stitch revealed Orion’s letter in the Grimoire.
          </div>
        {:else if status.phase === 'confirmed' && status.recovered && result?.placesLeft !== undefined}
          <div class="pana-banner__description">
            Receipt · {result.placesLeft} of 3 places free at the time
          </div>
        {:else if result?.influenceDelta && result.changes}
          <div class="pana-banner__description">
            +{result.changes.gold} G · Trust {result.changes.trust && result.changes.trust > 0
              ? '+'
              : ''}{result.changes.trust}
            {#each result.influenceDelta as delta, i (i)}
              {#if delta}
                · {Object.keys(domains)[i]} +{delta}{/if}
            {/each}
            {#each result.changes.stock ?? [] as gift (gift.item)}
              <p>Tree gift · {jars[gift.item].name}</p>
            {/each}
          </div>
        {:else if result?.replies}
          <div class="pana-banner__description">
            {#each result.replies as reply (reply.visitor)}
              <p>{names[reply.visitor].name} · {reply.text}</p>
            {/each}
            {#if result.summary?.day === 2}
              <p>The map, stall and journal are open. Meet all eight visitors in Correspondence.</p>
            {/if}
          </div>
        {:else if result?.run}
          <div class="pana-banner__description">Workshop {result.run} · First morning</div>
        {:else if result?.dream}
          <div class="pana-banner__description">
            Dream {result.dream.id} · {result.dream.match}% match
            {#each result.changes?.discoveries ?? [] as id (id)}
              {@const pair = result.reactions?.find((r) => r.id === id)}
              {#if pair}<p>Discovered · {pair.name}</p>{/if}
            {/each}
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
      {#if status.phase === 'uncertain'}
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
