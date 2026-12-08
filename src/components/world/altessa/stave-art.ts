/**
 * Shared drawing data for the "Make a stave" scene: where things stand on the two decks, the silhouettes of
 * people, and a tiny helper that moves a path to a place (and turns it round) so every part of the scene is
 * drawn in one coordinate space. Scene coordinates: 800 × 500, y down; the wind blows to the right.
 */
import { runeById, type RuneId } from './runes';

/** places on the scene, in scene units */
export const AT = {
  /** our deck line, and theirs */
  ourDeck: 308,
  foeDeck: 296,
  /** the staver on our deck (feet), facing right */
  me: { x: 326, y: 308 },
  /** the crystal on the staver's wrist */
  hand: { x: 343, y: 258 },
  /** the duelist near their bow, facing us */
  foeA: { x: 514, y: 296 },
  /** the boarder crouched behind the crates */
  foeB: { x: 606, y: 296 },
  /** the crates he hides behind */
  crates: { x: 556, y: 296 },
  foeBarrel: { x: 712, y: 296 },
  foeMast: { x: 652, y: 296 },
  barrelA: { x: 146, y: 308 },
  barrelB: { x: 174, y: 308 },
  /** the gap between the ships, where things fall */
  gap: { x: 432, y: 300 },
  /** a far island, high up behind our own ship, that answers signals (clear of the writing on the sky) */
  farIsle: { x: 96, y: 76 },
  /** the lamp on the far island's tower, that answers a signal fire */
  farLight: { x: 106, y: 60 },
  /** the surface of the cloud sea */
  clouds: 410,
};

/**
 * Move a path made of absolute M/L/Q/C/Z commands to (x0, y0), turned to face left if `flip`.
 * Only the commands used in this file: every number comes in x,y pairs.
 */
export function place(d: string, x0: number, y0: number, flip = false): string {
  return d.replace(/([MLQCT])([^MLQCTZ]*)/g, (_, cmd: string, nums: string) => {
    const n = nums.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    const out: string[] = [];
    for (let i = 0; i + 1 < n.length; i += 2) {
      const x = x0 + (flip ? -n[i] : n[i]);
      const y = y0 + n[i + 1];
      out.push(`${+x.toFixed(2)} ${+y.toFixed(2)}`);
    }
    return `${cmd}${out.join(' ')} `;
  });
}

/* people, facing right, feet at 0,0 */
export const FIG = {
  body: 'M-7 0 L-5 -16 L-9 -18 L-7 -38 Q-6 -45 0 -46 Q6 -45 7 -38 L9 -18 L5 -16 L7 0 L3 0 L0 -13 L-3 0 Z',
  backArm: 'M-4 -43 L-8 -28 L-5 -27 L-1 -41 Z',
  /** the staver: arm raised forward, the crystal bracer on the wrist, a short tail of hair */
  meArm: 'M2 -44 L16 -50 L17 -47 L3 -40 Z',
  meBracer: 'M10 -48.6 L16 -51 L17.2 -47.6 L11.2 -45.6 Z',
  meHair: 'M-3 -55 Q-10 -54 -12 -47 Q-7 -50 -2 -51 Z',
  /** the duelist: sabre raised, a three-cornered hat */
  foeArm: 'M2 -44 L9 -55 L12 -53 L4 -41 Z',
  blade: 'M11 -55 L31 -71',
  guard: 'M8 -57 L14 -53',
  hat: 'M-10 -53 Q0 -61 10 -53 Q5 -56 0 -56 Q-5 -56 -10 -53 Z M-5 -55 Q0 -63 5 -55 Z',
  /** the boarder, crouched, a grapnel in his hand */
  crouch: 'M-8 0 L-10 -4 L-2 -6 L-4 -14 L-8 -16 L-6 -32 Q-5 -38 1 -39 Q7 -38 8 -31 L9 -16 L6 -6 L10 0 Z',
  crouchArm: 'M4 -33 L15 -29 L15 -26 L4 -29 Z',
  grapnel: 'M17 -35 L17 -22 M12 -26 Q17 -20 22 -26 M17 -35 Q26 -40 30 -30',
};

/** a barrel standing on a deck at x, y */
export const barrel = (x: number, y: number) => ({
  body: place('M-11 0 Q-14 -14 -11 -28 L11 -28 Q14 -14 11 0 Z', x, y),
  hoops: place('M-12.4 -7 L12.4 -7 M-12.4 -21 L12.4 -21', x, y),
});

/** where each rune of a stave sits on the common axis, for 1–3 runes, and how much the stave is scaled */
export function staveLayout(n: number): { at: number[]; k: number } {
  if (n <= 1) return { at: [0], k: 1 };
  if (n === 2) return { at: [-40, 40], k: 1 };
  return { at: [-80, 0, 80], k: 0.92 };
}

/** a whole stave as one fused sign, for the book: the runes stacked on one axis */
export function staveSvg(ids: RuneId[], cls = 'st-sign'): string {
  const { at } = staveLayout(ids.length);
  const h = ids.length * 80;
  const parts = ids
    .map((id, i) => {
      const r = runeById[id];
      return `<g transform="translate(0 ${at[i]})"><path class="rune__axis" d="${r.axis}"/><path class="rune__marks" d="${r.marks}"/></g>`;
    })
    .join('');
  return `<svg class="${cls}" viewBox="-24 ${-h / 2 - 4} 48 ${h + 8}" aria-hidden="true">${parts}</svg>`;
}
