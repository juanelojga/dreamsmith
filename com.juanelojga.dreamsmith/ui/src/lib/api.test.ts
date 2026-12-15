import partial from '../../../tests/preview.json';
import routes from '../../../tests/routes.json';
import accepted from '../../../tests/decide.json';
import orion from '../../../tests/commission.json';
import mended from '../../../tests/repair-loom.json';
import first from '../../../tests/new-game.json';
import quiet from '../../../tests/preferences.json';
import book from '../../../tests/book.json';
import weave from '../../../tests/weave.json';
import { Trick } from '../dev/mock-sdk';
import opening from '../../../tests/opening.json';
import resume from '../../../tests/resume.json';

import { afterEach, describe, expect, it, vi } from 'vitest';
import { call, createApi } from './api';
import type { TrickSdk } from './sdk';

const stub = (over: Partial<TrickSdk> = {}): TrickSdk => ({
  id: 'com.test',
  query: vi.fn(),
  sendEvent: vi.fn(),
  notify: vi.fn(),
  ...over,
});

describe('call', () => {
  it('returns ok results', async () => {
    await expect(call(Promise.resolve({ ok: true, n: 1 }))).resolves.toEqual({ ok: true, n: 1 });
  });
  it('turns { ok: false } into an error', async () => {
    await expect(call(Promise.resolve({ ok: false, error: 'nope' }))).rejects.toThrow('nope');
  });
  it('lets SDK errors through', async () => {
    await expect(call(Promise.reject(new Error('Request failed: 504')))).rejects.toThrow('504');
  });
});

describe('createApi', () => {
  it('reads the dream count from the overview query', async () => {
    const query = vi.fn().mockResolvedValue({ ok: true, count: 2 });
    await expect(createApi(stub({ query })).overview()).resolves.toBe(2);
    expect(query).toHaveBeenCalledWith('overview');
  });
});

describe('Workshop queries through the Mock SDK', () => {
  afterEach(() => localStorage.clear());

  it('checkpoints practice and a rooted Tree with the same validation and replay as the host', async () => {
    const id = 'com.juanelojga.dreamsmith';
    const api = createApi(Trick({ id }));
    const input = { ...resume.draft, order: '', request_id: 'midway', revision: 19 };
    localStorage.setItem('mock-' + id, JSON.stringify({ workshop: resume }));
    const tree = 'MOO,PEA,PEA,Sea,-,-,-,-,-,-,Growth';
    for (const [fields, message] of [
      [{ tree, order: 'bad' }, 'That part of the Workshop is still locked.'],
      [{ order: 'bad', slots: '?' }, 'That Commission is unavailable.'],
      [{ slots: '?' }, 'Choose five valid slots, using a blank for an empty one.'],
      [{ scene: '31' }, 'Choose an available scene and selection.'],
    ] as const)
      await expect(api.saveDraft({ ...input, ...fields })).rejects.toThrow(message);
    const result = await api.saveDraft(input);
    expect(result).toEqual({
      ok: true,
      revision: 20,
      request_id: 'midway',
      summary: resume.summary,
      changes: accepted.changes,
      draft: { ...resume.draft, order: null },
    });
    expect((await api.workshop()).draft).toEqual(result.draft);
    expect(await api.saveDraft(input)).toEqual(result);
    await expect(api.saveDraft({ ...input, slots: '' })).rejects.toThrow(
      'This request was already used for a different action.',
    );
    await expect(api.saveDraft({ ...input, request_id: 'late' })).rejects.toThrow(
      'The Workshop changed. Review it and try again.',
    );
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({ workshop: { ...resume, unlocks: ['rooted'] } }),
    );
    await expect(api.saveDraft({ ...input, tree: '?' })).rejects.toThrow(
      'Check the root, branches, motifs and emphasis.',
    );
    expect(
      (await api.saveDraft({ ...input, scene: '26', selection: 'Growth', tree })).draft.tree,
    ).toBe(tree);
  });

  it('previews the same saved draft and ordered reactions as the host', async () => {
    const id = 'com.juanelojga.dreamsmith';
    const api = createApi(Trick({ id }));
    const params = { order: '1ORI', slots: resume.draft.slots };
    await expect(api.preview(params)).rejects.toThrow('Start or continue a world first.');
    localStorage.setItem('mock-' + id, JSON.stringify({ workshop: resume }));
    expect(await api.preview(params)).toEqual(partial);
    await expect(api.preview({ order: 'x', slots: '' })).rejects.toThrow(
      'That Commission is unavailable.',
    );
    await expect(api.preview({ order: '', slots: 'MOO, ,-,MOO,-' })).rejects.toThrow(
      'Choose five valid slots, using a blank for an empty one.',
    );
    const stock = { MOO: 1, OCE: 1, MEL: 1, STA: 1, ORC: 1, PEA: 1 };
    const order = '2ROW';
    const workshop = {
      ...resume,
      summary: { ...resume.summary, day: 2 },
      letters: [{ ...resume.letters[0], id: order, visitor: 'ROW', tier: 'P', fee: 100 }],
    };
    localStorage.setItem('mock-' + id, JSON.stringify({ workshop, stock, discoveries: ['R01'] }));
    const forward = await api.preview({ order, slots: 'MOO,OCE,ORC,MEL,STA' });
    expect(forward).toMatchObject({
      traits: [55, 100, 40, 67, 79, 40, 38],
      match: 88,
      payout: 138,
      reactions: [
        { left: 1, id: 'R01', name: 'Moonlit voyage', delta: { S: 10, T: 10 } },
        { left: 4 },
      ],
    });
    expect(forward.alternatives.map((a) => a.item)).toEqual(['PEA', 'PEA', 'PEA', 'PEA', 'PEA']);
    expect(await api.preview({ order, slots: 'OCE,MOO,ORC,MEL,STA' })).toMatchObject({
      match: 84,
      payout: 134,
    });
    const practice = await api.preview({ order: '', slots: 'OCE,MOO,OCE,MOO,MOO' });
    expect(practice.reactions[0]).toEqual({ left: 1 });
    expect(practice.missing).toContainEqual({ item: 'MOO', deficit: 2 });
    expect(practice.match).toBeNull();
    expect(await api.workshop()).toEqual(workshop);
  });
  it('reads supplies without charging, reserving or carrying allowances into a new Workshop', async () => {
    const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
    await expect(api.supplies()).rejects.toThrow('Start or continue a world first.');
    const workshop = {
      ...resume,
      summary: { ...resume.summary, day: 3, ap: 1, gold: 0 },
      unlocks: ['map', 'stall', 'market', 'blooming'],
    };
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({ workshop, count: 1, stock: { PEA: 2 } }),
    );
    const result = await api.supplies();
    expect(result).toMatchObject({
      ok: true,
      revision: 19,
      routes,
      bundleAvailable: true,
      barterAvailable: true,
    });
    expect(result.items).toHaveLength(25);
    expect(result.stock.filter((j) => j.quantity)).toEqual([{ item: 'PEA', quantity: 2 }]);
    expect(result.reserve.map((j) => j.item)).toEqual([
      'MOO',
      'BUD',
      'IDE',
      'OCE',
      'KTE',
      'PEA',
      'LAU',
    ]);
    expect(result.items.find((i) => i.id === 'STA')).toMatchObject({
      available: false,
      price: 18,
      sources: [
        { id: 'stall', status: 'open' },
        { id: 'library', status: 'lowAP' },
      ],
    });
    expect(await api.supplies()).toEqual(result);
    await api.newGame({ request_id: 'reset', revision: 19, replace: true });
    const fresh = await api.supplies();
    expect(fresh.stock.filter((j) => j.quantity)).toEqual(first.changes.stock);
    expect(fresh).toMatchObject({
      revision: 20,
      routes: [],
      bundleAvailable: false,
      barterAvailable: false,
      reserve: [],
    });
    expect(fresh.items.find((i) => i.id === 'PEA')?.sources).toEqual([
      { id: 'stall', status: 'locked' },
      { id: 'sea', status: 'locked' },
      { id: 'bundle', status: 'locked' },
    ]);
  });
  it('also opens old count-only installations without creating a Workshop', async () => {
    const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
    localStorage.setItem('mock-com.juanelojga.dreamsmith', JSON.stringify({ count: 2 }));
    expect(await api.workshop()).toEqual(opening);
    expect(await api.overview()).toBe(2);
  });
  it('reads a saved checkpoint and reports an unreadable save', async () => {
    const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
    localStorage.setItem(
      'mock-com.juanelojga.dreamsmith',
      JSON.stringify({ count: 1, workshop: resume }),
    );
    expect(await api.workshop()).toEqual(resume);
    localStorage.setItem('mockMode', 'unreadable');
    await expect(api.workshop()).rejects.toThrow('Something went wrong. Try again.');
  });
});

