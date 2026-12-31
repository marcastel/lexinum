import type { LocaleId, NumberSolveResult, WordSolveResult } from './types';

let worker: Worker | null = null;
let nextId = 1;
const loadedLocales = new Set<LocaleId>();
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/solver.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const entry = pending.get(ev.data.id);
      if (!entry) return;
      pending.delete(ev.data.id);
      if (ev.data.ok) entry.resolve(ev.data.result);
      else entry.reject(new Error(ev.data.error ?? 'Worker error'));
    };
  }
  return worker;
}

function callWorker<T>(payload: Record<string, unknown>, transfer?: Transferable[]): Promise<T> {
  const id = nextId++;
  const w = getWorker();
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    w.postMessage({ id, ...payload }, transfer ?? []);
  });
}

export async function ensureLocaleDawg(locale: LocaleId): Promise<void> {
  if (loadedLocales.has(locale)) return;
  const url = new URL(`./dicts/${locale}.dawg`, document.baseURI);
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch dictionary for ${locale} (${resp.status})`);
  const buffer = await resp.arrayBuffer();
  await callWorker<void>({ type: 'loadDawg', locale, buffer }, [buffer]);
  loadedLocales.add(locale);
}

export async function solveWordsAsync(
  locale: LocaleId,
  tiles: string[],
  commonOnly = false
): Promise<WordSolveResult> {
  await ensureLocaleDawg(locale);
  // Clone plain array to strip Svelte 5 $state Proxy before postMessage
  return callWorker<WordSolveResult>({
    type: 'solveWords',
    locale,
    tiles: Array.from(tiles),
    commonOnly: Boolean(commonOnly)
  });
}

export function solveNumbersAsync(plaques: number[], target: number): Promise<NumberSolveResult> {
  return callWorker<NumberSolveResult>({
    type: 'solveNumbers',
    plaques: Array.from(plaques),
    target: Number(target)
  });
}
