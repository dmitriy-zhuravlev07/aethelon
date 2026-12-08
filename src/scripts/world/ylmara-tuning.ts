import { gsap, reduced, whenVisible, clamp, mulberry32, getLenis } from '../core';
import type { TuningContent, TuningId } from '../../i18n/ylmara/tuning.en';

/**
 * Tuning the Resonance (Ylmara). A night clearing on a canvas. The player picks what to ask for
 * (Growth, Healing, Call); its wave appears as a coloured dashed line. The bright line is the player's
 * own wave, the faint teal one the forest's hum. Three levers: frequency (how many waves across),
 * strength (height; below zero the wave turns against the forest) and overtone (smooth to ridged).
 * Each lever shows far / close / there and a glowing zone on its track; a ring shows the overall match.
 * When all three are there, the Sound button lights up; sounding plays the answer, then a card.
 * The clearing still plays hot and cold as atmosphere.
 * Secret fourth: the wave at the hum's frequency, pure and exactly against it cancels both lines:
 * Silence. Once found it can be chosen as a target too.
 */

type RGB = [number, number, number];
type ArtKey = 'glade' | 'tree' | 'beast';
type Answer = Exclude<TuningId, 'silence'>;
type StatusKey = keyof TuningContent['status'];

const TEAL: RGB = [111, 214, 196];
const AMBER: RGB = [240, 178, 92];
const FUCHSIA: RGB = [224, 112, 184];
const MOSS: RGB = [143, 207, 124];
const GOLD: RGB = [241, 226, 173];
const ASH: RGB = [190, 206, 200];
const EYE: RGB = [255, 228, 238];

/** the forest's own hum; Silence is this exactly inverted, with no overtone */
const HUM = { f: 58, s: 45 };
/* the target waves, in lever units: frequency 0–100, strength −100–100, overtone 0–100 */
const TARGETS: Record<TuningId, { f: number; s: number; o: number }> = {
  growth: { f: 30, s: 62, o: 12 },
  healing: { f: 74, s: 34, o: 78 },
  call: { f: 10, s: 92, o: 46 },
  silence: { f: HUM.f, s: -HUM.s, o: 0 },
};
type Lever = 'f' | 's' | 'o';
type Mark = 'far' | 'close' | 'there';
const LEVERS: Lever[] = ['f', 's', 'o'];
/** a lever is "there" inside this distance, "close" inside three times it */
const TOL: Record<Lever, number> = { f: 7, s: 12, o: 12 };
/** a lever's share of the match falls to nothing this far away */
const REACH: Record<Lever, number> = { f: 45, s: 90, o: 60 };
const COLOUR: Record<TuningId, RGB> = { growth: MOSS, healing: AMBER, call: FUCHSIA, silence: ASH };

const TAU = Math.PI * 2;
const rgba = (c: RGB, a: number) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${clamp(a).toFixed(3)})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const gauss = (d: number, w: number) => Math.exp(-((d / w) ** 2));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

const waveK = (f: number) => 1.3 + (f / 100) * 7.2; // cycles across the scene
const waveW = (f: number) => 0.8 + (f / 100) * 2.4; // drift, radians per second
/** smooth at 0, ridged at 100: small sharp ripples ride on the main wave */
const shape = (ph: number, o: number) => {
  const r = o / 100;
  return (Math.sin(ph) + r * (0.34 * Math.sin(4 * ph + 0.5) + 0.2 * Math.sin(7 * ph + 1.3))) / (1 + r * 0.3);
};

type Assessment = {
  s: number;
  mark: Record<Lever, Mark>;
  /** 0–1, the geometric mean of each lever's closeness */
  match: number;
  /** all three levers are there */
  inside: boolean;
  /** the secret: the wave lies exactly against the hum while another target is chosen */
  secret: boolean;
  /** how close the wave is to cancelling the hum, for the dimming of the scene */
  quiet: number;
};
const within = (v: Record<Lever, number>, g: Record<Lever, number>) => LEVERS.every((k) => Math.abs(v[k] - g[k]) <= TOL[k]);
function assess(f: number, s: number, o: number, target: TuningId): Assessment {
  const g = TARGETS[target];
  const v = { f, s, o };
  const mark = {} as Record<Lever, Mark>;
  let prod = 1;
  for (const k of LEVERS) {
    const d = Math.abs(v[k] - g[k]);
    mark[k] = d <= TOL[k] ? 'there' : d <= TOL[k] * 3 ? 'close' : 'far';
    prod *= Math.max(0.02, 1 - d / REACH[k]);
  }
  const quiet = s < 0 ? Math.exp(-(((f - HUM.f) / 12) ** 2 + ((s + HUM.s) / 22) ** 2 + (o / 22) ** 2)) : 0;
  return {
    s,
    mark,
    match: Math.cbrt(prod),
    inside: within(v, g),
    secret: target !== 'silence' && within(v, TARGETS.silence),
    quiet,
  };
}
function statusOf(a: Assessment, target: TuningId): StatusKey {
  if (a.inside) return target === 'silence' ? 'still' : 'ready';
  if (a.secret) return 'still';
  if (target !== 'silence' && a.s < -5) return a.quiet > 0.35 ? 'thinning' : 'against';
  if (target !== 'silence' && Math.abs(a.s) <= 5) return 'mute';
  return a.match < 0.5 ? 'cold' : a.match < 0.72 ? 'cool' : 'warm';
}

/* a front-facing beast in its own units (u = body height), feet at 0, up is negative */
type Seg = { x: number; y: number; cx: number; cy: number; x2: number; y2: number; w: number };
function antlers(seed: number, side: 1 | -1) {
  const r = mulberry32(seed);
  const out: Seg[] = [];
  const grow = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    const bow = (r() - 0.5) * 0.3 * len;
    const cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * bow;
    const cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * bow;
    out.push({ x: x * side, y, cx: cx * side, cy, x2: x2 * side, y2, w });
    if (depth <= 0) return;
    // the beam bends outwards, a tine goes up
    grow(x2, y2, ang + 0.16 + r() * 0.14, len * (0.74 + r() * 0.1), w * 0.72, depth - 1);
    grow(x2, y2, ang - 0.45 - r() * 0.3, len * (0.5 + r() * 0.2), w * 0.6, depth - 1 - (r() < 0.45 ? 1 : 0));
  };
  grow(0.07, -0.8, -1.2, 0.2, 0.034, 4);
  return out;
}
const ANTLERS = [...antlers(23, 1), ...antlers(41, -1)];