describe('Preferences through the Mock SDK', () => {
  afterEach(() => localStorage.clear());
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const input = { request_id: 'quiet', revision: 0, ...quiet.settings };
  it('remembers a complete snapshot and replays the original after later changes', async () => {
    expect(await api.preferences(input)).toEqual(quiet);
    const next = { ...opening.settings, request_id: 'reset', revision: 1 };
    expect((await api.preferences(next)).revision).toBe(2);
    expect(await api.preferences(input)).toEqual(quiet);
    await expect(api.preferences({ ...input, revision: 2 })).rejects.toThrow(
      'This request was already used for a different action.',
    );
    await expect(api.preferences({ ...input, request_id: 'old' })).rejects.toThrow(
      'The Workshop changed. Review it and try again.',
    );
    expect(await api.workshop()).toEqual({ ...opening, revision: 2 });
  });
  it('rejects malformed settings before conflicts without changing the Workshop', async () => {
    const sdk = Trick({ id: api.trickId });
    for (const [fields, error] of [
      [{ request_id: ' ' }, 'A request ID is required.'],
      [{ keys: undefined }, 'Missing keys.'],
      [{ labels: 1 }, 'labels must be true or false.'],
      [{ music: false }, 'music must be a whole number.'],
      [{ keys: 'ASDa' }, 'Check the volume, text size and shortcut keys.'],
      [{ keys: 'AAAA', scale: 110 }, 'Check the volume, text size and shortcut keys.'],
      [{ keys: 'ASDA' }, 'Two actions cannot use the same key.'],
    ] as const) {
      expect(await sdk.sendEvent('preferences', { ...input, ...fields })).toEqual({
        ok: false,
        error,
      });
    }
    expect(await api.workshop()).toEqual(opening);
  });
});

describe('Book of Years', () => {
  afterEach(() => localStorage.clear());
  it('lists pages newest first and opens the archived copy through the Mock SDK', async () => {
    const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
    expect(await api.book({ entry: '0' })).toEqual({
      ok: true,
      revision: 0,
      entries: [],
      entry: null,
    });
    localStorage.setItem(
      'mock-com.juanelojga.dreamsmith',
      JSON.stringify({ count: 1, workshop: resume, book }),
    );
    expect(await api.book({ entry: '0' })).toEqual({
      ok: true,
      revision: 19,
      entry: null,
      entries: [
        { id: 4, run: 1, cycle: 2, destiny: 'Discovery', emphasis: 'Discovery' },
        { id: 1, run: 1, cycle: 1, destiny: 'Harmony', emphasis: 'Discovery' },
      ],
    });
    for (const page of book) {
      expect(await api.book({ entry: String(page.id) })).toEqual({
        ok: true,
        revision: 19,
        entries: [],
        entry: page,
      });
    }
  });

  it('matches host field errors and missing pages before play', async () => {
    const sdk = Trick({ id: 'com.juanelojga.dreamsmith' });
    expect(await sdk.query('book')).toEqual({ ok: false, error: 'Missing entry.' });
    const api = createApi(sdk);
    for (const entry of ['', '1.5', '0xff', '1e2'])
      await expect(api.book({ entry })).rejects.toThrow('entry must be a whole number.');
    for (const entry of ['-1', '123', '9223372036854775808'])
      await expect(api.book({ entry })).rejects.toThrow(
        'That celebration is not in the Book of Years.',
      );
  });
});

