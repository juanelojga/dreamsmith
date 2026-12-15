<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import Pause from './Pause.svelte';
  import Settings from './Settings.svelte';
  import ReplaceWorkshop from './ReplaceWorkshop.svelte';
  import Icon from './lib/Icon.svelte';
  import { draftEvent, decisionEvent, weaveEvent, type Api } from './lib/api';
  import Correspondence from './Correspondence.svelte';
  import Book from './Book.svelte';
  import ReadError from './ReadError.svelte';
  import type { BookSelection, LedgerSelection } from './lib/workshop.svelte';
  import { Workshop } from './lib/workshop.svelte';
  import Supplies, { type SupplyPlace } from './Supplies.svelte';
  import StationMenu from './StationMenu.svelte';
  import Stations from './Stations.svelte';
  import Somnara from './Somnara.svelte';
  import Recovery from './Recovery.svelte';
  import DayPhase from './DayPhase.svelte';
  import Checkpoint from './Checkpoint.svelte';

  let { api }: { api: Api } = $props();
  // The SDK belongs to this page for its lifetime.
  // svelte-ignore state_referenced_locally
  const room = new Workshop(api);
  export const submit = room.submit.bind(room);

  let save = $derived(room.view?.workshop);
  const windowLetters = $derived(save?.letters);
  let summary = $derived(save?.summary);
  let draft = $derived(room.draft);
  let errorTitle = $derived(save ? 'Refresh failed' : 'Workshop unavailable');
  let checkpoint = $derived.by(() => {
    if (!draft || draft.scene === '29' || draft.scene === '30') return null;
    // A phase change can leave a checkpoint pointing at a station that just closed.
    if (
      (draft.scene === '02' && summary?.phase !== 'morning') ||
      (['22', '23'].includes(draft.scene) && summary?.phase !== 'night')
    )
      return { ...draft, scene: '04', selection: '' };
    return draft;
  });
  let opened = $state<number | null>(null);
  let inside = $derived(summary && opened === summary.run);
  const systemMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  let still = $derived(
    systemMotion.current || !!save?.settings.reduced || !!room.settingsDraft?.reduced,
  );
  let savedSettings = $state(false);
  let chapter = $derived(summary ? [summary.run, summary.cycle, draft?.scene].join('/') : '');
  let dismissed = $state('');

  let lastStart: string | undefined;
  $effect(() => {
    const outcome = room.recovery;
    if (outcome?.phase !== 'confirmed' || outcome.event !== 'new_game') return;
    const { run, request_id } = outcome.result;
    if (!run || run !== summary?.run || request_id === lastStart) return;
    lastStart = request_id;
    if (room.selection !== null) return;
    opened = run;
    void focusCheckpoint();
  });

  async function focusCheckpoint() {
    await tick();
    if (document.activeElement === document.body || document.activeElement?.id === 'resume')
      document.querySelector<HTMLElement>('#checkpoint h2')?.focus();
  }

  function resume(run: number) {
    if (inside && room.checkpointPending) {
      document.getElementById('pause-button')?.click();
      return;
    }
    if (!inside && dismissed !== chapter) {
      if (draft?.scene === '29') return navigate('morning');
      if (draft?.scene === '30') return navigate(0);
    }
    opened = inside ? null : run;
    if (opened && (checkpoint?.scene === '02' || summary?.phase !== 'morning' || summary.day > 1))
      void focusCheckpoint();
  }

  let correspondenceRun = $state<number | null>(null);
  let reading = $derived(inside && correspondenceRun === summary?.run);

  let destination = $state.raw<Place>();
  let browsing = $derived(
    inside && summary?.repaired && destination?.opened === summary.run
      ? destination.supplies
      : undefined,
  );
  let showRecovery = $derived.by(() => {
    const status = room.recovery;
    if (
      room.pendingPreferences ||
      !status ||
      room.checkpointPending ||
      (status.phase === 'confirmed' && status.event === draftEvent)
    )
      return false;
    if (browsing)
      return (
        browsing.scene === 'loom' &&
        (room.weaving ||
          status.phase === 'failed' ||
          (status.phase === 'confirmed' && status.event === weaveEvent))
      );
    if (status.phase !== 'confirmed') return !reading || !room.terms;
    if (status.event === weaveEvent && !reading) return true;
    if (status.event !== decisionEvent && status.event !== weaveEvent) return !reading;
    return (
      status.result.summary?.run === summary?.run &&
      (!room.order || room.order === status.result.letter?.id)
    );
  });

  let lastWeave: string | undefined;
  $effect(() => {
    const status = room.recovery;
    if (
      status?.phase !== 'confirmed' ||
      status.event !== weaveEvent ||
      room.weaving ||
      status.result.request_id === lastWeave
    )
      return;
    lastWeave = status.result.request_id;
    const letter = status.result.letter;
    if (
      browsing?.scene !== 'loom' ||
      !letter ||
      summary?.run !== status.result.summary?.run ||
      !save?.letters.some((l) => l.id === letter.id && l.dream === letter.dream)
    )
      return;
    const place = { selection: null, opened, order: letter.id };
    history.replaceState(place, '');
    void show(place);
  });

  interface Place {
    supplies?: SupplyPlace;
    order?: string | null;
    selection: BookSelection;
    opened: number | null;
    focus?: string;
    scroll?: number;
    expanded?: number[];
    ledger?: LedgerSelection | null;
  }

  // A chat update can retire a letter while its detail is open.
  $effect(() => {
    if (reading && !room.order && history.state?.order) {
      history.replaceState({ selection: null, opened, order: null }, '');
      document.querySelector<HTMLElement>('.workshop h1')?.focus();
    }
  });

  const disclosures = () =>
    Array.from(document.querySelectorAll<HTMLDetailsElement>('.workshop details'));

  async function show(place: Place) {
    opened = place.opened;
    destination = place;
    room.ledgerSelection = place.ledger ?? null;
    const loom =
      browsing?.scene === 'loom' ? room.openLoom(browsing.order, browsing.item) : room.closeLoom();
    const loading =
      browsing && room.supplies?.revision === save?.revision
        ? undefined
        : room.readSupplies(!!browsing);
    correspondenceRun =
      place.order !== undefined && place.opened === summary?.run && summary.repaired
        ? place.opened
        : null;
    const order = reading && save?.letters.some((l) => l.id === place.order) ? place.order! : null;
    const readingLetter = room.inspect(order);
    if (place.selection === null && opened === summary?.run) dismissed = chapter;
    await Promise.all([room.readBook(place.selection), readingLetter, loading, loom]);
    await tick();
    // Back can target a transfer list or a letter button rendered by the Ledger query.
    if (place.ledger !== undefined && room.ledgerReady) {
      await room.ledgerReady;
      await tick();
    }
    if (
      room.selection !== place.selection ||
      room.order !== order ||
      opened !== place.opened ||
      destination !== place
    )
      return;
    if (place.expanded) {
      const sections = disclosures();
      for (const index of place.expanded) if (sections[index]) sections[index].open = true;
    }
    const focus =
      document.getElementById(place.focus ?? '') ??
      (browsing?.reserve ? document.getElementById('town-supplies') : null) ??
      document.getElementById('jar-detail') ??
      document.getElementById('recipient') ??
      document.querySelector<HTMLElement>('#commission [role=alert] button') ??
      document.querySelector<HTMLElement>('.workshop h1');
    if (!place.focus && focus?.id === 'town-supplies') {
      focus.focus();
      return;
    }
    focus?.focus({ preventScroll: true });
    if (window.scrollY !== (place.scroll ?? 0)) window.scrollTo(0, place.scroll ?? 0);
  }

  function mail(order: string | null) {
    navigate(null, order);
  }

  async function openLedger() {
    if (!inside || browsing || reading) await navigate(null);
    document.getElementById('phase-heading')?.focus();
  }

  function browse(place: SupplyPlace) {
    navigate(null, undefined, place);
  }

  function parentScene() {
    if (browsing) {
      const scenes = { loom: '17', vault: '10', map: '08', stall: '11', barter: '25', tree: '26' };
      const scene = scenes[browsing.scene];
      let selection = browsing.item;
      if (browsing.scene === 'map') selection = browsing.route;
      if (browsing.scene === 'barter') selection = '';
      if (browsing.scene === 'loom') selection = room.loom?.selection;
      if (browsing.scene === 'tree') selection = draft?.scene === scene ? draft.selection : '';
      return { scene, selection: selection ?? '' };
    }
    if (reading) return { scene: '06', selection: room.order ?? '' };
    if (summary?.phase === 'night') return { scene: '23', selection: '' };
    return { scene: summary?.repaired ? '04' : '02', selection: '' };
  }

  function title() {
    const place = { selection: null, opened: null };
    history.replaceState(place, '');
    void show(place).then(() => document.getElementById('resume')?.focus());
  }

  function currentPlace(): Place {
    return {
      selection: room.selection,
      supplies: browsing?.scene === 'loom' ? { scene: 'loom', order: room.loom?.order } : browsing,
      order: reading ? room.order : undefined,
      opened,
      focus: document.activeElement?.id,
      scroll: window.scrollY,
      expanded: disclosures().flatMap((section, index) => (section.open ? [index] : [])),
      ledger: room.ledgerReady ? room.ledgerSelection : undefined,
    };
  }

  async function navigate(selection: BookSelection, order?: string | null, supplies?: SupplyPlace) {
    if (!(await room.leaveStation(parentScene()))) return;
    history.replaceState(currentPlace(), '');
    const place = {
      selection,
      supplies,
      order,
      opened: selection === null ? (summary?.run ?? null) : opened,
    };
    history.pushState(place, '');
    await show(place);
  }

  onMount(() => {
    const stop = room.watch();
    const restoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const restore = async () => {
      const place = history.state ?? { selection: null, opened: null };
      if (!(await room.leaveStation(parentScene()))) {
        history.replaceState(currentPlace(), '');
        return;
      }
      await show(place);
    };
    window.addEventListener('popstate', restore);
    return () => {
      stop();
      window.removeEventListener('popstate', restore);
      history.scrollRestoration = restoration;
    };
  });
