import EndDay from './EndDay.svelte';
import { Workshop } from './lib/workshop.svelte';
import mended from '../../tests/repair-loom.json';
import book from '../../tests/book.json';
import weave from '../../tests/weave.json';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import App from './App.svelte';
import { createApi } from './lib/api';
import { Trick } from './dev/mock-sdk';
import opening from '../../tests/opening.json';
import resume from '../../tests/resume.json';

const id = 'com.juanelojga.dreamsmith';
const open = () => render(App, { api: createApi(Trick({ id })) });
const save = (workshop: unknown, count: number) =>
  localStorage.setItem('mock-' + id, JSON.stringify({ count, workshop }));
const changed = (trick_id = id, source: Window | null = window.parent) =>
  window.dispatchEvent(
    new MessageEvent('message', { source, data: { type: 'mano-trick-data-changed', trick_id } }),
  );

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

const inspect = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));

it('takes a Vault selection to the Loom without reserving or changing the saved draft', async () => {
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({ count: 1, workshop: resume, stock: { MEL: 1, MOO: 1, LAU: 1, PEA: 2 } }),
  );
  open();
  await inspect(/^Vault/);
  expect(screen.getByLabelText('Loading supplies')).toBeTruthy();
  await inspect(/Stardust.*0 in stock/);
  expect(screen.getByText(/Stall.*locked/i)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Take to Loom' })).toBeNull();
  await inspect(/Silent Pearl.*2 in stock/);
  expect(screen.getByText(/Void.*Silence.*Harmony/)).toBeTruthy();
  expect(screen.getByText('Stability').nextElementSibling?.textContent).toBe('30');
  await inspect('Take to Loom');
  expect(screen.getByRole('heading', { name: 'Loom' })).toBeTruthy();
  expect(screen.getByText(/Narrative.*Silent Pearl/)).toBeTruthy();
  await inspect('Cancel');
  expect(screen.getByRole('heading', { name: 'Silent Pearl' })).toBeTruthy();
  const api = createApi(Trick({ id }));
  expect(await api.workshop()).toEqual(resume);
  expect((await api.supplies()).stock).toContainEqual({ item: 'PEA', quantity: 2 });
});

it('inspects the Sleeping Sea at 1 AP and quotes the stall without spending', async () => {
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 3, ap: 1 },
    unlocks: ['map', 'stall', 'market'],
  };
  localStorage.setItem('mock-' + id, JSON.stringify({ count: 1, workshop, stock: { PEA: 2 } }));
  open();
  await inspect(/^Map/);
  expect(await screen.findByText('You do not have enough action points.')).toBeTruthy();
  await inspect(/Sleeping Sea.*2 AP/);
  expect(screen.getByText(/Guaranteed.*Ocean Whisper/)).toBeTruthy();
  expect(screen.getByText(/Rain on Glass.*Paper Kite.*Mirror Shadow.*Silent Pearl/)).toBeTruthy();
  await inspect('Open Vault');
  expect(screen.getByRole('heading', { name: 'Ocean Whisper' })).toBeTruthy();
  await inspect(/Stardust.*0 in stock/);
  await inspect('Stall · 18 G');
  expect(screen.getByText(/120 G.*102 G/)).toBeTruthy();
  const quantity = screen.getByRole('spinbutton', { name: 'Quantity' });
  await fireEvent.keyDown(quantity, { key: 'ArrowUp' });
  expect(screen.getByText(/120 G.*84 G/)).toBeTruthy();
  await fireEvent.input(quantity, { target: { value: '7' } });
  expect(screen.getByText('You do not have enough gold.')).toBeTruthy();
  await inspect('Barter');
  expect(screen.getByText(/2 → 1 Silent Pearl/)).toBeTruthy();
  await inspect('Keep pearl');
  expect(await createApi(Trick({ id })).workshop()).toEqual(workshop);
});

it('retries the Vault and shows town supplies separately from empty jars and a missing draft item', async () => {
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 3, gold: 0, ap: 0, phase: 'night' },
    unlocks: ['map', 'stall', 'blooming', 'market'],
    draft: { ...resume.draft, slots: 'MOO,MOO,OCE,LAU,-' },
  };
  save(workshop, 1);
  open();
  const vault = await screen.findByRole('button', { name: /^Vault/ });
  localStorage.setItem('mockMode', 'error');
  await fireEvent.click(vault);
  expect((await screen.findByRole('alert')).textContent).toContain('Supplies unavailable');
  localStorage.removeItem('mockMode');
  await inspect('Retry');
  expect(await screen.findByText('The Vault is empty')).toBeTruthy();
  expect(screen.getByText(/Tree only/)).toBeTruthy();
  expect(screen.getByText(/Moonlight Fragment × 1.*Bottled Laughter × 1/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Take to Loom' })).toBeNull();
  await inspect('Missing 2 · Moonlight Fragment');
  await inspect('Stall · 8 G');
  expect(screen.getByText(/Available today/)).toBeTruthy();
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      workshop: { ...workshop, revision: 20 },
      count: 1,
      bundleClaimed: true,
      traded: true,
    }),
  );
  changed();
  expect(await screen.findByText('Already claimed today.')).toBeTruthy();
  await inspect('Barter');
  expect(screen.getByText('You have already made this trade.')).toBeTruthy();
});

it('drops open Vault navigation when a chat replacement changes the Workshop', async () => {
  save(resume, 1);
  open();
  await inspect(/^Vault/);
  await screen.findByRole('heading', { name: 'Dream Vault' });
  save({ ...resume, revision: 20, summary: { ...resume.summary, run: 3 } }, 1);
  changed();
  await inspect('Continue');
  expect(screen.queryByRole('heading', { name: 'Dream Vault' })).toBeNull();
  expect(screen.getByText('Current Commission')).toBeTruthy();
});

it('announces opening and starts a first morning without a replacement prompt', async () => {
  open();
  expect(screen.getByRole('status').textContent).toContain('Opening');
  expect(screen.getByLabelText('Loading the Workshop').getAttribute('aria-busy')).toBe('true');
  expect(await screen.findByRole('heading', { name: 'Open your Workshop' })).toBeTruthy();
  expect(screen.getByText(/0 dreams woven/)).toBeTruthy();
  expect(screen.getByText('Loom')).toBeTruthy();
  expect(screen.getByText(/3 deliveries or 2/)).toBeTruthy();
  const start = screen.getByRole<HTMLButtonElement>('button', { name: 'New game' });
  await fireEvent.click(start);
  expect(start.disabled).toBe(true);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  const morning = await screen.findByRole('heading', { name: 'First morning' });
  await waitFor(() => expect(document.activeElement).toBe(morning));
  expect(screen.getByText(/120 G · 6 of 6 AP/)).toBeTruthy();
  expect(screen.getByText(/Mend the Loom/)).toBeTruthy();
  expect(screen.getByText(/Moonlight Fragment × 2/)).toBeTruthy();
  cleanup();
  open();
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
});

it('retries a failed first read without claiming an empty save', async () => {
  save(opening, 2);
  localStorage.setItem('mockMode', 'unreadable');
  open();
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Something went wrong. Try again.',
  );
  expect(screen.queryByText('New game')).toBeNull();
  localStorage.removeItem('mockMode');
  await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(/2 dreams woven/)).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('keeps the room, focus and saved selections through refresh and failure', async () => {
  save(resume, 1);
  open();
  const button = await screen.findByRole('button', { name: 'Continue' });
  button.focus();
  save({ ...resume, revision: 20, summary: { ...resume.summary, gold: 102 } }, 1);
  changed('other');
  changed(id, null);
  await new Promise((resolve) => setTimeout(resolve, 350));
  expect(screen.getByText(/120 G/)).toBeTruthy();
  changed();
  expect(await screen.findByText(/102 G/)).toBeTruthy();
  expect(document.activeElement).toBe(button);
  await fireEvent.click(button);
  expect(screen.getByText(/Selected ingredient.*Moonlight Fragment/)).toBeTruthy();
  expect(screen.getByText('Current Commission')).toBeTruthy();
  expect(screen.getByText('A peaceful voyage among stars')).toBeTruthy();
  expect(screen.getByText(/Forgotten Melody · Moonlight Fragment/)).toBeTruthy();
  localStorage.setItem('mockMode', 'error');
  changed();
  expect((await screen.findByRole('alert')).textContent).not.toContain('500');
  expect(screen.getByText(/Forgotten Melody · Moonlight Fragment/)).toBeTruthy();
  localStorage.removeItem('mockMode');
  save({ ...resume, revision: 21, summary: { ...resume.summary, run: 3 } }, 2);
  await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
  expect(screen.queryByText(/Forgotten Melody/)).toBeNull();
});