it('keeps private fields out of the mock Book and rejects non-authored replies', async () => {
  const key = 'mock-com.juanelojga.dreamsmith';
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const page = {
    ...book[0],
    privateContext: 'private',
    ledger: book[0].ledger.map((day) => ({ ...day, generated: 'private' })),
  };
  try {
    localStorage.setItem(key, JSON.stringify({ count: 1, book: [page] }));
    expect((await api.book({ entry: '1' })).entry).toEqual(book[0]);
    localStorage.setItem(
      key,
      JSON.stringify({
        count: 1,
        book: [{ ...page, replies: [{ visitor: 'ORI', text: 'private' }] }],
      }),
    );
    await expect(api.book({ entry: '1' })).rejects.toThrow('Something went wrong. Try again.');
  } finally {
    localStorage.clear();
  }
});

it('rejects malformed frozen records like the host', async () => {
  const key = 'mock-com.juanelojga.dreamsmith';
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const page = book[1];
  try {
    for (const patch of [
      { destiny: 'Lost' },
      { forecast: { ...page.forecast, leader: 'Harmony' } },
      { routes: ['sea'] },
    ]) {
      localStorage.setItem(key, JSON.stringify({ count: 1, book: [{ ...page, ...patch }] }));
      await expect(api.book({ entry: '4' })).rejects.toThrow('Something went wrong. Try again.');
    }
  } finally {
    localStorage.clear();
  }
});

describe('Receipt lookup through the Mock SDK', () => {
  const id = 'com.juanelojga.dreamsmith';
  afterEach(() => localStorage.clear());

  it('checks raw IDs before play and returns the original weave at the current revision', async () => {
    const sdk = Trick({ id });
    const api = createApi(sdk);
    expect(await sdk.query('receipt')).toEqual({ ok: false, error: 'Missing request_id.' });
    for (const request_id of ['  ', '\u0085', '\u001c']) {
      await expect(api.receipt({ request_id })).rejects.toThrow('A request ID is required.');
    }
    expect((await api.receipt({ request_id: '\ufeff' })).found).toBe(false);
    await expect(api.receipt({ request_id: 'toString' })).resolves.toEqual({
      ok: true,
      revision: 0,
      found: false,
      event: null,
      result: null,
    });
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({
        count: 1,
        workshop: resume,
        receipts: { 'Weave-7': { event: 'weave', result: weave } },
      }),
    );
    await expect(api.receipt({ request_id: 'Weave-7' })).resolves.toEqual({
      ok: true,
      revision: 19,
      found: true,
      event: 'weave',
      result: weave,
    });
    expect(await api.workshop()).toEqual(resume);
  });

  it('restricts owner receipts and strips private input from acknowledgements', async () => {
    const guest = createApi(Trick({ id, role: 'guest' }));
    const owner = createApi(Trick({ id }));
    const ack = { ok: true, request_id: 'taste', revision: 14, applied: true };
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({
        count: 1,
        workshop: resume,
        receipts: {
          taste: { event: 'story_choice', result: { ...ack, value: 'private' } },
          pause: { event: 'pause_town', result: { paused: true } },
          invite: { event: 'invite_story', result: { reserved: true } },
        },
      }),
    );
    for (const request_id of ['taste', 'pause', 'invite'])
      await expect(guest.receipt({ request_id })).rejects.toThrow(
        'Only the Workshop owner can use this feature.',
      );
    expect((await owner.receipt({ request_id: 'taste' })).result).toEqual(ack);
  });
});

describe('New game through the Mock SDK', () => {
  afterEach(() => localStorage.clear());
  const sdk = Trick({ id: 'com.juanelojga.dreamsmith' });
  const api = createApi(sdk);
  const start = { request_id: 'first', revision: 0, replace: false };

  it('starts once and checks identity, revision and confirmation in order', async () => {
    expect(await api.newGame(start)).toEqual(first);
    expect(await api.workshop()).toEqual({
      ...opening,
      revision: 1,
      summary: first.summary,
      draft: first.draft,
      influence: [0, 0, 0, 0, 0, 0],
      nextStep: 'Mend the Loom.',
    });
    for (const [fields, error] of [
      [{ replace: undefined }, 'Missing replace.'],
      [{ replace: 1 }, 'replace must be true or false.'],
      [{ request_id: ' ' }, 'A request ID is required.'],
      [{ replace: true }, 'This request was already used for a different action.'],
      [{ request_id: 'other' }, 'The Workshop changed. Review it and try again.'],
      [{ request_id: 'unsafe', revision: 1 }, 'Confirm before replacing your current world.'],
    ] as const) {
      expect(await sdk.sendEvent('new_game', { ...start, ...fields })).toEqual({
        ok: false,
        error,
      });
    }
    await expect(
      api.preferences({ ...quiet.settings, request_id: 'first', revision: 0 }),
    ).rejects.toThrow('This request was already used for a different action.');
    await api.preferences({ ...quiet.settings, request_id: 'quiet', revision: 1 });
    expect(await api.newGame(start)).toEqual(first);
    expect(await api.receipt({ request_id: 'first' })).toEqual({
      ok: true,
      revision: 2,
      found: true,
      event: 'new_game',
      result: first,
    });
  });

  it('replaces only the active Workshop, preserving settings, dreams and pages', async () => {
    localStorage.setItem(
      'mock-' + sdk.id,
      JSON.stringify({ count: 1, workshop: { ...resume, bookCount: 2 }, book }),
    );
    const request = { request_id: 'restart', revision: 19, replace: true };
    const summary = { ...first.summary, run: 3 };
    expect(await api.newGame(request)).toEqual({
      ...first,
      request_id: 'restart',
      revision: 20,
      run: 3,
      summary,
    });
    expect(await api.workshop()).toEqual({
      ...opening,
      revision: 20,
      summary,
      draft: first.draft,
      influence: [0, 0, 0, 0, 0, 0],
      nextStep: 'Mend the Loom.',
      settings: resume.settings,
      bookCount: 2,
    });
    expect(await api.overview()).toBe(1);
    expect((await api.book({ entry: '1' })).entry).toEqual(book[0]);
  });
});

