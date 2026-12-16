import partialPreview from '../../../tests/preview.json';
import type { PreviewReply } from './api';
import { Trick } from '../dev/mock-sdk';
import pages from '../../../tests/book.json';
import type { BookPage, BookReply } from './api';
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
  localStorage.clear();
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

it('keeps edits after a chat change and saves once after review', async () => {
  localStorage.clear();
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const room = new Workshop(api);
  await room.refresh();
  room.beginSettings();
  room.settingsDraft!.music = 25;
  await api.preferences({ ...saved.settings, request_id: 'chat', revision: 0, effects: 17 });
  expect(await room.saveSettings()).toBe(false);
  expect(room.settingsError).toBe('The Workshop changed. Review it and try again.');
  expect(room.view?.workshop.settings.effects).toBe(17);
  expect(room.settingsDraft?.music).toBe(25);
  room.beginSettings();
  room.settingsDraft!.music = 25;
  const saving = room.saveSettings();
  expect(await room.saveSettings()).toBe(false);
  expect(await saving).toBe(true);
  expect(room.view?.workshop.revision).toBe(2);
  expect(room.view?.workshop.settings).toEqual({ ...saved.settings, music: 25, effects: 17 });
});

it('retains an unconfirmed intent and edited values during transport failure', async () => {
  const room = new Workshop(createApi(Trick({ id: 'com.juanelojga.dreamsmith' })));
  await room.refresh();
  room.beginSettings();
  room.settingsDraft!.labels = false;
  localStorage.setItem('mockMode', 'error');
  expect(await room.saveSettings()).toBe(false);
  localStorage.removeItem('mockMode');
  expect(room.settingsDraft?.labels).toBe(false);
  expect(room.settingsError).toMatch(/confirm/);
  expect(room.pendingPreferences).toMatchObject({ revision: 0, labels: false });
  await room.refresh();
  expect(room.view?.workshop.settings.labels).toBe(true);
  expect(await room.saveSettings()).toBe(true);
  expect(room.pendingPreferences).toBeNull();
  expect(room.view?.workshop.settings.labels).toBe(false);
});

it('applies confirmed settings when the follow-up Workshop read fails', async () => {
  const room = new Workshop(createApi(Trick({ id: 'com.juanelojga.dreamsmith' })));
  await room.refresh();
  room.beginSettings();
  room.settingsDraft!.keys = 'ZLGV';
  localStorage.setItem('mockMode', 'unreadable');
  expect(await room.saveSettings()).toBe(true);
  expect(room.view?.workshop.settings.keys).toBe('ZLGV');
  expect(room.view?.workshop.revision).toBe(1);
  expect(room.error).toBe('Something went wrong. Try again.');
});

it('confirms a lost Settings reply by receipt without submitting a second Event', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const save = api.preferences;
  const send = vi.spyOn(api, 'preferences').mockImplementationOnce(async (input) => {
    await save(input);
    throw new Error('Response lost after commit');
  });
  const lookup = vi.spyOn(api, 'receipt');
  const room = new Workshop(api);
  await room.refresh();
  room.beginSettings();
  room.settingsDraft!.effects = 9;
  expect(await room.saveSettings()).toBe(true);
  expect(send).toHaveBeenCalledTimes(1);
  expect(lookup).toHaveBeenCalledWith({ request_id: send.mock.calls[0][0].request_id });
  expect(room.view?.workshop.settings.effects).toBe(9);
  expect(room.view?.workshop.revision).toBe(1);
  expect(room.spendingFrozen).toBe(false);
});

it('keeps the selected page when an earlier Book request finishes late', async () => {
  let resolve!: (reply: BookReply) => void;
  const first = new Promise<BookReply>((done) => {
    resolve = done;
  });
  const store = new Workshop({
    ...createApi({ id: 'dreamsmith', notify: vi.fn(), sendEvent: vi.fn(), query: vi.fn() }),
    book: ({ entry }) =>
      entry === '1'
        ? first
        : Promise.resolve({ ok: true, revision: 19, entries: [], entry: pages[1] as BookPage }),
  });
  const pending = store.readBook(1);
  expect(store.bookLoading).toBe(true);
  await store.readBook(4);
  resolve({ ok: true, revision: 19, entries: [], entry: pages[0] as BookPage });
  await pending;
  expect(store.book?.entry?.closing).toBe(783);
  expect(store.bookLoading).toBe(false);
});