it('shows the saved Tree and opens both stations for editing', async () => {
  save(
    {
      ...resume,
      unlocks: ['rooted'],
      draft: {
        ...resume.draft,
        scene: '26',
        selection: 'Growth',
        tree: 'MOO,BUD,IDE,Seed,OCE,KTE,Sea,PEA,LAU,Silence,Discovery',
      },
    },
    1,
  );
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  expect(screen.getByText(/Selected branch.*Growth/)).toBeTruthy();
  expect(screen.getByText(/Sleeping Bud.*Unborn Idea.*Seed/)).toBeTruthy();
  expect(screen.getByText(/Emphasis.*Discovery/)).toBeTruthy();
  await inspect('Resume Tree');
  expect(await screen.findByRole('heading', { name: /Growth.*Selected/ })).toBeTruthy();
  expect((await screen.findByRole('combobox', { name: 'Root' })).textContent).toBe(
    'Moonlight Fragment',
  );
  await fireEvent.click(screen.getByRole('radio', { name: 'Growth' }));
  await inspect('Workshop');
  const api = createApi(Trick({ id }));
  await waitFor(async () =>
    expect((await api.workshop()).draft).toEqual({
      ...resume.draft,
      scene: '26',
      selection: 'Growth',
      tree: 'MOO,BUD,IDE,Seed,OCE,KTE,Sea,PEA,LAU,Silence,Growth',
    }),
  );
});

// Provide the browser primitives missing in jsdom and run Pana’s own controls.
beforeAll(async () => {
  window.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  const controls = import.meta.glob(
    '../../../vendor/pana-design-system/design/components/{dialog,alertdialog,bottomsheet,slider,textinput,numberinput,drag,table,selector}/*.js',
  );
  await Promise.all(Object.values(controls).map((load) => load()));
});

it('saves settings before play and restores them on reopen', async () => {
  open();
  const button = await screen.findByRole('button', { name: 'Settings' });
  await fireEvent.click(button);
  await fireEvent.keyDown(screen.getByRole('slider', { name: 'Music' }), { key: 'Home' });
  await fireEvent.click(screen.getByRole('switch', { name: /Reduce motion/ }));
  await fireEvent.click(screen.getByRole('radio', { name: '150%' }));
  await fireEvent.click(screen.getByRole('button', { name: 'Play sample' }));
  expect(screen.getByText(/glass chime/i)).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(await screen.findByText('Settings saved.')).toBeTruthy();
  expect(document.activeElement).toBe(button);
  cleanup();
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('slider', { name: 'Music' }).getAttribute('aria-valuenow')).toBe('0');
  expect(screen.getByRole('switch', { name: /Reduce motion/, checked: true })).toBeTruthy();
  expect(screen.getByRole('radio', { name: '150%', checked: true })).toBeTruthy();
});

it('keeps both bindings on conflict and ignores shortcuts during editing and modified keys', async () => {
  save(resume, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  await fireEvent.click(screen.getByText('Controls'));
  const loom = screen.getByRole<HTMLInputElement>('textbox', { name: 'Loom' });
  const vault = screen.getByRole<HTMLInputElement>('textbox', { name: 'Vault' });
  loom.focus();
  await fireEvent.keyDown(loom, { key: 'v' });
  const conflict = screen.getByRole('alert');
  expect(conflict.textContent).toContain('Two actions cannot use the same key.');
  expect(conflict.textContent).toMatch(/Loom.*Vault/);
  expect(document.activeElement).toBe(loom);
  expect([loom.value, vault.value]).toEqual(['L', 'V']);
  await fireEvent.keyDown(loom, { key: 'a' });
  expect(loom.value).toBe('A');
  await fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));
  expect(loom.value).toBe('L');
  await fireEvent.input(loom, { target: { value: 'b' } });
  expect(loom.value).toBe('B');
  await fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  await screen.findByText('Settings saved.');
  for (const event of [
    { key: 'b', ctrlKey: true },
    { key: 'b', altKey: true },
    { key: 'B', shiftKey: true },
    { key: 'b', metaKey: true },
    { key: 'l' },
    { key: 'Tab' },
    { key: 'Enter' },
    { key: ' ' },
    { key: 'Escape' },
  ]) {
    await fireEvent.keyDown(window, event);
    expect(document.activeElement?.textContent).toContain('Settings');
  }
  for (const [key, name] of [
    ['b', 'Loom'],
    ['g', 'Grimoire'],
    ['v', 'Vault'],
    ['w', 'Workshop'],
  ]) {
    await fireEvent.keyDown(window, { key });
    expect(document.activeElement?.textContent).toContain(name);
  }
});

it('announces the ingredient names and quantities in the saved Loom', async () => {
  save({ ...resume, draft: { ...resume.draft, slots: 'MEL,MOO,MEL,-,-' } }, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  expect(screen.getByText(/Forgotten Melody × 2.*Moonlight Fragment × 1/)).toBeTruthy();
});

it('keeps edits and the error after dismissing a pending save', async () => {
  open();
  const settings = await screen.findByRole('button', { name: 'Settings' });
  await fireEvent.click(settings);
  await fireEvent.click(screen.getByRole('radio', { name: '125%' }));
  localStorage.setItem('mockMode', 'error');
  await fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  const sheet = screen.getByRole<HTMLDialogElement>('dialog');
  sheet.close();
  await screen.findByText('Refresh failed');
  localStorage.removeItem('mockMode');
  await fireEvent.click(settings);
  expect(screen.getByRole('radio', { name: '125%', checked: true })).toBeTruthy();
  expect(screen.getByText(/Could not confirm/)).toBeTruthy();
});

it('returns focus to the editor after reviewing changes from chat', async () => {
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  save({ ...opening, revision: 1 }, 0);
  changed();
  const review = await screen.findByRole('button', { name: 'Review edits' });
  review.focus();
  await fireEvent.click(review);
  expect(document.activeElement).toBe(screen.getByRole('slider', { name: 'Music' }));
});

it('opens the empty Book before play and retries a failed read', async () => {
  open();
  const button = await screen.findByRole('button', { name: 'Book of Years' });
  localStorage.setItem('mockMode', 'error');
  await fireEvent.click(button);
  expect(screen.getByRole('status').textContent).toContain('Opening the Book');
  expect(await screen.findByRole('alert')).toBeTruthy();
  localStorage.removeItem('mockMode');
  await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No celebrations yet')).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Return to title' }));
  expect(screen.getByText('New game')).toBeTruthy();
});

it('reads both kinds of celebration and continues the current Workshop', async () => {
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({ count: 1, workshop: { ...resume, bookCount: 2 }, book }),
  );
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Book of Years' }));
  const latest = await screen.findByRole('button', { name: /Discovery.*Cycle 2/ });
  await fireEvent.click(latest);
  expect(await screen.findByText('Sleeping Sea')).toBeTruthy();
  expect(screen.getByText('Library of Unwritten Books')).toBeTruthy();
  expect(screen.queryByText(/Best dream/)).toBeNull();
  await fireEvent.click(screen.getByText('Cycle ledger'));
  expect(screen.getByText(/Gather.*Sleeping Sea.*-2 AP.*Ocean Whisper/)).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'All celebrations' }));
  await fireEvent.click(await screen.findByRole('button', { name: /Harmony.*Cycle 1/ }));
  expect(await screen.findByText(/788 G.*closing gold/)).toBeTruthy();
  expect(screen.getByText(/Orion.*92%/)).toBeTruthy();
  expect(screen.getByText(/Rowan’s red sail/)).toBeTruthy();
  expect(screen.getAllByText(book[0].replies.at(-1)!.text)).toHaveLength(2);
  expect(screen.getByText(/25 discoveries/)).toBeTruthy();
  expect(screen.getByText(/8 recipes/)).toBeTruthy();
  expect(screen.getByText(/Day 3.*517 G/)).toBeTruthy();
  expect(screen.getByText(/Harmony.*49/)).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText(/120 G/)).toBeTruthy();
  expect(screen.getByText(/Selected ingredient.*Moonlight Fragment/)).toBeTruthy();
});