describe('Loom repair through the Mock SDK', () => {
  afterEach(() => localStorage.clear());
  const sdk = Trick({ id: 'com.juanelojga.dreamsmith' });
  const api = createApi(sdk);
  const mend = { request_id: 'mend', revision: 1 };

  it('reveals the same free Commission and replays only the original repair', async () => {
    await api.newGame({ request_id: 'first', revision: 0, replace: false });
    const before = await api.workshop();
    expect(await api.repairLoom(mend)).toEqual(mended);
    expect(await api.workshop()).toEqual({
      ...before,
      revision: 2,
      summary: mended.summary,
      letters: [mended.letter],
      nextStep: "Read Orion's letter.",
      unlocks: ['loom', 'correspondence'],
    });
    await api.newGame({ request_id: 'restart', revision: 2, replace: true });
    expect(await api.repairLoom(mend)).toEqual(mended);
    expect(await api.receipt({ request_id: 'mend' })).toEqual({
      ok: true,
      revision: 3,
      found: true,
      event: 'repair_loom',
      result: mended,
    });
    expect((await api.workshop()).letters).toEqual([]);
  });

  it('rejects malformed, stale and repeated repairs without changing the Workshop', async () => {
    await expect(api.repairLoom({ ...mend, revision: 0 })).rejects.toThrow(
      'Start or continue a world first.',
    );
    await api.newGame({ request_id: 'first', revision: 0, replace: false });
    await api.repairLoom(mend);
    const after = await api.workshop();
    for (const [fields, error] of [
      [{ request_id: undefined }, 'Missing request_id.'],
      [{ revision: true }, 'revision must be a whole number.'],
      [{ request_id: ' ' }, 'A request ID is required.'],
      [{ revision: 0 }, 'This request was already used for a different action.'],
      [{ request_id: 'second' }, 'The Workshop changed. Review it and try again.'],
      [{ request_id: 'second', revision: 2 }, 'That step is already complete or unavailable.'],
    ] as const) {
      expect(await sdk.sendEvent('repair_loom', { ...mend, ...fields })).toEqual({
        ok: false,
        error,
      });
    }
    expect(await api.workshop()).toEqual(after);
    expect((await api.receipt({ request_id: 'second' })).found).toBe(false);
  });

  it('rejects an inconsistent extra letter without overwriting the Workshop', async () => {
    const broken = { ...resume, summary: { ...resume.summary, repaired: false } };
    localStorage.setItem('mock-' + sdk.id, JSON.stringify({ count: 0, workshop: broken }));
    await expect(api.repairLoom({ request_id: 'other', revision: 19 })).rejects.toThrow(
      'Something went wrong. Try again.',
    );
    expect(await api.workshop()).toEqual(broken);
  });

  it('checks the phase before a repeated repair in the Mock SDK', async () => {
    localStorage.setItem(
      'mock-' + sdk.id,
      JSON.stringify({
        count: 0,
        workshop: {
          ...resume,
          summary: { ...resume.summary, phase: 'afternoon' },
        },
      }),
    );

    await expect(api.repairLoom({ request_id: 'other', revision: 19 })).rejects.toThrow(
      'You cannot do that in this part of the day.',
    );
  });
});

describe('Commission through the Mock SDK', () => {
  afterEach(() => localStorage.clear());
  it('reads only current terms and checks fields before the world and letter', async () => {
    const sdk = Trick({ id: 'com.juanelojga.dreamsmith' });
    const api = createApi(sdk);
    const query = () => api.commission({ order: '1ORI' });
    expect(await sdk.query('commission')).toEqual({ ok: false, error: 'Missing order.' });
    await expect(query()).rejects.toThrow('Start or continue a world first.');
    await api.newGame({ request_id: 'start', revision: 0, replace: false });
    await expect(query()).rejects.toThrow('That Commission is unavailable.');
    await api.repairLoom({ request_id: 'repair', revision: 1 });
    const before = await api.workshop();
    expect(await query()).toEqual(orion);
    await expect(api.commission({ order: '1ori' })).rejects.toThrow(
      'That Commission is unavailable.',
    );
    expect(await api.workshop()).toEqual(before);
  });
});

it('projects a crafted Commission without disclosing its queued reply or an older dream', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const key = 'mock-' + api.trickId;
  const workshop = { ...resume, letters: [{ ...weave.letter, reply: 'Not yet' }] };
  localStorage.setItem(
    key,
    JSON.stringify({
      count: 2,
      workshop,
      dreams: [
        { run: 1, ...weave.dream, match: 0 },
        { run: 2, ...weave.dream },
      ],
    }),
  );
  expect(await api.commission({ order: '1ORI' })).toEqual({
    ...orion,
    revision: 19,
    letter: weave.letter,
    canAsk: false,
    canAccept: false,
    dream: weave.dream,
    projectedPayout: 99,
    trustDelta: 8,
  });
  localStorage.clear();
});

