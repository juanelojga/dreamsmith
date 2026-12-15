<script lang="ts">
  import { tick } from 'svelte';
  import type { Loom } from './lib/loom.svelte';
  import type { Summary, SuppliesReply, WorkshopReply } from './lib/api';
  import type { SupplyPlace } from './Supplies.svelte';
  import { visitors } from '../../backend/catalog-1.json';
  import { layers, layerTraits, traits, suggestion } from './lib/traits';
  import { pana, type PanaDragOptions } from './lib/design';
  import Icon from './lib/Icon.svelte';
  import Weave from './Weave.svelte';
  import type { Workshop } from './lib/workshop.svelte';
  import Jar from './Jar.svelte';
  import DreamPreview from './DreamPreview.svelte';
  import ReadError from './ReadError.svelte';

  let {
    room,
    loom,
    save,
    selected,
    data,
    browse,
    names,
    stock,
  }: {
    room: Workshop;
    loom: Loom;
    save: WorkshopReply;
    selected?: string;
    data: SuppliesReply & { summary: Summary };
    browse: (place: SupplyPlace) => void;
    names: Record<string, string>;
    stock: Record<string, number>;
  } = $props();
  let ids = $derived(loom.slots.split(','));
  let next = $derived(ids.indexOf('-'));
  let jars = $derived(Object.fromEntries(data.items.map((item) => [item.id, item])));
  let result = $derived(loom.result?.revision === data.revision ? loom.result : null);
  let choices = $derived([
    { id: '', label: 'Practice' },
    ...save.letters.map((l) => ({
      id: l.id,
      label: visitors[l.visitor as keyof typeof visitors].name + ' · ' + l.id,
    })),
  ]);
  let active = $state(-1);
  let swapping = $state(false);
  let placed = $state(false);
  let over = $state(-1);
  let origin = $derived(selected && !placed && jars[selected] ? selected : '');
  let alternative = $derived(result?.alternatives.find((a) => a.slot === active + 1));
  let trial = $derived(result ? loom.trial : null);
  let board: HTMLUListElement;
  const drag: PanaDragOptions = {
    itemSelector: '[data-jar]',
    getId: (el) => el.dataset.jar!,
    renderFloating: (el) => el.cloneNode(true) as HTMLElement,
    lists: () =>
      Array.from(board.querySelectorAll<HTMLElement>('[data-socket]'), (el) => ({
        id: el.dataset.socket!,
        el,
      })),
    itemsIn: () => [],
    onMove: (_, target) => (over = target ? Number(target.list) : -1),
    onCancel: () => (over = -1),
    onDrop: () => {
      if (over >= 0 && origin) place(over, origin);
      over = -1;
    },
  };

  function reset() {
    if (loom.result) loom.close();
    swapping = false;
    active = -1;
  }
  async function focusSocket(i: number) {
    await tick();
    document.getElementById('socket-' + i)?.focus();
  }
  function place(i: number, item: string) {
    const updated = [...ids];
    updated[i] = item;
    if (swapping) updated[active] = ids[i];
    if (origin) placed = true;
    reset();
    void loom.edit(updated.join(','), item === '-' ? '' : item);
    void focusSocket(i);
  }
  function choose(i: number) {
    if (swapping) return place(i, ids[active]);
    if (origin) return place(i, origin);
    reset();
    active = i;
    void tick().then(() => document.getElementById('edit-layer')?.focus());
  }
  function compare(item: string) {
    const candidate = [...ids];
    candidate[active] = item;
    void loom.compare(candidate.join(','));
  }
  function cancel() {
    if (origin) return browse({ scene: 'vault', item: origin });
    void focusSocket(active);
    reset();
  }
  function escape(event: KeyboardEvent) {
    if (
      event.key === 'Escape' &&
      (active >= 0 || origin) &&
      !document.querySelector('dialog[open]')
    ) {
      event.preventDefault();
      cancel();
    }
  }
</script>

