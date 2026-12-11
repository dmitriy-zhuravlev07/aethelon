import { reduced, mulberry32, clamp, lerp, easeInOutCubic } from '../core';
import { rgba, mix, smooth, glow, makeBloom, vignette as vignetteOf, makeMotes, drawMotes as motes, layer, mount, type RGB, type C2, type Par, type Mote, type MoteLook, type Render } from './canvas-kit';

/**
 * Living pictures for the "How resonance works" bento. Every cell is one canvas drawn in layers:
 * a deep background with parallax, the subject, additive glow on top and drifting motes.
 */

const TEAL: RGB = [111, 214, 196];
const AMBER: RGB = [240, 178, 92];
const FUCHSIA: RGB = [224, 112, 184];
const MOSS: RGB = [143, 207, 124];
const GOLD: RGB = [226, 206, 150];
const SILVER: RGB = [206, 214, 222];
const PALE: RGB = [205, 244, 232];
const WARM: RGB = [255, 226, 170];
const TAU = Math.PI * 2;

const easeOutBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

/* ---------- glow, motes and mounting: canvas-kit, in Ylmara's own measure ---------- */
const bloom = makeBloom(0.05, 0.15, 0.35);
/* motes: slow dust and spores at several depths */
const MOTES: MoteLook = { px: 3, pz: 16, py: 2, pyz: 8, far: 0.75, farR: [5, 9], farA: 0.16, nearR: [2.2, 5], nearA: [0.75, 0.5] };
const drawMotes = (ctx: C2, ms: Mote[], W: number, H: number, t: number, dt: number, P: Par, speed = 1, alpha = 1, tint?: (c: RGB) => RGB) =>
  motes(ctx, ms, W, H, t, dt, P, MOTES, { speed, alpha, tint });

/* ---------- shared scenery ---------- */
function trunks(c: C2, W: number, top: number, bottom: number, n: number, seed: number, col: string, rim: number, wMin: number, wMax: number) {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const x = -20 + ((i + r() * 0.8) / n) * (W + 40);
    const w = wMin + r() * (wMax - wMin);
    const bend = (r() - 0.5) * w * 1.6;
    c.beginPath();
    c.moveTo(x - w * 0.42, top);
    c.quadraticCurveTo(x - w * 0.5 + bend, (top + bottom) / 2, x - w * 0.6, bottom);
    c.lineTo(x + w * 0.6, bottom);
    c.quadraticCurveTo(x + w * 0.5 + bend, (top + bottom) / 2, x + w * 0.42, top);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    if (rim > 0) {
      c.beginPath();
      c.moveTo(x - w * 0.42, top);
      c.quadraticCurveTo(x - w * 0.5 + bend, (top + bottom) / 2, x - w * 0.6, bottom);
      c.strokeStyle = rgba(TEAL, rim);
      c.lineWidth = 1;
      c.stroke();
    }
    // a root flare
    c.beginPath();
    c.moveTo(x - w * 1.3, bottom);
    c.quadraticCurveTo(x - w * 0.6, bottom - w * 0.3, x - w * 0.6, bottom - w * 1.2);
    c.lineTo(x + w * 0.6, bottom - w * 1.2);
    c.quadraticCurveTo(x + w * 0.6, bottom - w * 0.3, x + w * 1.3, bottom);
    c.closePath();
    c.fill();
  }
}
function fogBand(c: C2, W: number, y: number, h: number, a: number, col: RGB = TEAL) {
  const g = c.createLinearGradient(0, y - h, 0, y + h);
  g.addColorStop(0, rgba(col, 0));
  g.addColorStop(0.5, rgba(col, a));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.fillRect(-40, y - h, W + 80, h * 2);
}
const vignette = (ctx: C2, W: number, H: number, a = 0.75) => vignetteOf(ctx, W, H, a, '3,6,5', 0.45, 0.35);
const groundY = (x: number, W: number, gy: number, H: number) => gy + Math.sin((x / W) * 3 + 1) * H * 0.012;
function forestGround(c: C2, W: number, H: number, gy: number, seed: number) {
  c.beginPath();
  c.moveTo(-40, H + 40);
  for (let x = -40; x <= W + 40; x += 8) c.lineTo(x, groundY(x, W, gy, H));
  c.lineTo(W + 40, H + 40);
  c.closePath();
  const g = c.createLinearGradient(0, gy - 10, 0, H);
  g.addColorStop(0, '#0e1a15');
  g.addColorStop(1, '#050807');
  c.fillStyle = g;
  c.fill();
  // the lit lip of the ground
  c.beginPath();
  for (let x = -40; x <= W + 40; x += 8) x === -40 ? c.moveTo(x, groundY(x, W, gy, H)) : c.lineTo(x, groundY(x, W, gy, H));
  c.strokeStyle = rgba(MOSS, 0.14);
  c.lineWidth = 1;
  c.stroke();
  // moss and grass tufts along it
  const r = mulberry32(seed);
  for (let i = 0; i < 260; i++) {
    const x = -30 + r() * (W + 60);
    const y = groundY(x, W, gy, H) + r() ** 2 * (H - gy) * 0.8;
    const h = (2 + r() * 7) * (0.6 + (y - gy) / (H - gy + 1));
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (r() - 0.5) * 3, y - h * 0.6, x + (r() - 0.5) * 5, y - h);
    c.strokeStyle = rgba(mix([40, 70, 52], MOSS, r() * 0.5), 0.25 + r() * 0.35);
    c.lineWidth = 0.7 + r() * 0.6;
    c.stroke();
  }
}

/** The resonant's song arriving from off-scene: arcs of light. */
function song(ctx: C2, ox: number, oy: number, T: number, start: number, U: number, a: number) {
  for (let k = 0; k < 3; k++) {
    const age = T - start - k * 0.32;
    if (age <= 0) continue;
    const r = age * U * 0.95;
    const al = (1 - r / (U * 1.7)) * 0.55 * a;
    if (al <= 0) continue;
    ctx.beginPath();
    ctx.arc(ox, oy, r, -1.45, 0.25);
    bloom(ctx, TEAL, al, 1.1);
  }
  // the singer's own glow at the edge
  const s = Math.exp(-Math.max(0, T - start) * 0.8) * (T > start ? 1 : 0);
  glow(ctx, ox, oy, U * 0.35, TEAL, 0.35 * s * a, false);
}

/* =====================================================================
   1. Plants — the reader picks one and sings to it
   ===================================================================== */
type PlantId = 'lanterncap' | 'bindweed' | 'sleepmoss' | 'thornwall';
const PLANTS: PlantId[] = ['lanterncap', 'bindweed', 'sleepmoss', 'thornwall'];
type Scene = { ctx: C2; W: number; H: number; T: number; t: number; dt: number; eA: number; P: Par; U: number; gy: number; cx: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: RGB };

