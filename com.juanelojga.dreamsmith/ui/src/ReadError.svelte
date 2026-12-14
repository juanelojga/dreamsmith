<script lang="ts">
  import Icon from './lib/Icon.svelte';
  let {
    title,
    error,
    loading,
    retry,
    label = 'Retry',
  }: {
    title: string;
    error: string;
    loading: boolean;
    retry: () => void;
    label?: string;
  } = $props();
</script>

<div class="pana-banner-frame" role="alert">
  <div class="pana-banner pana-banner--error">
    <div class="pana-banner__icon-wrap" aria-hidden="true">
      <span class="pana-banner__icon"><Icon name="alert-02" /></span>
    </div>
    <div class="pana-banner__content">
      <div class="pana-banner__title">
        {title}
      </div>
      <div class="pana-banner__description">{error}</div>
    </div>
    <div class="pana-banner__end">
      <button
        type="button"
        class="pana-button pana-button--secondary"
        disabled={loading}
        onclick={retry}
      >
        {label}
      </button>
    </div>
  </div>
</div>
