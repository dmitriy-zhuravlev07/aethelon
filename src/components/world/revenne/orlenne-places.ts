/**
 * The plan of Orlenne in plan units (the sheet is PLAN_W × PLAN_H). The city sits inside a ring of
 * boulevards; the river Orle runs through it west to east; the palace and its garden face the river from
 * the north, and a trident of avenues fans out from the bridge on the south bank.
 * Shared by the component (markers and names at build time) and scripts/world/revenne-map.ts (drawing).
 */
import type { PlanPlaceId, PlanSlotId } from '~/i18n/revenne/map.en';

export const PLAN_W = 1600;
export const PLAN_H = 1000;

/** the ring of boulevards on the line of the old wall */
export const RING = { x: 760, y: 500, rx: 620, ry: 400 };

/** the river, west to east (a smooth line is drawn through these), and its width */
export const RIVER: [number, number][] = [
  [-80, 588],
  [120, 566],
  [300, 552],
  [520, 566],
  [760, 548],
  [1000, 532],
  [1260, 552],
  [1460, 536],
  [1700, 520],
];
export const RIVER_W = 44;

/** the palace, its forecourt and its garden (plan units) */
export const PALACE = {
  body: { x0: 640, y0: 345, x1: 880, y1: 377 },
  wings: [
    { x0: 640, y0: 377, x1: 690, y1: 432 },
    { x0: 830, y0: 377, x1: 880, y1: 432 },
  ],
  court: { x0: 690, y0: 432, x1: 830, y1: 512 },
  garden: { x0: 600, y0: 128, x1: 920, y1: 332 },
  /** everything the city blocks keep clear of */
  clear: { x0: 590, y0: 116, x1: 930, y1: 520 },
};
/** the walled garden brought out of a dream beside the empress's rooms */
export const DAWN = { x0: 898, y0: 352, x1: 1004, y1: 446 };
/** the round place at the south end of the bridge, where the trident begins */
export const RONDE = { x: 760, y: 628, r: 40 };
/** the market square over the Lantern Market */
export const MARKET = { x: 520, y: 690, r: 34 };

/** avenues and roads: they cut through the blocks; w is the full width */
export const STREETS: { a: [number, number]; b: [number, number]; w: number; road?: boolean }[] = [
  // the trident
  { a: [760, 628], b: [392, 900], w: 20 },
  { a: [760, 628], b: [760, 910], w: 20 },
  { a: [760, 628], b: [1128, 900], w: 20 },
  // the bridge street north to the forecourt
  { a: [760, 512], b: [760, 628], w: 22 },
  // the road from the provinces, east, and the west road
  { a: [880, 470], b: [1700, 476], w: 16, road: true },
  { a: [640, 470], b: [-80, 494], w: 16, road: true },
  // quarter streets
  { a: [380, 120], b: [300, 552], w: 12 },
  { a: [1120, 118], b: [1200, 540], w: 12 },
  { a: [140, 760], b: [1380, 760], w: 12 },
];

/** grid quarters: convex areas filled with large blocks at an angle; a little jitter roughens the old town */
export const ZONES: { poly: [number, number][]; angle: number; bw: number; bh: number; gap: number; jitter: number }[] = [
  {
    poly: [
      [100, 80],
      [600, 80],
      [600, 600],
      [100, 600],
    ],
    angle: 0,
    bw: 104,
    bh: 70,
    gap: 16,
    jitter: 0,
  },
  {
    poly: [
      [920, 80],
      [1420, 80],
      [1420, 580],
      [920, 580],
    ],
    angle: -8,
    bw: 112,
    bh: 72,
    gap: 16,
    jitter: 0,
  },
  {
    poly: [
      [100, 540],
      [760, 540],
      [760, 940],
      [100, 940],
    ],
    angle: 6,
    bw: 88,
    bh: 60,
    gap: 14,
    jitter: 3,
  },
  {
    poly: [
      [760, 530],
      [1420, 530],
      [1420, 940],
      [760, 940],
    ],
    angle: 0,
    bw: 104,
    bh: 70,
    gap: 16,
    jitter: 0,
  },
];

export type PlaceKind = 'palace' | 'garden' | 'public' | 'square' | 'stair' | 'gate';

export interface PlaceSpot {
  x: number;
  y: number;
  kind: PlaceKind;
}

export const PLACE_SPOTS: Record<PlanPlaceId, PlaceSpot> = {
  palace: { x: 760, y: 362, kind: 'palace' },
  dawn: { x: 951, y: 399, kind: 'garden' },
  college: { x: 1150, y: 262, kind: 'public' },
  barracks: { x: 312, y: 340, kind: 'public' },
  market: { x: 520, y: 690, kind: 'square' },
  opera: { x: 880, y: 684, kind: 'public' },
  hospital: { x: 1112, y: 690, kind: 'public' },
  delisle: { x: 492, y: 418, kind: 'public' },
  stair: { x: 866, y: 420, kind: 'stair' },
  gate: { x: 1380, y: 476, kind: 'gate' },
};

export interface SlotSpot {
  x: number;
  y: number;
  /** the area kept clear of blocks for it (0: it lies on the river) */
  r: number;
}

export const SLOTS: Record<PlanSlotId, SlotSpot> = {
  tower: { x: 960, y: 832, r: 48 },
  lices: { x: 1010, y: 620, r: 46 },
  reach: { x: 1090, y: 540, r: 0 },
};
