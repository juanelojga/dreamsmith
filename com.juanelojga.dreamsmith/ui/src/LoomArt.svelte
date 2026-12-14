<script lang="ts">
  let { repaired, watching }: { repaired: boolean; watching: boolean } = $props();
</script>

<svg
  role="img"
  aria-label={repaired
    ? 'A gold stitch joins the broken thread. Orion’s sealed letter rests on the Grimoire.'
    : 'A dotted path leads from the shuttle to the brass ring.'}
  viewBox="0 0 540 330"
  class="window"
>
  <defs>
    <linearGradient id="workroom" x2=".9" y2=".4">
      <stop stop-color="var(--sky-horizon)" /><stop
        offset=".34"
        stop-color="var(--sky-middle)"
      /><stop offset="1" stop-color="var(--sky-top)" />
    </linearGradient>
    <linearGradient id="brass" x2="0" y2="1">
      <stop stop-color="#814132" /><stop offset=".27" stop-color="#ffdc87" /><stop
        offset=".53"
        stop-color="#d17c41"
      /><stop offset="1" stop-color="#713446" />
    </linearGradient>
    <radialGradient id="amber">
      <stop stop-color="#fff6bb" /><stop offset=".48" stop-color="#ffbb56" stop-opacity=".5" /><stop
        offset="1"
        stop-color="#ffa745"
        stop-opacity="0"
      />
    </radialGradient>
    <path id="diamond" d="M0-9Q0 0 6 0Q0 0 0 9Q0 0-6 0Q0 0 0-9Z" fill="#fff4c3" />
    <g id="pillar">
      <path d="M-12 280V87H12V280" fill="#48274a" stroke="#e7a351" stroke-width="3" />
      <path d="M-5 263V115" stroke="#986052" stroke-width="5" />
      {#each [81, 95, 242, 259] as y (y)}
        <rect x="-19" {y} width="38" height="13" rx="5" fill="url(#brass)" />
      {/each}
    </g>
  </defs>
  <rect width="540" height="330" fill="url(#workroom)" />
  <circle cx="62" cy="123" r="150" fill="url(#amber)" />
  <path fill="#ffedbb" d="M21 204V95Q21 50 67 24Q113 50 113 95V204Z" />
  <path
    stroke="#8e495b"
    fill="none"
    stroke-width="7"
    d="M67 24V203M20 107H120M21 62Q67 92 67 111Q67 92 113 62"
  />
  <path fill="#473056" d="M0 206L24 153L51 192L85 134L135 194V220H0Z" />
  <path fill="#33203d" d="M0 200H540V330H0Z" />
  {#each [21, 39, 57] as y (y)}
    <rect
      x="-2"
      y={180 + y}
      width={105 - y / 2}
      height="17"
      rx="6"
      fill="#583453"
      stroke="#eda55c"
    />
    <path d="M6 {188 + y}H46" stroke="#edac64" stroke-width="2" />
  {/each}
  <path d="M0 264H540V330H0" fill="#512945" />
  <path d="M0 278H540M16 298H278M170 310H490" stroke="#ad5b45" opacity=".6" />
  <path
    d="M139 259V85Q144 25 245 48Q319-30 393 48Q480 25 493 85V259Z"
    fill="#211838"
    stroke="#be7044"
    stroke-width="8"
  />
  <path
    d="M144 80Q151 31 245 53Q319-20 393 53Q465 31 488 80"
    fill="none"
    stroke="#ffcf73"
    stroke-width="3"
  />
  {#each Array(45) as _, i (i)}
    <circle
      cx={162 + ((i * 89) % 301)}
      cy={63 + ((i * 41) % 166)}
      r={i % 3 ? 1 : 2}
      fill="#ffe2a2"
    />
  {/each}
  <path d="M318 19a16 16 0 1 0 18 24q-23 6-18-24" fill="#ffce72" />
  <use href="#diamond" x="288" y="40" /><use href="#diamond" x="347" y="40" />
  {#each [88, 235] as y (y)}
    <rect x="113" {y} width="407" height="20" rx="9" fill="url(#brass)" />
  {/each}
  {#each Array(27) as _, i (i)}
    {@const x = 176 + 10 * i}
    <path d="M{x} 89v163" stroke="#e7a47a" opacity=".42" />
    <path d="M{x} 89v15m0 134v14" stroke="#ffd787" stroke-width="2" />
  {/each}
  <use href="#pillar" x="140" /><use href="#pillar" x="494" />
  <!-- The cat watches the thread from the crossbar. -->
  <g transform="translate(234 68)">
    <path
      d="M-9 27C-31 17-48 19-55 5S-50-19-40-10"
      fill="none"
      stroke="#140f25"
      stroke-width="12"
      stroke-linecap="round"
    />
    <ellipse cx="-13" cy="10" rx="44" ry="20" fill="#151027" />
    <path
      d={repaired ? 'M-3 2L1-37L22-18L46-37L49 2' : 'M-3 2L-12-19L20-11L53-19L49 2'}
      fill="#161027"
      stroke="#efaa71"
      stroke-width="2"
    />
    <ellipse cx="23" cy="3" rx="27" ry="22" fill="#181228" />
    {#each [11, 35] as x (x)}
      <ellipse cx={x} cy="4" rx="6" ry={repaired ? 7 : 5} fill="#ffd576" />
      <ellipse cx={x + (watching || repaired ? 2 : -2)} cy="5" rx="2.3" ry="4" fill="#170e24" />
      <ellipse cx={x} cy="26" rx="9" ry="6" fill="#352343" />
    {/each}
    <path fill="#fcac97" d="M19 11H27L23 15Z" />
    <path d="M5 12L-14 10M5 15L-15 18M41 12L60 10M41 15L61 18" stroke="#d8908d" />
  </g>
  <circle cx="443" cy="168" r="65" fill="url(#amber)" />
  <circle cx="443" cy="168" r="36" fill="#392039" stroke="url(#brass)" stroke-width="10" />
  <circle cx="443" cy="168" r="29" fill="none" stroke="#ffdd91" stroke-width="3" />
  <path
    fill="none"
    stroke="#ffbf61"
    stroke-width="4"
    d="M139 168Q231 163 287 168M325 168Q360 165 414 168"
  />
  {#if repaired}
    <circle cx="307" cy="168" r="49" fill="url(#amber)" />
    <path
      fill="none"
      stroke="#ffde69"
      stroke-width="5"
      d="M281 168l7-8 8 16 8-16 8 16 8-16 8 8H442"
    />
    <path stroke="#fff7be" stroke-width="2" d="M140 168H442" />
    <use href="#diamond" x="307" y="152" /><use href="#diamond" x="443" y="168" />
    <g transform="translate(76 210) rotate(-9)">
      <rect
        x="-35"
        y="7"
        width="179"
        height="77"
        rx="6"
        fill="#25183d"
        stroke="#eba353"
        stroke-width="5"
      />
      <path d="M-30 11Q22-6 54 12Q99-4 139 11V75Q89 60 54 78Q17 60-30 75Z" fill="#efb673" />
      <rect
        x="0"
        y="-18"
        width="109"
        height="72"
        rx="4"
        fill="#ffe6b2"
        stroke="#a76045"
        stroke-width="3"
      />
      <path fill="#fff2ca" stroke="#c68050" stroke-width="2" d="M0-17L54 21L109-17Z" />
      <circle cx="54" cy="20" r="14" fill="#a02f49" />
      <use href="#diamond" x="54" y="20" />
    </g>
  {:else}
    <path d="M284 168l11-6m-10 6 8 5m34-5-9-6m9 6-9 4" stroke="#ffdc7e" stroke-width="2" />
    <path
      d="M26 248Q108 277 201 248L191 278H36Z"
      fill="#2a193b"
      stroke="url(#brass)"
      stroke-width="5"
    />
    <path
      d="M174 237C229 185 335 259 427 173"
      fill="none"
      stroke="#ffdb8b"
      stroke-width="5"
      stroke-linecap="round"
      stroke-dasharray="1 12"
    />
  {/if}
</svg>
