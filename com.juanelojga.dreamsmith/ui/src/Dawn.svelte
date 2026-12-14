<script lang="ts">
  import { domains } from '../../backend/catalog-1.json';
  import type { Destiny } from './lib/api';

  let {
    illustration,
    interactive,
    effects,
  }: { illustration: Destiny; interactive: boolean; effects: number } = $props();
  const landmarks = {
    Discovery: ['Sail to island', 'A red sail reaches the island beyond the chart.'],
    Abundance: ['See seedling', 'A seedling uncurls beneath the glass.'],
    Imagination: ['Turn door', 'A second street opens behind the mural.'],
    Prosperity: ['Ring bell', 'A brass bell rings twice above the striped awning.'],
    Harmony: ['Light lanterns', 'Golden lanterns light the garden path.'],
    Mystery: ['Trace stairs', 'The mirror reveals a landing above the last stair.'],
  };
  let revealed = $state(false);
  let lit = $derived(!interactive || revealed);

  function explore() {
    revealed = true;
    if (illustration !== 'Prosperity' || !effects || !window.AudioContext) return;
    const audio = new AudioContext();
    for (const offset of [0, 0.32]) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + offset;
      tone.frequency.value = 784;
      gain.gain.setValueAtTime((0.08 * effects) / 100, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.65);
      if (offset) tone.onended = () => void audio.close();
    }
  }
</script>

