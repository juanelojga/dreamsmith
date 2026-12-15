import type { Dream, LedgerDay, LedgerReply, Letter, Summary, WorkshopReply } from '../lib/api';
import { outstanding } from '../lib/counter';
import { validDream } from './dream';
import { payout } from './preview';

type Line = LedgerDay['lines'][number];
export interface LedgerHistory {
  lines?: Line[];
  closedDays?: Record<number, LedgerDay>;
}

function totals(day: number, gold: number, lines: Line[]): LedgerDay {
  const revenue = lines.reduce((sum, line) => sum + Math.max(0, line.gold), 0);
  const purchases = lines.reduce((sum, line) => sum - Math.min(0, line.gold), 0);
  const overhead = day <= 2 ? 0 : Math.min(gold, 5);
  return {
    lines,
    opening: gold - revenue + purchases,
    revenue,
    purchases,
    overhead,
    waived: 5 - overhead,
    closing: gold - overhead,
  };
}

interface Transfer {
  summary: Summary | null;
  changes: Pick<Line, 'stock' | 'gold' | 'ap'>;
  letter?: Letter;
  influenceDelta?: number[];
}

// Called only on a fresh successful Event, never when replaying a receipt.
export function recordTransfers(
  db: LedgerHistory,
  event: string,
  current: WorkshopReply,
  result: Transfer,
) {
  const { gold, ap, stock } = result.changes;
  const { letter } = result;
  if (event === 'new_game') {
    db.lines = [{ kind: 'Start', source: event, gold, ap, stock }];
    db.closedDays = {};
  } else if (event === 'weave' && letter) {
    (db.lines ??= []).push({ kind: 'Weave', source: letter.id, gold, ap, stock });
  } else if (event === 'deliver' && letter) {
    (db.lines ??= []).push({
      kind: 'Delivery',
      source: letter.id,
      gold,
      ap,
      stock,
      dream: letter.dream ?? undefined,
      influenceDelta: result.influenceDelta,
    });
  } else if (event === 'end_day' && current.summary && result.summary) {
    const { day, gold: available, ap: unused } = current.summary;
    const closed = totals(day, available, db.lines ?? []);
    closed.lines.push({
      kind: 'Overhead',
      source: event,
      gold: -closed.overhead,
      ap: 0,
      stock: [],
    });
    if (unused)
      closed.lines.push({ kind: 'Unused AP', source: event, gold: 0, ap: -unused, stock: [] });
    (db.closedDays ??= {})[day] = closed;
    db.lines = [{ kind: 'Dawn', source: event, gold: 0, ap: result.summary.ap, stock: [] }];
  }
}

export function readLedger(
  db: LedgerHistory & { dreams?: (Dream & { run: number })[] },
  current: WorkshopReply,
  value: unknown,
) {
  const fail = (error: string) => ({ ok: false as const, error });
  if (value === undefined) return fail('Missing day.');
  const raw = String(value).trim();
  if (!/^[+-]?\d(?:_?\d)*$/.test(raw)) return fail('day must be a whole number.');
  const { summary, revision, letters } = current;
  if (summary?.status !== 'active') return fail('Start or continue a world first.');
  const day = Number(raw.replaceAll('_', ''));
  if (day < 1 || day > summary.day) return fail('Choose a day you have reached.');
  const closed = day < summary.day;
  const page = closed ? db.closedDays?.[day] : totals(day, summary.gold, db.lines ?? []);
  if (!page) return fail('Something went wrong. Try again.');
  const work: LedgerReply['outstanding'] = [];
  const warnings: string[] = [];
  for (const letter of closed ? [] : outstanding(letters)) {
    let onTimeFee = letter.fee;
    let lateFee = Math.round(letter.fee * 0.9);
    if (letter.status === 'crafted') {
      const dream = db.dreams?.find(
        (d) => d.run === summary.run && d.id === letter.dream && d.order === letter.id,
      );
      if (!dream || !validDream(dream)) return fail('Something went wrong. Try again.');
      onTimeFee = payout({ ...letter, late: false }, dream.match);
      lateFee = payout({ ...letter, late: true }, dream.match);
    }
    work.push({ ...letter, onTimeFee, lateFee });
    if (!letter.late && letter.dueDay <= day) warnings.push(letter.id);
  }
  return { ok: true, revision, ...page, closed, outstanding: work, warnings } satisfies LedgerReply;
}
