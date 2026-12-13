<script lang="ts">
  import type { Api } from './lib/api';
  import Icon from './lib/Icon.svelte';

  let { api }: { api: Api } = $props();
  // The SDK instance is fixed for the lifetime of the page.
  // svelte-ignore state_referenced_locally
  let overview = $state(api.overview());
</script>

<div class="pana-empty-state pana-empty-state--fill">
  <div class="pana-empty-state__icon" aria-hidden="true">
    <Icon name="moon-02" class="pana-icon pana-icon--lg pana-icon--secondary" />
  </div>
  <div class="pana-empty-state__text">
    <h1 class="pana-empty-state__title">Dreamsmith</h1>
    {#await overview}
      <div role="status" aria-label="Opening the workshop" aria-busy="true">
        <div
          class="pana-skeleton"
          aria-hidden="true"
          style="--pana-skeleton-width: 12rem; --pana-skeleton-height: 1rem"
        ></div>
      </div>
    {:then count}
      <p class="pana-empty-state__description" role="status">
        {#if count === 0}
          Somnara is asleep. The loom awaits its first dream.
        {:else}
          {count} {count === 1 ? 'dream' : 'dreams'} woven in Somnara.
        {/if}
      </p>
    {:catch}
      <p class="pana-empty-state__description" role="alert">Couldn’t open the workshop.</p>
      <div class="pana-empty-state__actions">
        <button
          type="button"
          class="pana-button pana-button--primary"
          onclick={() => (overview = api.overview())}
        >
          Try again
        </button>
      </div>
    {/await}
  </div>
</div>
