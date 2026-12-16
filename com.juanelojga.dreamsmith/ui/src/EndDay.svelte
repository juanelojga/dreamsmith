<script lang="ts">
  import { tick } from 'svelte';
  import { visitors } from '../../backend/catalog-1.json';
  import type { LedgerReply, Summary, WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';

  type Review = Pick<LedgerReply, 'revision' | 'warnings' | 'outstanding'>;
  let {
    room,
    save,
    summary,
    ledger,
    refreshing = false,
    mail,
  }: {
    room: Workshop;
    save: WorkshopReply;
    summary: Summary;
    ledger: Review;
    refreshing?: boolean;
    mail: (order: string) => void;
  } = $props();
  const names: Record<string, { name: string }> = visitors;
  let reviewed = $state.raw<Review | null>(null);
  const pending = $derived(ledger.warnings.length > 0);
  const affected = $derived(
    reviewed?.outstanding.filter((l) => reviewed?.warnings.includes(l.id)) ?? [],
  );
  const changed = $derived(reviewed?.revision !== save.revision);
  const locked = $derived(refreshing || room.spendingFrozen || ledger.revision !== save.revision);

  async function settle(review: Review, accept: boolean) {
    await room.endDay(review, accept);
    await tick();
    if (
      room.view?.workshop.summary?.phase === 'morning' &&
      document.activeElement === document.body
    )
      document.querySelector<HTMLElement>('.saved h1')?.focus();
  }

  function close(event: Event & { currentTarget: HTMLDialogElement }) {
    const choice = event.currentTarget.returnValue;
    if (reviewed && !changed && !locked) {
      if (choice === 'confirm') void settle(reviewed, true);
      else if (affected.some((l) => l.id === choice)) mail(choice);
    }
    reviewed = null;
  }
</script>

{#if summary.day > 1 || save.letters.some((l) => l.id === '1ORI' && l.status === 'delivered')}
  <button
    type="button"
    class="pana-button pana-button--primary"
    data-pana-alert-dialog-open={pending ? 'carryover' : undefined}
    disabled={locked}
    onclick={() => {
      if (pending) reviewed = ledger;
      else void settle(ledger, false);
    }}
  >
    End day
  </button>
{/if}

<dialog
  class="pana-dialog pana-dialog--alert"
  id="carryover"
  role="alertdialog"
  aria-labelledby="carry-title"
  aria-describedby="carry-detail"
  style="--pana-dialog-width:400px"
  style:--pana-dialog-max-height={`${9000 / save.settings.scale}dvh`}
  style:--pana-dialog-padding={save.settings.scale >= 150 ? 'var(--pana-space-3)' : undefined}
  onclose={close}
>
  <form method="dialog" class="pana-dialog__form">
    <div class="pana-dialog__header">
      <div class="pana-dialog__titles">
        <h2 class="pana-dialog__title" id="carry-title">Carry letters at a lower fee?</h2>
      </div>
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Allow keyboard scrolling at large text sizes.) -->
    <div
      class="pana-dialog__content"
      id="carry-detail"
      role="region"
      aria-label="Fee changes"
      tabindex="0"
    >
      <p>Ending the day lowers each fee once. These letters keep their places.</p>
      {#each affected as letter (letter.id)}
        <p>
          <strong>{names[letter.visitor].name}</strong> · {letter.status === 'crafted'
            ? 'Payout'
            : 'Base fee'} · {letter.onTimeFee} G → {letter.lateFee} G
        </p>
        <button
          class="pana-button pana-button--secondary"
          value={letter.id}
          disabled={changed || locked}
        >
          {#if save.settings.scale >= 150}
            Review letter<span class="pana-visually-hidden"> for {names[letter.visitor].name}</span>
          {:else}
            Return to {names[letter.visitor].name}
          {/if}
        </button>
      {/each}
      {#if reviewed && changed}<p role="alert">
          The Workshop changed. Review it and try again.
        </p>{/if}
    </div>
    <div class="pana-dialog__footer">
      <!-- svelte-ignore a11y_autofocus (The safe option must receive initial focus.) -->
      <button class="pana-button pana-button--secondary" value="cancel" autofocus>Return</button>
      <button
        class="pana-button pana-button--primary"
        data-pana-haptic="press"
        value="confirm"
        disabled={changed || locked}
      >
        {#if save.settings.scale === 200}
          Accept fees<span class="pana-visually-hidden"> and end day</span>
        {:else}
          Accept fees and end day
        {/if}
      </button>
    </div>
  </form>
</dialog>

<style>
  .pana-dialog__content p {
    margin-block: var(--pana-space-3);
  }
</style>
