// Local development only: never part of the build (see main.ts).
// Same shape and failure modes as the real SDK (docs/frontend.md §16).
//
// In the browser console:
//   localStorage.mockMode = 'empty' | 'error' | 'slow' | 'unreadable' | ''   then reload
import { visitors } from '../../../backend/catalog-1.json';
import type { BookPage, WorkshopReply } from '../lib/api';
import type { QueryParams, TrickSdk } from '../lib/sdk';

interface Db {
  count: number;
  workshop?: WorkshopReply;
  book?: BookPage[];
}

const KEY = 'mock-com.juanelojga.dreamsmith';
const seed = (): Db => ({ count: 0 });

type Handler = (db: Db, input: Record<string, unknown>) => unknown;

function heading({ id, run, cycle, destiny, emphasis }: BookPage) {
  return { id, run, cycle, destiny, emphasis };
}

function publicPage(page: BookPage): BookPage {
  const { illustration, details, discoveries, closing, routes, bestDream } = page;
  const { fits, affinity, prior, alignment, scores, leader, tieBreak } = page.forecast;
  let dream = null;
  if (bestDream) {
    const { id, order, visitor, recipe, slots, day, traits, match, payout } = bestDream;
    dream = { id, order, visitor, recipe, slots, day, traits, match, payout };
  }
  return {
    ...heading(page),
    illustration,
    details,
    discoveries,
    closing,
    routes,
    replies: page.replies.map(({ visitor, text }) => ({ visitor, text })),
    recipes: page.recipes.map(({ id, slots }) => ({ id, slots })),
    ledger: page.ledger.map(({ day, opening, revenue, purchases, overhead, waived, closing }) => ({
      day,
      opening,
      revenue,
      purchases,
      overhead,
      waived,
      closing,
    })),
    forecast: { fits, affinity, prior, alignment, scores, leader, tieBreak },
    bestDream: dream,
  };
}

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
      const authors: Record<string, { replies: string[] }> = visitors;
      if (
        !page.replies?.every((r) => authors[r.visitor]?.replies.includes(r.text)) ||
        !page.details?.every((detail) => typeof detail === 'string') ||
        page.forecast?.scores?.length !== 6
      )
        return { ok: false, error: 'Something went wrong. Try again.' };
      return { ok: true, revision, entries: [], entry: publicPage(page) };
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