it('rejects unreadable Commission dreams before displaying saved data', async () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const workshop = { ...resume, letters: [weave.letter] };
  for (const invalid of [{ slots: 'MEL,MOO,LAU,UNKNOWN,PEA' }, { traits: [12] }]) {
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({ workshop, count: 1, dreams: [{ run: 2, ...weave.dream, ...invalid }] }),
    );
    await expect(api.commission({ order: '1ORI' })).rejects.toThrow(
      'Something went wrong. Try again.',
    );
  }
  localStorage.clear();
});

describe('Asking a visitor through the Mock SDK', () => {
  const id = 'com.juanelojga.dreamsmith';
  const sdk = Trick({ id });
  const api = createApi(sdk);
  const ask = { request_id: 'sky', revision: 2, order: '1ORI' };
  afterEach(() => localStorage.clear());

  it('saves the authored clue, repeats for free and replays the first receipt', async () => {
    await api.newGame({ request_id: 'start', revision: 0, replace: false });
    await api.repairLoom({ request_id: 'mend', revision: 1 });
    const before = await api.workshop();
    const letter = { ...orion.letter, clue: 'Let the sky hold still.' };
    const result = {
      ok: true,
      request_id: 'sky',
      revision: 3,
      summary: mended.summary,
      letter,
      changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    };
    expect(await api.askClue(ask)).toEqual(result);
    const reopened = createApi(Trick({ id }));
    expect(await reopened.commission({ order: '1ORI' })).toEqual({ ...orion, letter, revision: 3 });
    expect(await reopened.askClue({ ...ask, request_id: 'again', revision: 3 })).toEqual({
      ...result,
      request_id: 'again',
      revision: 4,
    });
    expect(await reopened.askClue(ask)).toEqual(result);
    expect(await api.receipt({ request_id: 'sky' })).toEqual({
      ok: true,
      revision: 4,
      found: true,
      event: 'ask_clue',
      result,
    });
    await expect(api.askClue({ ...ask, order: '2ROW' })).rejects.toThrow(
      'This request was already used for a different action.',
    );
    await expect(api.askClue({ ...ask, request_id: 'old' })).rejects.toThrow(
      'The Workshop changed. Review it and try again.',
    );
    expect(await api.workshop()).toEqual({ ...before, letters: [letter], revision: 4 });
  });

  it('checks fields, Workshop, lock, phase, letter and status in order', async () => {
    expect(await sdk.sendEvent('ask_clue', { ...ask, order: 1 })).toEqual({
      ok: false,
      error: 'order must be text.',
    });
    await expect(api.askClue({ ...ask, revision: 0 })).rejects.toThrow(
      'Start or continue a world first.',
    );
    const workshop = structuredClone(resume);
    const rejected = async (error: string, order = 'missing') => {
      localStorage.setItem('mock-' + id, JSON.stringify({ count: 1, workshop }));
      await expect(api.askClue({ ...ask, revision: 19, order })).rejects.toThrow(error);
      expect((await api.receipt({ request_id: 'sky' })).found).toBe(false);
    };
    workshop.summary.repaired = false;
    workshop.summary.phase = 'night';
    await rejected('That part of the Workshop is still locked.');
    workshop.summary.repaired = true;
    await rejected('You cannot do that in this part of the day.');
    workshop.summary.phase = 'afternoon';
    await rejected('That Commission is unavailable.');
    for (const status of ['expired', 'crafted']) {
      workshop.letters[0].status = status;
      await rejected('That step is already complete or unavailable.', '1ORI');
    }
  });

  it('retains expired letters for status checks after saving preferences', async () => {
    const workshop = structuredClone(resume);
    workshop.letters[0].status = 'expired';
    localStorage.setItem('mock-' + id, JSON.stringify({ count: 1, workshop }));
    await api.preferences({ ...resume.settings, request_id: 'quiet', revision: 19 });
    expect((await api.workshop()).letters).toEqual([]);
    await expect(api.askClue({ ...ask, revision: 20 })).rejects.toThrow(
      'That step is already complete or unavailable.',
    );
  });
});

