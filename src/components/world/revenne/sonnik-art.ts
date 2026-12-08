/**
 * Stand-ins for the nine dream fragments of "The Dream Book" until the author's pictures arrive
 * (docs/28-revenne-assets.md §3): a fine line drawing on a soft pastel glow. `line` is drawn in pearl,
 * `warm` in candle gold (a lamp, a flame, a lit doorway), `faint` thin and dim (water, cloud, rays).
 */
import type { FragmentId } from '~/i18n/revenne/sonnik.en';

export interface FragmentGlyph {
  line: string;
  warm?: string;
  faint?: string;
  /** the colour of the glow behind the drawing, as "r g b" */
  glow: string;
}

const PEARL = '236 230 218';
const ROSE = '232 186 182';
const DAWN = '242 212 180';
const ULTRA = '150 168 236';
const MOON = '200 214 240';

export const FRAGMENT_GLYPH: Record<FragmentId, FragmentGlyph> = {
  lighthouse: {
    line: 'M34 78 C38 72 46 70 52 71 C60 70 66 74 68 79 C60 82 42 82 34 78 Z M44.5 71 L46.2 40 H53.8 L55.5 71 M45.3 58 H54.7 M45.9 48 H54.1 M42.5 40 H57.5 M46.5 40 V33 H53.5 V40 M45.5 33 L50 27.5 L54.5 33',
    warm: 'M50 36.5 m-1.8 0 a1.8 1.8 0 1 0 3.6 0 a1.8 1.8 0 1 0 -3.6 0',
    faint: 'M57 35 L74 30 M57 37.5 L74 42 M43 35 L26 30 M43 37.5 L26 42',
    glow: DAWN,
  },
  stair: {
    line: 'M20 80 H32 V72 H42 V64 H52 V56 H60 M20 80 V84 H32 M32 72 L35 69.5 H45 M42 64 L45 61.5 H55',
    faint: 'M57 56 C54 50 60 45 66 48 C68 41 78 40 81 47 C87 46 90 53 86 57 C80 60 66 60 57 56 Z M64 52 C68 50 72 50 75 52',
    glow: PEARL,
  },
  mask: {
    line: 'M24 46 C30 40 42 40 50 46 C58 40 70 40 76 46 C78 54 72 62 62 62 C56 62 52 58 50 55 C48 58 44 62 38 62 C28 62 22 54 24 46 Z M32 50 C35 47 41 47 44 51 C40 54 35 54 32 50 Z M56 51 C59 47 65 47 68 50 C65 54 60 54 56 51 Z M50 46 V50',
    warm: 'M38 50.4 v0.1 M62 50.4 v0.1',
    faint: 'M24 47 C18 50 16 58 20 67 M76 47 C82 50 84 58 80 67 M20 67 C22 70 24 71 26 70',
    glow: ROSE,
  },
  door: {
    line: 'M38 74 V30 H62 V74 M62 30 L70 33.5 V77 L62 74 M42 35 H58 V50 H42 Z',
    warm: 'M40 72 V32 H60 V72',
    faint: 'M14 74 H36 M64 74 H86 M20 80 H80 M28 86 H72 M42 56 H58 V70',
    glow: DAWN,
  },
  candle: {
    line: 'M38 80 H62 M44 80 C44 76 47 74 50 74 C53 74 56 76 56 80 M47 74 V70 H53 V74 M46 70 V48 H54 V70',
    warm: 'M50 35.5 C53.2 39.5 53.6 42.8 50 46 C46.4 42.8 46.8 39.5 50 35.5 Z',
    faint: 'M16 22 C28 20 38 24 50 22 C62 20 72 24 84 22 M57.5 33 m-1.6 0 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0 M60.5 27 m-1.1 0 a1.1 1.1 0 1 0 2.2 0 a1.1 1.1 0 1 0 -2.2 0 M43 30 m-1 0 a1 1 0 1 0 2 0 a1 1 0 1 0 -2 0',
    glow: ULTRA,
  },
  horse: {
    line: 'M36 54 C40 50 54 49 62 51 C64 46 66 40 70 36 C73 35 76 37 77.5 40 L75.5 42.2 C72.5 41.2 69.5 42.4 67 45.5 C66.5 51 64.5 55.5 62 58 C54 60 46 60 40 58 C36.5 57.5 35 56 36 54 Z M40 58 L39 72 M44.5 59 L45.5 73 M58 59 L57 73 M62 58 L63.5 72 M71 36.2 L71.2 32.8 L73.4 35.6 M36 55 C32 58 31 64 32.5 70 M64 44.5 C64.2 41 66 38 68.4 36',
    faint: 'M22 76 L50 68.5 L78 76 L50 84 Z M29 74 L57 81.5 M36 72 L64 79.5 M43 70.5 L71 78',
    glow: PEARL,
  },
  key: {
    line: 'M30 50 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M30 50 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M39 50 H77 M67 50 V57.5 H71.5 V53.5 M76.5 50 V56',
    faint: 'M23.5 56.5 C21.5 61 21.5 65 23.5 69 M23.5 69 L20.5 78 M23.5 69 L23.5 79 M23.5 69 L26.5 78',
    glow: MOON,
  },
  swallows: {
    line: 'M20 72 C30 67.5 41 67.5 50 72 C59 67.5 70 67.5 80 72 V78 C70 73.5 59 73.5 50 78 C41 73.5 30 73.5 20 78 Z M50 72 V78 M37 58 c2 -2.6 4.6 -2.6 6 0 c1.4 -2.6 4 -2.6 6 0 M43 58 l-1 3 M43 58 l1 3 M51 45 c2.4 -3.2 5.6 -3.2 7.4 0 c1.8 -3.2 5 -3.2 7.4 0 M58.4 45 l-1.2 3.6 M58.4 45 l1.2 3.6 M60 31 c2.8 -3.6 6.4 -3.6 8.4 0 c2 -3.6 5.6 -3.6 8.4 0 M68.4 31 l-1.4 4 M68.4 31 l1.4 4',
    faint: 'M26 70.5 C33 68.5 41 68.5 47 70.5 M53 70.5 C59 68.5 67 68.5 74 70.5',
    glow: ROSE,
  },
  garden: {
    line: 'M24 66 C24 60 76 60 76 66 C76 72 24 72 24 66 Z M48 63 V55 H52 V63 M44 55 H56 M50 55 C48.5 49 46.5 47 44 48 M50 55 C51.5 49 53.5 47 56 48 M50 55 V46.5 M31 65 L34.5 54 L38 65 M62 65 L65.5 54 L69 65',
    warm: 'M28 42 A22 22 0 0 1 72 42',
    faint: 'M28 69 C34 81 66 81 72 69 M40 81 C44 84 56 84 60 81',
    glow: DAWN,
  },
};