it('recovers a lost replacement reply once and drops edits from the old run', async () => {
  const id = 'com.juanelojga.dreamsmith';
  localStorage.setItem('mock-' + id, JSON.stringify({ count: 1, workshop: saved }));
  const api = createApi(Trick({ id }));
  const send = api.newGame;
  const submit = vi.spyOn(api, 'newGame').mockImplementationOnce(async (input) => {
    await send(input);
    throw new Error('Lost reply');
  });
  const room = new Workshop(api);
  await room.refresh();
  const reviewed = room.view!.workshop;
  room.edits = saved.draft;
  const pending = room.newGame(reviewed);
  await room.newGame(reviewed);
  await pending;
  expect(submit).toHaveBeenCalledExactlyOnceWith({
    request_id: expect.any(String),
    revision: 19,
    replace: true,
  });
  expect(room.recovery).toMatchObject({ phase: 'confirmed', recovered: true, result: { run: 3 } });
  expect(room.view?.workshop.summary?.run).toBe(3);
  expect(room.edits).toBeNull();
  expect(room.view?.workshop.draft?.order).toBeNull();
  await room.newGame(reviewed);
  expect(submit).toHaveBeenCalledTimes(1);
});

it('cannot reopen the retired draft if the first read after replacement fails', async () => {
  const id = 'com.juanelojga.dreamsmith';
  localStorage.setItem('mock-' + id, JSON.stringify({ count: 1, workshop: saved }));
  const room = new Workshop(createApi(Trick({ id })));
  await room.refresh();
  room.edits = saved.draft;
  localStorage.setItem('mockMode', 'unreadable');
  await room.newGame(room.view!.workshop);
  expect(room.error).toBe('Something went wrong. Try again.');
  expect(room.edits).toBeNull();
  expect(room.view?.workshop.draft?.order).toBeFalsy();
  expect(room.spendingFrozen).toBe(true);
  localStorage.removeItem('mockMode');
  await room.refresh();
  expect(room.view?.workshop.summary?.run).toBe(3);
  expect(room.spendingFrozen).toBe(false);
});

it('freezes repeat repairs and restores a lost confirmation from the original receipt', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  await api.newGame({ request_id: 'first', revision: 0, replace: false });
  const room = new Workshop(api);
  await room.refresh();
  const reviewed = room.view!.workshop;
  const send = api.repairLoom;
  const attempts = vi.spyOn(api, 'repairLoom').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost reply');
  });
  const pending = room.repairLoom(reviewed);
  expect(room.spendingFrozen).toBe(true);
  await room.repairLoom(reviewed);
  await pending;
  expect(room.recovery).toMatchObject({
    phase: 'confirmed',
    recovered: true,
    result: { letter: { id: '1ORI' } },
  });
  expect(room.view?.workshop.summary?.repaired).toBe(true);
  expect(room.spendingFrozen).toBe(false);
  await room.repairLoom(reviewed);
  expect(attempts).toHaveBeenCalledExactlyOnceWith({ request_id: expect.any(String), revision: 1 });
});

it('drops a pending Commission when another Workshop reuses the same seal', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const store = new Workshop(api);
  const key = 'mock-' + api.trickId;
  localStorage.setItem(key, JSON.stringify({ count: 1, workshop: saved }));
  await store.refresh();
  const read = store.inspect('1ORI');
  localStorage.setItem(
    key,
    JSON.stringify({
      count: 1,
      workshop: { ...saved, revision: 20, summary: { ...saved.summary, run: 3 } },
    }),
  );
  await read;
  expect(store.terms).toBeNull();
  await store.refresh();
  expect(store.order).toBeNull();
  expect(store.terms).toBeNull();
  expect(store.letterError).toBe('');
});