describe('Commission decisions through the Mock SDK', () => {
  afterEach(() => localStorage.clear());
  const sdk = Trick({ id: 'com.juanelojga.dreamsmith' });
  const api = createApi(sdk);
  const input = {
    request_id: 'accept-orion',
    revision: 2,
    order: '1ORI',
    choice: 'accept',
  } as const;
  it('matches the first acceptance, guards its revision and recovers its receipt', async () => {
    await api.newGame({ request_id: 'start', revision: 0, replace: false });
    await api.repairLoom({ request_id: 'mend', revision: 1 });
    expect(await api.decide(input)).toEqual(accepted);
    expect(await api.workshop()).toMatchObject({
      letters: [accepted.letter],
      nextStep: "Finish Orion's dream at the Loom.",
    });
    expect(await api.commission({ order: '1ORI' })).toEqual({
      ...orion,
      revision: 3,
      letter: accepted.letter,
      canAccept: false,
    });
    await expect(api.decide({ ...input, choice: 'decline' })).rejects.toThrow(
      'This request was already used for a different action.',
    );
    await expect(api.decide({ ...input, request_id: 'stale' })).rejects.toThrow(
      'The Workshop changed. Review it and try again.',
    );
    await api.newGame({ request_id: 'restart', revision: 3, replace: true });
    expect(await api.decide(input)).toEqual(accepted);
    expect(await api.receipt({ request_id: input.request_id })).toEqual({
      ok: true,
      revision: 4,
      found: true,
      event: 'decide',
      result: accepted,
    });
    expect((await api.workshop()).letters).toEqual([]);
  });
  it('checks the lesson and typed fields before changing anything', async () => {
    await expect(api.decide({ ...input, revision: 0 })).rejects.toThrow(
      'Start or continue a world first.',
    );
    await api.newGame({ request_id: 'start', revision: 0, replace: false });
    await expect(api.decide({ ...input, revision: 1 })).rejects.toThrow(
      'That part of the Workshop is still locked.',
    );
    await api.repairLoom({ request_id: 'mend', revision: 1 });
    const before = await api.workshop();
    for (const [fields, error] of [
      [{ choice: undefined }, 'Missing choice.'],
      [{ order: false }, 'order must be text.'],
      [{ order: '1ori', choice: 'later' }, 'That Commission is unavailable.'],
      [{ choice: 'decline' }, "Finish Orion's lesson first."],
      [{ choice: 'later' }, 'Choose accept or decline.'],
    ] as const) {
      expect(await sdk.sendEvent('decide', { ...input, ...fields })).toEqual({ ok: false, error });
    }
    expect(await api.workshop()).toEqual(before);
  });

  it('counts carried work and closes only the declined offer, even at capacity', async () => {
    const available = {
      ...mended.letter,
      id: '3ORI',
      dueDay: 3,
      trust: 21,
      clue: 'Let the sky hold still.',
    };
    const carried = [
      { ...weave.letter, id: '2ROW', visitor: 'ROW', late: true },
      { ...resume.letters[0], id: '2CLK', visitor: 'CLK', late: true },
    ];
    const elara = { ...available, id: '3ELA', visitor: 'ELA', clue: null };
    const day = {
      ...resume,
      summary: { ...resume.summary, day: 3, phase: 'afternoon' },
      letters: [...carried, available, elara],
      nextStep: 'Read your letters in Correspondence.',
    };
    localStorage.setItem('mock-' + api.trickId, JSON.stringify({ count: 1, workshop: day }));
    const third = await api.decide({ ...input, order: '3ELA', revision: 19 });
    expect(third.placesLeft).toBe(0);
    expect(third.letter.clue).toBe('Surprise me with something alive.');
    const fourth = { ...input, order: '3ORI', revision: 20, request_id: 'fourth' };
    await expect(api.decide(fourth)).rejects.toThrow('All three places are taken.');
    expect((await api.commission({ order: '3ORI' })).canAccept).toBe(false);
    const declined = await api.decide({ ...fourth, choice: 'decline' });
    expect(declined).toEqual({
      ...third,
      request_id: 'fourth',
      revision: 21,
      letter: { ...available, status: 'declined' },
    });
    await expect(api.decide({ ...fourth, revision: 21, request_id: 'repeat' })).rejects.toThrow(
      'That step is already complete or unavailable.',
    );
    expect(await api.workshop()).toEqual({
      ...day,
      revision: 21,
      letters: [...carried, third.letter],
    });
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({
        count: 1,
        workshop: { ...day, summary: { ...day.summary, phase: 'night' } },
      }),
    );
    await expect(api.decide({ ...input, revision: 19, order: 'missing' })).rejects.toThrow(
      'You cannot do that in this part of the day.',
    );
  });
});

describe('Weaving through the Mock SDK', () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const input = { request_id: 'Weave-7', revision: 3, order: '1ORI', slots: weave.dream.slots };
  afterEach(() => localStorage.clear());
  it('uses the Orion receipt contract and counts the finished dream once', async () => {
    await api.newGame({ request_id: 'start', revision: 0, replace: false });
    await api.repairLoom({ request_id: 'mend', revision: 1 });
    await api.decide({ request_id: 'accept', revision: 2, order: '1ORI', choice: 'accept' });
    const expected = {
      ...weave,
      dream: { ...weave.dream, id: 1 },
      letter: { ...weave.letter, dream: 1 },
    };
    expect(await api.weave(input)).toEqual(expected);
    expect(await api.weave(input)).toEqual(expected);
    expect((await api.receipt({ request_id: input.request_id })).result).toEqual(expected);
    expect((await api.commission({ order: '1ORI' })).dream).toEqual(expected.dream);
    expect(await api.overview()).toBe(1);
    await expect(api.weave({ ...input, slots: '?' })).rejects.toThrow(
      'This request was already used for a different action.',
    );
    await expect(api.weave({ ...input, request_id: 'late' })).rejects.toThrow(
      'The Workshop changed. Review it and try again.',
    );
  });

  it('rejects an incomplete or short draft and reveals a repeated reaction once', async () => {
    const order = '2ROW';
    const rowan = { ...resume.letters[0], id: order, visitor: 'ROW', tier: 'P', fee: 100 };
    const workshop = {
      ...resume,
      summary: { ...resume.summary, day: 3, ap: 2 },
      letters: [rowan, { ...rowan, id: '3ROW' }, { ...rowan, id: '1ROW', status: 'expired' }],
    };
    const fields = { ...input, order, revision: 19, slots: 'OCE,MOO,OCE,MOO,OCE' };
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({ count: 0, workshop, stock: { OCE: 6, MOO: 4 }, discoveries: ['R01'] }),
    );
    for (const [change, message] of [
      [{ order: '', slots: '?' }, 'That Commission is unavailable.'],
      [{ slots: '?' }, 'Choose five valid slots, using a blank for an empty one.'],
      [{ order: '1ROW', slots: '?' }, 'That step is already complete or unavailable.'],
      [{ slots: 'STA,-,-,-,-' }, 'Fill all five sockets before weaving.'],
      [{ slots: 'MOO,MOO,MOO,MOO,MOO' }, 'You do not have enough of those ingredients.'],
    ] as const)
      await expect(api.weave({ ...fields, ...change })).rejects.toThrow(message);
    const first = await api.weave(fields);
    expect(first.changes).toMatchObject({
      stock: [
        { item: 'OCE', quantity: -3 },
        { item: 'MOO', quantity: -2 },
      ],
      discoveries: ['R02'],
    });
    expect(first.reactions.map((pair) => pair.id)).toEqual(['R02', 'R01', 'R02', 'R01']);
    expect((await api.preview({ order, slots: fields.slots })).reactions).toEqual(first.reactions);
    const next = await api.weave({ ...fields, order: '3ROW', request_id: 'again', revision: 20 });
    expect(next.recipe).toBe(first.recipe);
    expect(next.changes.discoveries).toEqual([]);
    expect((await api.workshop()).draft).toEqual(resume.draft);
    expect((await api.supplies()).stock.some((row) => row.quantity)).toBe(false);
  });
});

