<script lang="ts">
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import Settings from './Settings.svelte';
  import type { Api } from './lib/api';
  import Icon from './lib/Icon.svelte';
  import { Workshop } from './lib/workshop.svelte';
  import Stations from './Stations.svelte';
  import Somnara from './Somnara.svelte';
  import Recovery from './Recovery.svelte';
  import Checkpoint from './Checkpoint.svelte';

  let { api }: { api: Api } = $props();
  // The SDK belongs to this page for its lifetime.
  // svelte-ignore state_referenced_locally
  const room = new Workshop(api);
  export const submit = room.submit.bind(room);
  onMount(() => room.watch());
  let save = $derived(room.view?.workshop);
  let summary = $derived(save?.summary);
  let draft = $derived(room.edits ?? save?.draft ?? null);
  let opened = $state<number | null>(null);
  let inside = $derived(summary && opened === summary.run);
  const systemMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  let still = $derived(
    systemMotion.current || !!save?.settings.reduced || !!room.settingsDraft?.reduced,
  );
  let savedSettings = $state(false);
</script>

<div class="workshop" class:still style:zoom={(save?.settings.scale ?? 100) / 100}>
  {#if !room.pendingPreferences}<Recovery {room} />{/if}
  {#if room.error}
    <div class="pana-banner-frame" role="alert">
      <div class="pana-banner pana-banner--error">
        <div class="pana-banner__icon-wrap" aria-hidden="true">
          <span class="pana-banner__icon"><Icon name="alert-02" /></span>
        </div>
        <div class="pana-banner__content">
          <div class="pana-banner__title">
            {save ? 'Refresh failed' : 'Workshop unavailable'}
          </div>
          <div class="pana-banner__description">{room.error}</div>
        </div>
        <div class="pana-banner__end">
          <button
            type="button"
            class="pana-button pana-button--secondary"
            disabled={room.loading}
            onclick={() => room.refresh()}
          >
            Retry
          </button>
        </div>
      </div>
    </div>
  {/if}
  <div class="panes" class:opening={!save}>
    <div class="title-page">
      <Somnara />
      {#if !save}
        {#if !room.error}
          <div role="status" class="opening-status">
            Opening the Workshop…
            <div aria-busy="true" aria-label="Loading the Workshop">
              <div
                class="pana-skeleton"
                aria-hidden="true"
                style="--pana-skeleton-width:12rem;--pana-skeleton-height:1rem"
              ></div>
            </div>
          </div>
        {/if}
      {:else if room.view}
        {@const count = room.view.count}
        <div class="history" role="status">
          {count}
          {count === 1 ? 'dream' : 'dreams'} woven in Somnara
          {#if save.bookCount}
            · {save.bookCount} {save.bookCount === 1 ? 'page' : 'pages'} in the Book of Years
          {/if}
        </div>
        {#if summary}
          <div class="saved">
            <h1>Day {summary.day} · {summary.phase}</h1>
            <p>Cycle {summary.cycle} · {summary.gold} G · {summary.ap} of 6 AP</p>
            <p>{save.nextStep}</p>
            <button
              type="button"
              class="pana-button pana-button--primary"
              aria-expanded={!!inside}
              aria-controls="checkpoint"
              onclick={() => (opened = inside ? null : summary!.run)}
            >
              {inside ? 'Return to title' : 'Continue'}
            </button>
            <div id="checkpoint" hidden={!inside}>
              {#if inside}
                <Checkpoint {draft} letters={save.letters} />
              {/if}
            </div>
          </div>
        {:else}
          <div class="pana-empty-state">
            <div class="pana-empty-state__text">
              <h1 class="pana-empty-state__title">New game</h1>
              <p class="pana-empty-state__description">
                {count ? 'Your earlier dreams still count.' : 'The Loom awaits its first dream.'}
                Starting a game is coming later. Ask Pana “How many dreams have I woven?”
              </p>
            </div>
          </div>
        {/if}
        <div class="history">
          <button
            type="button"
            class="pana-button pana-button--secondary"
            data-sheet-open="settings"
            disabled={room.savingSettings || (!room.pendingPreferences && room.spendingFrozen)}
            onclick={() => {
              savedSettings = false;
              if (!room.settingsDraft) room.beginSettings();
            }}
          >
            <Icon name="settings-01" /> Settings
          </button>
          {#if savedSettings}<p role="status">Settings saved.</p>
          {:else if room.pendingPreferences && !room.savingSettings}
            <p role="status">Open Settings to check the pending save.</p>
          {/if}
        </div>
      {/if}
    </div>
    {#if save}
      {#key summary?.run}
        <Stations {save} />
      {/key}
    {/if}
  </div>
</div>

{#if save}
  <Settings
    {room}
    {still}
    systemMotion={systemMotion.current}
    onsaved={() => (savedSettings = true)}
  />
{/if}
