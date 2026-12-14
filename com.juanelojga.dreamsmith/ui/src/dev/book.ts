import {
  visitors,
  domains,
  routes,
  discoveries,
  ingredients,
} from '../../../backend/catalog-1.json';
import type { BookPage } from '../lib/api';

export function heading({ id, run, cycle, destiny, emphasis }: BookPage) {
  return { id, run, cycle, destiny, emphasis };
}

export function publicPage(page: BookPage): BookPage {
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
    ledger: page.ledger.map(
      ({ day, opening, revenue, purchases, overhead, waived, closing, lines }) => ({
        day,
        opening,
        revenue,
        purchases,
        overhead,
        waived,
        closing,
        lines: lines.map(({ kind, source, gold, ap, stock }) => ({
          kind,
          source,
          gold,
          ap,
          stock: stock.map(({ item, quantity }) => ({ item, quantity })),
        })),
      }),
    ),
    forecast: { fits, affinity, prior, alignment, scores, leader, tieBreak },
    bestDream: dream,
  };
}

function sequence(slots: string) {
  const items = slots.split(',');
  return items.length === 5 && items.every((item) => Object.hasOwn(ingredients, item));
}

function validDay({
  day,
  opening,
  revenue,
  purchases,
  overhead,
  waived,
  closing,
  lines,
}: BookPage['ledger'][number]) {
  return (
    [day, opening, revenue, purchases, overhead, waived, closing].every(Number.isInteger) &&
    lines.every(
      ({ kind, source, gold, ap, stock }) =>
        typeof kind === 'string' &&
        typeof source === 'string' &&
        Number.isInteger(gold) &&
        Number.isInteger(ap) &&
        stock.every(
          ({ item, quantity }) => Object.hasOwn(ingredients, item) && Number.isInteger(quantity),
        ),
    )
  );
}

function validHighlight({ bestDream, routes: visited }: BookPage) {
  if (bestDream === null) {
    const expected = Object.keys(routes);
    return visited.length === expected.length && expected.every((route) => visited.includes(route));
  }
  const { id, visitor, slots, order, traits, recipe, day, match, payout } = bestDream;
  return (
    !visited.length &&
    Object.hasOwn(visitors, visitor) &&
    sequence(slots) &&
    traits.length === 7 &&
    traits.every(Number.isInteger) &&
    typeof order === 'string' &&
    [id, recipe, day, match, payout].every(Number.isInteger)
  );
}

function validForecast({ forecast, destiny }: BookPage) {
  const { leader, tieBreak, fits, affinity, prior, alignment, scores } = forecast;
  return (
    leader === destiny &&
    (tieBreak === null || typeof tieBreak === 'string') &&
    [fits, affinity, prior, alignment, scores].every(
      (vector, i) =>
        vector.length === (i === 0 ? 3 : 6) &&
        vector.every((n) => Number.isFinite(n) && n >= 0 && n <= 100),
    )
  );
}

export function readable(page: BookPage) {
  const authors: Record<string, { replies: string[] }> = visitors;
  return (
    Object.hasOwn(domains, page.destiny) &&
    Object.hasOwn(domains, page.illustration) &&
    ['Growth', 'Discovery', 'Renewal'].includes(page.emphasis) &&
    page.replies.every((r) => authors[r.visitor]?.replies.includes(r.text)) &&
    page.details.every((detail) => typeof detail === 'string') &&
    page.discoveries.every((id) => Object.hasOwn(discoveries, id)) &&
    page.recipes.every((recipe) => Number.isInteger(recipe.id) && sequence(recipe.slots)) &&
    Number.isInteger(page.closing) &&
    page.ledger.every(validDay) &&
    validForecast(page) &&
    validHighlight(page)
  );
}