function plants(box: HTMLElement) {
  const cellEl = box.closest<HTMLElement>('[data-plants]') ?? box.parentElement!;
  const tabs = [...cellEl.querySelectorAll<HTMLButtonElement>('[data-plant]')];
  const facts = [...cellEl.querySelectorAll<HTMLElement>('[data-plant-fact]')];
  // phones have no picker: the plants take turns on their own, a bar under the picture for each, the current one filling
  const dots = [...cellEl.querySelectorAll<HTMLButtonElement>('[data-plant-dot]')];
  const auto = window.matchMedia('(max-width: 768px)');
  const LEN = 10;
  const STILL: Record<PlantId, number> = { lanterncap: 6.2, bindweed: 7, sleepmoss: 7.2, thornwall: 6.5 };
  let cur: PlantId = (tabs[0]?.dataset.plant as PlantId) ?? 'lanterncap';
  let want: PlantId = cur;
  let replay = false;
  let T = 0;
  let baseA = 1;
  let presim = '';

  const bgForest = layer(30);
  const bgMid = layer(30);
  const ground = layer(30);
  const bgRoad = layer(30);
  const motes = makeMotes(34, 3, [TEAL, TEAL, PALE, AMBER, MOSS]);

  /* ----- lanterncap: a cluster on a fallen log ----- */
  const caps = [
    { dx: -0.21, h: 0.15, r: 0.07, lean: -0.3, t0: 1.0, log: true },
    { dx: -0.06, h: 0.25, r: 0.105, lean: 0.06, t0: 1.35, log: true },
    { dx: 0.08, h: 0.14, r: 0.065, lean: 0.32, t0: 1.7, log: true },
    { dx: 0.18, h: 0.085, r: 0.042, lean: 0.5, t0: 2.0, log: true },
    { dx: -0.3, h: 0.07, r: 0.036, lean: -0.6, t0: 2.2, log: true },
    { dx: 0.36, h: 0.12, r: 0.05, lean: 0.15, t0: 2.4, log: false },
    { dx: 0.43, h: 0.06, r: 0.03, lean: 0.4, t0: 2.6, log: false },
  ];
  const lampSpores: Particle[] = [];

  /* ----- sleepmoss ----- */
  const mossR = mulberry32(11);
  const fronds = Array.from({ length: 300 }, () => {
    const u = mossR() * 2 - 1;
    return { u, v: mossR(), len: 0.012 + mossR() * 0.02, lean: (mossR() - 0.5) * 0.9, c: mix([46, 86, 58], MOSS, mossR() * 0.7), a: 0.35 + mossR() * 0.5, tip: mossR() < 0.12 };
  });
  const stalks = Array.from({ length: 9 }, (_, i) => ({ u: -0.72 + (i / 8) * 1.44 + (mossR() - 0.5) * 0.1, h: 0.06 + mossR() * 0.07, ph: mossR() * TAU }));
  const spores: Particle[] = [];

  /* ----- thornwall: stems precomputed in unit space ----- */
  const thR = mulberry32(17);
  type Stem = { x: number; back: boolean; dy: number; h: number; t0: number; pts: [number, number][]; br: { at: number; pts: [number, number][] }[] };
  const stemPath = (x0: number, y0: number, a0: number, len: number, curl: number, n: number): [number, number][] => {
    const pts: [number, number][] = [[x0, y0]];
    let a = a0;
    let x = x0;
    let y = y0;
    for (let i = 1; i <= n; i++) {
      // brambles arch over more and more towards the tip
      a += curl * (0.4 + (i / n) * 1.4) * (0.7 + thR() * 0.6);
      x += Math.cos(a) * (len / n);
      y += Math.sin(a) * (len / n);
      pts.push([x, y]);
    }
    return pts;
  };
  const stems: Stem[] = [];
  for (let i = 0; i < 42; i++) {
    const back = i % 3 === 1;
    const x = -0.04 + (i / 41) * 1.08 + (thR() - 0.5) * 0.02;
    const h = (back ? 0.85 : 0.6) + thR() * 0.5;
    const dir = thR() < 0.5 ? -1 : 1;
    const lean = dir * (0.1 + thR() * 0.3);
    const pts = stemPath(0, 0, -Math.PI / 2 + lean, h, dir * (0.07 + thR() * 0.06), 14);
    const br = [0.3, 0.55].map((at) => {
      const k = Math.round(at * 14);
      const [bx, by] = pts[k];
      const side = -dir;
      return { at, pts: stemPath(bx, by, -Math.PI / 2 + side * (0.5 + thR() * 0.4), h * (0.35 + thR() * 0.2), side * 0.12, 7) };
    });
    stems.push({ x, back, dy: back ? -thR() * 0.02 : thR() * 0.025, h, t0: 0.9 + x * 1.5 + thR() * 0.25, pts, br });
  }
  stems.sort((a, b) => Number(b.back) - Number(a.back));
  const dust: Particle[] = [];
  const started = new Set<number>();

  /* ----- bindweed: vine paths are built per size ----- */
  type VPt = { x: number; y: number; z: number };
  const GATE = 1.3;
  let vines: { pts: VPt[]; t0: number; t1: number }[] = [];
  let vineKey = '';

  const reset = () => {
    lampSpores.length = 0;
    spores.length = 0;
    dust.length = 0;
    started.clear();
  };

  const select = (id: PlantId) => {
    want = id;
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.plant === id)));
    facts.forEach((f) => f.classList.toggle('is-on', f.dataset.plantFact === id));
    dots.forEach((d) => {
      const on = d.dataset.plantDot === id;
      d.classList.toggle('is-on', on);
      d.setAttribute('aria-current', String(on));
      d.style.setProperty('--p', '0');
    });
    if (reduced) {
      cur = id;
      api.repaint();
    }
  };
  tabs.forEach((b) => b.addEventListener('click', () => select(b.dataset.plant as PlantId)));
  dots.forEach((d) => d.addEventListener('click', () => select(d.dataset.plantDot as PlantId)));
  // a tap (not the start of a swipe through the carousel on phones) sings again
  box.addEventListener('click', () => (replay = true));
  box.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      replay = true;
    }
  });

  /* ===== drawing helpers per plant ===== */
  const drawLog = (s: Scene) => {
    const { ctx, U, gy, cx } = s;
    const x0 = cx - 0.38 * U;
    const x1 = cx + 0.27 * U;
    const r = 0.055 * U;
    const y = gy - r * 0.75;
    ctx.beginPath();
    ctx.moveTo(x0, y - r);
    ctx.lineTo(x1, y - r * 0.92);
    ctx.ellipse(x1, y, r * 0.42, r * 0.92, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x0, y + r);
    ctx.ellipse(x0, y, r * 0.35, r, 0, Math.PI / 2, (Math.PI * 3) / 2);
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, '#1d2a21');
    g.addColorStop(0.5, '#111a14');
    g.addColorStop(1, '#070b09');
    ctx.fillStyle = g;
    ctx.fill();
    // bark lines
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const yy = y - r * 0.7 + i * r * 0.28;
      ctx.moveTo(x0 + 4, yy);
      ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, yy + 2, x0 + (x1 - x0) * 0.6, yy - 2, x1 - 4, yy + 1);
    }
    ctx.strokeStyle = 'rgba(70,90,72,0.22)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // the cut end with its rings
    ctx.beginPath();
    ctx.ellipse(x1, y, r * 0.42, r * 0.92, 0, 0, TAU);
    ctx.fillStyle = '#2a2a1f';
    ctx.fill();
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.ellipse(x1, y, r * 0.42 * (i / 4.4), r * 0.92 * (i / 4.4), 0, 0, TAU);
      ctx.strokeStyle = 'rgba(140,120,80,0.35)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    // moss on top
    ctx.beginPath();
    ctx.moveTo(x0, y - r);
    ctx.lineTo(x1, y - r * 0.92);
    ctx.strokeStyle = rgba(MOSS, 0.3);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    return { top: (x: number) => (x >= x0 && x <= x1 ? y - r - (x - x0) * ((r * 0.08) / (x1 - x0)) : gy) };
  };

  const mushroom = (s: Scene, x: number, y: number, h: number, r: number, lean: number, L: number, F: number) => {
    const { ctx, t } = s;
    const tx = x + lean * h * 0.55;
    const ty = y - h;
    const mx = x + lean * h * 0.12;
    const my = y - h * 0.5;
    const wb = r * 0.36;
    const wt = r * 0.24;
    // light on the ground and the log
    if (L > 0.01) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.28);
      glow(ctx, 0, 0, r * 5.5, AMBER, 0.42 * L, false);
      ctx.restore();
    }
    // stem
    ctx.beginPath();
    ctx.moveTo(x - wb, y);
    ctx.quadraticCurveTo(mx - wb * 0.7, my, tx - wt, ty);
    ctx.lineTo(tx + wt, ty);
    ctx.quadraticCurveTo(mx + wb * 0.7, my, x + wb, y);
    ctx.closePath();
    const sg = ctx.createLinearGradient(x - wb, 0, x + wb, 0);
    sg.addColorStop(0, rgba(mix([22, 34, 30], [70, 58, 40], L), 1));
    sg.addColorStop(0.45, rgba(mix([70, 92, 84], [196, 170, 128], L), 1));
    sg.addColorStop(1, rgba(mix([16, 24, 20], [40, 34, 26], L), 1));
    ctx.fillStyle = sg;
    ctx.fill();
    // lit from the cap above, dark at the foot
    const sv = ctx.createLinearGradient(0, ty, 0, y);
    sv.addColorStop(0, 'rgba(0,0,0,0)');
    sv.addColorStop(1, 'rgba(4,7,6,0.7)');
    ctx.fillStyle = sv;
    ctx.fill();
    // cap
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(lean * 0.45);
    const cap = () => {
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.bezierCurveTo(-r * 0.98, -r * 1.22, r * 0.98, -r * 1.22, r, 0);
      ctx.quadraticCurveTo(r * 0.5, r * 0.24, 0, r * 0.22);
      ctx.quadraticCurveTo(-r * 0.5, r * 0.24, -r, 0);
      ctx.closePath();
    };
    cap();
    const cg = ctx.createRadialGradient(-r * 0.3, -r * 0.6, 0, 0, -r * 0.2, r * 1.3);
    cg.addColorStop(0, rgba(mix([74, 100, 92], [255, 248, 225], L), 1));
    cg.addColorStop(0.5, rgba(mix([34, 52, 46], [246, 186, 104], L), 1));
    cg.addColorStop(1, rgba(mix([14, 22, 19], [120, 120, 90], L), 1));
    ctx.fillStyle = cg;
    ctx.fill();
    // gills underneath
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const u = -1 + (i / 10) * 2;
      ctx.moveTo(0, r * 0.2);
      ctx.lineTo(u * r * 0.92, r * 0.03 + Math.abs(u) * r * 0.02);
    }
    ctx.strokeStyle = rgba(mix([60, 80, 70], [255, 210, 140], L), 0.5);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // pale spots
    for (const [sx, sy, sr] of [
      [-0.45, -0.55, 0.11],
      [0.1, -0.78, 0.08],
      [0.5, -0.45, 0.1],
      [-0.1, -0.4, 0.06],
    ]) {
      ctx.beginPath();
      ctx.ellipse(sx * r, sy * r, sr * r, sr * r * 0.7, 0, 0, TAU);
      ctx.fillStyle = rgba(mix([150, 180, 165], [255, 255, 240], L), 0.35 + 0.5 * L);
      ctx.fill();
    }
    // rim light
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.bezierCurveTo(-r * 0.98, -r * 1.22, r * 0.98, -r * 1.22, r, 0);
    if (L > 0.05) bloom(ctx, AMBER, 0.6 * L, 0.9);
    else {
      ctx.strokeStyle = rgba(PALE, 0.3);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
    // the lamp itself
    const fl = 0.9 + 0.1 * Math.sin(t * 7 + x);
    glow(ctx, tx, ty - r * 0.35, r * (3.4 + F * 8), AMBER, (0.5 * L + F * 0.9) * fl, false);
    glow(ctx, tx, ty - r * 0.3, r * 1.3, WARM, 0.55 * L * fl);
    return { tx, ty };
  };

  const drawLanterncap = (s: Scene) => {
    const { ctx, U, gy, cx, T, dt, eA, W, H } = s;
    const log = drawLog(s);
    const flashAt = 4.6;
    const F = T > flashAt ? Math.exp(-(T - flashAt) * 3) * eA : 0;
    const charge = smooth(flashAt - 0.7, flashAt, T) * (T < flashAt ? 1 : 0);
    let big = { tx: cx, ty: gy };
    const order = [...caps].sort((a, b) => b.r - a.r);
    for (const m of order) {
      const x = cx + m.dx * U;
      const y = m.log ? log.top(x) : gy;
      const L = smooth(m.t0, m.t0 + 0.7, T) * eA;
      const pulse = 1 + charge * 0.6 * (0.5 + 0.5 * Math.sin(T * 30));
      const p = mushroom(s, x, y + 1, m.h * U, m.r * U, m.lean, clamp(L * (T > flashAt ? 0.9 : 1) * pulse), F);
      if (m === caps[1]) big = p;
      // lit caps breathe out small spores of light
      if (dt && L > 0.3 && Math.random() < dt * 2.2 * L)
        lampSpores.push({ x: p.tx + (Math.random() - 0.5) * m.r * U, y: p.ty - m.r * U * 0.5, vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 10, life: 0, max: 2.5 + Math.random() * 2, r: 0.8 + Math.random() * 1.1, c: Math.random() < 0.85 ? WARM : TEAL });
    }
    for (const p of lampSpores) {
      p.life += dt;
      p.x += (p.vx + Math.sin(p.life * 2 + p.y * 0.05) * 6) * dt + (F > 0.3 ? (p.x - big.tx) * dt * 2 : 0);
      p.y += p.vy * dt;
      const a = Math.sin((p.life / p.max) * Math.PI);
      glow(ctx, p.x, p.y, p.r * 3, p.c, a * 0.6 * eA);
    }
    for (let i = lampSpores.length - 1; i >= 0; i--) if (lampSpores[i].life > lampSpores[i].max) lampSpores.splice(i, 1);
    // the sharp note: a blinding flash, rays and a ring
    if (F > 0.01) {
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba([255, 236, 200], 0.62 * F);
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = op;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + 0.2;
        const len = U * (0.35 + (i % 3) * 0.18) * (0.6 + 0.6 * F);
        ctx.beginPath();
        ctx.moveTo(big.tx + Math.cos(a) * U * 0.05, big.ty - U * 0.04 + Math.sin(a) * U * 0.05);
        ctx.lineTo(big.tx + Math.cos(a) * len, big.ty - U * 0.04 + Math.sin(a) * len);
        bloom(ctx, WARM, F * 0.7, 1.2);
      }
      ctx.beginPath();
      ctx.arc(big.tx, big.ty - U * 0.04, (T - flashAt) * U * 1.4, 0, TAU);
      bloom(ctx, WARM, F * 0.8, 1.4);
      glow(ctx, big.tx, big.ty - U * 0.04, U * 0.7 * F + U * 0.1, WARM, F);
    }
  };

  const buildVines = (W: number, H: number, U0: number, gy: number, cx: number) => {
    const U = U0 * GATE;
    const key = `${W}x${H}`;
    if (key === vineKey) return;
    vineKey = key;
    const pl = cx - 0.25 * U;
    const pr = cx + 0.25 * U;
    const pw = 0.042 * U;
    const r3 = gy - 0.37 * U;
    const r2 = gy - 0.245 * U;
    const climb = (px: number, from: number, to: number, turns: number, dir: number): VPt[] => {
      const pts: VPt[] = [];
      for (let i = 0; i <= 70; i++) {
        const s = i / 70;
        const a = s * TAU * turns * dir;
        pts.push({ x: px + Math.sin(a) * (pw * 0.62), y: lerp(from, to, s), z: Math.cos(a) });
      }
      return pts;
    };
    const along = (x0: number, x1: number, y: number, turns: number, amp: number): VPt[] => {
      const pts: VPt[] = [];
      for (let i = 1; i <= 60; i++) {
        const s = i / 60;
        const a = s * TAU * turns;
        pts.push({ x: lerp(x0, x1, s), y: y + Math.sin(a) * amp, z: Math.cos(a) });
      }
      return pts;
    };
    const start = (x: number, px: number): VPt[] => {
      const pts: VPt[] = [];
      for (let i = 0; i <= 14; i++) {
        const s = i / 14;
        pts.push({ x: lerp(x, px, s), y: gy - Math.sin(s * Math.PI * 0.5) * 0.02 * U, z: 1 });
      }
      return pts;
    };
    const L = [...start(pl - 0.12 * U, pl), ...climb(pl, gy - 0.02 * U, r3, 2.6, 1), ...along(pl, cx + 0.01 * U, r3, 2.2, 0.024 * U)];
    const R = [...start(pr + 0.14 * U, pr), ...climb(pr, gy - 0.02 * U, r2, 2.0, -1), ...along(pr, cx - 0.01 * U, r2, 2.0, 0.024 * U)];
    // the third climbs the brace from the bottom left corner
    const bx0 = pl + pw;
    const by0 = gy - 0.12 * U;
    const C: VPt[] = [...start(cx - 0.05 * U, bx0 + 0.02 * U)];
    for (let i = 0; i <= 80; i++) {
      const s = i / 80;
      const a = s * TAU * 3.2;
      const x = lerp(bx0 + 0.02 * U, cx, s);
      const y = lerp(by0, r3 + 0.02 * U, s);
      C.push({ x: x + Math.sin(a) * 0.012 * U, y: y + Math.cos(a) * 0.016 * U, z: Math.cos(a) });
    }
    vines = [
      { pts: L, t0: 0.7, t1: 3.7 },
      { pts: R, t0: 1.0, t1: 3.9 },
      { pts: C, t0: 1.5, t1: 4.2 },
    ];
  };

  const beam = (ctx: C2, x0: number, y0: number, x1: number, y1: number, th: number, hi: number) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const nx = -Math.sin(a) * th * 0.5;
    const ny = Math.cos(a) * th * 0.5;
    ctx.beginPath();
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.lineTo(x0 - nx, y0 - ny);
    ctx.closePath();
    const g = ctx.createLinearGradient(x0 - nx, y0 - ny, x0 + nx, y0 + ny);
    g.addColorStop(0, '#4a3a27');
    g.addColorStop(0.35, '#2c2318');
    g.addColorStop(1, '#120e0a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0 - nx, y0 - ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.strokeStyle = rgba(GOLD, 0.18 + hi * 0.5);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // grain
    ctx.beginPath();
    for (const k of [-0.25, 0.2]) {
      ctx.moveTo(x0 + nx * k * 2 + (x1 - x0) * 0.08, y0 + ny * k * 2 + (y1 - y0) * 0.08);
      ctx.lineTo(x1 + nx * k * 2 - (x1 - x0) * 0.1, y1 + ny * k * 2 - (y1 - y0) * 0.1);
    }
    ctx.strokeStyle = 'rgba(120,96,64,0.18)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
  };

  const drawVine = (s: Scene, v: { pts: VPt[]; t0: number; t1: number }, front: boolean, pass: 'stem' | 'leaf') => {
    const { ctx, U, T, eA } = s;
    const g = smooth(v.t0, v.t1, T) * eA;
    const n = Math.floor(g * (v.pts.length - 1));
    if (n < 1) return;
    const scale = U / 300;
    if (pass === 'stem') {
      for (let i = 1; i <= n; i++) {
        const p = v.pts[i];
        const q = v.pts[i - 1];
        if (p.z > 0 !== front) continue;
        const u = i / v.pts.length;
        const w = lerp(3.6, 1.6, u) * scale;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(p.x, p.y);
        if (front) {
          ctx.strokeStyle = rgba(mix([40, 92, 56], MOSS, 0.5 + p.z * 0.4), 1);
          ctx.lineWidth = w;
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(30,58,38,0.85)';
          ctx.lineWidth = w * 0.85;
          ctx.stroke();
        }
      }
      if (front) {
        // a soft sheen along the front turns
        ctx.beginPath();
        let open = false;
        for (let i = 1; i <= n; i++) {
          const p = v.pts[i];
          if (p.z > 0.2) {
            open ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
            open = true;
          } else open = false;
        }
        bloom(ctx, MOSS, 0.35, 0.6);
        // the growing tip: a curling tendril and a bead of light
        if (g < 0.999) {
          const tip = v.pts[n];
          const prev = v.pts[Math.max(0, n - 3)];
          const a = Math.atan2(tip.y - prev.y, tip.x - prev.x);
          ctx.beginPath();
          ctx.moveTo(tip.x, tip.y);
          for (let k = 1; k <= 12; k++) {
            const r = 7 * scale * (1 - k / 14);
            const an = a + k * 0.5;
            ctx.lineTo(tip.x + Math.cos(an) * r * (k / 12) * 1.6, tip.y + Math.sin(an) * r * (k / 12) * 1.6);
          }
          bloom(ctx, MOSS, 0.8, 0.8);
          glow(ctx, tip.x, tip.y, 10 * scale + 4, TEAL, 0.8);
        }
      }
      return;
    }
    // leaves: arrow-shaped, unfolding behind the growing tip, only on the near side
    for (let i = 6; i < n; i += 5) {
      const p = v.pts[i];
      if (p.z < -0.2) continue;
      const open = clamp((n - i) / 14);
      if (open <= 0) continue;
      const q = v.pts[i - 2];
      const dir = Math.atan2(p.y - q.y, p.x - q.x);
      const side = Math.floor(i / 5) % 2 ? 1 : -1;
      const l = 0.05 * U * open;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(dir + side * (1.0 + 0.2 * Math.sin(s.t * 0.8 + i)));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(l * 0.15, -l * 0.42, l * 0.75, -l * 0.3, l, 0);
      ctx.bezierCurveTo(l * 0.75, l * 0.3, l * 0.15, l * 0.42, 0, 0);
      const lg = ctx.createLinearGradient(0, -l * 0.4, 0, l * 0.4);
      lg.addColorStop(0, '#6fae78');
      lg.addColorStop(1, '#22482e');
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(l * 0.05, 0);
      ctx.lineTo(l * 0.9, 0);
      ctx.strokeStyle = rgba(PALE, 0.35);
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
      // flowers open once the vine has done its work
      if (i % 20 === 16) {
        const fo = smooth(4.5 + (i % 5) * 0.12, 5.3 + (i % 5) * 0.12, T) * eA;
        if (fo > 0) {
          const fx = p.x + Math.cos(dir - side * 1.3) * 0.02 * U;
          const fy = p.y + Math.sin(dir - side * 1.3) * 0.02 * U;
          const fr = 0.02 * U * fo;
          glow(ctx, fx, fy, fr * 3, WARM, 0.22 * fo, false);
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * TAU + s.t * 0.1;
            ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
            ctx.quadraticCurveTo(fx + Math.cos(a + 0.63) * fr * 1.15, fy + Math.sin(a + 0.63) * fr * 1.15, fx + Math.cos(a + 1.26) * fr, fy + Math.sin(a + 1.26) * fr);
          }
          ctx.closePath();
          const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
          fg.addColorStop(0, 'rgba(255,236,190,1)');
          fg.addColorStop(0.35, 'rgba(255,250,240,0.95)');
          fg.addColorStop(1, 'rgba(230,236,240,0.85)');
          ctx.fillStyle = fg;
          ctx.fill();
        }
      }
    }
  };

  const drawBindweed = (s0: Scene) => {
    const s = { ...s0, U: s0.U * GATE };
    const { ctx, U, gy, cx, T, eA, W, H } = s;
    buildVines(W, H, s0.U, gy, cx);
    const pl = cx - 0.25 * U;
    const pr = cx + 0.25 * U;
    const pw = 0.042 * U;
    const top = gy - 0.45 * U;
    const r1 = gy - 0.12 * U;
    const r2 = gy - 0.245 * U;
    const r3 = gy - 0.37 * U;
    const knot = smooth(4.2, 4.8, T) * eA;
    const shake = T > 4.2 && T < 5.2 ? Math.sin((T - 4.2) * 40) * Math.exp(-(T - 4.2) * 5) * 1.5 : 0;
    // ground shadow
    ctx.save();
    ctx.translate(cx, gy);
    ctx.scale(1, 0.12);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, U * 0.42);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(-U * 0.5, -U * 0.5, U, U);
    ctx.restore();
    for (const v of vines) drawVine(s, v, false, 'stem');
    // the gate: two posts, three rails and a brace
    ctx.save();
    ctx.translate(shake, 0);
    for (const px of [pl, pr]) {
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, gy + 2);
      ctx.lineTo(px - pw / 2, top + pw * 0.4);
      ctx.lineTo(px, top);
      ctx.lineTo(px + pw / 2, top + pw * 0.4);
      ctx.lineTo(px + pw / 2, gy + 2);
      ctx.closePath();
      const g = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
      g.addColorStop(0, '#4d3d29');
      g.addColorStop(0.4, '#2c2318');
      g.addColorStop(1, '#100c09');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, gy);
      ctx.lineTo(px - pw / 2, top + pw * 0.4);
      ctx.lineTo(px, top);
      ctx.strokeStyle = rgba(GOLD, 0.3);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    const rt = 0.026 * U;
    for (const ry of [r1, r2, r3]) beam(ctx, pl + pw / 2, ry, pr - pw / 2, ry, rt, knot * 0.3);
    beam(ctx, pl + pw / 2, r1, pr - pw / 2, r3, rt * 0.9, knot * 0.3);
    ctx.restore();
    for (const v of vines) drawVine(s, v, true, 'stem');
    for (const v of vines) drawVine(s, v, true, 'leaf');
    // the knot pulls tight: a ring of light where the vines meet
    if (knot > 0) {
      const kx = cx;
      const ky = r3 + 0.005 * U;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 0.03 * U, 0.024 * U, 0.4, 0, TAU);
      ctx.ellipse(kx, ky, 0.02 * U, 0.03 * U, -0.5, 0, TAU);
      bloom(ctx, MOSS, knot, 1.6);
      const pulse = T > 4.6 ? Math.exp(-(T - 4.6) * 2.5) : 0;
      glow(ctx, kx, ky, U * (0.08 + 0.2 * pulse), TEAL, 0.4 * knot + pulse * 0.6);
      if (pulse > 0.02) {
        ctx.beginPath();
        ctx.arc(kx, ky, (T - 4.6) * U * 0.9, 0, TAU);
        bloom(ctx, TEAL, pulse * 0.7, 1);
      }
    }
  };

  /* ----- the beast of the sleepmoss scene: a bred, elk-like grazer lying in the dark ----- */
  const beastR = mulberry32(61);
  // its back, in beast units (ground at y = 0, facing left)
  const backY = (x: number) =>
    -19 - 2.6 * Math.exp(-(((x + 7) / 6) ** 2)) - 1.6 * Math.exp(-(((x - 18) / 5) ** 2)) + (x > 22 ? (x - 22) * 2.8 : 0) + (x < -13 ? (-13 - x) * 3 : 0);
  const furs = Array.from({ length: 170 }, () => {
    const x = -15 + beastR() * 40;
    const top = Math.min(-2, backY(x));
    const y = top + 1.4 + beastR() * (-top - 2.4);
    return { x, y, len: 1 + beastR() * 1.6, a: 0.35 + (beastR() - 0.5) * 0.5 + (y - top < 3 ? 0.4 : 0), lit: Math.max(0, 1 - (y - top) / 8) };
  });
  const headFurs = Array.from({ length: 40 }, () => {
    const u = beastR();
    return { x: lerp(-2, -20, u) + (beastR() - 0.5) * 2, y: lerp(-6, -10, u) + beastR() * lerp(8, 3, u), len: 0.8 + beastR() * 1.1 };
  });
  const plates = [20, 15.5, 11, 6.5, 2, -2.5, -7];

  const drawBeast = (s: Scene, ox: number, sleep: number, rimA: number) => {
    const { ctx, U, gy, t } = s;
    const u = U * 0.0105;
    const br = Math.sin(t * lerp(2.2, 1.15, sleep));
    ctx.save();
    ctx.translate(ox, gy + 1);
    ctx.scale(u, u);
    // contact shadow
    ctx.save();
    ctx.scale(1, 0.12);
    const sh = ctx.createRadialGradient(4, 0, 0, 4, 0, 34);
    sh.addColorStop(0, 'rgba(0,0,0,0.7)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(-40, -40, 80, 80);
    ctx.restore();

    const skin = (x0: number, y0: number, x1: number, y1: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#24362d');
      g.addColorStop(0.45, '#121d18');
      g.addColorStop(1, '#060a08');
      return g;
    };
    const antler = (dx: number, dy: number, a: number, rot: number) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      const beam: [number, number][] = [];
      for (let i = 0; i <= 12; i++) {
        const k = i / 12;
        const x = (1 - k) ** 3 * -13.2 + 3 * (1 - k) ** 2 * k * -14.5 + 3 * (1 - k) * k * k * -11 + k ** 3 * -4.5;
        const y = (1 - k) ** 3 * -15.8 + 3 * (1 - k) ** 2 * k * -21.5 + 3 * (1 - k) * k * k * -27 + k ** 3 * -29.5;
        beam.push([x, y]);
      }
      const seg = (pts: [number, number][], w0: number, w1: number) => {
        for (let i = 1; i < pts.length; i++) {
          ctx.beginPath();
          ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
          ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.strokeStyle = rgba([150, 146, 122], a);
          ctx.lineWidth = lerp(w0, w1, i / pts.length);
          ctx.stroke();
        }
      };
      seg(beam, 1.3, 0.45);
      const tines: [number, number, number][] = [
        [3, -0.9, 4.2],
        [6, -0.35, 4.6],
        [9, -0.2, 3.4],
      ];
      for (const [i, da, len] of tines) {
        const [x, y] = beam[i];
        const [qx, qy] = beam[i - 1];
        const dir = Math.atan2(y - qy, x - qx) + da - 0.9;
        const pts: [number, number][] = [];
        for (let k = 0; k <= 5; k++) {
          const q = k / 5;
          pts.push([x + Math.cos(dir + q * 0.5) * len * q, y + Math.sin(dir + q * 0.5) * len * q]);
        }
        seg(pts, 0.8, 0.3);
      }
      // light along the top of the beam
      ctx.beginPath();
      beam.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - 0.4) : ctx.moveTo(x, y - 0.4)));
      bloom(ctx, TEAL, rimA * a * 1.4, 0.35);
      ctx.restore();
    };

    // body, breathing
    ctx.save();
    ctx.scale(1, 1 + 0.018 * br);
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.bezierCurveTo(-19, -6, -16, -14, -11, -19.5);
    ctx.bezierCurveTo(-6, -23.5, 2, -19.6, 8, -19);
    ctx.bezierCurveTo(14, -18.5, 20, -21.4, 24, -17);
    ctx.bezierCurveTo(28, -13, 28.5, -5, 25.5, 0);
    ctx.closePath();
    ctx.fillStyle = skin(-10, -24, 6, 2);
    ctx.fill();
    // fur: short strokes lying back along the body, lighter near the top
    ctx.lineWidth = 0.32;
    for (const f of furs) {
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + Math.cos(f.a) * f.len, f.y + Math.sin(f.a) * f.len);
      ctx.strokeStyle = f.lit > 0.2 ? rgba(mix([60, 90, 76], TEAL, 0.3), 0.18 + f.lit * 0.3) : 'rgba(0,0,0,0.35)';
      ctx.stroke();
    }
    // the folded hind leg
    ctx.beginPath();
    ctx.moveTo(8, -11);
    ctx.bezierCurveTo(14, -17.5, 25, -13, 22.5, -1.5);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8.5, -11.5);
    ctx.bezierCurveTo(14, -17.8, 24.5, -13.5, 22.8, -3);
    ctx.strokeStyle = rgba(TEAL, rimA * 0.35);
    ctx.lineWidth = 0.35;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(9, -0.9, 2.2, 1, -0.2, 0, TAU);
    ctx.fillStyle = '#0b0f0c';
    ctx.fill();
    // chitin plates along the spine, laid like shingles
    for (const x of plates) {
      const y = backY(x) + 0.6;
      ctx.beginPath();
      ctx.moveTo(x - 3.3, y + 1.3);
      ctx.quadraticCurveTo(x - 0.4, y - 2.6, x + 3.4, y + 0.9);
      ctx.quadraticCurveTo(x, y + 0.1, x - 3.3, y + 1.3);
      ctx.closePath();
      const pg = ctx.createLinearGradient(x, y - 2, x, y + 1.3);
      pg.addColorStop(0, '#3a5146');
      pg.addColorStop(1, '#0e1713');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 3.1, y + 1.1);
      ctx.quadraticCurveTo(x - 0.4, y - 2.6, x + 3.3, y + 0.8);
      bloom(ctx, TEAL, rimA * 0.9, 0.3);
    }
    // rim light along the back
    ctx.beginPath();
    ctx.moveTo(-15.5, -12);
    ctx.bezierCurveTo(-14.5, -15, -13, -17.5, -11, -19.5);
    ctx.bezierCurveTo(-6, -23.5, 2, -19.6, 8, -19);
    ctx.bezierCurveTo(14, -18.5, 20, -21.4, 24, -17);
    ctx.bezierCurveTo(28, -13, 28.5, -5, 25.5, 0);
    bloom(ctx, TEAL, rimA * 0.8, 0.45);
    // the folded foreleg in front of the chest
    ctx.beginPath();
    ctx.moveTo(-13, -3.2);
    ctx.bezierCurveTo(-17, -4.2, -21.5, -3.6, -24.2, -2.2);
    ctx.quadraticCurveTo(-25.4, -1.2, -24.6, 0);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fillStyle = skin(-20, -4, -20, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14, -3.4);
    ctx.bezierCurveTo(-17.5, -4.3, -21.5, -3.7, -24.2, -2.2);
    bloom(ctx, TEAL, rimA * 0.6, 0.3);
    ctx.beginPath();
    ctx.ellipse(-24.4, -0.9, 1.1, 0.9, 0, 0, TAU);
    ctx.fillStyle = '#0d110e';
    ctx.fill();
    ctx.restore();

    // neck and head: raised and watching, then lowered to rest on the ground
    const bodyM = ctx.getTransform();
    ctx.save();
    ctx.translate(-12 - sleep * 1.5, -15 - 0.35 * br + sleep * 4);
    ctx.rotate(0.06 - sleep * 0.58);
    antler(1.6, -0.6, 0.32, 0.08);
    ctx.beginPath();
    ctx.moveTo(6, -6.4);
    ctx.bezierCurveTo(0, -8, -6, -11, -9, -14);
    ctx.bezierCurveTo(-10, -15.5, -12.5, -16, -14, -15);
    ctx.bezierCurveTo(-17, -13.6, -21, -11.5, -24.5, -9.8);
    ctx.bezierCurveTo(-26.5, -9, -27, -7.2, -25.8, -6.2);
    ctx.bezierCurveTo(-24, -5.2, -21.5, -5.4, -19.5, -5.8);
    ctx.bezierCurveTo(-17, -6.2, -14.5, -5, -12.5, -3.5);
    ctx.bezierCurveTo(-9, -0.5, -5, 4, 1, 8);
    ctx.lineTo(9, 4);
    ctx.lineTo(9, -5);
    ctx.closePath();
    // shade the neck in the body's own light, so the joint does not show
    const headM = ctx.getTransform();
    ctx.setTransform(bodyM);
    ctx.fillStyle = skin(-10, -24, 6, 2);
    ctx.fill();
    ctx.setTransform(headM);
    // fur on neck and cheek
    ctx.lineWidth = 0.28;
    for (const f of headFurs) {
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + f.len * 0.9, f.y + f.len * 0.45);
      ctx.strokeStyle = rgba(mix([60, 90, 76], TEAL, 0.3), 0.22);
      ctx.stroke();
    }
    // ear
    ctx.beginPath();
    ctx.moveTo(-11.8, -15);
    ctx.quadraticCurveTo(-8.6, -20.8, -6.4, -19.8);
    ctx.quadraticCurveTo(-7.6, -16.6, -10.2, -14.2);
    ctx.closePath();
    ctx.fillStyle = '#1a2822';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-11.8, -15);
    ctx.quadraticCurveTo(-8.6, -20.8, -6.4, -19.8);
    bloom(ctx, TEAL, rimA * 0.8, 0.3);
    // rim light over crest, brow and nose
    ctx.beginPath();
    ctx.moveTo(4, -6.9);
    ctx.bezierCurveTo(-1, -8.6, -6, -11.4, -9, -14.2);
    ctx.bezierCurveTo(-10, -15.6, -12.5, -16.1, -14, -15.1);
    ctx.bezierCurveTo(-17, -13.7, -21, -11.6, -24.5, -9.9);
    ctx.bezierCurveTo(-26.5, -9.1, -27, -7.3, -25.8, -6.3);
    bloom(ctx, TEAL, rimA, 0.45);
    // nostril and mouth
    ctx.beginPath();
    ctx.ellipse(-25.3, -7.5, 0.55, 0.35, -0.4, 0, TAU);
    ctx.fillStyle = '#020403';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-24.3, -6.15);
    ctx.quadraticCurveTo(-22.5, -6.5, -20.8, -6.3);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 0.3;
    ctx.stroke();
    // the near antler
    antler(0, 0, 0.75, 0);
    // eye: amber with a bar-shaped pupil; the lid comes down slowly, after a few heavy blinks
    const ex = -16.6;
    const ey = -11.3;
    const drowsy = sleep > 0.08 && sleep < 0.9 ? Math.max(0, Math.sin(t * 1.9)) ** 6 * 0.7 : 0;
    const o = clamp((1 - sleep * 1.08) * (1 - drowsy));
    glow(ctx, ex, ey, 4.5, AMBER, 0.5 * o, false);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(-0.18);
    const almond = () => {
      ctx.beginPath();
      ctx.moveTo(-1.05, 0);
      ctx.quadraticCurveTo(0, -0.95, 1.05, 0);
      ctx.quadraticCurveTo(0, 0.75, -1.05, 0);
      ctx.closePath();
    };
    almond();
    ctx.save();
    ctx.clip();
    const ig = ctx.createRadialGradient(0, -0.05, 0, 0, -0.05, 0.9);
    ig.addColorStop(0, 'rgba(255,236,170,1)');
    ig.addColorStop(0.55, 'rgba(232,150,60,1)');
    ig.addColorStop(1, 'rgba(90,50,20,1)');
    ctx.fillStyle = ig;
    ctx.fillRect(-1.2, -1, 2.4, 2);
    ctx.fillStyle = '#050302';
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.5, 0.17, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(-0.35, -0.3, 0.13, 0, TAU);
    ctx.fill();
    // the upper lid
    const lidY = lerp(-0.95, 0.5, 1 - o);
    ctx.beginPath();
    ctx.moveTo(-1.3, -1.2);
    ctx.lineTo(1.3, -1.2);
    ctx.lineTo(1.3, lidY - 0.2);
    ctx.quadraticCurveTo(0, lidY + 0.35, -1.3, lidY - 0.2);
    ctx.closePath();
    ctx.fillStyle = '#16231d';
    ctx.fill();
    ctx.restore();
    almond();
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 0.3;
    ctx.stroke();
    if (o < 0.25) {
      // closed: a soft line with lashes
      const c = 1 - o * 4;
      ctx.beginPath();
      ctx.moveTo(-1.05, 0.05);
      ctx.quadraticCurveTo(0, 0.55, 1.05, 0.05);
      bloom(ctx, TEAL, 0.45 * c * Math.max(rimA, 0.3), 0.25);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const q = -0.6 + i * 0.4;
        ctx.moveTo(q, 0.3);
        ctx.lineTo(q - 0.15, 0.62);
      }
      ctx.strokeStyle = rgba(TEAL, 0.3 * c);
      ctx.lineWidth = 0.15;
      ctx.stroke();
    }
    ctx.restore();
    // asleep, each breath out shows as a little mist at the nostril
    if (sleep > 0.6) {
      const out = Math.max(0, -br);
      glow(ctx, -27.5 - out * 2.5, -6.5 + out * 0.6, 3 + out * 4, PALE, 0.22 * out * sleep, false);
    }
    ctx.restore();
    ctx.restore();
  };

  const drawSleepmoss = (s: Scene) => {
    const { ctx, U, gy, T, t, dt, eA, W } = s;
    const mx = W * 0.27;
    const mw = 0.26 * U;
    const mh = 0.13 * U;
    const surf = (u: number) => gy - Math.cos((u * Math.PI) / 2) * mh;
    // the mound
    ctx.beginPath();
    ctx.moveTo(mx - mw * 1.05, gy + 2);
    for (let i = 0; i <= 30; i++) {
      const u = -1 + (i / 30) * 2;
      ctx.lineTo(mx + u * mw, surf(u));
    }
    ctx.lineTo(mx + mw * 1.05, gy + 2);
    ctx.closePath();
    const mg = ctx.createRadialGradient(mx - mw * 0.3, gy - mh, 0, mx, gy, mw * 1.2);
    mg.addColorStop(0, '#2b4a33');
    mg.addColorStop(0.6, '#15281b');
    mg.addColorStop(1, '#0a130d');
    ctx.fillStyle = mg;
    ctx.fill();
    const charge = smooth(0.7, 1.6, T) * eA;
    const breathe = T > 1.6 && T < 4.6 ? 0.5 + 0.5 * Math.sin((T - 1.6) * 7) : 0;
    for (const f of fronds) {
      const x = mx + f.u * mw * 0.98;
      const y = surf(f.u) + f.v * mh * 0.9;
      const l = f.len * U;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + f.lean * l * 0.3, y - l * 0.6, x + f.lean * l, y - l);
      ctx.strokeStyle = rgba(f.c, f.a);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      if (f.tip) glow(ctx, x + f.lean * l, y - l, 3, PALE, 0.25 + 0.5 * charge);
    }
    // spore stalks: swell, glow and puff
    for (const st of stalks) {
      const bx = mx + st.u * mw;
      const by = surf(st.u) + 1;
      const sway = Math.sin(t * 1.3 + st.ph) * 0.006 * U;
      const tx = bx + sway;
      const ty = by - st.h * U;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx, (by + ty) / 2, tx, ty);
      ctx.strokeStyle = 'rgba(120,170,130,0.7)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      const cr = 0.012 * U * (1 + charge * 0.35 + breathe * 0.2);
      ctx.beginPath();
      ctx.ellipse(tx, ty - cr * 0.6, cr * 0.75, cr, 0, 0, TAU);
      ctx.fillStyle = rgba(mix([60, 90, 80], PALE, charge), 0.95);
      ctx.fill();
      glow(ctx, tx, ty - cr * 0.6, cr * 5, PALE, 0.15 + 0.6 * charge * (0.6 + 0.4 * breathe));
      if (dt && T > 1.6 && T < 4.6 && eA > 0.5 && Math.random() < dt * 4) {
        const big = Math.random() < 0.25;
        spores.push({ x: tx, y: ty - cr, vx: 10 + Math.random() * 16, vy: -8 - Math.random() * 10, life: 0, max: 5 + Math.random() * 3, r: big ? 2.2 : 1 + Math.random(), c: Math.random() < 0.82 ? PALE : AMBER });
      }
    }
    // the cloud drifts on the breeze towards the beast
    const bx = W * 0.76;
    let near = 0;
    for (const p of spores) {
      if (dt) {
        p.life += dt;
        const a = Math.sin(p.x * 0.03 + t * 0.6) + Math.cos(p.y * 0.04 - t * 0.5);
        p.vx += (0.12 * U - p.vx) * dt * 0.35 + Math.cos(a * 2) * 6 * dt;
        p.vy += (0.012 * U - p.vy) * dt * 0.4 + Math.sin(a * 2) * 6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      const a = Math.min(1, p.life * 2) * (1 - smooth(p.max - 1.5, p.max, p.life)) * eA;
      glow(ctx, p.x, p.y, U * 0.09, mix(PALE, TEAL, 0.5), a * 0.045, false);
      glow(ctx, p.x, p.y, p.r * 2.4, p.c, a * 0.55);
      if (p.x > bx - 0.25 * U) near += a;
    }
    for (let i = spores.length - 1; i >= 0; i--) if (spores[i].life > spores[i].max || spores[i].x > W + 40) spores.splice(i, 1);

    // the beast, lying in the dark; it breathes the cloud and its eyes grow heavy
    const sleep = smooth(3.3, 5.8, T) * eA;
    drawBeast(s, W * 0.79, sleep, 0.22 + Math.min(0.5, near * 0.02));
  };

  const drawThornwall = (s: Scene) => {
    const { ctx, U, T, dt, eA, W, H, t } = s;
    const hy = H * 0.5;
    const wy = H * 0.72;
    const k = (wy - hy) / (H - hy);
    // cracks in the road where the wall comes up
    const front = -0.1 + smooth(0.8, 2.6, T) * 1.25;
    if (front > -0.05) {
      ctx.beginPath();
      let x = -10;
      ctx.moveTo(x, wy + 2);
      while (x < Math.min(W + 10, front * W)) {
        x += 6;
        ctx.lineTo(x, wy + 2 + Math.sin(x * 0.7) * 2.2 + Math.sin(x * 0.23) * 1.6);
      }
      ctx.strokeStyle = 'rgba(4,6,5,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      bloom(ctx, AMBER, 0.35 * eA, 0.6);
      // the heaved earth
      ctx.beginPath();
      ctx.moveTo(-10, wy + 6);
      for (let xx = -10; xx <= Math.min(W + 10, front * W); xx += 10) ctx.lineTo(xx, wy - 3 - Math.sin(xx * 0.11) * 2);
      ctx.lineTo(Math.min(W + 10, front * W), wy + 6);
      ctx.closePath();
      ctx.fillStyle = 'rgba(18,16,12,0.9)';
      ctx.fill();
    }
    // light behind the wall, so the brambles stand out as a silhouette
    const rise = smooth(0.9, 3.2, T) * eA;
    if (rise > 0) {
      const bl = ctx.createLinearGradient(0, wy - U * 0.45, 0, wy);
      bl.addColorStop(0, rgba(TEAL, 0));
      bl.addColorStop(1, rgba(TEAL, 0.16 * rise));
      ctx.fillStyle = bl;
      ctx.fillRect(0, wy - U * 0.45, W, U * 0.45);
    }
    const thorn = (x: number, y: number, dir: number, side: number, len: number, col: string) => {
      const a = dir + side * 1.1;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(dir) * len * 0.35, y + Math.sin(dir) * len * 0.35);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.lineTo(x - Math.cos(dir) * len * 0.35, y - Math.sin(dir) * len * 0.35);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
    };
    const drawPts = (pts: [number, number][], ox: number, oy: number, sc: number, g: number, w0: number, col: string, tcol: string, glowA: number) => {
      const n = (pts.length - 1) * g;
      const full = Math.floor(n);
      if (n <= 0) return null;
      let lx = 0;
      let ly = 0;
      for (let i = 1; i <= Math.ceil(n); i++) {
        const f = i > full ? n - full : 1;
        const [ax, ay] = pts[i - 1];
        const [bx, by] = pts[i];
        const x0 = ox + ax * sc;
        const y0 = oy + ay * sc;
        const x1 = ox + (ax + (bx - ax) * f) * sc;
        const y1 = oy + (ay + (by - ay) * f) * sc;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.strokeStyle = col;
        ctx.lineWidth = w0 * (1 - (i / pts.length) * 0.7);
        ctx.stroke();
        if (glowA > 0) {
          ctx.strokeStyle = rgba(MOSS, glowA);
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
        if (f === 1 && i < pts.length - 1 && i % 2 === 0) {
          const dir = Math.atan2(y1 - y0, x1 - x0);
          thorn(x1, y1, dir, (i / 2) % 2 ? 1 : -1, sc * 0.05 * (1 - i / pts.length) + 3, tcol);
        }
        lx = x1;
        ly = y1;
      }
      return [lx, ly] as const;
    };
    for (let i = 0; i < stems.length; i++) {
      const st = stems[i];
      const raw = clamp((T - st.t0) / 0.55);
      if (raw <= 0) continue;
      const g = Math.min(1.04, easeOutBack(raw)) * (eA > 0.02 ? 1 : 0);
      const x = st.x * W;
      const y = wy + st.dy * U;
      const sc = U * 0.5 * (0.85 + k * 0.3);
      if (!started.has(i) && dt) {
        started.add(i);
        for (let q = 0; q < 5; q++) dust.push({ x, y, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 50, life: 0, max: 0.9 + Math.random() * 0.6, r: 1 + Math.random() * 1.6, c: [210, 176, 120] });
      }
      const sway = T > st.t0 + 0.7 ? Math.sin(t * 0.9 + st.x * 9) * 0.01 : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(sway);
      const col = st.back ? '#121e16' : '#22362a';
      const tcol = st.back ? '#18261c' : '#5d7a5c';
      const tip = drawPts(st.pts, 0, 0, sc, Math.min(1, g), st.back ? 4.2 : 5.2, col, tcol, st.back ? 0.06 : 0.42);
      for (const b of st.br) {
        const bg = clamp((g - b.at) / (1 - b.at));
        if (bg > 0) drawPts(b.pts, 0, 0, sc, bg, st.back ? 2.8 : 3.2, col, tcol, st.back ? 0.05 : 0.35);
      }
      if (tip && !st.back && raw >= 1) glow(ctx, tip[0], tip[1], 6, AMBER, 0.5 * eA);
      ctx.restore();
    }
    // earth thrown up by each stem
    for (const p of dust) {
      p.life += dt;
      p.vy += 140 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = 1 - p.life / p.max;
      ctx.fillStyle = rgba(p.c, a * 0.7 * eA);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life > dust[i].max) dust.splice(i, 1);
  };

  /* ===== the frame ===== */
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    if (reduced) {
      T = STILL[cur];
      if (presim !== `${cur}${W}x${H}`) {
        // run the particles up to the still frame once, off screen
        presim = `${cur}${W}x${H}`;
        reset();
        const off = document.createElement('canvas').getContext('2d')!;
        const U = Math.min(W / 1.4, H);
        for (let tt = 0; tt < STILL[cur]; tt += 1 / 30) {
          const sc: Scene = { ctx: off, W, H, T: tt, t: tt, dt: 1 / 30, eA: 1, P, U, gy: H * 0.8, cx: W * 0.5 };
          if (cur === 'sleepmoss') drawSleepmoss(sc);
          if (cur === 'lanterncap') drawLanterncap(sc);
        }
      }
    } else {
      if (want !== cur || replay) {
        baseA = Math.max(0, baseA - dt * 3.5);
        if (baseA <= 0) {
          cur = want;
          replay = false;
          T = 0;
          reset();
        }
      } else baseA = Math.min(1, baseA + dt * 3);
      T += dt;
      if (T > LEN) {
        T = 0;
        reset();
        // on a phone the next plant comes up once this one's song is over (the picture has already faded out)
        if (auto.matches && want === cur) {
          const next = PLANTS[(PLANTS.indexOf(cur) + 1) % PLANTS.length];
          select(next);
          cur = next;
        }
      }
      if (auto.matches) dots.find((d) => d.dataset.plantDot === cur)?.style.setProperty('--p', want === cur ? (T / LEN).toFixed(3) : '0');
    }
    const U = Math.min(W / 1.4, H);
    const road = cur === 'thornwall';
    const gy = road ? H * 0.5 : H * 0.8;
    const cx = W * 0.5;
    const eA = reduced ? 1 : 1 - smooth(LEN - 1, LEN, T);

    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#08120f');
    sky.addColorStop(0.6, '#0b1814');
    sky.addColorStop(1, '#050806');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.7, H * 0.05, W * 0.6, TEAL, 0.08, false);
    // far and middle forest, with fog between
    bgForest(W, H, dpr, (c) => {
      trunks(c, W, -20, road ? H * 0.5 : H * 0.8, 13, 5, '#0d1b16', 0.05, 5, 14);
      fogBand(c, W, road ? H * 0.47 : H * 0.66, H * 0.16, 0.07);
    }, road ? 'r' : 'f').put(ctx, P.x * 4, P.y * 2);
    if (!road)
      bgMid(W, H, dpr, (c) => {
        trunks(c, W, -20, H * 0.82, 5, 9, '#08110d', 0.12, 16, 30);
        fogBand(c, W, H * 0.8, H * 0.08, 0.08);
      }).put(ctx, P.x * 9, P.y * 4);
    if (road)
      bgRoad(W, H, dpr, (c) => {
        // far hills, then the road running towards us
        c.beginPath();
        c.moveTo(-40, H * 0.52);
        for (let x = -40; x <= W + 40; x += 10) c.lineTo(x, H * 0.5 - Math.sin(x * 0.012 + 1) * H * 0.04 - Math.sin(x * 0.031) * H * 0.015);
        c.lineTo(W + 40, H + 40);
        c.lineTo(-40, H + 40);
        c.closePath();
        const g = c.createLinearGradient(0, H * 0.45, 0, H);
        g.addColorStop(0, '#0c1813');
        g.addColorStop(1, '#050807');
        c.fillStyle = g;
        c.fill();
        fogBand(c, W, H * 0.52, H * 0.06, 0.1);
        const vx = W * 0.56;
        const vy = H * 0.51;
        // the road: soft-edged, bending slightly as it comes towards us
        const road = (spread: number) => {
          c.beginPath();
          c.moveTo(vx - 3, vy);
          c.quadraticCurveTo(W * (0.47 - spread), H * 0.72, W * (0.06 - spread), H + 4);
          c.lineTo(W * (1.04 + spread), H + 4);
          c.quadraticCurveTo(W * (0.7 + spread), H * 0.72, vx + 3, vy);
          c.closePath();
        };
        c.save();
        c.filter = 'blur(4px)';
        road(0.02);
        const rg = c.createLinearGradient(0, vy, 0, H);
        rg.addColorStop(0, 'rgba(200,186,150,0.02)');
        rg.addColorStop(1, 'rgba(200,186,150,0.09)');
        c.fillStyle = rg;
        c.fill();
        c.restore();
        road(0);
        c.fillStyle = rg;
        c.fill();
        c.save();
        c.filter = 'blur(1.5px)';
        c.beginPath();
        c.moveTo(vx - 1, vy);
        c.quadraticCurveTo(W * 0.52, H * 0.72, W * 0.36, H + 2);
        c.moveTo(vx + 1, vy);
        c.quadraticCurveTo(W * 0.6, H * 0.72, W * 0.72, H + 2);
        c.strokeStyle = 'rgba(10,9,7,0.35)';
        c.lineWidth = 3;
        c.stroke();
        c.restore();
        const r = mulberry32(23);
        for (let i = 0; i < 200; i++) {
          const yy = vy + r() ** 1.5 * (H - vy);
          const kk = (yy - vy) / (H - vy);
          const left = r() < 0.5;
          const ex = left ? lerp(vx, W * 0.1, kk) : lerp(vx, W * 1.02, kk);
          const x = ex + (left ? -1 : 1) * r() * 30 * kk;
          const h = (1 + r() * 6) * (0.3 + kk);
          c.beginPath();
          c.moveTo(x, yy);
          c.lineTo(x + (r() - 0.5) * 3, yy - h);
          c.strokeStyle = rgba(mix([40, 70, 52], MOSS, r() * 0.4), 0.4);
          c.lineWidth = 0.8;
          c.stroke();
        }
      }).put(ctx, P.x * 10, P.y * 4);
    else ground(W, H, dpr, (c) => forestGround(c, W, H, gy, 31)).put(ctx, P.x * 12, P.y * 5);
    glow(ctx, 0, gy, U * 0.9, TEAL, 0.06, false);

    // the plant
    const sc: Scene = { ctx, W, H, T, t, dt: reduced ? 0 : dt, eA, P, U, gy, cx: cx + P.x * 12 };
    ctx.save();
    ctx.translate(0, P.y * 5);
    ctx.globalAlpha = baseA;
    if (cur === 'lanterncap') drawLanterncap(sc);
    else if (cur === 'bindweed') drawBindweed(sc);
    else if (cur === 'sleepmoss') drawSleepmoss(sc);
    else drawThornwall(sc);
    // the song reaches it from the edge of the scene
    if (!reduced) song(ctx, -W * 0.02, road ? H * 0.95 : gy, T, 0.35, U, eA);
    ctx.restore();
    ctx.globalAlpha = 1;
    drawMotes(ctx, motes, W, H, t, reduced ? 0 : dt, P, 1, 0.9);
    vignette(ctx, W, H, 0.7);
  };
  const api = mount(box, render, 0);
}

