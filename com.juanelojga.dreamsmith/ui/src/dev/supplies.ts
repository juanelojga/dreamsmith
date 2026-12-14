import { ingredients, routes } from '../../../backend/catalog-1.json';
import type { Ingredient, Summary, SuppliesReply, SupplyStatus } from '../lib/api';

export function readSupplies(
  summary: Summary,
  revision: number,
  unlocks: string[],
  owned: Record<string, number> = {},
  claimed = false,
  traded = false,
): SuppliesReply {
  const lesson = summary.day === 1;
  const stall = lesson ? 'locked' : summary.phase === 'night' ? 'night' : 'open';
  const trip = stall === 'open' && summary.ap < 2 ? 'lowAP' : stall;
  const bundle = lesson ? 'locked' : claimed ? 'claimed' : summary.gold ? 'needsZeroGold' : 'open';
  const barter =
    lesson || !unlocks.includes('market')
      ? 'locked'
      : traded
        ? 'traded'
        : stall === 'night'
          ? 'night'
          : owned.PEA
            ? 'open'
            : 'needsPearl';
  const bloom = unlocks.includes('blooming');
  const reserve = bloom ? ['MOO', 'BUD', 'IDE', 'OCE', 'KTE', 'PEA', 'LAU'] : [];
  const destinations = Object.entries(routes).map(([id, { name, guarantee, bonuses }]) => ({
    id,
    name,
    guarantee,
    bonuses,
    apCost: 2,
  }));

  function sources(id: string, item: (typeof ingredients)[keyof typeof ingredients]) {
    if (id === 'ECH') return [{ id: 'barter', status: barter }] as const;
    if (item.price === null) {
      const earned = bloom || (item.source === 'Tree takes root' && unlocks.includes('rooted'));
      return [{ id: 'tree', status: earned ? 'granted' : 'locked' }] as const;
    }
    const result: { id: string; status: SupplyStatus }[] = [{ id: 'stall', status: stall }];
    for (const route of destinations) {
      if (route.guarantee === id || route.bonuses.includes(id))
        result.push({ id: route.id, status: trip });
    }
    if (item.source === 'Common') result.push({ id: 'bundle', status: bundle });
    return result;
  }
  const items: Ingredient[] = Object.entries(ingredients).map(([id, item]) => ({
    id,
    ...item,
    available: !!owned[id],
    sources: [...sources(id, item)],
  }));
  return {
    ok: true,
    revision,
    items,
    stock: items.map(({ id }) => ({ item: id, quantity: owned[id] ?? 0 })),
    routes: lesson ? [] : destinations,
    bundleAvailable: bundle === 'open',
    barterAvailable: barter === 'open',
    reserve: reserve.map((item) => ({ item, quantity: 1 })),
  };
}
