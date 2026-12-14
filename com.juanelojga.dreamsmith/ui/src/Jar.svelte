<script lang="ts">
  import type { Ingredient } from './lib/api';

  let { item, large = false }: { item: Ingredient; large?: boolean } = $props();
  const colors: Record<string, string> = {
    Discovery: '#4eafdd',
    Abundance: '#5fc29d',
    Imagination: '#b38bec',
    Prosperity: '#ee9364',
    Harmony: '#91cde6',
    Mystery: '#9675ca',
  };
</script>

{#snippet bottle()}
  <path d="M-10-34H10L8-23H-8Z" fill="#b17349" stroke="#513359" />
  <path d="M-10-33H10M-7-29H3" stroke="#ffda91" stroke-width="2" />
  <path
    d="M-11-23H11V-15C11-10 27-9 27 9Q27 31 0 31T-27 9C-27-9-11-10-11-15Z"
    fill={large ? '#30345a' : '#777aa5'}
    fill-opacity=".35"
    stroke={large ? '#e2e1ff' : '#8984a5'}
    stroke-width="2.5"
  />
  {#if item.available}
    <path d="M-24 3Q-14-1 0 3T24 3Q27 28 0 28T-24 3" fill={colors[item.domain]} />
    <path d="M-24 3Q-14-1 0 3T24 3" stroke="#ddfaff" stroke-width="2" fill="none" />
    <path d="M-21 19Q-5 21 23 12Q20 28 0 28Q-15 28-21 19" fill="#564491" opacity=".5" />
    <path d="M0-5Q1 8 11 10Q1 12 0 23Q-2 12-11 10Q-2 8 0-5" fill="#ffefad" />
    <circle cx="13" cy="16" r="2" fill="white" />
  {/if}
  <path
    d="M-18-3Q-23 1-22 11M-5-20V-14"
    fill="none"
    stroke="#fff"
    stroke-width="3"
    stroke-linecap="round"
    opacity=".72"
  />
  <rect x="-14" y="-26" width="28" height="6" rx="3" fill="#e9ad68" stroke="#a1614d" />
  <path d="M-11-23H4" stroke="#ffefb0" stroke-width="2" />
{/snippet}

{#if large}
  <svg class="window" viewBox="0 0 460 104" aria-hidden="true">
    <defs>
      <linearGradient id="vault-sky" x2="0" y2="1">
        <stop stop-color="var(--sky-top)" /><stop offset=".66" stop-color="var(--sky-middle)" />
        <stop offset="1" stop-color="var(--sky-horizon)" />
      </linearGradient>
      <radialGradient id="vault-glow">
        <stop stop-color="#ffe5aa" stop-opacity=".62" /><stop
          offset="1"
          stop-color="#ffce8e"
          stop-opacity="0"
        />
      </radialGradient>
    </defs>
    <rect width="460" height="104" fill="url(#vault-sky)" />
    <circle cx="230" cy="60" r="70" fill="url(#vault-glow)" />
    <path
      d="M0 52Q80 75 138 49T302 48T460 27M0 65Q50 43 145 68T342 49T460 52"
      stroke="#edc287"
      opacity=".62"
      fill="none"
    />
    {#each Array(48) as _, i (i)}
      <circle cx={(i * 71) % 460} cy={(i * i * 13) % 80} r={i % 4 ? 0.8 : 1.5} fill="#ffeaaa" />
    {/each}
    <path d="M0 89H460V104H0Z" fill="#332242" stroke="#da9761" stroke-width="2" />
    {#each [0, 1] as side (side)}
      <g transform={side ? 'translate(460) scale(-1,1)' : undefined}>
        <path
          d="M0 0H61Q20 17 26 90H0ZM52 89V57H48V46H74V57H70V89M79 89V34H92V89M98 89L93 29L111 27L116 89M118 89L132 45L146 50L134 89"
          fill="#211e44"
        />
        <path
          d="M47 49H75M79 39H92M95 34L112 32M102 79L115 78M130 52L144 56"
          stroke="#eaac76"
          stroke-width="2"
        />
        <path d="M166 25Q167 35 174 36Q167 37 166 47Q165 37 158 36Q165 35 166 25" fill="#fff1b8" />
      </g>
    {/each}
    <ellipse cx="230" cy="92" rx="45" ry="5" fill="#19122f" />
    <g transform="translate(230 53) scale(1.17)">{@render bottle()}</g>
  </svg>
{:else}
  <svg viewBox="-32 -36 64 72" width="30" height="34" aria-hidden="true">{@render bottle()}</svg>
{/if}
