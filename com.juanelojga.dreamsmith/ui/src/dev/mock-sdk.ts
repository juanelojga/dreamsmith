// Local development only: never part of the build (see main.ts).
// Same shape and failure modes as the real SDK (docs/frontend.md §16).
//
// In the browser console:
//   localStorage.mockMode = 'empty' | 'error' | 'slow' | 'unreadable' | ''   then reload
import { closeDay, workshopLetters, type DawnState } from './dawn';
import { recordTransfers, readLedger, type LedgerHistory } from './ledger';
import { readPreview, payout, evaluate } from './preview';
import { readSupplies } from './supplies';
import { grantMilestones } from './milestones';
import { validDream } from './dream';
import { nightLocked, needsLesson, phaseTarget } from '../lib/phase';
import { freePlaces, outstanding } from '../lib/counter';
import { visitors, fees, domains, ingredients, routes } from '../../../backend/catalog-1.json';
import { starterStock } from '../lib/starters';
import { heading, publicPage, readable } from './book';
import type {
  Deliver,
  DeliverReply,
  EndDay,
  Phase,
  PhaseReply,
  Weave,
  WeaveReply,
  SaveDraft,
  SaveDraftReply,
  AskClue,
  AskClueReply,
  CommissionReply,
  Decision,
  DecideReply,
  Letter,
  Dream,
  EventResult,
  NewGame,
  NewGameReply,
  Preferences,
  PreferencesReply,
  RepairLoom,
  RepairLoomReply,
  WorkshopReply,
} from '../lib/api';
import type { QueryParams, TrickSdk } from '../lib/sdk';

type EventInput =
  | EndDay
  | Deliver
  | Phase
  | Preferences
  | NewGame
  | RepairLoom
  | AskClue
  | Decision
  | SaveDraft
  | Weave;

interface Db extends LedgerHistory, DawnState {
  count: number;
  visitedRoutes?: string[];
  deliveries?: number;
  stock?: Record<string, number>;
  traded?: boolean;
  workshop?: WorkshopReply;
  receipts?: Record<
    string,
    {
      event: string;
      input?: EventInput;
      result: EventResult & Record<string, unknown>;
    }
  >;
}

const KEY = 'mock-com.juanelojga.dreamsmith';
const seed = (): Db => ({ count: 0 });

function workshop(db: Db, ranked = false): WorkshopReply {
  if (db.workshop) {
    const { letters, summary } = db.workshop;
    const dawn = ranked && summary ? db.closedDays?.[summary.day - 1] : undefined;
    return { ...db.workshop, letters: workshopLetters(letters, ranked ? db.highlights : [], dawn) };
  }
  return {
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
  };
}

const common = {
  request_id: 'text',
  revision: 'a whole number',
};
const schemas = {
  deliver: { ...common, order: 'text' } satisfies Record<keyof Deliver, string>,
  end_day: { ...common, accept_late: 'true or false' } satisfies Record<keyof EndDay, string>,
  phase: { ...common, to: 'text' } satisfies Record<keyof Phase, string>,
  weave: { ...common, order: 'text', slots: 'text' } satisfies Record<keyof Weave, string>,
  save_draft: {
    ...common,
    scene: 'text',
    selection: 'text',
    order: 'text',
    slots: 'text',
    tree: 'text',
  } satisfies Record<keyof SaveDraft, string>,
  repair_loom: common,
  ask_clue: { ...common, order: 'text' } satisfies Record<keyof AskClue, string>,
  decide: { ...common, order: 'text', choice: 'text' } satisfies Record<keyof Decision, string>,
  new_game: { ...common, replace: 'true or false' } satisfies Record<keyof NewGame, string>,
  preferences: {
    ...common,
    music: 'a whole number',
    effects: 'a whole number',
    scale: 'a whole number',
    labels: 'true or false',
    reduced: 'true or false',
    keys: 'text',
  } satisfies Record<keyof Preferences, string>,
};

const reject = (error: string) => ({ ok: false as const, error });

// eslint-disable-next-line no-control-regex -- Match Python str.strip() for request IDs.
const blank = /^[\p{White_Space}\u001c-\u001f]*$/u;

