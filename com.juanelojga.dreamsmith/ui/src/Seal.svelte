<script lang="ts">
  let { visitor }: { visitor: string } = $props();
  const wax: Record<string, string> = {
    ORI: '#54428d',
    CLK: '#81522c',
    ROW: '#236378',
    CAR: '#a04446',
    DRE: '#39715f',
    MER: '#503654',
    ELA: '#963d6d',
    KEE: '#80512c',
  };
</script>

<svg aria-hidden="true" width="38" height="38" viewBox="0 0 40 40">
  <path
    fill={wax[visitor]}
    d="M5 8Q7 2 14 3Q20-1 25 3Q34 2 36 11Q42 17 37 23Q38 32 30 35Q23 41 16 37Q7 39 5 31Q-1 26 3 18Q1 13 5 8Z"
  />
  <circle cx="20" cy="20" r="14" fill="none" stroke="#ebc484" />
  <path
    fill="#ffeabe"
    d="M20 8Q21 19 30 20Q21 21 20 32Q19 21 10 20Q19 19 20 8M13 11l2 2 -2 2 -2-2M27 25l2 2 -2 2 -2-2"
  />
</svg>
