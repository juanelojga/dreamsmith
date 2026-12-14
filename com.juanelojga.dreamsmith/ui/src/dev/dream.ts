import { ingredients } from '../../../backend/catalog-1.json';
import type { Dream } from '../lib/api';

export function validSlots(slots: string) {
  if (typeof slots !== 'string') return false;
  const items = slots.split(',');
  return items.length === 5 && items.every((item) => Object.hasOwn(ingredients, item));
}

export function validDream({ id, order, recipe, day, match, traits, slots }: Dream) {
  return (
    validSlots(slots) &&
    Array.isArray(traits) &&
    traits.length === 7 &&
    traits.every(Number.isInteger) &&
    typeof order === 'string' &&
    [id, recipe, day, match].every(Number.isInteger)
  );
}
