import { afterEach, expect, it, vi } from 'vitest';
import { call, createApi, type EventResult } from './api';
import { Trick } from '../dev/mock-sdk';
import { Workshop } from './workshop.svelte';
import resume from '../../../tests/resume.json';
import weave from '../../../tests/weave.json';

const fields = { request_id: 'Weave-7', revision: 19, order: '1ORI', slots: weave.dream.slots };
const result = { ...weave, revision: 20, summary: { ...weave.summary, run: 2 } };
const hit = { ok: true, revision: 21, found: true, event: 'weave', result };

afterEach(() => localStorage.clear());

async function session() {
  const id = 'com.juanelojga.dreamsmith';
  const sdk = Trick({ id });
  const update = (revision: number, gold: number) =>
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({
        count: 1,
        workshop: { ...resume, revision, summary: { ...resume.summary, gold } },
      }),
    );
  update(19, 120);
  const lookup = vi.fn().mockResolvedValue(hit);
  const sendEvent = vi.fn().mockRejectedValue(new Error('Lost reply'));
  const notify = vi.fn();
  const api = createApi({
    ...sdk,
    sendEvent,
    notify,
    query: (name, params) => (name === 'receipt' ? lookup(params) : sdk.query(name, params)),
  });
  const store = new Workshop(api);
  await store.refresh();
  const submit = (payload = fields) =>
    store.submit('weave', payload, (input) => call<EventResult>(sendEvent('weave', input)));
  return { store, submit, lookup, sendEvent, notify, update };
}

it('freezes other submissions, recovers the dream and refreshes the newer balance', async () => {
  const { store, submit, lookup, sendEvent, update } = await session();
  update(21, 102);
  const pending = submit();
  expect(store.spendingFrozen).toBe(true);
  await submit();
  await pending;
  expect(sendEvent).toHaveBeenCalledTimes(1);
  expect(lookup).toHaveBeenCalledWith({ request_id: 'Weave-7' });
  expect(store.recovery).toMatchObject({ phase: 'confirmed', recovered: true, result });
  expect(store.view?.workshop.summary?.gold).toBe(102);
  expect(store.spendingFrozen).toBe(false);
});

const miss = { ok: true, revision: 19, found: false, event: null, result: null };

it('retries once with the original fields, then Check again only reads the receipt', async () => {
  const { store, submit, lookup, sendEvent, update } = await session();
  lookup.mockResolvedValueOnce(miss);
  const edits = { ...fields };
  const pending = submit(edits);
  edits.slots = 'MEL,-,-,-,-';
  await pending;
  expect(sendEvent.mock.calls).toEqual([
    ['weave', fields],
    ['weave', fields],
  ]);
  expect(store.recovery).toMatchObject({ phase: 'uncertain', slots: fields.slots });
  expect(store.spendingFrozen).toBe(true);
  update(21, 92);
  await Promise.all([store.checkAgain(), store.checkAgain()]);
  expect(lookup).toHaveBeenCalledTimes(2);
  expect(sendEvent).toHaveBeenCalledTimes(2);
  expect(store.recovery).toMatchObject({ phase: 'confirmed', recovered: true, result });
  expect(store.view?.workshop.summary?.gold).toBe(92);
  expect(store.spendingFrozen).toBe(false);
});

it('keeps an uncertain draft after a failed read and ends a second miss without a third spend', async () => {
  const { store, submit, lookup, sendEvent } = await session();
  lookup.mockRejectedValueOnce(new Error('504')).mockResolvedValue(miss);
  await submit();
  expect(sendEvent).toHaveBeenCalledTimes(1);
  expect(store.spendingFrozen).toBe(true);
  await store.checkAgain();
  expect(store.recovery?.phase).toBe('uncertain');
  await store.checkAgain();
  expect(sendEvent).toHaveBeenCalledTimes(2);
  expect(store.recovery?.phase).toBe('failed');
  expect(store.spendingFrozen).toBe(false);
});

it.each([19, 20])(
  'does not retry a miss at revision %i after a newer save arrives',
  async (revision) => {
    const { store, submit, lookup, sendEvent, update } = await session();
    // This review was submitted before the next local edit.
    lookup.mockImplementationOnce(async () => {
      update(20, 80);
      if (revision === 19) await store.refresh();
      return { ...miss, revision };
    });
    const pending = submit();
    store.edits = { ...resume.draft, slots: fields.slots };
    await pending;
    expect(store.recovery).toMatchObject({
      phase: 'failed',
      message: 'The Workshop changed. Review it and try again.',
    });
    expect(store.edits?.slots).toBe(fields.slots);
    expect(store.view?.workshop.summary?.gold).toBe(80);
    expect(sendEvent).toHaveBeenCalledTimes(1);
  },
);