export function initTuning(root: HTMLElement) {
  const t = JSON.parse(root.dataset.text!) as TuningContent;
  const artSrc = JSON.parse(root.dataset.art ?? '{}') as Partial<Record<ArtKey, string>>;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]')!;
  const scene = root.querySelector<HTMLElement>('[data-scene]')!;
  const ctx = canvas.getContext('2d')!;
  const fIn = root.querySelector<HTMLInputElement>('[data-frequency]')!;
  const sIn = root.querySelector<HTMLInputElement>('[data-strength]')!;
  const oIn = root.querySelector<HTMLInputElement>('[data-overtone]')!;
  const inputs = [fIn, sIn, oIn];
  const msg = root.querySelector<HTMLElement>('[data-msg]')!;
  const soundBtn = root.querySelector<HTMLButtonElement>('[data-sound]')!;
  const caption = root.querySelector<HTMLElement>('[data-caption]')!;
  const card = root.querySelector<HTMLElement>('[data-card]')!;
  const cardTitle = root.querySelector<HTMLElement>('[data-card-title]')!;
  const cardUse = root.querySelector<HTMLElement>('[data-card-use]')!;
  const cardDanger = root.querySelector<HTMLElement>('[data-card-danger]')!;
  const cardGlyph = root.querySelector<SVGPathElement>('[data-card-glyph]')!;
  const againBtn = root.querySelector<HTMLButtonElement>('[data-again]')!;
  const glyphs: Record<string, string> = JSON.parse(card.dataset.glyphs ?? '{}');
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-target]')];
  const ring = root.querySelector<HTMLElement>('[data-ring]')!;
  const ringArc = root.querySelector<SVGCircleElement>('[data-ring-arc]')!;
  const ringVal = root.querySelector<HTMLElement>('[data-ring-val]')!;
  const RING_LEN = 2 * Math.PI * 25;
  const leverOf: Record<Lever, HTMLInputElement> = { f: fIn, s: sIn, o: oIn };

  /* ---------- the author's pictures, when they exist ---------- */
  const img: Partial<Record<ArtKey, HTMLImageElement>> = {};
  (Object.keys(artSrc) as ArtKey[]).forEach((k) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      img[k] = im;
      build();
      kick();
    };
    im.src = artSrc[k]!;
  });

  /* ---------- layout ---------- */
  let W = 1;
  let H = 1;
  let dpr = 1;
  let gy = 0; // where the clearing floor meets the fog
  let back: HTMLCanvasElement | null = null;
  let mid: HTMLCanvasElement | null = null;
  let top: HTMLCanvasElement | null = null;
  type Blade = { x: number; y: number; h: number; w: number; lean: number; ph: number; row: number; fill: string };
  type Spore = { x: number; y: number; v: number; ph: number; k: number; size: number };
  type Shoot = { x: number; y: number; h: number; bend: number; delay: number; petals: number; curl: boolean; c: RGB; leaves: number; ph: number; w: number };
  let blades: Blade[] = [];
  let spores: Spore[] = [];
  let shoots: Shoot[] = [];
  const SPORE_ANSWER: (Answer | null)[] = [null, null, 'healing', 'call', 'growth'];

  const sprite = (c: RGB) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const x = cv.getContext('2d')!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.65), 1));
    g.addColorStop(0.18, rgba(c, 0.75));
    g.addColorStop(0.5, rgba(c, 0.16));
    g.addColorStop(1, rgba(c, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return cv;
  };
  const SPR = { teal: sprite(TEAL), amber: sprite(AMBER), fuchsia: sprite(FUCHSIA), moss: sprite(MOSS), ash: sprite(ASH), eye: sprite(EYE) };
  const SPORE_SPR = [SPR.teal, SPR.teal, SPR.amber, SPR.fuchsia, SPR.moss];
  const sprOf = (c: RGB) => (c === MOSS ? SPR.moss : c === AMBER ? SPR.amber : c === FUCHSIA ? SPR.fuchsia : c === ASH ? SPR.ash : SPR.teal);

  const blob = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: RGB, a: number) => {
    if (a <= 0.002 || rx <= 0) return;
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(col, a));
    g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.fillRect(-rx, -rx, rx * 2, rx * 2);
    c.restore();
  };
  const cover = (c: CanvasRenderingContext2D, im: HTMLImageElement) => {
    const s = Math.max(W / im.width, H / im.height);
    const w = im.width * s;
    const h = im.height * s;
    c.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  };
  const layer = (paint: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const c = cv.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(c);
    return cv;
  };

  /* a trunk with a root flare, lit faintly from the fog behind on its right */
  const trunk = (c: CanvasRenderingContext2D, cx: number, w: number, base: number, rim = 0.5) => {
    const flare = w * 0.75;
    const knee = base - w * 1.6;
    c.beginPath();
    c.moveTo(cx - w * 0.42, -20);
    c.bezierCurveTo(cx - w * 0.52, base * 0.35, cx - w * 0.44, base * 0.7, cx - w * 0.5, knee);
    // the roots spread in one smooth sweep into the ground
    c.bezierCurveTo(cx - w * 0.54, base - w * 0.5, cx - w * 0.62 - flare * 0.4, base - 2, cx - w * 0.5 - flare, base + 8);
    c.lineTo(cx + w * 0.5 + flare, base + 8);
    c.bezierCurveTo(cx + w * 0.62 + flare * 0.4, base - 2, cx + w * 0.54, base - w * 0.5, cx + w * 0.5, knee);
    c.bezierCurveTo(cx + w * 0.44, base * 0.7, cx + w * 0.52, base * 0.35, cx + w * 0.42, -20);
    c.closePath();
    const g = c.createLinearGradient(cx - w * 0.6, 0, cx + w * 0.6, 0);
    g.addColorStop(0, '#020403');
    g.addColorStop(0.5, '#08100c');
    g.addColorStop(0.86, `rgba(${Math.round(16 + 20 * rim)},${Math.round(30 + 34 * rim)},${Math.round(26 + 30 * rim)},1)`);
    g.addColorStop(1, '#030504');
    c.fillStyle = g;
    c.fill();
  };

  const TREE = { x: 0.18, w: 0.1 };
  const treeBox = () => {
    const im = img.tree!;
    const th = H * 1.04;
    const tw = (th * im.width) / im.height;
    return { x: W * TREE.x - tw / 2, y: H * 0.98 - th, w: tw, h: th };
  };
  const woundGeo = () => {
    if (img.tree) {
      const b = treeBox();
      return { x: b.x + b.w * 0.5, y: b.y + b.h * 0.45, h: b.h * 0.14, w: b.w * 0.05 };
    }
    return { x: W * (TREE.x + 0.008), y: H * 0.61, h: H * 0.21, w: W * 0.014 };
  };

  const paintBack = (c: CanvasRenderingContext2D) => {
    if (img.glade) {
      cover(c, img.glade);
      c.fillStyle = 'rgba(3,6,5,0.3)';
      c.fillRect(0, 0, W, H);
      return;
    }
    const r = mulberry32(11);
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#020403');
    g.addColorStop(0.4, '#08110e');
    g.addColorStop(0.7, '#0d1a15');
    g.addColorStop(0.84, '#08110d');
    g.addColorStop(1, '#030504');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // pale fog behind the thicket, where a little light still gets through
    g = c.createRadialGradient(W * 0.48, H * 0.6, 0, W * 0.48, H * 0.6, W * 0.55);
    g.addColorStop(0, 'rgba(130,182,166,0.17)');
    g.addColorStop(0.5, 'rgba(110,160,145,0.06)');
    g.addColorStop(1, 'rgba(110,160,145,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // far trunks: thin, low contrast, lost in the fog
    for (let i = 0; i < 24; i++) {
      const x = r() * W;
      const w = (0.004 + r() * 0.012) * W;
      const b = H * (0.68 + r() * 0.08);
      c.fillStyle = `rgba(3,7,5,${(0.3 + r() * 0.4).toFixed(2)})`;
      c.beginPath();
      c.moveTo(x - w * 0.45, -5);
      c.lineTo(x + w * 0.45, -5);
      c.lineTo(x + w * 0.75, b);
      c.lineTo(x - w * 0.75, b);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 7; i++) blob(c, r() * W, H * (0.6 + r() * 0.12), W * (0.18 + r() * 0.2), H * 0.06, [140, 184, 170], 0.05 + r() * 0.04);
    // the canopy: heavy dark masses and hanging strands, a few with a glowing drop
    for (let i = 0; i < 10; i++) blob(c, r() * W, H * (-0.06 + r() * 0.12), W * (0.14 + r() * 0.2), H * (0.1 + r() * 0.08), [1, 3, 2], 0.95);
    for (let i = 0; i < 16; i++) {
      const x = r() * W;
      const len = (0.06 + r() * 0.26) * H;
      const sway = (r() - 0.5) * 24;
      c.strokeStyle = 'rgba(2,4,3,0.9)';
      c.lineWidth = 0.8 + r() * 1.6;
      c.beginPath();
      c.moveTo(x, -2);
      c.quadraticCurveTo(x + sway, len * 0.6, x + sway * 0.4, len);
      c.stroke();
      if (r() < 0.4) c.drawImage(r() < 0.7 ? SPR.teal : SPR.fuchsia, x + sway * 0.4 - 5, len - 5, 10, 10);
    }
  };

  const paintMid = (c: CanvasRenderingContext2D) => {
    const r = mulberry32(17);
    if (!img.glade) {
      // trunks in the middle distance, kept clear of the place where the beast will stand
      for (const [x, w] of [
        [0.035, 0.05],
        [0.335, 0.024],
        [0.695, 0.038],
        [0.83, 0.026],
        [0.975, 0.058],
      ] as const)
        trunk(c, W * x, W * w, gy + H * (0.005 + r() * 0.015), 0.4);
      // the floor of the clearing
      c.beginPath();
      c.moveTo(0, gy + H * 0.02);
      c.bezierCurveTo(W * 0.25, gy - H * 0.015, W * 0.6, gy + H * 0.02, W, gy - H * 0.005);
      c.lineTo(W, H);
      c.lineTo(0, H);
      c.closePath();
      const g = c.createLinearGradient(0, gy - H * 0.02, 0, H);
      g.addColorStop(0, '#0b1612');
      g.addColorStop(0.3, '#050b08');
      g.addColorStop(1, '#020302');
      c.fillStyle = g;
      c.fill();
      c.beginPath();
      c.moveTo(0, gy + H * 0.02);
      c.bezierCurveTo(W * 0.25, gy - H * 0.015, W * 0.6, gy + H * 0.02, W, gy - H * 0.005);
      c.strokeStyle = 'rgba(150,195,180,0.08)';
      c.lineWidth = 1.5;
      c.stroke();
      // fog lying on the floor softens the feet of the trunks
      for (let i = 0; i < 6; i++) blob(c, W * (i / 5), gy + H * 0.005, W * 0.2, H * 0.03, [140, 184, 170], 0.07);
    }
    // the wounded tree
    if (img.tree) {
      const b = treeBox();
      c.drawImage(img.tree, b.x, b.y, b.w, b.h);
      return;
    }
    const cx = W * TREE.x;
    const w = W * TREE.w;
    const base = gy + H * 0.035;
    // a heavy limb leaving the frame
    c.strokeStyle = '#040806';
    c.lineCap = 'round';
    c.lineWidth = w * 0.32;
    c.beginPath();
    c.moveTo(cx + w * 0.1, H * 0.2);
    c.quadraticCurveTo(cx + w * 0.9, H * 0.06, cx + w * 2.4, -H * 0.04);
    c.stroke();
    trunk(c, cx, w, base, 0.7);
    // bark
    c.lineWidth = 1.2;
    for (let i = 0; i < 10; i++) {
      const x = cx + (r() - 0.5) * w * 0.7;
      c.strokeStyle = `rgba(0,0,0,${(0.25 + r() * 0.3).toFixed(2)})`;
      c.beginPath();
      c.moveTo(x, -5);
      c.bezierCurveTo(x + (r() - 0.5) * 10, H * 0.3, x + (r() - 0.5) * 12, H * 0.6, x + (r() - 0.5) * w * 0.4, base);
      c.stroke();
    }
    // shelf fungi on the lit side
    for (let i = 0; i < 4; i++) {
      const y = H * (0.28 + i * 0.09 + r() * 0.04);
      const x = cx + w * (0.4 + r() * 0.06);
      const s = w * (0.1 + r() * 0.06);
      c.save();
      c.shadowColor = 'rgba(111,214,196,0.6)';
      c.shadowBlur = 8;
      c.fillStyle = 'rgba(111,214,196,0.32)';
      c.beginPath();
      c.ellipse(x, y, s, s * 0.32, -0.08, Math.PI, TAU);
      c.fill();
      c.restore();
    }
  };

  const paintTop = (c: CanvasRenderingContext2D) => {
    const g = c.createRadialGradient(W * 0.5, H * 0.55, W * 0.3, W * 0.5, H * 0.55, W * 0.82);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const t2 = c.createLinearGradient(0, 0, 0, H * 0.2);
    t2.addColorStop(0, 'rgba(1,2,2,0.7)');
    t2.addColorStop(1, 'rgba(1,2,2,0)');
    c.fillStyle = t2;
    c.fillRect(0, 0, W, H * 0.2);
  };

  const seed = () => {
    const rb = mulberry32(5);
    blades = [];
    const n = Math.round(W / 4.2);
    for (let i = 0; i < n; i++) {
      const row = rb();
      const shade = 1 - row;
      blades.push({
        x: rb() * W,
        y: gy + H * 0.025 + row * H * 0.2 + rb() * 6,
        h: H * (0.03 + row * 0.07 + rb() * 0.04),
        w: 1 + row * 2.4,
        lean: (rb() - 0.5) * 0.5,
        ph: rb() * TAU,
        row,
        fill: `rgb(${Math.round(3 + 11 * shade)},${Math.round(5 + 21 * shade)},${Math.round(4 + 16 * shade)})`,
      });
    }
    blades.sort((a, b) => a.row - b.row);
    const rs = mulberry32(9);
    spores = Array.from({ length: 110 }, () => ({ x: rs(), y: rs(), v: 0.012 + rs() * 0.03, ph: rs() * TAU, k: Math.floor(rs() * 5), size: 2 + rs() * 4 }));
    const rg = mulberry32(13);
    const cols: RGB[] = [MOSS, MOSS, AMBER, FUCHSIA, TEAL];
    shoots = Array.from({ length: 22 }, () => {
      const d = rg();
      return {
        x: W * (0.03 + rg() * 0.94),
        y: gy + H * (0.03 + d * 0.16),
        h: H * (0.12 + rg() * 0.2) * (0.6 + d * 0.8),
        bend: (rg() - 0.5) * 0.5,
        delay: rg() * 0.35,
        petals: 4 + Math.floor(rg() * 3),
        curl: rg() < 0.4,
        c: cols[Math.floor(rg() * cols.length)],
        leaves: 2 + Math.floor(rg() * 3),
        ph: rg() * TAU,
        w: 1 + d * 2,
      };
    });
  };

  const build = () => {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gy = H * 0.8;
    back = layer(paintBack);
    mid = layer(paintMid);
    top = layer(paintTop);
    seed();
  };

  /* ---------- state ---------- */
  /** calm: 1 while a found answer is being put back, so the wound reopens quietly instead of healing in reverse */
  const fx = { growth: 0, healing: 0, call: 0, dark: 0, freeze: 0, pulse: 0, ember: 0, calm: 0 };
  let target: TuningId = 'growth';
  /* what is drawn eases towards the levers and the target: sm.g* is the target (ghost) wave */
  const sm = {
    f: 50,
    s: 20,
    o: 50,
    gf: TARGETS.growth.f,
    gs: TARGETS.growth.s,
    go: TARGETS.growth.o,
    warm: 0,
    quiet: 0,
    snap: 0,
    per: { growth: 0, healing: 0, call: 0 } as Record<Answer, number>,
  };
  let T = 0;
  let busy = false;
  let open: TuningId | null = null;
  const found = new Set<TuningId>();
  const values = () => [Number(fIn.value), Number(sIn.value), Number(oIn.value)] as const;

  /* ---------- drawing ---------- */
  const drawBeast = (c: CanvasRenderingContext2D, prog: number, hint: number) => {
    const appear = smooth(0.15, 0.7, prog);
    const eyes = Math.max(hint, smooth(0.05, 0.3, prog));
    if (appear < 0.005 && eyes < 0.01) return;
    const e = easeOut(prog);
    const sc = 0.8 + 0.2 * e;
    const u = H * 0.46 * sc;
    const bx = W * 0.47;
    const by = gy + H * 0.015 - (1 - e) * H * 0.05;
    const breathe = 1 + Math.sin(T * 1.1) * 0.006 * appear;

    if (img.beast) {
      const im = img.beast;
      const h = H * 0.74 * sc;
      const w = (h * im.width) / im.height;
      c.save();
      c.globalAlpha = Math.max(appear, hint * 0.18);
      c.drawImage(im, bx - w / 2, by - h * breathe, w, h * breathe);
      c.restore();
      return;
    }

    if (appear > 0.005) {
      c.save();
      c.translate(bx, by);
      c.scale(u, u * breathe);
      c.globalAlpha = appear;
      // a soft mass, never a drawing: shoulders and a low head, sinking into the mist below
      c.filter = `blur(${Math.max(1.5, u * 0.012).toFixed(1)}px)`;
      c.shadowColor = 'rgba(120,200,184,0.2)';
      c.shadowBlur = 30;
      const g = c.createLinearGradient(0, -0.95, 0, 0);
      g.addColorStop(0, 'rgba(2,4,3,1)');
      g.addColorStop(0.55, 'rgba(2,4,3,1)');
      g.addColorStop(0.82, 'rgba(2,4,3,0.75)');
      g.addColorStop(1, 'rgba(2,4,3,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-0.42, -0.1);
      c.bezierCurveTo(-0.44, -0.45, -0.36, -0.7, -0.2, -0.84);
      c.bezierCurveTo(-0.1, -0.92, 0.1, -0.92, 0.2, -0.84);
      c.bezierCurveTo(0.36, -0.7, 0.44, -0.45, 0.42, -0.1);
      c.lineTo(0.42, 0);
      c.lineTo(-0.42, 0);
      c.closePath();
      c.fill();
      // the long head hangs low in front of the chest
      c.beginPath();
      c.moveTo(-0.09, -0.78);
      c.bezierCurveTo(-0.11, -0.6, -0.08, -0.44, -0.05, -0.36);
      c.quadraticCurveTo(0, -0.33, 0.05, -0.36);
      c.bezierCurveTo(0.08, -0.44, 0.11, -0.6, 0.09, -0.78);
      c.closePath();
      c.fillStyle = '#010202';
      c.fill();
      c.filter = 'none';
      c.shadowBlur = 18;
      c.shadowColor = 'rgba(120,200,184,0.22)';
      c.strokeStyle = '#020403';
      c.lineCap = 'round';
      for (const sg of ANTLERS) {
        c.lineWidth = sg.w;
        c.beginPath();
        c.moveTo(sg.x, sg.y);
        c.quadraticCurveTo(sg.cx, sg.cy, sg.x2, sg.y2);
        c.stroke();
      }
      c.restore();
      // mist gathers round its legs
      blob(c, bx, by - u * 0.08, u * 0.75, u * 0.16, [150, 190, 178], 0.16 * appear);
    }
    // the eyes come first, deep in the thicket: two small points, nothing more
    const blink = Math.sin(T * 0.9 + 1.3) > 0.992 ? 0.15 : 1;
    const ea = eyes * blink;
    if (ea > 0.01) {
      for (const s of [-1, 1]) {
        const ex = bx + s * 0.05 * u;
        const ey = by - 0.62 * u * breathe;
        const g = u * 0.03;
        c.globalAlpha = ea * 0.8;
        c.drawImage(SPR.eye, ex - g, ey - g, g * 2, g * 2);
        c.globalAlpha = ea;
        c.fillStyle = rgba(EYE, 1);
        c.beginPath();
        c.ellipse(ex, ey, u * 0.008, u * 0.004 * blink, s * 0.25, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    // breath in the cold air once it has arrived
    if (prog > 0.95) {
      const ph = (T % 3.4) / 3.4;
      if (ph < 0.6) blob(c, bx + Math.sin(T) * u * 0.02, by - 0.3 * u - ph * u * 0.08, u * (0.04 + ph * 0.22), u * (0.03 + ph * 0.12), [200, 215, 210], (0.6 - ph) * 0.22 * appear);
    }
    // a ground ripple where it steps
    if (prog > 0.6 && prog < 1) {
      const k = smooth(0.6, 1, prog);
      c.strokeStyle = rgba(FUCHSIA, (1 - k) * 0.35);
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(bx, by + H * 0.01, k * W * 0.3, k * H * 0.04, 0, 0, TAU);
      c.stroke();
    }
  };

  const almond = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    c.beginPath();
    c.moveTo(x, y - h / 2);
    c.bezierCurveTo(x + w * 1.3, y - h * 0.2, x + w * 1.3, y + h * 0.2, x, y + h / 2);
    c.bezierCurveTo(x - w * 1.3, y + h * 0.2, x - w * 1.3, y - h * 0.2, x, y - h / 2);
  };

  const drawWound = (c: CanvasRenderingContext2D, h: number, hint: number) => {
    const g = woundGeo();
    const openness = 1 - smooth(0.2, 0.85, h);
    const beat = 0.7 + 0.3 * Math.sin(T * 2.4);
    const heat = Math.sin(clamp(h) * Math.PI) * (1 - fx.calm);
    if (!img.tree && openness > 0.01) {
      almond(c, g.x, g.y, g.w * openness, g.h * (0.6 + 0.4 * openness));
      c.fillStyle = '#040201';
      c.fill();
      // the heartwood shows faintly in the split
      c.save();
      c.clip();
      blob(c, g.x, g.y + g.h * 0.05, g.w * 1.2, g.h * 0.45, AMBER, (0.1 + hint * 0.4 * beat) * openness);
      c.restore();
    }
    c.save();
    c.globalCompositeOperation = 'lighter';
    // light round the lips of the wound
    const edge = clamp(0.1 + hint * 0.55 * beat + heat * 0.9);
    if (openness > 0.01) {
      almond(c, g.x, g.y, g.w * openness, g.h * (0.6 + 0.4 * openness));
      c.shadowColor = rgba(AMBER, 0.9);
      c.shadowBlur = 14;
      c.strokeStyle = rgba(AMBER, edge * 0.8);
      c.lineWidth = 1.3;
      c.stroke();
      c.shadowBlur = 0;
    }
    if (hint > 0.05 || h > 0) blob(c, g.x, g.y, g.w * 6, g.h * 1.1, AMBER, (hint * 0.14 * beat + heat * 0.42) * (img.tree ? 1.4 : 1));
    // threads of light stitching across
    if (h > 0.04 && h < 0.97 && fx.calm < 0.5) {
      const n = 8;
      for (let k = 0; k < n; k++) {
        const pk = clamp((h - 0.06 - k * 0.045) / 0.3);
        if (pk <= 0) continue;
        const yk = g.y - g.h * 0.42 + (g.h * 0.84 * (k + 0.5)) / n;
        const half = g.w * 1.25 * Math.max(openness, 0.25);
        c.strokeStyle = rgba(mix(AMBER, GOLD, 0.5), Math.sin(pk * Math.PI) * 0.9);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(g.x - half, yk - 2);
        c.quadraticCurveTo(g.x, yk + 3, g.x - half + half * 2 * pk, yk - 2 + 4 * pk);
        c.stroke();
      }
    }
    // the seam it leaves behind
    if (h > 0.2) {
      const a = smooth(0.2, 0.8, h) * (1 - 0.6 * smooth(0.85, 1, h));
      c.shadowColor = rgba(GOLD, 0.9);
      c.shadowBlur = 10;
      c.strokeStyle = rgba(mix(AMBER, GOLD, 0.6), a);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(g.x, g.y - g.h * 0.45);
      c.quadraticCurveTo(g.x + g.w * 0.3, g.y, g.x, g.y + g.h * 0.45);
      c.stroke();
      c.shadowBlur = 0;
    }
    // motes rising out of it
    if (heat > 0.02) {
      for (let m = 0; m < 12; m++) {
        const ph = (T * 0.35 + m / 12) % 1;
        const x = g.x + Math.sin(m * 7.1 + T * 0.8) * g.w * 2.2;
        const y = g.y + g.h * 0.4 - ph * g.h * 1.8;
        const s = 3 + (m % 3) * 2;
        c.globalAlpha = (1 - ph) * heat * 0.9;
        c.drawImage(SPR.amber, x - s, y - s, s * 2, s * 2);
      }
      c.globalAlpha = 1;
    }
    c.restore();
  };

  const qpt = (a: number, b: number, cc: number, t2: number) => (1 - t2) * (1 - t2) * a + 2 * (1 - t2) * t2 * cc + t2 * t2 * b;
  const drawGrowth = (c: CanvasRenderingContext2D, g: number, hint: number) => {
    const peek = hint * hint * 0.24;
    if (g < 0.003 && peek < 0.004) return;
    if (g > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) blob(c, W * (0.1 + i * 0.16), gy + H * 0.06, W * 0.12, H * 0.035, MOSS, 0.08 * g);
      c.restore();
    }
    for (const s of shoots) {
      const p = Math.max(peek, clamp((g - s.delay) / 0.65));
      if (p <= 0.002) continue;
      const hh = s.h * easeOut(p);
      const sway = Math.sin(T * 1.2 + s.ph) * 0.05 * hh * (1 - fx.freeze);
      const x0 = s.x;
      const y0 = s.y;
      const x1 = s.x + s.bend * hh + sway;
      const y1 = s.y - hh;
      const cx = s.x + s.bend * hh * 0.1 - sway * 0.4;
      const cy = s.y - hh * 0.55;
      c.lineCap = 'round';
      c.strokeStyle = '#0c1d12';
      c.lineWidth = s.w * (0.6 + 0.6 * p);
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(cx, cy, x1, y1);
      c.stroke();
      c.strokeStyle = rgba(MOSS, 0.45 * p);
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(x0 + 0.6, y0);
      c.quadraticCurveTo(cx + 0.6, cy, x1 + 0.6, y1);
      c.stroke();
      // leaves unfold along the stem
      for (let j = 0; j < s.leaves; j++) {
        const at = (j + 1) / (s.leaves + 1);
        const lp = clamp((p - at * 0.8) / 0.25);
        if (lp <= 0) continue;
        const lx = qpt(x0, x1, cx, at * p);
        const ly = qpt(y0, y1, cy, at * p);
        const side = j % 2 ? 1 : -1;
        const len = s.h * 0.07 * lp;
        c.save();
        c.translate(lx, ly);
        c.rotate(-Math.PI / 2 + side * (0.95 + Math.sin(T + s.ph + j) * 0.06));
        c.fillStyle = 'rgba(20,46,28,0.95)';
        c.strokeStyle = rgba(MOSS, 0.4 * lp);
        c.lineWidth = 0.6;
        c.beginPath();
        c.ellipse(len, 0, len, len * 0.38, 0, 0, TAU);
        c.fill();
        c.stroke();
        c.restore();
      }
      // the tip: a glowing cup that opens, or a fern curl that unrolls
      const bloom = clamp((p - 0.7) / 0.3);
      const tilt = Math.atan2(y1 - cy, x1 - cx) + Math.PI / 2;
      if (s.curl) {
        const turns = 1.6 * (1 - 0.55 * easeOut(bloom)) + 0.2;
        const r0 = s.h * 0.05 * (0.4 + 0.6 * p);
        c.save();
        c.translate(x1, y1);
        c.rotate(tilt + (s.bend > 0 ? 0.3 : -0.3));
        const dir = s.bend > 0 ? 1 : -1;
        c.strokeStyle = '#0c1d12';
        c.lineWidth = s.w * 0.8;
        c.beginPath();
        let ex = 0;
        let ey = 0;
        for (let i = 0; i <= 28; i++) {
          const a = (i / 28) * turns * TAU;
          const rr = r0 * (1 - i / 34);
          ex = dir * (rr - Math.cos(a) * rr);
          ey = -Math.sin(a) * rr;
          if (i) c.lineTo(ex, ey);
          else c.moveTo(ex, ey);
        }
        c.stroke();
        c.strokeStyle = rgba(s.c, 0.55 * p);
        c.lineWidth = 0.8;
        c.stroke();
        const gl = s.h * 0.09 * (0.4 + bloom);
        c.globalAlpha = 0.7 * p;
        c.drawImage(sprOf(s.c), ex - gl, ey - gl, gl * 2, gl * 2);
        c.restore();
        c.globalAlpha = 1;
      } else if (bloom > 0) {
        const pr = s.h * 0.045 * easeOut(bloom);
        const gl = s.h * 0.22 * bloom;
        c.globalAlpha = 0.5 * bloom;
        c.drawImage(sprOf(s.c), x1 - gl, y1 - pr - gl, gl * 2, gl * 2);
        c.globalAlpha = 1;
        c.save();
        c.translate(x1, y1);
        c.rotate(tilt);
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = rgba(s.c, 0.5);
        const n = s.petals;
        for (let k = 0; k < n; k++) {
          // petals fan upwards from the tip, like a cup seen from the side
          const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * (0.5 + 1.1 * easeOut(bloom));
          c.save();
          c.rotate(a + Math.PI / 2);
          c.beginPath();
          c.ellipse(0, -pr * 1.15, pr * 0.42, pr * 1.2, 0, 0, TAU);
          c.fill();
          c.restore();
        }
        c.fillStyle = rgba(mix(s.c, [255, 255, 255], 0.75), 0.9 * bloom);
        c.beginPath();
        c.arc(0, -pr * 0.9, pr * 0.22, 0, TAU);
        c.fill();
        c.restore();
      }
    }
  };

  const drawGrass = (c: CanvasRenderingContext2D) => {
    const still = (1 - fx.freeze) * (1 - sm.quiet * 0.8);
    const amp = (0.03 + sm.warm * 0.2 + fx.growth * 0.05) * still;
    for (const b of blades) {
      const sw = Math.sin(T * 1.6 + b.x * 0.012 + b.ph * 0.3) * amp + b.lean * 0.4 + Math.sin(T * 0.5 + b.ph) * 0.02 * still;
      const tx = b.x + Math.sin(sw) * b.h;
      const ty = b.y - Math.cos(sw) * b.h;
      const cx = b.x + Math.sin(sw * 0.5) * b.h * 0.5;
      const cy = b.y - b.h * 0.55;
      c.fillStyle = b.fill;
      c.beginPath();
      c.moveTo(b.x - b.w, b.y);
      c.quadraticCurveTo(cx, cy, tx, ty);
      c.quadraticCurveTo(cx, cy, b.x + b.w, b.y);
      c.fill();
    }
    // dew on the back rows catches the colour of the answer
    const a = sm.warm * 0.35 * (1 - fx.dark);
    if (a > 0.02) {
      const sp = sprOf(nearestTint());
      for (let i = 0; i < blades.length; i += 3) {
        const b = blades[i];
        if (b.row > 0.45) break;
        const sw = Math.sin(T * 1.6 + b.x * 0.012 + b.ph * 0.3) * amp + b.lean * 0.4;
        c.globalAlpha = a * (0.5 + 0.5 * Math.sin(T * 2 + b.ph));
        c.drawImage(sp, b.x + Math.sin(sw) * b.h - 3, b.y - Math.cos(sw) * b.h - 3, 6, 6);
      }
      c.globalAlpha = 1;
    }
  };

  let nearest: RGB = TEAL;
  const nearestTint = () => nearest;

  const drawSpores = (c: CanvasRenderingContext2D, dt: number) => {
    const speed = (0.4 + sm.warm * 1.6 + fx.growth * 0.8) * (1 - fx.freeze) * (1 - sm.quiet * 0.7);
    for (const s of spores) {
      s.y -= s.v * dt * speed;
      s.x += Math.sin(T * 0.4 + s.ph) * 0.0004 * (1 - fx.freeze);
      if (s.y < -0.05) {
        s.y = 1.02;
        s.x = Math.random();
      }
      const ans = SPORE_ANSWER[s.k];
      const match = ans ? sm.per[ans] : 0;
      let a = ans ? 0.03 : 0.1 + sm.warm * 0.25;
      a += match * 0.9;
      const tw = 0.55 + 0.45 * Math.sin(T * (0.8 + s.ph * 0.2) + s.ph * 3);
      a *= tw * (1 - fx.dark * 0.97) * (1 - sm.quiet * 0.85);
      if (a < 0.01) continue;
      const size = s.size * (1 + match * 1.4);
      c.globalAlpha = clamp(a);
      c.drawImage(SPORE_SPR[s.k], s.x * W - size, s.y * H - size, size * 2, size * 2);
    }
    c.globalAlpha = 1;
  };

  const drawFrontMist = (c: CanvasRenderingContext2D) => {
    for (let i = 0; i < 6; i++) {
      const v = (i % 2 ? 1 : -1) * (6 + i * 2);
      const x = ((((i * 0.23 + 0.1) * W + T * v) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2;
      blob(c, x, gy - H * 0.01 + (i % 3) * H * 0.02, W * 0.26, H * 0.045, [150, 190, 178], (0.07 + sm.warm * 0.03) * (1 - sm.quiet * 0.6));
    }
  };

  const drawHum = (c: CanvasRenderingContext2D) => {
    const tint = nearestTint();
    const beat = 0.75 + 0.25 * Math.sin(T * 2.2);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const live = (1 - sm.quiet) * (1 - fx.dark);
    blob(c, W * 0.5, gy, W * 0.55, H * 0.16, tint, (0.03 + sm.warm * 0.16) * beat * live);
    // the whole clearing brightens a little as it leans in
    blob(c, W * 0.5, H * 0.5, W * 0.6, H * 0.45, tint, sm.warm * sm.warm * 0.07 * live);
    // low rings on the floor of the clearing, the hum made visible
    c.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
      const r = (T * 0.2 + k / 3) % 1;
      const a = Math.sin(r * Math.PI) * sm.warm * 0.5 * (1 - fx.dark);
      if (a < 0.01) continue;
      c.strokeStyle = rgba(tint, a);
      c.beginPath();
      c.ellipse(W * 0.5, gy + H * 0.07, r * W * 0.55, r * H * 0.07, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  };

  const drawWaves = (c: CanvasRenderingContext2D) => {
    // below the wound and the beast's head, above the grass
    const y0 = H * 0.6;
    const x0 = W * 0.03;
    const x1 = W * 0.97;
    const amp = H * 0.14;
    const N = Math.max(100, Math.round(W / 4));
    // the player's line, settled onto the target once all three levers are there
    const sn = sm.snap * 0.95;
    const pf = sm.f + (sm.gf - sm.f) * sn;
    const ps = sm.s + (sm.gs - sm.s) * sn;
    const po = sm.o + (sm.go - sm.o) * sn;
    const lock = gauss(pf - HUM.f, 8) * gauss(po, 20);
    // while the silence holds, everything lies flat
    const cancel = Math.max(ps < 0 ? lock * gauss(ps + HUM.s, 16) : 0, fx.freeze);
    const dim = 1 - fx.dark * 0.55;
    const env = (u: number) => smooth(0, 0.08, u) * smooth(1, 0.92, u);
    const fade = (col: RGB, a: number) => {
      const g = c.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.08, rgba(col, a));
      g.addColorStop(0.92, rgba(col, a));
      g.addColorStop(1, rgba(col, 0));
      return g;
    };
    const trace = (fn: (u: number) => number) => {
      c.beginPath();
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const y = y0 - fn(u) * amp * env(u);
        if (i) c.lineTo(x0 + (x1 - x0) * u, y);
        else c.moveTo(x0, y);
      }
    };
    // the forest's hum is not drawn (three lines flicker); it is felt instead: the scene dims as the wave cancels it
    // the wave the forest answers to: a coloured dashed line to lay yours on
    const tc = COLOUR[target];
    const gk = waveK(sm.gf);
    const gw = waveW(sm.gf);
    const gflat = target === 'silence' ? 1 - cancel * 0.97 : 1;
    const gdim = 1 - fx.dark * 0.92;
    trace((u) => (sm.gs / 100) * gflat * shape(TAU * gk * u - gw * T, sm.go));
    c.strokeStyle = fade(tc, (0.13 + sm.warm * 0.1) * gdim);
    c.lineWidth = 9;
    c.stroke();
    c.setLineDash([7, 7]);
    c.lineDashOffset = -T * 14;
    c.strokeStyle = fade(mix(tc, [255, 255, 255], 0.15), 0.8 * gdim);
    c.lineWidth = 1.6;
    c.stroke();
    c.setLineDash([]);
    // the resonator
    const k = waveK(pf);
    const w = waveW(pf);
    trace((u) => (ps / 100) * (1 - cancel * 0.97) * shape(TAU * k * u - w * T, po));
    const col = mix(GOLD, tc, sm.warm * 0.45);
    c.strokeStyle = fade(col, (0.08 + sm.warm * 0.08 + fx.pulse * 0.25) * dim);
    c.lineWidth = 7 + fx.pulse * 6;
    c.stroke();
    c.save();
    c.shadowColor = rgba(col, 0.8);
    c.shadowBlur = 10 + fx.pulse * 14;
    c.strokeStyle = fade(mix(col, [255, 255, 255], 0.25), 0.95 * dim);
    c.lineWidth = 1.8 + fx.pulse * 1.4;
    c.stroke();
    c.restore();
    // the pulse when the wave is sounded
    if (fx.pulse > 0.01) {
      const r = 1 - fx.pulse;
      c.strokeStyle = rgba(col, fx.pulse * 0.4);
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(W * 0.5, y0, r * W * 0.62 + 4, (r * W * 0.62 + 4) * 0.36, 0, 0, TAU);
      c.stroke();
    }
    // after the silence, one light comes back first
    if (fx.ember > 0.01) {
      const s = 14 * fx.ember;
      c.globalAlpha = fx.ember;
      c.drawImage(SPR.teal, W * 0.5 - s, y0 - s, s * 2, s * 2);
      c.globalAlpha = 1;
    }
  };

  const render = (dt: number) => {
    const c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (back) c.drawImage(back, 0, 0, W, H);
    drawHum(c);
    drawBeast(c, fx.call, sm.per.call ** 2 * 0.65 * (1 - fx.dark));
    drawFrontMist(c);
    if (mid) c.drawImage(mid, 0, 0, W, H);
    drawWound(c, fx.healing, sm.per.healing ** 2 * (1 - fx.dark));
    drawGrowth(c, fx.growth, sm.per.growth);
    drawGrass(c);
    drawSpores(c, dt);
    const shade = Math.max(sm.quiet * 0.45, fx.dark * 0.9);
    if (shade > 0.005) {
      c.fillStyle = `rgba(1,2,2,${shade.toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
    if (top) c.drawImage(top, 0, 0, W, H);
    drawWaves(c);
  };

  /* ---------- the loop: runs only while the section is on screen ---------- */
  let raf = 0;
  let last = 0;
  let visible = false;
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!reduced) T += dt * (1 - fx.freeze);
    // ease towards what the levers say
    const [f, s, o] = values();
    const a = assess(f, s, o, target);
    const g = TARGETS[target];
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4);
    const kf = reduced ? 1 : 1 - Math.exp(-dt * 12);
    const kg = reduced ? 1 : 1 - Math.exp(-dt * 6);
    sm.f += (f - sm.f) * kf;
    sm.s += (s - sm.s) * kf;
    sm.o += (o - sm.o) * kf;
    sm.gf += (g.f - sm.gf) * kg;
    sm.gs += (g.s - sm.gs) * kg;
    sm.go += (g.o - sm.go) * kg;
    // once all three levers are there, the line settles onto the target
    sm.snap += ((a.inside ? 1 : 0) - sm.snap) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
    // the forest's hot and cold answers only to the chosen target
    const warm = smooth(0.45, 1, a.match);
    sm.warm += (warm - sm.warm) * k;
    sm.quiet += (a.quiet - sm.quiet) * k;
    for (const id of ['growth', 'healing', 'call'] as const) sm.per[id] += ((id === target ? warm : 0) - sm.per[id]) * k;
    nearest = mix(nearest, COLOUR[target], k);
    render(dt);
    if (visible && !reduced) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  /* ---------- the controls ---------- */
  let lastKey: StatusKey | '' = '';
  let missTimer = 0;
  const say = (text: string, kind: string) => {
    msg.textContent = text;
    msg.dataset.kind = kind;
  };
  const updateStatus = (force = false) => {
    const [f, s, o] = values();
    const a = assess(f, s, o, target);
    const key = statusOf(a, target);
    if (force || key !== lastKey) {
      window.clearTimeout(missTimer);
      say(t.status[key], key);
      lastKey = key;
    }
    root.style.setProperty('--tn-tint', (a.secret ? ASH : COLOUR[target]).join(' '));
    // each lever: far / close / there, and the right zone on its track
    const g = TARGETS[target];
    for (const k of LEVERS) {
      const inp = leverOf[k];
      const lever = inp.closest<HTMLElement>('.tn-lever')!;
      const min = Number(inp.min);
      const span = Number(inp.max) - min;
      lever.dataset.state = a.mark[k];
      lever.querySelector('[data-mark-word]')!.textContent = t.marks[a.mark[k]];
      lever.style.setProperty('--z1', String((clamp((g[k] - TOL[k] - min) / span) * 100).toFixed(1)));
      lever.style.setProperty('--z2', String((clamp((g[k] + TOL[k] - min) / span) * 100).toFixed(1)));
      inp.setAttribute('aria-valuetext', `${inp.value}, ${t.marks[a.mark[k]]}`);
    }
    // the overall match
    const pct = a.inside ? Math.max(90, Math.round(a.match * 100)) : Math.min(89, Math.round(a.match * 100));
    ringVal.textContent = String(pct);
    ringArc.style.strokeDashoffset = String((RING_LEN * (1 - pct / 100)).toFixed(2));
    const ready = a.inside || a.secret;
    ring.classList.toggle('is-ready', ready);
    soundBtn.classList.toggle('is-ready', ready);
  };
  const syncLever = (inp: HTMLInputElement) => {
    const lever = inp.closest<HTMLElement>('.tn-lever')!;
    const min = Number(inp.min);
    const max = Number(inp.max);
    const v = Number(inp.value);
    const pct = ((v - min) / (max - min)) * 100;
    const bip = lever.classList.contains('tn-lever--bipolar');
    lever.style.setProperty('--a', String(bip ? Math.min(50, pct) : 0));
    lever.style.setProperty('--b', String(bip ? Math.max(50, pct) : pct));
    lever.classList.toggle('is-against', v < 0);
  };
  inputs.forEach((inp) => {
    syncLever(inp);
    inp.addEventListener('input', () => {
      syncLever(inp);
      if (open) closeCard(false);
      updateStatus();
      kick();
    });
  });

  const setLocked = (on: boolean) => {
    busy = on;
    inputs.forEach((i) => (i.disabled = on));
    soundBtn.disabled = on;
    tabs.forEach((b) => b.toggleAttribute('inert', on));
    root.classList.toggle('is-playing', on);
  };

  const showCard = (id: TuningId, focus = true) => {
    const r = t.results.find((x) => x.id === id)!;
    cardTitle.textContent = r.title;
    cardUse.textContent = r.use;
    cardDanger.textContent = r.danger;
    cardGlyph.setAttribute('d', glyphs[id] ?? '');
    card.style.setProperty('--tn-tint', COLOUR[id].join(' '));
    card.classList.add('is-on');
    open = id;
    if (focus) againBtn.focus({ preventScroll: true });
  };
  function closeCard(refocus = true) {
    card.classList.remove('is-on');
    caption.classList.remove('is-on');
    open = null;
    if (reduced) {
      Object.assign(fx, { growth: 0, healing: 0, call: 0 });
      kick();
    } else {
      fx.calm = 1;
      gsap.to(fx, { growth: 0, healing: 0, call: 0, duration: 1.3, ease: 'power2.inOut', onUpdate: kick, onComplete: () => void (fx.calm = 0) });
    }
    if (refocus) soundBtn.focus({ preventScroll: true });
  }
  againBtn.addEventListener('click', () => closeCard());
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCard();
  });

  const log = (id: TuningId) => {
    if (found.has(id)) return;
    found.add(id);
    if (id === 'silence') unlock(id);
  };
  /* ---------- sounding the wave ---------- */
  const play = (id: TuningId) => {
    setLocked(true);
    gsap.killTweensOf(fx, 'growth,healing,call');
    fx.calm = 0;
    for (const k of ['growth', 'healing', 'call'] as const) if (k !== id) fx[k] = 0;
    const r = t.results.find((x) => x.id === id)!;
    caption.textContent = r.caption;
    caption.classList.add('is-on');
    // on a phone the scene may be above the fold by now
    const rect = scene.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      const y = window.scrollY + rect.top - Math.max(16, (window.innerHeight - rect.height) / 3);
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 0.9 });
      else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }
    const done = () => {
      setLocked(false);
      root.classList.remove('is-silent');
      log(id);
      showCard(id);
      kick();
    };
    if (reduced) {
      if (id === 'silence') {
        root.classList.add('is-silent');
        fx.dark = 0.85;
        kick();
        window.setTimeout(() => {
          fx.dark = 0;
          done();
        }, 1400);
      } else {
        fx[id] = 1;
        kick();
        window.setTimeout(done, 300);
      }
      return;
    }
    const tl = gsap.timeline({ onUpdate: kick, onComplete: done });
    if (id === 'growth') tl.to(fx, { growth: 1, duration: 3.4, ease: 'power1.inOut' });
    else if (id === 'healing') tl.to(fx, { healing: 1, duration: 3.6, ease: 'power1.inOut' });
    else if (id === 'call') {
      tl.to(fx, { call: 1, duration: 4.2, ease: 'power1.inOut' });
      tl.add(() => {
        gsap.fromTo(scene, { y: 0 }, { y: 3, duration: 0.07, yoyo: true, repeat: 3, ease: 'power1.inOut', clearProps: 'transform' });
      }, 2.9);
    } else {
      root.classList.add('is-silent');
      tl.to(fx, { dark: 1, freeze: 1, duration: 1, ease: 'power2.in' })
        .to(fx, { ember: 1, duration: 0.9, ease: 'power1.inOut' }, '+=1.1')
        .to(fx, { ember: 0, duration: 0.7 }, '+=0.3')
        .to(fx, { dark: 0, freeze: 0, duration: 1.8, ease: 'power1.inOut' }, '-=0.5');
    }
  };

  soundBtn.addEventListener('click', () => {
    if (busy) return;
    soundBtn.classList.remove('is-pulse');
    void soundBtn.offsetWidth;
    soundBtn.classList.add('is-pulse');
    if (open) closeCard(false);
    if (!reduced) gsap.fromTo(fx, { pulse: 1 }, { pulse: 0, duration: 1.1, ease: 'power2.out', onUpdate: kick });
    const [f, s, o] = values();
    const a = assess(f, s, o, target);
    const hit: TuningId | null = a.inside ? target : a.secret ? 'silence' : null;
    if (!hit) {
      say(t.status.miss, 'miss');
      lastKey = '';
      window.clearTimeout(missTimer);
      missTimer = window.setTimeout(() => updateStatus(true), 2800);
      return;
    }
    play(hit);
  });

  /* ---------- choosing what to ask for ---------- */
  const choose = (id: TuningId) => {
    if (busy) return;
    target = id;
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.target === id)));
    if (open) closeCard(false);
    updateStatus(true);
    kick();
  };
  tabs.forEach((b) => b.addEventListener('click', () => choose(b.dataset.target as TuningId)));
  // arrow keys move along the row of targets
  tabs.forEach((b, i) =>
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const avail = tabs.filter((x) => !x.hidden);
      const at = avail.indexOf(tabs[i]);
      const next = avail[(at + (e.key === 'ArrowRight' ? 1 : avail.length - 1)) % avail.length];
      next.focus();
      choose(next.dataset.target as TuningId);
    }),
  );
  const unlock = (id: TuningId) => {
    // the secret gets its own tab only once it has been found
    const b = tabs.find((x) => x.dataset.target === id);
    if (!b || !b.hidden) return;
    b.hidden = false;
    if (!reduced) gsap.fromTo(b, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', clearProps: 'opacity,transform' });
  };

  /* ---------- start ---------- */
  const [f0, s0, o0] = values();
  sm.f = f0;
  sm.s = s0;
  sm.o = o0;
  build();
  updateStatus(true);
  kick();
  let resizeRaf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      const rect = canvas.getBoundingClientRect();
      if (Math.round(rect.width) === W && Math.round(rect.height) === H) return;
      build();
      kick();
    });
  }).observe(canvas);
  whenVisible(root, (v) => {
    visible = v;
    if (v) kick();
  });
}