function commit(db: Db, event: keyof typeof schemas, input: Record<string, unknown>) {
  const fields = schemas[event];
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
  const payload = Object.fromEntries(
    Object.keys(fields).map((key) => [key, input[key]]),
  ) as EventInput;
  const { request_id, revision } = payload;
  if (blank.test(request_id)) return reject('A request ID is required.');
  const receipt =
    db.receipts && Object.hasOwn(db.receipts, request_id) ? db.receipts[request_id] : undefined;
  if (receipt) {
    if (
      receipt.event !== event ||
      !receipt.input ||
      Object.entries(receipt.input).some(([key, value]) => input[key] !== value)
    )
      return reject('This request was already used for a different action.');
    return receipt.result;
  }
  // Keep closed offers for repeat decisions. Only public reads filter them out.
  const current = db.workshop ?? workshop(db);
  if (current.revision !== revision)
    return reject('The Workshop changed. Review it and try again.');
  const outcome =
    'accept_late' in payload
      ? closeDay(db, current, payload)
      : 'scene' in payload
        ? checkpoint(db, workshop(db), payload)
        : 'slots' in payload
          ? weave(db, current, payload)
          : event === 'deliver'
            ? deliver(db, current, payload as Deliver)
            : applyEvent(current, payload);
  if (!outcome.ok) return outcome;
  const { result, updated } = outcome;
  if (event === 'new_game') {
    db.highlights = [];
    db.featured = {};
    delete db.latestNeighbor;
    delete db.latestRoute;
    db.visitedRoutes = [];
    db.discoveries = [];
    db.deliveries = 0;
    db.deliveryOrders = [];
    db.stock = Object.fromEntries(starterStock.map(({ item, quantity }) => [item, quantity]));
    db.bundleClaimed = db.traded = false;
  }
  recordTransfers(db, event, current, result);
  db.workshop = { ...current, ...updated, revision: result.revision, summary: result.summary };
  db.receipts = {
    ...db.receipts,
    [request_id]: { event, input: payload, result: { ...result } },
  };
  return result;
}

const branches = ['Growth', 'Discovery', 'Renewal'];
const item = (token: string) => token === '-' || Object.hasOwn(ingredients, token);
function validTree(tree: string) {
  const tokens = tree.split(',');
  const motifs = Object.values(domains).map((d) => d.motif);
  const branch = branches.indexOf(tokens[10]);
  const start = 1 + branch * 3;
  return (
    tokens.length === 11 &&
    tokens
      .slice(0, 10)
      .every((token, i) =>
        i && i % 3 === 0 ? token === '-' || motifs.includes(token) : item(token),
      ) &&
    (tokens[10] === '-' || (branch >= 0 && !tokens.slice(start, start + 3).includes('-')))
  );
}

function validPlace(db: Db, current: WorkshopReply, scene: string, selection: string) {
  const world = current.summary;
  if (!world || !/^(0[2-9]|1[0-478]|2[0235679]|30)$/.test(scene)) return false;
  if (['02', '03'].includes(scene) && world.day !== 1) return false;
  if (['22', '23'].includes(scene) && world.phase !== 'night') return false;
  if (
    scene === '29' &&
    !db.book?.some((page) => page.run === world.run && page.cycle === world.cycle - 1)
  )
    return false;
  if (!selection) return true;
  if (['26', '27'].includes(scene)) return branches.includes(selection);
  if (['08', '09'].includes(scene)) return Object.hasOwn(routes, selection);
  if (
    ['03', '10', '11', '14', '17', '18', '20'].includes(scene) &&
    Object.hasOwn(ingredients, selection)
  )
    return true;
  if (['12', '13'].includes(scene) && /^\d+$/.test(selection))
    return db.dreams?.some((d) => d.run === current.summary?.run && d.recipe === Number(selection));
  return (
    ['03', '04', '06', '07', '12', '13', '17', '18', '20', '22', '23'].includes(scene) &&
    current.letters.some((l) => l.id === selection || l.visitor === selection)
  );
}

