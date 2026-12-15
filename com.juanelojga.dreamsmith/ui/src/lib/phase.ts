import type { Phase, Summary, WorkshopReply } from './api';

export function phaseTarget(from: Summary['phase']): Phase['to'] {
  return from === 'afternoon' ? 'night' : 'afternoon';
}

export function needsLesson({ summary, letters }: WorkshopReply) {
  return summary?.day === 1 && !letters.some((l) => l.id === '1ORI' && l.dream !== null);
}

// Delivered letters become resolved at dawn. Only tonight’s deliveries remain in this state.
export function nightLocked({ summary, letters }: WorkshopReply) {
  return summary?.phase === 'night' && letters.some((l) => l.status === 'delivered');
}
