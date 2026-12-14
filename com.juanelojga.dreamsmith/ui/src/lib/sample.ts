import type { Settings } from './api';

export function playSample({ music, effects }: Settings) {
  const caption = 'Two soft notes, then a glass chime.';
  if (!music && !effects) return 'Muted. ' + caption;
  try {
    const audio = new AudioContext();
    const note = (frequency: number, start: number, volume: number) => {
      const time = audio.currentTime + start;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(volume / 600, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.7);
      tone.connect(gain).connect(audio.destination);
      tone.start(time);
      tone.stop(time + 0.75);
      return tone;
    };
    if (music) {
      note(330, 0, music);
      note(494, 0.3, music);
    }
    if (effects) {
      note(988, 0.8, effects);
      note(1976, 0.8, effects / 4);
    }
    window.setTimeout(() => void audio.close(), 1700);
    return [
      music ? 'Two soft notes.' : 'Music muted.',
      effects ? 'A glass chime.' : 'Effects muted.',
    ].join(' ');
  } catch {
    return 'Audio unavailable. ' + caption;
  }
}
