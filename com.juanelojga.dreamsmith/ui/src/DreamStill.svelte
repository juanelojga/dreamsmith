<script lang="ts">
  let { motifs }: { motifs: string[] } = $props();
  let sea = $derived(motifs.includes('Sea'));
  let stars = $derived(motifs.includes('Stars'));
  let song = $derived(motifs.includes('Song'));
</script>

<figure>
  <svg class="window" viewBox="0 0 480 168" aria-hidden="true">
    <defs>
      <linearGradient id="dusk" x2="0" y2="1">
        <stop stop-color="var(--sky-top)" /><stop
          offset=".54"
          stop-color="var(--sky-middle)"
        /><stop offset=".79" stop-color="var(--sky-horizon)" />
      </linearGradient>
      <radialGradient id="halo">
        <stop stop-color="#fdebaf" stop-opacity=".65" /><stop
          offset="1"
          stop-color="#ff9a7d"
          stop-opacity="0"
        />
      </radialGradient>
    </defs>
    <rect width="480" height="168" fill="url(#dusk)" />
    {#if stars}
      <circle cx="327" cy="64" r="82" fill="url(#halo)" />
      <path d="M336 35a32 32 0 1 0 20 49A35 35 0 0 1 336 35" fill="#ffedbd" />
      {#each Array(72) as _, i (i)}
        <circle cx={(i * 71) % 480} cy={(i * i * 19) % 96} r={i % 6 ? 0.85 : 1.65} fill="#fff1d2" />
      {/each}
      <path d="M115 40l32 23 40-37 34 21 35-14" fill="none" stroke="#fae1a9" opacity=".55" />
      {#each [[115, 40], [147, 63], [187, 26], [221, 47], [256, 33]] as point, i (i)}
        <path
          transform={'translate(' + point.join(' ') + ')'}
          d="M0-8Q1-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8"
          fill="#fff2b2"
        />
      {/each}
    {/if}
    <path
      d="M0 80L49 92L71 82L143 110L167 101L215 120L294 116L363 89L381 95L428 65L480 80V168H0"
      fill="#665587"
    />
    <path d="M0 99L74 110L105 98L158 127L250 132L383 105L440 84L480 92V168H0" fill="#383460" />
    {#if sea}
      <path d="M0 118H480V168H0" fill="#42679e" />
      {#each [0, 1, 2, 3] as n (n)}
        <path
          transform={'translate(' + -n * 15 + ' ' + (124 + n * 12) + ')'}
          d="M0 0q30 -9 60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0v48H0"
          stroke="#9cbce3"
          fill="#243567"
          opacity=".6"
        />
      {/each}
      <path d="M288 120h76m-72 5h38m-19 6h41m-50 5h28m-7 7h13" stroke="#ffdfa4" stroke-width="2" />
      <path d="M185 128h62l-12 10h-39Z" fill="#20193b" />
      <path d="M216 126V73l-27 48Z" fill="#fff0bb" /><path d="M220 80l23 41-23 4Z" fill="#d56c66" />
    {/if}
    {#if song}
      <path d="M0 43Q62 32 112 76T229 90T352 102T480 35" stroke="#efb374" fill="none" />
      <path
        d="M0 52Q62 41 112 85T229 99T352 111T480 44"
        stroke="#efb374"
        fill="none"
        opacity=".58"
      />
    {/if}
    <path d="M0 122L60 134L128 168H0M480 115L450 129L429 131L380 168H480" fill="#201e44" />
    <g transform="translate(56 106)" stroke="#efc17c">
      <circle r="40" fill="#1b203c" /><circle r="34" fill="none" />
      {#each Array(24) as _, i (i)}
        <path transform={'rotate(' + i * 15 + ')'} d="M0 -34v4" />
      {/each}
      <path d="M0-32L6-6L28 0L6 6L0 32L-6 6L-28 0L-6-6Z" fill="#bb7854" />
      <path d="M0-32V0L-6-6ZM28 0H0L6-6ZM0 32V0L6 6ZM-28 0H0L-6 6Z" fill="#ffe6a4" />
      <circle r="4" fill="#33244b" />
    </g>
  </svg>
  <figcaption>
    A brass compass {sea
      ? 'leads a red sail over the waves'
      : 'points beyond the violet hills'}{stars ? ' under a crescent moon and stars' : ''}.{song
      ? ' A golden melody follows.'
      : ''}
  </figcaption>
</figure>

<style>
  figure {
    margin: 0;
  }
  figcaption {
    margin-top: var(--pana-space-2);
    font-family: var(--pana-font-family-serif);
    color: var(--pana-color-text-secondary);
  }
</style>
