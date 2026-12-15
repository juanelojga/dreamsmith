import { ingredients, reactions, visitors } from '../../../backend/catalog-1.json';
import type { Letter, PreviewReply, Reaction, Summary } from '../lib/api';
import { layerTraits, traitKeys } from '../lib/traits';

export function payout(letter: Letter, match: number) {
  return Math.round((letter.fee * (50 + match) * (letter.late ? 9 : 10)) / 1000);
}

function scoreDraft(ids: string[], letter: Letter | undefined, lesson: boolean) {
  const totals = [0, 0, 0, 0, 0, 0, 2000];
  const motifs = new Set<string>();
  const contributions: PreviewReply['contributions'] = [];
  const threads: Reaction[] = [];
  const empty: number[] = [];
  ids.forEach((item, i) => {
    if (item === '-') {
      empty.push(i + 1);
      return;
    }
    const { motif, traits: base } = ingredients[item as keyof typeof ingredients];
    motifs.add(motif);
    const index = layerTraits[i];
    const bonus = base[index] * 35;
    base.forEach((value, j) => (totals[j] += 100 * value));
    totals[index] += bonus;
    contributions.push({ slot: i + 1, item, base, bonus });
    if (lesson || !i) return;
    for (const [id, { pair, name, delta }] of Object.entries(reactions)) {
      if (pair[0] !== ids[i - 1] || pair[1] !== item) continue;
      for (const [key, value] of Object.entries(delta))
        totals[traitKeys.indexOf(key)] += 100 * value;
      threads.push({ left: i, id, name, delta });
    }
  });
  const traits = totals.map((n) => Math.min(100, Math.max(0, Math.round(n / 100))));
  const penalties = { required: 0, forbidden: 0 };
  let match = null;
  if (letter && !empty.length) {
    const { critical, required, forbidden, target } =
      visitors[letter.visitor as keyof typeof visitors];
    if (!motifs.has(required)) penalties.required = 15;
    if (forbidden && motifs.has(forbidden)) penalties.forbidden = 20;
    const weights = Array.from(traitKeys, (k) => (critical.includes(k) ? 2 : 1));
    const divisor = weights.reduce((sum, w) => sum + w, 0);
    const diff = traits.reduce((sum, t, i) => sum + weights[i] * Math.abs(t - target[i]), 0);
    match = Math.max(
      0,
      Math.round(((100 - penalties.required - penalties.forbidden) * divisor - diff) / divisor),
    );
  }
  return {
    traits,
    stable: traits[6] >= 20,
    match,
    payout: letter && match !== null ? payout(letter, match) : null,
    penalties,
    motifs: [...motifs],
    contributions,
    reactions: threads,
    empty,
  };
}

function reasonFor(
  summary: Summary,
  letter: Letter | undefined,
  score: ReturnType<typeof scoreDraft>,
  short: boolean,
) {
  if (!letter) return 'That Commission is unavailable.';
  if (!summary.repaired) return 'That part of the Workshop is still locked.';
  if (summary.phase === 'night') return 'You cannot do that in this part of the day.';
  if (letter.status !== 'accepted') return 'That step is already complete or unavailable.';
  if (score.empty.length) return 'Fill all five sockets before weaving.';
  if (short) return 'You do not have enough of those ingredients.';
  if (!summary.ap) return 'You do not have enough action points.';
  if (!score.stable && letter.tier !== 'X') return 'This dream needs at least 20 stability.';
  return null;
}

export function evaluate(
  summary: Summary,
  letter: Letter | undefined,
  slots: string,
  stock: Record<string, number> = {},
) {
  const ids = slots.split(',');
  if (ids.length !== 5 || ids.some((id) => id !== '-' && !Object.hasOwn(ingredients, id)))
    return {
      ok: false as const,
      error: 'Choose five valid slots, using a blank for an empty one.',
    };
  const compare = (items: string[]) => scoreDraft(items, letter, summary.day === 1);
  const result = compare(ids);
  const counts: Record<string, number> = {};
  for (const item of ids) if (item !== '-') counts[item] = (counts[item] ?? 0) + 1;
  const missing = Object.entries(counts)
    .map(([item, qty]) => ({ item, deficit: qty - (stock[item] ?? 0) }))
    .filter((row) => row.deficit > 0);
  const reason = reasonFor(summary, letter, result, !!missing.length);
  return { ok: true as const, result, ids, counts, missing, reason, compare };
}

export function readPreview(
  summary: Summary,
  revision: number,
  letter: Letter | undefined,
  slots: string,
  stock: Record<string, number> = {},
  known: string[] = [],
) {
  const score = evaluate(summary, letter, slots, stock);
  if (!score.ok) return score;
  const { result, ids, counts, missing, reason, compare } = score;
  const spare = Object.keys(ingredients)
    .filter((item) => stock[item] > (counts[item] ?? 0))
    .sort();
  const alternatives: PreviewReply['alternatives'] = [];
  ids.forEach((current, i) => {
    let best = -1;
    let option: PreviewReply['alternatives'][number] | undefined;
    for (const item of spare) {
      if (item === current) continue;
      const { traits, stable, match, payout } = compare(ids.map((id, j) => (j === i ? item : id)));
      // Sorted by ID already. Legal stability outranks every possible score.
      const rank = (stable || letter?.tier === 'X' ? 101 : 0) + (match ?? 0);
      if (rank <= best) continue;
      best = rank;
      option = { slot: i + 1, item, traits, stable, match, payout };
    }
    if (option) alternatives.push(option);
  });
  return {
    ok: true,
    revision,
    ...result,
    reactions: result.reactions.map((pair) =>
      known.includes(pair.id) ? pair : { left: pair.left },
    ),
    missing,
    reason,
    canWeave: reason === null,
    alternatives,
  } satisfies PreviewReply;
}
