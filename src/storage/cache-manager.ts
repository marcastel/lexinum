import type { LocaleId } from '../core/types';

export const DICT_CACHE_NAME = 'lexinum-dicts-v1';

export interface PackStatus {
  locale: LocaleId;
  cached: boolean;
  bytes: number;
}

function getDictUrl(locale: LocaleId): string {
  return new URL(`./dicts/${locale}.dawg`, document.baseURI).href;
}

export async function inspectAllPacks(locales: LocaleId[]): Promise<PackStatus[]> {
  if (!('caches' in window)) {
    return locales.map((locale) => ({ locale, cached: false, bytes: 0 }));
  }
  const out: PackStatus[] = [];
  for (const locale of locales) {
    const match = await caches.match(getDictUrl(locale));
    if (!match) {
      out.push({ locale, cached: false, bytes: 0 });
    } else {
      const buf = await match.clone().arrayBuffer();
      out.push({ locale, cached: true, bytes: buf.byteLength });
    }
  }
  return out;
}

export async function downloadPack(locale: LocaleId): Promise<number> {
  const url = getDictUrl(locale);
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Download failed for ${locale} (${resp.status})`);
  const clone = resp.clone();
  const buf = await resp.arrayBuffer();
  if ('caches' in window) {
    const cache = await caches.open(DICT_CACHE_NAME);
    await cache.put(url, clone);
  }
  return buf.byteLength;
}

export async function evictPack(locale: LocaleId): Promise<void> {
  if (!('caches' in window)) return;
  const keys = await caches.keys();
  const url = getDictUrl(locale);
  for (const key of keys) {
    const cache = await caches.open(key);
    await cache.delete(url);
  }
}
