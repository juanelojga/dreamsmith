<script lang="ts">
  import type { WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';

  let { room, save }: { room: Workshop; save: WorkshopReply } = $props();
  let reviewed = $state.raw<WorkshopReply | null>(null);
  let turn = $derived(reviewed?.summary);
  const zoom = $derived(save.settings.scale / 100);
  let changed = $derived(reviewed?.revision !== save.revision);

  function close(event: Event & { currentTarget: HTMLDialogElement }) {
    if (event.currentTarget.returnValue === 'confirm' && reviewed && !changed)
      void room.newGame(reviewed);
    reviewed = null;
  }
</script>

<button
  type="button"
  class="pana-button pana-button--secondary"
  data-pana-alert-dialog-open="replace-workshop"
  disabled={room.spendingFrozen}
  onclick={() => (reviewed = save)}
>
  New game
</button>

<dialog
  class="pana-dialog pana-dialog--alert"
  id="replace-workshop"
  role="alertdialog"
  aria-labelledby="replace-title"
  aria-describedby="replace-detail"
  style="--pana-dialog-width:400px"
  style:--pana-dialog-max-height={`${90 / zoom}dvh`}
  style:--pana-dialog-padding={save.settings.scale >= 150 ? 'var(--pana-space-3)' : undefined}
  onclose={close}
>
  <form method="dialog" class="pana-dialog__form">
    <div class="pana-dialog__header">
      <div class="pana-dialog__titles">
        <h2 class="pana-dialog__title" id="replace-title">Replace your Workshop?</h2>
      </div>
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the review at large text sizes.) -->
    <div
      class="pana-dialog__content"
      id="replace-detail"
      role="region"
      aria-label="What changes"
      tabindex="0"
    >
      <div class="review">
        {#if turn}
          <p><strong>Day {turn.day} · {turn.phase} · Cycle {turn.cycle}</strong></p>
          <p>
            Starting over erases your progress, drafts and personalized stories. Story choices are
            cleared and storytelling turns off.
          </p>
          <p>You keep your settings, lifetime dream count and Book of Years pages.</p>
        {/if}
        {#if changed && reviewed}
          <p role="alert">The Workshop changed. Review it and try again.</p>
        {:else if room.error}
          <p role="alert">{room.error}</p>
        {/if}
      </div>
    </div>
    <div class="pana-dialog__footer">
      <!-- svelte-ignore a11y_autofocus (The safe option must receive initial focus.) -->
      <button class="pana-button pana-button--secondary" value="cancel" autofocus>
        Keep playing
      </button>
      <button
        class="pana-button pana-button--destructive"
        value="confirm"
        disabled={changed || room.spendingFrozen}
      >
        Start over
      </button>
    </div>
  </form>
</dialog>

<style>
  .review {
    display: grid;
    gap: var(--pana-space-3);
  }
</style>
