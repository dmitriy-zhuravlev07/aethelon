import { getImage } from 'astro:assets';
import { t, worldName, heroName, type Locale } from '~/i18n';
import { allHeroes } from './heroes';
import { worldBySlug } from './worlds';
import type { HeroCards } from '~/scripts/hero-cards';

/**
 * Every hero's card in one language: names, texts, ties and the pictures (a small thumb for the web and the ties,
 * the portrait and the scene for the card). Used by the home page web and by /{lang}/heroes.json.
 */
export async function buildHeroCards(lang: Locale): Promise<HeroCards> {
  const d = t(lang);
  const heroes = await Promise.all(
    allHeroes.map(async (h) => {
      const [thumb, portrait, action] = await Promise.all([
        getImage({ src: h.portrait, width: 200, format: 'webp', quality: 90 }),
        getImage({ src: h.portrait, width: 900, format: 'webp', quality: 90 }),
        getImage({ src: h.action, width: 900, format: 'webp', quality: 90 }),
      ]);
      const txt = d.heroes[h.slug];
      return {
        slug: h.slug,
        name: heroName(lang, h.slug),
        kind: h.kind,
        world: h.world,
        worldName: worldName(lang, h.world),
        will: d.worlds[h.world].will,
        accent: worldBySlug[h.world].accent,
        camp: h.camp ? d.web.camp[h.camp] : '',
        thumb: thumb.src,
        portrait: portrait.src,
        action: action.src,
        role: txt.role,
        line: txt.line,
        story: txt.story,
        can: txt.can,
      };
    }),
  );
  const ties = Object.entries(d.ties).map(([k, text]) => {
    const [a, b] = k.split('|');
    return { a, b, text };
  });
  return { heroes, ties, seamwalker: d.web.seamwalker };
}
