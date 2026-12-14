import quiet from '../../../tests/preferences.json';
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
