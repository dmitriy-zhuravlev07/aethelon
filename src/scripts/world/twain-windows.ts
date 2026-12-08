import { ScrollTrigger, reduced, whenVisible, clamp, lerp, getLenis, mulberry32 } from '../core';

/**
 * The cathedral window on the Twain page: the light behind the glass and the coloured image the window throws on
 * the floor, plus choosing a pane.
 * Scroll moves the hour: day (cool, high sun, a short cast close to the wall), golden hour (warm, the cast long and
 * vivid) and dusk (the glass dims to slate, the cast fades and stretches, candles take over on the floor).
 * The floor is a canvas under the window: flagstones in perspective, the panes cast along the sun's rays onto it
 * and blurred by drawing them small and scaling up, faint shafts from the glass, and dust in the light.
 */

// the window's own units (see Windows.astro)
const VH = 1410;
const MID = 254;
const S = 450;
const PW = 200;
const PH = 300;
const LX = [40, 268];
const ROWS = [456, 766, 1076];
const ROSE = { x: 254, y: 220.2, r: 100 };

type RGB = [number, number, number];
type Key = { p: number; tint: RGB; sun: [number, number, number]; sunC: RGB; sunA: number; halo: RGB; haloA: number; alt: number; az: number; pool: number; warm: number; dusk: number };
// the hours of the light, from noon to after sunset
const KEYS: Key[] = [
  { p: 0, tint: [244, 246, 255], sun: [430, 120, 620], sunC: [255, 250, 238], sunA: 0.42, halo: [214, 224, 255], haloA: 0.15, alt: 66, az: 0.2, pool: 0.42, warm: 0, dusk: 0 },
  { p: 0.62, tint: [255, 204, 142], sun: [300, 560, 720], sunC: [255, 178, 92], sunA: 0.5, halo: [255, 196, 120], haloA: 0.2, alt: 51, az: -0.05, pool: 0.8, warm: 0.6, dusk: 0 },
  { p: 1, tint: [92, 104, 138], sun: [40, 1080, 760], sunC: [255, 136, 96], sunA: 0.24, halo: [150, 162, 200], haloA: 0.08, alt: 43, az: -0.24, pool: 0.6, warm: 0.9, dusk: 1 },
];
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const at = (p: number): Key => {
  const i = p <= KEYS[1].p ? 0 : 1;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = clamp((p - a.p) / (b.p - a.p));
  const s = t * t * (3 - 2 * t);
  return {
    p,
    tint: mixRGB(a.tint, b.tint, s),
    sun: [lerp(a.sun[0], b.sun[0], s), lerp(a.sun[1], b.sun[1], s), lerp(a.sun[2], b.sun[2], s)],
    sunC: mixRGB(a.sunC, b.sunC, s),
    sunA: lerp(a.sunA, b.sunA, s),
    halo: mixRGB(a.halo, b.halo, s),
    haloA: lerp(a.haloA, b.haloA, s),
    alt: lerp(a.alt, b.alt, s),
    az: lerp(a.az, b.az, s),
    pool: lerp(a.pool, b.pool, s),
    warm: lerp(a.warm, b.warm, s),
    dusk: lerp(a.dusk, b.dusk, s),
  };
};
const rgb = (c: RGB, a = 1) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0} / ${a.toFixed(3)})`;

// each light-giving shape of the window, as a polygon in window units, with the pane it belongs to (or -1)
type Shape = { pts: [number, number][]; pane: number; color?: RGB };
const SHAPES: Shape[] = (() => {
  const out: Shape[] = [];
  for (let i = 0; i < 6; i++) {
    const x = LX[i % 2];
    const y = ROWS[Math.floor(i / 2)];
    out.push({ pane: i, pts: [[x, y], [x + PW, y], [x + PW, y + PH], [x, y + PH]] });
  }
  // the two lancet heads, pale canopy glass
  for (const x of LX) {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI - (k / 8) * (Math.PI / 3);
      pts.push([x + 200 + Math.cos(a) * 200, S - Math.sin(a) * 200]);
    }
    for (let k = 1; k <= 8; k++) {
      const a = (Math.PI / 3) * (1 - k / 8);
      pts.push([x + Math.cos(a) * 200, S - Math.sin(a) * 200]);
    }
    out.push({ pane: -1, pts, color: [236, 214, 160] });
  }
  // the rose, ruby with its foils
  const rose: [number, number][] = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    rose.push([ROSE.x + Math.cos(a) * ROSE.r, ROSE.y + Math.sin(a) * ROSE.r]);
  }
  out.push({ pane: -1, pts: rose, color: [190, 60, 80] });
  return out;
})();

export function initWindows(root: HTMLElement) {
  const svg = root.querySelector<SVGSVGElement>('[data-tw-svg]')!;
  const win = root.querySelector<HTMLElement>('[data-tw-win]')!;
  const stage = root.querySelector<HTMLElement>('[data-tw-stage]') ?? win;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-tw-floor]')!;
  const plate = root.querySelector<HTMLElement>('[data-tw-plate]')!;
  const tint = root.querySelector<HTMLElement>('[data-tw-tint]')!;
  const sun = root.querySelector<HTMLElement>('[data-tw-sun]')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tw-tab]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-tw-panel]')];
  const paneEls = [...svg.querySelectorAll<SVGGElement>('[data-tw-pane]')];
  const foils = [...svg.querySelectorAll<SVGCircleElement>('[data-tw-foil]')];
  const edges = [...svg.querySelectorAll<SVGGElement>('[data-tw-edge]')];
  const lights: RGB[] = JSON.parse(root.dataset.lights || '[]');
  const imgs: (string | null)[] = JSON.parse(root.dataset.imgs || '[]');
  const narrow = window.matchMedia('(max-width: 900px)');
  const panes6 = tabs.length;

  let time = 0;
  let needsDraw = true;
  let layerDirty = true;
  let layerP = -1;
  let running = false;

  /* ---------- choosing a pane ---------- */
  let current = 0;
  // the pane the scroll position points at, and, after a click, the scroll's pane at that moment:
  // the scroll takes over again only once the reader has moved on from there
  let followed = 0;
  let heldAt: number | null = null;
  let lastStep = 0;
  const select = (i: number, opts: { focus?: boolean; fromWindow?: boolean; user?: boolean } = {}) => {
    const changed = i !== current;
    current = i;
    if (opts.user) heldAt = followed;
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    panels.forEach((p, k) => p.classList.toggle('is-on', k === i));
    paneEls.forEach((p, k) => p.classList.toggle('is-on', k === i));
    foils.forEach((p, k) => p.classList.toggle('is-on', k === i));
    edges.forEach((p, k) => p.classList.toggle('is-on', k === i));
    plate.style.setProperty('--pc', rgb(lights[i] ?? [217, 182, 117]));
    layerDirty = true;
    if (changed && !reduced) {
      const g = paneEls[i];
      g.classList.remove('is-gleam');
      void g.getBoundingClientRect();
      g.classList.add('is-gleam');
    }
    if (opts.focus) tabs[i].focus();
    // keep the chosen tab in view in the row of tabs on a phone, without moving the page
    const row = tabs[0].parentElement!;
    if (row.scrollWidth > row.clientWidth) {
      const t = tabs[i];
      const left = t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2;
      row.scrollTo({ left, behavior: reduced || !changed ? 'auto' : 'smooth' });
    }
    // on a phone the text is below the window: bring it up when a pane is tapped
    if (opts.fromWindow && narrow.matches) {
      const r = plate.getBoundingClientRect();
      if (r.top < 60 || r.bottom > window.innerHeight) {
        const lenis = getLenis();
        const target = tabs[0].parentElement!;
        if (lenis) lenis.scrollTo(target, { offset: -90, duration: 1.1 });
        else target.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      }
    }
    needsDraw = true;
  };
  tabs.forEach((t, k) => t.addEventListener('click', () => select(k, { user: true })));
  tabs[0].parentElement!.addEventListener('keydown', (e) => {
    const n = tabs.length;
    let k = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') k = (current + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') k = (current + n - 1) % n;
    else if (e.key === 'Home') k = 0;
    else if (e.key === 'End') k = n - 1;
    if (k < 0) return;
    e.preventDefault();
    select(k, { focus: true, user: true });
  });
  svg.querySelectorAll<SVGElement>('[data-tw-hit]').forEach((h) => {
    const k = Number(h.dataset.twHit);
    h.addEventListener('click', () => select(k, { fromWindow: true, user: true }));
    h.addEventListener('pointerenter', () => paneEls[k].classList.add('is-hover'));
    h.addEventListener('pointerleave', () => paneEls[k].classList.remove('is-hover'));
  });
  select(0);

  /* ---------- the panes follow the reader down the window ---------- */
  // on wide screens the text sits beside the window, so the scroll through the section walks the six panes
  // in order; it moves one pane at a time, never faster than STEP, so a quick scroll never skips the text
  const STEP = 900;
  const follows = () => !narrow.matches;
  // the first pane gets more room: the reader is still taking in the whole window
  const WEIGHTS = Array.from({ length: panes6 }, (_, k) => (k === 0 ? 1.8 : 1));
  const total = WEIGHTS.reduce((a, b) => a + b, 0);
  const segOf = (p: number) => {
    let acc = 0;
    const at = clamp(p) * total;
    for (let k = 0; k < panes6; k++) {
      if (at < acc + WEIGHTS[k]) return k + (at - acc) / WEIGHTS[k];
      acc += WEIGHTS[k];
    }
    return panes6 - 0.001;
  };
  const followTo = (p: number) => {
    const seg = segOf(p);
    // a little give at each boundary so the choice does not flicker back and forth
    if (seg < followed - 0.12 || seg > followed + 1.12) followed = Math.min(panes6 - 1, Math.max(0, Math.floor(seg)));
    if (heldAt !== null && followed !== heldAt) heldAt = null;
  };
  const stepFollow = (now: number) => {
    if (!follows() || heldAt !== null || followed === current) return;
    // a fling or a dragged scrollbar: go straight to the right pane in one crossfade, no queue of steps
    if (Math.abs(followed - current) >= 2) {
      lastStep = now;
      select(followed);
      return;
    }
    if (now - lastStep < STEP) return;
    lastStep = now;
    select(followed);
  };
  ScrollTrigger.create({
    trigger: stage,
    // nothing moves until the window is well in view; the last pane is reached as the stage ends
    start: 'top 18%',
    end: 'bottom bottom',
    onUpdate: (self) => {
      followTo(self.progress);
      // without motion there is no frame loop: the choice simply follows, still one pane at a time
      if (reduced) {
        stepFollow(performance.now() + STEP);
        requestAnimationFrame(() => needsDraw && draw());
      }
    },
  });

  // the author's glass, once it exists, gives the floor its real colours
  imgs.forEach((src, i) => {
    if (!src) return;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = 8;
      c.height = 12;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(im, 0, 0, 8, 12);
      const d = x.getImageData(0, 0, 8, 12).data;
      const s = [0, 0, 0];
      for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) s[j] += d[k + j];
      const m = s.map((v) => v / (d.length / 4));
      const avg = (m[0] + m[1] + m[2]) / 3;
      lights[i] = m.map((v) => clamp(avg + (v - avg) * 1.4, 0, 255)) as RGB;
      if (i === current) plate.style.setProperty('--pc', rgb(lights[i]));
      layerDirty = true;
      needsDraw = true;
    };
    im.src = src;
  });

  /* ---------- the light on the glass ---------- */
  let key = at(reduced ? 0.5 : 0);
  const paintGlass = () => {
    tint.style.backgroundColor = rgb(key.tint);
    const [x, y, r] = key.sun;
    sun.style.background = `radial-gradient(circle calc(var(--ww) * ${(r / 508).toFixed(3)}) at ${((x / 508) * 100).toFixed(1)}% ${((y / VH) * 100).toFixed(1)}%, ${rgb(key.sunC, key.sunA)}, ${rgb(key.sunC, key.sunA * 0.3)} 55%, ${rgb(key.sunC, 0)})`;
    win.style.setProperty('--tw-halo', rgb(key.halo, key.haloA));
  };


  /* ---------- the floor ---------- */
  const ctx = canvas.getContext('2d')!;
  const base = document.createElement('canvas');
  const bctx = base.getContext('2d')!;
  const pool = document.createElement('canvas');
  const pctx = pool.getContext('2d')!;
  const mask = document.createElement('canvas');
  const mctx = mask.getContext('2d')!;
  const POOL_SCALE = 0.09;
  const haze = document.createElement('canvas');
  const hctx = haze.getContext('2d')!;
  const HAZE_SCALE = 0.12;
  // a real blur where the browser has one; the small canvases alone already soften it elsewhere
  const canBlur = 'filter' in ctx;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let ww = 1; // px per window unit
  let cx = 0; // window centre on the canvas
  let yWall = 0; // where the wall meets the floor
  // the eye: D window units from the wall, E units above the floor
  const D = 1500;
  const E = 250;
  const HK = 0.6; // the window is drawn tall; the light lands as if from a lower one
  const proj = (X: number, Z: number): [number, number] => {
    const k = D / (D - Z);
    return [cx + X * ww * k, yWall + E * ww * (k - 1)];
  };
  const onGlass = (ux: number, uy: number): [number, number] => [cx + (ux - MID) * ww, yWall + (uy - VH) * ww];
  const cast = (ux: number, uy: number): [number, number] => {
    const h = (VH - uy + 40) * HK;
    const Z = h / Math.tan((key.alt * Math.PI) / 180);
    return proj(ux - MID + Z * key.az, Z);
  };

  const buildFloor = () => {
    const r = canvas.getBoundingClientRect();
    const sr = svg.getBoundingClientRect();
    if (!r.width || !sr.width) return false;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ww = sr.width / 508;
    cx = sr.left + sr.width / 2 - r.left;
    yWall = sr.bottom - r.top;

    // the fade of the floor into the dark: an ellipse round the foot of the window, soft on every side,
    // rising from nothing at the wall line itself, and nothing at all above it
    const fade = (c: CanvasRenderingContext2D, w: number, h: number) => {
      c.save();
      c.globalCompositeOperation = 'destination-in';
      const depth = h - yWall;
      const rx = Math.max(10, Math.min(cx, w - cx) * 0.98);
      const ry = depth * 1.05;
      c.translate(cx, yWall);
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.85)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(-cx / rx - 1, -yWall / ry - 1, w / rx + 2, h / ry + 2);
      c.restore();
      c.save();
      c.globalCompositeOperation = 'destination-in';
      const gy = c.createLinearGradient(0, yWall, 0, yWall + depth * 0.16);
      gy.addColorStop(0, 'rgba(0,0,0,0.2)');
      gy.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = gy;
      c.fillRect(0, yWall, w, h - yWall);
      c.clearRect(0, 0, w, yWall);
      c.restore();
    };

    base.width = canvas.width;
    base.height = canvas.height;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, W, H);
    const rand = mulberry32(11);
    const zMax = D * (1 - 1 / (1 + (H - yWall) / (E * ww)));
    const rows = [0];
    for (let z = 70; z < zMax + 200; z += 70 + rows.length * 26) rows.push(z);
    for (let j = 0; j < rows.length - 1; j++) {
      const z0 = rows[j];
      const z1 = rows[j + 1];
      const step = 150;
      const off = (j % 2) * (step / 2) + rand() * 30;
      for (let X = -1400 + off; X < 1400; X += step) {
        const x1 = X + step * (0.8 + rand() * 0.4);
        const q = [proj(X, z0), proj(x1, z0), proj(x1, z1), proj(X, z1)];
        const l = 20 + rand() * 9;
        bctx.fillStyle = `rgb(${l} ${l + 1} ${l + 7})`;
        bctx.strokeStyle = 'rgb(6 6 9)';
        bctx.lineWidth = 1.1;
        bctx.beginPath();
        q.forEach(([x, y], k) => (k ? bctx.lineTo(x, y) : bctx.moveTo(x, y)));
        bctx.closePath();
        bctx.fill();
        bctx.stroke();
      }
    }
    // the wall's shadow along the foot of the window
    const sh = bctx.createLinearGradient(0, yWall, 0, yWall + 26 * ww);
    sh.addColorStop(0, 'rgb(0 0 0 / 0.6)');
    sh.addColorStop(1, 'rgb(0 0 0 / 0)');
    bctx.fillStyle = sh;
    bctx.fillRect(0, yWall, W, 26 * ww);
    fade(bctx, W, H);

    pool.width = Math.max(1, Math.round(W * POOL_SCALE));
    pool.height = Math.max(1, Math.round(H * POOL_SCALE));
    mask.width = pool.width;
    mask.height = pool.height;
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, mask.width, mask.height);
    mctx.setTransform(POOL_SCALE, 0, 0, POOL_SCALE, 0, 0);
    fade(mctx, W, H);
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    haze.width = Math.max(1, Math.round(W * HAZE_SCALE));
    haze.height = Math.max(1, Math.round(H * HAZE_SCALE));
    return true;
  };

  // dust in the light: each mote rides the ray from a point of glass to where it lands
  const rnd = mulberry32(29);
  const motes = Array.from({ length: 54 }, () => ({ pane: 2 + Math.floor(rnd() * 4), u: rnd(), v: 0.2 + rnd() * 0.8, t: rnd(), sp: 0.004 + rnd() * 0.01, ph: rnd() * 6.28, r: 0.6 + rnd() * 1.1, wob: 2 + rnd() * 5 }));

  const hull = (pts: [number, number][]) => {
    const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo: [number, number][] = [];
    for (const q of p) {
      while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
      lo.push(q);
    }
    const up: [number, number][] = [];
    for (const q of p.reverse()) {
      while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
      up.push(q);
    }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  };

  const warmed = (c: RGB): RGB => mixRGB(c, [c[0] * 1.15 + 30, c[1] * 0.95 + 10, c[2] * 0.7], key.warm * 0.6);
  const dimmed = (c: RGB): RGB => mixRGB(c, [c[0] * 0.75 + 10, c[1] * 0.75 + 12, c[2] * 0.85 + 30], key.dusk * 0.6);

  // everything on the floor that only changes with the hour or the chosen pane is drawn once into a layer;
  // each frame then only copies it and adds the dust, so a fast scroll never redraws blurs frame after frame
  const layer = document.createElement('canvas');
  const lctx = layer.getContext('2d')!;
  const buildLayer = () => {
    const ctx = lctx;
    layer.width = canvas.width;
    layer.height = canvas.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(base, 0, 0, W, H);

    // the coloured cast, drawn small so it comes out soft
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.globalCompositeOperation = 'source-over';
    pctx.clearRect(0, 0, pool.width, pool.height);
    pctx.setTransform(POOL_SCALE, 0, 0, POOL_SCALE, 0, 0);
    pctx.globalCompositeOperation = 'lighter';
    for (const s of SHAPES) {
      const base = s.pane >= 0 ? (lights[s.pane] ?? [200, 200, 200]) : s.color!;
      const c = dimmed(warmed(base));
      const a = key.pool * (s.pane < 0 ? 0.55 : s.pane === current ? 1 : 0.62);
      pctx.fillStyle = rgb(c, a);
      pctx.beginPath();
      s.pts.forEach(([x, y], k) => {
        const [px, py] = cast(x, y);
        if (k) pctx.lineTo(px, py);
        else pctx.moveTo(px, py);
      });
      pctx.closePath();
      pctx.fill();
    }
    // candles at the foot of the wall take over at dusk
    if (key.dusk > 0.01) {
      for (const side of [-1, 1]) {
        const fl = 1;
        const [x, y] = proj(side * 420, 60);
        const rr = 170 * ww * fl;
        const cg = pctx.createRadialGradient(x, y, 0, x, y, rr);
        cg.addColorStop(0, `rgb(240 196 120 / ${(0.5 * key.dusk * fl).toFixed(3)})`);
        cg.addColorStop(1, 'rgb(240 196 120 / 0)');
        pctx.fillStyle = cg;
        pctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
    }

    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.globalCompositeOperation = 'destination-in';
    pctx.drawImage(mask, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (canBlur) ctx.filter = `blur(${(4 + 10 * ww).toFixed(1)}px)`;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(pool, 0, 0, W, H);
    // a second, softer pass spreads the glow a little wider
    if (canBlur) ctx.filter = `blur(${(10 + 22 * ww).toFixed(1)}px)`;
    ctx.globalAlpha = 0.35;
    ctx.drawImage(pool, 0, 0, W, H);
    ctx.restore();

    // shafts of coloured light from the lower panes, faint, drawn small and blurred so they have no edges
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.globalCompositeOperation = 'source-over';
    hctx.clearRect(0, 0, haze.width, haze.height);
    hctx.setTransform(HAZE_SCALE, 0, 0, HAZE_SCALE, 0, 0);
    hctx.globalCompositeOperation = 'lighter';
    for (let i = 2; i < 6; i++) {
      const x = LX[i % 2];
      const y = ROWS[Math.floor(i / 2)];
      const g = [onGlass(x + 14, y + PH * 0.35), onGlass(x + PW - 14, y + PH * 0.35), onGlass(x + PW - 14, y + PH), onGlass(x + 14, y + PH)];
      const c4 = [cast(x + 14, y + PH * 0.35), cast(x + PW - 14, y + PH * 0.35), cast(x + PW - 14, y + PH), cast(x + 14, y + PH)];
      const poly = hull([...g, ...c4]);
      const gc = [(g[0][0] + g[2][0]) / 2, (g[0][1] + g[2][1]) / 2];
      const cc = [(c4[0][0] + c4[2][0]) / 2, (c4[0][1] + c4[2][1]) / 2];
      const col = dimmed(warmed(lights[i] ?? [200, 200, 200]));
      const a = key.pool * 0.1 * (i === current ? 1.5 : 1) * (1 - key.dusk * 0.5);
      const grad = hctx.createLinearGradient(gc[0], gc[1], cc[0], cc[1]);
      grad.addColorStop(0, rgb(col, 0));
      grad.addColorStop(0.55, rgb(col, a));
      grad.addColorStop(1, rgb(col, 0));
      hctx.fillStyle = grad;
      hctx.beginPath();
      poly.forEach(([px, py], k) => (k ? hctx.lineTo(px, py) : hctx.moveTo(px, py)));
      hctx.closePath();
      hctx.fill();
    }
    // the haze over the glass starts from nothing at the top of the canvas and fades at the sides
    hctx.globalCompositeOperation = 'destination-in';
    const hy = hctx.createLinearGradient(0, 0, 0, H);
    hy.addColorStop(0, 'rgba(0,0,0,0)');
    hy.addColorStop(clamp((yWall / H) * 0.8), 'rgba(0,0,0,1)');
    hy.addColorStop(clamp(yWall / H + 0.2), 'rgba(0,0,0,0.6)');
    hy.addColorStop(1, 'rgba(0,0,0,0)');
    hctx.fillStyle = hy;
    hctx.fillRect(0, 0, W, H);
    const hx = hctx.createLinearGradient(0, 0, W, 0);
    hx.addColorStop(0, 'rgba(0,0,0,0)');
    hx.addColorStop(0.3, 'rgba(0,0,0,1)');
    hx.addColorStop(0.7, 'rgba(0,0,0,1)');
    hx.addColorStop(1, 'rgba(0,0,0,0)');
    hctx.fillStyle = hx;
    hctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (canBlur) ctx.filter = `blur(${(6 + 12 * ww).toFixed(1)}px)`;
    ctx.drawImage(haze, 0, 0, W, H);
    ctx.filter = 'none';

    // the haze over the glass starts from nothing at the top of the canvas
    ctx.globalCompositeOperation = 'destination-out';
    const top = ctx.createLinearGradient(0, 0, 0, yWall);
    top.addColorStop(0, 'rgb(0 0 0 / 1)');
    top.addColorStop(0.7, 'rgb(0 0 0 / 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, yWall);
    // and everything fades out towards the front edge
    const front = ctx.createLinearGradient(0, lerp(yWall, H, 0.45), 0, H);
    front.addColorStop(0, 'rgb(0 0 0 / 0)');
    front.addColorStop(1, 'rgb(0 0 0 / 1)');
    ctx.fillStyle = front;
    ctx.fillRect(0, yWall, W, H - yWall);
    ctx.restore();
    layerDirty = false;
    layerP = key.p;
  };

  const draw = () => {
    if (!W) return;
    if (layerDirty) buildLayer();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(layer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // dust turning in the light, fading out towards the top of the canvas and the front of the floor
    if (!reduced) {
      for (const m of motes) {
        const x = LX[m.pane % 2] + m.u * PW;
        const y = ROWS[Math.floor(m.pane / 2)] + m.v * PH;
        const g = onGlass(x, y);
        const c = cast(x, y);
        const t = 0.25 + m.t * 0.75;
        const px = lerp(g[0], c[0], t) + Math.sin(time * 0.6 + m.ph) * m.wob;
        const py = lerp(g[1], c[1], t) + Math.cos(time * 0.45 + m.ph) * m.wob;
        const edge = clamp(py / (yWall * 0.7)) * (1 - clamp((py - lerp(yWall, H, 0.45)) / (H - lerp(yWall, H, 0.45))));
        const a = edge * key.pool * (1 - key.dusk * 0.6) * Math.sin(Math.PI * m.t) * (0.45 + 0.55 * Math.sin(time * 1.3 + m.ph * 3) ** 2);
        if (a < 0.02) continue;
        ctx.fillStyle = `rgb(255 240 214 / ${(a * 0.8).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    needsDraw = false;
  };

  /* ---------- the hour follows the scroll ---------- */
  let target = reduced ? 0.5 : 0;
  let shown = target;
  const setHour = (p: number) => {
    key = at(p);
    paintGlass();
    // the floor's light is redrawn only once the hour has really moved
    if (Math.abs(p - layerP) > 0.006 || !running) layerDirty = true;
    needsDraw = true;
  };
  setHour(shown);
  if (!reduced) {
    ScrollTrigger.create({
      trigger: stage,
      start: 'top 80%',
      end: 'bottom bottom',
      onUpdate: (self) => {
        target = self.progress;
      },
      onRefresh: (self) => {
        target = self.progress;
      },
    });
  }

  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    const dt = clamp((now - (last || now)) / 1000, 0, 0.05);
    last = now;
    time += dt;
    if (Math.abs(target - shown) > 0.001) {
      shown = lerp(shown, target, 1 - Math.exp(-dt * 6));
      if (Math.abs(target - shown) < 0.001) shown = target;
      setHour(shown);
    }
    stepFollow(now);
    draw();
    if (running) raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (running || reduced) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  const rebuild = () => {
    if (buildFloor()) {
      layerDirty = true;
      draw();
    }
  };
  rebuild();
  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(rebuild, 120);
  }).observe(win);

  whenVisible(stage, (v) => {
    if (v) {
      if (!W) rebuild();
      start();
    } else stop();
  }, '100px');

  // without motion: one still golden afternoon, redrawn only when a pane is chosen
  if (reduced) {
    const redraw = () => {
      if (needsDraw) draw();
    };
    root.addEventListener('click', () => requestAnimationFrame(redraw));
    root.addEventListener('keydown', () => requestAnimationFrame(redraw));
  }
}
