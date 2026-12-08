/**
 * Where everything sits on the archipelago map (scripts/world/altessa-map.ts), in chart units: the chart is
 * MAP_W × MAP_H, the sea of clouds starts at the horizon and runs to the bottom. Each island is a 3:2 frame
 * (the painting's frame) centred at x, y and `w` wide; `lift` is how high it floats over the clouds, which sets
 * where its shadow falls. Places sit on an island as fractions of the box the drawing really fills (u across,
 * v down), so they keep their spots when a painting replaces the placeholder. On a stage wider than the chart the
 * script spreads every x about the middle (islands keep their size). Safe to import at build time.
 */
import type { IslandId } from '~/i18n/altessa/archipelago.en';

export const MAP_W = 1600;
export const MAP_H = 900;
export const HORIZON = 330;
/** the ruled edge of the charts: Aldaya lies past it */
export const EDGE_X = 1300;

export type LabelDir = 's' | 'n' | 'e' | 'w' | 'se' | 'sw' | 'ne' | 'nw';

export interface IslandSpot {
  x: number;
  y: number;
  w: number;
  lift: number;
  /** label positions to try, in order */
  label: LabelDir[];
  /** sway: amplitude in chart units and period in seconds */
  sway: [number, number];
}

export const ISLAND_ORDER: IslandId[] = ['valcera', 'porto-lume', 'serreval', 'teeth', 'tessaly', 'aldaya'];

export const ISLANDS: Record<IslandId, IslandSpot> = {
  serreval: { x: 232, y: 236, w: 350, lift: 260, label: ['e', 'w', 'ne'], sway: [4, 9.5] },
  valcera: { x: 505, y: 598, w: 620, lift: 150, label: ['sw', 's', 'w', 'se'], sway: [3, 12] },
  'porto-lume': { x: 905, y: 382, w: 430, lift: 190, label: ['ne', 'n', 'e', 'nw'], sway: [3.5, 10.5] },
  teeth: { x: 1092, y: 716, w: 380, lift: 70, label: ['se', 's', 'e', 'sw'], sway: [4.5, 8] },
  tessaly: { x: 1158, y: 166, w: 280, lift: 300, label: ['w', 'e', 's', 'n'], sway: [3, 11] },
  aldaya: { x: 1466, y: 478, w: 262, lift: 200, label: ['s', 'n', 'sw', 'nw'], sway: [2, 14] },
};

/** places on each island: u, v inside the drawing's box */
export const PLACE_SPOTS: Record<string, [number, number]> = {
  // Valcera
  'puerto-alto': [0.88, 0.5],
  'astillero-real': [0.2, 0.35],
  'casa-de-los-vientos': [0.52, 0.14],
  // Porto Lume
  'banco-di-san-teo': [0.38, 0.2],
  'loggia-dei-venti': [0.57, 0.44],
  'compagnia-del-sale': [0.87, 0.58],
  // Serreval
  'sala-del-capitolo': [0.52, 0.11],
  'celda-cerrada': [0.69, 0.52],
  'piedra-del-texto': [0.5, 0.79],
  // The Teeth
  'boca-negra': [0.5, 0.42],
  'mercado-de-cartas': [0.2, 0.28],
  'ancla-rota': [0.36, 0.74],
  // Tessaly
  'los-nudos': [0.18, 0.44],
  'amarre-del-rey': [0.88, 0.25],
  'pozo-del-canto': [0.52, 0.28],
  // Aldaya
  'last-bearing': [0.28, 0.34],
  'light-below': [0.52, 0.86],
};

/** the winds: smooth streams through these points (chart units); ships ride some of them */
export interface Wind {
  pts: [number, number][];
  /** how many ships sail it, and which way */
  ships: number;
  dir: 1 | -1;
}
export const WINDS: Wind[] = [
  // the Long Reach: from the west, between Serreval and Valcera, over Porto Lume and out into the fog
  { pts: [[-80, 470], [130, 425], [350, 382], [590, 330], [790, 262], [990, 246], [1180, 290], [1380, 330], [1560, 300], [1700, 290]], ships: 2, dir: 1 },
  // the low wind under Valcera, skimming the clouds to the Teeth
  { pts: [[-80, 830], [210, 802], [490, 834], [770, 792], [930, 700], [1120, 596], [1300, 560]], ships: 1, dir: 1 },
  // the high road over the top, to Tessaly
  { pts: [[-80, 120], [150, 90], [480, 118], [760, 150], [1000, 104], [1300, 70]], ships: 1, dir: -1 },
  // the short drop from Porto Lume to the Teeth
  { pts: [[1070, 470], [1110, 530], [1200, 590], [1300, 628]], ships: 0, dir: 1 },
];

/** the portolan's rhumb lines radiate from here */
export const ROSE: [number, number] = [840, 560];