/* =====================================================================
   2. Grown, not cast — a timelapse under racing suns and moons
   ===================================================================== */
function grown(box: HTMLElement) {
  type Br = { x: number; y: number; a: number; len: number; w: number; d: number; t0: number; t1: number; bend: number; ex: number; ey: number };
  const rnd = mulberry32(5);
  const branches: Br[] = [];
  const make = (x: number, y: number, a: number, len: number, w: number, d: number, t0: number) => {
    const dur = d === 0 ? 0.3 : Math.max(0.1, 0.17 - 0.02 * d);
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    branches.push({ x, y, a, len, w, d, t0, t1: t0 + dur, bend: (rnd() - 0.5) * 0.35, ex, ey });
    if (d >= 4) return;
    const kids = d === 0 ? [-0.78, -0.18, 0.42, 0.95].map((o) => o + (rnd() - 0.5) * 0.12) : ((n) => Array.from({ length: n }, (_, i) => -0.5 + i / (n - 1) + (rnd() - 0.5) * 0.3))(rnd() < 0.55 ? 2 : 3);
    for (const off of kids) {
      const na = a + off * (d === 0 ? 1 : 0.85) - (a - Math.PI / 2) * 0.15;
      const nl = len * (d === 0 ? 0.62 + rnd() * 0.12 : 0.66 + rnd() * 0.1);
      make(ex, ey, na, nl, w * (d === 0 ? 0.48 : 0.6), d + 1, t0 + dur * 0.8);
    }
  };
  make(0, 0, Math.PI / 2, 0.36, 0.11, 0, 0.12);
  const roots: Br[] = [-1, 1].flatMap((sd) => [
    { x: 0, y: 0.02, a: Math.PI / 2 - sd * 1.95, len: 0.13, w: 0.05, d: 1, t0: 0.15, t1: 0.5, bend: sd * 0.25, ex: 0, ey: 0 },
    { x: 0, y: 0.02, a: Math.PI / 2 - sd * 2.4, len: 0.09, w: 0.035, d: 2, t0: 0.2, t1: 0.55, bend: sd * 0.2, ex: 0, ey: 0 },
  ]);
  // foliage: clusters round the outer branches
  const leaves = branches
    .filter((b) => b.d >= 3)
    .flatMap((b) =>
      Array.from({ length: b.d === 4 ? 4 : 2 }, () => ({
        b,
        ox: (rnd() - 0.5) * 0.09,
        oy: (rnd() - 0.3) * 0.08,
        r: 0.03 + rnd() * 0.035,
        hi: rnd(),
        bloom: rnd() < 0.12 ? (rnd() < 0.6 ? AMBER : FUCHSIA) : null,
        ph: rnd() * TAU,
      })),
    );
  const stars = Array.from({ length: 40 }, () => ({ x: rnd(), y: rnd() * 0.6, r: 0.4 + rnd() * 0.8, ph: rnd() * TAU }));
  const flies = makeMotes(10, 41, [WARM, TEAL]);
  const motes = makeMotes(14, 42, [TEAL, PALE]);
  const LOOP = 12;

  const render: Render = (ctx, W, H, t, dt, P) => {
    const lt = reduced ? 0.95 * LOOP : t % LOOP;
    const G = clamp(lt / (LOOP * 0.8));
    const fade = 1 - smooth(LOOP - 0.9, LOOP, lt);
    const s = Math.min(H * 0.78, W * 0.5);
    const gx = W / 2 + P.x * 6;
    const gy = H * 0.86;
    const Pt = (x: number, y: number) => [gx + x * s, gy - y * s] as const;
    const thick = 0.18 + 0.82 * smooth(0.1, 0.95, G);

    // the sky races: days and nights pass while the tree grows
    const racing = G < 1 && !reduced;
    const cyc = racing ? lt * 1.6 : 0;
    const ph = cyc % 1;
    const isSun = Math.floor(cyc) % 2 === 0;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    const day = racing && isSun ? Math.sin(ph * Math.PI) : 0;
    sky.addColorStop(0, rgba(mix([6, 14, 12], [26, 40, 34], day * 0.6), 1));
    sky.addColorStop(1, rgba(mix([10, 20, 16], [44, 52, 36], day * 0.6), 1));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    for (const st of stars) glow(ctx, st.x * W + P.x * 2, st.y * H, st.r * 2.4, PALE, (1 - day) * 0.5 * (0.6 + 0.4 * Math.sin(t * 2 + st.ph)));
    if (racing) {
      // the sun or moon arcs over, leaving a trail
      const cxs = W / 2;
      const R = W * 0.52;
      const cys = gy + R * 0.35;
      const a1 = Math.PI + ph * Math.PI;
      const col = isSun ? AMBER : SILVER;
      ctx.beginPath();
      ctx.arc(cxs, cys, R, Math.max(Math.PI, a1 - 0.9), a1);
      bloom(ctx, col, 0.35, 1);
      glow(ctx, cxs + Math.cos(a1) * R, cys + Math.sin(a1) * R, isSun ? 22 : 14, col, 0.9);
    }
    // earlier trails remain as faint rings: the years
    for (let i = 0; i < Math.min(8, Math.floor(cyc)); i++) {
      ctx.beginPath();
      ctx.arc(W / 2, gy + W * 0.52 * 0.35, W * 0.52 + i * 3, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = rgba(i % 2 ? SILVER : AMBER, 0.035 * fade);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // ground
    const gg = ctx.createLinearGradient(0, gy, 0, H);
    gg.addColorStop(0, '#13201a');
    gg.addColorStop(1, '#060a08');
    ctx.fillStyle = gg;
    ctx.fillRect(0, gy, W, H - gy);
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    bloom(ctx, GOLD, 0.25, 0.8);
    // generation marks
    for (let i = 0; i < 5; i++) {
      const on = smooth(i * 0.2, i * 0.2 + 0.05, G);
      glow(ctx, W * 0.82 + i * 8, gy + 8, 3 + on * 2, GOLD, 0.15 + on * 0.7);
    }

    // the seed
    const seed = 1 - smooth(0.1, 0.3, G);
    if (seed > 0) glow(ctx, gx, gy - 1, 10 + 3 * Math.sin(t * 3), AMBER, (0.3 + 0.7 * smooth(0, 0.04, G)) * seed);

    // glowing roots below ground
    const rootG = smooth(0.1, 0.8, G);
    if (rootG > 0) {
      const rr = mulberry32(8);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.15 + (i / 6) * 0.7);
        const len = s * (0.12 + rr() * 0.12) * rootG;
        ctx.beginPath();
        ctx.moveTo(gx, gy + 2);
        ctx.quadraticCurveTo(gx + Math.cos(a) * len * 0.5 + (rr() - 0.5) * 10, gy + 2 + Math.sin(a) * len * 0.3, gx + Math.cos(a) * len, gy + 2 + Math.sin(a) * len * 0.45);
        bloom(ctx, TEAL, 0.25 * (0.6 + 0.4 * Math.sin(t * 2 - i)), 0.6);
      }
    }

    // trunk and limbs: tapered strokes, glow, edge, then bark lit from the left
    const segs: { x0: number; y0: number; x1: number; y1: number; w: number }[] = [];
    const add = (b: Br) => {
      const k = smooth(b.t0, b.t1, G);
      if (k <= 0) return;
      const len = b.len * k;
      const ex = b.x + Math.cos(b.a) * len;
      const ey = b.y + Math.sin(b.a) * len;
      const mx = (b.x + ex) / 2 + Math.cos(b.a + Math.PI / 2) * b.bend * len;
      const my = (b.y + ey) / 2 + Math.sin(b.a + Math.PI / 2) * b.bend * len;
      let [px, py] = [b.x, b.y];
      for (let i = 1; i <= 5; i++) {
        const u = i / 5;
        const qx = (1 - u) ** 2 * b.x + 2 * (1 - u) * u * mx + u * u * ex;
        const qy = (1 - u) ** 2 * b.y + 2 * (1 - u) * u * my + u * u * ey;
        segs.push({ x0: px, y0: py, x1: qx, y1: qy, w: b.w * thick * lerp(1, b.d === 0 ? 0.62 : 0.55, (i - 0.5) / 5) * (0.4 + 0.6 * k) });
        px = qx;
        py = qy;
      }
    };
    branches.forEach(add);
    roots.forEach(add);
    const pass = (style: string | CanvasGradient, extra: number, min: number, op: GlobalCompositeOperation = 'source-over') => {
      ctx.globalCompositeOperation = op;
      ctx.strokeStyle = style;
      for (const g of segs) {
        ctx.lineWidth = Math.max(min, g.w * s + extra);
        ctx.beginPath();
        const [a, b] = Pt(g.x0, g.y0);
        const [c, d] = Pt(g.x1, g.y1);
        ctx.moveTo(a, b);
        ctx.lineTo(c, d);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    };
    pass(rgba(MOSS, 0.06), 9, 0, 'lighter');
    pass(rgba(MOSS, 0.55), 2, 1.2);
    const bark = ctx.createLinearGradient(gx - s * 0.08, 0, gx + s * 0.08, 0);
    bark.addColorStop(0, '#5a4c34');
    bark.addColorStop(0.45, '#2e271b');
    bark.addColorStop(1, '#14110c');
    pass(bark, 0, 0);

    // foliage: dark masses first, then their lit upper edges
    for (const l of leaves) {
      const k = smooth(l.b.t1 - 0.04, l.b.t1 + 0.12, G);
      if (k <= 0) continue;
      const [x, y] = Pt(l.b.ex + l.ox, l.b.ey + l.oy);
      const r = l.r * s * (0.4 + 0.6 * k);
      const fg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
      fg.addColorStop(0, 'rgba(46,92,62,0.95)');
      fg.addColorStop(0.7, 'rgba(22,48,32,0.9)');
      fg.addColorStop(1, 'rgba(14,30,20,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    for (const l of leaves) {
      const k = smooth(l.b.t1 - 0.04, l.b.t1 + 0.12, G);
      if (k <= 0) continue;
      const [x, y] = Pt(l.b.ex + l.ox, l.b.ey + l.oy);
      const r = l.r * s * (0.4 + 0.6 * k);
      glow(ctx, x - r * 0.35, y - r * 0.4, r * 0.9, l.hi > 0.5 ? TEAL : MOSS, 0.28 * k * (0.7 + 0.3 * Math.sin(t * 1.2 + l.ph)), false);
      if (l.bloom) glow(ctx, x + r * 0.2, y - r * 0.1, 4, l.bloom, 0.85 * smooth(0.9, 0.97, G));
    }

    // windows and a door, lit one by one as the trunk becomes a house
    const lights: [number, number, number, number][] = [
      [0, 0.035, 0.8, 1.5],
      [-0.012, 0.15, 0.85, 1],
      [0.01, 0.26, 0.9, 1],
      [0.1, 0.39, 0.94, 0.85],
    ];
    for (const [x, y, at, big] of lights) {
      const on = smooth(at, at + 0.04, G);
      if (on <= 0) continue;
      const [X, Y] = Pt(x, y);
      const ww = s * 0.011 * big;
      const wh = s * 0.03 * big;
      glow(ctx, X, Y, s * 0.09, AMBER, on * (0.45 + 0.08 * Math.sin(t * 2 + y * 20)), false);
      ctx.beginPath();
      ctx.moveTo(X - ww, Y + wh / 2);
      ctx.lineTo(X - ww, Y - wh / 2 + ww);
      ctx.arc(X, Y - wh / 2 + ww, ww, Math.PI, 0);
      ctx.lineTo(X + ww, Y + wh / 2);
      ctx.closePath();
      ctx.fillStyle = rgba([255, 222, 160], on);
      ctx.fill();
    }
    if (G > 0.8) {
      // the door throws light on the ground
      ctx.save();
      ctx.translate(gx, gy + 2);
      ctx.scale(1, 0.25);
      glow(ctx, 0, 0, s * 0.3, AMBER, 0.35 * smooth(0.8, 0.85, G), false);
      ctx.restore();
    }
    // fireflies come once it is a home
    if (G > 0.96) {
      const a = smooth(0.96, 1, G) * fade;
      for (const f of flies) {
        if (!reduced) f.x += Math.sin(t * 0.7 + f.ph) * 0.0015;
        glow(ctx, gx + (f.x - 0.5) * s * 1.2, gy - s * (0.35 + f.y * 0.55) + Math.sin(t + f.ph) * 4, 4, f.c, a * (0.5 + 0.5 * Math.sin(t * 3 + f.ph)));
      }
    }
    // the loop ends with nightfall: the picture sinks into the dark and the next seed starts
    if (fade < 1) {
      ctx.fillStyle = `rgba(6,11,9,${(1 - fade).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    drawMotes(ctx, motes, W, H, t, reduced ? 0 : dt, P, 0.6, 0.6);
    vignette(ctx, W, H, 0.55);
  };
  mount(box, render, 0);
}

/* =====================================================================
   3. The Order's voice — a broad voice through a narrow ring
   ===================================================================== */
function voice(box: HTMLElement) {
  const LOOP = 10;
  const rnd = mulberry32(19);
  const flow = Array.from({ length: 26 }, () => ({ u: rnd(), sp: 0.07 + rnd() * 0.06, strand: Math.floor(rnd() * 7), gold: rnd() < 0.55 }));
  const motes = makeMotes(16, 44, [TEAL, PALE, GOLD]);
  const render: Render = (ctx, W, H, t, dt, P) => {
    const lt = reduced ? 7 : t % LOOP;
    const d = easeInOutCubic(smooth(1.5, 7.5, lt));
    const fade = Math.min(1 - smooth(LOOP - 0.8, LOOP, lt), smooth(0, 0.6, lt));
    const cy = H * 0.5 + P.y * 3;
    const A = H * 0.2;
    const x0 = W * 0.1 + P.x * 4;
    const xr = W * 0.52 + P.x * 7;
    const x1 = W * 0.97;
    const k = (TAU * 2.4) / (x1 - x0);
    const ph = reduced ? 0 : t * 2.2;
    const env = (x: number) => Math.sin(clamp((x - x0) / (xr - x0)) * Math.PI * 0.5 + 0.1);
    const world = (x: number, i = 3) => {
      const u = x - x0;
      return Math.sin(k * u - ph + (i - 3) * 0.16) * 0.78 + Math.sin(2 * k * u - ph * 2 + 0.6) * 0.22;
    };
    const after = (x: number) => clamp((x - xr) / (x1 - xr));
    const order = (x: number) => {
      const u = x - x0;
      const q = d * after(x) ** 1.2;
      return (1 - q * 0.3) * (Math.sin(k * (1 + q * 0.32) * u - ph + q * 1.1) * 0.78 + Math.sin(2 * k * u - ph * 2 + 0.6 + q * 2.4) * 0.22 * (1 - q));
    };
    // background
    const bg = ctx.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, '#0a1714');
    bg.addColorStop(0.5, '#080f0c');
    bg.addColorStop(1, '#0d0c08');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawMotes(ctx, motes, W, H, t, reduced ? 0 : dt, P, 0.5, 0.5);
    ctx.globalAlpha = fade;

    // the world's mind: a deep slow light
    glow(ctx, x0, cy, H * 0.75, TEAL, 0.22, false);
    glow(ctx, x0, cy, H * 0.26, TEAL, 0.55, false);
    glow(ctx, x0, cy, H * 0.09, PALE, 0.9);
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.ellipse(x0, cy, H * 0.17, H * 0.06, t * (i ? -0.4 : 0.3) + i, 0, TAU);
      bloom(ctx, TEAL, 0.35, 0.6);
    }
    // its voice: a broad ribbon of strands, as far as the ring
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      for (let x = x0; x <= xr; x += 2) {
        const y = cy + world(x, i) * A * env(x) + (i - 3) * 2.6 * env(x);
        x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      bloom(ctx, TEAL, i === 3 ? 0.9 : 0.25, i === 3 ? 1.3 : 0.7);
    }
    // beyond the ring the true voice goes on, faint, unheard
    for (let i = 2; i < 5; i++) {
      ctx.beginPath();
      for (let x = xr; x <= x1; x += 2) {
        const y = cy + world(x, i) * A + (i - 3) * 1.8;
        x === xr ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      bloom(ctx, TEAL, 0.14 * (1 - d * 0.4), 0.6);
    }
    // what the Order says
    ctx.beginPath();
    for (let x = xr; x <= x1; x += 2) {
      const y = cy + order(x) * A;
      x === xr ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    bloom(ctx, GOLD, 0.95, 1.4);
    // motes of the voice travel along; past the ring most of them turn gold
    for (const f of flow) {
      if (!reduced) f.u = (f.u + f.sp * dt) % 1;
      const x = x0 + f.u * (x1 - x0);
      const past = x > xr;
      const y = past ? (f.gold ? cy + order(x) * A : cy + world(x, f.strand) * A + (f.strand - 3) * 1.8) : cy + world(x, f.strand) * A * env(x) + (f.strand - 3) * 2.6 * env(x);
      const col = past && f.gold ? GOLD : TEAL;
      glow(ctx, x, y, 4, col, (past && !f.gold ? 0.3 : 0.9) * Math.sin(f.u * Math.PI));
    }
    // the Order: a faceted gold ring the voice has to pass through
    const R = H * 0.22;
    ctx.save();
    ctx.translate(xr, cy);
    ctx.rotate(reduced ? 0 : t * 0.15);
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * TAU;
      i ? ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R) : ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R);
    }
    bloom(ctx, GOLD, 0.85, 1.1);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.68, 0, TAU);
    bloom(ctx, GOLD, 0.3, 0.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      glow(ctx, Math.cos(a) * R, Math.sin(a) * R, 4, GOLD, 0.8);
    }
    ctx.restore();
    glow(ctx, xr, cy, R * 1.6, GOLD, 0.12, false);
    ctx.globalAlpha = 1;
    vignette(ctx, W, H, 0.5);
  };
  mount(box, render, 0);
}

/* =====================================================================
   4. The price of a change — the day drains out of an eye, and out of the world around it
   ===================================================================== */
function price(box: HTMLElement) {
  const LOOP = 9;
  const rnd = mulberry32(13);
  const FIB = 140;
  const fibres = Array.from({ length: FIB }, (_, i) => ({
    a: (i / FIB) * TAU + (rnd() - 0.5) * 0.03,
    r0: 0.36 + rnd() * 0.08,
    r1: 0.86 + rnd() * 0.12,
    wob: (rnd() - 0.5) * 0.12,
    late: rnd() * 0.25,
    cin: mix(AMBER, MOSS, rnd() * 0.6),
    cout: rnd() < 0.1 ? FUCHSIA : mix(TEAL, MOSS, rnd() * 0.5),
    mid: 0.55 + rnd() * 0.12,
  }));
  const crypts = Array.from({ length: 9 }, () => ({ a: rnd() * TAU, r: 0.6 + rnd() * 0.22, s: 0.05 + rnd() * 0.05 }));
  const bokeh = makeMotes(26, 47, [AMBER, MOSS, TEAL, FUCHSIA, [255, 140, 90]]);
  const render: Render = (ctx, W, H, t, dt, P) => {
    const lt = reduced ? 4 : t % LOOP;
    const c = smooth(2.2, 5, lt) * (1 - smooth(LOOP - 0.45, LOOP - 0.2, lt));
    const blink = Math.max(1 - Math.abs(lt - (LOOP - 0.3)) / 0.22, 0);
    const cx = W / 2 + P.x * 3;
    const cy = H * 0.52 + P.y * 2;
    const E = Math.min(W * 0.31, H * 0.64);
    const ri = E * 0.42;
    const look = reduced ? 0 : Math.sin(t * 0.5) * E * 0.05 + P.x * E * 0.04;
    const open = 1 - blink;

    // the world it sees: day colours, then moonlit silver
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, rgba(mix([16, 26, 20], [12, 14, 18], c), 1));
    bg.addColorStop(1, rgba(mix([22, 20, 12], [8, 10, 12], c), 1));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawMotes(ctx, bokeh, W, H, t, reduced ? 0 : dt, P, 0.6, 0.9, (col) => mix(col, SILVER, c));
    glow(ctx, cx, cy, E * 1.6, mix(AMBER, SILVER, c), 0.12, false);

    const lid = (o: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - E, cy);
      ctx.bezierCurveTo(cx - E * 0.45, cy - E * 0.62 * o, cx + E * 0.45, cy - E * 0.62 * o, cx + E, cy);
      ctx.bezierCurveTo(cx + E * 0.45, cy + E * 0.5 * o, cx - E * 0.45, cy + E * 0.5 * o, cx - E, cy);
      ctx.closePath();
    };
    ctx.save();
    lid(Math.max(open, 0.04));
    // the white of the eye, faintly lit
    const sc = ctx.createRadialGradient(cx, cy, 0, cx, cy, E);
    sc.addColorStop(0, 'rgba(200,210,200,0.2)');
    sc.addColorStop(1, 'rgba(90,100,95,0.08)');
    ctx.fillStyle = sc;
    ctx.fill();
    ctx.clip();
    const ix = cx + look;
    // iris body
    const ib = ctx.createRadialGradient(ix, cy, 0, ix, cy, ri);
    ib.addColorStop(0, rgba(mix([70, 46, 20], [60, 62, 66], c), 1));
    ib.addColorStop(0.45, rgba(mix([150, 104, 42], [140, 146, 152], c), 1));
    ib.addColorStop(0.85, rgba(mix([40, 112, 96], [104, 112, 120], c), 1));
    ib.addColorStop(1, rgba(mix([12, 30, 26], [26, 30, 34], c), 1));
    ctx.fillStyle = ib;
    ctx.beginPath();
    ctx.arc(ix, cy, ri, 0, TAU);
    ctx.fill();
    // fibres
    ctx.lineWidth = Math.max(0.7, ri * 0.028);
    for (const f of fibres) {
      const drain = smooth(0, 1, clamp((c - f.late) / 0.75));
      const ca = Math.cos(f.a);
      const sa = Math.sin(f.a);
      const cw = Math.cos(f.a + f.wob);
      const sw = Math.sin(f.a + f.wob);
      ctx.strokeStyle = rgba(mix(f.cin, SILVER, drain), 0.65);
      ctx.beginPath();
      ctx.moveTo(ix + ca * ri * f.r0, cy + sa * ri * f.r0);
      ctx.lineTo(ix + cw * ri * f.mid, cy + sw * ri * f.mid);
      ctx.stroke();
      ctx.strokeStyle = rgba(mix(f.cout, SILVER, drain), 0.55);
      ctx.beginPath();
      ctx.moveTo(ix + cw * ri * f.mid, cy + sw * ri * f.mid);
      ctx.lineTo(ix + ca * ri * f.r1, cy + sa * ri * f.r1);
      ctx.stroke();
    }
    // crypts and the collarette
    for (const cr of crypts) {
      ctx.beginPath();
      ctx.ellipse(ix + Math.cos(cr.a) * ri * cr.r, cy + Math.sin(cr.a) * ri * cr.r, ri * cr.s, ri * cr.s * 0.6, cr.a, 0, TAU);
      ctx.fillStyle = 'rgba(8,12,10,0.35)';
      ctx.fill();
    }
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * TAU;
      const rr = ri * (0.52 + Math.sin(a * 12) * 0.025);
      i ? ctx.lineTo(ix + Math.cos(a) * rr, cy + Math.sin(a) * rr) : ctx.moveTo(ix + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.strokeStyle = rgba(mix([255, 210, 140], SILVER, c), 0.5);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // limbal ring
    ctx.beginPath();
    ctx.arc(ix, cy, ri, 0, TAU);
    ctx.strokeStyle = 'rgba(6,10,9,0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // pupil: round by day; a tall slit with a silver shine by night
    const prx = lerp(ri * 0.34, ri * 0.11, c);
    const pry = lerp(ri * 0.34, ri * 0.8, c);
    ctx.beginPath();
    ctx.ellipse(ix, cy, prx, pry, 0, 0, TAU);
    ctx.fillStyle = '#020403';
    ctx.fill();
    if (c > 0.05) {
      const tp = ctx.createRadialGradient(ix, cy, 0, ix, cy, pry);
      tp.addColorStop(0, rgba([210, 236, 232], 0.55 * c));
      tp.addColorStop(1, rgba([120, 180, 170], 0));
      ctx.fillStyle = tp;
      ctx.fill();
    }
    // the shadow of the upper lid
    const shade = ctx.createLinearGradient(0, cy - E * 0.5, 0, cy - E * 0.05);
    shade.addColorStop(0, 'rgba(0,0,0,0.55)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx - E, cy - E, E * 2, E);
    // reflections: a window of light and a small second spark
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const hx = ix - ri * 0.42;
    const hy = cy - ri * 0.42;
    ctx.beginPath();
    ctx.roundRect?.(hx - ri * 0.09, hy - ri * 0.11, ri * 0.18, ri * 0.22, ri * 0.04);
    ctx.fill();
    glow(ctx, hx, hy, ri * 0.5, [255, 255, 255], 0.35);
    ctx.beginPath();
    ctx.arc(ix + ri * 0.35, cy + ri * 0.3, ri * 0.045, 0, TAU);
    ctx.fill();
    ctx.restore();
    // eyeshine of a night eye
    glow(ctx, ix, cy, ri * 2.4, SILVER, 0.22 * c, false);

    // lids and crease
    lid(Math.max(open, 0.04));
    bloom(ctx, GOLD, 0.9, 1.2);
    ctx.beginPath();
    ctx.moveTo(cx - E * 0.82, cy - E * 0.2);
    ctx.bezierCurveTo(cx - E * 0.35, cy - E * 0.8, cx + E * 0.35, cy - E * 0.8, cx + E * 0.82, cy - E * 0.2);
    bloom(ctx, GOLD, 0.3, 0.7);
    vignette(ctx, W, H, 0.55);
  };
  mount(box, render, 0);
}

/* =====================================================================
   5. Silence — a wave and its opposite add up to nothing, and the hum around them stops
   ===================================================================== */
function silence(box: HTMLElement) {
  const LOOP = 9;
  const rnd = mulberry32(29);
  const reeds = Array.from({ length: 56 }, (_, i) => ({ x: (i + rnd() * 0.8) / 56, w: 1.5 + rnd() * 2.5, ph: rnd() * TAU, top: 0.05 + rnd() * 0.25, a: 0.05 + rnd() * 0.08 }));
  const motes = makeMotes(18, 51, [TEAL, AMBER, PALE]);
  const render: Render = (ctx, W, H, t, dt, P) => {
    const lt = reduced ? 5 : t % LOOP;
    const d = easeInOutCubic(smooth(1, 4, lt)) * (1 - easeInOutCubic(smooth(7, 8.8, lt)));
    const delta = d * Math.PI;
    const quiet = smooth(0.8, 1, d);
    const x0 = W * 0.06;
    const x1 = W * 0.94;
    const k = (TAU * 2.5) / (x1 - x0);
    const ph = reduced ? 0.6 : t * 2;
    const top = H * 0.33 + P.y * 2;
    const bot = H * 0.74 + P.y * 3;
    const A = H * 0.14;
    const env = (x: number) => Math.sin(((x - x0) / (x1 - x0)) * Math.PI) ** 0.6;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#09130f');
    bg.addColorStop(1, '#050907');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // the hum of the living world: reeds of light trembling in time, until they stop
    for (const r of reeds) {
      const amp = r.w * (1 - quiet);
      const x = r.x * W + P.x * 5;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const y = lerp(r.top * H, H, i / 10);
        const sw = Math.sin(t * 3 + r.ph + i * 0.4) * amp * Math.sin((i / 10) * Math.PI);
        i ? ctx.lineTo(x + sw, y) : ctx.moveTo(x + sw, y);
      }
      ctx.strokeStyle = rgba(TEAL, r.a * (1 - quiet * 0.75));
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    drawMotes(ctx, motes, W, H, t, reduced ? 0 : dt * (1 - quiet), P, 1, 0.6 * (1 - quiet * 0.6));
    glow(ctx, W / 2, bot, W * 0.5, mix(GOLD, [255, 255, 240], quiet), 0.08 + 0.1 * quiet, false);

    const wave = (y0: number, f: (x: number) => number, c: RGB, a: number, w = 1.2, strands = 3) => {
      for (let s = 0; s < strands; s++) {
        ctx.beginPath();
        for (let x = x0; x <= x1; x += 2) {
          const y = y0 + f(x) * env(x) + (s - (strands - 1) / 2) * 1.6 * env(x);
          x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        bloom(ctx, c, s === (strands - 1) / 2 ? a : a * 0.25, s === (strands - 1) / 2 ? w : w * 0.6);
      }
    };
    wave(top, (x) => -Math.sin(k * (x - x0) - ph) * A, TEAL, 0.9);
    wave(top, (x) => -Math.sin(k * (x - x0) - ph + delta) * A, AMBER, 0.8);
    // a thin gilt divider
    const div = ctx.createLinearGradient(x0, 0, x1, 0);
    div.addColorStop(0, rgba(GOLD, 0));
    div.addColorStop(0.5, rgba(GOLD, 0.22));
    div.addColorStop(1, rgba(GOLD, 0));
    ctx.strokeStyle = div;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + W * 0.2, (top + bot) / 2 + A * 0.1);
    ctx.lineTo(x1 - W * 0.2, (top + bot) / 2 + A * 0.1);
    ctx.stroke();
    // the sum: loud in step, a perfectly still line when opposed
    const amp = Math.cos(delta / 2);
    wave(bot, (x) => -Math.sin(k * (x - x0) - ph + delta / 2) * A * 0.77 * amp, mix(GOLD, [250, 250, 240], quiet), 0.95, 1.3 + quiet * 0.4, 1);
    if (quiet > 0) {
      glow(ctx, W / 2, bot, W * 0.18, [255, 255, 245], 0.3 * quiet * (0.85 + 0.15 * Math.sin(t * 1.2)), false);
      glow(ctx, W / 2, bot, 6, [255, 255, 250], quiet);
    }
    vignette(ctx, W, H, 0.5);
  };
  mount(box, render, 0);
}

const builders: Record<string, (box: HTMLElement) => void> = { plants, grown, voice, price, silence };

export function initResonance(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-res-pic]').forEach((box) => builders[box.dataset.resPic!]?.(box));
}
