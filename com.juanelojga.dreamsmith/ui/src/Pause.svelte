<script lang="ts">
  import type { Workshop } from './lib/workshop.svelte';
  import type { Draft, Summary } from './lib/api';
  import Icon from './lib/Icon.svelte';

  let {
    room,
    summary,
    parentScene,
    title,
  }: {
    room: Workshop;
    summary: Summary;
    parentScene: () => Pick<Draft, 'scene' | 'selection'>;
    title: () => void;
  } = $props();
  let dialog: HTMLDialogElement;
  let paused = $state(false);
  let leaving = $state(false);
  let status = $derived(room.recovery);
  let uncertain = $derived(status?.phase === 'uncertain');
  function escape(event: KeyboardEvent) {
    if (
      event.key !== 'Escape' ||
      document.querySelector('dialog[open], [aria-expanded="true"][role="combobox"]')
    )
      return;
    // Let an active picker consume Escape and finish native dialog handling first.
    window.setTimeout(() => {
      if (!event.defaultPrevented && dialog.isConnected)
        document.getElementById('pause-button')?.click();
    });
  }
  async function finish() {
    if (leaving) return;
    leaving = true;
    if (await room.saveAndReturn(parentScene())) {
      window.PanaDialog?.close(dialog);
      title();
    }
    leaving = false;
  }
</script>

<svelte:window onkeydown={escape} />
{#snippet notice()}
  {#if room.checkpointPending}
    {#if !room.savingDraft && (room.draftConflict || room.reviewingDraft)}
      <article role="alert">
        <h3>Workshop changed</h3>
        <p>
          {status?.phase === 'failed'
            ? status.message
            : 'Your edits are still here. Check them against the latest supplies.'}
        </p>
        <div class="choices">
          <button
            type="button"
            class="pana-button pana-button--secondary"
            onclick={() => room.loadSaved()}
          >
            Load saved
          </button>
          {#if room.draftConflict}
            <button
              type="button"
              class="pana-button pana-button--primary"
              onclick={() => {
                room.reviewDraft();
                window.PanaDialog?.close(dialog);
              }}
            >
              Review my draft
            </button>
          {:else}
            <button
              type="button"
              class="pana-button pana-button--primary"
              onclick={() => room.flushDraft()}
            >
              Save my draft
            </button>
          {/if}
        </div>
      </article>
    {:else if status?.phase === 'failed' || status?.phase === 'uncertain'}
      <article role="alert">
        <p>{status.message}</p>
        {#if uncertain}
          <button
            type="button"
            class="pana-button pana-button--secondary"
            onclick={() => room.checkAgain()}
          >
            Check again
          </button>
        {:else if !paused}
          <button
            type="button"
            class="pana-button pana-button--secondary"
            onclick={() => room.flushDraft()}
          >
            Retry save
          </button>
        {/if}
      </article>
    {:else}
      <span role="status">{room.savingDraft ? 'Saving…' : 'Unsaved edits'}</span>
    {/if}
  {/if}
{/snippet}
<div class="pause">
  {#if !paused}{@render notice()}{/if}
  <button
    id="pause-button"
    type="button"
    class="pana-button pana-button--secondary"
    data-dialog-open="pause"
    onclick={() => (paused = true)}
  >
    Pause
  </button>
</div>
<dialog
  class="pana-dialog"
  id="pause"
  aria-labelledby="pause-title"
  data-purpose="form"
  style="--pana-dialog-width: 460px"
  bind:this={dialog}
  onclose={() => (paused = false)}
  oncancel={(event) => {
    if (leaving) event.preventDefault();
  }}
>
  <div class="pana-dialog__header">
    <div class="pana-dialog__titles">
      <h2 class="pana-dialog__title" id="pause-title" tabindex="-1">Pause</h2>
      <p class="pana-dialog__subtitle">Last saved · Day {summary.day} · {summary.phase}</p>
    </div>
    <div class="pana-dialog__actions">
      <button
        type="button"
        class="pana-button pana-button--ghost pana-icon-button"
        data-dialog-close
        disabled={leaving}
        aria-label="Close"
      >
        <Icon name="cancel-01" />
      </button>
    </div>
  </div>
  <div class="pana-dialog__content">
    {#if paused}{@render notice()}{/if}
    {#if room.error}
      <p role="alert">{room.error}</p>
      <button
        type="button"
        class="pana-button pana-button--secondary"
        disabled={room.loading}
        onclick={() => room.refresh()}
      >
        Retry
      </button>
    {/if}
    <details class="pana-collapsible">
      <summary class="pana-collapsible__trigger">
        <span class="pana-collapsible__title">Guide</span><Icon
          name="arrow-down-01"
          class="pana-collapsible__chevron"
        />
      </summary>
      <div class="pana-collapsible__content">
        Read letters in the morning, weave in the afternoon and deliver at night. Loom and Tree
        drafts save together. Editing reserves no ingredients.
      </div>
    </details>
    <button
      type="button"
      class="pana-button pana-button--secondary"
      data-sheet-open="settings"
      disabled={room.spendingFrozen}
      onclick={() => room.beginSettings()}
    >
      Settings
    </button>
  </div>
  <div class="pana-dialog__footer">
    <button
      type="button"
      class="pana-button pana-button--secondary"
      data-dialog-close
      disabled={leaving}
    >
      Resume
    </button>
    <button
      type="button"
      class="pana-button pana-button--primary"
      disabled={leaving ||
        room.draftConflict ||
        uncertain ||
        !!room.error ||
        (room.spendingFrozen && !room.checkpointPending)}
      onclick={finish}
    >
      Save &amp; return to title
    </button>
  </div>
</dialog>

<style>
  .pause,
  .choices {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--pana-space-2);
  }
  .pause {
    justify-content: flex-end;
    margin-left: auto;
    color: var(--pana-color-text-secondary);
  }
  .choices {
    margin-top: var(--pana-space-2);
  }
</style>
