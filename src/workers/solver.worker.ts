import { parseDawgBuffer, solveWords, type ParsedDawg } from '../core/solver-words';
import { solveNumbers } from '../core/solver-numbers';
import type { LocaleId } from '../core/types';

const dawgCache = new Map<LocaleId, ParsedDawg>();

type WorkerRequest =
  | { id: number; type: 'loadDawg'; locale: LocaleId; buffer: ArrayBuffer }
  | { id: number; type: 'solveWords'; locale: LocaleId; tiles: string[]; commonOnly: boolean }
  | { id: number; type: 'solveNumbers'; plaques: number[]; target: number };

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'loadDawg') {
      dawgCache.set(msg.locale, parseDawgBuffer(msg.buffer));
      self.postMessage({ id: msg.id, ok: true });
    } else if (msg.type === 'solveWords') {
      const dawg = dawgCache.get(msg.locale);
      if (!dawg) throw new Error(`Dictionary not loaded: ${msg.locale}`);
      const res = solveWords(dawg, msg.tiles, msg.commonOnly);
      self.postMessage({ id: msg.id, ok: true, result: res });
    } else if (msg.type === 'solveNumbers') {
      const res = solveNumbers(msg.plaques, msg.target);
      self.postMessage({ id: msg.id, ok: true, result: res });
    }
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: String(err) });
  }
};