it('resumes the current celebration at dawn and opens its page', async () => {
  const workshop = {
    ...resume,
    summary: { ...resume.summary, run: 3, cycle: 2 },
    draft: { ...resume.draft, scene: '29', selection: '', order: null, slots: '' },
  };
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({ count: 1, workshop, book: [...book, { ...book[0], id: 8, run: 3 }] }),
  );
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  expect(await screen.findByRole('heading', { name: 'Morning after Midnight' })).toBeTruthy();
  await fireEvent.click(await screen.findByRole('button', { name: 'Light lanterns' }));
  expect(screen.getByRole('status').textContent).toContain('lanterns');
  await fireEvent.click(screen.getByRole('button', { name: 'Open Book page' }));
  expect(await screen.findByText('Workshop 3 · Cycle 1')).toBeTruthy();
  expect(screen.getByRole('img', { name: /lantern walk/ })).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  const stations = screen.getByRole('heading', { name: /^Workshop stations\b/ });
  expect(stations.getAttribute('aria-keyshortcuts')).toBe(resume.settings.keys[0]);
  expect(screen.queryByText('Morning after Midnight')).toBeNull();
});

it('keeps the other pages accessible when one destiny is unreadable', async () => {
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      count: 1,
      workshop: resume,
      book: [book[0], { ...book[1], destiny: 'Lost' }],
    }),
  );
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Book of Years' }));
  await fireEvent.click(await screen.findByRole('button', { name: /Unknown destiny/ }));
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Something went wrong. Try again.',
  );
  await fireEvent.click(screen.getByRole('button', { name: 'All celebrations' }));
  await fireEvent.click(await screen.findByRole('button', { name: /Harmony.*Cycle 1/ }));
  expect(await screen.findByText(/788 G.*closing gold/)).toBeTruthy();
});

it('keeps all five choices through Check again and shows the dream beside the live balance', async () => {
  save(resume, 1);
  const { component, unmount } = open();
  await screen.findByText(/120 G/);
  let loseReply!: (reason: Error) => void;
  const first = new Promise<never>((_, reject) => {
    loseReply = reject;
  });
  const send = vi.fn().mockReturnValueOnce(first).mockRejectedValue(new Error('Lost reply'));
  const pending = component.submit(
    'weave',
    { request_id: 'Weave-7', revision: 19, order: '1ORI', slots: weave.dream.slots },
    send,
  );
  expect((await screen.findByLabelText('Saving')).getAttribute('aria-busy')).toBe('true');
  loseReply(new Error('Lost reply'));
  expect((await screen.findByLabelText('Checking your receipt')).getAttribute('aria-busy')).toBe(
    'true',
  );
  await pending;
  const banner = await screen.findByRole('alert');
  for (const ingredient of [
    'Forgotten Melody',
    'Moonlight Fragment',
    'Bottled Laughter',
    'Ocean Whisper',
    'Silent Pearl',
  ])
    expect(banner.textContent).toContain(ingredient);
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      count: 2,
      workshop: { ...resume, revision: 21, summary: { ...resume.summary, gold: 102 } },
      receipts: { 'Weave-7': { event: 'weave', result: { ...weave, revision: 20 } } },
    }),
  );
  await fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
  expect(await screen.findByText(/92% match/)).toBeTruthy();
  expect(await screen.findByText(/102 G/)).toBeTruthy();
  expect(screen.queryByText(/120 G/)).toBeNull();
  expect(send).toHaveBeenCalledTimes(2);
  unmount();
  open();
  await screen.findByText(/102 G/);
  expect(screen.queryByText(/92% match/)).toBeNull();
  expect(send).toHaveBeenCalledTimes(2);
});

it('reviews the current turn, cancels safely and replaces only after explicit confirmation', async () => {
  save(resume, 1);
  open();
  const start = await screen.findByRole('button', { name: 'New game' });
  await fireEvent.click(start);
  const dialog = screen.getByRole<HTMLDialogElement>('alertdialog');
  expect(dialog.textContent).toMatch(/Day 1 · morning · Cycle 1/);
  expect(dialog.textContent).toMatch(/settings.*lifetime.*Book of Years/);
  expect(screen.getByRole('button', { name: 'Keep playing' }).hasAttribute('autofocus')).toBe(true);
  // jsdom lacks native dialog form submission. Simulate the browser's close result.
  dialog.returnValue = 'cancel';
  dialog.close();
  await fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('Current Commission')).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Return to title' }));
  await fireEvent.click(screen.getByRole('button', { name: 'New game' }));
  const review = screen.getByRole<HTMLDialogElement>('alertdialog');
  review.returnValue = 'confirm';
  review.close();
  const morning = await screen.findByRole('heading', { name: 'First morning' });
  await waitFor(() => expect(document.activeElement).toBe(morning));
  expect(screen.queryByText('Current Commission')).toBeNull();
  expect(screen.getByText(/1 dream woven/)).toBeTruthy();
});

it('invalidates an open review when chat changes the Workshop', async () => {
  save(resume, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'New game' }));
  save({ ...resume, revision: 20, summary: { ...resume.summary, day: 2 } }, 1);
  changed();
  expect(await screen.findByText('The Workshop changed. Review it and try again.')).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Start over' }).disabled).toBe(true);
  screen.getByRole<HTMLDialogElement>('alertdialog').close();
  await fireEvent.click(screen.getByRole('button', { name: 'New game' }));
  expect(screen.getByRole('alertdialog').textContent).toContain('Day 2');
});

it('selects shuttle then ring and shows the saved stitch and Orion on Continue', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'first', revision: 0, replace: false });
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'First morning' })),
  );
  const shuttle = screen.getByRole('button', { name: 'Shuttle' });
  const ring = screen.getByRole('button', { name: 'Ring' });
  await fireEvent.click(ring);
  expect(screen.queryByText('A peaceful voyage among stars')).toBeNull();
  await fireEvent.click(shuttle);
  expect(shuttle.getAttribute('aria-pressed')).toBe('true');
  await fireEvent.click(ring);
  await screen.findByText('A peaceful voyage among stars');
  expect(screen.getByText(/soft click/i)).toBeTruthy();
  expect(screen.getByText(/120 G · 6 of 6 AP/)).toBeTruthy();
  cleanup();
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  expect(screen.queryByRole('button', { name: 'Shuttle' })).toBeNull();
  expect(screen.getByRole('img', { name: /gold stitch/i })).toBeTruthy();
  expect(screen.getByText('A peaceful voyage among stars')).toBeTruthy();
  expect(screen.getByText('available')).toBeTruthy();
});

it('returns a missed shuttle without an Event, then lets a drag reach the ring', async () => {
  const sdk = Trick({ id });
  const api = createApi(sdk);
  await api.newGame({ request_id: 'first', revision: 0, replace: false });
  const events = vi.spyOn(sdk, 'sendEvent');
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  const shuttle = screen.getByRole('button', { name: 'Shuttle' });
  const ring = screen.getByRole('button', { name: 'Ring' });
  // jsdom has no layout. Give PanaDrag a drop zone in viewport coordinates.
  vi.spyOn(ring, 'getBoundingClientRect').mockReturnValue(new DOMRect(200, 60, 60, 60));
  async function drag(clientX: number) {
    await fireEvent.pointerDown(shuttle, { button: 0, pointerId: 1, clientX: 20, clientY: 90 });
    await fireEvent.pointerMove(window, { pointerId: 1, clientX, clientY: 90 });
    await fireEvent.pointerUp(window, { pointerId: 1, clientX, clientY: 90 });
  }
  await drag(140);
  expect(events).not.toHaveBeenCalled();
  expect(screen.getByText(/try again/i)).toBeTruthy();
  expect(shuttle.style.display).not.toBe('none');
  await drag(230);
  await screen.findByText('A peaceful voyage among stars');
  expect(events).toHaveBeenCalledExactlyOnceWith('repair_loom', {
    request_id: expect.any(String),
    revision: 1,
  });
});

it('shows the saved stitch without announcing a local success when chat repairs first', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'first', revision: 0, replace: false });
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  const shuttle = screen.getByRole('button', { name: 'Shuttle' });
  await fireEvent.keyDown(shuttle, { key: 'Enter' });
  await api.repairLoom({ request_id: 'chat', revision: 1 });
  await fireEvent.click(screen.getByRole('button', { name: 'Ring' }));
  expect((await screen.findByRole('alert')).textContent).toContain(
    'The Workshop changed. Review it and try again.',
  );
  await screen.findByText('A peaceful voyage among stars');
  expect(screen.getByRole('img', { name: /gold stitch/i })).toBeTruthy();
  expect(screen.queryByText(/soft click/i)).toBeNull();
});

