<script lang="ts">
  import { visitors } from '../../backend/catalog-1.json';
  import type { Letter } from './lib/api';

  let {
    letters,
    mail,
    inbox = false,
  }: {
    letters: Letter[];
    mail: (order: string) => void;
    inbox?: boolean;
  } = $props();
  const names: Record<string, { name: string }> = visitors;
  const featured = $derived(letters.filter((l) => l.highlighted && l.status === 'available'));
</script>

{#if featured.length}
  <div class="highlights">
    <h2 tabindex="-1">Highlighted letters</h2>
    <div class="choices">
      {#each featured as letter (letter.id)}
        {@const name = names[letter.visitor].name}
        <button
          type="button"
          class="pana-button pana-button--secondary"
          id={(inbox ? 'highlight-' : 'open-') + letter.id}
          aria-label={inbox ? undefined : 'Open ' + name + '’s seal'}
          onclick={() => mail(letter.id)}
        >
          {name}
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .highlights {
    margin-block: var(--pana-space-4) var(--pana-space-2);
    container-type: inline-size;
  }
  .choices {
    display: grid;
    gap: var(--pana-space-2);
    grid-template-columns: minmax(0, 1fr);
  }
  @container (min-width: 330px) {
    .choices {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
