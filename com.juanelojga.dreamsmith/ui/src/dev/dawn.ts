import { visitors, fees, routes, ingredients } from '../../../backend/catalog-1.json';
import type {
  BookPage,
  Dream,
  EndDay,
  EndDayReply,
  LedgerDay,
  Letter,
  WorkshopReply,
} from '../lib/api';
import { readLedger, type LedgerHistory } from './ledger';

export interface DawnState {
  highlights?: string[];
  featured?: Record<string, number>;
  latestNeighbor?: Visitor;
  book?: BookPage[];
  latestRoute?: string;
  deliveryOrders?: string[];
  dreams?: (Dream & { run: number })[];
  discoveries?: string[];
  bundleClaimed?: boolean;
}

type Visitor = keyof typeof visitors;
const table = Object.keys(visitors) as Visitor[];
const reject = (error: string) => ({ ok: false as const, error });

function rank(db: DawnState, run: number, day: number, eligible: Visitor[], letters: Letter[]) {
  const pivot = (run + day) % table.length;
  const tied = [...table.slice(pivot), ...table.slice(0, pivot)].filter((v) =>
    eligible.includes(v),
  );
  const featured = (db.featured ??= {});
  const selected = new Set<Visitor>();
  function add(v: Visitor) {
    if (selected.size < 4 && eligible.includes(v)) selected.add(v);
  }
  if (db.latestNeighbor) add(db.latestNeighbor);
  const celebration = db.book?.find(
    (page) => page.run === run && page.ledger.at(-1)?.day === day - 1,
  );
  const guest = eligible.find((v) => visitors[v].domain === celebration?.destiny);
  if (guest) add(guest);
  const neverFirst = tied
    .filter((v) => !selected.has(v))
    .sort((a, b) => (featured[a] ?? 0) - (featured[b] ?? 0));
  if (neverFirst.length) add(neverFirst[0]);
  const last = db.deliveryOrders?.at(-1);
  const recipient = letters.find((l) => l.id === last);
  if (recipient) add(recipient.visitor as Visitor);
  if (db.latestRoute) add(routes[db.latestRoute as keyof typeof routes].visitor as Visitor);
  const slots = db.dreams?.find((d) => d.run === run && d.order === last)?.slots.split(',');
  if (slots) {
    const motifs = slots.map((i) => ingredients[i as keyof typeof ingredients].motif);
    for (const v of tied) if (motifs.includes(visitors[v].required)) add(v);
  }
  for (const v of tied) add(v);
  for (const v of selected) featured[v] = day;
  return selected;
}

export function workshopLetters(letters: Letter[], highlights: string[] = [], dawn?: LedgerDay) {
  const visible = letters
    .filter((l) => l.status !== 'declined' && l.status !== 'expired')
    .map((l) => (l.status === 'resolved' ? l : { ...l, reply: null }));
  const replies =
    dawn?.lines.filter((line) => line.kind === 'Delivery').map((line) => line.source) ?? [];
  if (!highlights.length && !replies.length) return visible;
  const priority = new Map(highlights.map((id, i) => [id, i]));
  return visible
    .map((l) => {
      if (priority.has(l.id)) return { ...l, highlighted: true };
      const position = replies.indexOf(l.id);
      return position >= 0 && l.status === 'resolved' ? { ...l, replyOrder: position + 1 } : l;
    })
    .sort(
      (a, b) =>
        (priority.get(a.id) ?? highlights.length) - (priority.get(b.id) ?? highlights.length),
    );
}

