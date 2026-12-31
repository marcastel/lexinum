import type { GlyphDef, LocaleConfig } from './types';

export const PLAQUE_POOL = [
  1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 25, 50, 75, 100
];

export function getQuotas(totalTiles: number): { minV: number; maxV: number; minC: number; maxC: number } {
  if (totalTiles === 7) return { minV: 2, maxV: 3, minC: 4, maxC: 5 };
  if (totalTiles === 9) return { minV: 3, maxV: 4, minC: 5, maxC: 6 };
  return { minV: 3, maxV: 5, minC: 5, maxC: 7 };
}

export function drawSingleTile(
  cfg: LocaleConfig,
  kind: 'vowel' | 'consonant',
  counts: Map<string, number>,
  rng: () => number = Math.random
): string {
  const maxDup = kind === 'vowel' ? 3 : 2;
  const pool: GlyphDef[] = cfg.alphabet.filter(
    (g) => g.type === kind && g.weight > 0 && (counts.get(g.glyph) ?? 0) < maxDup
  );
  const totalWeight = pool.reduce((acc, g) => acc + g.weight, 0);
  let r = rng() * totalWeight;
  for (const g of pool) {
    r -= g.weight;
    if (r <= 0) {
      counts.set(g.glyph, (counts.get(g.glyph) ?? 0) + 1);
      return g.glyph;
    }
  }
  const fallback = pool[pool.length - 1].glyph;
  counts.set(fallback, (counts.get(fallback) ?? 0) + 1);
  return fallback;
}

export function autoDrawLetters(
  cfg: LocaleConfig,
  totalTiles: number,
  rng: () => number = Math.random
): string[] {
  const { minV, maxV } = getQuotas(totalTiles);
  const targetV = minV + Math.floor(rng() * (maxV - minV + 1));
  const targetC = totalTiles - targetV;
  const counts = new Map<string, number>();
  const rack: string[] = [];
  for (let i = 0; i < targetV; i++) rack.push(drawSingleTile(cfg, 'vowel', counts, rng));
  for (let i = 0; i < targetC; i++) rack.push(drawSingleTile(cfg, 'consonant', counts, rng));
  for (let i = rack.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rack[i], rack[j]] = [rack[j], rack[i]];
  }
  return rack;
}

export function drawNumbersRound(
  junior: boolean,
  rng: () => number = Math.random
): { plaques: number[]; target: number } {
  const pool = [...PLAQUE_POOL];
  const count = junior ? 4 : 6;
  const plaques: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(rng() * pool.length);
    plaques.push(pool.splice(idx, 1)[0]);
  }
  const target = junior
    ? 10 + Math.floor(rng() * 90)
    : 101 + Math.floor(rng() * 899);
  return { plaques, target };
}