it('binds a decision to the reviewed letter and recovers a lost reply without repeating it', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await api.repairLoom({ request_id: 'mend', revision: 1 });
  const room = new Workshop(api);
  await room.refresh();
  await room.inspect('1ORI');
  const reviewed = room.terms!;
  const send = api.decide;
  const attempts = vi.spyOn(api, 'decide').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost reply');
  });
  const pending = room.decide(reviewed, 'accept');
  expect(room.spendingFrozen).toBe(true);
  await room.decide(reviewed, 'accept');
  await pending;
  expect(room.recovery).toMatchObject({
    phase: 'confirmed',
    recovered: true,
    result: { letter: { status: 'accepted' }, placesLeft: 2 },
  });
  await vi.waitFor(() => expect(room.terms?.letter.status).toBe('accepted'));
  await room.decide(reviewed, 'accept');
  expect(attempts).toHaveBeenCalledExactlyOnceWith({
    request_id: expect.any(String),
    revision: 2,
    order: '1ORI',
    choice: 'accept',
  });
});

it('recovers one Ask on the reviewed letter and blocks duplicates and night asks', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const room = new Workshop(api);
  const key = 'mock-' + api.trickId;
  localStorage.setItem(key, JSON.stringify({ count: 1, workshop: saved }));
  await room.refresh();
  await room.inspect('1ORI');
  const send = api.askClue;
  const asks = vi.spyOn(api, 'askClue').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost reply');
  });
  const pending = room.askClue();
  await room.askClue();
  await pending;
  expect(room.recovery).toMatchObject({
    phase: 'confirmed',
    recovered: true,
    result: { letter: saved.letters[0] },
  });
  expect(room.view?.workshop.revision).toBe(20);
  localStorage.setItem(
    key,
    JSON.stringify({
      count: 1,
      workshop: { ...saved, revision: 21, summary: { ...saved.summary, phase: 'night' } },
    }),
  );
  await room.refresh();
  await room.askClue();
  await room.inspect('1ORI');
  expect(room.terms?.canAsk).toBe(false);
  await room.askClue();
  expect(asks).toHaveBeenCalledExactlyOnceWith({
    request_id: expect.any(String),
    revision: 19,
    order: '1ORI',
  });
});

it('refreshes open supplies at the Workshop revision and forgets them on replacement', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const room = new Workshop(api);
  const load = (revision: number, run: number, PEA: number) =>
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({
        count: 1,
        stock: { PEA },
        workshop: {
          ...saved,
          revision,
          summary: { ...saved.summary, run },
        },
      }),
    );
  load(19, 2, 2);
  await room.refresh();
  await room.readSupplies(true);
  expect(room.supplies?.stock).toContainEqual({ item: 'PEA', quantity: 2 });
  load(20, 2, 0);
  await room.refresh();
  expect(room.supplies?.revision).toBe(20);
  expect(room.supplies?.stock).toContainEqual({ item: 'PEA', quantity: 0 });
  load(21, 2, 1);
  const pending = room.readSupplies(true);
  await room.readSupplies(false);
  await pending;
  expect(room.supplies).toBeNull();
  await room.refresh();
  await room.readSupplies(true);
  load(22, 3, 2);
  await room.refresh();
  expect(room.supplies).toBeNull();
});