</script>

<div class="workshop" class:still style:zoom={(save?.settings.scale ?? 100) / 100}>
  {#if inside && summary && room.selection === null}
    {#key summary.run}
      <div class="station-actions">
        {#if (browsing || reading) && save}
          <StationMenu {save} {browse} openLetters={() => mail(null)} {openLedger} />
        {/if}
        <Pause {room} {summary} {parentScene} {title} />
      </div>
    {/key}
  {/if}
  {#if showRecovery}<Recovery {room} />{/if}
  {#if room.error}
    <ReadError
      title={errorTitle}
      error={room.error}
      loading={room.loading}
      retry={() => room.refresh()}
    />
  {/if}
  {#if room.selection !== null}
    <Book {room} {navigate} />
  {:else if browsing && save && summary}
    <Supplies {room} {summary} {draft} place={browsing} {browse} leave={() => navigate(null)} />
  {:else if reading && save}
    <Correspondence
      openLoom={(order) => browse({ scene: 'loom', order })}
      {room}
      {save}
      {mail}
      leave={() => navigate(null)}
    />
  {:else}
    <div class="panes" class:opening={!save}>
      <div class="title-page">
        {#if !inside || checkpoint?.scene !== '02'}<Somnara letters={windowLetters} />{/if}
        {#if !save}
          {#if !room.error}
            <div role="status" class="opening-status">
              Opening the Workshop…
              <div aria-busy="true" aria-label="Loading the Workshop">
                <div
                  class="pana-skeleton"
                  aria-hidden="true"
                  style="--pana-skeleton-width:12rem;--pana-skeleton-height:1rem"
                ></div>
              </div>
            </div>
          {/if}
        {:else if room.view}
          {@const count = room.view.count}
          <div class="history" role="status">
            {count}
            {count === 1 ? 'dream' : 'dreams'} woven in Somnara
            {#if save.bookCount}
              · {save.bookCount} {save.bookCount === 1 ? 'page' : 'pages'} in the Book of Years
            {/if}
          </div>
          {#if summary}
            <div class="saved">
              <h1 tabindex="-1">Day {summary.day} · {summary.phase}</h1>
              <p>Cycle {summary.cycle} · {summary.gold} G · {summary.ap} of 6 AP</p>
              <p>{save.nextStep}</p>
              <div id="checkpoint" class:independent={summary.day > 1} hidden={!inside}>
                {#if inside}
                  {#if summary.repaired}
                    <DayPhase {room} {save} {summary} {mail} {browse} />
                  {/if}
                  <Checkpoint {browse} {mail} draft={checkpoint} {save} {room} />
                {/if}
              </div>
              <button
                type="button"
                class="pana-button"
                class:pana-button--primary={!inside}
                class:pana-button--secondary={!!inside}
                aria-expanded={!!inside}
                aria-controls="checkpoint"
                id="resume"
                onclick={() => resume(summary!.run)}
              >
                {inside ? 'Return to title' : 'Continue'}
              </button>
            </div>
          {:else}
            <div class="pana-empty-state">
              <div class="pana-empty-state__text">
                <h1 tabindex="-1" class="pana-empty-state__title">Open your Workshop</h1>
                <p class="pana-empty-state__description">
                  Choose New game or ask Pana “Start a new Workshop.”
                </p>
              </div>
              <div class="pana-empty-state__actions">
                <button
                  type="button"
                  class="pana-button pana-button--primary"
                  disabled={room.spendingFrozen}
                  onclick={() => room.newGame(save!)}
                >
                  New game
                </button>
              </div>
            </div>
          {/if}
          <div class="book-link">
            {#if summary && !inside}<ReplaceWorkshop {room} {save} />{/if}
            <button
              type="button"
              id="open-book"
              class="pana-button pana-button--secondary"
              onclick={() => navigate(0)}
            >
              Book of Years
            </button>
          </div>
          <div class="history">
            <button
              type="button"
              class="pana-button pana-button--secondary"
              data-sheet-open="settings"
              disabled={room.savingSettings || (!room.pendingPreferences && room.spendingFrozen)}
              onclick={() => {
                savedSettings = false;
                if (!room.settingsDraft) room.beginSettings();
              }}
            >
              <Icon name="settings-01" /> Settings
            </button>
            {#if savedSettings}<p role="status">Settings saved.</p>
            {:else if room.pendingPreferences && !room.savingSettings}
              <p role="status">Open Settings to check the pending save.</p>
            {/if}
          </div>
        {/if}
      </div>
      {#if save}
        {#key summary?.run}
          <Stations {save} {browse} openLetters={() => mail(null)} {openLedger} />
        {/key}
      {/if}
    </div>
  {/if}
</div>

{#if save}
  <Settings
    {room}
    {still}
    systemMotion={systemMotion.current}
    onsaved={() => (savedSettings = true)}
  />
{/if}

<style>
  .station-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--pana-space-2);
    flex-wrap: wrap;
    margin-bottom: var(--pana-space-3);
  }
</style>
