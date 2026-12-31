import type { WordSolveResult } from './types';

export interface ParsedDawg {
  alphabet: string[];
  glyphToIdx: Map<string, number>;
  rootOffset: number;
  transitions: Uint32Array;
}

export function parseDawgBuffer(buf: ArrayBuffer): ParsedDawg {
  const view = new DataView(buf);
  const magic = String.fromCharCode(
    view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)
  );
  if (magic !== 'LXDG') throw new Error('Invalid DAWG magic header');

  const alphabetLen = view.getUint16(6, true);
  const transitionCount = view.getUint32(8, true);
  const rootOffset = view.getUint32(12, true);

  let offset = 16;
  const decoder = new TextDecoder();
  const alphabet: string[] = [];
  const glyphToIdx = new Map<string, number>();

  for (let i = 0; i < alphabetLen; i++) {
    const byteLen = view.getUint8(offset);
    offset += 1;
    const glyph = decoder.decode(new Uint8Array(buf, offset, byteLen)).toUpperCase();
    offset += byteLen;
    alphabet.push(glyph);
    glyphToIdx.set(glyph, i);
  }
  while (offset % 4 !== 0) offset += 1;

  const transitions = new Uint32Array(buf, offset, transitionCount);
  return { alphabet, glyphToIdx, rootOffset, transitions };
}

export function solveWords(
  dawg: ParsedDawg,
  tiles: string[],
  commonOnly = false
): WordSolveResult {
  const t0 = performance.now();
  const avail = new Uint8Array(dawg.alphabet.length);
  for (const tile of tiles) {
    const idx = dawg.glyphToIdx.get(tile.toUpperCase());
    if (idx !== undefined) avail[idx] += 1;
  }

  const found = new Map<string, { length: number; isCommon: boolean }>();
  const path: string[] = [];

  function dfs(nodeOffset: number): void {
    if (nodeOffset === 0) return;
    let idx = nodeOffset;
    while (true) {
      const packed = dawg.transitions[idx];
      const charIdx = packed >>> 24;
      const isEnd = (packed >>> 23) & 1;
      const isCommon = (packed >>> 22) & 1;
      const isLast = (packed >>> 21) & 1;
      const childIdx = packed & 0x1fffff;

      if (avail[charIdx] > 0) {
        avail[charIdx] -= 1;
        path.push(dawg.alphabet[charIdx]);
        if (isEnd === 1 && (!commonOnly || isCommon === 1) && path.length >= 2) {
          const word = path.join('');
          if (!found.has(word)) {
            found.set(word, { length: path.length, isCommon: isCommon === 1 });
          }
        }
        if (childIdx !== 0) dfs(childIdx);
        path.pop();
        avail[charIdx] += 1;
      }
      if (isLast === 1) break;
      idx += 1;
    }
  }

  dfs(dawg.rootOffset);

  const words = Array.from(found.entries())
    .map(([word, meta]) => ({ word, length: meta.length, isCommon: meta.isCommon }))
    .sort((a, b) => b.length - a.length || a.word.localeCompare(b.word));

  const maxLength = words.length > 0 ? words[0].length : 0;
  return { words, maxLength, elapsedMs: performance.now() - t0 };
}