it('ignores obsolete previews after edits, Undo, chat refresh and replacement', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const current = { ...saved, draft: null };
  const read = vi.spyOn(api, 'workshop').mockResolvedValue(current);
  const room = new Workshop(api);
  await room.refresh();
  let resolve!: (value: PreviewReply) => void;
  const first = new Promise<PreviewReply>((done) => (resolve = done));
  const preview = vi
    .spyOn(api, 'preview')
    .mockReturnValueOnce(first)
    .mockResolvedValue(partialPreview);
  const initial = room.openLoom('');
  await room.loom!.edit('MEL,MOO,LAU,-,-');
  resolve({ ...partialPreview, traits: [0, 0, 0, 0, 0, 0, 20] });
  await initial;
  expect(room.loom?.result?.traits).toEqual(partialPreview.traits);
  let reject!: (error: Error) => void;
  const late = new Promise<PreviewReply>((_, fail) => (reject = fail));
  preview.mockReturnValueOnce(late);
  const edit = room.loom!.edit('MEL,MOO,-,-,-');
  await room.loom!.undo();
  reject(new Error('lost'));
  await edit;
  expect(room.loom?.error).toBe('');
  expect(room.loom?.slots).toBe('MEL,MOO,LAU,-,-');
  read.mockResolvedValue({ ...current, revision: 20 });
  preview.mockResolvedValue({ ...partialPreview, revision: 20 });
  await room.refresh();
  expect(room.loom?.slots).toBe('MEL,MOO,LAU,-,-');
  expect(room.loom?.result?.revision).toBe(20);
  read.mockResolvedValue({ ...current, revision: 21, summary: { ...saved.summary!, run: 3 } });
  await room.refresh();
  expect(room.loom).toBeNull();
});

async function drafting() {
  const id = 'com.juanelojga.dreamsmith';
  const api = createApi(Trick({ id }));
  localStorage.setItem('mock-' + id, JSON.stringify({ workshop: resume, count: 1 }));
  const room = new Workshop(api);
  await room.refresh();
  await room.openLoom();
  return { api, room };
}

it('waits for 500 ms idle, serializes edits during a save and never saves on refresh', async () => {
  const { room, api } = await drafting();
  const saves = vi.spyOn(api, 'saveDraft');
  vi.useFakeTimers();
  void room.loom!.edit('MEL,-,-,-,-');
  expect(room.spendingFrozen).toBe(true);
  await vi.advanceTimersByTimeAsync(300);
  void room.loom!.edit('MEL,MOO,-,-,-');
  await vi.advanceTimersByTimeAsync(499);
  expect(saves).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(saves).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ revision: 19, slots: 'MEL,MOO,-,-,-' }),
  );
  void room.loom!.edit('MEL,MOO,LAU,-,-');
  await vi.advanceTimersByTimeAsync(1800);
  expect(saves).toHaveBeenLastCalledWith(
    expect.objectContaining({ revision: 20, slots: 'MEL,MOO,LAU,-,-' }),
  );
  expect(room.spendingFrozen).toBe(false);
  void room.refresh();
  await vi.advanceTimersByTimeAsync(1500);
  expect(saves).toHaveBeenCalledTimes(2);
  expect(room.view?.workshop.draft?.slots).toBe('MEL,MOO,LAU,-,-');
});

it('keeps local work for review after a chat edit, merges the other station and forgets a retired run', async () => {
  const { room, api } = await drafting();
  vi.useFakeTimers();
  const saves = vi.spyOn(api, 'saveDraft');
  const tree = 'MOO,-,-,-,-,-,-,-,-,-,-';
  const chat = {
    ...resume,
    revision: 20,
    unlocks: ['rooted'],
    draft: { ...resume.draft, tree, slots: 'PEA,-,-,-,-' },
  };
  const read = vi.spyOn(api, 'workshop').mockResolvedValue(chat as WorkshopReply);
  void room.loom!.edit('MEL,-,-,-,-');
  void room.refresh();
  await vi.advanceTimersByTimeAsync(1000);
  expect(room.draftConflict).toBe(true);
  expect(saves).not.toHaveBeenCalled();
  room.reviewDraft();
  expect(room.draft).toMatchObject({ tree, slots: 'MEL,-,-,-,-' });
  await vi.advanceTimersByTimeAsync(1000);
  expect(saves).not.toHaveBeenCalled();
  room.loadSaved();
  expect(room.loom?.slots).toBe('PEA,-,-,-,-');
  void room.loom!.edit('MEL,-,-,-,-');
  read.mockResolvedValue({ ...saved, revision: 21, summary: { ...saved.summary!, run: 3 } });
  void room.refresh();
  await vi.advanceTimersByTimeAsync(1000);
  expect(saves).not.toHaveBeenCalled();
  expect(room.loom).toBeNull();
  expect(room.edits).toBeNull();
});

