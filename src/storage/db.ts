import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { LocaleId, UserProfile, VocabEntry } from '../core/types';

interface LexiNumDB extends DBSchema {
  profiles: {
    key: string;
    value: UserProfile;
    indexes: { by_name: string };
  };
  matchHistory: {
    key: string;
    value: {
      id: string;
      profileId: string;
      locale: LocaleId;
      mode: string;
      ruleset: string;
      finalScore: number;
      roundsPlayed: number;
      longestWordLen: number;
      exactNumbersCount: number;
      playedAt: number;
    };
    indexes: { by_profile: string; by_date: number };
  };
  vocabulary: {
    key: [string, LocaleId, string];
    value: VocabEntry;
    indexes: {
      by_profile_locale: [string, LocaleId];
      by_due: [string, LocaleId, number];
    };
  };
  trainerStats: {
    key: [string, string, string];
    value: {
      profileId: string;
      category: string;
      subKey: string;
      attempts: number;
      correct: number;
      avgMs: number;
    };
    indexes: { by_profile: string };
  };
}

let dbPromise: Promise<IDBPDatabase<LexiNumDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<LexiNumDB>> {
  if (!dbPromise) {
    dbPromise = openDB<LexiNumDB>('lexinum-db', 1, {
      upgrade(db) {
        const profiles = db.createObjectStore('profiles', { keyPath: 'id' });
        profiles.createIndex('by_name', 'name');

        const history = db.createObjectStore('matchHistory', { keyPath: 'id' });
        history.createIndex('by_profile', 'profileId');
        history.createIndex('by_date', 'playedAt');

        const vocab = db.createObjectStore('vocabulary', {
          keyPath: ['profileId', 'locale', 'normalizedKey']
        });
        vocab.createIndex('by_profile_locale', ['profileId', 'locale']);
        vocab.createIndex('by_due', ['profileId', 'locale', 'nextReviewTimestamp']);

        const stats = db.createObjectStore('trainerStats', {
          keyPath: ['profileId', 'category', 'subKey']
        });
        stats.createIndex('by_profile', 'profileId');
      }
    });
  }
  return dbPromise;
}

export async function importGuestProgress(targetProfileId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['matchHistory', 'vocabulary', 'trainerStats'], 'readwrite');

  const histIdx = tx.objectStore('matchHistory').index('by_profile');
  for (const row of await histIdx.getAll('guest')) {
    await tx.objectStore('matchHistory').put({ ...row, profileId: targetProfileId });
    await tx.objectStore('matchHistory').delete(row.id);
  }

  const vocabStore = tx.objectStore('vocabulary');
  for (const row of await vocabStore.getAll()) {
    if (row.profileId === 'guest') {
      await vocabStore.put({ ...row, profileId: targetProfileId });
      await vocabStore.delete(['guest', row.locale, row.normalizedKey]);
    }
  }

  const statsIdx = tx.objectStore('trainerStats').index('by_profile');
  for (const row of await statsIdx.getAll('guest')) {
    await tx.objectStore('trainerStats').put({ ...row, profileId: targetProfileId });
    await tx.objectStore('trainerStats').delete(['guest', row.category, row.subKey]);
  }
  await tx.done;
}
