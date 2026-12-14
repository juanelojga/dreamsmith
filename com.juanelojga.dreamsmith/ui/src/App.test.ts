import book from '../../tests/book.json';
import weave from '../../tests/weave.json';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, expect, it, vi } from 'vitest';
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

it('announces opening, then names stations without offering unavailable actions', async () => {
  open();
  expect(screen.getByRole('status').textContent).toContain('Opening');
  expect(screen.getByLabelText('Loading the Workshop').getAttribute('aria-busy')).toBe('true');
  expect(await screen.findByRole('heading', { name: 'New game' })).toBeTruthy();
  expect(screen.getByText(/0 dreams woven/)).toBeTruthy();
  expect(screen.getByText('Loom')).toBeTruthy();
  expect(screen.getByText(/3 deliveries or 2/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'New game' })).toBeNull();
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
  expect(screen.getByText(/Forgotten Melody/)).toBeTruthy();
  localStorage.setItem('mockMode', 'error');
  changed();
  expect((await screen.findByRole('alert')).textContent).not.toContain('500');
  expect(screen.getByText(/Forgotten Melody/)).toBeTruthy();
  localStorage.removeItem('mockMode');
  save({ ...resume, revision: 21, summary: { ...resume.summary, run: 3 } }, 2);
  await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
  expect(screen.queryByText(/Forgotten Melody/)).toBeNull();
});

it('shows the saved Tree without enabling edits', async () => {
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
  expect(screen.getByRole('heading', { name: 'Workshop stations' })).toBeTruthy();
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