it('recovers a lost checkpoint by receipt and blocks an older reviewed submission', async () => {
  const { room, api } = await drafting();
  const send = api.saveDraft;
  vi.spyOn(api, 'saveDraft').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost response');
  });
  const action = vi.fn();
  const fields = { revision: 19, request_id: 'review' };
  await room.loom!.edit('MEL,-,-,-,-');
  await room.submit('weave', fields, action);
  expect(action).not.toHaveBeenCalled();
  expect(await room.flushDraft()).toBe(true);
  expect(room.recovery).toMatchObject({ phase: 'confirmed', recovered: true });
  expect(room.view?.workshop.draft?.slots).toBe('MEL,-,-,-,-');
  await room.submit('weave', fields, action);
  expect(action).not.toHaveBeenCalled();
});

it('cannot lose a second Tree edit while refreshing the first receipt', async () => {
  const { room } = await drafting();
  const base = { ...resume, revision: 20, unlocks: ['rooted'] };
  localStorage.setItem(
    'mock-com.juanelojga.dreamsmith',
    JSON.stringify({ workshop: base, count: 1 }),
  );
  await room.refresh();
  room.closeLoom();
  const draft = {
    ...resume.draft,
    scene: '26',
    selection: 'Growth',
    tree: 'MOO,BUD,-,-,-,-,-,-,-,-,-',
  };
  room.editDraft(draft);
  vi.useFakeTimers();
  void room.flushDraft();
  await vi.advanceTimersByTimeAsync(180);
  expect(room.draft?.tree).toBe(draft.tree);
  room.editDraft({ ...draft, tree: 'MOO,BUD,IDE,Seed,-,-,-,-,-,-,Growth' });
  await vi.advanceTimersByTimeAsync(1400);
  expect(room.view?.workshop.draft?.tree).toBe('MOO,BUD,IDE,Seed,-,-,-,-,-,-,Growth');
});

it('offers a choice when chat changes the draft before an earlier receipt arrives', async () => {
  const { room, api } = await drafting();
  const send = api.saveDraft;
  vi.spyOn(api, 'saveDraft').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost response');
  });
  vi.spyOn(api, 'receipt').mockRejectedValueOnce(new Error('Offline'));
  await room.loom!.edit('MEL,-,-,-,-');
  expect(await room.flushDraft()).toBe(false);
  const chat = { ...resume.draft, slots: 'PEA,-,-,-,-' };
  await api.saveDraft({ ...chat, request_id: 'chat', revision: 20 });
  await room.refresh();
  await room.checkAgain();
  expect(room.draftConflict).toBe(true);
  expect(room.draft?.slots).toBe('MEL,-,-,-,-');
  room.loadSaved();
  expect(room.loom?.slots).toBe(chat.slots);
  expect(room.draftConflict).toBe(false);
});

it('finishes the checkpoint before review and uses one intent through a retry and a lost success', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const slots = 'MEL,MOO,LAU,OCE,PEA';
  localStorage.setItem(
    'mock-' + api.trickId,
    JSON.stringify({
      count: 0,
      workshop: resume,
      stock: { MEL: 2, MOO: 2, LAU: 2, OCE: 2, PEA: 2, BUD: 2 },
    }),
  );
  const room = new Workshop(api);
  await room.refresh();
  await Promise.all([room.openLoom(), room.readSupplies(true)]);
  await room.loom!.edit(slots);
  const checkpoint = room.flushDraft();
  const review = await room.reviewWeave();
  expect(await checkpoint).toBe(true);
  expect(review).toMatchObject({ order: '1ORI', slots, revision: 20 });
  const send = api.weave;
  const calls = vi
    .spyOn(api, 'weave')
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(async (fields) => {
      await send(fields);
      throw new Error('Lost reply');
    });
  await Promise.all([room.weave(review!), room.weave(review!)]);
  expect(calls).toHaveBeenCalledTimes(2);
  expect(calls.mock.calls[0]).toEqual(calls.mock.calls[1]);
  expect(room.recovery?.phase).toBe('uncertain');
  await room.checkAgain();
  expect(room.view).toMatchObject({
    count: 1,
    workshop: {
      revision: 21,
      summary: { ap: 5, gold: 120, phase: 'afternoon' },
      draft: { order: null, slots: '' },
    },
  });
  expect(room.recovery).toMatchObject({
    phase: 'confirmed',
    recovered: true,
    result: { dream: { match: 92 } },
  });
  expect(room.loom?.history).toEqual([]);
  expect(room.supplies?.stock.filter((row) => row.quantity)).toHaveLength(6);
  expect(calls).toHaveBeenCalledTimes(2);
});

