/**
 * Where things sit on the map of Ylmara, in map units (the board is MAP_W × MAP_H).
 * Shared by the component (pins and labels at build time) and scripts/world/ylmara-map.ts (terrain, veins).
 */
export const MAP_W = 1600;
export const MAP_H = 1100;

/** quiet: a hole in the veins (nothing grows towards it) */
export type PlaceShape = 'knot' | 'ring' | 'cross' | 'thicket' | 'trail' | 'quiet';

export interface PlaceSpot {
  x: number;
  y: number;
  /** how the veins gather around the place */
  shape: PlaceShape;
  r: number;
  night?: boolean;
  /** the pin's name reads leftwards */
  flip?: boolean;
  /** already on land: leave the terrain as it is */
  keep?: boolean;
}

export const PLACE_SPOTS: Record<string, PlaceSpot> = {
  ardwyn: { x: 505, y: 395, shape: 'knot', r: 60 },
  vael: { x: 1045, y: 300, shape: 'ring', r: 44 },
  seedfair: { x: 800, y: 610, shape: 'cross', r: 90 },
  wenlow: { x: 545, y: 770, shape: 'knot', r: 34 },
  fens: { x: 345, y: 850, shape: 'knot', r: 26 },
  lastdoor: { x: 1185, y: 790, shape: 'ring', r: 30, night: true, flip: true },
  smugglers: { x: 1420, y: 455, shape: 'trail', r: 24, night: true, flip: true },
  tangle: { x: 345, y: 275, shape: 'thicket', r: 105, night: true },
  carn: { x: 680, y: 280, shape: 'knot', r: 22, keep: true },
  meithrin: { x: 600, y: 520, shape: 'knot', r: 28, keep: true },
  rhyd: { x: 969, y: 707, shape: 'knot', r: 24, keep: true },
  llanfoddi: { x: 205, y: 790, shape: 'knot', r: 22, night: true, keep: true },
  tawel: { x: 1270, y: 400, shape: 'quiet', r: 70, night: true, keep: true },
};

/** names of the land itself; rot in degrees */
export interface FeatureSpot {
  x: number;
  y: number;
  rot?: number;
  kind: 'sea' | 'land' | 'water';
}

export const FEATURE_SPOTS: Record<string, FeatureSpot> = {
  sea: { x: 430, y: 1062, kind: 'sea' },
  hills: { x: 880, y: 390, kind: 'land' },
  wood: { x: 990, y: 885, kind: 'land' },
  /** the river label is moved onto the largest river once the map is drawn */
  river: { x: 660, y: 520, rot: -28, kind: 'water' },
};
