<script lang="ts">
  import { visitors } from '../../backend/catalog-1.json';
  import type { Letter } from './lib/api';
  let { letters = [] }: { letters?: Letter[] } = $props();
  // The catalog orders replies from strongest to weakest. A repeat visit cannot dim the window.
  const detail = $derived(
    visitors.ORI.replies.findIndex((reply) =>
      letters.some(
        (letter) =>
          letter.visitor === 'ORI' && letter.status === 'resolved' && letter.reply === reply,
      ),
    ),
  );
  const captions = [
    'Orion’s telescope glows above the rooftops of Somnara.',
    'Orion’s shutters stand open over Somnara.',
    'A candle shines in Orion’s window.',
  ];
  const stars = Array.from({ length: 65 }, (_, i) => i);
</script>

<!-- The Workshop window, looking out over Somnara. -->
<svg
  viewBox="0 0 540 330"
  role="img"
  aria-label={captions[detail]}
  aria-hidden={detail < 0}
  class="window"
>
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="var(--sky-top)" />
      <stop offset=".46" stop-color="var(--sky-middle)" />
      <stop offset=".74" stop-color="var(--sky-horizon)" />
      <stop offset="1" stop-color="#ffc887" />
    </linearGradient>
    <radialGradient id="glow">
      <stop stop-color="#ffe297" stop-opacity=".65" />
      <stop offset="1" stop-color="#ffe297" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="water" x2="0" y2="1">
      <stop stop-color="#fcaf7b" /><stop offset=".4" stop-color="#a077a5" /><stop
        offset="1"
        stop-color="#353968"
      />
    </linearGradient>
    <path id="spark" d="M0 -6Q0 0 4 0Q0 0 0 6Q0 0 -4 0Q0 0 0 -6" fill="#fff4cb" />
    <g id="house">
      <path fill="currentColor" d="M0 0v-41l16-26 16 26v41z" />
      <path fill="#23214b" d="M16-67h23l18 27H32zM27-61v-7h6v7" />
      <path fill="#171936" opacity=".65" d="M32 0v-40h21V0" />
      <path stroke="#ffc374" stroke-width="4" d="M10-27v8m10-8v8m-5-28v7m24 7v5m7-5v5" />
      <path fill="none" stroke="#e89878" d="M-2-39l18-28 18 28" />
    </g>
    <g id="tower">
      <path fill="currentColor" d="M-12 0v-68h24V0" />
      <path fill="#202048" d="M-16-68Q-4-85 0-117Q4-85 16-68z" />
      <circle cy="-116" r="2" fill="#ffcf71" />
      <path stroke="#ffcd75" stroke-width="3" d="M-5-60v9m10-9v9M-4-35v7" />
      <path stroke="#dc8668" d="M-15-68h30M0-115Q-4-84-16-68" />
    </g>
  </defs>
  <rect width="540" height="330" fill="url(#sky)" />
  <circle cx="301" cy="88" r="100" fill="url(#glow)" opacity=".63" />
  <path fill="#fff2c1" d="M310 47a42 42 0 1 0 32 59 38 38 0 0 1-32-59" />
  {#each stars as i (i)}
    <circle
      cx={(i * 97) % 530}
      cy={(i * i * 41) % 158}
      r={i % 3 === 0 ? 1.4 : 0.7}
      fill="#fff3c6"
      opacity=".7"
    />
  {/each}
  {#each [[60, 96], [107, 42], [183, 127], [211, 58], [244, 89], [319, 83], [376, 43], [398, 129], [465, 98], [486, 28]] as [x, y] (x)}
    <use href="#spark" {x} {y} />
  {/each}
  <path
    d="M-2 180 Q165 206 394 54Q347 113 214 154 Q126 192 0 189"
    fill="none"
    stroke="#ffe6b6"
    opacity=".46"
  />
  <path fill="#675989" d="M0 181Q78 119 174 180T345 187T540 146V260H0" />
  <path fill="#504573" d="M0 144Q117 168 210 208T378 212T540 162V241H0" />
  <path fill="url(#water)" d="M0 230H540V330H0z" />
  <g color="#51426e">
    <use href="#tower" transform="translate(209 233) scale(.64)" />
    <use href="#tower" transform="translate(412 236) scale(.96)" />
    {#each [0, 37, 72, 108, 154, 194, 221, 253, 385, 417, 441, 482, 510] as x (x)}
      <use href="#house" transform="translate({x} 234) scale(.68)" />
    {/each}
  </g>
  <g color="#35305e">
    <use href="#tower" transform="translate(140 259) scale(1.33)" />
    <use href="#tower" transform="translate(171 259) scale(.93)" />
    <use href="#tower" transform="translate(486 255) scale(1.13)" />
    {#each [0, 49, 91, 137, 171, 383, 430, 469, 512] as x (x)}
      <use href="#house" transform="translate({x} {259 - (x % 14)})" />
    {/each}
  </g>
  <path fill="#212047" d="M0 247L248 249 115 296H0zM540 246L368 252 458 290H540z" />
  <path
    stroke="#ffce94"
    stroke-linecap="round"
    opacity=".85"
    d="M284 235h44m-65 3h51m-12 4h37m-54 3h17m-31 8h43m-9 5h27m-79 8h53m9 6h23"
  />
  <path fill="#bd4849" d="M348 210Q346 224 327 239L349 237z" />
  <path stroke="#332044" fill="#332044" d="M350 209v34m-29 0h42l-9 5h-23z" />
  <path fill="#14152f" d="M0 287H540V330H0z" />
  <path stroke="#b57055" stroke-width="2" d="M0 287H540" />
  {#if detail === 0}
    <g transform="translate(378 192)" stroke-linejoin="round">
      <circle cx="-35" cy="-22" r="54" fill="url(#glow)" />
      <path d="M-34 95 0 3 33 95M0 3V95" stroke-width="7" stroke="#261e39" fill="none" />
      <path d="M-34 95 0 3 33 95" stroke-width="2" stroke="#efbc78" fill="none" />
      <g transform="rotate(27)" stroke="#30213f" stroke-width="3">
        <path d="M-44-12H10V12H-44z" fill="#955337" />
        <path d="M10-8H34V8H10zM34-5H48V5H34z" fill="#edb46d" />
        <path d="M-51-16H-40V16H-51zM-11-13H-2V13H-11z" fill="#f2c484" />
        <ellipse cx="-51" rx="5" ry="15" fill="#fff6b1" />
        <circle cy="11" r="7" fill="#e3a868" />
      </g>
    </g>
  {:else if detail === 1}
    {#each [false, true] as right (right)}
      <g transform={right ? 'translate(540 0) scale(-1 1)' : undefined}>
        <path fill="#482f43" stroke="#271e3d" stroke-width="3" d="M0 0 31 17V279L0 287Z" />
        <path stroke="#cf845c" stroke-width="2" d="M29 18V278M8 6V284" />
        {#each [48, 209] as y (y)}
          <path transform={'translate(0 ' + y + ')'} d="M0 0H22L26 5 22 10H0" fill="#201934" />
          <circle cx="19" cy={y + 5} r="2.5" fill="#f5c977" />
        {/each}
      </g>
    {/each}
  {:else if detail === 2}
    <g transform="translate(371 287)">
      <circle cy="-53" r="50" fill="url(#glow)" />
      <path d="M-20-9H20L12 0H-12Z" fill="#aa6341" stroke="#f2c484" stroke-width="2" />
      <path d="M-8-10V-40Q0-36 8-40V-10Z" fill="#f6cd92" />
      <path d="M0-43Q-11-45 0-64Q11-44 0-43" fill="#fff6b1" />
    </g>
  {/if}
  <!-- Cat and a curl of loose thread on the sill. -->
  <g fill="#14152f">
    <path
      d="M148 291Q132 266 160 231Q147 220 148 210L146 190 162 201Q175 197 184 202L197 190 194 215Q196 224 184 232Q209 253 201 291"
    />
    <path
      d="M166 282C117 278 118 311 78 293S96 262 100 277"
      stroke="#14152f"
      stroke-width="10"
      stroke-linecap="round"
      fill="none"
    />
  </g>
  <path
    d="M184 202L197 190 194 215Q196 224 184 232Q209 253 201 286M163 200L146 190"
    stroke="#edb27c"
    stroke-width="2"
    fill="none"
  />
  <path stroke="#cf4d44" stroke-width="5" d="M157 232q12 5 30 0" />
  <circle cx="181" cy="238" r="3" fill="#ffcc7d" />
  <circle cx="66" cy="151" r="104" fill="url(#glow)" />
  <g stroke="#291e39" stroke-width="4">
    <path d="M66 0v105" />
    <path fill="#412841" d="M39 130L66 102 93 130zM44 178H88L66 194z" />
    <path fill="#ffb95f" d="M42 130h48l-5 48H47z" />
    <path fill="#fff3b0" d="M56 130h20l-2 48H58z" />
  </g>
  <g fill="none" stroke="#eca757">
    <path d="M211 301C312 290 241 334 311 301S359 324 451 272" />
    <circle cx="447" cy="268" r="20" fill="#b05844" />
    <path
      d="M433 254Q438 272 464 278M429 259Q440 279 460 282M440 249Q445 266 467 270M430 276Q435 270 440 270M443 286L450 279"
    />
    <rect x="9" y="9" width="522" height="312" rx="15" opacity=".6" />
  </g>
</svg>
