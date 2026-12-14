// Local development only: never part of the build (see main.ts).
// Same shape and failure modes as the real SDK (docs/frontend.md §16).
//
// In the browser console:
//   localStorage.mockMode = 'empty' | 'error' | 'slow' | 'unreadable' | ''   then reload
import { heading, publicPage, readable } from './book';
import type { BookPage, EventResult, WorkshopReply } from '../lib/api';
import type { QueryParams, TrickSdk } from '../lib/sdk';

interface Db {
  count: number;
  workshop?: WorkshopReply;
  book?: BookPage[];
  receipts?: Record<string, { event: string; result: EventResult & Record<string, unknown> }>;
}

const KEY = 'mock-com.juanelojga.dreamsmith';
const seed = (): Db => ({ count: 0 });

type Role = 'owner' | 'guest';
type Handler = (db: Db, input: Record<string, unknown>, role: Role) => unknown;
const acknowledgement = new Map([
  ['story_settings', ['enabled']],
  ['story_choice', ['applied']],
  ['offer_story', ['storyId', 'order']],
  ['quest', ['storyId', 'questState']],
]);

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
    receipt: (db, { request_id }, role) => {
      if (typeof request_id !== 'string') return { ok: false, error: 'Missing request_id.' };
      // eslint-disable-next-line no-control-regex -- Python str.strip() includes ASCII information separators.
      if (/^[\p{White_Space}\u001c-\u001f]*$/u.test(request_id))
        return { ok: false, error: 'A request ID is required.' };
      const revision = db.workshop?.revision ?? 0;
      if (!db.receipts || !Object.hasOwn(db.receipts, request_id))
        return { ok: true, revision, found: false, event: null, result: null };
      const { event, result } = db.receipts[request_id];
      const fields = acknowledgement.get(event);
      if ((fields || event === 'pause_town' || event === 'invite_story') && role !== 'owner')
        return { ok: false, error: 'Only the Workshop owner can use this feature.' };
      const reply = fields
        ? {
            ok: true,
            request_id,
            revision: result.revision,
            ...Object.fromEntries(
              fields.filter((key) => key in result).map((key) => [key, result[key]]),
            ),
          }
        : result;
      return { ok: true, revision, found: true, event, result: reply };
    },
    book: (db, { entry }) => {
      if (entry === undefined) return { ok: false, error: 'Missing entry.' };
      const raw = String(entry).trim();
      if (!/^[+-]?\d(?:_?\d)*$/.test(raw))
        return { ok: false, error: 'entry must be a whole number.' };
      const id = Number(raw.replaceAll('_', ''));
      const revision = db.workshop?.revision ?? 0;
      const pages = db.book ?? [];
      if (id === 0) {
        const entries = pages.map(heading).sort((a, b) => b.id - a.id);
        return { ok: true, revision, entries, entry: null };
      }
      const page = pages.find((page) => page.id === id && id > 0);
      if (!page) return { ok: false, error: 'That celebration is not in the Book of Years.' };
      try {
        if (readable(page)) return { ok: true, revision, entries: [], entry: publicPage(page) };
      } catch {
        // Incomplete records have the same retryable result as unsupported data.
      }
      return { ok: false, error: 'Something went wrong. Try again.' };
    },
    // pana:mock-query (npm run trick:add inserts query handlers above this line)
  },
  event: {
    // pana:mock-event (npm run trick:add inserts event handlers above this line)
  },
};

const read = (): Db => JSON.parse(localStorage.getItem(KEY) || 'null') || seed();
const write = (db: Db) => localStorage.setItem(KEY, JSON.stringify(db));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Trick({ id, role = 'owner' }: { id: string; role?: Role }): TrickSdk {
  async function run(kind: 'query' | 'event', name: string, input: Record<string, unknown>) {
    const mode = localStorage.getItem('mockMode') || '';
    await wait(mode === 'slow' ? 3000 : 150);
    if (mode === 'error') throw new Error('Request failed: 500');
    if (mode === 'unreadable' && name === 'workshop')
      return { ok: false, error: 'Something went wrong. Try again.' };
    const fn = handlers[kind][name];
    if (!fn) throw new Error('Request failed: 404');
    const db = mode === 'empty' ? seed() : read();
    const out = fn(db, input, role);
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
