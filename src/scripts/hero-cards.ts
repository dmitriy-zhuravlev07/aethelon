/**
 * The full set of hero cards (the 17 heroes of the home page web) and how one of them becomes the character card.
 * Built at compile time by data/hero-cards.ts; the home page carries it in its web, other pages fetch
 * /{lang}/heroes.json (pages/[lang]/heroes.json.ts) the first time a card from outside the page is asked for.
 */
export type ModalHero = {
  slug: string;
  name: string;
  worldLine: string;
  accent: string;
  portrait?: string;
  action?: string;
  role: string;
  line: string;
  story: string;
  can: string[];
  camp?: string;
  ties: { slug: string; name: string; thumb: string; color: string; text: string }[];
};

export type CardHero = {
  slug: string;
  name: string;
  kind: 'cycle' | 'seam';
  world: string;
  worldName: string;
  will: string;
  accent: string;
  camp: string;
  thumb: string;
  portrait: string;
  action: string;
  role: string;
  line: string;
  story: string;
  can: string[];
};

export type HeroCards = {
  heroes: CardHero[];
  ties: { a: string; b: string; text: string }[];
  /** "Seamwalker", said in place of the Will */
  seamwalker: string;
};

/** seamwalkers belong to no world: they wear the interface gold */
export const SEAM_GOLD = '#d7b26c';
const colorOf = (h: CardHero) => (h.kind === 'seam' ? SEAM_GOLD : h.accent);

export function modalHero(cards: HeroCards, slug: string): ModalHero | undefined {
  const h = cards.heroes.find((x) => x.slug === slug);
  if (!h) return undefined;
  return {
    slug,
    name: h.name,
    worldLine: `${h.worldName} · ${h.kind === 'seam' ? cards.seamwalker : h.will}`,
    accent: colorOf(h),
    portrait: h.portrait,
    action: h.action,
    role: h.role,
    line: h.line,
    story: h.story,
    can: h.can,
    camp: h.camp,
    ties: cards.ties
      .filter((t) => t.a === slug || t.b === slug)
      .flatMap((t) => {
        const o = cards.heroes.find((x) => x.slug === (t.a === slug ? t.b : t.a));
        return o ? [{ slug: o.slug, name: o.name, thumb: o.thumb, color: colorOf(o), text: t.text }] : [];
      }),
  };
}

let loading: Promise<HeroCards> | null = null;

/** The page language's cards, fetched once. */
export function loadHeroCards(): Promise<HeroCards> {
  loading ??= fetch(`/${document.documentElement.lang || 'en'}/heroes.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`heroes.json: ${r.status}`);
      return r.json() as Promise<HeroCards>;
    })
    .catch((e) => {
      loading = null; // try again next time
      throw e;
    });
  return loading;
}

/** A hero's card from the fetched set, or nothing if it cannot be had. */
export const fetchModalHero = (slug: string) =>
  loadHeroCards().then(
    (c) => modalHero(c, slug),
    () => undefined,
  );
