import yaml from 'js-yaml';
import enRaw from '../../config/i18n/en.yaml?raw';
import frRaw from '../../config/i18n/fr.yaml?raw';
import type { UiLang } from '../core/types';

const dicts: Record<UiLang, Record<string, string>> = {
  en: yaml.load(enRaw) as Record<string, string>,
  fr: yaml.load(frRaw) as Record<string, string>
};

class I18nStore {
  lang = $state<UiLang>('en');

  t(key: string, params?: Record<string, string | number>): string {
    let str = dicts[this.lang]?.[key] ?? dicts.en[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  }
}

export const i18n = new I18nStore();
