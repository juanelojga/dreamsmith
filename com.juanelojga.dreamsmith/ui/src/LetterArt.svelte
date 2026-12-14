<script lang="ts">
  let { visitor, known }: { visitor: string; known: boolean } = $props();
  const stars = [
    [33, 19],
    [97, 36],
    [135, 13],
    [184, 32],
    [218, 40],
    [260, 23],
    [307, 63],
    [388, 19],
    [434, 47],
    [469, 31],
  ];
</script>

<svg
  class="window"
  viewBox="0 0 520 132"
  role="img"
  aria-label={visitor === 'ROW'
    ? 'Rowan’s brass compass over a moonlit sea'
    : visitor === 'ORI'
      ? 'A boat sailing through Orion’s stars'
      : 'A moonlit voyage above Somnara'}
>
  <defs>
    <linearGradient id="letter-sky" x2="0" y2="1">
      <stop stop-color="var(--sky-top)" /><stop offset=".5" stop-color="var(--sky-middle)" />
      <stop offset=".79" stop-color="var(--sky-horizon)" /><stop offset="1" stop-color="#ffcd82" />
    </linearGradient>
    <radialGradient id="letter-moon">
      <stop stop-color="#ffedb1" stop-opacity=".74" /><stop
        offset="1"
        stop-color="#ffc087"
        stop-opacity="0"
      />
    </radialGradient>
    <linearGradient id="letter-sea" x2="0" y2="1">
      <stop stop-color="#fdba8a" /><stop offset=".32" stop-color="#a3749b" /><stop
        offset="1"
        stop-color="#51436e"
      />
    </linearGradient>
    <path id="north-star" fill="#fff1b7" d="M0 -7Q1 0 5 0Q0 1 0 7Q-1 0-5 0Q0-1 0-7" />
  </defs>
  <rect width="520" height="132" fill="url(#letter-sky)" />
  <circle cx="341" cy="51" r="75" fill="url(#letter-moon)" />
  <path fill="#fff1c4" d="M349 22a28 28 0 1 0 17 41 27 27 0 0 1-17-41" />
  {#each Array(82) as _, i (i)}
    <circle
      fill="#ffedce"
      opacity=".72"
      cx={(i * 89) % 520}
      cy={(i * i * 17) % 78}
      r={i % 4 === 0 ? 1.15 : 0.6}
    />
  {/each}
  <path
    stroke="#ffebb6"
    opacity=".45"
    fill="none"
    d="M97 36 135 13 184 32 218 40 260 23M388 19 434 47 469 31"
  />
  {#each stars as [x, y] (x)}<use href="#north-star" {x} {y} />{/each}
  <path fill="#605385" d="M0 67Q67 48 161 88T306 97Q423 95 520 54V115H0" />
  <path fill="url(#letter-sea)" d="M0 96H520V132H0z" />
  <path fill="#3a3267" d="M0 70Q74 98 225 97L0 114M520 61Q471 88 373 96L520 100" />
  <g fill="none" stroke="#fee1a0" stroke-linecap="round">
    <path d="M0 84Q93 109 205 60T436 4" opacity=".5" />
    {#each Array(13) as _, i (i)}
      <path d="M{329 + (i % 5) * 3} {97 + i * 3}h{28 - i * 2}" opacity={1 - i / 15} />
    {/each}
  </g>
  <g transform="translate(253 91) rotate(-6)" fill="#242044">
    <path stroke="#fbd799" stroke-width="2" d="M0 0V-53" />
    <path fill="#ffe5aa" d="M-4-46Q-13-22-35-8L-5-10Z" />
    <path fill="#ed945f" d="M4-46Q25-30 23-10L4-7Q11-27 4-46Z" />
    <path d="M-39-7Q-3 1 35-7L25 4H-27Z" stroke="#ffc780" />
    <path fill="#cf6349" d="M1-53L21-49 1-45Z" />
  </g>
  <path fill="#231e48" d="M0 85Q65 112 209 132H0M520 86Q460 117 363 132H520" />
  {#if visitor === 'ROW'}
    <g transform="translate(89 69)" stroke="#ffd793">
      <circle cy="-49" r="7" fill="none" stroke-width="3" />
      <circle r="43" fill="#985232" stroke-width="3" />
      <circle r="38" fill="#25204c" /><circle r="29" fill="none" />
      {#each Array(32) as _, i (i)}
        <path d="M0-34v{i % 4 === 0 ? 8 : 3}" transform="rotate({i * 11.25})" />
      {/each}
      <g class="needle" class:known>
        <path d="M-22 22 0-9 22-22 0 9Z" fill="#ffe9bb" />
        <path d="M22-22 9 0 0 9 -9 0Z" fill="#e5794f" />
      </g>
      <circle r="4" fill="#452845" />
    </g>
  {/if}
</svg>

<style>
  .needle {
    transition: transform 450ms ease-out;
  }
  .known {
    transform: rotate(55deg);
  }
</style>