it('opens Orion’s seal to read a Commission without asking or accepting', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  const before = await api.workshop();
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  await fireEvent.click(screen.getByRole('button', { name: 'Open Orion’s seal' }));
  expect(screen.getByRole('status').textContent).toContain('Opening');
  expect(await screen.findByText('A peaceful voyage among stars')).toBeTruthy();
  expect(screen.getByText(/Routine · 70 G base · Due day 1/)).toBeTruthy();
  expect(screen.getByText('Stars')).toBeTruthy();
  expect(screen.getByText('Serenity').closest('tr')?.textContent).toMatch(/90.*×2/);
  expect(screen.queryByText(/Let the sky hold still/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Later' }));
  expect(await screen.findByRole('heading', { name: 'Correspondence' })).toBeTruthy();
  expect(await api.workshop()).toEqual(before);
});

it('accepts Orion after Later and shows the first socket, clue and remaining places', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await fireEvent.click(await screen.findByRole('button', { name: 'Later' }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  const accept = await screen.findByRole<HTMLButtonElement>('button', { name: 'Accept' });
  await fireEvent.click(accept);
  expect(accept.disabled).toBe(true);
  expect(await screen.findByText('Next socket · Foundation')).toBeTruthy();
  expect(screen.getByText(/Let the sky hold still/)).toBeTruthy();
  expect(screen.getByText('2 of 3 places free')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Accept|Decline|Later/ })).toBeNull();
  expect(screen.getByText('Orion’s letter accepted').closest('[role=status]')).toBeTruthy();
  expect((await api.workshop()).revision).toBe(3);
});

it('keeps a fourth Commission readable and shows its known clue while the counter is full', async () => {
  const rowan = {
    ...resume.letters[0],
    id: '2ROW',
    visitor: 'ROW',
    request: 'A familiar sea and a new island',
    tier: 'P',
    fee: 100,
    dueDay: 2,
    status: 'available',
    clue: null,
  };
  const letters = [
    resume.letters[0],
    { ...rowan, id: '2CAR', visitor: 'CAR', status: 'accepted' },
    { ...rowan, id: '2CLK', visitor: 'CLK', status: 'crafted' },
    rowan,
  ];
  const day = { ...resume, summary: { ...resume.summary, day: 2 }, letters };
  save(day, 2);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Rowan/ }));
  expect(await screen.findByText('All three places are taken.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Decline' })).toBeTruthy();
  expect(screen.getByText('A familiar sea and a new island')).toBeTruthy();
  expect(screen.getByText('Sea')).toBeTruthy();
  await fireEvent.click(screen.getByText('Meet Rowan'));
  expect(screen.getByText(/Nostalgia and adventure/)).toBeTruthy();
  expect(screen.queryByText(/recognize the waves/)).toBeNull();
  save(
    {
      ...day,
      revision: 20,
      letters: [
        letters[0],
        {
          ...rowan,
          clue: "I want to recognize the waves, but just once I'd like to be surprised by the shore.",
        },
      ],
    },
    2,
  );
  changed();
  expect(await screen.findByText(/recognize the waves/)).toBeTruthy();
  expect(screen.queryByText('All three places are taken.')).toBeNull();
  expect(screen.getByText('2 of 3 places free')).toBeTruthy();
});

it('compares a crafted Commission at night and shows the earned reply only after dawn', async () => {
  const night = {
    ...resume,
    summary: { ...resume.summary, phase: 'night' },
    letters: [{ ...weave.letter, reply: 'Hidden until dawn' }],
  };
  const seedNight = (workshop: unknown) =>
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({ workshop, count: 1, dreams: [{ run: 2, ...weave.dream }] }),
    );
  seedNight(night);
  const before = await createApi(Trick({ id })).workshop();
  expect(before.letters[0].reply).toBeNull();
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  expect(await screen.findByText('92% match')).toBeTruthy();
  expect(screen.getByRole('table', { name: 'Target and woven traits' })).toBeTruthy();
  expect(screen.getByText(/Projected payout · 99 G/)).toBeTruthy();
  expect(screen.getByText(/Trust · 0 → 8 .\+8./)).toBeTruthy();
  expect(screen.getByText(/Forgotten Melody → Moonlight Fragment/)).toBeTruthy();
  expect(screen.getByText('Serenity').closest('tr')?.textContent).toMatch(/90.*99.*×2/);
  expect(screen.queryByText('Hidden until dawn')).toBeNull();
  expect(screen.queryByText('Meet Orion')).toBeNull();
  seedNight({
    ...night,
    revision: 20,
    summary: { ...resume.summary, day: 2 },
    letters: [
      {
        ...weave.letter,
        status: 'resolved',
        trust: 8,
        payout: 99,
        reply: '“I counted a new star.” Light the telescope.',
      },
    ],
  });
  changed();
  expect(await screen.findByText(/I counted a new star/)).toBeTruthy();
  expect(screen.queryByText(/Projected payout/)).toBeNull();
});

it('retries a failed Commission read and shows the accepted lesson’s next socket', async () => {
  save(resume, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  localStorage.setItem('mockMode', 'error');
  await fireEvent.click(screen.getByRole('button', { name: 'Open Orion’s seal' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Check your connection');
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' })),
  );
  localStorage.removeItem('mockMode');
  await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/Let the sky hold still/)).toBeTruthy();
  await waitFor(() => expect(document.activeElement?.id).toBe('recipient'));
  expect(screen.getByText('Next socket · Narrative')).toBeTruthy();
  expect(
    screen.getByText(/Forgotten Melody → Moonlight Fragment → Bottled Laughter → Ocean Whisper/),
  ).toBeTruthy();
});

it('leaves Correspondence behind when a replacement Workshop starts in chat', async () => {
  save(resume, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await screen.findByText('Serenity');
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'fresh', revision: resume.revision, replace: true });
  changed();
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('button', { name: 'Shuttle' })).toBeTruthy();
  expect(screen.queryByText('Serenity')).toBeNull();
});

it('returns to the letter list when a selected Commission closes elsewhere', async () => {
  save(resume, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await screen.findByText('Serenity');
  save({ ...resume, revision: 20, letters: [] }, 1);
  changed();
  await screen.findByText('No letters today');
  expect(history.state.order).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Correspondence' }));
});

it('highlights a free clue and priorities on the open letter, including after reload', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  async function read() {
    open();
    await fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Open Orion’s seal' }));
    await screen.findByText('Meet Orion');
  }
  await read();
  await fireEvent.click(screen.getByText('Meet Orion'));
  const ask = screen.getByRole('button', { name: /Ask for a clue/ });
  await fireEvent.click(ask);
  expect(ask.getAttribute('aria-disabled')).toBe('true');
  const clue = await screen.findByLabelText('Orion’s clue');
  expect(clue.closest('[role=status]')).toBeTruthy();
  expect(clue.textContent).toContain('Let the sky hold still.');
  expect(clue.textContent).toContain('Serenity and stability');
  expect(screen.getByText('3 of 3 places free')).toBeTruthy();
  expect(screen.getByText('available', { selector: 'h2 span' })).toBeTruthy();
  cleanup();
  await read();
  expect(screen.getByLabelText('Orion’s clue').textContent).toBe(clue.textContent);
  await fireEvent.click(screen.getByText('Meet Orion'));
  await fireEvent.click(screen.getByRole('button', { name: /Ask again/ }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /Ask again/ }).getAttribute('aria-disabled'),
    ).not.toBe('true'),
  );
  expect(screen.getByLabelText('Orion’s clue').textContent).toBe(clue.textContent);
  expect((await api.workshop()).revision).toBe(4);
});

