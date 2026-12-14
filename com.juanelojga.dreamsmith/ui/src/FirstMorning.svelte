<script lang="ts">
  import { repairEvent, type WorkshopReply } from './lib/api';
  import type { Workshop } from './lib/workshop.svelte';

  import LoomArt from './LoomArt.svelte';
  import { pana, type PanaDragOptions } from './lib/design';

  let { room, save }: { room: Workshop; save: WorkshopReply } = $props();
  let repaired = $derived(save.summary?.repaired);
  let selected = $state(false);
  let attempted = $state(false);
  let confirmed = $derived(
    attempted && room.recovery?.phase === 'confirmed' && room.recovery.event === repairEvent,
  );

  let missed = $state(false);
  let overRing = $state(false);
  let ring = $state<HTMLButtonElement>();
  const drag: PanaDragOptions = {
    itemSelector: '[data-shuttle]:not([aria-disabled="true"])',
    getId: () => 'shuttle',
    // Pana lifts the copy out of the Workshop's text zoom into the viewport.
    renderFloating: (el) => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.style.height = el.getBoundingClientRect().height + 'px';
      copy.removeAttribute('tabindex');
      return copy;
    },
    lists: () => (ring ? [{ id: 'ring', el: ring }] : []),
    itemsIn: () => [],
    onMove: (_, target) => {
      overRing = !!target;
    },
    onCancel: () => {
      missed = true;
      overRing = false;
    },
    onDrop: () => {
      overRing = false;
      mend();
    },
  };

  function select() {
    missed = false;
    if (!room.spendingFrozen) selected = !selected;
  }

  function mend() {
    if (room.spendingFrozen) return;
    missed = false;
    attempted = true;
    void room.repairLoom(save);
  }

  function celebrate(caption: HTMLParagraphElement) {
    caption.focus();
    clickSound(save.settings.effects);
  }

  function clickSound(volume: number) {
    if (!volume || !window.AudioContext) return;
    try {
      const audio = new AudioContext();
      const tick = audio.createOscillator();
      const gain = audio.createGain();
      const now = audio.currentTime;
      tick.frequency.setValueAtTime(1400, now);
      tick.frequency.exponentialRampToValueAtTime(360, now + 0.05);
      gain.gain.setValueAtTime(volume / 600, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      tick.connect(gain).connect(audio.destination);
      tick.onended = () => void audio.close();
      tick.start(now);
      tick.stop(now + 0.08);
    } catch {
      // The caption and stitch also confirm the repair without audio.
    }
  }
</script>

{#if !repaired}
  <p class="hint" role="status">
    {missed
      ? 'Try again. The shuttle is back in its cradle.'
      : selected
        ? 'Shuttle selected. Choose the ring.'
        : 'Drag the shuttle to the ring or select the shuttle, then the ring.'}
  </p>
{/if}
<div class="frame" use:pana={['PanaDrag', drag]}>
  <LoomArt watching={selected || overRing} repaired={!!repaired} />
  {#if !repaired}
    <!-- PanaDrag leaves native buttons alone. This painted shuttle supports the same keys. -->
    <div
      role="button"
      tabindex="0"
      aria-pressed={selected}
      aria-disabled={room.spendingFrozen}
      data-shuttle
      class="pana-drag-item shuttle"
      onclick={select}
      onkeydown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (!event.repeat) select();
        }
      }}
    >
      <svg viewBox="0 0 160 62" aria-hidden="true">
        <path fill="#713940" stroke="#ffc57d" stroke-width="3" d="M3 31Q72-21 157 31Q72 83 3 31Z" />
        <path
          fill="#2c1934"
          stroke="#ce7842"
          stroke-width="4"
          d="M18 31Q76-4 142 31Q76 66 18 31Z"
        />
        <path stroke="#ffeab5" stroke-width="4" d="M16 31H144" />
        {#each Array(15) as _, i (i)}
          <path
            stroke={i % 3 === 0 ? '#fff2b4' : '#ffb747'}
            stroke-linecap="round"
            stroke-width="4"
            d="M{48 + i * 4} 17l7 28"
          />
        {/each}
      </svg>
      <span>Shuttle</span>
    </div>
    <button
      type="button"
      class="ring"
      class:overRing
      bind:this={ring}
      aria-disabled={!selected || room.spendingFrozen}
      onclick={() => selected && mend()}
    >
      <span>Ring</span>
    </button>
  {/if}
</div>
{#if repaired && confirmed}
  <p tabindex="-1" use:celebrate>
    A soft click. The cat’s ears perk up. Orion’s letter slips from the Grimoire.
  </p>
{:else if repaired}
  <p>The gold stitch holds. Orion’s letter is in the Grimoire.</p>
{/if}

<style>
  .hint {
    margin-bottom: var(--pana-space-3);
  }
  .frame {
    position: relative;
    width: 100%;
    margin-bottom: var(--pana-space-3);
  }
  .shuttle,
  .ring {
    position: absolute;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    min-height: 44px;
    min-width: 44px;
    padding: 0;
    border: 0;
    background: none;
    border-radius: var(--pana-radius-control);
  }
  .shuttle {
    left: 21%;
    top: 72%;
    width: 30%;
  }
  .shuttle svg {
    width: 100%;
  }
  .shuttle:global(.pana-drag-floating) {
    position: fixed;
    left: 0;
    top: 0;
  }
  .ring {
    left: 82%;
    top: 51%;
    width: 17%;
    aspect-ratio: 1;
    border-radius: 50%;
    cursor: pointer;
  }
  .ring span,
  .shuttle span {
    position: absolute;
    top: 92%;
    color: var(--pana-color-text-primary);
    background: var(--pana-color-background-surface);
    font-size: var(--pana-font-size-secondary);
    border-radius: var(--pana-radius-control);
    padding: 0 var(--pana-space-1);
    white-space: nowrap;
  }
  .shuttle:focus-visible,
  .ring:focus-visible,
  .overRing,
  .shuttle[aria-pressed='true'] {
    outline: var(--pana-focus-ring-width) solid var(--pana-color-text-primary);
    outline-offset: var(--pana-focus-ring-width);
    border: var(--pana-focus-ring-width) solid var(--pana-color-background-surface);
  }
</style>
