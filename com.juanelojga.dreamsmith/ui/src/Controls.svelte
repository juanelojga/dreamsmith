<script lang="ts">
  import SettingsError from './SettingsError.svelte';
  import Icon from './lib/Icon.svelte';
  import { pana } from './lib/design';
  import { destinations, shortcut } from './lib/shortcuts';

  let { keys = $bindable() }: { keys: string } = $props();
  let conflict = $state('');

  function capture(index: number, letter: string, field: HTMLInputElement) {
    const key = letter.toUpperCase();
    const other = keys.indexOf(key);
    if (!/^[a-zA-Z]$/.test(letter)) {
      conflict = 'Check the volume, text size and shortcut keys.';
    } else if (other !== -1 && other !== index) {
      conflict = `Two actions cannot use the same key. ${destinations[index]} cannot use ${key} because it belongs to ${destinations[other]}.`;
    } else {
      conflict = '';
      keys = keys.slice(0, index) + key + keys.slice(index + 1);
    }
    field.value = keys[index];
    field.select();
  }
</script>

<details class="pana-collapsible">
  <summary class="pana-collapsible__trigger">
    <span class="pana-collapsible__title">Controls</span>
    <Icon name="arrow-down-01" class="pana-collapsible__chevron" />
  </summary>
  <div class="pana-collapsible__content">
    <div class="bindings">
      <p>Choose a letter from A to Z for each station.</p>
      <ul class="pana-list pana-list--wrap pana-list--divided" role="list">
        {#each destinations as name, i (name)}
          <li class="pana-list__item">
            <span class="pana-list__content">
              <label class="pana-list__title" for={'key-' + i}>{name}</label>
            </span>
            <span class="pana-list__end">
              <span class="key">
                <span class="pana-text-input" use:pana={['PanaTextInput']}>
                  <input
                    class="pana-text-input__input"
                    id={'key-' + i}
                    type="text"
                    value={keys[i]}
                    autocapitalize="characters"
                    autocomplete="off"
                    spellcheck="false"
                    onfocus={(e) => e.currentTarget.select()}
                    onclick={(e) => e.currentTarget.select()}
                    onkeydown={(e) => {
                      const key = shortcut(e);
                      if (key) {
                        e.preventDefault();
                        capture(i, key, e.currentTarget);
                      }
                    }}
                    oninput={(e) =>
                      capture(
                        i,
                        (e instanceof InputEvent ? e.data : null) ?? e.currentTarget.value,
                        e.currentTarget,
                      )}
                  />
                </span>
              </span>
            </span>
          </li>
        {/each}
      </ul>
      {#if conflict}
        <SettingsError message={conflict} />
      {/if}
      <div>
        <button
          type="button"
          class="pana-button pana-button--secondary"
          onclick={() => {
            keys = 'WLGV';
            conflict = '';
          }}
        >
          Restore defaults
        </button>
      </div>
    </div>
  </div>
</details>

<style>
  .key {
    width: 3.25rem;
  }
  .bindings {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--pana-space-3);
  }
</style>