it('recovers a lost phase change once without sending a stale return', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  localStorage.setItem('mock-' + api.trickId, JSON.stringify({ workshop: resume, count: 1 }));
  const room = new Workshop(api);
  await room.refresh();
  const send = api.phase;
  const attempts = vi.spyOn(api, 'phase').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost reply');
  });
  await Promise.all([room.changePhase(saved, 'afternoon'), room.changePhase(saved, 'afternoon')]);
  expect(room.recovery).toMatchObject({ phase: 'confirmed', event: 'phase', recovered: true });
  expect(room.view?.workshop).toEqual({
    ...saved,
    revision: 20,
    summary: { ...saved.summary, phase: 'afternoon' },
  });
  await room.changePhase(saved, 'afternoon');
  expect(room.recovery).toMatchObject({
    phase: 'failed',
    message: 'The Workshop changed. Review it and try again.',
  });
  expect(attempts).toHaveBeenCalledTimes(1);
});

it('requires the reviewed Commission before sending a delivery', async () => {
  const id = 'com.juanelojga.dreamsmith';
  const api = createApi(Trick({ id }));
  const room = new Workshop(api);
  const send = vi.spyOn(api, 'deliver');
  const woven = (await import('../../../tests/weave.json')).default;
  localStorage.setItem(
    'mock-' + id,
    JSON.stringify({
      workshop: {
        ...resume,
        summary: { ...woven.summary, phase: 'night' },
        letters: [woven.letter],
      },
      dreams: [{ run: 1, ...woven.dream }],
    }),
  );
  await room.refresh();
  await room.inspect('1ORI');
  const review = room.terms!;
  await room.inspect(null);
  await room.deliver(review);
  expect(send).not.toHaveBeenCalled();
});

it('rejects a ledger from another revision and refreshes the Workshop before retrying', async () => {
  const api = createApi(Trick({ id: 'dreamsmith' }));
  const store = new Workshop(api);
  await api.newGame({ request_id: 'start', revision: 0, replace: false });
  await store.refresh();
  await api.repairLoom({ request_id: 'repair', revision: 1 });
  await expect(store.readLedger(1, 1)).rejects.toThrow(
    'The Workshop changed. Review it and try again.',
  );
  expect(store.view?.workshop.revision).toBe(2);
  expect((await store.readLedger(1, 2)).closing).toBe(120);
});

it('recovers a single close and rejects an old deadline review', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const night = { ...saved, summary: { ...saved.summary!, phase: 'night' as const, day: 3 } };
  localStorage.setItem('mock-' + api.trickId, JSON.stringify({ workshop: night, count: 1 }));
  const room = new Workshop(api);
  await room.refresh();
  const send = api.endDay;
  const attempts = vi.spyOn(api, 'endDay').mockImplementationOnce(async (fields) => {
    await send(fields);
    throw new Error('Lost reply');
  });
  await Promise.all([room.endDay(night, true), room.endDay(night, true)]);
  expect(room.recovery).toMatchObject({ phase: 'confirmed', event: 'end_day', recovered: true });
  expect(room.view?.workshop.summary).toMatchObject({ day: 4, gold: 115, phase: 'morning' });
  await room.endDay(night, true);
  expect(room.recovery).toMatchObject({
    phase: 'failed',
    message: 'The Workshop changed. Review it and try again.',
  });
  expect(attempts).toHaveBeenCalledTimes(1);
});