it('shows business errors without sending again and refreshes stale decisions', async () => {
  const { store, submit, lookup, sendEvent, update } = await session();
  update(20, 80);
  const error = 'The Workshop changed. Review it and try again.';
  sendEvent.mockResolvedValueOnce({ ok: false, error });
  await submit();
  expect(store.recovery).toMatchObject({ phase: 'failed', message: error });
  expect(lookup).not.toHaveBeenCalled();
  expect(store.view?.workshop.summary?.gold).toBe(80);
  expect(store.spendingFrozen).toBe(false);
});

it('never treats a different Event as confirmation', async () => {
  const { store, submit, lookup, sendEvent } = await session();
  lookup.mockResolvedValueOnce({ ...hit, event: 'buy' });
  await submit();
  expect(store.recovery).toMatchObject({
    phase: 'failed',
    message: 'This request was already used for a different action.',
  });
  expect(sendEvent).toHaveBeenCalledTimes(1);
});

it('shows the owner error without replaying an invitation', async () => {
  const { store, lookup, sendEvent, notify } = await session();
  const error = 'Only the Workshop owner can use this feature.';
  lookup.mockResolvedValueOnce({ ok: false, error });
  await store.submit('invite_story', fields, sendEvent);
  expect(store.recovery).toMatchObject({ phase: 'failed', message: error });
  expect(sendEvent).toHaveBeenCalledTimes(1);
  expect(notify).not.toHaveBeenCalled();
});

it.each([false, true])(
  'marks invitation recovery as ineligible for notification (retry %s)',
  async (retry) => {
    const { store, lookup, sendEvent, notify, update } = await session();
    const invitation = {
      ok: true,
      revision: 20,
      request_id: 'invite',
      reserved: true,
      order: '2ROW',
    };
    lookup.mockResolvedValueOnce(
      retry ? miss : { ...hit, event: 'invite_story', result: invitation },
    );
    sendEvent.mockRejectedValueOnce(new Error('504')).mockResolvedValueOnce(invitation);
    update(21, 120);
    await store.submit(
      'invite_story',
      { request_id: 'invite', revision: 19, order: '2ROW' },
      sendEvent,
    );
    expect(store.recovery).toMatchObject({
      phase: 'confirmed',
      recovered: true,
      result: invitation,
    });
    expect(notify).not.toHaveBeenCalled();
  },
);

it('treats unreadable replies as uncertain, never as permission to spend', async () => {
  const { store, submit, lookup, sendEvent, update } = await session();
  sendEvent.mockResolvedValueOnce({});
  lookup
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ ok: false, error: 'Something went wrong. Try again.' });
  await submit();
  expect(store.recovery?.phase).toBe('uncertain');
  await store.checkAgain();
  expect(store.recovery).toMatchObject({
    phase: 'uncertain',
    message: 'Something went wrong. Try again.',
  });
  expect(store.spendingFrozen).toBe(true);
  update(21, 102);
  await store.checkAgain();
  expect(store.recovery).toMatchObject({ phase: 'confirmed', result });
  expect(store.spendingFrozen).toBe(false);
  expect(sendEvent).toHaveBeenCalledTimes(1);
});

it('never retries an in-flight lookup after the Workshop closes', async () => {
  const { store, submit, lookup, sendEvent } = await session();
  const stop = store.watch();
  lookup.mockImplementationOnce(() => {
    stop();
    return miss;
  });
  await submit();
  expect(sendEvent).toHaveBeenCalledTimes(1);
});

it.each([
  { ...miss, ok: 'true' },
  { ...miss, event: 'weave', result },
  { ok: true, revision: 19, found: false },
])('requires a complete, unambiguous miss before retrying', async (reply) => {
  const { store, submit, lookup, sendEvent } = await session();
  lookup.mockResolvedValueOnce(reply);
  await submit();
  expect(sendEvent).toHaveBeenCalledTimes(1);
  expect(store.spendingFrozen).toBe(true);
  expect(store.recovery?.phase).toBe('uncertain');
});
