import { describe, expect, it } from 'vitest';
import { solveNumbers } from '../core/solver-numbers';
import { getLocaleConfig } from '../core/locale-registry';
import { normalizeWordToTiles, transliterateSerbian } from '../core/normalizer';

describe('LexiNum Core Algorithms', () => {
  it('solves numbers game in < 15 ms', () => {
    solveNumbers([1, 2, 3, 4, 5, 6], 100);
    const res = solveNumbers([25, 50, 75, 100, 3, 6], 952);
    expect(res.exact).toBe(true);
    expect(res.elapsedMs).toBeLessThan(process.env.CI ? 50 : 15);
  });

  it('enforces Turkish dotted/dotless I case folding', () => {
    const tr = getLocaleConfig('tr-TR');
    expect(normalizeWordToTiles(tr, 'istanbul')).toEqual(['İ', 'S', 'T', 'A', 'N', 'B', 'U', 'L']);
    expect(normalizeWordToTiles(tr, 'ışık')).toEqual(['I', 'Ş', 'I', 'K']);
  });

  it('enforces Serbian Latin/Cyrillic digraph 1:1 parity', () => {
    const srLatn = getLocaleConfig('sr-Latn-RS');
    const tiles = normalizeWordToTiles(srLatn, 'ljubav')!;
    expect(tiles).toEqual(['LJ', 'U', 'B', 'A', 'V']);
    expect(transliterateSerbian(srLatn, tiles)).toEqual({ latin: 'LJUBAV', cyrillic: 'ЉУБАВ' });
  });
});

import fs from 'node:fs';
import { parseDawgBuffer, solveWords } from '../core/solver-words';

describe('Compiled DAWG Binary Integration', () => {
  it('loads compiled .dawg and filters common vs full vocabulary', () => {
    const buf = fs.readFileSync('public/dicts/fr-FR.dawg');
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const dawg = parseDawgBuffer(ab);

    const common = solveWords(dawg, ['E', 'L', 'E', 'P', 'H', 'A', 'N', 'T', 'C'], true);
    expect(common.words.some((w) => w.word === 'ELEPHANT')).toBe(true);
    expect(common.words.some((w) => w.word === 'NOMBRE')).toBe(false);

    const full = solveWords(dawg, ['N', 'O', 'M', 'B', 'R', 'E'], false);
    expect(full.words.some((w) => w.word === 'NOMBRE')).toBe(true);
  });

  it('verifies RS Latin and Cyrillic DAWG parity', () => {
    const latBuf = fs.readFileSync('public/dicts/sr-Latn-RS.dawg');
    const cyrBuf = fs.readFileSync('public/dicts/sr-Cyrl-RS.dawg');
    const latDawg = parseDawgBuffer(latBuf.buffer.slice(latBuf.byteOffset, latBuf.byteOffset + latBuf.byteLength));
    const cyrDawg = parseDawgBuffer(cyrBuf.buffer.slice(cyrBuf.byteOffset, cyrBuf.byteOffset + cyrBuf.byteLength));

    const latRes = solveWords(latDawg, ['LJ', 'U', 'B', 'A', 'V'], false);
    const cyrRes = solveWords(cyrDawg, ['Љ', 'У', 'Б', 'А', 'В'], false);
    expect(latRes.maxLength).toBe(5);
    expect(cyrRes.maxLength).toBe(5);
  });
});

import { scoreMultiplayerLetters, scoreSoloNumbers, validateNumbersSteps } from '../core/scoring';

