<script lang="ts">
  import type { PreviewReply, CommissionReply } from './lib/api';
  import type { SupplyPlace } from './Supplies.svelte';
  import { layers, traits, traitKeys, layerTraits } from './lib/traits';
  import Icon from './lib/Icon.svelte';
  import { pana } from './lib/design';
  import DreamStill from './DreamStill.svelte';
  let {
    result,
    terms,
    names,
    browse,
    ids,
    ap,
  }: {
    result: PreviewReply;
    terms: CommissionReply | null;
    names: Record<string, string>;
    browse: (place: SupplyPlace) => void;
    ids: string[];
    ap: number;
  } = $props();
  let width = $state(0);
  let percent = $derived(result.match ?? (5 - result.empty.length) * 20);
  const signed = (n: number) => (n > 0 ? '+' + n : String(n));
</script>

<DreamStill motifs={result.motifs} />
<div class="pana-progress-bar" style:--pana-progress={percent + '%'}>
  <div class="pana-progress-bar__header">
    <span class="pana-progress-bar__label" id="progress">
      {result.match === null ? 'Sockets filled' : 'Match'}
    </span>
    <span class="pana-progress-bar__value" aria-hidden="true">
      {result.match === null ? 5 - result.empty.length + ' / 5' : percent + '%'}
    </span>
  </div>
  <div class="pana-progress-bar__track-box">
    <div
      class="pana-progress-bar__track"
      role="progressbar"
      aria-labelledby="progress"
      aria-valuenow={percent}
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="pana-progress-bar__fill"></div>
    </div>
  </div>
</div>

<div role="status">
  {#if result.match !== null}
    <h2>{result.match}% match · {result.payout} G projected</h2>
  {:else if !terms}
    <h2>Free practice</h2>
    <p>Choose a Commission for match and payout.</p>
  {/if}
  {#if result.reason}<p>{result.reason}</p>{/if}
  {#if result.canWeave}<p>Ready to weave · 1 AP ({ap} → {ap - 1}). Preview only.</p>{/if}
  {#if result.empty.length}<p>Empty · {result.empty.map((n) => layers[n - 1]).join(' · ')}</p>{/if}
</div>
{#if !result.stable}
  <div class="pana-banner-frame" role="alert">
    <div class="pana-banner pana-banner--warning">
      <div class="pana-banner__content">
        <div class="pana-banner__title">Stability {result.traits[6]} · Below 20</div>
        <div class="pana-banner__description">
          {terms?.letter.tier === 'X'
            ? 'Experimental letters waive the stability requirement.'
            : 'Standard dreams need 20 stability. Open a socket to try a Silent Pearl.'}
        </div>
      </div>
    </div>
  </div>
{/if}
{#each result.missing as shortage (shortage.item)}
  <div class="short">
    <strong>Short {shortage.deficit} × {names[shortage.item]}</strong>
    <button
      class="pana-button pana-button--secondary"
      id={'source-' + shortage.item}
      type="button"
      aria-label={'Find ' + names[shortage.item]}
      onclick={() => browse({ scene: 'vault', item: shortage.item })}
    >
      Find source
    </button>
  </div>
{/each}

{#if result.reactions.length}
  <div>
    <h3>Ordered threads</h3>
    {#each result.reactions as pair (pair.left)}
      <p>
        {pair.left} → {pair.left + 1} · {#if 'name' in pair}{pair.name} · {Object.entries(
            pair.delta,
          )
            .map(([key, value]) => traits[traitKeys.indexOf(key)] + ' ' + signed(value))
            .join(' · ')}{:else}Loose thread · Try reversing these sockets.{/if}
      </p>
    {/each}
  </div>
{/if}
<div>
  <h3>Motifs · {result.motifs.join(' · ') || 'None yet'}</h3>
  {#if terms}
    <p>
      Required · {terms.required}
      {result.penalties.required ? '−15' : ''}
      {#if terms.forbidden}
        · Forbidden · {terms.forbidden} {result.penalties.forbidden ? '−20' : ''}{/if}
    </p>
    {#if result.match !== null}<p>
        Motif penalty · {result.penalties.required + result.penalties.forbidden} points
      </p>{/if}
  {/if}
</div>

<div bind:clientWidth={width}>
  <h3>{result.empty.length ? 'Provisional traits' : 'Dream traits'}</h3>
  {#if width && width < 370}
    {#each traits as trait, i (trait)}
      <div class="line">
        <strong>{trait} · {result.traits[i]}</strong>
        {#if terms}<p>
            Ideal {terms.target[i]} · ×{terms.weights[i]} · Gap {signed(
              result.traits[i] - terms.target[i],
            )}
          </p>{/if}
      </div>
    {/each}
  {:else}
    {#key !!terms}
      <div class="pana-table-scroll">
        <table
          class="pana-table pana-table--compact"
          aria-label="Trait comparison"
          data-pana-table
          use:pana={['PanaTable']}
        >
          <thead>
            <tr>
              <th scope="col" data-key="trait" data-width="1fr" data-min-width="100">Trait</th>
              <th scope="col" data-key="actual" data-width="78px" data-align="end">Actual</th>
              {#if terms}
                <th scope="col" data-key="ideal" data-width="54px" data-align="end">Ideal</th>
                <th scope="col" data-key="weight" data-width="72px" data-align="end">Weight</th>
                <th scope="col" data-key="gap" data-width="55px" data-align="end">Gap</th>
              {/if}
            </tr>
          </thead>
          <tbody>
            {#each traits as trait, i (trait)}
              <tr data-key={trait}>
                <td>{trait}</td><td data-align="end">{result.traits[i]}</td>
                {#if terms}
                  <td data-align="end">{terms.target[i]}</td><td data-align="end">
                    ×{terms.weights[i]}
                  </td>
                  <td data-align="end">{signed(result.traits[i] - terms.target[i])}</td>
                {/if}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/key}
  {/if}
</div>

<details class="pana-collapsible">
  <summary class="pana-collapsible__trigger">
    <span class="pana-collapsible__title">Ingredient contributions</span><Icon
      name="arrow-down-01"
      class="pana-collapsible__chevron"
    />
  </summary>
  <div class="pana-collapsible__content">
    <p>Start with 20 stability. Each layer adds 35% to its highlighted trait.</p>
    {#each result.contributions as part (part.slot)}
      <div class="line">
        <strong>{layers[part.slot - 1]} · {names[part.item]}</strong>
        <p>{part.base.map((n, i) => traits[i] + ' ' + signed(n)).join(' · ')}</p>
        <p>Layer bonus · {traits[layerTraits[part.slot - 1]]} {signed(part.bonus / 100)}</p>
      </div>
    {/each}
  </div>
</details>
{#if !result.empty.length}
  <details class="pana-collapsible">
    <summary class="pana-collapsible__trigger">
      <span class="pana-collapsible__title">Review materials · 1 AP</span><Icon
        name="arrow-down-01"
        class="pana-collapsible__chevron"
      />
    </summary>
    <div class="pana-collapsible__content">
      <p>
        {Array.from(
          new Set(ids),
          (id) => names[id] + ' × ' + ids.filter((x) => x === id).length,
        ).join(' · ')}
      </p>
      <p>{ap} AP now · {ap ? ap - 1 + ' AP after weaving' : '1 AP needed'}. Nothing spent.</p>
    </div>
  </details>
{/if}

<style>
  .line {
    border-top: 1px solid var(--pana-color-border);
    padding-block: var(--pana-space-2);
  }
  .short {
    display: flex;
    align-items: center;
    gap: var(--pana-space-2);
    flex-wrap: wrap;
    justify-content: space-between;
  }
</style>
