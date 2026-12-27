import { uz, type TranslationDict } from './uz';

export type Locale = 'uz';

const dictionaries: Record<Locale, TranslationDict> = {
  uz,
};

const activeLocale: Locale = 'uz';

export const t: TranslationDict = dictionaries[activeLocale];

export function formatMessage(
  template: string,
  params: Record<string, string | number>,
): string {
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
    template,
  );
}