describe('Milestone 2 Punitive Scoring & Rulesets', () => {
  it('applies 1987 punitive letters scoring using L_claimed', () => {
    const rack = ['N', 'O', 'M', 'B', 'R', 'E', 'A', 'I', 'S'];
    const dict = new Set(['NOMBRE', 'MAISON']);
    const res = scoreMultiplayerLetters(
      [
        { playerIndex: 0, name: 'Alice', claimedLength: 8, submittedTiles: ['N', 'O', 'M', 'B', 'R', 'E'] },
        { playerIndex: 1, name: 'Bob', claimedLength: 6, submittedTiles: ['N', 'O', 'M', 'B', 'R', 'E'] }
      ],
      rack,
      dict
    );
    expect(res[0]).toMatchObject({ valid: false, points: 0 });
    expect(res[1]).toMatchObject({ valid: true, points: 14 });
  });

  it('enforces Modern solo numbers approximation threshold (D <= 10 or D == D_solver)', () => {
    expect(scoreSoloNumbers(500, 492, true, 'modern', 0)).toBe(7);
    expect(scoreSoloNumbers(500, 450, true, 'modern', 0)).toBe(0);
    expect(scoreSoloNumbers(500, 450, true, 'modern', 50)).toBe(7);
  });

  it('rejects duplicate plaque usage or non-positive steps in numbers validation', () => {
    expect(validateNumbersSteps([5, 5, 10], [{ a: 5, op: '-', b: 5, result: 0 }], 0)).toBe(false);
    expect(validateNumbersSteps([5, 10], [{ a: 5, op: '+', b: 5, result: 10 }], 10)).toBe(false);
  });
});

import { mulberry32, seedFromDate } from '../core/prng';
import { generateAlgebraicDrill, generateCrossGrid } from '../core/trainers-math';
import { applyReviewResult } from '../core/trainers-vocab';

describe('Milestone 3 Cognitive Trainers & Spaced Repetition', () => {
  it('produces identical PRNG sequences for the same YYYY-MM-DD date seed', () => {
    const a = mulberry32(seedFromDate('2027-01-20'));
    const b = mulberry32(seedFromDate('2027-01-20'));
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('generates valid Latin-square cross-multiplication grids with consistent row/col products', () => {
    const grid = generateCrossGrid('expert4', mulberry32(42));
    expect(grid.size).toBe(4);
    for (let r = 0; r < 4; r++) {
      expect(new Set(grid.solution[r]).size).toBe(4);
      expect(grid.solution[r].reduce((acc, v) => acc * v, 1)).toBe(grid.rowProducts[r]);
    }
    for (let c = 0; c < 4; c++) {
      const col = grid.solution.map((row) => row[c]);
      expect(new Set(col).size).toBe(4);
      expect(col.reduce((acc, v) => acc * v, 1)).toBe(grid.colProducts[c]);
    }
  });

  it('prevents early cramming inflation in SM-2 spaced repetition', () => {
    const now = 1_700_000_000_000;
    const futureDue = {
      profileId: 'p1',
      locale: 'fr-FR' as const,
      normalizedKey: 'CHATEAU',
      canonicalWord: 'CHÂTEAU',
      tiles: ['C', 'H', 'A', 'T', 'E', 'A', 'U'],
      partOfSpeech: 'Noun' as const,
      userNote: 'Castle',
      masteryLevel: 2,
      nextReviewTimestamp: now + 86_400_000,
      addedAt: now
    };
    const earlyPass = applyReviewResult(futureDue, true, now);
    expect(earlyPass.masteryLevel).toBe(2);

    const duePass = applyReviewResult({ ...futureDue, nextReviewTimestamp: now }, true, now);
    expect(duePass.masteryLevel).toBe(3);
  });

  it('evaluates non-associative subtraction traps strictly in positive integer domain', () => {
    const drill = generateAlgebraicDrill('trap', mulberry32(99));
    expect(drill.answer).toBeGreaterThan(0);
  });
});

import { getAllLocales } from '../core/locale-registry';

describe('Milestone 4 Locale & Accessibility Invariants', () => {
  it('registers all 10 gameplay modes with valid dictionary URI templates', () => {
    const all = getAllLocales();
    expect(all).toHaveLength(10);
    for (const loc of all) {
      expect(loc.dict_uri_template).toContain('{word}');
      expect(loc.web_uri_template).toMatch(/^https:\/\/.+\{word\}/);
      expect(loc.alphabet.length).toBe(loc.alphabet_size);
    }
  });
});
