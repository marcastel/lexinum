import yaml from 'js-yaml';
import type { LocaleConfig, LocaleId } from './types';

const rawLocales = import.meta.glob('../../config/locales/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

const registry = new Map<LocaleId, LocaleConfig>();

for (const content of Object.values(rawLocales)) {
  const cfg = yaml.load(content) as LocaleConfig;
  registry.set(cfg.id, cfg);
}

export function getLocaleConfig(id: LocaleId): LocaleConfig {
  const cfg = registry.get(id);
  if (!cfg) throw new Error(`Unknown locale: ${id}`);
  return cfg;
}

export function getAllLocales(): LocaleConfig[] {
  return Array.from(registry.values());
}
