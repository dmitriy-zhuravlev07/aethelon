/**
 * Where things sit on the map of Calvere, in map units (the chart is MAP_W × MAP_H; the open sea lies west,
 * the kingdom runs on past the north and east edges).
 * Shared by the component (labels and places at build time) and scripts/world/twain-map.ts (terrain, camera).
 */
import type { PlaceId, RegionId } from '~/i18n/twain/map.en';

export const MAP_W = 1800;
export const MAP_H = 1125;

export interface RegionSpot {
  /** seeds of the warped Voronoi that draws the borders */
  seeds: [number, number][];
  /** where the region's name stands before the script fits it into the region (twain-map.ts, layoutLabels); rot in degrees */
  label: { x: number; y: number; rot?: number };
  /** heraldic tincture: tints the land a little and dyes the banner */
  tint: string;
  /** the banner cloth, dark enough for light text */
  cloth: [string, string];
}

export const REGION_ORDER: RegionId[] = ['crown', 'corvel', 'vos', 'merenne', 'hush'];

export const REGION_SPOTS: Record<RegionId, RegionSpot> = {
  crown: {
    seeds: [
      [1000, 480],
      [1110, 560],
      [880, 440],
    ],
    label: { x: 975, y: 620 },
    tint: '#5d78a8',
    cloth: ['#1f2d4a', '#111a2e'],
  },
  corvel: {
    seeds: [
      [700, 470],
      [705, 650],
      [720, 830],
      [640, 950],
    ],
    label: { x: 742, y: 560, rot: -80 },
    tint: '#3f8a7a',
    cloth: ['#153631', '#0a1e1b'],
  },
  vos: {
    seeds: [
      [1450, 520],
      [1600, 660],
      [1660, 400],
      [1400, 720],
      [1720, 190],
    ],
    label: { x: 1560, y: 770 },
    tint: '#a65a3a',
    cloth: ['#3e1621', '#220b12'],
  },
  merenne: {
    seeds: [
      [1150, 860],
      [990, 960],
      [1350, 930],
    ],
    label: { x: 1185, y: 965 },
    tint: '#c29a45',
    cloth: ['#3a2d12', '#1f1809'],
  },
  hush: {
    seeds: [
      [890, 170],
      [1150, 150],
      [1400, 165],
    ],
    label: { x: 1180, y: 110 },
    tint: '#a3abb8',
    cloth: ['#141c30', '#0a0f1b'],
  },
};

export type PlaceKind = 'capital' | 'town' | 'harbour' | 'lodge' | 'lists' | 'light' | 'isles' | 'keep' | 'fair' | 'ruin' | 'abbey' | 'gate' | 'lake' | 'stone';

/** where a place's cartouche sits relative to its mark */
export type CardDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface PlaceSpot {
  x: number;
  y: number;
  region: RegionId;
  kind: PlaceKind;
  dir: CardDir;
  /** lettered on the overview too */
  overview?: boolean;
}

export const PLACE_SPOTS: Record<PlaceId, PlaceSpot> = {
  aubrelle: { x: 1030, y: 500, region: 'crown', kind: 'capital', dir: 'e', overview: true },
  esterlay: { x: 885, y: 415, region: 'crown', kind: 'lodge', dir: 'n' },
  brecy: { x: 1110, y: 615, region: 'crown', kind: 'lists', dir: 'se' },
  corvel: { x: 690, y: 700, region: 'corvel', kind: 'harbour', dir: 'e', overview: true },
  gannet: { x: 640, y: 560, region: 'corvel', kind: 'light', dir: 'ne' },
  wrack: { x: 590, y: 880, region: 'corvel', kind: 'isles', dir: 'e' },
  hautvos: { x: 1440, y: 515, region: 'vos', kind: 'keep', dir: 'e', overview: true },
  ysel: { x: 1335, y: 655, region: 'vos', kind: 'fair', dir: 's' },
  grimault: { x: 1565, y: 405, region: 'vos', kind: 'ruin', dir: 'nw' },
  merenne: { x: 1172, y: 812, region: 'merenne', kind: 'town', dir: 'n', overview: true },
  verac: { x: 1310, y: 900, region: 'merenne', kind: 'abbey', dir: 'e' },
  briar: { x: 1000, y: 990, region: 'merenne', kind: 'gate', dir: 'w' },
  stilllake: { x: 1150, y: 195, region: 'hush', kind: 'lake', dir: 'ne', overview: true },
  ombre: { x: 925, y: 150, region: 'hush', kind: 'abbey', dir: 's' },
  lantern: { x: 1010, y: 300, region: 'hush', kind: 'stone', dir: 'se' },
};

/** rivers, from source to mouth; tributaries join a larger river at their last point */
export const RIVERS: { id?: 'aube' | 'mere'; pts: [number, number][]; w: number }[] = [
  {
    id: 'aube',
    w: 3.2,
    pts: [
      [1125, 222],
      [1095, 300],
      [1062, 385],
      [1042, 455],
      [1030, 500],
      [995, 575],
      [925, 635],
      [830, 668],
      [748, 690],
      [664, 706],
    ],
  },
  {
    id: 'mere',
    w: 3.4,
    pts: [
      [1610, 572],
      [1550, 600],
      [1470, 625],
      [1335, 655],
      [1250, 722],
      [1172, 812],
      [1105, 880],
      [1040, 950],
      [1010, 1040],
    ],
  },
  {
    w: 1.4,
    pts: [
      [835, 300],
      [868, 372],
      [925, 455],
      [968, 530],
      [995, 575],
    ],
  },
  {
    w: 1.3,
    pts: [
      [1490, 420],
      [1462, 492],
      [1478, 565],
      [1470, 625],
    ],
  },
  {
    w: 1.1,
    pts: [
      [1360, 300],
      [1300, 380],
      [1260, 470],
      [1250, 560],
      [1250, 722],
    ],
  },
  {
    w: 1.1,
    pts: [
      [780, 360],
      [760, 450],
      [770, 560],
      [748, 690],
    ],
  },
];

/** roads between places, drawn as dotted lines */
export const ROADS: [PlaceId, PlaceId][] = [
  ['aubrelle', 'corvel'],
  ['aubrelle', 'esterlay'],
  ['aubrelle', 'brecy'],
  ['aubrelle', 'lantern'],
  ['lantern', 'ombre'],
  ['lantern', 'stilllake'],
  ['brecy', 'merenne'],
  ['brecy', 'ysel'],
  ['ysel', 'hautvos'],
  ['hautvos', 'grimault'],
  ['merenne', 'verac'],
  ['corvel', 'gannet'],
  ['corvel', 'merenne'],
];

/** names of the sea and rivers; rot in degrees. River names are moved by the script to the nearest clear, straight reach */
export const FEATURE_SPOTS: Record<'sea' | 'aube' | 'mere', { x: number; y: number; rot?: number; kind: 'sea' | 'water' }> = {
  sea: { x: 430, y: 1010, kind: 'sea' },
  aube: { x: 880, y: 672, rot: -12, kind: 'water' },
  mere: { x: 1420, y: 622, rot: -14, kind: 'water' },
};

/** the marsh at the mouth of the Mere, and the Still Lake */
export const MARSH = { x: 1010, y: 995, r: 110 };
export const LAKE = { x: 1152, y: 196, rx: 58, ry: 30 };
/** the islands off the Corvel Coast: x, y, radius */
export const ISLES: [number, number, number][] = [
  [592, 872, 20],
  [628, 910, 15],
  [555, 915, 12],
  [520, 845, 9],
];