<svelte:window onkeydown={escape} />
<div class="panes" inert={room.weaving}>
  <div class="stack" use:pana={['PanaDrag', drag]}>
    <div class="pana-field" role="radiogroup" aria-labelledby="compare-label">
      <div class="pana-field__labels">
        <span class="pana-field__label" id="compare-label">Compare this draft</span>
      </div>
      <div class="pana-radio-list pana-radio-list--horizontal">
        {#each choices as choice (choice.id)}
          <label class="pana-radio-list__item">
            <input
              type="radio"
              class="pana-radio"
              name="commission"
              value={choice.id}
              checked={choice.id === loom.order}
              onchange={() => {
                reset();
                void loom.chooseOrder(save, choice.id);
              }}
            />
            <span class="pana-radio-list__content">
              <span class="pana-radio-list__label">{choice.label}</span>
            </span>
          </label>
        {/each}
      </div>
    </div>
    {#if loom.order === '1ORI'}
      {#if next >= 0}
        <div class="lesson">
          {#each [['MEL', 'A memory to keep'], ['MOO', 'A sky to cross'], ['PEA', 'A quiet awakening']] as [id, text] (id)}
            <div><Jar item={jars[id]} /><span>{text}</span></div>
          {/each}
        </div>
      {:else}<p>Give Orion a memory to keep, a sky to cross and a quiet awakening.</p>{/if}
    {/if}
    <div class="actions">
      {#if loom.order === '1ORI'}
        <button
          type="button"
          class="pana-button pana-button--primary"
          onclick={() => {
            reset();
            void loom.edit(suggestion);
          }}
        >
          Restore suggestion
        </button>
      {/if}
      <button
        type="button"
        class="pana-button pana-button--secondary"
        disabled={!loom.history.length}
        onclick={() => {
          reset();
          void loom.undo();
        }}
      >
        Undo
      </button>
      <button
        type="button"
        class="pana-button pana-button--secondary"
        onclick={() => document.getElementById('preview')?.focus()}
      >
        Preview
      </button>
      <button
        id="loom-vault"
        type="button"
        class="pana-button pana-button--secondary"
        onclick={() => browse({ scene: 'vault' })}
      >
        Vault
      </button>
    </div>
    {#if origin}
      <div class="actions">
        <div class="pana-drag-item" data-jar={origin} aria-hidden="true">
          <Jar item={jars[origin]} />
        </div>
        <p role="status">{layers[next] ?? 'All sockets filled'} · {names[origin]} selected</p>
        <p>Drag the jar or choose a socket to place it.</p>
        <button type="button" class="pana-button pana-button--secondary" onclick={cancel}>
          Cancel
        </button>
      </div>
    {:else if swapping}
      <div class="actions">
        <p role="status">Swap {layers[active]} with another socket.</p>
        <button type="button" class="pana-button pana-button--secondary" onclick={cancel}>
          Cancel
        </button>
      </div>
    {:else}
      {#if names[loom.selection]}<p>{names[loom.selection]} selected</p>{/if}
      <p class="hint">
        Choose a socket to edit or swap. Edits save automatically. Ingredients stay in the Vault.
      </p>
    {/if}
    <ul
      class="pana-list pana-list--wrap pana-list--divided"
      role="list"
      aria-label="Five sockets"
      bind:this={board}
    >
      {#each layers as layer, i (layer)}
        {@const jar = jars[ids[i]]}
        {@const index = layerTraits[i]}
        {@const piece = result?.contributions.find((c) => c.slot === i + 1)}
        <li data-socket={i} class:over={over === i}>
          <button
            type="button"
            class="pana-list__item pana-list__item--emphasized"
            id={'socket-' + i}
            onclick={() => choose(i)}
            aria-current={active === i || (active < 0 && ids.indexOf(loom.selection) === i)
              ? 'true'
              : undefined}
          >
            <span class="pana-list__start" aria-hidden="true">
              {#if jar}<Jar item={jar} />{:else}<span class="ring" class:next={next === i}>
                  {i + 1}
                </span>{/if}
            </span>
            <span class="pana-list__content">
              <span class="pana-list__title">{layer} · {jar?.name ?? 'Empty'}</span>
              <span class="pana-list__description">
                {#if next === i}Next ·
                {/if}{traits[index]}
                {#if origin}
                  {jars[origin].traits[index]} → {(jars[origin].traits[index] * 135) / 100}
                {:else if piece}
                  {piece.base[index]} → {(piece.base[index] * 100 + piece.bonus) / 100}
                {:else}
                  ×1.35{/if}
                {#if !jar && loom.order === '1ORI' && !origin}
                  · Try {names[suggestion.split(',')[i]]}{/if}
              </span>
            </span>
            <span class="pana-list__end" aria-hidden="true"><Icon name="arrow-right-01" /></span>
          </button>
          {#if active === i && !swapping}
            <div class="pana-card">
              <div class="stack">
                <h3 id="edit-layer" tabindex="-1">Edit {layer}</h3>
                <div class="actions">
                  <button
                    type="button"
                    class="pana-button pana-button--secondary"
                    onclick={() => {
                      swapping = true;
                      void focusSocket(i);
                    }}
                  >
                    Swap with…
                  </button>
                  {#if jar}<button
                      type="button"
                      class="pana-button pana-button--secondary"
                      onclick={() => place(i, '-')}
                    >
                      Clear socket
                    </button>{/if}
                  <button type="button" class="pana-button pana-button--ghost" onclick={cancel}>
                    Cancel
                  </button>
                </div>
                {#if trial}
                  {@const id = trial.slots.split(',')[i]}
                  <strong>{names[id]} · {stock[id]} in stock</strong>
                  <p role="status">
                    Stability {result?.traits[6]} → {trial.result.traits[6]}
                    {#if trial.result.match !== null}
                      · {result?.match ?? '—'} → {trial.result.match}% match · {trial.result.payout} G{/if}
                  </p>
                  <p>
                    {traits
                      .map(
                        (trait, n) =>
                          trait + ' ' + result?.traits[n] + ' → ' + trial!.result.traits[n],
                      )
                      .join(' · ')}
                  </p>
                  {#if trial.result.reason}<p>{trial.result.reason}</p>{/if}
                  <button
                    type="button"
                    class="pana-button pana-button--primary"
                    aria-label={'Place ' + names[id]}
                    onclick={() => place(i, id)}
                  >
                    Place
                  </button>
                {:else if alternative}
                  <p>
                    Best in stock · {names[alternative.item]} · Stability {alternative
                      .traits[6]}{alternative.match === null
                      ? ''
                      : ' · ' + alternative.match + '% match'}
                  </p>
                  <div>
                    <button
                      type="button"
                      class="pana-button pana-button--secondary"
                      aria-label={'Compare ' + names[alternative.item]}
                      onclick={() => compare(alternative!.item)}
                    >
                      Compare
                    </button>
                  </div>
                {:else if result}<p>No spare jars for this socket.</p>{/if}
                {#if result && !result.stable && jar?.id !== 'PEA'}
                  <button
                    type="button"
                    class="pana-button pana-button--secondary"
                    onclick={() => compare('PEA')}
                  >
                    Try Pearl
                  </button>
                {/if}
                <details class="pana-collapsible">
                  <summary class="pana-collapsible__trigger">
                    <span class="pana-collapsible__title">Choose ingredient</span><Icon
                      name="arrow-down-01"
                      class="pana-collapsible__chevron"
                    />
                  </summary>
                  <div class="pana-collapsible__content">
                    <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
                      {#each data.items as item (item.id)}
                        <li>
                          <button
                            class="pana-list__item pana-list__item--emphasized"
                            type="button"
                            onclick={() => place(i, item.id)}
                          >
                            <span class="pana-list__content">
                              <span class="pana-list__title">
                                {item.name} · {stock[item.id]} in stock
                              </span>
                              <span class="pana-list__description">
                                {traits[index]} · {item.traits[index]} base → {(item.traits[index] *
                                  135) /
                                  100}
                              </span>
                            </span>
                          </button>
                        </li>
                      {/each}
                    </ul>
                  </div>
                </details>
              </div>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
  <div class="stack">
    <h2 id="preview" tabindex="-1">Dream preview</h2>
    {#if loom.error}
      <ReadError
        title="Preview unavailable"
        error={loom.error}
        loading={loom.loading}
        retry={() => loom.retry()}
        label="Try again"
      />
    {/if}
    {#if loom.loading}
      <div role="status">
        Comparing threads…
        <div aria-busy="true" aria-label="Loading preview">
          <div class="pana-skeleton" aria-hidden="true" style="--pana-skeleton-height:5rem"></div>
        </div>
      </div>
    {/if}
    {#if result}
      <DreamPreview {result} terms={loom.terms} {names} {browse} {ids} ap={data.summary.ap} />
    {/if}
    <div class="actions">
      <Weave
        {room}
        scale={save.settings.scale}
        ready={!!result?.canWeave && !loom.loading && !trial}
      />
      <button
        type="button"
        class="pana-button pana-button--secondary"
        onclick={() => focusSocket(next < 0 ? 0 : next)}
      >
        Adjust
      </button>
    </div>
  </div>
</div>

<style>
  .stack {
    display: grid;
    gap: var(--pana-space-3);
    grid-template-columns: minmax(0, 1fr);
  }
  .lesson,
  .lesson div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--pana-space-1);
    font-family: var(--pana-font-family-serif);
  }
  .lesson {
    justify-content: space-between;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--pana-space-2);
  }
  .hint {
    font-size: var(--pana-font-size-secondary);
    color: var(--pana-color-text-secondary);
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .ring {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 1px dashed var(--pana-color-border);
    border-radius: 50%;
  }
  .over,
  .next {
    background: var(--pana-color-accent-muted);
    color: var(--pana-color-text-link);
  }
</style>
