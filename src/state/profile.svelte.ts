import { getDb, importGuestProgress } from '../storage/db';
import { i18n } from './i18n.svelte';
import type { AgePreset, LocaleId, ScalePreset, ThemeMode, UiLang, UserProfile } from '../core/types';

const GUEST_DEFAULT: UserProfile = {
  id: 'guest',
  name: 'Guest',
  preset: 'standard',
  uiLang: 'en',
  defaultLocale: 'fr-FR',
  theme: 'light',
  scale: '100',
  reducedMotion: false,
  soundEnabled: true,
  twoRowBoard: true,
  dragAndDrop: true
};

class ProfileStore {
  active = $state<UserProfile>({ ...GUEST_DEFAULT });
  profiles = $state<UserProfile[]>([]);
  activeLocale = $state<LocaleId>('fr-FR');
  sessionOnlyMode = $state<boolean>(false);

  applyDomPreferences(p: UserProfile): void {
    document.documentElement.dataset.theme = p.theme;
    document.documentElement.dataset.scale = p.scale;
    document.documentElement.dataset.reducedMotion = String(p.reducedMotion);
    i18n.lang = p.uiLang;
  }

  async init(): Promise<void> {
    const db = await getDb();
    let list = await db.getAll('profiles');
    if (!list.some((p) => p.id === 'guest')) {
      await db.put('profiles', { ...GUEST_DEFAULT });
      list = await db.getAll('profiles');
    }
    this.profiles = list;
    const savedId = localStorage.getItem('lexinum_active_profile') || 'guest';
    const found = list.find((p) => p.id === savedId) ?? list[0];
    this.active = { ...GUEST_DEFAULT, ...found };
    this.activeLocale = found.defaultLocale;
    this.applyDomPreferences(this.active);
  }

  async persistActive(): Promise<void> {
    this.applyDomPreferences(this.active);
    const db = await getDb();
    const snapshot: UserProfile = JSON.parse(JSON.stringify(this.active));
    await db.put('profiles', snapshot);
    this.profiles = await db.getAll('profiles');
  }

  async switchProfile(id: string): Promise<void> {
    const found = this.profiles.find((p) => p.id === id);
    if (!found) return;
    this.active = { ...found };
    this.activeLocale = found.defaultLocale;
    localStorage.setItem('lexinum_active_profile', id);
    this.applyDomPreferences(this.active);
  }

  async createProfile(name: string, preset: AgePreset, migrateGuest: boolean): Promise<void> {
    const id = `profile_${Date.now()}`;
    const isSenior = preset === 'senior';
    const created: UserProfile = {
      id,
      name: name.trim() || 'Player',
      preset,
      uiLang: i18n.lang,
      defaultLocale: this.activeLocale,
      theme: isSenior ? 'hc-light' : 'light',
      scale: isSenior ? '120' : '100',
      reducedMotion: isSenior,
      soundEnabled: true,
      twoRowBoard: true,
      dragAndDrop: true
    };
    const db = await getDb();
    await db.put('profiles', created);
    if (migrateGuest) {
      await importGuestProgress(id);
    }
    this.profiles = await db.getAll('profiles');
    await this.switchProfile(id);
  }

  async deleteProfile(id: string): Promise<void> {
    if (id === 'guest') return;
    const db = await getDb();
    await db.delete('profiles', id);
    this.profiles = await db.getAll('profiles');
    if (this.active.id === id) {
      await this.switchProfile('guest');
    }
  }

  setTheme(theme: ThemeMode): void {
    this.active.theme = theme;
    void this.persistActive();
  }

  setScale(scale: ScalePreset): void {
    this.active.scale = scale;
    void this.persistActive();
  }

  setUiLang(lang: UiLang): void {
    this.active.uiLang = lang;
    void this.persistActive();
  }

  toggleReducedMotion(): void {
    this.active.reducedMotion = !this.active.reducedMotion;
    void this.persistActive();
  }

  toggleSound(): void {
    this.active.soundEnabled = !this.active.soundEnabled;
    void this.persistActive();
  }

  toggleTwoRowBoard(): void {
    this.active.twoRowBoard = !this.active.twoRowBoard;
    void this.persistActive();
  }

  toggleDragAndDrop(): void {
    this.active.dragAndDrop = !this.active.dragAndDrop;
    void this.persistActive();
  }
}

export const profileStore = new ProfileStore();
