import type { ImageMetadata } from 'astro';
import type { WorldSlug } from './worlds';

/**
 * Fifteen books, three per world. Titles are proper names and stay in English in every locale.
 * Cover art lives in src/assets/covers/{slug}.webp; until a file is there, BookCover draws a placeholder
 * in the cycle's cover style.
 */
export interface Book {
  slug: string;
  title: string;
  n: 1 | 2 | 3;
}
export interface Cycle {
  world: WorldSlug;
  title: string;
  books: Book[];
}

const b = (title: string, n: 1 | 2 | 3): Book => ({
  slug: title
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, ''),
  title,
  n,
});

export const cycles: Cycle[] = [
  { world: 'ossmark', title: 'The Remaking', books: [b('The Quickening', 1), b('A Parliament of Smoke', 2), b('The Remade', 3)] },
  { world: 'ylmara', title: 'The Unheard', books: [b('The Unheard', 1), b('A Court of Roots', 2), b('The Long Silence', 3)] },
  { world: 'twain', title: 'The Quiet Crown', books: [b('A Crown for Two', 1), b('The Hush', 2), b('Where the Thread Ends', 3)] },
  { world: 'revenne', title: 'The Forgetting Empress', books: [b('A Masque of Borrowed Faces', 1), b('The Empress Forgets', 2), b('What the Crown Remembers', 3)] },
  { world: 'altessa', title: 'Beyond the Charted Sky', books: [b('The Cartographer’s Knot', 1), b('Salt of the Clouds', 2), b('Below', 3)] },
];

export const cycleByWorld = Object.fromEntries(cycles.map((c) => [c.world, c])) as Record<WorldSlug, Cycle>;

const coverFiles = import.meta.glob<ImageMetadata>('../assets/covers/*.{png,jpg,webp}', { eager: true, import: 'default' });
export const coverFor = (slug: string): ImageMetadata | undefined =>
  Object.entries(coverFiles).find(([path]) => path.split('/').pop()!.replace(/\.\w+$/, '') === slug)?.[1];
