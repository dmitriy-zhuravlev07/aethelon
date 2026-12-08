import type { WorldSlug } from './worlds';

/** Scars between each pair of worlds (docs/03-lore-theses.md). Key order matches i18n scars.pairs. */
export const scarPairs: { a: WorldSlug; b: WorldSlug; n: number; key: string; callout?: 'record' | 'only' | 'none' }[] = [
  { a: 'twain', b: 'revenne', n: 12, key: 'twain-revenne', callout: 'record' },
  { a: 'ylmara', b: 'twain', n: 11, key: 'ylmara-twain' },
  { a: 'ossmark', b: 'altessa', n: 10, key: 'ossmark-altessa' },
  { a: 'ossmark', b: 'ylmara', n: 9, key: 'ossmark-ylmara' },
  { a: 'revenne', b: 'altessa', n: 8, key: 'revenne-altessa' },
  { a: 'ylmara', b: 'altessa', n: 4, key: 'ylmara-altessa' },
  { a: 'ossmark', b: 'revenne', n: 3, key: 'ossmark-revenne' },
  { a: 'ossmark', b: 'twain', n: 2, key: 'ossmark-twain' },
  { a: 'ylmara', b: 'revenne', n: 1, key: 'ylmara-revenne', callout: 'only' },
  { a: 'twain', b: 'altessa', n: 0, key: 'twain-altessa', callout: 'none' },
];

export const scarTotal = (w: WorldSlug) =>
  scarPairs.reduce((sum, p) => sum + (p.a === w || p.b === w ? p.n : 0), 0);
