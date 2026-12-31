import type { CalcStep, LocaleConfig, RulesetPreset } from './types';
import { normalizeWordToTiles } from './normalizer';

export interface PlayerLettersEntry {
  playerIndex: number;
  name: string;
  claimedLength: number;
  submittedTiles: string[];
}

export interface LettersScoreOutcome {
  playerIndex: number;
  name: string;
  word: string;
  valid: boolean;
  reason?: string;
  points: number;
}

export function checkRackSubset(rack: string[], used: string[]): boolean {
  const counts = new Map<string, number>();
  for (const t of rack) counts.set(t, (counts.get(t) ?? 0) + 1);
  for (const t of used) {
    const c = counts.get(t) ?? 0;
    if (c <= 0) return false;
    counts.set(t, c - 1);
  }
  return true;
}

export function scoreSoloLetters(
  tiles: string[],
  rack: string[],
  validWords: Set<string>,
  maxSolverLen: number
): { valid: boolean; points: number; reason?: string } {
  if (tiles.length < 2) return { valid: false, points: 0, reason: 'Minimum 2 tiles required' };
  if (!checkRackSubset(rack, tiles)) return { valid: false, points: 0, reason: 'Unavailable tiles used' };
  const word = tiles.join('');
  if (!validWords.has(word)) return { valid: false, points: 0, reason: 'Not in dictionary' };
  const bonus = tiles.length === maxSolverLen && maxSolverLen > 0 ? 3 : 0;
  return { valid: true, points: tiles.length + bonus };
}

export function scoreMultiplayerLetters(
  entries: PlayerLettersEntry[],
  rack: string[],
  validWords: Set<string>
): LettersScoreOutcome[] {
  const n = entries.length;
  const points = new Array<number>(n).fill(0);
  const meta = new Map<number, { valid: boolean; reason?: string }>();
  const ordered = [...entries].sort((a, b) => b.claimedLength - a.claimedLength);

  let winningLen: number | null = null;

  for (const entry of ordered) {
    const word = entry.submittedTiles.join('');
    if (entry.submittedTiles.length !== entry.claimedLength) {
      meta.set(entry.playerIndex, { valid: false, reason: 'Length mismatch' });
      for (let i = 0; i < n; i++) if (i !== entry.playerIndex) points[i] += entry.claimedLength;
      continue;
    }
    if (entry.claimedLength < 2 || !checkRackSubset(rack, entry.submittedTiles) || !validWords.has(word)) {
      meta.set(entry.playerIndex, { valid: false, reason: 'Invalid word or tiles' });
      for (let i = 0; i < n; i++) if (i !== entry.playerIndex) points[i] += entry.claimedLength;
      continue;
    }

    meta.set(entry.playerIndex, { valid: true });
    if (winningLen === null) {
      winningLen = entry.claimedLength;
      points[entry.playerIndex] += entry.claimedLength;
    } else if (entry.claimedLength === winningLen) {
      points[entry.playerIndex] += entry.claimedLength;
    }
  }

  return entries.map((e) => ({
    playerIndex: e.playerIndex,
    name: e.name,
    word: e.submittedTiles.join(''),
    valid: meta.get(e.playerIndex)?.valid ?? false,
    reason: meta.get(e.playerIndex)?.reason,
    points: points[e.playerIndex]
  }));
}

export function validateNumbersSteps(initialPlaques: number[], steps: CalcStep[], declared: number): boolean {
  if (steps.length === 0) return initialPlaques.includes(declared);
  const avail = [...initialPlaques];
  for (const s of steps) {
    const idxA = avail.indexOf(s.a);
    if (idxA === -1) return false;
    avail.splice(idxA, 1);
    const idxB = avail.indexOf(s.b);
    if (idxB === -1) return false;
    avail.splice(idxB, 1);

    let expected = 0;
    if (s.op === '+') expected = s.a + s.b;
    else if (s.op === '-') {
      if (s.a <= s.b) return false;
      expected = s.a - s.b;
    } else if (s.op === '×') expected = s.a * s.b;
    else {
      if (s.b === 0 || s.a % s.b !== 0) return false;
      expected = s.a / s.b;
    }
    if (expected !== s.result || s.result <= 0) return false;
    avail.push(s.result);
  }
  return avail.includes(declared);
}

export function scoreSoloNumbers(
  target: number,
  declared: number,
  valid: boolean,
  ruleset: RulesetPreset,
  solverDistance: number
): number {
  if (!valid) return 0;
  const dist = Math.abs(target - declared);
  if (ruleset === 'modern') {
    if (dist === 0) return 10;
    if (dist <= 10 || dist === solverDistance) return 7;
    return 0;
  }
  return dist === 0 ? 6 : 3;
}

export function normalizeKeyboardLetter(cfg: LocaleConfig, raw: string): string[] | null {
  return normalizeWordToTiles(cfg, raw);
}