describe('Phase changes through the Mock SDK', () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  const night = { request_id: 'begin', revision: 4, to: 'night' } as const;
  afterEach(() => localStorage.clear());

  it('requires Orion’s dream, keeps the counter intact and replays the first night', async () => {
    await api.newGame({ request_id: 'new', revision: 0, replace: false });
    await expect(api.phase({ ...night, revision: 1 })).rejects.toThrow(
      'That part of the Workshop is still locked.',
    );
    await api.repairLoom({ request_id: 'mend', revision: 1 });
    await api.decide({ request_id: 'accept', revision: 2, order: '1ORI', choice: 'accept' });
    await expect(api.phase({ ...night, revision: 3 })).rejects.toThrow(
      "Finish Orion's lesson first.",
    );
    await api.weave({ request_id: 'woven', revision: 3, order: '1ORI', slots: weave.dream.slots });
    const before = await api.workshop();
    const result = await api.phase(night);
    expect(result).toEqual({
      ok: true,
      request_id: 'begin',
      revision: 5,
      summary: { ...weave.summary, phase: 'night' },
      changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
      outstanding: [{ ...weave.letter, dream: 1 }],
    });
    expect((await api.workshop()).nextStep).toBe("Deliver Orion's dream.");
    await api.phase({ request_id: 'return', revision: 5, to: 'afternoon' });
    expect(await api.phase(night)).toEqual(result);
    expect(await api.workshop()).toEqual({ ...before, revision: 6 });
  });

  it('locks the return after the first delivery, even on a fresh read', async () => {
    const workshop = {
      ...resume,
      summary: { ...resume.summary, day: 3, phase: 'night' },
      letters: [
        { ...weave.letter, id: '3ROW', visitor: 'ROW', status: 'delivered' },
        ...resume.letters,
      ],
    };
    localStorage.setItem('mock-' + api.trickId, JSON.stringify({ workshop, count: 1 }));
    await expect(api.phase({ request_id: 'back', revision: 19, to: 'afternoon' })).rejects.toThrow(
      'You cannot do that in this part of the day.',
    );
    expect(await api.workshop()).toEqual(workshop);
  });
});

describe('Delivery through the Mock SDK', () => {
  afterEach(() => localStorage.clear());

  it('delivers a reviewed dream once and keeps its reply hidden until dawn', async () => {
    const id = 'com.juanelojga.dreamsmith';
    const api = createApi(Trick({ id }));
    localStorage.setItem(
      'mock-' + id,
      JSON.stringify({
        count: 1,
        workshop: {
          ...resume,
          summary: { ...weave.summary, phase: 'night' },
          letters: [weave.letter],
        },
        dreams: [{ ...weave.dream, run: 1 }],
      }),
    );
    const intent = { request_id: 'paid', revision: 19, order: '1ORI' };
    await expect(api.deliver({ ...intent, order: 'unknown' })).rejects.toThrow(
      'That Commission is unavailable.',
    );
    const reply = await api.deliver(intent);
    expect(reply).toMatchObject({
      payout: 99,
      revision: 20,
      changes: { trust: 8, gold: 99 },
      letter: { status: 'delivered', trust: 8, reply: null },
      influenceDelta: [0, 0, 0, 0, 92, 0],
    });
    expect(await api.deliver(intent)).toEqual(reply);
    await expect(api.deliver({ ...intent, request_id: 'again', revision: 20 })).rejects.toThrow(
      'That step is already complete or unavailable.',
    );
    expect(await api.workshop()).toMatchObject({
      summary: { gold: 219 },
      influence: [0, 0, 0, 0, 92, 0],
    });
  });
});

describe('Daily ledger through the Mock SDK', () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  afterEach(() => localStorage.clear());

  it('compares fees without changing the Workshop or counting a replay twice', async () => {
    await expect(api.ledger({ day: '1.5' })).rejects.toThrow('day must be a whole number.');
    await expect(api.ledger({ day: '1' })).rejects.toThrow('Start or continue a world first.');
    await api.newGame({ request_id: 'new', revision: 0, replace: false });
    await expect(api.ledger({ day: '2' })).rejects.toThrow('Choose a day you have reached.');
    await api.repairLoom({ request_id: 'mend', revision: 1 });
    await api.decide({ request_id: 'accept', revision: 2, order: '1ORI', choice: 'accept' });
    const firstDay = { day: '1' };
    expect(await api.ledger({ day: '١' })).toEqual(await api.ledger(firstDay));
    expect((await api.ledger(firstDay)).outstanding).toEqual([
      { ...accepted.letter, onTimeFee: 70, lateFee: 63 },
    ]);
    const input = { request_id: 'woven', revision: 3, order: '1ORI', slots: weave.dream.slots };
    await api.weave(input);
    await api.weave(input);
    const before = await api.workshop();
    expect(await api.ledger(firstDay)).toEqual({
      ok: true,
      revision: 4,
      opening: 120,
      closing: 120,
      revenue: 0,
      purchases: 0,
      overhead: 0,
      waived: 5,
      closed: false,
      lines: [
        { kind: 'Start', source: 'new_game', gold: 0, ap: 6, stock: first.changes.stock },
        { kind: 'Weave', source: '1ORI', gold: 0, ap: -1, stock: weave.changes.stock },
      ],
      warnings: ['1ORI'],
      outstanding: [{ ...weave.letter, dream: 1, onTimeFee: 99, lateFee: 89 }],
    });
    expect(await api.workshop()).toEqual(before);
  });
});

