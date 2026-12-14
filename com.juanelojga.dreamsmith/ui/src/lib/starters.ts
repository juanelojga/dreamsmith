import { ingredients } from '../../../backend/catalog-1.json';

export const starterStock = Object.entries(ingredients)
  .filter(([, jar]) => jar.source === 'Common')
  .map(([item]) => ({ item, quantity: 2 }));
