export type LocaleId =
  | 'de-DE' | 'en-GB' | 'en-US' | 'es-ES' | 'fr-FR'
  | 'it-IT' | 'pt-PT' | 'sr-Latn-RS' | 'sr-Cyrl-RS' | 'tr-TR';

export type UiLang = 'en' | 'fr';
export type AgePreset = 'junior' | 'standard' | 'senior';
export type RulesetPreset = 'classic1987' | 'modern' | 'junior';
export type TimerPreset = 'official' | 'relaxed' | 'untimed';
export type RoundKind = 'letters' | 'numbers';
export type ThemeMode = 'light' | 'dark' | 'hc-light' | 'hc-dark';
export type ScalePreset = '100' | '120' | '140';
export type PartOfSpeech = 'Noun' | 'Verb' | 'Adjective' | 'Adverb' | 'Other';

export interface GlyphDef {
  glyph: string;
  type: 'vowel' | 'consonant';
  weight: number;
  variants: string[];
  cyrillic_pair?: string;
  latin_pair?: string;
}

export interface LocaleConfig {
  id: LocaleId;
  short_code: string;
  display_name: string;
  script: 'Latin' | 'Cyrillic';
  alphabet_size: number;
  is_default_precached: boolean;
  allow_capitalized_nouns?: boolean;
  dict_uri_template: string;
  web_uri_template: string;
  alphabet: GlyphDef[];
}

export interface CalcStep {
  a: number;
  op: '+' | '-' | '×' | '÷';
  b: number;
  result: number;
}

export interface NumberSolveResult {
  exact: boolean;
  target: number;
  bestValue: number;
  distance: number;
  steps: CalcStep[];
  elapsedMs: number;
}

export interface WordSolveResult {
  words: { word: string; length: number; isCommon: boolean }[];
  maxLength: number;
  elapsedMs: number;
}

export interface UserProfile {
  id: string;
  name: string;
  preset: AgePreset;
  uiLang: UiLang;
  defaultLocale: LocaleId;
  theme: ThemeMode;
  scale: ScalePreset;
  reducedMotion: boolean;
  soundEnabled: boolean;
  twoRowBoard: boolean;
  dragAndDrop: boolean;
}

export interface VocabEntry {
  profileId: string;
  locale: LocaleId;
  normalizedKey: string;
  canonicalWord: string;
  rsDualScript?: { latin: string; cyrillic: string };
  tiles: string[];
  partOfSpeech: PartOfSpeech;
  userNote: string;
  masteryLevel: number;
  nextReviewTimestamp: number;
  addedAt: number;
}
