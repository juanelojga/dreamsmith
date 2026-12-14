// Local development only: never part of the build (see main.ts).
// Same shape and failure modes as the real SDK (docs/frontend.md §16).
//
// In the browser console:
//   localStorage.mockMode = 'empty' | 'error' | 'slow' | 'unreadable' | ''   then reload
import type { WorkshopReply } from '../lib/api';
import type { QueryParams, TrickSdk } from '../lib/sdk';

interface Db {
  count: number;
  workshop?: WorkshopReply;
}

const KEY = 'mock-com.juanelojga.dreamsmith';
const seed = (): Db => ({ count: 0 });

type Handler = (db: Db, input: Record<string, unknown>) => unknown;

// Mirror manifest.json: one function per query and event.
const handlers: { query: Record<string, Handler>; event: Record<string, Handler> } = {
  query: {
    overview: (db) => ({ ok: true, count: db.count }),
    workshop: (db) =>
      db.workshop ??
      ({
        ok: true,
        revision: 0,
        summary: null,
        letters: [],
        draft: null,
        settings: {
          music: 60,
          effects: 70,
          scale: 100,
          labels: true,
          reduced: false,
          keys: 'WLGV',
        },
        unlocks: [],
        influence: [],
        townSequence: 0,
        bookCount: 0,
        nextStep: 'Start a new Workshop.',
      } satisfies WorkshopReply),
    // pana:mock-query (npm run trick:add inserts query handlers above this line)
  },
  event: {
    // pana:mock-event (npm run trick:add inserts event handlers above this line)
  },
};

const read = (): Db => JSON.parse(localStorage.getItem(KEY) || 'null') || seed();
const write = (db: Db) => localStorage.setItem(KEY, JSON.stringify(db));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Trick({ id }: { id: string }): TrickSdk {
  async function run(kind: 'query' | 'event', name: string, input: Record<string, unknown>) {
    const mode = localStorage.getItem('mockMode') || '';
    await wait(mode === 'slow' ? 3000 : 150);
    if (mode === 'error') throw new Error('Request failed: 500');
    if (mode === 'unreadable' && name === 'workshop')
      return { ok: false, error: 'Something went wrong. Try again.' };
    const fn = handlers[kind][name];
    if (!fn) throw new Error('Request failed: 404');
    const db = mode === 'empty' ? seed() : read();
    const out = fn(db, input);
    if (kind === 'event' && mode !== 'empty') write(db);
    return structuredClone(out);
  }

  const sdk: TrickSdk = {
    id,
    query: (name: string, params: QueryParams = {}) =>
      run(
        'query',
        name,
        Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
      ) as never,
    sendEvent: (name: string, payload: Record<string, unknown> = {}) =>
      run('event', name, payload) as never,
    notify: async (message: string) => console.info('[mock notify]', message),
  };

  return sdk;
}