it('keeps one place reserved and the same clue when asking before and after acceptance', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await fireEvent.click(await screen.findByText('Meet Orion'));
  const accept = screen.getByRole<HTMLButtonElement>('button', { name: 'Accept' });
  await fireEvent.click(screen.getByRole('button', { name: 'Ask for a clue' }));
  expect(accept.disabled).toBe(true);
  const clue = (await screen.findByLabelText('Orion’s clue')).textContent;
  await waitFor(() => expect(accept.disabled).toBe(false));
  await fireEvent.click(accept);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Preview at Loom' }).disabled).toBe(
    true,
  );
  await screen.findByText('2 of 3 places free');
  const again = screen.getByRole('button', { name: 'Ask again' });
  await waitFor(() => expect(again.getAttribute('aria-disabled')).toBe('false'));
  await fireEvent.click(again);
  await waitFor(() => expect(again.getAttribute('aria-disabled')).toBe('false'));
  expect(screen.getByLabelText('Orion’s clue').textContent).toBe(clue);
  expect(screen.getByText('2 of 3 places free')).toBeTruthy();
  expect(await api.workshop()).toMatchObject({
    revision: 5,
    letters: [{ status: 'accepted', clue: 'Let the sky hold still.' }],
  });
});

it('keeps the accepted letter open to review a stale Ask and read its clue at night', async () => {
  save(resume, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await fireEvent.click(await screen.findByText('Meet Orion'));
  save({ ...resume, revision: 20, summary: { ...resume.summary, phase: 'night' } }, 1);
  await fireEvent.click(screen.getByRole('button', { name: /Ask again/ }));
  expect((await screen.findByRole('alert')).textContent).toContain(
    'The Workshop changed. Review it and try again.',
  );
  await waitFor(() => expect(screen.queryByText('Meet Orion')).toBeNull());
  expect(screen.queryByRole('button', { name: /Ask/ })).toBeNull();
  expect(screen.getByLabelText('Orion’s clue').textContent).toContain('Let the sky hold still.');
});

it('requires another deliberate decision after chat changes the Workshop and closes only the declined letter', async () => {
  const offer = { ...mended.letter, id: '2ORI', dueDay: 2, trust: 15 };
  const day = { ...resume, summary: { ...resume.summary, day: 2 }, letters: [offer], draft: null };
  save(day, 1);
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  const decline = await screen.findByRole('button', { name: 'Decline' });
  expect(screen.getByText(/without losing trust/)).toBeTruthy();
  save({ ...day, revision: 20 }, 1);
  await fireEvent.click(decline);
  expect((await screen.findByRole('alert')).textContent).toContain(
    'The Workshop changed. Review it and try again.',
  );
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Decline' }).disabled).toBe(false),
  );
  await fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
  expect(await screen.findByText('No letters today')).toBeTruthy();
  expect(screen.getByText('3 of 3 places free')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('Orion’s letter declined');
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Correspondence' }));
});

it('keeps a night offer readable without decision controls', async () => {
  save(
    {
      ...resume,
      summary: { ...resume.summary, day: 2, phase: 'night' },
      letters: [{ ...mended.letter, id: '2ORI', dueDay: 2 }],
    },
    1,
  );
  open();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  expect(await screen.findByText('New Commissions wait until morning.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Accept|Decline/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Later' })).toBeTruthy();
});

it('never presents an old acceptance as the decision for a replacement Workshop', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'first', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
  await screen.findByText('Next socket · Foundation');
  await api.newGame({ request_id: 'second', revision: 3, replace: true });
  await api.repairLoom({ request_id: 'mend-again', revision: 4 });
  changed();
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  await screen.findByRole('button', { name: 'Accept' });
  expect(screen.queryByText(/Orion’s letter accepted/)).toBeNull();
  expect(screen.queryByText(/Let the sky hold still/)).toBeNull();
});

it('withdraws the old offer when the accepted terms fail to refresh', async () => {
  const api = createApi(Trick({ id }));
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  render(App, { api });
  await fireEvent.click(await screen.findByRole('button', { name: /Correspondence/ }));
  await fireEvent.click(screen.getByRole('button', { name: /Orion/ }));
  const accept = await screen.findByRole('button', { name: 'Accept' });
  vi.spyOn(api, 'commission').mockRejectedValueOnce(new Error('Connection lost'));
  await fireEvent.click(accept);
  await screen.findByRole('alert');
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  expect(screen.getByText('Orion’s letter accepted').closest('[role=status]')).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('Next socket · Foundation');
  expect(screen.getByText('2 of 3 places free')).toBeTruthy();
});

it('previews Orion, swaps sockets, undoes both edits and compares practice without saving', async () => {
  const before = JSON.stringify({
    workshop: resume,
    stock: { MOO: 2, MEL: 2, LAU: 2, OCE: 2, PEA: 2 },
  });
  localStorage.setItem('mock-' + id, before);
  open();
  await inspect(/^Loom/);
  expect(await screen.findByText('Fill all five sockets before weaving.')).toBeTruthy();
  await inspect('Restore suggestion');
  expect(await screen.findByText(/92% match.*99 G/)).toBeTruthy();
  await inspect(/Foundation.*Forgotten Melody/);
  await inspect('Swap with…');
  await inspect(/Landscape.*Moonlight Fragment/);
  expect(
    await screen.findByRole('button', { name: /Foundation.*Moonlight Fragment/ }),
  ).toBeTruthy();
  await inspect('Undo');
  expect(await screen.findByText(/92% match.*99 G/)).toBeTruthy();
  await fireEvent.click(screen.getByRole('radio', { name: 'Practice' }));
  expect(await screen.findByText('That Commission is unavailable.')).toBeTruthy();
  expect(screen.queryByText(/92% match/)).toBeNull();
  await inspect('Undo');
  expect(screen.getByRole('button', { name: /Narrative.*Empty/ })).toBeTruthy();
  expect(localStorage.getItem('mock-' + id)).toBe(before);
});

it('retries a failed preview, compares Pearl before placing it and keeps the draft on a source trip', async () => {
  const order = '2ROW';
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 2 },
    letters: [{ ...resume.letters[0], id: order, visitor: 'ROW', tier: 'P', fee: 100 }],
    draft: { ...resume.draft, order, slots: 'MOO,ORC,DUS,IDE,LAU' },
  };
  const db = { workshop, stock: { MOO: 1, ORC: 1, DUS: 1, LAU: 1, PEA: 1 } };
  localStorage.setItem('mock-' + id, JSON.stringify(db));
  const api = createApi(Trick({ id }));
  vi.spyOn(api, 'preview').mockRejectedValueOnce(new Error('offline'));
  render(App, { api });
  await inspect(/^Correspondence/);
  await inspect(/^Rowan/);
  await inspect('Preview at Loom');
  await inspect('Try again');
  expect((await screen.findByRole('alert')).textContent).toContain('Stability 19');
  await inspect(/^Landscape/);
  vi.mocked(api.preview).mockRejectedValueOnce(new Error('offline'));
  await inspect('Try Pearl');
  await inspect('Try again');
  const place = await screen.findByRole('button', { name: 'Place Silent Pearl' });
  expect(screen.getByRole('button', { name: /Landscape.*Midnight Orchid/ })).toBeTruthy();
  await fireEvent.click(place);
  expect(screen.getByRole('button', { name: /Landscape.*Silent Pearl/ })).toBeTruthy();
  await inspect(/^Find /);
  await inspect('Loom');
  expect(screen.getByRole('button', { name: /Landscape.*Silent Pearl/ })).toBeTruthy();
  await inspect('Undo');
  expect((await screen.findByRole('alert')).textContent).toContain('Stability 19');
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      ...db,
      workshop: { ...workshop, revision: 20 },
      stock: { ...db.stock, IDE: 1 },
    }),
  );
  changed();
  expect(await screen.findByText('This dream needs at least 20 stability.')).toBeTruthy();
  expect(screen.queryByText(/^Short 1/)).toBeNull();
});

it('keeps Pause and the practice draft on failure, then returns and resumes the saved Loom', async () => {
  save(resume, 1);
  const api = createApi(Trick({ id }));
  render(App, { api });
  await inspect(/^Loom/);
  await fireEvent.click(await screen.findByRole('radio', { name: 'Practice' }));
  await inspect('Pause');
  const send = api.saveDraft;
  vi.spyOn(api, 'saveDraft').mockImplementationOnce((fields) =>
    send({ ...fields, selection: 'invalid' }),
  );
  await inspect('Save & return to title');
  expect(await screen.findByText('Choose an available scene and selection.')).toBeTruthy();
  expect(screen.getByRole('dialog', { name: 'Pause' })).toBeTruthy();
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Save & return to title' }).disabled,
    ).toBe(false),
  );
  await inspect('Save & return to title');
  await screen.findByRole('button', { name: 'Continue' });
  expect((await api.workshop()).draft).toEqual({ ...resume.draft, order: null });
  cleanup();
  open();
  await inspect('Continue');
  await inspect('Resume Loom');
  expect(await screen.findByText(/Moonlight Fragment selected/)).toBeTruthy();
  expect(await screen.findByRole('radio', { name: 'Practice', checked: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Narrative.*Empty/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Awakening.*Empty/ })).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(true);
});

