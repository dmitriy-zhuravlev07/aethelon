import type { ImageMetadata } from 'astro';
import ossmark from '~/assets/worlds/ossmark.webp';
import ylmara from '~/assets/worlds/ylmara.webp';
import twain from '~/assets/worlds/twain.webp';
import revenne from '~/assets/worlds/revenne.webp';
import altessa from '~/assets/worlds/altessa.webp';

export type WorldSlug = 'ossmark' | 'altessa' | 'ylmara' | 'twain' | 'revenne';

export interface World {
  slug: WorldSlug;
  name: string;
  /** Accent used for UI tint, cracks and aether particles. */
  accent: string;
  /** Darker companion for gradients. */
  deep: string;
  image: ImageMetadata;
  /** object-position for portrait crops of the landscape image */
  focus: string;
}

/**
 * Order follows the weave of the Source: every Will touched the two next to it.
 * Transmutation — Harmony — Bond — Memory — Freedom — (back to Transmutation).
 * Neighbours here are the worlds with the most Scars between them.
 */
export const worlds: World[] = [
  { slug: 'ossmark', name: 'Ossmark', accent: '#e39445', deep: '#3a2414', image: ossmark, focus: '52% 50%' },
  { slug: 'ylmara', name: 'Ylmara', accent: '#8fcf7c', deep: '#16301f', image: ylmara, focus: '56% 50%' },
  { slug: 'twain', name: 'Twain', accent: '#aaa0e4', deep: '#221f3a', image: twain, focus: '50% 50%' },
  { slug: 'revenne', name: 'Revenne', accent: '#efb4be', deep: '#3a1f2a', image: revenne, focus: '58% 50%' },
  { slug: 'altessa', name: 'Altessa', accent: '#7fc4ec', deep: '#13293a', image: altessa, focus: '30% 50%' },
];

export const worldBySlug = Object.fromEntries(worlds.map((w) => [w.slug, w])) as Record<WorldSlug, World>;
