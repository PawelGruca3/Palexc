import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from './locales';

export const SLUGS = {
  join: { it: 'iscriviti', en: 'join', de: 'anmelden', pl: 'dolacz' },
  confirm: { it: 'conferma', en: 'confirm', de: 'bestaetigen', pl: 'potwierdz' },
  verify: { it: 'verifica', en: 'verify', de: 'verifizieren', pl: 'weryfikacja' },
  done: { it: 'sei-in-lista', en: 'youre-in', de: 'auf-der-liste', pl: 'jestes-na-liscie' },
  assessment: { it: 'test', en: 'assessment', de: 'test', pl: 'test' },
  privacy: { it: 'privacy', en: 'privacy', de: 'datenschutz', pl: 'prywatnosc' },
  imprint: { it: 'note-legali', en: 'imprint', de: 'impressum', pl: 'nota-prawna' },
} satisfies Record<string, Record<Locale, string>>;
export type PageId = keyof typeof SLUGS;

/** Percorso di una pagina, sempre con la barra finale. */
export function pathFor(page: PageId, locale: Locale): string {
  return `/${locale}/${SLUGS[page][locale]}/`;
}

export function pageForSlug(locale: Locale, slug: string): PageId | null {
  return (Object.keys(SLUGS) as PageId[]).find((page) => SLUGS[page][locale] === slug) ?? null;
}

export function alternatesFor(page: PageId): { locale: Locale; href: string }[] {
  return LOCALES.map((locale) => ({ locale, href: pathFor(page, locale) }));
}

/** Prima lingua supportata nell'header Accept-Language, per peso q; altrimenti `en`. */
export function pickLocale(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranges = acceptLanguage
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.split('-')[0]!.toLowerCase(), weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((r) => r.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return ranges.map((r) => r.lang).find(isLocale) ?? DEFAULT_LOCALE;
}
