// The only file that knows handler names. Components and stores call this, never the SDK.
import type { Result, TrickSdk } from './sdk';

export interface Summary {
  run: number;
  status: 'active';
  day: number;
  cycle: number;
  phase: 'morning' | 'afternoon' | 'night';
  gold: number;
  ap: number;
  repaired: boolean;
}

export interface Letter {
  highlighted?: boolean;
  /** One-based delivery order for replies opened at the latest dawn. */
  replyOrder?: number;
  id: string;
  visitor: string;
  request: string;
  tier: 'R' | 'P' | 'L' | 'X';
  fee: number;
  dueDay: number;
  status: 'available' | 'accepted' | 'crafted' | 'delivered' | 'resolved' | 'declined' | 'expired';
  late: boolean;
  clue: string | null;
  trust: number;
  dream: number | null;
  payout: number | null;
  reply: string | null;
}

export interface Draft {
  scene: string;
  selection: string;
  order: string | null;
  slots: string;
  tree: string;
}

export const deliverEvent = 'deliver';
export type Deliver = { request_id: string; revision: number; order: string };
export interface DeliverReply extends WorkshopEvent {
  summary: Summary;
  letter: Letter;
  payout: number;
  influenceDelta: number[];
}

export const endDayEvent = 'end_day';
export type EndDay = { request_id: string; revision: number; accept_late: boolean };
export interface EndDayReply extends WorkshopEvent {
  summary: Summary;
  closedDay: number;
  balance: number;
  replies: BookPage['replies'];
  letters: Letter[];
}

export const phaseEvent = 'phase';
export type Phase = { request_id: string; revision: number; to: 'afternoon' | 'night' };
export interface PhaseReply extends WorkshopEvent {
  summary: Summary;
  outstanding: Letter[];
}

export const weaveEvent = 'weave';
export type Weave = { request_id: string; revision: number; order: string; slots: string };
export interface Reaction {
  left: number;
  id: string;
  name: string;
  delta: Record<string, number>;
}
export interface WeaveReply extends WorkshopEvent {
  summary: Summary;
  dream: Dream;
  recipe: number;
  letter: Letter;
  reactions: Reaction[];
}

export const draftEvent = 'save_draft';
export type SaveDraft = Omit<Draft, 'order'> & {
  order: string;
  request_id: string;
  revision: number;
};
export interface SaveDraftReply extends WorkshopEvent {
  summary: Summary;
  draft: Draft;
}

export type Settings = {
  music: number;
  effects: number;
  scale: number;
  labels: boolean;
  reduced: boolean;
  keys: string;
};

export type Preferences = Settings & { request_id: string; revision: number };

export const askEvent = 'ask_clue';
export type AskClue = { request_id: string; revision: number; order: string };

export const decisionEvent = 'decide';
export type Decision = {
  request_id: string;
  revision: number;
  order: string;
  choice: 'accept' | 'decline';
};
export interface DecideReply extends WorkshopEvent {
  summary: Summary;
  letter: Letter;
  placesLeft: number;
}

export const repairEvent = 'repair_loom';
export type RepairLoom = { request_id: string; revision: number };
export type NewGame = { request_id: string; revision: number; replace: boolean };

interface WorkshopEvent extends Result {
  request_id: string;
  revision: number;
  summary: Summary | null;
  changes: {
    gold: number;
    ap: number;
    stock: { item: string; quantity: number }[];
    discoveries: string[];
    trust: number;
  };
}

export interface NewGameReply extends WorkshopEvent {
  summary: Summary;
  run: number;
  draft: Draft;
}

export interface RepairLoomReply extends WorkshopEvent {
  summary: Summary;
  letter: Letter;
}

export interface AskClueReply extends WorkshopEvent {
  summary: Summary;
  letter: Letter & { clue: string };
}

export interface PreferencesReply extends WorkshopEvent {
  settings: Settings;
}

export interface WorkshopReply extends Result {
  revision: number;
  summary: Summary | null;
  letters: Letter[];
  draft: Draft | null;
  settings: Settings;
  unlocks: string[];
  influence: number[];
  townSequence: number;
  bookCount: number;
  nextStep: string;
}

export type Destiny = keyof typeof import('../../../backend/catalog-1.json').domains;

export interface Celebration {
  id: number;
  run: number;
  cycle: number;
  destiny: Destiny;
  emphasis: 'Growth' | 'Discovery' | 'Renewal';
}

export interface BookPage extends Celebration {
  illustration: Destiny;
  details: string[];
  replies: { visitor: string; text: string }[];
  recipes: { id: number; slots: string }[];
  discoveries: string[];
  ledger: (LedgerDay & { day: number })[];
  closing: number;
  forecast: {
    fits: number[];
    affinity: number[];
    prior: number[];
    alignment: number[];
    scores: number[];
    leader: Destiny;
    tieBreak: string | null;
  };
  bestDream: (Dream & { visitor: string; payout: number }) | null;
  routes: string[];
}

export interface BookReply extends Result {
  revision: number;
  entries: Celebration[];
  entry: BookPage | null;
}

