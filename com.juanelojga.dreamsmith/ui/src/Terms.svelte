<script lang="ts">
  import { visitors, ingredients } from '../../backend/catalog-1.json';
  import LetterArt from './LetterArt.svelte';
  import Icon from './lib/Icon.svelte';
  import type { CommissionReply, WorkshopReply } from './lib/api';
  let { terms, free, save }: { terms: CommissionReply; free: number; save: WorkshopReply } =
    $props();
  let letter = $derived(terms.letter);
  const names: Record<string, { name: string }> = visitors;
  const jars: Record<string, { name: string }> = ingredients;
  const sequence = (slots: string) =>
    slots
      .split(',')
      .map((id) => jars[id].name)
      .join(' → ');
  const tiers = { R: 'Routine', P: 'Personal', L: 'Luxury', X: 'Experimental' };
  const traits = [
    'Serenity',
    'Wonder',
    'Nostalgia',
    'Adventure',
    'Imagination',
    'Mystery',
    'Stability',
  ];
  const layers = ['Foundation', 'Landscape', 'Emotion', 'Narrative', 'Awakening'];
  let next = $derived(
    save.draft?.order === letter.id && save.draft.slots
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
</script>

<div class="pana-card">
  <div class="sheet">
    <LetterArt visitor={letter.visitor} />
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
    {#if letter.clue}<p>“{letter.clue}”</p>{/if}
    {#if letter.reply}<p>{letter.reply}</p>{/if}
    {#if letter.id === '1ORI' && letter.status === 'accepted'}
      <div>
        <h3>Orion’s first recipe</h3>
        {#if next >= 0}<p>Next socket · {layers[next]}</p>{/if}
        <p>Suggestion · {sequence('MEL,MOO,LAU,OCE,PEA')}</p>
      </div>
    {/if}
    {#if terms.dream}
      <div class="dream">
        <h3>A dream for {name} <span class="pana-badge">{terms.dream.match}% match</span></h3>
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
          <p>Paid · {letter.payout} G · Trust {letter.trust}</p>
          {#if letter.status === 'delivered'}<p>Reply due at dawn.</p>{/if}
        {/if}
        <p>Recipe {terms.dream.recipe} · Woven day {terms.dream.day}</p>
        <p>{sequence(terms.dream.slots)}</p>
      </div>
    {/if}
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
          <p>{critical[0]} and {critical[1].toLowerCase()} matter most to {name}.</p>
          <p>Trust · {letter.trust}</p>
        </div>
      </details>
    {/if}
    <div>
      <h3>{terms.dream ? 'Target and woven traits' : 'Target traits'}</h3>
      <p>Critical traits count twice.</p>
      <div class="traits" class:woven={!!terms.dream}>
        <div class="trait guide">
          <span>Trait</span><span>Target</span>{#if terms.dream}<span>Woven</span>{/if}<span>
            Weight
          </span>
        </div>
        {#each traits as trait, i (trait)}
          <div class="trait" class:critical={terms.weights[i] === 2}>
            <span>{trait}</span>
            <span><small>Target </small>{terms.target[i]}</span>
            {#if terms.dream}<span><small>Woven </small>{terms.dream.traits[i]}</span>{/if}
            <span><small>Weight </small>×{terms.weights[i]}</span>
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .sheet {
    grid-template-columns: minmax(0, 1fr);
    container-type: inline-size;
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
  .sheet {
    display: grid;
    gap: var(--pana-space-3);
  }
  .request {
    font-family: var(--pana-font-family-serif);
    font-size: var(--pana-font-size-title);
  }
  .trait {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1/-1;
    gap: var(--pana-space-1);
    padding-block: var(--pana-space-1);
    font-variant-numeric: tabular-nums;
  }
  .trait span:not(:first-child) {
    text-align: right;
  }
  .traits {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(2, 4rem);
  }
  .woven {
    grid-template-columns: minmax(0, 1fr) repeat(3, 4rem);
  }
  .trait small {
    display: none;
  }
  .trait:not(.guide) {
    border-top: 1px solid var(--pana-color-border-subtle);
  }
  @container (max-width: 295px) {
    .traits {
      display: block;
    }
    .trait {
      display: flex;
      flex-wrap: wrap;
      column-gap: var(--pana-space-3);
    }
    .trait span:first-child {
      width: 100%;
    }
    .trait small {
      display: inline;
      color: var(--pana-color-text-secondary);
    }
    .guide {
      display: none;
    }
  }
  .guide {
    color: var(--pana-color-text-secondary);
    font-size: var(--pana-font-size-secondary);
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
