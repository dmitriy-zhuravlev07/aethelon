import en from './en';
import uk from './uk';
import ru from './ru';

export const locales = ['en', 'uk', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export type Dict = typeof en;

const dicts: Record<Locale, Dict> = { en, uk, ru };

export function t(lang: Locale): Dict {
  return dicts[lang] ?? dicts[defaultLocale];
}

/** Build a localized path: url('en', 'ossmark') -> /en/ossmark/ */
export function url(lang: Locale, ...parts: string[]): string {
  const tail = parts.filter(Boolean).join('/');
  return `/${lang}/${tail ? tail + '/' : ''}`;
}

/** The same page in another language: /en/ossmark/ -> /uk/ossmark/ */
export function swapLang(pathname: string, lang: Locale): string {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length && (locales as readonly string[]).includes(parts[0])) parts.shift();
  return url(lang, ...parts);
}

/** Names as the page shows them; data/*.ts keep the English names as ids */
export const worldName = (lang: Locale, slug: string) => t(lang).names.worlds[slug] ?? slug;
export const cycleName = (lang: Locale, world: string) => t(lang).names.cycles[world] ?? world;
export const heroName = (lang: Locale, slug: string) => t(lang).names.heroes[slug] ?? slug;
