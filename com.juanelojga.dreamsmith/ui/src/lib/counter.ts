import type { Letter } from './api';

export function freePlaces(letters: Letter[]) {
  return 3 - letters.filter(({ status }) => status === 'accepted' || status === 'crafted').length;
}
