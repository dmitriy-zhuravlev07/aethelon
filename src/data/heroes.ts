import type { ImageMetadata } from 'astro';
import type { WorldSlug } from './worlds';
import { byName } from './art';

const imgs = byName(import.meta.glob<ImageMetadata>('../assets/heroes/*.{png,webp}', { eager: true, import: 'default' }));
const img = (file: string) => imgs[file];

export interface Hero {
  slug: string;
  name: string;
  /** cycle heroes belong to a world; seamwalkers are tied to the world they work from */
  kind: 'cycle' | 'seam';
  world: WorldSlug;
  camp?: 'ledger' | 'concord';
  portrait: ImageMetadata;
  action: ImageMetadata;
}

const h = (slug: string, name: string, kind: Hero['kind'], world: WorldSlug, camp?: Hero['camp']): Hero => ({
  slug,
  name,
  kind,
  world,
  camp,
  portrait: img(`${slug}-portrait`),
  action: img(`${slug}-action`),
});

/** Cycle heroes in weave order, two per world (docs/03, docs/09). */
export const cycleHeroes: Hero[] = [
  h('edmund-harrowgate', 'Edmund Harrowgate', 'cycle', 'ossmark', 'concord'),
  h('elias-vane', 'Elias Vane', 'cycle', 'ossmark', 'ledger'),
  h('dryw', 'Dryw', 'cycle', 'ylmara'),
  h('brannoc', 'Brannoc', 'cycle', 'ylmara'),
  h('maren-vos', 'Maren Vos', 'cycle', 'twain'),
  h('teodor-kell', 'Teodor Kell', 'cycle', 'twain', 'ledger'),
  h('sabine-orlova', 'Sabine Orlova', 'cycle', 'revenne', 'concord'),
  h('felix-arkadin', 'Félix Arkadin', 'cycle', 'revenne', 'concord'),
  h('ilena-cortaz', 'Ilena Cortaz', 'cycle', 'altessa'),
  h('tomas-verel', 'Tomás Verel', 'cycle', 'altessa', 'concord'),
];

/** Seamwalkers, ordered so each sits near the worlds they touch most. */
export const seamwalkers: Hero[] = [
  h('iolanthe-cray', 'Iolanthe Cray', 'seam', 'ossmark', 'ledger'),
  h('tamsin', 'Tamsin', 'seam', 'ylmara'),
  h('bryn', 'Bryn', 'seam', 'twain'),
  h('the-grey-clerk', 'The Grey Clerk', 'seam', 'twain', 'ledger'),
  h('casimir-lenoir', 'Casimir Lenoir', 'seam', 'revenne', 'concord'),
  h('nico-sabral', 'Nico Sabral', 'seam', 'altessa'),
  h('maelis', 'Maelis', 'seam', 'altessa', 'concord'),
];

export const allHeroes = [...seamwalkers, ...cycleHeroes];
