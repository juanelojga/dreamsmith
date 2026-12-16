import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, expect, it, vi } from 'vitest';
import resume from '../../tests/resume.json';
import Ledger from './Ledger.svelte';
import { Trick } from './dev/mock-sdk';
import { createApi, type WorkshopReply } from './lib/api';
import { Workshop } from './lib/workshop.svelte';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

it('keeps the balance, open transfers and fee review through a failed refresh, locking outdated actions', async () => {
  const id = 'com.juanelojga.dreamsmith';
  const api = createApi(Trick({ id }));
  const room = new Workshop(api);
  const mail = vi.fn();
  async function night(revision: number, gold: number) {
    const workshop = {
      ...resume,
      revision,
      summary: { ...resume.summary, day: 3, phase: 'night', gold },
      letters: [{ ...resume.letters[0], id: '3ELA', visitor: 'ELA', dueDay: 3, fee: 100 }],
    } as WorkshopReply;
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({
        workshop,
        count: 0,
        lines: [{ kind: 'Dawn', source: 'end_day', ap: 6, gold: 0, stock: [] }],
      }),
    );
    await room.refresh();
    return { room, mail, save: workshop, summary: workshop.summary! };
  }
  const { rerender } = render(Ledger, await night(19, 120));
  const balance = await screen.findByText('Projected close · 115 G');
  const transfers = screen.getByText('Transfers · 1').closest('details')!;
  await fireEvent.click(screen.getByText('Transfers · 1'));
  await fireEvent.click(screen.getByRole('button', { name: 'End day' }));
  const dialog = screen.getByRole<HTMLDialogElement>('alertdialog', { hidden: true });
  dialog.open = true;
  expect(dialog.textContent).toMatch(/Elara.*100 G.*90 G/);
  let fail!: () => void;
  vi.spyOn(api, 'ledger').mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        fail = () => reject(new Error('offline'));
      }),
  );
  await rerender(await night(20, 100));
  expect(balance.isConnected).toBe(true);
  expect(transfers.open).toBe(true);
  expect(dialog.isConnected).toBe(true);
  expect(dialog.textContent).toContain('The Workshop changed.');
  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
  expect(button('Accept fees and end day').disabled).toBe(true);
  fail();
  await screen.findByText('Retry ledger');
  expect(balance.isConnected).toBe(true);
  expect(button('Return to Elara’s letter').disabled).toBe(true);
  expect(button('End day').disabled).toBe(true);
  await fireEvent.click(button('Retry ledger'));
  await screen.findByText('Projected close · 95 G');
  expect(transfers.open).toBe(true);
  expect(button('Accept fees and end day').disabled).toBe(true);
  expect(button('End day').disabled).toBe(false);
  await fireEvent.click(button('Previous day'));
  expect(screen.queryByText('Projected close · 95 G')).toBeNull();
});
