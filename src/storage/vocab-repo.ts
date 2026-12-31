import { getDb } from './db';
import { getLocaleConfig } from '../core/locale-registry';
import { normalizeWordToTiles, transliterateSerbian } from '../core/normalizer';
import { applyReviewResult } from '../core/trainers-vocab';
import type { LocaleId, PartOfSpeech, VocabEntry } from '../core/types';

export async function saveVocabWord(params: {
  profileId: string;
  locale: LocaleId;
  rawWord: string;
  canonicalWord: string;
  partOfSpeech: PartOfSpeech;
  userNote: string;
}): Promise<VocabEntry> {
  const cfg = getLocaleConfig(params.locale);
  const tiles = normalizeWordToTiles(cfg, params.rawWord) ?? params.rawWord.toUpperCase().split('');
  const normalizedKey = tiles.join('');
  const rsDualScript = cfg.short_code === 'RS' ? transliterateSerbian(cfg, tiles) : undefined;

  const db = await getDb();
  const existing = await db.get('vocabulary', [params.profileId, params.locale, normalizedKey]);
  const now = Date.now();

  const entry: VocabEntry = {
    profileId: params.profileId,
    locale: params.locale,
    normalizedKey,
    canonicalWord: params.canonicalWord.trim() || normalizedKey,
    rsDualScript,
    tiles,
    partOfSpeech: params.partOfSpeech,
    userNote: params.userNote.trim(),
    masteryLevel: existing?.masteryLevel ?? 0,
    nextReviewTimestamp: existing?.nextReviewTimestamp ?? now,
    addedAt: existing?.addedAt ?? now
  };

  await db.put('vocabulary', entry);
  return entry;
}

export async function listVocabByLocale(profileId: string, locale: LocaleId): Promise<VocabEntry[]> {
  const db = await getDb();
  return db.getAllFromIndex('vocabulary', 'by_profile_locale', [profileId, locale]);
}

export async function deleteVocabWord(profileId: string, locale: LocaleId, normalizedKey: string): Promise<void> {
  const db = await getDb();
  await db.delete('vocabulary', [profileId, locale, normalizedKey]);
}

export async function recordVocabAttempt(entry: VocabEntry, correct: boolean): Promise<VocabEntry> {
  const updated = applyReviewResult(entry, correct);
  const db = await getDb();
  await db.put('vocabulary', updated);
  return updated;
}

export function buildDictionaryLinks(locale: LocaleId, word: string): { dictUri: string; webUri: string } {
  const cfg = getLocaleConfig(locale);
  const encoded = encodeURIComponent(word.toLowerCase());
  return {
    dictUri: cfg.dict_uri_template.replace('{word}', encoded),
    webUri: cfg.web_uri_template.replace('{word}', encoded)
  };
}