function checkpoint(
  db: Db,
  current: WorkshopReply,
  { request_id, scene, selection, order, slots, tree }: SaveDraft,
) {
  const { summary, unlocks, letters } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (
    (!summary.repaired && (scene !== '02' || order || slots)) ||
    (summary.day === 1 && ['08', '09', '11', '12', '13', '14'].includes(scene)) ||
    (scene === '25' && !unlocks.includes('market')) ||
    ((tree || ['26', '27'].includes(scene)) &&
      !unlocks.some((u) => u === 'rooted' || u === 'blooming'))
  )
    return reject('That part of the Workshop is still locked.');
  if (order && !letters.some((l) => l.id === order))
    return reject('That Commission is unavailable.');
  const ids = slots.split(',');
  if (slots && (ids.length !== 5 || !ids.every(item)))
    return reject('Choose five valid slots, using a blank for an empty one.');
  if (tree && !validTree(tree)) return reject('Check the root, branches, motifs and emphasis.');
  if (!validPlace(db, current, scene, selection))
    return reject('Choose an available scene and selection.');
  const draft = { scene, selection, order: order || null, slots, tree };
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary,
    changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    draft,
  } satisfies SaveDraftReply;
  return { ok: true as const, result, updated: { draft } };
}

function weave(db: Db, current: WorkshopReply, { request_id, revision, order, slots }: Weave) {
  const { summary, letters, draft } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (!summary.repaired) return reject('That part of the Workshop is still locked.');
  if (summary.phase === 'night') return reject('You cannot do that in this part of the day.');
  const letter = letters.find((l) => l.id === order);
  if (!letter) return reject('That Commission is unavailable.');
  if (letter.status !== 'accepted') return reject('That step is already complete or unavailable.');
  const score = evaluate(summary, letter, slots, db.stock);
  if (!score.ok) return score;
  if (score.reason) return reject(score.reason);
  const { traits, match, reactions } = score.result;
  const { run, day } = summary;
  const dreams = (db.dreams ??= []);
  const recipe =
    dreams.find((d) => d.run === run && d.slots === slots)?.recipe ??
    Math.max(0, ...dreams.map((d) => d.recipe)) + 1;
  const id = Math.max(db.count ?? 0, ...dreams.map((d) => d.id)) + 1;
  const dream = { id, order, recipe, slots, day, traits, match: match! };
  const crafted = { ...letter, status: 'crafted' as const, dream: id, reply: null };
  const stock = Object.entries(score.counts).map(([item, qty]) => ({ item, quantity: -qty }));
  const known = (db.discoveries ??= []);
  const discoveries = [...new Set(reactions.map((r) => r.id))].filter((id) => !known.includes(id));
  known.push(...discoveries);
  dreams.push({ ...dream, run });
  db.count = (db.count ?? 0) + 1;
  for (const { item, quantity } of stock) db.stock![item] += quantity;
  const result = {
    ok: true,
    request_id,
    revision: revision + 1,
    summary: { ...summary, phase: 'afternoon', ap: summary.ap - 1 },
    changes: { gold: 0, ap: -1, stock, discoveries, trust: 0 },
    dream,
    recipe,
    letter: crafted,
    reactions,
  } satisfies WeaveReply;
  const updated = {
    letters: letters.map((l) => (l.id === order ? crafted : l)),
    draft:
      draft?.order === order
        ? {
            ...draft,
            order: null,
            slots: '',
            selection: ['03', '17', '18', '20'].includes(draft.scene) ? '' : draft.selection,
          }
        : draft,
    nextStep:
      day === 1 ? "Begin night to deliver Orion's dream." : 'Read your letters in Correspondence.',
  };
  return { ok: true as const, result, updated };
}

function trustDelta(trust: number, match: number) {
  const change = match >= 85 ? 8 : match >= 70 ? 4 : match >= 50 ? 0 : -3;
  return Math.min(100, Math.max(0, trust + change)) - trust;
}

function deliveryInfluence(visitor: string, dream: Dream) {
  const primary = visitors[visitor as keyof typeof visitors].domain;
  const sequence = dream.slots
    .split(',')
    .map((item) => ingredients[item as keyof typeof ingredients].domain);
  const frequency = (domain: string) => sequence.filter((d) => d === domain).length;
  const secondary = sequence.reduce((first, d) => (frequency(d) > frequency(first) ? d : first));
  return Object.keys(domains).map((domain) =>
    domain === primary ? dream.match : domain === secondary ? dream.match / 2 : 0,
  );
}