<svg role="img" aria-label={domains[illustration].line} viewBox="0 0 480 262">
  <defs>
    <linearGradient id="morning" x2="0" y2="1">
      <stop stop-color="var(--dawn-sky)" /><stop offset=".42" stop-color="var(--dawn-cloud)" /><stop
        offset=".68"
        stop-color="#ffd08b"
      /><stop offset="1" stop-color="#7469a4" />
    </linearGradient>
    <radialGradient id="shine">
      <stop stop-color="#fff9b0" /><stop offset="1" stop-color="#ffb05d" stop-opacity="0" />
    </radialGradient>
    <g id="cottage">
      <path fill="currentColor" d="M0 0v-45l22-26 22 26V0" />
      <path fill="#30274f" d="M22-71h21l23 26H44zM44-45h18V0H44" />
      <path stroke="#ffce7f" stroke-width="5" d="M21-52v8M10-32v10m12-10v10m12-10v10m18-8v9" />
      <path stroke="#ffa582" fill="none" d="m-2-44 24-28 24 28" />
    </g>
    <g id="lamp">
      <circle r="22" fill="url(#shine)" opacity={lit ? 1 : 0} />
      <path d="M-7-6q7-5 14 0v13q-7 5-14 0z" fill={lit ? '#ffcf68' : '#76425b'} />
      <path stroke="#fff4b7" d="M0-6V7" stroke-width="3" />
    </g>
  </defs>
  <rect width="480" height="262" fill="url(#morning)" />
  {#each Array(52) as _, i (i)}
    <circle
      cx={(i * 103) % 480}
      cy={(i * i * 43) % 119}
      r={i % 4 === 0 ? 1.5 : 0.7}
      fill="#ffe3b7"
    />
  {/each}
  <circle cx="312" cy="118" r="109" fill="url(#shine)" />
  <circle cx="312" cy="118" r="44" fill="#fff1bd" />
  <path d="M0 124q63-64 154-1t184 6l142-41v90H0" fill="#845981" />
  <path d="M0 137q92-40 205 7t275-33v71H0" fill="#634c80" />
  <g color="#564174">
    {#each [0, 42, 73, 120, 160, 210, 365, 403, 443] as x (x)}
      <use href="#cottage" transform="translate({x} 178) scale({0.63 + (x % 4) / 10})" />
    {/each}
  </g>
  <g color="#45315c">
    {#each [-20, 34, 81, 139, 390, 446] as x (x)}
      <use href="#cottage" transform="translate({x} 195) scale(1.14)" />
    {/each}
  </g>
  <path d="M0 190H213L78 247H0M480 183h-99l60 40h39" fill="#342445" />
  <path
    stroke="#ffe49f"
    stroke-width="2"
    d="M270 182h73m-52 6h64m-92 6h62m-37 6h51m-30 6h46m-90 9h57m-32 6h37"
  />
  <path d="M0 204q145-17 220 26t260-19v51H0" fill="#261f40" />
  {#if illustration === 'Discovery'}
    <path d="M101 187l12-95h28l11 95" fill="#fadaad" />
    <path d="M108 137l36-23 3 22-42 22" fill="#bb4947" />
    <path fill="#31234a" d="M104 100h46V72l-23-19-23 19z" />
    <path fill="#ffc878" d="M111 77h32v16h-32z" />
    <path fill="#ffefab" opacity=".46" d="M143 80L480 25v94L143 89z" />
    {#if lit}
      <path
        fill="none"
        stroke="#fff2ae"
        stroke-width="3"
        stroke-dasharray="3 6"
        d="M160 201Q235 251 332 190"
      />
      <path fill="#31234a" d="M301 187q31-31 67 0M329 177l8-41 6 41" />
    {/if}
    <g transform="translate({lit ? 286 : 191} 207)">
      <path fill="#b63847" d="M0 0v-43Q-7-16-31-3Z" /><path fill="#251939" d="M-36 1H15L9 9h-36z" />
    </g>
  {:else if illustration === 'Harmony'}
    <path
      d="M0 44Q172 193 480 48M0 99Q248 222 480 95"
      fill="none"
      stroke="#412344"
      stroke-width="2"
    />
    {#each [[42, 86], [97, 112], [165, 128], [245, 128], [323, 119], [393, 96], [444, 75], [51, 134], [129, 154], [219, 168], [299, 163], [371, 148], [431, 127]] as [x, y] (x)}
      <use href="#lamp" {x} {y} />
    {/each}
    <path d="M0 197q21-48 47-19 30-58 56 2 24-18 38 18l35 27H0" fill="#223c4a" />
  {:else if illustration === 'Abundance'}
    <path d="M42 212V121Q109-7 198 121V212Z" fill="#437377" stroke="#f3c877" stroke-width="4" />
    <path
      d="M42 121H198M120 61V211M78 209V119L113 65M158 209V119L125 65"
      stroke="#ffc987"
      fill="none"
      stroke-width="3"
    />
    {#if lit}<path d="M83 212v-86h74v86" fill="#263847" /><path
        d="M119 206v-39q-26-1-26-22 20 0 26 20 3-28 31-27-1 23-29 29v39"
        fill="#bbe975"
      />{/if}
  {:else if illustration === 'Prosperity'}
    <path d="M58 216V120h124v96z" fill="#4c2d51" stroke="#f4c078" stroke-width="5" />
    {#each Array(7) as _, i (i)}
      <path
        transform="translate({25 * i + 33} 0)"
        d="M0 145v-32l14-25h22l-11 25v32q-12 15-25 0"
        fill={i % 2 ? '#ffdaa4' : '#b74950'}
      />
    {/each}
    <g transform="translate(120 171) rotate({lit ? -18 : 0})">
      <circle r="5" cy="18" fill="#fff0ad" /><path
        fill="#fbb753"
        d="M-23 16Q-13 10-14-6a14 14 0 0 1 28 0q0 18 9 22Z"
      />
    </g>
  {:else}
    <path
      fill={illustration === 'Mystery' ? '#20234c' : '#a94462'}
      d="M59 217V111a61 61 0 0 1 122 0v106Z"
      stroke="#ffcd87"
      stroke-width="6"
    />
    {#if illustration === 'Mystery'}
      <path
        d="M61 205h20v-18h19v-19h19v-19h19v-19h19"
        stroke="#b8acf6"
        stroke-width="5"
        fill="none"
      />
      {#if lit}<path
          d="M157 130v-20h-32V80h-24v30"
          fill="none"
          stroke="#ffdf89"
          stroke-width="5"
        />{/if}
    {:else if lit}
      <use href="#cottage" transform="translate(67 179) scale(.67)" color="#53326c" />
      <use href="#cottage" transform="translate(128 165) scale(.7)" color="#53326c" />
      <path d="M76 214l45-55 38 55" fill="#ffd490" />
    {:else}
      <path d="M120 83q0 50 41 50-41 0-41 52 0-52-41-52 41 0 41-50" fill="#ffc978" />
    {/if}
  {/if}
  <rect x="8" y="8" width="464" height="246" rx="12" fill="none" stroke="#ffcc7e" opacity=".72" />
</svg>
{#if interactive}
  <div>
    <button
      id="landmark"
      type="button"
      class="pana-button pana-button--secondary"
      onclick={explore}
    >
      {landmarks[illustration][0]}
    </button>
  </div>
  <p role="status">{revealed ? landmarks[illustration][1] : ''}</p>
{/if}

<style>
  :global(:root[data-theme='dark']) svg {
    --dawn-sky: #151937;
    --dawn-cloud: #865789;
  }
  svg {
    --dawn-sky: #373064;
    --dawn-cloud: #ca8195;
    width: 100%;
    border-radius: var(--pana-radius-element);
  }
</style>