it('saves on station departure before the idle timer and offers both conflict choices', async () => {
  save(resume, 1);
  const api = createApi(Trick({ id }));
  render(App, { api });
  const sent = vi.spyOn(api, 'saveDraft');
  await inspect(/^Loom/);
  await inspect('Restore suggestion');
  await inspect('Vault');
  expect(sent).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ scene: '17', slots: 'MEL,MOO,LAU,OCE,PEA' }),
  );
  await screen.findByRole('heading', { name: 'Dream Vault' });
  await inspect('Loom');
  await inspect('Undo');
  save(
    {
      ...resume,
      revision: 21,
      summary: { ...resume.summary, gold: 102 },
      draft: { ...resume.draft, slots: 'PEA,-,-,-,-' },
    },
    1,
  );
  changed();
  await screen.findByRole('button', { name: 'Load saved' });
  expect(await screen.findByText(/102 G/)).toBeTruthy();
  await inspect('Review my draft');
  expect(screen.getByRole('button', { name: /Foundation.*Forgotten Melody/ })).toBeTruthy();
  await inspect('Load saved');
  expect(await screen.findByRole('button', { name: /Foundation.*Silent Pearl/ })).toBeTruthy();
});

it('keeps the visible history entry on Back when a checkpoint fails', async () => {
  save(resume, 1);
  const api = createApi(Trick({ id }));
  render(App, { api });
  await inspect(/^Loom/);
  const send = api.saveDraft;
  vi.spyOn(api, 'saveDraft').mockImplementationOnce((fields) => send({ ...fields, scene: '31' }));
  await inspect('Restore suggestion');
  history.replaceState({ selection: null, opened: 2 }, '');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await screen.findByRole('button', { name: 'Retry save' });
  await waitFor(() => expect(history.state.supplies?.scene).toBe('loom'));
  expect(screen.getByRole('heading', { name: 'Loom' })).toBeTruthy();
});

it('keeps the station menu transient and checkpoints both drafts when moving to the Tree', async () => {
  const tree = 'MOO,-,-,-,-,-,-,-,-,-,-';
  save({ ...resume, unlocks: ['rooted'], draft: { ...resume.draft, tree } }, 1);
  const api = createApi(Trick({ id }));
  render(App, { api });
  await inspect(/^Loom/);
  await inspect('Restore suggestion');
  await inspect('Stations');
  await inspect('Shared dream');
  await screen.findByRole('heading', { name: 'Shared dream' });
  expect((await api.workshop()).draft).toEqual({
    ...resume.draft,
    tree,
    slots: 'MEL,MOO,LAU,OCE,PEA',
  });
});

it('checkpoints the stable Loom on departure even before the first socket edit', async () => {
  save({ ...resume, draft: { ...resume.draft, scene: '04', selection: '' } }, 1);
  const api = createApi(Trick({ id }));
  render(App, { api });
  await inspect(/^Loom/);
  await inspect('Workshop');
  await screen.findByRole('button', { name: 'Resume Loom' });
  expect((await api.workshop()).draft).toEqual({ ...resume.draft, selection: '' });
});

it('reviews the saved five, adjusts for free and opens the crafted letter after a lost reply', async () => {
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      workshop: resume,
      count: 0,
      stock: { MEL: 2, MOO: 2, LAU: 2, OCE: 2, PEA: 2, BUD: 2 },
    }),
  );
  const api = createApi(Trick({ id }));
  const send = api.weave;
  const sent = vi.spyOn(api, 'weave').mockImplementationOnce(async (input) => {
    await send(input);
    throw new Error('Reply lost');
  });
  const receipt = vi.spyOn(api, 'receipt');
  render(App, { api });
  await inspect(/^Loom/);
  await inspect('Restore suggestion');
  await inspect('Weave for 1 AP');
  const review = await screen.findByRole<HTMLDialogElement>('alertdialog', { name: /Orion/ });
  expect(review.textContent).toMatch(
    /Forgotten Melody.*Moonlight Fragment.*Bottled Laughter.*Ocean Whisper.*Silent Pearl/,
  );
  expect(review.textContent).toMatch(/6 AP.*5 AP/);
  expect(review.querySelector('[autofocus]')?.textContent?.trim()).toBe('Adjust');
  review.returnValue = 'cancel';
  review.close();
  expect(sent).not.toHaveBeenCalled();
  expect((await api.workshop()).draft?.slots).toBe(weave.dream.slots);
  await inspect('Weave for 1 AP');
  const confirm = await screen.findByRole<HTMLDialogElement>('alertdialog');
  confirm.returnValue = 'confirm';
  confirm.close();
  await screen.findByRole('heading', { name: /A dream for Orion.*92%/ }, { timeout: 3000 });
  expect(sent).toHaveBeenCalledExactlyOnceWith({
    request_id: expect.any(String),
    revision: 20,
    order: '1ORI',
    slots: weave.dream.slots,
  });
  expect(receipt).toHaveBeenCalledWith({ request_id: sent.mock.calls[0][0].request_id });
  expect(screen.getByText(/Projected payout.*99 G/)).toBeTruthy();
  expect(screen.getByText(/Dream woven/)).toBeTruthy();
  expect(await api.overview()).toBe(1);
});

it('warns on experimental stability 19 and invalidates the review after a chat edit', async () => {
  const order = '3MER';
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 3 },
    letters: [{ ...resume.letters[0], id: order, visitor: 'MER', tier: 'X', fee: 100 }],
    draft: { ...resume.draft, order, slots: 'MOO,ORC,DUS,IDE,LAU' },
  };
  const db = { workshop, count: 1, stock: { MOO: 1, ORC: 1, DUS: 1, IDE: 1, LAU: 1 } };
  localStorage.setItem('mock-' + id, JSON.stringify(db));
  const api = createApi(Trick({ id }));
  const sent = vi.spyOn(api, 'weave');
  render(App, { api });
  await inspect(/^Loom/);
  await inspect('Weave for 1 AP');
  const review = await screen.findByRole<HTMLDialogElement>('alertdialog');
  expect(review.textContent).toMatch(/Stability 19.*experimental/);
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({ ...db, workshop: { ...workshop, revision: 20 } }),
  );
  changed();
  await screen.findByText('The Workshop changed. Review it and try again.');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Weave now' }).disabled).toBe(true);
  review.returnValue = 'confirm';
  review.close();
  expect(sent).not.toHaveBeenCalled();
});

it('guides the unfinished lesson instead of offering night too early', async () => {
  const draft = { ...resume.draft, scene: '02', selection: '' };
  save({ ...resume, draft }, 1);
  open();
  await inspect('Continue');
  await inspect('Begin afternoon');
  expect(await screen.findByRole('heading', { name: 'Day 1 · afternoon' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'First morning' })).toBeNull();
  expect((await createApi(Trick({ id })).workshop()).draft).toEqual(draft);
  expect(screen.getByText("Finish Orion's dream at the Loom.")).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Begin night' })).toBeNull();
  const shortcut = screen.getByRole('button', { name: 'Weave for Orion' });
  shortcut.focus();
  await fireEvent.click(shortcut);
  expect(await screen.findByRole('heading', { name: 'Loom' })).toBeTruthy();
  history.back();
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Weave for Orion' })),
  );
});

it('lists unfinished work and unused AP, allows return and remembers a delivery across reloads', async () => {
  const day = {
    ...resume,
    summary: { ...resume.summary, day: 3, phase: 'afternoon', ap: 2 },
    letters: [
      { ...weave.letter, id: '3ROW', visitor: 'ROW' },
      { ...resume.letters[0], id: '3ORI' },
    ],
    nextStep: 'Read your letters in Correspondence.',
  };
  save(day, 1);
  open();
  await inspect('Continue');
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Before night' })),
  );
  expect(screen.getByText('2 unused AP')).toBeTruthy();
  expect(screen.getByText('Rowan · Ready to deliver')).toBeTruthy();
  expect(screen.getByText('Orion · Needs weaving')).toBeTruthy();
  await inspect('Begin night');
  expect(await screen.findByRole('heading', { name: 'Night ledger' })).toBeTruthy();
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Return to afternoon' }).hasAttribute('disabled'),
    ).toBe(false),
  );
  await inspect('Return to afternoon');
  expect(await screen.findByRole('heading', { name: 'Day 3 · afternoon' })).toBeTruthy();
  cleanup();
  save(
    {
      ...day,
      summary: { ...day.summary, phase: 'night' },
      letters: [{ ...day.letters[0], status: 'delivered' }, day.letters[1]],
    },
    2,
  );
  open();
  await inspect('Continue');
  expect(screen.getByText(/Crafting reopens at dawn/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Return to afternoon' })).toBeNull();
});

