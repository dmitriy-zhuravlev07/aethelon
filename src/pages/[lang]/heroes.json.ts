import type { APIRoute } from 'astro';
import { locales, type Locale } from '~/i18n';
import { buildHeroCards } from '~/data/hero-cards';

/**
 * Every hero's card as JSON (scripts/hero-cards.ts). Pages other than the home page fetch it only when a reader
 * opens a card they do not carry themselves: the quiz result, or a tie to a hero from another world.
 */
export function getStaticPaths() {
  return locales.map((lang) => ({ params: { lang } }));
}

export const GET: APIRoute = async ({ params }) =>
  new Response(JSON.stringify(await buildHeroCards(params.lang as Locale)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
