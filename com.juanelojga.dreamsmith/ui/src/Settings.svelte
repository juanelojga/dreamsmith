<script lang="ts">
  import { onMount, tick } from 'svelte';
  import SettingsError from './SettingsError.svelte';
  import Controls from './Controls.svelte';
  import Icon from './lib/Icon.svelte';
  import { pana } from './lib/design';
  import { playSample } from './lib/sample';
  import type { Workshop } from './lib/workshop.svelte';

  let {
    room,
    still,
    systemMotion,
    onsaved,
  }: { room: Workshop; still: boolean; systemMotion: boolean; onsaved: () => void } = $props();
  let sheet: HTMLDialogElement;
  let resizing = false;
  let dismissedWhileSaving = false;
  let draft = $derived(room.settingsDraft);
  let checking = $derived(!!room.pendingPreferences);
  let needsReview = $derived(!checking && room.settingsChanged);
  let caption = $state('');
  const channels = ['music', 'effects'] as const;

  onMount(() => {
    const compact = window.PanaSheet.compact;
    const resize = () => {
      if (sheet.open && !room.savingSettings) {
        resizing = true;
        window.PanaSheet.close(sheet);
      }
    };
    compact.addEventListener('change', resize);
    return () => compact.removeEventListener('change', resize);
  });

  async function review(keepEdits: boolean) {
    room.beginSettings(keepEdits);
    await tick();
    sheet.querySelector<HTMLElement>('[role="slider"]')?.focus();
  }

  async function done() {
    if (await room.saveSettings()) {
      onsaved();
      dismissedWhileSaving = false;
      if (!sheet.open) room.settingsDraft = null;
      window.PanaSheet.close(sheet);
    }
  }
</script>

<div class:still>
  <dialog
    class="pana-bottom-sheet"
    id="settings"
    bind:this={sheet}
    aria-label="Settings"
    data-height="hug"
    data-purpose="form"
    style="--pana-dialog-width: 520px"
    oncancel={() => {
      dismissedWhileSaving = room.savingSettings;
    }}
    onclose={() => {
      if (!resizing && !dismissedWhileSaving && !room.savingSettings && !checking)
        room.settingsDraft = null;
      dismissedWhileSaving = false;
      resizing = false;
      caption = '';
    }}
  >
    <div class="pana-bottom-sheet__panel">
      <div class="pana-bottom-sheet__handle" aria-hidden="true"></div>
      <div class="pana-bottom-sheet__header">
        <h2 class="pana-bottom-sheet__title">Settings</h2>
        <button
          type="button"
          class="pana-button pana-button--ghost pana-icon-button pana-bottom-sheet__close"
          aria-label="Close"
          data-sheet-close
          disabled={room.savingSettings}
        >
          <Icon name="cancel-01" class="pana-icon" />
        </button>
      </div>
      <div class="pana-bottom-sheet__body">
        {#if draft}
          {#key draft}
            <div class="options" style:zoom={draft.scale / 100}>
              <div class="fields" inert={room.savingSettings || checking}>
                {#each channels as channel (channel)}
                  <div class="pana-field">
                    <div class="pana-field__labels">
                      <span class="pana-field__label" id={channel}>
                        {channel === 'music' ? 'Music' : 'Effects'}
                      </span>
                    </div>
                    <div
                      class="pana-slider"
                      use:pana={['PanaSlider']}
                      aria-labelledby={channel}
                      data-value={draft[channel]}
                      data-display="text"
                      data-sheet-nodrag
                      onpana-change={(event: CustomEvent<{ value: number }>) => {
                        if (draft) draft[channel] = event.detail.value;
                      }}
                    ></div>
                  </div>
                {/each}
                <div class="sample">
                  <button
                    class="pana-button pana-button--secondary"
                    type="button"
                    onclick={() => {
                      if (draft) caption = playSample(draft);
                    }}
                  >
                    Play sample
                  </button>
                  <p role="status">{caption}</p>
                </div>
                <div class="pana-field" role="radiogroup" aria-labelledby="size">
                  <div class="pana-field__labels">
                    <span class="pana-field__label" id="size">Text size</span>
                  </div>
                  <div class="pana-radio-list pana-radio-list--horizontal">
                    {#each [100, 125, 150, 200] as size (size)}
                      <label class="pana-radio-list__item">
                        <input
                          type="radio"
                          class="pana-radio"
                          name="size"
                          value={size}
                          bind:group={draft.scale}
                        />
                        <span class="pana-radio-list__content">
                          <span class="pana-radio-list__label">{size}%</span>
                        </span>
                      </label>
                    {/each}
                  </div>
                </div>
                <label class="pana-switch-field">
                  <input
                    type="checkbox"
                    role="switch"
                    class="pana-switch"
                    bind:checked={draft.labels}
                  />
                  <span class="pana-switch-field__labels">
                    <span class="pana-switch-field__label">Keep station labels visible</span>
                  </span>
                </label>
                <label class="pana-switch-field">
                  <input
                    type="checkbox"
                    role="switch"
                    class="pana-switch"
                    bind:checked={draft.reduced}
                  />
                  <span class="pana-switch-field__labels">
                    <span class="pana-switch-field__label">Reduce motion</span>
                    <span class="pana-switch-field__description">
                      {systemMotion
                        ? 'Your device already reduces motion.'
                        : 'Follows your device when off.'}
                    </span>
                  </span>
                </label>
                <Controls bind:keys={draft.keys} />
              </div>
              {#if !room.savingSettings && (room.settingsError || room.settingsChanged)}
                <SettingsError
                  message={room.settingsError || 'The Workshop changed. Review it and try again.'}
                />
                {#if !checking}
                  <div class="sample">
                    <button
                      class="pana-button pana-button--secondary"
                      type="button"
                      onclick={() => review(false)}
                    >
                      Load saved
                    </button>
                    {#if room.settingsChanged}
                      <button
                        class="pana-button pana-button--secondary"
                        type="button"
                        onclick={() => review(true)}
                      >
                        Review edits
                      </button>
                    {/if}
                  </div>
                {/if}
              {/if}
              <div class="pana-bottom-sheet__footer">
                <button
                  class="pana-button pana-button--primary"
                  type="button"
                  aria-busy={room.savingSettings}
                  aria-disabled={room.savingSettings || needsReview}
                  disabled={needsReview && !room.savingSettings}
                  onclick={done}
                >
                  {room.savingSettings
                    ? 'Saving…'
                    : checking
                      ? 'Check again'
                      : room.settingsError
                        ? 'Try again'
                        : 'Done'}
                </button>
              </div>
            </div>
          {/key}
        {/if}
      </div>
    </div>
  </dialog>
</div>

<style>
  .fields,
  .options {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--pana-space-5);
    overflow-wrap: anywhere;
  }
  .sample {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--pana-space-3);
  }
  .sample p {
    flex: 1 1 10em;
    color: var(--pana-color-text-secondary);
    font-size: var(--pana-font-size-secondary);
  }
  @media (max-width: 480px) {
    .options {
      padding-bottom: 112px;
    }
  }
</style>