export function closeDay(
  db: DawnState & LedgerHistory,
  current: WorkshopReply,
  { request_id, accept_late }: EndDay,
) {
  const { summary, letters } = current;
  if (summary?.status !== 'active') return reject('Start or continue a world first.');
  if (!summary.repaired) return reject('That part of the Workshop is still locked.');
  if (summary.day === 1 && !letters.some((l) => l.id === '1ORI' && l.status === 'delivered'))
    return reject("Finish Orion's lesson first.");
  if (summary.phase !== 'night') return reject('You cannot do that in this part of the day.');
  const ledger = readLedger(db, current, summary.day);
  if (!ledger.ok) return ledger;
  const carried = ledger.outstanding;
  if (!accept_late && ledger.warnings.length)
    return reject('Review the late fees before ending the day.');
  const day = summary.day + 1;
  const delivered = letters.filter((l) => l.status === 'delivered');
  const order = db.deliveryOrders ?? delivered.map((l) => l.id);
  delivered.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const discoveries: string[] = [];
  const replies: EndDayReply['replies'] = [];
  for (const letter of delivered) {
    const visitor = letter.visitor as Visitor;
    const dream = db.dreams?.find((d) => d.run === summary.run && d.order === letter.id);
    if (!dream) return reject('Something went wrong. Try again.');
    const text = visitors[visitor].replies[dream.match >= 85 ? 0 : dream.match >= 50 ? 1 : 2];
    replies.push({ visitor, text });
    const id = 'C0' + (table.indexOf(visitor) + 1);
    if (!db.discoveries?.includes(id)) discoveries.push(id);
  }
  const eligible = table.filter((v) => !carried.some((l) => l.visitor === v));
  const selected = rank(db, summary.run, day, eligible, letters);
  db.highlights = [...selected].map((visitor) => day + visitor);
  const offers = eligible.sort().map((visitor): Letter => {
    const previous = letters.find((l) => l.visitor === visitor);
    const { request, tier, clue } = visitors[visitor];
    return {
      id: day + visitor,
      visitor,
      request,
      tier: tier as Letter['tier'],
      fee: fees[tier as Letter['tier']],
      dueDay: day,
      status: 'available',
      late: false,
      clue: previous?.clue ? clue : null,
      trust: previous?.trust ?? 0,
      dream: null,
      payout: null,
      reply: null,
    };
  });
  const history = letters
    .map((row): Letter => {
      const letter = { ...row };
      if (letter.status === 'available') letter.status = 'expired';
      if (letter.status === 'delivered') {
        letter.status = 'resolved';
        letter.reply = replies.find((r) => r.visitor === letter.visitor)!.text;
      }
      if (ledger.warnings.includes(row.id)) letter.late = true;
      return letter;
    })
    .sort((a, b) => b.dueDay - a.dueDay || a.id.localeCompare(b.id));
  const all = [...offers, ...history];
  const balance = ledger.closing;
  const result: EndDayReply = {
    ok: true,
    request_id,
    revision: current.revision + 1,
    summary: { ...summary, day, gold: balance, ap: 6, phase: 'morning' },
    changes: { gold: balance - summary.gold, ap: 6 - summary.ap, stock: [], discoveries, trust: 0 },
    closedDay: summary.day,
    balance,
    replies,
    letters: workshopLetters(all, db.highlights, ledger),
  };
  const draft = current.draft && { ...current.draft };
  if (draft) {
    if (draft.order && !carried.some((l) => l.id === draft.order)) {
      draft.order = null;
      draft.slots = '';
    }
    const emptyLoom =
      ['17', '18', '20'].includes(draft.scene) && !draft.order && !draft.slots && !draft.selection;
    const closedSelection = history.some(
      (l) => l.id === draft.selection && (l.status === 'declined' || l.status === 'expired'),
    );
    if (closedSelection || emptyLoom || ['02', '03', '22', '23'].includes(draft.scene)) {
      draft.scene = '04';
      draft.selection = '';
    }
  }
  db.bundleClaimed = false;
  db.discoveries = [...(db.discoveries ?? []), ...discoveries];
  const unlocks = [
    ...new Set(['loom', 'correspondence', 'map', 'stall', 'journal', ...current.unlocks]),
  ];
  return {
    ok: true as const,
    result,
    updated: { draft, letters: all, unlocks, nextStep: 'Read your letters in Correspondence.' },
  };
}