function deliver(db: Db, current: WorkshopReply, { request_id, revision, order }: Deliver) {
  const { summary, letters } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (!summary.repaired) return reject('That part of the Workshop is still locked.');
  if (summary.phase !== 'night') return reject('You cannot do that in this part of the day.');
  const letter = letters.find((l) => l.id === order);
  if (!letter) return reject('That Commission is unavailable.');
  if (letter.status !== 'crafted') return reject('That step is already complete or unavailable.');
  const dream = db.dreams?.find(
    (d) => d.run === summary.run && d.order === order && d.id === letter.dream,
  );
  if (!dream || !validDream(dream)) return reject('Something went wrong. Try again.');
  const gold = payout(letter, dream.match);
  const trust = trustDelta(letter.trust, dream.match);
  const influenceDelta = deliveryInfluence(letter.visitor, dream);
  const delivered = {
    ...letter,
    status: 'delivered' as const,
    payout: gold,
    trust: letter.trust + trust,
    reply: null,
  };
  const unlocks = [...current.unlocks];
  if (
    !unlocks.includes('market') &&
    letters.some((l) => l.status === 'delivered' || l.status === 'resolved')
  )
    unlocks.push('market');
  db.deliveries = (db.deliveries ?? 0) + 1;
  (db.deliveryOrders ??= []).push(order);
  const stock = grantMilestones(db, unlocks);
  const result = {
    ok: true,
    request_id,
    revision: revision + 1,
    summary: { ...summary, gold: summary.gold + gold },
    changes: { gold, ap: 0, stock, discoveries: [], trust },
    letter: delivered,
    payout: gold,
    influenceDelta,
  } satisfies DeliverReply;
  const updated = {
    letters: letters.map((l) =>
      l.id === order
        ? delivered
        : l.visitor === letter.visitor
          ? { ...l, trust: delivered.trust }
          : l,
    ),
    unlocks,
    influence: current.influence.map((n, i) => n + influenceDelta[i]),
    nextStep:
      summary.day === 1 ? "Close the ledger for Orion's reply." : "Review tonight's ledger.",
  };
  return { ok: true as const, result, updated };
}

function applyEvent(
  current: WorkshopReply,
  payload: Exclude<EventInput, SaveDraft | Weave | EndDay>,
) {
  if ('replace' in payload) return startWorkshop(current, payload);
  if ('music' in payload) return savePreferences(current, payload);
  if ('to' in payload) return changePhase(current, payload);
  if ('choice' in payload) return decide(current, payload);
  if ('order' in payload) return askClue(current, payload);
  return repairLoom(current, payload);
}

function changePhase(current: WorkshopReply, { request_id, to }: Phase) {
  const { summary, letters } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (!summary.repaired) return reject('That part of the Workshop is still locked.');
  if (to === 'night' && needsLesson(current)) return reject("Finish Orion's lesson first.");
  if (to !== phaseTarget(summary.phase) || nightLocked(current))
    return reject('You cannot do that in this part of the day.');
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary: { ...summary, phase: to },
    changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    outstanding: outstanding(letters),
  } satisfies PhaseReply;
  let nextStep = current.nextStep;
  if (summary.day > 1)
    nextStep = to === 'night' ? "Review tonight's ledger." : 'Read your letters in Correspondence.';
  else if (!needsLesson(current))
    nextStep = to === 'night' ? "Deliver Orion's dream." : "Begin night to deliver Orion's dream.";
  return { ok: true as const, result, updated: { nextStep } };
}

function askable(letter: Letter) {
  return letter.status === 'available' || letter.status === 'accepted';
}

function askClue(current: WorkshopReply, { request_id, order }: AskClue) {
  const { summary } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (!summary.repaired) return reject('That part of the Workshop is still locked.');
  if (summary.phase === 'night') return reject('You cannot do that in this part of the day.');
  const letter = current.letters.find((item) => item.id === order);
  if (!letter) return reject('That Commission is unavailable.');
  if (!askable(letter)) return reject('That step is already complete or unavailable.');
  const { clue } = visitors[letter.visitor as keyof typeof visitors];
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary,
    changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    letter: { ...letter, clue, reply: null },
  } satisfies AskClueReply;
  const letters = current.letters.map((item) =>
    item.visitor === letter.visitor ? { ...item, clue } : item,
  );
  return { ok: true as const, result, updated: { letters } };
}

