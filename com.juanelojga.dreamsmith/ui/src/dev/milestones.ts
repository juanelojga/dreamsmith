import { milestones } from '../../../backend/catalog-1.json';

interface Progress {
  deliveries?: number;
  visitedRoutes?: string[];
  stock?: Record<string, number>;
}

export function grantMilestones(db: Progress, unlocks: string[]) {
  const stock = (db.stock ??= {});
  const visited = new Set(db.visitedRoutes).size;
  const gifts: { item: string; quantity: number }[] = [];
  for (const stage of ['rooted', 'blooming'] as const) {
    if (unlocks.includes('blooming') || unlocks.includes(stage)) continue;
    const { deliveries, routes, grants } = milestones[stage];
    if ((db.deliveries ?? 0) < deliveries && visited < routes) continue;
    if (stage === 'blooming') unlocks.splice(unlocks.indexOf('rooted'), 1);
    unlocks.push(stage);
    for (const item of grants) {
      stock[item] = (stock[item] ?? 0) + 1;
      gifts.push({ item, quantity: 1 });
    }
  }
  return gifts;
}
