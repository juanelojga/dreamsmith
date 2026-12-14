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