function decide(current: WorkshopReply, { request_id, order, choice }: Decision) {
  const { summary } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (!summary.repaired) return reject('That part of the Workshop is still locked.');
  if (summary.phase === 'night') return reject('You cannot do that in this part of the day.');
  const offer = current.letters.find((l) => l.id === order);
  if (!offer) return reject('That Commission is unavailable.');
  if (offer.status !== 'available') return reject('That step is already complete or unavailable.');
  if (choice === 'accept' && freePlaces(current.letters) <= 0)
    return reject('All three places are taken.');
  const lesson = summary.day === 1 && order === '1ORI';
  if (choice === 'decline' && lesson) return reject("Finish Orion's lesson first.");
  if (choice !== 'accept' && choice !== 'decline') return reject('Choose accept or decline.');
  const clue =
    choice === 'accept' ? visitors[offer.visitor as keyof typeof visitors].clue : offer.clue;
  const letter: Letter = {
    ...offer,
    status: choice === 'accept' ? 'accepted' : 'declined',
    clue,
    reply: null,
  };
  const letters = current.letters.map((l) => {
    if (l.id === order) return letter;
    return choice === 'accept' && l.visitor === offer.visitor ? { ...l, clue } : l;
  });
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary,
    changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    letter,
    placesLeft: freePlaces(letters),
  } satisfies DecideReply;
  const nextStep = lesson ? "Finish Orion's dream at the Loom." : current.nextStep;
  return { ok: true as const, result, updated: { letters, nextStep } };
}

function repairLoom(current: WorkshopReply, { request_id }: RepairLoom) {
  const { summary } = current;
  if (!summary) return reject('Start or continue a world first.');
  if (summary.phase !== 'morning') return reject('You cannot do that in this part of the day.');
  if (summary.repaired || summary.day !== 1)
    return reject('That step is already complete or unavailable.');
  if (current.letters.length) return reject('Something went wrong. Try again.');
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary: { ...summary, repaired: true },
    changes: { gold: 0, ap: 0, stock: [], discoveries: ['L01'], trust: 0 },
    letter: {
      id: '1ORI',
      visitor: 'ORI',
      request: visitors.ORI.request,
      tier: 'R',
      fee: fees.R,
      dueDay: 1,
      status: 'available',
      late: false,
      clue: null,
      trust: 0,
      dream: null,
      payout: null,
      reply: null,
    },
  } satisfies RepairLoomReply;
  return {
    ok: true as const,
    result,
    updated: {
      letters: [result.letter],
      unlocks: ['loom', 'correspondence'],
      nextStep: "Read Orion's letter.",
    },
  };
}

function startWorkshop(current: WorkshopReply, { request_id, replace }: NewGame) {
  if (current.summary && !replace) return reject('Confirm before replacing your current world.');
  const run = (current.summary?.run ?? 0) + 1;
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    run,
    summary: {
      run,
      status: 'active',
      day: 1,
      cycle: 1,
      phase: 'morning',
      gold: 120,
      ap: 6,
      repaired: false,
    },
    draft: { scene: '02', selection: '', order: null, slots: '', tree: '' },
    changes: {
      gold: 0,
      ap: 6,
      stock: starterStock,
      discoveries: [],
      trust: 0,
    },
  } satisfies NewGameReply;
  return {
    ok: true as const,
    result,
    updated: {
      draft: result.draft,
      influence: [0, 0, 0, 0, 0, 0],
      letters: [],
      unlocks: [],
      townSequence: 0,
      nextStep: 'Mend the Loom.',
    },
  };
}

