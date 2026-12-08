import { reduced, clamp, lerp } from '../core';
import { mulberry32 } from '../rand';

/**
 * Shared pieces of the world pages' living canvases: colour helpers, additive glow from cached sprites,
 * drifting motes, offscreen layers, and three ways to run a canvas:
 * - loop():     a frame loop that runs only while an element is on screen;
 * - mount():    a bento picture (canvas in a box): dpr ≤ 2, resize, pointer parallax, offscreen pause, a still
 *               frame under reduced motion and a repaint after input or resize while paused;
 * - backdrop(): the fixed full-window background of a world.
 * Nothing here starts a loop under reduced motion except backdrop(), which draws one still frame instead.
 */

export type RGB = [number, number, number];
export type C2 = CanvasRenderingContext2D;
export type Par = { x: number; y: number };
export const TAU = Math.PI * 2;

/* ---------- colour ---------- */
export const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a).toFixed(3)})`;
export const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** smoothstep from a to b */
export const smooth = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const newCanvas = (w = 1, h = 1) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/* ---------- glow ---------- */
const spriteCache = new Map<string, HTMLCanvasElement>();
/** A soft round light, 64 px, cached per colour (rounded to steps of 8). hot: a white-hot centre. */
export function sprite(c: RGB, hot: boolean) {
  const q: RGB = [Math.round(c[0] / 8) * 8, Math.round(c[1] / 8) * 8, Math.round(c[2] / 8) * 8];
  const key = q.join() + (hot ? 'h' : 's');
  let s = spriteCache.get(key);
  if (s) return s;
  s = newCanvas(64, 64);
  const g = s.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (hot) {
    gr.addColorStop(0, 'rgba(255,255,250,1)');
    gr.addColorStop(0.09, rgba(q, 1));
    gr.addColorStop(0.28, rgba(q, 0.36));
    gr.addColorStop(0.6, rgba(q, 0.07));
    gr.addColorStop(1, rgba(q, 0));
  } else {
    gr.addColorStop(0, rgba(q, 1));
    gr.addColorStop(0.3, rgba(q, 0.55));
    gr.addColorStop(0.62, rgba(q, 0.16));
    gr.addColorStop(1, rgba(q, 0));
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  spriteCache.set(key, s);
  return s;
}
/** Additive light; multiplies the current globalAlpha. */
export function glow(ctx: C2, x: number, y: number, r: number, c: RGB, a: number, hot = true) {
  if (a <= 0.004 || r <= 0.2) return;
  const g0 = ctx.globalAlpha;
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = g0 * Math.min(1, a);
  ctx.drawImage(sprite(c, hot), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = g0;
  ctx.globalCompositeOperation = op;
}
/**
 * A world's way of stroking the current path as light: a wide haze, a halo and a fine core.
 * haze / halo: their strength against the core; whiten: how much paler than the colour the core is.
 */
export const makeBloom =
  (haze: number, halo: number, whiten: number) =>
  (ctx: C2, c: RGB, a: number, w = 1.2, core?: RGB) => {
    if (a <= 0.004) return;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(c, a * haze);
    ctx.lineWidth = w * 9;
    ctx.stroke();
    ctx.strokeStyle = rgba(c, a * halo);
    ctx.lineWidth = w * 3.4;
    ctx.stroke();
    ctx.strokeStyle = rgba(core ?? mix(c, [255, 255, 245], whiten), a);
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.globalCompositeOperation = op;
  };
/** Darken the edges. col: 'r,g,b'; cy: the clear middle's height (0–1); inner: its radius against the short side. */
export function vignette(ctx: C2, W: number, H: number, a: number, col: string, cy: number, inner: number) {
  const g = ctx.createRadialGradient(W / 2, H * cy, Math.min(W, H) * inner, W / 2, H * 0.5, Math.max(W, H) * 0.78);
  g.addColorStop(0, `rgba(${col},0)`);
  g.addColorStop(1, `rgba(${col},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/* ---------- motes: slow dust at several depths ---------- */
export type Mote = { x: number; y: number; z: number; c: RGB; ph: number };
/**
 * How a world's motes look. Parallax: x moves by px + z·pz, y by py + z·pyz. Motes deeper than `far` are large
 * soft lights (radius farR[0] + z·farR[1], strength farA); the rest are small hot ones
 * (radius nearR[0] + z·nearR[1], strength nearA[0] − z·nearA[1]).
 */
export type MoteLook = { px: number; pz: number; py: number; pyz: number; far: number; farR: [number, number]; farA: number; nearR: [number, number]; nearA: [number, number] };
export function makeMotes(n: number, seed: number, cols: RGB[]): Mote[] {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => ({ x: r(), y: r(), z: r(), c: cols[Math.floor(r() * cols.length)], ph: r() * TAU }));
}
/** vy: -1 rises, 1 sinks; speed and alpha scale the drift and the light; tint recolours each mote as it is drawn. */
export function drawMotes(
  ctx: C2,
  ms: Mote[],
  W: number,
  H: number,
  t: number,
  dt: number,
  P: Par,
  look: MoteLook,
  o: { vy?: number; speed?: number; alpha?: number; tint?: (c: RGB) => RGB } = {},
) {
  const { vy = -1, speed = 1, alpha = 1, tint } = o;
  for (const m of ms) {
    if (dt) {
      m.y += vy * (0.012 + 0.03 * m.z) * dt * speed;
      m.x += Math.sin(t * 0.4 + m.ph) * 0.006 * dt * speed;
      if (m.y < -0.06) {
        m.y = 1.06;
        m.x = Math.random();
      } else if (m.y > 1.06) {
        m.y = -0.06;
        m.x = Math.random();
      }
    }
    const x = m.x * W + P.x * (look.px + m.z * look.pz);
    const y = m.y * H + P.y * (look.py + m.z * look.pyz);
    const c = tint ? tint(m.c) : m.c;
    const tw = 0.6 + 0.4 * Math.sin(t * 1.3 + m.ph);
    if (m.z > look.far) glow(ctx, x, y, look.farR[0] + m.z * look.farR[1], c, alpha * look.farA * tw, false);
    else glow(ctx, x, y, look.nearR[0] + m.z * look.nearR[1], c, alpha * (look.nearA[0] - m.z * look.nearA[1]) * tw);
  }
}

