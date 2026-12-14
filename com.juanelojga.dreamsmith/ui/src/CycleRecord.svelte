<script lang="ts">
  import type { BookPage } from './lib/api';
  import Icon from './lib/Icon.svelte';
  import {
    ingredients,
    visitors,
    discoveries,
    routes,
    reactions,
    domains,
  } from '../../backend/catalog-1.json';
  let { page }: { page: BookPage } = $props();
  const names: Record<string, { name: string }> = {
    ...ingredients,
    ...visitors,
    ...routes,
    ...reactions,
  };
  const sources: Record<string, string> = discoveries;
  const discovery = (id: string) =>
    names[sources[id]]?.name ?? (id === 'L01' ? 'Loom mended' : 'Tree sealed');
  const slots = (value: string) =>
    value
      .split(',')
      .map((id) => names[id].name)
      .join(' · ');
  const signed = new Intl.NumberFormat('en', { signDisplay: 'exceptZero' });
  const score = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  let dream = $derived(page.bestDream);
  let forecast = $derived(page.forecast);
</script>

{#snippet fold(title: string, children: import('svelte').Snippet)}
  <details class="pana-collapsible">
    <summary class="pana-collapsible__trigger">
      <span class="pana-collapsible__title">{title}</span>
      <Icon name="arrow-down-01" class="pana-collapsible__chevron" />
    </summary>
    <div class="pana-collapsible__content">
      <div class="lines">{@render children()}</div>
    </div>
  </details>
{/snippet}

<h2>{page.closing} G closing gold</h2>
{#if dream}
  <h3>Best dream</h3>
  <p>{names[dream.visitor].name} · {dream.match}% match · {dream.payout} G</p>
  <p class="secondary">{slots(dream.slots)}</p>
{:else}
  <h3>Three routes explored</h3>
  {#each page.routes as id (id)}<p>{names[id].name}</p>{/each}
{/if}
<div class="pana-collapsible-group">
  {@render fold('Forecast · ' + page.emphasis + ' emphasis', prediction)}
  {@render fold('Cycle ledger', ledger)}
  {#if page.replies.length}
    {@render fold(
      page.replies.length + (page.replies.length === 1 ? ' dream delivered' : ' dreams delivered'),
      letters,
    )}
  {/if}
  {@render fold(
    page.recipes.length + (page.recipes.length === 1 ? ' recipe' : ' recipes'),
    recipes,
  )}
  {@render fold(page.discoveries.length + ' discoveries', earned)}
</div>

{#snippet prediction()}
  <p>
    Branch fits · {['Growth', 'Discovery', 'Renewal']
      .map((branch, i) => branch + ' ' + score.format(forecast.fits[i] * 100) + '%')
      .join(' · ')}
  </p>
  <p>60% affinity · 25% influence · 15% alignment</p>
  {#each Object.keys(domains) as name, i (name)}
    <div>
      <strong>{name} · {score.format(forecast.scores[i])}</strong>
      <p>
        {score.format(forecast.affinity[i])} · {score.format(forecast.prior[i])} · {forecast
          .alignment[i]}
      </p>
    </div>
  {/each}
  {#if forecast.tieBreak}<p>{forecast.tieBreak}</p>{/if}
{/snippet}

{#snippet ledger()}
  {#each page.ledger as day (day.day)}
    <div>
      <strong>Day {day.day} · {day.opening} G → {day.closing} G</strong>
      <p>
        Revenue {day.revenue} G · Purchases {day.purchases} G · Overhead {day.overhead} G · Waived {day.waived}
        G
      </p>
      {#each day.lines as line, i (i)}
        <p>
          {line.kind} · {names[line.source]?.name ?? line.source}
          {#if line.gold}
            · {signed.format(line.gold)} G{/if}
          {#if line.ap}
            · {signed.format(line.ap)} AP{/if}
          {#each line.stock as delta (delta.item)}
            · {signed.format(delta.quantity)} {names[delta.item].name}
          {/each}
        </p>
      {/each}
    </div>
  {/each}
{/snippet}

{#snippet letters()}
  {#each page.replies as reply, i (i)}
    <p><strong>{names[reply.visitor].name}</strong> {reply.text}</p>
  {/each}
{/snippet}

{#snippet recipes()}
  {#each page.recipes as recipe (recipe.id)}
    <p><strong>Recipe {recipe.id}</strong> · {slots(recipe.slots)}</p>
  {:else}
    <p>No recipes recorded this cycle.</p>
  {/each}
{/snippet}

{#snippet earned()}
  {#each page.discoveries as id (id)}<p>{id} · {discovery(id)}</p>{/each}
{/snippet}

<style>
  .lines {
    display: grid;
    gap: var(--pana-space-3);
  }
  .secondary {
    color: var(--pana-color-text-secondary);
    font-size: var(--pana-font-size-secondary);
  }
  h3 {
    margin-top: var(--pana-space-4);
  }
</style>