function savePreferences(
  current: WorkshopReply,
  { request_id, music, effects, scale, labels, reduced, keys }: Preferences,
) {
  const settings = { music, effects, scale, labels, reduced, keys };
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
  const result = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary: current.summary,
    changes: { gold: 0, ap: 0, stock: [], discoveries: [], trust: 0 },
    settings,
  } satisfies PreferencesReply;
  return { ok: true as const, result, updated: { settings } };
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
    workshop: (db) => workshop(db, true),
    receipt: (db, { request_id }, role) => {
      if (typeof request_id !== 'string') return { ok: false, error: 'Missing request_id.' };
      if (blank.test(request_id)) return { ok: false, error: 'A request ID is required.' };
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
    commission: (db, { order }) => {
      if (order === undefined) return reject('Missing order.');
      const { summary, letters, revision } = workshop(db);
      if (summary?.status !== 'active') return reject('Start or continue a world first.');
      const letter = letters.find((l) => l.id === order);
      if (!letter) return reject('That Commission is unavailable.');
      const saved = db.dreams?.find(
        (d) => d.run === summary.run && d.order === order && d.id === letter.dream,
      );
      const dream = saved
        ? {
            id: saved.id,
            order: saved.order,
            recipe: saved.recipe,
            day: saved.day,
            slots: saved.slots,
            traits: saved.traits,
            match: saved.match,
          }
        : null;
      if (letter.dream !== null && (!dream || !validDream(dream)))
        return reject('Something went wrong. Try again.');
      const match = letter.status === 'crafted' && dream ? dream.match : null;

      const visitor = visitors[letter.visitor as keyof typeof visitors];
      const daytime = summary.phase !== 'night';
      return {
        ok: true,
        revision,
        letter,
        target: visitor.target,
        weights: Array.from('SWNAIMT', (trait) => (visitor.critical.includes(trait) ? 2 : 1)),
        required: visitor.required,
        forbidden: visitor.forbidden,
        canAsk: daytime && askable(letter),
        canAccept: daytime && letter.status === 'available' && freePlaces(letters) > 0,
        dream,
        projectedPayout: match === null ? null : payout(letter, match),
        trustDelta: match === null ? null : trustDelta(letter.trust, match),
      } satisfies CommissionReply;
    },
    supplies: (db) => {
      const { summary, revision, unlocks } = workshop(db);
      if (summary?.status !== 'active') return reject('Start or continue a world first.');
      return readSupplies(summary, revision, unlocks, db.stock, db.bundleClaimed, db.traded);
    },
    preview: (db, { order, slots }) => {
      if (order === undefined) return reject('Missing order.');
      if (slots === undefined) return reject('Missing slots.');
      const { summary, letters, revision } = workshop(db);
      if (summary?.status !== 'active') return reject('Start or continue a world first.');
      const letter = letters.find((l) => l.id === order);
      if (order && !letter) return reject('That Commission is unavailable.');
      return readPreview(summary, revision, letter, String(slots), db.stock, db.discoveries);
    },
    ledger: (db, { day }) => readLedger(db, workshop(db), day),
    // pana:mock-query (npm run trick:add inserts query handlers above this line)
  },
  event: {
    preferences: (db, input) => commit(db, 'preferences', input),
    new_game: (db, input) => commit(db, 'new_game', input),
    repair_loom: (db, input) => commit(db, 'repair_loom', input),
    ask_clue: (db, input) => commit(db, 'ask_clue', input),
    decide: (db, input) => commit(db, 'decide', input),
    save_draft: (db, input) => commit(db, 'save_draft', input),
    weave: (db, input) => commit(db, 'weave', input),
    phase: (db, input) => commit(db, 'phase', input),
    deliver: (db, input) => commit(db, 'deliver', input),
    end_day: (db, input) => commit(db, 'end_day', input),
    // pana:mock-event (npm run trick:add inserts event handlers above this line)
  },
};

function read(): Db {
  const db: Db = JSON.parse(localStorage.getItem(KEY) || 'null') || seed();
  // Earlier mock saves stored the Workshop presentation directly on the letters.
  if (db.workshop && !db.highlights && db.workshop.letters.some((l) => l.highlighted)) {
    const letters = db.workshop.letters;
    db.highlights = letters.filter((l) => l.highlighted).map((l) => l.id);
    for (const letter of letters) delete letter.highlighted;
    letters.sort((a, b) => b.dueDay - a.dueDay || a.id.localeCompare(b.id));
  }
  return db;
}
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
