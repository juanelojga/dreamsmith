<script lang="ts">
  import { pana } from './lib/design';
  import { destinations, shortcut } from './lib/shortcuts';

  let { keys = $bindable() }: { keys: string } = $props();
  let expanded = $state(false);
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

<div class="controls">
  <button
    type="button"
    class="pana-button pana-button--secondary"
    aria-expanded={expanded}
    aria-controls="bindings"
    onclick={() => (expanded = !expanded)}
  >
    Controls
  </button>
  <div id="bindings" hidden={!expanded}>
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
      <div class="pana-banner-frame" role="alert">
        <div class="pana-banner pana-banner--error">
          <div class="pana-banner__content">
            <div class="pana-banner__title">{conflict}</div>
          </div>
        </div>
      </div>
    {/if}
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

<style>
  .key {
    width: 3.25rem;
  }
  #bindings > * {
    margin-top: var(--pana-space-3);
  }
</style>
