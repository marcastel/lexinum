import type { VocabEntry } from './types';

const SM2_DAYS = [0, 1, 3, 7, 14, 30];
const DAY_MS = 86_400_000;

export function applyReviewResult(
  entry: VocabEntry,
  correct: boolean,
  now: number = Date.now()
): VocabEntry {
  const isDue = now >= entry.nextReviewTimestamp;
  if (!correct) {
    return { ...entry, masteryLevel: 0, nextReviewTimestamp: now };
  }
  if (!isDue) {
    return { ...entry };
  }
  const nextLevel = Math.min(5, entry.masteryLevel + 1);
  return {
    ...entry,
    masteryLevel: nextLevel,
    nextReviewTimestamp: now + SM2_DAYS[nextLevel] * DAY_MS
  };
}
