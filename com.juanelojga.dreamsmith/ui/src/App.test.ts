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
  expect(screen.getByText('A peaceful voyage among stars')).toBeTruthy();
  expect(screen.getByText(/Forgotten Melody/)).toBeTruthy();
  localStorage.setItem('mockMode', 'error');
  changed();
  await screen.findByRole('alert');
  expect(screen.getByText(/Forgotten Melody/)).toBeTruthy();
  localStorage.removeItem('mockMode');
  save({ ...resume, revision: 21, summary: { ...resume.summary, run: 3 } }, 2);
  await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
  expect(screen.queryByText(/Forgotten Melody/)).toBeNull();
});