/** An offscreen layer, rebuilt only when the size (or the tag) changes. Margin M on each side leaves room for parallax. */
export function layer(M = 0) {
  let key = '';
  let cv: HTMLCanvasElement | null = null;
  return (W: number, H: number, dpr: number, draw: (c: C2, W: number, H: number) => void, tag = '') => {
    const k = `${W}x${H}x${dpr}${tag}`;
    if (k !== key || !cv) {
      cv = newCanvas(Math.round((W + 2 * M) * dpr), Math.round((H + 2 * M) * dpr));
      const c = cv.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, M * dpr, M * dpr);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      draw(c, W, H);
      key = k;
    }
    return { cv, put: (ctx: C2, dx = 0, dy = 0) => ctx.drawImage(cv!, -M + dx, -M + dy, W + 2 * M, H + 2 * M) };
  };
}

/* ---------- running ---------- */
export type Loop = { readonly running: boolean };
/**
 * Call tick(dt, now) every frame while el is on screen (dt in seconds, at most maxDt); stop when it leaves.
 * onChange hears the loop start and stop. The caller decides about reduced motion: do not start a loop then.
 */
export function loop(el: Element, tick: (dt: number, now: number) => void, o: { onChange?: (on: boolean) => void; rootMargin?: string; maxDt?: number } = {}): Loop {
  const maxDt = o.maxDt ?? 0.05;
  let running = false;
  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(maxDt, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt, now);
  };
  new IntersectionObserver(
    (entries) => {
      // a fast scroll can deliver "in" and "out" in one batch: the last entry is the current state
      const e = entries[entries.length - 1];
      if (e.isIntersecting && !running) {
        running = true;
        last = performance.now();
        if (!raf) raf = requestAnimationFrame(frame);
        o.onChange?.(true);
      } else if (!e.isIntersecting && running) {
        running = false;
        o.onChange?.(false);
      }
    },
    { rootMargin: o.rootMargin ?? '0px' },
  ).observe(el);
  return {
    get running() {
      return running;
    },
  };
}

export type Render = (ctx: C2, W: number, H: number, t: number, dt: number, P: Par, dpr: number) => void;
/**
 * A living picture: the box's canvas at dpr ≤ 2, resized with the box, with a little parallax after the pointer.
 * Runs while on screen; under reduced motion it holds still at time stillT. repaint() draws again after an input
 * while the loop is not running (reduced motion, or offscreen).
 */
export function mount(box: HTMLElement, render: Render, stillT: number) {
  const canvas = box.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  let dpr = 1;
  const P: Par = { x: 0, y: 0 };
  let tx = 0;
  let ty = 0;
  box.addEventListener('pointermove', (e) => {
    const r = box.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  });
  box.addEventListener('pointerleave', () => {
    tx = 0;
    ty = 0;
  });
  let lastT = stillT;
  const paint = (t: number, dt: number) => {
    if (!W || !H) return;
    lastT = t;
    const k = 1 - Math.exp(-dt * 2.5);
    P.x += (tx - P.x) * k;
    P.y += (ty - P.y) * k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    render(ctx, W, H, t, dt, P, dpr);
  };
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = box.clientWidth;
    H = box.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    paint(reduced ? stillT : lastT, 0);
  };
  size();
  new ResizeObserver(size).observe(box);
  const l: Loop | null = reduced ? null : loop(box, (dt, now) => paint(now / 1000, dt));
  return {
    repaint() {
      if (!l?.running) paint(reduced ? stillT : lastT, 0);
    },
  };
}

/**
 * A world's fixed background over the whole window, at dpr ≤ 1.5. size() hears every new size (the canvas is
 * already resized and scaled); populate() lays the particles out again, but only for a new width or a real change
 * in height, not for a phone's address bar showing or hiding. frame(now) draws one frame; the next is asked for
 * here, and under reduced motion there is none: one still frame, drawn again after every resize.
 */
export function backdrop(canvas: HTMLCanvasElement, o: { size?: (W: number, H: number, dpr: number) => void; populate: () => void; frame: (now: number) => void }) {
  const ctx = canvas.getContext('2d')!;
  let pw = -1;
  let ph = -1;
  let laid = 0;
  const build = (late = false) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.size?.(W, H, dpr);
    const fresh = W !== pw || Math.abs(H - ph) > Math.max(160, ph * 0.25);
    window.clearTimeout(laid);
    if (fresh && !late && pw >= 0) {
      // a window being dragged wider fires resize after resize: lay the particles out once it settles
      laid = window.setTimeout(() => build(true), 150);
    } else if (fresh) {
      pw = W;
      ph = H;
      o.populate();
    }
    if (reduced) o.frame(performance.now());
  };
  build();
  window.addEventListener('resize', () => build());
  const tick = (now: number) => {
    o.frame(now);
    if (!reduced) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return ctx;
}
