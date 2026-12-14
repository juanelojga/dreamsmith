// Local development only: never part of the build (see main.ts).
// Same shape and failure modes as the real SDK (docs/frontend.md §16).
//
// In the browser console:
//   localStorage.mockMode = 'empty' | 'error' | 'slow' | 'unreadable' | ''   then reload
import { heading, publicPage, readable } from './book';
import type {
  BookPage,
  EventResult,
  Preferences,
  PreferencesReply,
  WorkshopReply,
} from '../lib/api';
import type { QueryParams, TrickSdk } from '../lib/sdk';

interface Db {
  count: number;
  workshop?: WorkshopReply;
  book?: BookPage[];
  receipts?: Record<
    string,
    {
      event: string;
      input?: Preferences;
      result: EventResult & Record<string, unknown>;
    }
  >;
}

const KEY = 'mock-com.juanelojga.dreamsmith';
const seed = (): Db => ({ count: 0 });

const workshop = (db: Db): WorkshopReply =>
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
  } satisfies WorkshopReply);

const fields = {
  request_id: 'text',
  revision: 'a whole number',
  music: 'a whole number',
  effects: 'a whole number',
  scale: 'a whole number',
  labels: 'true or false',
  reduced: 'true or false',
  keys: 'text',
} satisfies Record<keyof Preferences, string>;

function savePreferences(db: Db, input: Record<string, unknown>) {
  const reject = (error: string) => ({ ok: false, error });
  for (const [key, type] of Object.entries(fields)) {
    const value = input[key];
    if (value === undefined) return reject(`Missing ${key}.`);
    if (
      type === 'a whole number'
        ? !Number.isInteger(value)
        : typeof value !== (type === 'text' ? 'string' : 'boolean')
    )
      return reject(`${key} must be ${type}.`);
  }
  const { request_id, revision, music, effects, scale, labels, reduced, keys } =
    input as Preferences;
  if (!request_id.trim()) return reject('A request ID is required.');
  const settings = { music, effects, scale, labels, reduced, keys };
  const payload = { request_id, revision, ...settings };
  const receipt =
    db.receipts && Object.hasOwn(db.receipts, request_id) ? db.receipts[request_id] : undefined;
  if (receipt) {
    if (
      receipt.event !== 'preferences' ||
      !receipt.input ||
      Object.entries(receipt.input).some(([key, value]) => input[key] !== value)
    )
      return reject('This request was already used for a different action.');
    return receipt.result;
  }
  const current = workshop(db);
  if (current.revision !== revision)
    return reject('The Workshop changed. Review it and try again.');
  if (
    music < 0 ||
    music > 100 ||
    effects < 0 ||
    effects > 100 ||
    ![100, 125, 150, 200].includes(scale) ||
    !/^[A-Z]{4}$/.test(keys)
  )
    return reject('Check the volume, text size and shortcut keys.');
  if (new Set(keys).size !== 4) return reject('Two actions cannot use the same key.');
  const result: PreferencesReply = {
    ok: true,
    request_id,
    revision: revision + 1,
    summary: current.summary,
    changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    settings,
  };
  db.workshop = { ...current, settings, revision: result.revision };
  db.receipts = {
    ...db.receipts,
    [request_id]: { event: 'preferences', input: payload, result: { ...result } },
  };
  return result;
}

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
    workshop: (db) => workshop(db),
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
    preferences: (db, input) => savePreferences(db, input),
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
