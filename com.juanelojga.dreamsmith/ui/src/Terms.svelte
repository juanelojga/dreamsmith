<script lang="ts">
  import { visitors, ingredients } from '../../backend/catalog-1.json';
  import { pana } from './lib/design';
  import DreamStill from './DreamStill.svelte';
  import Recovery from './Recovery.svelte';
  import LetterArt from './LetterArt.svelte';
  import Icon from './lib/Icon.svelte';
  import { deliverEvent, askEvent, type CommissionReply, type WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';
  let {
    terms,
    free,
    save,
    room,
    actions,
  }: {
    terms: CommissionReply;
    free: number;
    save: WorkshopReply;
    room: Workshop;
    actions: import('svelte').Snippet<[CommissionReply]>;
  } = $props();
  let letter = $derived(terms.letter);
  const names: Record<string, { name: string }> = visitors;
  const jars: Record<string, { name: string; motif: string }> = ingredients;
  let motifs = $derived(terms.dream?.slots.split(',').map((id) => jars[id].motif) ?? []);
  const sequence = (slots: string) =>
    slots
      .split(',')
      .map((id) => jars[id].name)
      .join(' → ');
  const tiers = { R: 'Routine', P: 'Personal', L: 'Luxury', X: 'Experimental' };
  let width = $state(0);
  let comparison = $derived(terms.dream ? 'Target and woven traits' : 'Target traits');
  import { traits, layers, suggestion } from './lib/traits';
  let next = $derived(
    room.loom
      ? room.loom.slots.split(',').indexOf('-')
      : save.draft?.order === letter.id && save.draft.slots
        ? save.draft.slots.split(',').indexOf('-')
        : 0,
  );
  let name = $derived(names[letter.visitor].name);
  let critical = $derived(traits.filter((_, i) => terms.weights[i] === 2));
  let previous = $derived(
    save.letters.find(
      (item) =>
        item.visitor === letter.visitor &&
        item.dueDay < letter.dueDay &&
        item.status === 'resolved',
    )?.reply,
  );
  let clue = $state<HTMLElement>();
  $effect(() => {
    const outcome = room.recovery;
    if (
      outcome?.phase === 'confirmed' &&
      outcome.event === askEvent &&
      outcome.result.revision === terms.revision &&
      outcome.result.letter?.id === letter.id &&
      document.activeElement?.id === 'ask'
    )
      clue?.scrollIntoView?.({ block: 'nearest' });
  });
</script>

<div class="pana-card">
  <div class="sheet">
    <LetterArt visitor={letter.visitor} known={!!letter.clue} />
    <h2 tabindex="-1" id="recipient">{name} <span class="pana-badge">{letter.status}</span></h2>
    {#if previous && terms.canAsk}<p>Last time · {previous}</p>{/if}
    <p class="request">{letter.request}</p>
    <p>
      {tiers[letter.tier]} · {letter.fee} G base · Due day {letter.dueDay}{letter.late
        ? ' · Late'
        : ''}
    </p>
    <p>
      Required <strong>{terms.required}</strong> · Forbidden
      <strong>{terms.forbidden ?? 'None'}</strong>
    </p>
    <div class="counter">
      <span class="places" aria-hidden="true">
        {#each [1, 2, 3] as place (place)}<i class:filled={place > free}></i>{/each}
      </span>
      {#if !free}<strong>All three places are taken.</strong>{:else}<span>
          {free} of 3 places free
        </span>{/if}
      {#if letter.status === 'available' && !terms.canAccept}
        <p>
          {free
            ? 'New Commissions wait until morning.'
            : 'Each accepted or crafted dream holds a place until delivery.'}
        </p>
      {/if}
    </div>
    {#if terms.canAsk}
      <details class="pana-collapsible">
        <summary class="pana-collapsible__trigger" id="meet">
          <span class="pana-collapsible__title">Meet {name}</span>
          <Icon name="arrow-down-01" class="pana-collapsible__chevron" />
        </summary>
        <div class="pana-collapsible__content">
          {#if letter.visitor === 'ROW'}<p>Rowan sets a brass compass on the counter.</p>
          {:else if letter.visitor === 'ORI'}<p>
              “I chart the stars all night. Just once, I’d like to float among them.”
            </p>{/if}
          {#if !letter.clue}<p>
              {critical[0]} and {critical[1].toLowerCase()} matter most to {name}.
            </p>{/if}
          <div class="ask">
            <button
              type="button"
              class="pana-button pana-button--primary"
              id="ask"
              aria-busy={room.recovery?.phase === 'sending' ? 'true' : undefined}
              aria-disabled={!room.canAsk}
              onclick={() => room.askClue()}
            >
              {letter.clue ? 'Ask again' : 'Ask for a clue'}
            </button>
            <span>Free · Trust {letter.trust}</span>
          </div>
        </div>
      </details>
    {/if}
    {#if room.recovery && room.recovery.phase !== 'confirmed' && room.recovery.phase !== 'sending'}
      <Recovery {room} />
    {/if}
    <div role="status" class:pana-visually-hidden={!letter.clue}>
      {#if letter.clue}
        <figure bind:this={clue} class="clue" aria-label={name + '’s clue'}>
          <blockquote>“{letter.clue}”</blockquote>
          <figcaption>
            {name}’s clue · <strong>{critical[0]} and {critical[1].toLowerCase()}</strong>
          </figcaption>
        </figure>
      {/if}
    </div>
    {#if letter.reply}<p>{letter.reply}</p>{/if}
    {#if letter.id === '1ORI' && letter.status === 'accepted'}
      <div>
        <h3>Orion’s first recipe</h3>
        {#if next >= 0}<p>Next socket · {layers[next]}</p>{/if}
        <p>Suggestion · {sequence(suggestion)}</p>
      </div>
    {/if}
    {#if terms.dream}
      <div class="dream">
        <h3>A dream for {name} <span class="pana-badge">{terms.dream.match}% match</span></h3>
        {#if save.summary?.phase === 'night' && letter.status === 'crafted'}
          <DreamStill {motifs} />
        {/if}
        {#if terms.projectedPayout !== null && terms.trustDelta !== null}
          <p>
            Projected payout · {terms.projectedPayout} G{letter.late
              ? ' · 10% late reduction included'
              : ''}
          </p>
          <p>
            Trust · {letter.trust} → {letter.trust + terms.trustDelta} ({terms.trustDelta > 0
              ? '+'
              : ''}{terms.trustDelta})
          </p>
        {:else if letter.payout !== null}
          <p id="delivery-result" tabindex="-1">Paid · {letter.payout} G · Trust {letter.trust}</p>
          {#if letter.status === 'delivered'}<p>Reply due at dawn.</p>{/if}
          {#if room.recovery?.phase === 'confirmed' && room.recovery.event === deliverEvent && room.recovery.result.letter?.dream === terms.dream.id}
            <Recovery {room} />
          {/if}
        {/if}
        <p>Recipe {terms.dream.recipe} · Woven day {terms.dream.day}</p>
        <p>{sequence(terms.dream.slots)}</p>
      </div>
    {/if}
    {@render actions(terms)}
    <div bind:clientWidth={width}>
      <h3>{comparison}</h3>
      <p>Critical traits count twice.</p>
      {#if width && width < 305}
        {#each traits as trait, i (trait)}
          <div class="stack" class:critical={terms.weights[i] === 2}>
            <strong>{trait}</strong>
            <p>
              Target {terms.target[i]}{#if terms.dream}
                · Woven {terms.dream.traits[i]}{/if} · Weight ×{terms.weights[i]}
            </p>
          </div>
        {/each}
      {:else}
        {#key !!terms.dream}
          <div class="pana-table-scroll">
            <table
              class="pana-table pana-table--compact"
              aria-label={comparison}
              data-pana-table
              use:pana={['PanaTable']}
            >
              <thead>
                <tr>
                  <th scope="col" data-key="trait" data-width="1fr" data-min-width="100">Trait</th>
                  <th scope="col" data-key="target" data-width="66px" data-align="end">Target</th>
                  {#if terms.dream}<th
                      scope="col"
                      data-key="woven"
                      data-width="68px"
                      data-align="end"
                    >
                      Woven
                    </th>{/if}
                  <th scope="col" data-key="weight" data-width="71px" data-align="end">Weight</th>
                </tr>
              </thead>
              <tbody>
                {#each traits as trait, i (trait)}
                  <tr data-key={trait}>
                    <td><span class:critical={terms.weights[i] === 2}>{trait}</span></td>
                    <td data-align="end">{terms.target[i]}</td>
                    {#if terms.dream}<td data-align="end">{terms.dream.traits[i]}</td>{/if}
                    <td data-align="end">
                      <span class:critical={terms.weights[i] === 2}>×{terms.weights[i]}</span>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/key}
      {/if}
    </div>
  </div>
</div>

<style>
  .sheet {
    grid-template-columns: minmax(0, 1fr);
    display: grid;
    gap: var(--pana-space-3);
  }
  .sheet h2 {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
    margin: 0;
  }
  .counter {
    display: flex;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
    align-items: center;
    color: var(--pana-color-text-secondary);
    font-size: var(--pana-font-size-secondary);
  }
  .places {
    display: flex;
    gap: var(--pana-space-1);
  }
  .places i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1px solid currentColor;
  }
  .places .filled {
    background: currentColor;
  }

  .ask {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--pana-space-3);
    margin-top: var(--pana-space-3);
    font-size: var(--pana-font-size-secondary);
  }
  .clue {
    margin: 0;
    scroll-margin-block: var(--pana-space-4);
    padding: var(--pana-space-3) var(--pana-space-4);
    background: var(--pana-color-accent-muted);
    border-inline-start: 3px solid var(--pana-color-accent);
    border-radius: var(--pana-radius-element);
  }
  blockquote {
    margin: 0 0 var(--pana-space-2);
    font-family: var(--pana-font-family-serif);
    font-size: var(--pana-font-size-title);
  }
  figcaption {
    font-size: var(--pana-font-size-secondary);
  }
  @container (max-width: 260px) {
    .clue {
      padding-inline: var(--pana-space-2);
    }
    blockquote {
      font-size: var(--pana-font-size-large);
    }
  }
  .request {
    font-family: var(--pana-font-family-serif);
    font-size: var(--pana-font-size-title);
  }
  .stack {
    border-top: 1px solid var(--pana-color-border);
    padding-block: var(--pana-space-2);
  }
  .dream {
    display: grid;
    gap: var(--pana-space-1);
  }
  .critical {
    color: var(--pana-color-text-link);
    font-weight: var(--pana-font-weight-semibold);
  }
</style>
