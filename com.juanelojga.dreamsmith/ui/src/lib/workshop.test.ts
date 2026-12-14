import { afterEach, expect, it, vi } from 'vitest';
import { createApi, type WorkshopReply } from './api';
import { Workshop } from './workshop.svelte';
import resume from '../../../tests/resume.json';

const saved = resume as WorkshopReply;
function session() {
  let reply = saved;
  const store = new Workshop(
    createApi({
      id: 'dreamsmith',
      notify: vi.fn(),
      sendEvent: vi.fn(),
      query: async <T>(name: string) => (name === 'overview' ? { ok: true, count: 1 } : reply) as T,
    }),
  );
  return {
    store,
    update: (value: Partial<WorkshopReply>) => {
      reply = { ...saved, ...value };
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('rejects stale saves and town news, preserving edits only in their own run', async () => {
  const { store, update } = session();
  await store.refresh();
  store.edits = { ...saved.draft!, slots: 'MEL,-,-,-,-' };
  update({ revision: 20, townSequence: 5 });
  await store.refresh();
  expect(store.edits?.slots).toBe('MEL,-,-,-,-');
  expect(store.view?.workshop.townSequence).toBe(5);
  for (const stale of [
    { revision: 19, townSequence: 6 },
    { revision: 20, townSequence: 4 },
    { revision: 21, summary: { ...saved.summary!, run: 1 } },
    { revision: 21, summary: null },
  ]) {
    update(stale);
    await store.refresh();
    expect(store.view?.workshop.revision).toBe(20);
    expect(store.view?.workshop.townSequence).toBe(5);
  }
  update({ revision: 21, summary: { ...saved.summary!, run: 3 } });
  await store.refresh();
  expect(store.view?.workshop.summary?.run).toBe(3);
  expect(store.edits).toBeNull();
});

it('refreshes after a successful Event and never applies an older revision', async () => {
  const { store, update } = session();
  await store.refresh();
  update({ revision: 20 });
  await store.afterEvent({ ok: true, revision: 20 });
  expect(store.view?.workshop.revision).toBe(20);
});

it('polls only while visible, refreshes on return and stops on teardown', async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const { store, update } = session();
  const stop = store.watch();
  await vi.advanceTimersByTimeAsync(0);
  expect(store.view?.workshop.revision).toBe(19);
  update({ revision: 20 });
  await vi.advanceTimersByTimeAsync(9999);
  expect(store.view?.workshop.revision).toBe(19);
  await vi.advanceTimersByTimeAsync(1);
  expect(store.view?.workshop.revision).toBe(20);
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  update({ revision: 21 });
  await vi.advanceTimersByTimeAsync(30000);
  expect(store.view?.workshop.revision).toBe(20);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(0);
  expect(store.view?.workshop.revision).toBe(21);
  stop();
  update({ revision: 22 });
  await vi.advanceTimersByTimeAsync(10000);
  expect(store.view?.workshop.revision).toBe(21);
});