describe('End day through the Mock SDK', () => {
  const api = createApi(Trick({ id: 'com.juanelojga.dreamsmith' }));
  afterEach(() => localStorage.clear());
  it('reserves dawn ranking for Workshop reads and orders outstanding work by due day and ID', async () => {
    const workshop = {
      ...resume,
      summary: { ...resume.summary, run: 1, day: 2, phase: 'night' },
      letters: [],
      draft: { ...resume.draft, scene: '02', selection: '', order: null, slots: '' },
    };
    localStorage.setItem('mock-' + api.trickId, JSON.stringify({ workshop, count: 0 }));
    const dawn = await api.endDay({ request_id: 'new-day', revision: 19, accept_late: false });
    const highlighted = dawn.letters.filter((l) => l.highlighted).map((l) => l.id);
    expect(highlighted).toEqual(['3ELA', '3MER', '3KEE', '3DRE']);
    expect((await api.commission({ order: '3ELA' })).letter).not.toHaveProperty('highlighted');
    const elara = await api.decide({
      request_id: 'flowers',
      revision: 20,
      order: '3ELA',
      choice: 'accept',
    });
    expect(elara.letter).not.toHaveProperty('highlighted');
    const dreamer = await api.decide({
      request_id: 'dreamer',
      revision: 21,
      order: '3DRE',
      choice: 'accept',
    });
    const phase = await api.phase({ request_id: 'afternoon', revision: 22, to: 'afternoon' });
    expect(phase.outstanding).toEqual([dreamer.letter, elara.letter]);
    const ledger = await api.ledger({ day: '3' });
    expect(ledger.warnings).toEqual(['3DRE', '3ELA']);
    expect(ledger.outstanding.map((l) => l.id)).toEqual(['3DRE', '3ELA']);
    expect(ledger.outstanding[0]).not.toHaveProperty('highlighted');
    expect((await api.workshop()).letters.filter((l) => l.highlighted).map((l) => l.id)).toEqual(
      highlighted,
    );
  });
  it('prioritizes the latest neighbor and the celebration only on the closing dawn', async () => {
    const workshop = {
      ...resume,
      summary: { ...resume.summary, run: 1, day: 2, phase: 'night' },
      letters: [{ ...weave.letter, status: 'resolved', dream: 1, trust: 8, payout: 99 }],
      draft: null,
    };
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({
        workshop,
        count: 1,
        featured: { ROW: 2, ORI: 2, CLK: 2, ELA: 2 },
        latestNeighbor: 'KEE',
        latestRoute: 'sea',
        deliveryOrders: ['1ORI'],
        book: [{ ...book[0], destiny: 'Discovery', ledger: [{ day: 2 }] }],
      }),
    );
    const first = await api.endDay({ request_id: 'new-day', revision: 19, accept_late: false });
    expect(first.letters.filter((l) => l.highlighted).map((l) => l.visitor)).toEqual([
      'KEE',
      'CAR',
      'MER',
      'ORI',
    ]);
    await api.phase({ request_id: 'afternoon', revision: 20, to: 'afternoon' });
    await api.phase({ request_id: 'night', revision: 21, to: 'night' });
    const next = await api.endDay({ request_id: 'another', revision: 22, accept_late: false });
    expect(next.letters.filter((l) => l.highlighted).map((l) => l.visitor)).toEqual([
      'KEE',
      'DRE',
      'ORI',
      'ROW',
    ]);
  });

  it('retires an expired checkpoint selection and keeps the practice draft', async () => {
    const workshop = {
      ...resume,
      summary: { ...resume.summary, day: 2, phase: 'night' },
      letters: [{ ...resume.letters[0], id: '2ORI', status: 'available', dueDay: 2 }],
      draft: { ...resume.draft, scene: '06', selection: '2ORI', order: null },
    };
    localStorage.setItem('mock-' + api.trickId, JSON.stringify({ workshop, count: 1 }));
    await api.endDay({ request_id: 'expire', revision: 19, accept_late: false });
    expect((await api.workshop()).draft).toEqual({ ...workshop.draft, scene: '04', selection: '' });
  });

  it('resolves Orion once and keeps the same ranked morning on replay', async () => {
    const workshop = {
      ...resume,
      draft: { ...resume.draft, scene: '17', selection: '', order: null, slots: '' },
      summary: { ...resume.summary, run: 1, phase: 'night', gold: 219, ap: 5 },
      letters: [{ ...weave.letter, status: 'delivered', dream: 1, trust: 8, payout: 99 }],
    };
    localStorage.setItem(
      'mock-' + api.trickId,
      JSON.stringify({
        workshop,
        count: 1,
        dreams: [{ ...weave.dream, id: 1, run: 1 }],
        deliveryOrders: ['1ORI'],
        lines: [{ kind: 'Delivery', source: '1ORI', dream: 1, gold: 99, ap: 0, stock: [] }],
      }),
    );
    const intent = { request_id: 'dawn', revision: 19, accept_late: false };
    const result = await api.endDay(intent);
    expect(result).toMatchObject({
      revision: 20,
      closedDay: 1,
      balance: 219,
      summary: { day: 2, phase: 'morning', ap: 6 },
      changes: { ap: 1, gold: 0, discoveries: ['C01'] },
      replies: [{ visitor: 'ORI', text: '“I counted a new star.” Light the telescope.' }],
    });
    const next = await api.workshop();
    expect(next.draft?.scene).toBe('04');
    expect(next.letters).toEqual(result.letters);
    expect(next.letters.find((l) => l.id === '1ORI')?.replyOrder).toBe(1);
    expect(next.letters.filter((l) => l.highlighted).map((l) => l.id)).toEqual([
      '2ROW',
      '2ORI',
      '2CLK',
      '2ELA',
    ]);
    expect(next.letters.filter((l) => l.status === 'available')).toHaveLength(8);
    expect(await api.endDay(intent)).toEqual(result);
    expect(await api.workshop()).toEqual(next);
  });
});
