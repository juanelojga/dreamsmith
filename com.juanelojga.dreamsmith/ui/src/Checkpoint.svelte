<script lang="ts">
  import { starterStock } from './lib/starters';
  import type { Draft, WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';
  import Seal from './Seal.svelte';
  import FirstMorning from './FirstMorning.svelte';
  import { ingredients, visitors, scenes, routes } from '../../backend/catalog-1.json';

  let {
    draft,
    save,
    room,
    mail,
  }: { mail: (order: string) => void; draft: Draft | null; save: WorkshopReply; room: Workshop } =
    $props();
  let letters = $derived(save.letters);
  const jars: Record<string, { name: string }> = ingredients;
  const names: Record<string, { name: string }> = visitors;
  const destinations: Record<string, { title: string }> = scenes;
  const places: Record<string, { name: string }> = routes;
  const branches = ['Growth', 'Discovery', 'Renewal'];
  const ingredient = (id: string) => (id === '-' ? 'Empty' : jars[id]?.name);
  let tree = $derived(draft?.tree.split(','));

  function quantities(slots: string) {
    const counts: Record<string, number> = {};
    for (const id of slots.split(',')) {
      if (id !== '-') counts[id] = (counts[id] ?? 0) + 1;
    }
    return Object.entries(counts)
      .map(([id, count]) => `${ingredient(id)} × ${count}`)
      .join(' · ');
  }

  function selection(id: string) {
    if (jars[id]) return 'Selected ingredient · ' + jars[id].name;
    if (places[id]) return 'Selected route · ' + places[id].name;
    if (names[id]) return 'Selected visitor · ' + names[id].name;
    if (branches.includes(id)) return 'Selected branch · ' + id;
    const letter = letters.find((letter) => letter.id === id);
    return letter ? 'Selected letter · ' + letter.request : 'Selected recipe · ' + id;
  }
</script>

{#if draft}
  <h2 tabindex="-1">{destinations[draft.scene]?.title ?? 'Workshop'}</h2>
  {#if draft.scene === '02'}
    <FirstMorning {room} {save} />
  {/if}
  {#if draft.scene === '02' && !save.summary?.repaired}
    <article>
      <h3>Starter jars</h3>
      <ul class="jars">
        {#each starterStock as jar (jar.item)}
          <li>{ingredient(jar.item)} × {jar.quantity}</li>
        {/each}
      </ul>
    </article>
  {/if}
  {#if draft.selection}<p>{selection(draft.selection)}</p>{/if}
  {#if draft.slots}
    <p>{draft.slots.split(',').map(ingredient).join(' · ')}</p>
    <p role="status" class="pana-visually-hidden">{quantities(draft.slots)}</p>
  {/if}
  {#if draft.tree && tree}
    <article>
      <h3>Midnight Tree</h3>
      <p>Root · {ingredient(tree[0])}</p>
      {#each branches as branch, i (branch)}
        {@const start = i * 3 + 1}
        <p>
          {branch} · {ingredient(tree[start])} · {ingredient(tree[start + 1])} · {tree[
            start + 2
          ] === '-'
            ? 'No motif'
            : tree[start + 2]}
        </p>
      {/each}
      <p>Emphasis · {tree[10] === '-' ? 'Undecided' : tree[10]}</p>
    </article>
  {/if}
{/if}
{#each letters as letter (letter.id)}
  <article>
    {#if draft?.order === letter.id}<p>Current Commission</p>{/if}
    <h3>
      {names[letter.visitor]?.name} <span class="pana-badge">{letter.status}</span>
    </h3>
    <p>{letter.request}</p>
    <p>{letter.fee} G base · Due day {letter.dueDay}{letter.late ? ' · Late' : ''}</p>
    {#if letter.clue}<p>“{letter.clue}”</p>{/if}
    {#if letter.reply}<p>{letter.reply}</p>{/if}
    <div class="seal">
      {#if save.settings.scale < 150}<Seal visitor={letter.visitor} />{/if}
      <button
        id={'open-' + letter.id}
        type="button"
        class="pana-button pana-button--primary"
        onclick={() => mail(letter.id)}
      >
        Open {names[letter.visitor]?.name}’s seal
      </button>
    </div>
  </article>
{/each}
{#if draft?.scene !== '02'}<p>Saved progress is read-only in this version.</p>{/if}

<style>
  .seal {
    display: flex;
    align-items: center;
    gap: var(--pana-space-2);
    flex-wrap: wrap;
    margin-top: var(--pana-space-3);
  }
  .jars {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: var(--pana-space-1) var(--pana-space-3);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  }
</style>
