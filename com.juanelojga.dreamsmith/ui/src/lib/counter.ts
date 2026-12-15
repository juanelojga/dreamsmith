import type { Letter } from './api';

export function outstanding(letters: Letter[]) {
  return letters.filter(({ status }) => status === 'accepted' || status === 'crafted');
}

export function freePlaces(letters: Letter[]) {
  return 3 - outstanding(letters).length;
}