it('distinguishes a recovered night receipt from a later return in chat', async () => {
  const api = createApi(Trick({ id }));
  save({ ...resume, summary: weave.summary, letters: [weave.letter] }, 1);
  const send = api.phase;
  vi.spyOn(api, 'phase').mockImplementationOnce(async (fields) => {
    const { revision } = await send(fields);
    await send({ request_id: 'chat', revision, to: 'afternoon' });
    throw new Error('Lost reply');
  });
  render(App, { api });
  await inspect('Continue');
  await inspect('Begin night');
  expect(await screen.findByText('Receipt · Day 1 · night')).toBeTruthy();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Begin night' }).hasAttribute('disabled')).toBe(
      false,
    ),
  );
  expect(screen.getByRole('heading', { name: 'Day 1 · afternoon' })).toBeTruthy();
});

it('holds a crafted dream for free or delivers it once after a lost reply', async () => {
  const api = createApi(Trick({ id }));
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      workshop: {
        ...resume,
        summary: { ...weave.summary, phase: 'night' },
        letters: [weave.letter],
      },
      count: 1,
      dreams: [{ ...weave.dream, run: 1 }],
    }),
  );
  const send = api.deliver;
  const paid = vi.spyOn(api, 'deliver').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost response');
  });
  render(App, { api });
  await inspect('Continue');
  await inspect('Review Orion’s dream');
  expect(await screen.findByText(/Projected payout · 99 G/)).toBeTruthy();
  expect(screen.getByText(/A brass compass/)).toBeTruthy();
  await inspect('Hold');
  expect(paid).not.toHaveBeenCalled();
  await inspect('Review Orion’s dream');
  await inspect('Deliver');
  const paidLetter = await screen.findByText(/Paid · 99 G · Trust 8/);
  await waitFor(() => expect(document.activeElement).toBe(paidLetter));
  expect(screen.getByText(/Reply due at dawn/)).toBeTruthy();
  expect(screen.getByText(/Harmony \+92/)).toBeTruthy();
  expect(paid).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Deliver' })).toBeNull();
  await inspect('Workshop');
  expect(await screen.findByText(/Crafting reopens at dawn/)).toBeTruthy();
  expect((await api.workshop()).summary?.gold).toBe(219);
  await fireEvent.click(await screen.findByText('Transfers · 1'));
  expect(screen.getByText('Delivery · Orion')).toBeTruthy();
  expect(screen.getByText(/Dream #7.*92 Harmony/)).toBeTruthy();
});

it('compares late fees, reads a closed day and returns to the selected letter without closing', async () => {
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 3, phase: 'night' },
    letters: [
      { ...weave.letter, id: '2ROW', visitor: 'ROW', fee: 100, dueDay: 3 },
      { ...resume.letters[0], id: '3ELA', visitor: 'ELA', fee: 100, dueDay: 3 },
    ],
    nextStep: "Review tonight's ledger.",
  };
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      count: 1,
      workshop,
      dreams: [{ ...weave.dream, run: 2, order: '2ROW', match: 88 }],
      closedDays: {
        2: {
          opening: 219,
          closing: 120,
          overhead: 0,
          waived: 5,
          revenue: 0,
          purchases: 99,
          lines: [
            {
              kind: 'Purchase',
              source: 'MOO',
              gold: -99,
              ap: 0,
              stock: [{ item: 'MOO', quantity: 11 }],
            },
          ],
        },
      },
    }),
  );
  open();
  await inspect('Continue');
  expect(await screen.findByText('Projected close · 115 G')).toBeTruthy();
  expect(screen.getByText(/Fee · 138 G on time · 124 G late/)).toBeTruthy();
  expect(screen.getByText(/Base fee · 100 G on time · 90 G late/)).toBeTruthy();
  expect(screen.getByText(/Newly late.*Rowan.*Elara/)).toBeTruthy();
  await inspect('Previous day');
  expect(await screen.findByText('Final close · 120 G')).toBeTruthy();
  expect(screen.queryByText(/Newly late/)).toBeNull();
  await fireEvent.click(screen.getByText('Transfers · 1'));
  expect(screen.getByText(/\+11 Moonlight Fragment/)).toBeTruthy();
  await inspect('Tonight');
  await inspect('Return to Rowan’s letter');
  expect(await screen.findByText('88% match')).toBeTruthy();
  expect(await createApi(Trick({ id })).workshop()).toEqual(workshop);
});

it('returns to the open ledger after the letter, restoring focus and the expanded transfers', async () => {
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 2, phase: 'night' },
    letters: [{ ...resume.letters[0], id: '2ELA', visitor: 'ELA', dueDay: 2 }],
    draft: null,
  };
  const lines = [{ kind: 'Dawn', source: 'end_day', gold: 0, ap: 6, stock: [] }];
  localStorage.setItem('mock-' + id, JSON.stringify({ workshop, count: 1, lines }));
  open();
  await inspect('Continue');
  await fireEvent.click(await screen.findByText('Transfers · 1'));
  const link = screen.getByRole('button', { name: 'Return to Elara’s letter' });
  link.focus();
  const entries = vi.spyOn(history, 'replaceState');
  await fireEvent.click(link);
  await screen.findByRole('heading', { name: /^Elara/ });
  const prior = entries.mock.calls[0][0];
  history.replaceState(prior, '');
  window.dispatchEvent(new PopStateEvent('popstate'));
  const transfers = await screen.findByText('Transfers · 1');
  await waitFor(() => expect(transfers.closest('details')?.open).toBe(true));
  expect(document.activeElement?.id).toBe('ledger-2ELA');
});

it('restores a historical ledger page and expanded transfers on Back from the Book', async () => {
  const workshop = {
    ...resume,
    summary: { ...resume.summary, day: 3, phase: 'night' },
    letters: [],
    draft: null,
  };
  const day = {
    opening: 219,
    closing: 219,
    overhead: 0,
    waived: 5,
    purchases: 0,
    revenue: 0,
    lines: [{ kind: 'Dawn', source: 'end_day', gold: 0, ap: 6, stock: [] }],
  };
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({ workshop, count: 1, closedDays: { 2: day } }),
  );
  open();
  await inspect('Continue');
  await inspect('Previous day');
  await fireEvent.click(await screen.findByText('Transfers · 1'));
  const entries = vi.spyOn(history, 'replaceState');
  await inspect('Book of Years');
  await screen.findByRole('heading', { name: 'Book of Years' });
  history.replaceState(entries.mock.calls[0][0], '');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await screen.findByText('Final close · 219 G');
  await waitFor(() =>
    expect(screen.getByText('Transfers · 1').closest('details')?.open).toBe(true),
  );
  expect(screen.queryByRole('button', { name: 'End day' })).toBeNull();
});

it('opens tonight’s ledger from Stations, retries a failed read and refreshes after a chat change', async () => {
  const night = { ...resume, summary: { ...resume.summary, day: 3, phase: 'night' }, letters: [] };
  save(night, 0);
  const api = createApi(Trick({ id }));
  vi.spyOn(api, 'ledger').mockRejectedValueOnce(new Error('offline'));
  render(App, { api });
  await inspect(/^Ledger/);
  expect(await screen.findByText('Ledger unavailable')).toBeTruthy();
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Night ledger' })),
  );
  await inspect('Retry ledger');
  expect(await screen.findByText('Projected close · 115 G')).toBeTruthy();
  save({ ...night, revision: 20, summary: { ...night.summary, gold: 2 } }, 0);
  changed();
  expect(await screen.findByText('Projected close · 0 G')).toBeTruthy();
  expect(screen.getByText('Overhead · 3 G waived')).toBeTruthy();
});

