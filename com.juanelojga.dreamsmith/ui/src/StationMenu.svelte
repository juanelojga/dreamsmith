<script lang="ts">
  import type { WorkshopReply } from './lib/api';
  import type { SupplyPlace } from './Supplies.svelte';
  import Icon from './lib/Icon.svelte';
  import Stations from './Stations.svelte';
  let {
    save,
    browse,
    openLetters,
    openLedger,
  }: {
    save: WorkshopReply;
    browse: (place: SupplyPlace) => void;
    openLetters: () => void;
    openLedger: () => void;
  } = $props();
  let sheet: HTMLDialogElement;
  function go(action: () => void) {
    window.PanaSheet.close(sheet);
    action();
  }
</script>

<button type="button" class="pana-button pana-button--secondary" data-sheet-open="station-menu">
  <Icon name="moon-02" /> Stations
</button>
<dialog
  class="pana-bottom-sheet"
  id="station-menu"
  bind:this={sheet}
  aria-label="Stations"
  data-height="hug"
>
  <div class="pana-bottom-sheet__panel">
    <div class="pana-bottom-sheet__handle" aria-hidden="true"></div>
    <div class="pana-bottom-sheet__header">
      <h2 class="pana-bottom-sheet__title">Stations</h2>
      <button
        type="button"
        class="pana-button pana-button--ghost pana-icon-button pana-bottom-sheet__close"
        aria-label="Close"
        data-sheet-close
      >
        <Icon name="cancel-01" class="pana-icon" />
      </button>
    </div>
    <div class="pana-bottom-sheet__body">
      <Stations
        {save}
        browse={(place) => go(() => browse(place))}
        openLetters={() => go(openLetters)}
        openLedger={() => go(openLedger)}
      />
      <button
        type="button"
        class="pana-button pana-button--secondary"
        onclick={() => go(() => document.getElementById('pause-button')?.click())}
      >
        Pause
      </button>
    </div>
  </div>
</dialog>
