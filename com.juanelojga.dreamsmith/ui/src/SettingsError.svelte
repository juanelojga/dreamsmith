<script lang="ts">
  import Icon from './lib/Icon.svelte';
  let { message }: { message: string } = $props();
</script>

<div class="pana-banner-frame" role="alert">
  <div class="pana-banner pana-banner--error">
    <div class="pana-banner__icon-wrap" aria-hidden="true">
      <span class="pana-banner__icon"><Icon name="alert-02" /></span>
    </div>
    <div class="pana-banner__content">
      <div class="pana-banner__title">{message}</div>
    </div>
  </div>
</div>