it('shows a ranked morning above all visitors and keeps the earlier reply readable', async () => {
  const highlighted = {
    ...resume.letters[0],
    id: '2ORI',
    dueDay: 2,
    status: 'available',
    highlighted: true,
  };
  save(
    {
      ...resume,
      summary: { ...resume.summary, day: 2 },
      letters: [
        highlighted,
        {
          ...resume.letters[0],
          status: 'resolved',
          reply: '“I counted a new star.” Light the telescope.',
        },
      ],
    },
    1,
  );
  open();
  await inspect(/^Correspondence/);
  expect(screen.getByRole('heading', { name: 'Highlighted letters' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'All visitors' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Earlier replies' })).toBeTruthy();
});

it('keeps the strongest visible change to Orion’s window after later replies', async () => {
  const fair = {
    ...resume.letters[0],
    status: 'resolved',
    reply: '“I slept through dawn.” Open the shutters.',
  };
  const strong = {
    ...fair,
    id: '2ORI',
    dueDay: 2,
    reply: '“I counted a new star.” Light the telescope.',
  };
  const morning = { ...resume, summary: { ...resume.summary, day: 2 }, draft: null };
  save({ ...morning, letters: [fair] }, 1);
  open();
  expect(await screen.findByRole('img', { name: /shutters/i })).toBeTruthy();
  save(
    {
      ...morning,
      summary: { ...morning.summary, day: 4 },
      revision: 21,
      letters: [{ ...fair, id: '3ORI', dueDay: 3 }, strong, fair],
    },
    3,
  );
  changed();
  expect(await screen.findByRole('img', { name: /telescope/i })).toBeTruthy();
  expect(screen.queryByRole('img', { name: /shutters/i })).toBeNull();
});

it('reopens only this dawn’s replies in delivery order, even for late letters', async () => {
  const earlier = { ...resume.letters[0], status: 'resolved', reply: 'Old news' };
  save(
    {
      ...resume,
      summary: { ...resume.summary, day: 5, phase: 'morning' },
      draft: null,
      letters: [
        { ...earlier, id: '4ORI', dueDay: 4, replyOrder: 2, reply: 'A new star' },
        {
          ...earlier,
          id: '2ROW',
          visitor: 'ROW',
          dueDay: 2,
          late: true,
          replyOrder: 1,
          reply: 'Land ahead',
        },
        earlier,
      ],
    },
    3,
  );
  open();
  await inspect('Continue');
  expect(document.body.textContent).toMatch(/Rowan.*Land ahead.*Orion.*A new star/);
  expect(screen.queryByText(/Old news/)).toBeNull();
});

it('waits for explicit confirmation of new late fees and returns to a letter without closing', async () => {
  const api = createApi(Trick({ id }));
  const room = new Workshop(api);
  save(
    {
      ...resume,
      summary: { ...resume.summary, day: 2, phase: 'night' },
      letters: [{ ...resume.letters[0], id: '2ELA', visitor: 'ELA', dueDay: 2 }],
    },
    1,
  );
  await room.refresh();
  const night = room.view!.workshop;
  const ledger = {
    revision: 19,
    warnings: ['2ELA'],
    outstanding: [{ ...night.letters[0], onTimeFee: 100, lateFee: 90 }],
  };
  const mail = vi.fn();
  render(EndDay, { save: night, summary: night.summary!, room, ledger, mail });
  await inspect('End day');
  const dialog = screen.getByRole<HTMLDialogElement>('alertdialog');
  expect(dialog.textContent).toMatch(/Elara.*100 G.*90 G/);
  dialog.returnValue = '2ELA';
  dialog.close();
  expect(mail).toHaveBeenCalledWith('2ELA');
  expect((await api.workshop()).revision).toBe(19);
  await inspect('End day');
  dialog.returnValue = 'confirm';
  dialog.close();
  await waitFor(() => expect(room.view?.workshop.summary?.day).toBe(3));
  expect(room.view!.workshop.letters.find((l) => l.id === '2ELA')?.late).toBe(true);
});

it.each(['a newer morning', 'another Workshop'])(
  'retires the last close after chat opens %s',
  async (change) => {
    const night = {
      ...resume,
      summary: { ...resume.summary, day: 2, phase: 'night' },
      draft: null,
      letters: [],
    };
    save(night, 1);
    open();
    await inspect('Continue');
    await inspect('End day');
    await screen.findByRole('heading', { name: 'Day 3 · morning' });
    expect(screen.getByText(/Day 3 begins/)).toBeTruthy();
    const replace = change === 'another Workshop';
    save(
      {
        ...night,
        revision: 21,
        summary: {
          ...resume.summary,
          day: replace ? 1 : 4,
          run: replace ? 3 : 2,
          phase: 'morning',
        },
        letters: replace
          ? resume.letters
          : [
              {
                ...resume.letters[0],
                id: '3ORI',
                dueDay: 3,
                status: 'resolved',
                reply: 'Fresh news',
                replyOrder: 1,
              },
            ],
      },
      2,
    );
    changed();
    await screen.findByRole('heading', { name: replace ? 'Day 1 · morning' : 'Day 4 · morning' });
    expect(screen.queryByText(/Day 3 begins/) === null).toBe(true);
    if (!replace) expect(screen.getByText(/Orion · Fresh news/)).toBeTruthy();
  },
);

it('focuses Check again when closing and the receipt both lose their replies', async () => {
  const api = createApi(Trick({ id }));
  save(
    {
      ...resume,
      summary: { ...resume.summary, day: 2, phase: 'night' },
      draft: null,
      letters: [],
    },
    1,
  );
  const send = api.endDay;
  const closed = vi.spyOn(api, 'endDay').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost reply');
  });
  vi.spyOn(api, 'receipt').mockRejectedValueOnce(new Error('Offline'));
  render(App, { api });
  await inspect('Continue');
  await inspect('End day');
  const retry = await screen.findByRole('button', { name: 'Check again' });
  expect(document.activeElement === retry).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'End day' }).disabled).toBe(true);
  await fireEvent.click(retry);
  expect(await screen.findByRole('heading', { name: 'Day 3 · morning' })).toBeTruthy();
  expect(closed).toHaveBeenCalledTimes(1);
});

it('finishes Orion’s lesson and reopens the independent morning through the Workshop', async () => {
  const api = createApi(Trick({ id }));
  render(App, { api });
  async function choose(name: string) {
    const button = await screen.findByRole<HTMLButtonElement>(
      'button',
      { name },
      { timeout: 3000 },
    );
    await waitFor(() => expect(button.matches(':disabled, [aria-disabled=true]')).toBe(false));
    await fireEvent.click(button);
  }
  await choose('New game');
  await choose('Shuttle');
  await choose('Ring');
  await choose('Open Orion’s seal');
  await choose('Accept');
  await screen.findByText('Next socket · Foundation');
  await choose('Preview at Loom');
  await choose('Restore suggestion');
  await choose('Weave for 1 AP');
  const review = await screen.findByRole<HTMLDialogElement>('alertdialog', { name: /Orion/ });
  review.returnValue = 'confirm';
  review.close();
  await screen.findByRole('heading', { name: /A dream for Orion.*92%/ }, { timeout: 3000 });
  await choose('Workshop');
  await choose('Begin night');
  await screen.findByRole('heading', { name: 'Night ledger' });
  await choose('Review Orion’s dream');
  await choose('Deliver');
  await waitFor(async () => expect((await api.workshop()).summary?.gold).toBe(219));
  await choose('Workshop');
  await choose('End day');
  await screen.findByRole('heading', { name: 'Day 2 · morning' }, { timeout: 3000 });
  expect(screen.getByText(/219 G · 6 of 6 AP/)).toBeTruthy();
  expect(screen.getByText(/The map and stall are open/)).toBeTruthy();
  cleanup();
  render(App, { api });
  await choose('Continue');
  expect(
    await screen.findByText('Orion · “I counted a new star.” Light the telescope.'),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Resume Loom' })).toBeNull();
  const replies = screen.getByRole('heading', { name: 'Morning replies' });
  await waitFor(() => expect(document.activeElement === replies).toBe(true));
  expect(screen.getByRole('img', { name: /telescope/i })).toBeTruthy();
  const morning = await api.workshop();
  expect(morning.letters.filter((l) => l.status === 'available')).toHaveLength(8);
  expect(morning.unlocks).toContain('map');
  expect(screen.getByRole('heading', { name: 'Highlighted letters' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /Open .*’s seal/ })).toHaveLength(4);
  await choose('All visitors');
  expect(await screen.findByRole('heading', { name: 'Earlier replies' })).toBeTruthy();
  expect(await api.overview()).toBe(1);
}, 15000);
