<script lang="ts">
  import { visitors } from '../../backend/catalog-1.json';
  import type { CommissionReply, WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';
  import ReadError from './ReadError.svelte';
  import { tick } from 'svelte';
  import Icon from './lib/Icon.svelte';
  import { freePlaces } from './lib/counter';
  import Seal from './Seal.svelte';
  import Somnara from './Somnara.svelte';
  import Terms from './Terms.svelte';
  let {
    room,
    save,
    mail,
    openLoom,
    leave,
  }: {
    room: Workshop;
    save: WorkshopReply;
    openLoom: (order: string) => void;
    mail: (order: string | null) => void;
    leave: () => void;
  } = $props();
  const featured = $derived(
    save.letters.filter((letter) => letter.highlighted && letter.status === 'available'),
  );
  const inbox = $derived(save.letters.filter((letter) => letter.status !== 'resolved'));
  const history = $derived(save.letters.filter((letter) => letter.status === 'resolved'));
  let free = $derived(freePlaces(save.letters));
  async function retry() {
    const selected = room.order;
    await room.inspect(selected);
    await tick();
    if (selected === room.order) document.getElementById('recipient')?.focus();
  }

  async function decide(terms: CommissionReply, choice: 'accept' | 'decline') {
    await room.decide(terms, choice);
    await tick();
    if (room.order === terms.letter.id) document.getElementById('recipient')?.focus();
  }

  async function deliver(terms: CommissionReply) {
    await room.deliver(terms);
    await tick();
    if (room.order === terms.letter.id) document.getElementById('delivery-result')?.focus();
  }
  let atNight = $derived(save.summary?.phase === 'night');
  const names: Record<string, { name: string }> = visitors;
</script>

{#snippet actions(terms: CommissionReply)}
  {#if terms.canAccept || room.canDecline}
    <p class="consequences">
      {#if terms.canAccept}Accept reserves one place until delivery.{/if}
      {#if room.canDecline}Decline closes this offer for today without losing trust.{/if}
    </p>
  {/if}
  {#if atNight && terms.letter.status === 'crafted'}
    <p>Delivery frees a place and ends crafting until dawn. Hold keeps the dream on this letter.</p>
    <div class="actions">
      <button
        type="button"
        class="pana-button pana-button--primary"
        data-pana-haptic="press"
        disabled={room.decisionPending}
        onclick={() => deliver(terms)}
      >
        Deliver
      </button>
      <button
        type="button"
        class="pana-button pana-button--secondary"
        disabled={room.spendingFrozen}
        onclick={leave}
      >
        Hold
      </button>
    </div>
  {:else}
    <div class="actions">
      <button
        id="letter-loom"
        disabled={room.decisionPending}
        type="button"
        class="pana-button pana-button--secondary"
        onclick={() => openLoom(terms.letter.id)}
      >
        Preview at Loom
      </button>
      {#if terms.canAccept}
        <button
          type="button"
          class="pana-button pana-button--primary"
          data-pana-haptic="press"
          disabled={room.decisionPending}
          onclick={() => decide(terms, 'accept')}
        >
          Accept
        </button>
      {/if}
      {#if terms.letter.status === 'available'}<button
          type="button"
          id="later"
          class="pana-button pana-button--secondary"
          onclick={() => mail(null)}
        >
          Later
        </button>{/if}
      {#if room.canDecline}
        <button
          type="button"
          class="pana-button pana-button--ghost"
          data-pana-haptic="press"
          disabled={room.decisionPending}
          onclick={() => decide(terms, 'decline')}
        >
          Decline
        </button>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet list(letters: WorkshopReply['letters'])}
  <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
    {#each letters as letter (letter.id)}
      <li>
        <button
          class="pana-list__item pana-list__item--emphasized"
          type="button"
          id={'seal-' + letter.id}
          aria-current={room.order === letter.id ? 'true' : undefined}
          onclick={() => mail(letter.id)}
        >
          {#if save.settings.scale < 200}<span class="pana-list__start" aria-hidden="true">
              <Seal visitor={letter.visitor} />
            </span>{/if}
          <span class="pana-list__content">
            <span class="pana-list__title">{names[letter.visitor].name} · {letter.fee} G</span>
            <span class="pana-list__description">
              Due day {letter.dueDay}{letter.late ? ' · Late' : ''}{save.settings.scale >= 150
                ? ' · ' + letter.status
                : ''}
            </span>
          </span>
          {#if save.settings.scale < 150}<span class="pana-list__end">
              <span class="pana-badge">{letter.status}</span>
            </span>{/if}
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

<div class="desk" class:reading={room.order !== null}>
  <section aria-label="Letters" class="inbox">
    <div class="town"><Somnara letters={save.letters} /></div>
    <h1 tabindex="-1">Correspondence</h1>
    {#if !room.order}<p>{free} of 3 places free</p>{/if}
    {#if save.letters.length}
      {#if featured.length}
        <h2>Highlighted letters</h2>
        <div class="actions">
          {#each featured as letter (letter.id)}
            <button
              id={'highlight-' + letter.id}
              class="pana-button pana-button--secondary"
              type="button"
              onclick={() => mail(letter.id)}
            >
              {names[letter.visitor].name}
            </button>
          {/each}
        </div>
      {/if}
      {#if save.summary && save.summary.day > 1}<h2>All visitors</h2>{/if}
      {@render list(inbox)}
      {#if history.length}
        <h2>Earlier replies</h2>
        {@render list(history)}
      {/if}
    {:else}
      <div class="pana-empty-state">
        <div class="pana-empty-state__icon" aria-hidden="true">
          <Icon name="mail-01" class="pana-icon pana-icon--lg pana-icon--secondary" />
        </div>
        <div class="pana-empty-state__text">
          <h2 class="pana-empty-state__title">No letters today</h2>
          <p class="pana-empty-state__description">
            Return to the Workshop or ask Pana “Where did I leave off?”
          </p>
        </div>
      </div>
    {/if}
  </section>
  {#if room.order}
    <section id="commission" aria-label="Commission">
      {#if room.letterError}
        <ReadError
          title="Letter unavailable"
          error={room.letterError}
          loading={room.letterLoading}
          {retry}
          label="Try again"
        />
      {/if}
      {#if room.terms}
        {#key room.order}<Terms terms={room.terms} {free} {save} {room} {actions} />{/key}
      {:else if room.letterLoading}
        <div role="status">
          Opening the letter…
          <div aria-busy="true" aria-label="Loading terms">
            <div
              class="pana-skeleton"
              aria-hidden="true"
              style="--pana-skeleton-width:12rem;--pana-skeleton-height:1rem"
            ></div>
          </div>
        </div>
      {/if}
      {#if room.terms?.letter.status !== 'available' && !(atNight && room.terms?.letter.status === 'crafted')}
        <div class="actions">
          <button
            type="button"
            id="later"
            class="pana-button pana-button--secondary"
            onclick={() => mail(null)}
          >
            {room.terms?.letter.status === 'crafted' ? 'Hold until later' : 'All letters'}
          </button>
        </div>
      {/if}
    </section>
  {/if}
  <div class="exit">
    <button type="button" id="room" class="pana-button pana-button--secondary" onclick={leave}>
      Workshop
    </button>
  </div>
</div>

<style>
  h2 {
    font-size: var(--pana-font-size-heading);
    margin: var(--pana-space-4) 0 var(--pana-space-2);
  }
  .town {
    margin-bottom: var(--pana-space-4);
  }
  .inbox li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  :global(.pana-banner-frame) + .desk {
    margin-top: var(--pana-space-4);
  }
  .desk {
    display: grid;
    gap: var(--pana-space-4);
    grid-template-columns: minmax(0, 1fr);
    max-width: 540px;
    margin: auto;
  }
  h1 {
    font-family: var(--pana-font-family-serif);
    font-weight: var(--pana-font-weight-regular);
    margin: 0 0 var(--pana-space-3);
  }
  .consequences {
    color: var(--pana-color-text-secondary);
    font-size: var(--pana-font-size-secondary);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
  }
  #commission > .actions {
    margin-top: var(--pana-space-3);
  }
  @container (max-width: 175px) {
    h1 {
      font-size: var(--pana-font-size-heading);
    }
  }
  .reading .inbox {
    display: none;
  }
  @container (min-width:720px) {
    .desk.reading {
      max-width: none;
      grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr);
      column-gap: 5cqw;
      align-items: start;
    }
    .reading .inbox {
      display: block;
    }
    .reading section:last-of-type {
      grid-row: 1 / span 2;
      grid-column: 2;
    }
    .reading {
      grid-template-rows: auto 1fr;
    }
  }
</style>
