<script lang="ts">
  import type { BookSelection, Workshop } from './lib/workshop.svelte';
  import { domains, visitors } from '../../backend/catalog-1.json';
  import Icon from './lib/Icon.svelte';
  import CycleRecord from './CycleRecord.svelte';
  import Dawn from './Dawn.svelte';
  import ReadError from './ReadError.svelte';
  let { room, navigate }: { room: Workshop; navigate: (selection: BookSelection) => void } =
    $props();
  let morning = $derived(room.selection === 'morning');
  let page = $derived(room.book?.entry);
  let closing = $derived(page?.replies.at(-1));
  const people: Record<string, { name: string }> = visitors;
</script>

<div class="archive">
  <h1 tabindex="-1">{morning ? 'Morning after Midnight' : 'Book of Years'}</h1>
  {#if room.bookError}
    <ReadError
      title="Book unavailable"
      error={room.bookError}
      loading={room.bookLoading}
      retry={() => room.readBook(room.selection)}
      label="Try again"
    />
  {/if}
  {#if !room.book && room.bookLoading}
    <div role="status" class="opening-status">
      Opening the Book…
      <div aria-busy="true" aria-label="Loading celebrations">
        <div
          class="pana-skeleton"
          aria-hidden="true"
          style="--pana-skeleton-width:10rem;--pana-skeleton-height:1rem"
        ></div>
      </div>
    </div>
  {:else if page}
    <div class="spread" class:morning>
      <div class="leaf">
        <p class="folio">Workshop {page.run} · Cycle {page.cycle}</p>
        <h2>{page.destiny}</h2>
        <Dawn
          illustration={page.illustration}
          interactive={morning}
          effects={room.view?.workshop.settings.effects ?? 0}
        />
        <p class="letter">{domains[page.destiny].line}</p>
        {#each page.details as detail, i (i)}
          <p>{detail}</p>
        {/each}
        {#if !morning && closing}
          <div class="pana-card pana-card--transparent">
            <h3 class="pana-card__title">Closing letter · {people[closing.visitor].name}</h3>
            <p>{closing.text}</p>
          </div>
        {/if}
      </div>
      {#if !morning}<div class="leaf"><CycleRecord {page} /></div>{/if}
    </div>
  {:else if room.book?.entries.length}
    <section aria-label="Celebrations">
      <ul class="pana-list pana-list--wrap" role="list">
        {#each room.book.entries as item (item.id)}
          <li class="index-row">
            <button
              class="pana-list__item pana-list__item--emphasized"
              type="button"
              id={'page-' + item.id}
              onclick={() => navigate(item.id)}
            >
              <span class="pana-list__content">
                <span class="pana-list__title">
                  {domains[item.destiny]?.line ? item.destiny : 'Unknown destiny'} · Cycle {item.cycle}
                </span>
                <span class="pana-list__description">
                  Workshop {item.run} · {item.emphasis} emphasis
                </span>
                <span class="pana-list__description">
                  {domains[item.destiny]?.line ?? 'Open this page to retry.'}
                </span>
              </span>
              <span class="pana-list__end" aria-hidden="true"><Icon name="arrow-right-01" /></span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {:else if room.book}
    <div class="pana-empty-state">
      <div class="pana-empty-state__text">
        <h2 class="pana-empty-state__title">No celebrations yet</h2>
        <p class="pana-empty-state__description">
          Return to the Workshop to reach Midnight or ask Pana “Where did I leave off?”
        </p>
      </div>
    </div>
  {/if}
  <div class="actions">
    {#if morning && page}
      <button
        type="button"
        id="open-page"
        class="pana-button pana-button--secondary"
        onclick={() => navigate(page!.id)}
      >
        Open Book page
      </button>
    {:else if room.selection !== 0}
      <button
        type="button"
        id="index"
        class="pana-button pana-button--secondary"
        onclick={() => navigate(0)}
      >
        All celebrations
      </button>
    {/if}
    <button
      type="button"
      id="leave-book"
      class="pana-button pana-button--primary"
      onclick={() => navigate(null)}
    >
      {room.view?.workshop.summary ? 'Continue' : 'Return to title'}
    </button>
  </div>
</div>

<style>
  .archive {
    display: grid;
    gap: var(--pana-space-5);
  }
  .index-row {
    display: grid;
  }
  .index-row + .index-row {
    border-top: var(--pana-border-width) solid var(--pana-color-border);
  }
  h1 {
    justify-self: center;
    font: var(--pana-font-weight-regular) 2rem/1.15 var(--pana-font-family-serif);
    text-align: center;
    margin: 0;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--pana-space-3);
    justify-content: center;
  }
  .spread {
    --paper: color-mix(in srgb, var(--pana-color-background-card), #daa151 9%);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    background: var(--paper);
    border: 1px solid color-mix(in srgb, #b77a3a 46%, transparent);
    border-radius: var(--pana-radius-container);
    box-shadow:
      0 3px var(--paper),
      0 4px #b4895655,
      0 7px var(--paper),
      0 8px #b4895655,
      0 12px 28px #32190014;
  }
  .morning {
    width: min(100%, 560px);
    margin-inline: auto;
  }
  .leaf {
    display: flex;
    flex-direction: column;
    gap: var(--pana-space-3);
    padding: clamp(var(--pana-space-4), 4cqw, 40px);
    min-width: 0;
  }
  .leaf + .leaf {
    border-top: 1px solid #b4895655;
  }
  .folio {
    font-size: var(--pana-font-size-secondary);
    color: var(--pana-color-text-secondary);
    letter-spacing: 0.06em;
  }
  .letter {
    font: italic 1.15rem/1.4 var(--pana-font-family-serif);
  }
  @container (min-width:720px) {
    .spread:not(.morning) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .leaf {
      background: linear-gradient(to left, #623e1d14, transparent 6%);
    }
    .leaf + .leaf {
      border-top: none;
      border-left: 1px solid #b4895655;
      background: linear-gradient(to right, #623e1d19, transparent 6%);
    }
  }
</style>
