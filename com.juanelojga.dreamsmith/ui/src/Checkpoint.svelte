<script lang="ts">
  import type { SupplyPlace } from './Supplies.svelte';
  import { starterStock } from './lib/starters';
  import { outstanding } from './lib/counter';
  import type { Draft, WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';
  import Seal from './Seal.svelte';
  import FirstMorning from './FirstMorning.svelte';
  import { ingredients, visitors, scenes, routes } from '../../backend/catalog-1.json';

  let {
    browse,
    draft,
    save,
    room,
    mail,
  }: {
    browse: (place: SupplyPlace) => void;
    mail: (order: string | null) => void;
    draft: Draft | null;
    save: WorkshopReply;
    room: Workshop;
  } = $props();
  let letters = $derived(save.letters);
  const independent = $derived((save.summary?.day ?? 1) > 1);
  const featured = $derived(letters.filter((l) => l.highlighted && l.status === 'available'));
  const counter = $derived(independent ? outstanding(letters) : letters);
  const replies = $derived(
    letters.filter((l) => l.replyOrder).sort((a, b) => a.replyOrder! - b.replyOrder!),
  );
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
  {#if draft.scene !== '23'}
    <h2 tabindex="-1">{destinations[draft.scene]?.title ?? 'Workshop'}</h2>
  {/if}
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
  {#if ['03', '17', '18', '20'].includes(draft.scene)}
    <button
      type="button"
      class="pana-button pana-button--secondary"
      onclick={() => browse({ scene: 'loom' })}
    >
      Resume Loom
    </button>
  {:else if (draft.scene === '26' || draft.scene === '27') && save.unlocks.some((u) => u === 'rooted' || u === 'blooming')}
    <button
      type="button"
      class="pana-button pana-button--secondary"
      onclick={() => browse({ scene: 'tree' })}
    >
      Resume Tree
    </button>
  {:else if draft.scene === '06' || draft.scene === '07'}
    <button
      type="button"
      class="pana-button pana-button--secondary"
      onclick={() =>
        mail(
          letters.find((l) => l.id === draft?.selection || l.visitor === draft?.selection)?.id ??
            null,
        )}
    >
      Resume Correspondence
    </button>
  {:else if ['08', '10', '11', '25'].includes(draft.scene)}
    {@const scene =
      draft.scene === '08'
        ? 'map'
        : draft.scene === '10'
          ? 'vault'
          : draft.scene === '11'
            ? 'stall'
            : 'barter'}
    <button
      type="button"
      class="pana-button pana-button--secondary"
      onclick={() => browse({ scene, item: draft?.selection, route: draft?.selection })}
    >
      Resume {destinations[draft.scene].title}
    </button>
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
{#if independent && save.summary?.phase === 'morning' && !(room.recovery?.phase === 'confirmed' && room.recovery.result.replies)}
  {#each replies as reply (reply.id)}
    <p>{names[reply.visitor].name} · {reply.reply}</p>
  {/each}
{/if}
{#each counter as letter (letter.id)}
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
        {#if save.settings.scale === 200}Open seal<span class="pana-visually-hidden">
            for {names[letter.visitor]?.name}
          </span>
        {:else}Open {names[letter.visitor]?.name}’s seal{/if}
      </button>
    </div>
  </article>
{/each}

{#if independent}
  {#if featured.length && save.summary?.phase !== 'night'}
    <h2>Highlighted letters</h2>
    <div class="highlights">
      {#each featured as letter (letter.id)}
        <button
          type="button"
          class="pana-button pana-button--secondary"
          id={'open-' + letter.id}
          aria-label={'Open ' + names[letter.visitor].name + '’s seal'}
          onclick={() => mail(letter.id)}
        >
          {names[letter.visitor].name}
        </button>
      {/each}
    </div>
  {/if}
  <button
    type="button"
    id="all-visitors"
    class="pana-button pana-button--secondary"
    onclick={() => mail(null)}
  >
    All visitors
  </button>
{/if}

<style>
  .highlights {
    display: flex;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
    margin-bottom: var(--pana-space-2);
  }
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