export interface EventResult extends Result {
  request_id: string;
  revision: number;
  run?: number;
  draft?: Draft;
  summary?: Summary | null;
  letter?: Letter;
  placesLeft?: number;
  influenceDelta?: number[];
  settings?: Settings;
  dream?: { id: number; slots: string; match: number };
  reactions?: Reaction[];
  replies?: BookPage['replies'];
  changes?: {
    gold: number;
    ap: number;
    trust?: number;
    stock?: { item: string; quantity: number }[];
    discoveries?: string[];
  };
}

export type ReceiptReply = Result & { revision: number } & (
    | { found: false; event: null; result: null }
    | { found: true; event: string; result: EventResult }
  );

export interface Dream {
  id: number;
  order: string;
  recipe: number;
  slots: string;
  day: number;
  traits: number[];
  match: number;
}

export interface CommissionReply extends Result {
  revision: number;
  letter: Letter;
  target: number[];
  weights: number[];
  required: string;
  forbidden: string | null;
  canAsk: boolean;
  canAccept: boolean;
  dream: Dream | null;
  projectedPayout: number | null;
  trustDelta: number | null;
}

export type SupplyStatus =
  | 'open'
  | 'locked'
  | 'night'
  | 'lowAP'
  | 'needsZeroGold'
  | 'claimed'
  | 'needsPearl'
  | 'traded'
  | 'granted';

export interface Ingredient {
  id: string;
  name: string;
  family: string;
  traits: number[];
  price: number | null;
  motif: string;
  domain: string;
  source: string;
  available: boolean;
  sources: { id: string; status: SupplyStatus }[];
}

export interface SuppliesReply extends Result {
  revision: number;
  items: Ingredient[];
  stock: { item: string; quantity: number }[];
  routes: { id: string; name: string; guarantee: string; bonuses: string[]; apCost: number }[];
  bundleAvailable: boolean;
  barterAvailable: boolean;
  reserve: { item: string; quantity: number }[];
}

export interface Projection {
  traits: number[];
  stable: boolean;
  match: number | null;
  payout: number | null;
}

export interface PreviewReply extends Result, Projection {
  revision: number;
  // Socket numbers start at one. The layer bonus is in hundredths of a trait point.
  contributions: { slot: number; item: string; base: number[]; bonus: number }[];
  motifs: string[];
  reactions: ({ left: number } | Reaction)[];
  missing: { item: string; deficit: number }[];
  empty: number[];
  penalties: { required: number; forbidden: number };
  canWeave: boolean;
  reason: string | null;
  alternatives: (Projection & { slot: number; item: string })[];
}

export interface LedgerDay {
  opening: number;
  revenue: number;
  purchases: number;
  overhead: number;
  waived: number;
  closing: number;
  lines: {
    kind: string;
    source: string;
    dream?: number;
    influenceDelta?: number[];
    gold: number;
    ap: number;
    stock: { item: string; quantity: number }[];
  }[];
}

export interface LedgerReply extends Result, LedgerDay {
  revision: number;
  outstanding: (Letter & { onTimeFee: number; lateFee: number })[];
  warnings: string[];
  closed: boolean;
}

// pana:types (npm run trick:add inserts reply types above this line)

export class HandlerError extends Error {}

/** A handler can fail two ways: the SDK throws (non-2xx), or it returns { ok: false }. */
export async function call<T extends Result>(request: Promise<T>): Promise<T> {
  const r = await request;
  if (r && r.ok === false) throw new HandlerError(r.error || 'Something went wrong');
  return r;
}

export function createApi(trick: TrickSdk) {
  return {
    trickId: trick.id,
    overview: async () => (await call(trick.query<Result & { count: number }>('overview'))).count,
    workshop: () => call(trick.query<WorkshopReply>('workshop')),
    preferences: (input: Preferences) =>
      call(trick.sendEvent<PreferencesReply>('preferences', input)),
    book: (input: { entry: string }) => call(trick.query<BookReply>('book', input)),
    receipt: (input: { request_id: string }) => call(trick.query<ReceiptReply>('receipt', input)),
    newGame: (input: NewGame) => call(trick.sendEvent<NewGameReply>('new_game', input)),
    repairLoom: (input: RepairLoom) => call(trick.sendEvent<RepairLoomReply>(repairEvent, input)),
    commission: (input: { order: string }) =>
      call(trick.query<CommissionReply>('commission', input)),
    askClue: (input: AskClue) => call(trick.sendEvent<AskClueReply>(askEvent, input)),
    decide: (input: Decision) => call(trick.sendEvent<DecideReply>(decisionEvent, input)),
    supplies: () => call(trick.query<SuppliesReply>('supplies')),
    preview: (input: { order: string; slots: string }) =>
      call(trick.query<PreviewReply>('preview', input)),
    saveDraft: (input: SaveDraft) => call(trick.sendEvent<SaveDraftReply>(draftEvent, input)),
    weave: (input: Weave) => call(trick.sendEvent<WeaveReply>(weaveEvent, input)),
    phase: (input: Phase) => call(trick.sendEvent<PhaseReply>(phaseEvent, input)),
    deliver: (input: Deliver) => call(trick.sendEvent<DeliverReply>(deliverEvent, input)),
    ledger: (input: { day: string }) => call(trick.query<LedgerReply>('ledger', input)),
    endDay: (input: EndDay) => call(trick.sendEvent<EndDayReply>(endDayEvent, input)),
    // pana:api (npm run trick:add inserts methods above this line)
  };
}

export type Api = ReturnType<typeof createApi>;
