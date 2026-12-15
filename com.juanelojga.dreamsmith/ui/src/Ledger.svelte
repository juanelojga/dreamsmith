<script lang="ts">
  import { visitors, ingredients, routes, domains } from '../../backend/catalog-1.json';
  import type { LedgerReply, Summary, WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';
  import { pana } from './lib/design';
  import Icon from './lib/Icon.svelte';
  import EndDay from './EndDay.svelte';
  import ReadError from './ReadError.svelte';

  let {
    room,
    save,
    summary,
    mail,
  }: {
    room: Workshop;
    save: WorkshopReply;
    summary: Summary;
    mail: (order: string) => void;
  } = $props();
  const names: Record<string, { name: string }> = { ...visitors, ...ingredients, ...routes };
  const signed = new Intl.NumberFormat('en', { signDisplay: 'exceptZero' });
  const influence = Object.keys(domains);
  const historyPage = $derived(room.ledgerSelection);
  const day = $derived(
    historyPage?.run === summary.run && historyPage.night === summary.day
      ? historyPage.day
      : summary.day,
  );
  function select(day: number) {
    room.ledgerSelection =
      day === summary.day ? null : { run: summary.run, night: summary.day, day };
  }
  let attempt = $state(0);
  let page = $state.raw<{ run: number; day: number; data: LedgerReply } | null>(null);
  const ledger = $derived(page?.run === summary.run && page.day === day ? page.data : null);
  let error = $state('');
  let loading = $state(true);
  const refreshing = $derived(loading || !!error);
  const errorTitle = $derived(ledger ? 'Ledger refresh failed' : 'Ledger unavailable');

  $effect(() => {
    const run = summary.run;
    const requested = day;
    const revision = save.revision;
    // Starting another read retires the previous response, even on retry.
    void attempt;
    let active = true;
    loading = true;
    error = '';
    room.ledgerReady = room.readLedger(requested, revision).then(
      (data) => {
        if (!active) return;
        page = { run, day: requested, data };
        loading = false;
      },
      (reason: Error) => {
        if (!active) return;
        error = reason.message;
        loading = false;
      },
    );
    return () => {
      active = false;
      room.ledgerReady = null;
    };
  });
</script>

<div class="ledger">
  {#if summary.day > 1}
    <nav aria-label="Ledger history">
      <button
        type="button"
        class="pana-button pana-button--secondary pana-icon-button"
        aria-label="Previous day"
        disabled={day === 1}
        onclick={() => select(day - 1)}
      >
        <Icon name="arrow-left-01" />
      </button>
      <strong>Day {day}</strong>
      <button
        type="button"
        class="pana-button pana-button--secondary pana-icon-button"
        aria-label="Next day"
        disabled={day === summary.day}
        onclick={() => select(day + 1)}
      >
        <Icon name="arrow-right-01" />
      </button>
      {#if day !== summary.day}<button
          type="button"
          class="pana-button pana-button--secondary"
          onclick={() => select(summary.day)}
        >
          Tonight
        </button>{/if}
    </nav>
  {/if}
  {#if error}
    <ReadError title={errorTitle} {error} {loading} retry={() => attempt++} label="Retry ledger" />
  {:else if loading && ledger}
    <p role="status">Updating ledger…</p>
  {:else if loading}
    <div role="status" aria-busy="true" aria-label="Loading ledger">
      <div class="pana-skeleton" aria-hidden="true" style="--pana-skeleton-height:6rem"></div>
    </div>
  {/if}
  {#if ledger}
    <h3 aria-live="polite">
      {ledger.closed ? 'Final close' : 'Projected close'} · {ledger.closing} G
    </h3>
    <div class="pana-table-scroll">
      <table
        class="pana-table pana-table--compact"
        aria-label={'Day ' + day + ' gold'}
        data-pana-table
        use:pana={['PanaTable']}
      >
        <thead>
          <tr>
            <th scope="col" data-key="item" data-width="2fr" data-min-width="100">Balance</th>
            <th scope="col" data-key="gold" data-width="1fr" data-min-width="72" data-align="end">
              Gold
            </th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Opening</td><td data-align="end">{ledger.opening} G</td></tr>
          <tr><td>Receipts</td><td data-align="end">{signed.format(ledger.revenue)} G</td></tr>
          <tr>
            <td>Purchases</td><td data-align="end">{signed.format(-ledger.purchases)} G</td>
          </tr>
          <tr>
            <td>Overhead · {ledger.waived} G waived</td><td data-align="end">
              {signed.format(-ledger.overhead)} G
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    {#if ledger.lines.length}
      <details class="pana-collapsible">
        <summary class="pana-collapsible__trigger">
          <span class="pana-collapsible__title">Transfers · {ledger.lines.length}</span>
          <Icon name="arrow-down-01" class="pana-collapsible__chevron" />
        </summary>
        <div class="pana-collapsible__content">
          {#each ledger.lines as line, i (i)}
            {@const visitor = save.letters.find((l) => l.id === line.source)?.visitor}
            {@const source = names[visitor ?? line.source]?.name}
            <div class="transfer">
              <strong>{source ? line.kind + ' · ' + source : line.kind}</strong>
              {#if line.gold}
                · {signed.format(line.gold)} G{/if}
              {#if line.ap}
                · {signed.format(line.ap)} AP{/if}
              {#if line.dream}
                <p>
                  Dream #{line.dream}
                  {#each line.influenceDelta ?? [] as delta, index (index)}
                    {#if delta}
                      · {signed.format(delta)} {influence[index]}{/if}
                  {/each}
                </p>
              {/if}
              {#if line.stock.length}
                <p>
                  {line.stock
                    .map(
                      ({ item, quantity }) =>
                        signed.format(quantity) + ' ' + (names[item]?.name ?? item),
                    )
                    .join(' · ')}
                </p>
              {/if}
            </div>
          {/each}
        </div>
      </details>
    {:else}
      <p>No transfers yet.</p>
    {/if}
    {#if day === 1 && ledger.warnings.includes('1ORI')}
      <p>Deliver Orion’s dream before closing the first day.</p>
    {:else if ledger.warnings.length}
      <strong>
        Newly late at close · {ledger.outstanding
          .filter((l) => ledger.warnings.includes(l.id))
          .map((l) => names[l.visitor].name)
          .join(', ')}
      </strong>
    {/if}
    {#each ledger.outstanding as letter (letter.id)}
      {@const name = names[letter.visitor].name}
      <div class="comparison">
        <strong>{name} · {letter.late ? 'Already late' : 'Due day ' + letter.dueDay}</strong>
        <p>
          {letter.status === 'crafted' ? 'Fee' : 'Base fee'} · {letter.onTimeFee} G on time · {letter.lateFee}
          G late
        </p>
        <button
          type="button"
          class="pana-button pana-button--secondary"
          id={'ledger-' + letter.id}
          disabled={ledger.revision !== save.revision || refreshing}
          aria-label={'Return to ' + name + '’s letter'}
          onclick={() => mail(letter.id)}
        >
          Return to letter
        </button>
      </div>
    {/each}
    {#if !ledger.closed}<EndDay {room} {save} {summary} {ledger} {mail} {refreshing} />{/if}
  {/if}
</div>

<style>
  .ledger {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
    gap: var(--pana-space-2);
    padding-top: var(--pana-space-3);
    font-variant-numeric: tabular-nums;
  }
  nav {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--pana-space-2);
  }
  .transfer {
    margin-top: var(--pana-space-2);
  }
  .comparison {
    display: grid;
    justify-items: start;
    gap: var(--pana-space-1);
  }
</style>
