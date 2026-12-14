<script lang="ts">
  import type { Workshop } from './lib/workshop.svelte';
  import type { SuppliesReply } from './lib/api';
  import { domains } from '../../backend/catalog-1.json';
  import { pana } from './lib/design';
  import Icon from './lib/Icon.svelte';

  let {
    room,
    data,
    names,
  }: { room: Workshop; data: SuppliesReply; names: Record<string, string> } = $props();
  const branches = ['Growth', 'Discovery', 'Renewal'];
  const blank = { value: '-', label: 'Empty' };
  const motifs = [
    blank,
    ...Object.values(domains).map(({ motif }) => ({ value: motif, label: motif })),
  ];
  let items = $derived([blank, ...data.items.map(({ id, name }) => ({ value: id, label: name }))]);
  let values = $derived(
    room.draft?.tree ? room.draft.tree.split(',') : Array<string>(11).fill('-'),
  );
  const complete = (tokens: string[], branch: string) => {
    const start = branches.indexOf(branch) * 3 + 1;
    return !tokens.slice(start, start + 3).includes('-');
  };

  function change(index: number, value: string, selection: string) {
    const tokens = [...values];
    tokens[index] = value;
    if (tokens[10] !== '-' && !complete(tokens, tokens[10])) tokens[10] = '-';
    room.editDraft({
      scene: '26',
      selection,
      order: room.draft?.order ?? null,
      slots: room.draft?.slots ?? '',
      tree: tokens.join(','),
    });
  }
</script>

{#snippet field(index: number, label: string, branch = '', options = items)}
  <div>
    <div class="pana-field__labels">
      <label class="pana-field__label" for={'tree-' + index}>{label}</label>
    </div>
    <div class="pana-selector">
      <button
        id={'tree-' + index}
        class="pana-selector__value"
        type="button"
        role="combobox"
        aria-expanded="false"
        aria-controls={'tree-list-' + index}
        use:pana={[
          'PanaSelector',
          options,
          values[index],
          (value: string) => change(index, value, branch),
        ]}
      >
        <span>{options.find((o) => o.value === values[index])?.label}</span>
      </button>
      <Icon name="arrow-down-01" class="pana-icon pana-icon--sm pana-icon--secondary" />
    </div>
  </div>
{/snippet}

<div class="branches">
  <p>
    Choose a shared root, then two ingredients and a motif for each branch. Drafting reserves
    nothing.
  </p>
  {#if data.reserve.length}
    <article>
      <h3>Town supplies</h3>
      {data.reserve.map((r) => names[r.item] + ' × ' + r.quantity).join(' · ')}
    </article>
  {/if}
  {@render field(0, 'Root')}
  {#each branches as branch, i (branch)}
    {@const start = i * 3 + 1}
    <div class="pana-card">
      <h3 class="pana-card__title">
        {branch}
        {#if room.draft?.selection === branch}<span class="pana-badge">Selected</span>{/if}
      </h3>
      <div class="fields">
        {@render field(start, branch + ' ingredient 1', branch)}
        {@render field(start + 1, branch + ' ingredient 2', branch)}
        {@render field(start + 2, branch + ' motif', branch, motifs)}
      </div>
    </div>
  {/each}
  <div class="pana-field" role="radiogroup" aria-labelledby="emphasis">
    <div class="pana-field__labels">
      <span class="pana-field__label" id="emphasis">Emphasize a completed branch</span>
    </div>
    <div class="pana-radio-list">
      {#each [...branches, '-'] as branch (branch)}
        <label class="pana-radio-list__item">
          <input
            type="radio"
            class="pana-radio"
            name="emphasis"
            value={branch}
            checked={values[10] === branch}
            disabled={branch !== '-' && !complete(values, branch)}
            onchange={() => change(10, branch, branch === '-' ? '' : branch)}
          />
          <span class="pana-radio-list__content">
            <span class="pana-radio-list__label">{branch === '-' ? 'Undecided' : branch}</span>
          </span>
        </label>
      {/each}
    </div>
  </div>
</div>

<style>
  .branches,
  .fields {
    display: grid;
    gap: var(--pana-space-3);
    margin-top: var(--pana-space-3);
    grid-template-columns: minmax(0, 1fr);
  }
  .fields {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  }
</style>
