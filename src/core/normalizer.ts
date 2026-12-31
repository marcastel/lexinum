import type { LocaleConfig } from './types';

export function foldLocaleCase(shortCode: string, input: string): string {
  if (shortCode === 'TR') {
    let out = '';
    for (const ch of input) {
      if (ch === 'i') out += 'İ';
      else if (ch === 'ı') out += 'I';
      else out += ch.toUpperCase();
    }
    return out;
  }
  return input.toUpperCase();
}

export function normalizeWordToTiles(cfg: LocaleConfig, rawInput: string): string[] | null {
  const folded = foldLocaleCase(cfg.short_code, rawInput.trim());
  const variantMap = new Map<string, string>();
  for (const g of cfg.alphabet) {
    for (const v of g.variants) {
      variantMap.set(foldLocaleCase(cfg.short_code, v), foldLocaleCase(cfg.short_code, g.glyph));
    }
  }

  let canonical = '';
  for (const ch of folded) {
    const mapped = variantMap.get(ch);
    if (!mapped) return null;
    canonical += mapped;
  }

  const glyphsByLen = cfg.alphabet
    .map((g) => foldLocaleCase(cfg.short_code, g.glyph))
    .sort((a, b) => b.length - a.length);

  const tiles: string[] = [];
  let rem = canonical;
  while (rem.length > 0) {
    const match = glyphsByLen.find((g) => rem.startsWith(g));
    if (!match) return null;
    tiles.push(match);
    rem = rem.slice(match.length);
  }
  return tiles;
}

export function transliterateSerbian(cfg: LocaleConfig, tiles: string[]): { latin: string; cyrillic: string } {
  if (cfg.script === 'Latin') {
    const map = new Map(cfg.alphabet.map((g) => [g.glyph.toUpperCase(), g.cyrillic_pair ?? g.glyph]));
    return {
      latin: tiles.join(''),
      cyrillic: tiles.map((t) => map.get(t.toUpperCase()) ?? t).join('')
    };
  }
  const map = new Map(cfg.alphabet.map((g) => [g.glyph.toUpperCase(), g.latin_pair ?? g.glyph]));
  return {
    latin: tiles.map((t) => map.get(t.toUpperCase()) ?? t).join(''),
    cyrillic: tiles.join('')
  };
}
