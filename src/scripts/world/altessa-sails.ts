import { reduced, clamp, lerp, mulberry32 } from '../core';
import { bringTextUp, centreTab, followTrack, loopNear, markTabs, remeasure, swapPanels, tabKeys } from './shared/pinned-tabs';

/**
 * The painted sails on the Altessa page: one mainmast, drawn in code on a canvas, with six sails on its yards.
 * Wide screens: the mast is pinned while its track scrolls by. The scroll is split into six stretches (the first
 * and last longer: the masthead and its pennant show as the reader arrives, the mast running down into the dark as
 * they leave); the camera comes down the mast one sail at a time, so the scene moves up with the page, never faster
 * than one step every STEP ms, and a fling goes straight to its sail. No deck is ever shown.
 * A click or a tab holds its sail until the reader scrolls into another stretch.
 * Phones and reduced motion: nothing is pinned; the camera moves to whichever sail is chosen.
 *
 * A sail is a flat texture (cloth, seams, reef band and the painted scene) warped in two passes of strips:
 * rows give the trapezoid and the leeches bowing out, columns give the belly (the middle magnified, the sides
 * foreshortened) and the foot curving down. Slack, the same strips make vertical folds and the paint dims;
 * filled, the cloth swells on a spring, so the wind arrives with a small thump, and ripples while it holds.
 */

type Art = { src: string; painted: boolean };

const STEP = 1400;
const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
// the sail texture, aspect of the sail (width : height = 1.1)
const TW = 990;
const TH = 900;
// the painted square on the sail: its size and top as shares of the texture height
const SCENE = 0.76;
const SCENE_TOP = 0.19;
const ROPE = 'rgba(214, 186, 138, 0.78)';

const noise = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const d = x.createImageData(128, 128);
  const rnd = mulberry32(7);
  for (let i = 0; i < 128 * 128; i++) {
    // a weave: faint horizontal and vertical threads under the speckle
    const px = i % 128;
    const py = (i / 128) | 0;
    const thread = (px % 3 === 0 ? 10 : 0) + (py % 3 === 0 ? 8 : 0);
    const v = 226 + rnd() * 29 - thread;
    d.data[i * 4] = v;
    d.data[i * 4 + 1] = v * 0.97;
    d.data[i * 4 + 2] = v * 0.92;
    d.data[i * 4 + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return c;
})();

/** Plain sail cloth: ochre panels sewn side by side, a reef band near the head, the bolt rope round the edge. */
function cloth(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, TH);
  g.addColorStop(0, '#e8bd7c');
  g.addColorStop(0.55, '#d9a55f');
  g.addColorStop(1, '#c98f4b');
  x.fillStyle = g;
  x.fillRect(0, 0, TW, TH);
  const P = 9;
  const pw = TW / P;
  for (let k = 0; k < P; k++) {
    x.fillStyle = k % 2 ? 'rgba(255, 240, 210, 0.05)' : 'rgba(90, 50, 20, 0.045)';
    x.fillRect(k * pw, 0, pw, TH);
  }
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.6;
  x.fillStyle = x.createPattern(noise, 'repeat')!;
  x.fillRect(0, 0, TW, TH);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  seams(x, 1);
  const ry = TH * 0.115;
  x.fillStyle = 'rgba(120, 74, 34, 0.16)';
  x.fillRect(0, ry - 10, TW, 20);
  x.fillStyle = 'rgba(96, 58, 26, 0.38)';
  x.fillRect(0, ry - 10, TW, 2);
  x.fillRect(0, ry + 9, TW, 2);
  x.strokeStyle = 'rgba(110, 70, 34, 0.6)';
  x.lineWidth = 3;
  x.lineCap = 'round';
  for (let px = pw * 0.5; px < TW; px += pw / 2) {
    x.beginPath();
    x.moveTo(px, ry - 3);
    x.quadraticCurveTo(px + 4, ry + 16, px - 2, ry + 32);
    x.stroke();
  }
  // clew patches: the corners are doubled where the sheets pull
  x.fillStyle = 'rgba(110, 66, 28, 0.12)';
  x.beginPath();
  x.moveTo(0, TH);
  x.lineTo(0, TH - 130);
  x.lineTo(130, TH);
  x.moveTo(TW, TH);
  x.lineTo(TW, TH - 130);
  x.lineTo(TW - 130, TH);
  x.fill();
  x.strokeStyle = 'rgba(92, 58, 26, 0.6)';
  x.lineWidth = 8;
  x.strokeRect(4, 4, TW - 8, TH - 8);
  x.strokeStyle = 'rgba(255, 236, 196, 0.2)';
  x.lineWidth = 2;
  x.strokeRect(11, 11, TW - 22, TH - 22);
  return c;
}
function seams(x: CanvasRenderingContext2D, a: number) {
  const P = 9;
  const pw = TW / P;
  for (let k = 1; k < P; k++) {
    x.fillStyle = `rgba(96, 58, 26, ${0.32 * a})`;
    x.fillRect(k * pw - 1.5, 0, 2, TH);
    x.fillStyle = `rgba(255, 238, 205, ${0.22 * a})`;
    x.fillRect(k * pw + 0.8, 0, 1.2, TH);
  }
}

/** The scene painted onto the cloth. A painting of the author's is feathered at its edges and warmed by the cloth. */
function paintScene(c: HTMLCanvasElement, img: HTMLImageElement, painted: boolean) {
  const x = c.getContext('2d')!;
  const q = Math.round(TH * SCENE);
  const sx = Math.round((TW - q) / 2);
  const sy = Math.round(TH * SCENE_TOP);
  if (!painted) {
    x.globalAlpha = 0.94;
    x.drawImage(img, sx, sy, q, q);
    x.globalAlpha = 1;
  } else {
    const t = document.createElement('canvas');
    t.width = t.height = q;
    const tx = t.getContext('2d')!;
    // cover-fit into the square
    const s = Math.max(q / img.naturalWidth, q / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    tx.drawImage(img, (q - w) / 2, (q - h) / 2, w, h);
    tx.globalCompositeOperation = 'destination-in';
    const fx = tx.createLinearGradient(0, 0, q, 0);
    fx.addColorStop(0, 'rgba(0,0,0,0)');
    fx.addColorStop(0.1, '#000');
    fx.addColorStop(0.9, '#000');
    fx.addColorStop(1, 'rgba(0,0,0,0)');
    tx.fillStyle = fx;
    tx.fillRect(0, 0, q, q);
    const fy = tx.createLinearGradient(0, 0, 0, q);
    fy.addColorStop(0, 'rgba(0,0,0,0)');
    fy.addColorStop(0.1, '#000');
    fy.addColorStop(0.9, '#000');
    fy.addColorStop(1, 'rgba(0,0,0,0)');
    tx.fillStyle = fy;
    tx.fillRect(0, 0, q, q);
    x.globalAlpha = 0.93;
    x.drawImage(t, sx, sy);
    x.globalAlpha = 1;
    // the cloth's own warmth over the paint
    x.save();
    x.beginPath();
    x.rect(sx, sy, q, q);
    x.clip();
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = 'rgba(226, 178, 108, 0.3)';
    x.fillRect(sx, sy, q, q);
    x.restore();
  }
  // the weave and the seams show through the paint
  x.save();
  x.beginPath();
  x.rect(sx, sy, q, q);
  x.clip();
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.4;
  x.fillStyle = x.createPattern(noise, 'repeat')!;
  x.fillRect(sx, sy, q, q);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  seams(x, 0.55);
  x.restore();
}

export function initSails(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('[data-as-track]')!;
  const view = root.querySelector<HTMLElement>('[data-as-view]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-as-canvas]')!;
  const ui = root.querySelector<HTMLElement>('[data-as-ui]')!;
  const cart = root.querySelector<HTMLElement>('[data-as-cart]')!;
  const sign = root.querySelector<HTMLElement>('[data-as-sign]')!;
  let signShift = 0;
  const rings = [...root.querySelectorAll<HTMLElement>('[data-as-ring]')];
  const hits = [...root.querySelectorAll<HTMLElement>('[data-as-hit]')];
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-as-tab]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-as-panel]')];
  const tabRow = root.querySelector<HTMLElement>('[data-as-tabs]')!;
  const panelBox = panels[0].parentElement!;
  let glideT = 0;
  // once the glide is over the box goes back to its own height, so a reflowed text is never cut
  panelBox.addEventListener('transitionend', (e) => {
    if (e.target === panelBox && e.propertyName === 'height') panelBox.style.height = '';
  });
  const arts: Art[] = JSON.parse(root.dataset.arts || '[]');
  const narrow = window.matchMedia('(max-width: 900px)');
  const n = panels.length;
  const pinned = () => !narrow.matches && !reduced;
  const ctx = canvas.getContext('2d')!;
  const inter = document.createElement('canvas');
  const ictx = inter.getContext('2d')!;
  const fin = document.createElement('canvas');
  const fctx = fin.getContext('2d')!;

  /* ---------- the sails' cloth and paintings ---------- */
  const tex = arts.map(() => cloth());
  arts.forEach((a, i) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      paintScene(tex[i], img, a.painted);
      if (!loop.running()) frame(performance.now());
    };
    img.src = a.src;
  });

  /* ---------- choosing a sail ---------- */
  let current = 0;
  // the camera, in sails: 0 is the highest yard, under the masthead; it comes down in timed glides, never a chase
  let camBase = 0;
  let camTw: { from: number; to: number; t0: number; dur: number } | null = null;
  const select = (i: number, opts: { focus?: boolean; user?: boolean; fromMast?: boolean } = {}) => {
    const changed = i !== current;
    current = i;
    if (opts.user) follow.hold();
    markTabs(tabs, i);
    // phones: the cartouche fits its text, so it glides from the old panel's height to the new one's
    const glide = changed && narrow.matches && !reduced;
    const h0 = glide ? panelBox.offsetHeight : 0;
    swapPanels(panels, i);
    if (glide) {
      panelBox.style.height = '';
      const h1 = panelBox.offsetHeight;
      if (Math.abs(h1 - h0) > 1) {
        panelBox.style.height = `${h0}px`;
        void panelBox.offsetHeight;
        panelBox.style.height = `${h1}px`;
        clearTimeout(glideT);
        glideT = window.setTimeout(() => (panelBox.style.height = ''), 800);
      }
    }
    hits.forEach((h, k) => h.toggleAttribute('data-cursor', k !== i));
    const now = performance.now();
    if (reduced) {
      camBase = i;
      camTw = null;
    } else if (camTw ? camTw.to !== i : camBase !== i) {
      const d = Math.abs(i - camBase);
      camTw = { from: camBase, to: i, t0: now, dur: 1050 + 190 * Math.min(3, Math.max(0, d - 1)) };
    }
    if (opts.focus) tabs[i].focus();
    centreTab(tabRow, tabs, i, changed);
    // on a phone the text is under the mast: bring it up when a sail is tapped
    if (opts.fromMast && narrow.matches) bringTextUp(cart, tabRow);
    if (!loop.running()) requestAnimationFrame(() => frame(performance.now()));
  };
  tabs.forEach((t, k) => t.addEventListener('click', () => select(k, { user: true })));
  tabKeys(tabRow, n, () => current, (k) => select(k, { focus: true, user: true }));
  hits.forEach((h, k) => h.addEventListener('click', () => select(k, { user: true, fromMast: true })));

  /* ---------- phones: the tab row fades at an edge only while tabs are hidden past it ---------- */
  const FADE = 56;
  const fadeTabs = () => {
    const max = tabRow.scrollWidth - tabRow.clientWidth;
    const x = tabRow.scrollLeft;
    const l = max > 1 ? clamp(x / 40) : 0;
    const r = max > 1 ? clamp((max - x) / 40) : 0;
    tabRow.style.setProperty('--fl', `${(l * FADE).toFixed(1)}px`);
    tabRow.style.setProperty('--fr', `${(r * FADE).toFixed(1)}px`);
  };
  tabRow.addEventListener('scroll', fadeTabs, { passive: true });

  /* ---------- the scroll: six stretches, the first and last longer ---------- */
  const follow = followTrack({
    track,
    weights: Array.from({ length: n }, (_, k) => (k === 0 || k === n - 1 ? 1.6 : 1)),
    step: STEP,
    pinned,
    current: () => current,
    select: (i) => select(i),
  });
  // at the ends of the descent the camera keeps moving down with the scroll: from the pennant to the first sail,
  // and past the last one, where the mast runs on into the dark
  const extraOf = () => {
    if (!pinned()) return 0;
    const seg = follow.seg();
    if (current === 0) return -0.3 * (1 - clamp(seg / 0.75));
    if (current === n - 1) return 0.3 * clamp((seg - (n - 1) - 0.25) / 0.7);
    return 0;
  };

  /* ---------- layout ---------- */
  let W = 0;
  let H = 0;
  let dpr = 1;
  let mastX = 0;
  let yardY = 0;
  let sw = 0;
  let sh = 0;
  let GAP = 0;
  let L = 0;
  let IW = 0;
  let IH = 0;
  let padT = 0;
  let ringPts: { x: number; y: number }[] = [];
  const measure = () => {
    const r = view.getBoundingClientRect();
    W = r.width;
    H = r.height;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (narrow.matches) {
      const top = 16;
      const avail = H - 32;
      sh = Math.min(avail * 0.64, (W * 0.78) / 1.1);
      sw = sh * 1.1;
      mastX = W / 2;
      yardY = top + (avail - sh * 1.1) / 2 + 4;
      ringPts = [];
    } else {
      const c = cart.getBoundingClientRect();
      const u = ui.getBoundingClientRect();
      const tb = tabRow.getBoundingClientRect();
      const areaL = u.left - r.left + parseFloat(getComputedStyle(ui).paddingLeft || '0');
      const areaR = c.left - r.left - 20;
      const top = 76 + 12;
      const bottom = Math.min(H - 20, tb.top - r.top - 12);
      const avail = bottom - top;
      sh = Math.min(avail * 0.7, 560);
      sw = Math.min(sh * 1.1, (areaR - areaL) * 0.74);
      sh = sw / 1.1;
      mastX = (areaL + areaR) / 2;
      yardY = top + (avail - sh * 1.1) / 2 + 6;
      ringPts = rings.map((el) => {
        const b = el.getBoundingClientRect();
        return { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top - signShift };
      });
    }
    GAP = sh * 1.22;
    L = sw * 1.24;
    padT = sh * 0.06;
    IW = sw * 1.36;
    IH = sh * 1.32;
    inter.width = fin.width = Math.ceil(IW * dpr);
    inter.height = fin.height = Math.ceil(IH * dpr);
    hits.forEach((h) => {
      h.style.width = `${(sw * 1.16).toFixed(0)}px`;
      h.style.height = `${(sh * 1.12).toFixed(0)}px`;
    });
  };

  /* ---------- the wind ---------- */
  const fill = new Array<number>(n).fill(0);
  const vel = new Array<number>(n).fill(0);
  const aim = new Array<number>(n).fill(0);
  type Streak = { wy: number; t0: number; dur: number; len: number; bend: number; x0: number };
  let streaks: Streak[] = [];
  let nextGust = 0;
  const gust = (i: number, count: number, now: number) => {
    if (reduced) return;
    for (let k = 0; k < count; k++)
      streaks.push({
        wy: i * GAP + sh * (0.08 + Math.random() * 0.9),
        t0: now + Math.random() * 380,
        dur: 700 + Math.random() * 500,
        len: sw * (0.25 + Math.random() * 0.35),
        bend: (Math.random() - 0.5) * 14,
        x0: -0.95 - Math.random() * 0.3,
      });
  };

  /* ---------- the sail's shape ---------- */
  // fc: how full (0 slack, 1 full, a little more on the thump); s: how slack; t: time; i: which sail
  const shapeOf = (fc: number, t: number, i: number) => {
    const s = clamp(1 - fc);
    const ph = i * 1.9 + Math.sin(t * 0.5 + i) * 0.45;
    const a = 0.22 * fc;
    return {
      s,
      fc,
      Yrow: (v: number) => v - (a * Math.sin(2 * Math.PI * v)) / (2 * Math.PI),
      halfW: (v: number) => (sw / 2) * (0.9 + 0.1 * v) * (1 + 0.065 * fc * Math.sin(Math.PI * v)) * (1 - 0.06 * s * v),
      sway: (v: number) => s * Math.pow(v, 1.5) * Math.sin(t * 0.9 + i * 1.3) * sw * 0.014 + fc * v * Math.sin(t * 3.1 + i) * 0.9,
      G: (x: number) =>
        x + (0.24 * fc * Math.sin(Math.PI * x)) / Math.PI + s * 0.018 * Math.sin(x * Math.PI * 5 + ph) + fc * 0.004 * Math.sin(x * Math.PI * 4 - t * 2.6),
      Hc: (x: number) => {
        const cc = Math.cos(clamp(x, -1, 1) * (Math.PI / 2));
        return 1 + 0.09 * fc * cc * cc + s * 0.012 * Math.sin(x * Math.PI * 5 + ph + 1) + fc * 0.005 * Math.sin(x * 7 - t * 3.4);
      },
      ph,
    };
  };
  type Shape = ReturnType<typeof shapeOf>;
  // the two clews (lower corners), relative to the head of the sail at the mast
  const clews = (sp: Shape): [number, number][] =>
    [-1, 1].map((side) => {
      const xi = side * sp.halfW(1) + sp.sway(1);
      const xn = xi / (sw / 2);
      return [(sw / 2) * sp.G(xn), sh * sp.Hc(xn)];
    });

  /** Warp one sail into `fin`, shaded, and return its shape. */
  const renderSail = (i: number, t: number): Shape => {
    const fc = clamp(fill[i], 0, 1.2);
    const sp = shapeOf(fc, t, i);
    const src = tex[i];
    const fine = fc > 0.04;
    const R = fine ? 48 : 30;
    const C = fine ? 96 : 48;
    const cx = IW / 2;
    // pass 1, rows: the trapezoid, the leeches bowing out, the middle rows a little taller
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ictx.clearRect(0, 0, IW, IH);
    for (let r = 0; r < R; r++) {
      const v0 = r / R;
      const v1 = (r + 1) / R;
      const vm = (v0 + v1) / 2;
      const y0 = padT + sh * sp.Yrow(v0);
      const y1 = padT + sh * sp.Yrow(v1);
      const hw = sp.halfW(vm);
      ictx.drawImage(src, 0, v0 * TH, TW, TH / R, cx - hw + sp.sway(vm), y0, hw * 2, y1 - y0 + 0.7);
    }
    // pass 2, columns: the belly across, the foot dropping in the middle, folds when slack
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, IW, IH);
    const hwMax = sw * 0.64;
    const colW = (hwMax * 2) / C;
    for (let c = 0; c < C; c++) {
      const x0 = cx - hwMax + c * colW;
      const xn0 = (x0 - cx) / (sw / 2);
      const xn1 = (x0 + colW - cx) / (sw / 2);
      const X0 = cx + (sw / 2) * sp.G(xn0);
      const X1 = cx + (sw / 2) * sp.G(xn1);
      const hc = sp.Hc((xn0 + xn1) / 2);
      fctx.drawImage(inter, x0 * dpr, 0, colW * dpr, inter.height, X0, padT * (1 - hc), X1 - X0 + 0.7, IH * hc);
    }
    // light: dim and folded when slack; when full, the sides turn away, the middle catches the sun
    fctx.globalCompositeOperation = 'source-atop';
    const s = sp.s;
    if (s > 0.01) {
      fctx.fillStyle = `rgba(22, 14, 8, ${(0.4 * s).toFixed(3)})`;
      fctx.fillRect(0, 0, IW, IH);
      const g = fctx.createLinearGradient(cx - hwMax, 0, cx + hwMax, 0);
      for (let j = 0; j <= 40; j++) {
        const xn = -1.28 + (2.56 * j) / 40;
        const v = Math.sin(xn * Math.PI * 5 + sp.ph + Math.PI / 2);
        const a = Math.abs(v) * 0.24 * s;
        g.addColorStop(j / 40, v < 0 ? `rgba(30, 16, 6, ${a.toFixed(3)})` : `rgba(255, 232, 186, ${(a * 0.6).toFixed(3)})`);
      }
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, IW, IH);
    }
    if (fc > 0.01) {
      const f = Math.min(1, fc);
      const g = fctx.createLinearGradient(cx - sw * 0.62, 0, cx + sw * 0.62, 0);
      g.addColorStop(0, `rgba(40, 20, 8, ${(0.56 * f).toFixed(3)})`);
      g.addColorStop(0.2, `rgba(40, 20, 8, ${(0.12 * f).toFixed(3)})`);
      g.addColorStop(0.42, `rgba(255, 238, 200, ${(0.16 * f).toFixed(3)})`);
      g.addColorStop(0.62, `rgba(255, 238, 200, ${(0.03 * f).toFixed(3)})`);
      g.addColorStop(0.84, `rgba(40, 20, 8, ${(0.2 * f).toFixed(3)})`);
      g.addColorStop(1, `rgba(40, 20, 8, ${(0.6 * f).toFixed(3)})`);
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, IW, IH);
      // the sun through the canvas
      const rg = fctx.createRadialGradient(cx - sw * 0.08, padT + sh * 0.45, 0, cx - sw * 0.08, padT + sh * 0.45, sw * 0.6);
      rg.addColorStop(0, `rgba(255, 226, 160, ${(0.13 * f).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(255, 226, 160, 0)');
      fctx.fillStyle = rg;
      fctx.fillRect(0, 0, IW, IH);
    }
    // the shadow of the yard on the head, a little darkness at the foot
    const vg = fctx.createLinearGradient(0, padT, 0, padT + sh * 1.1);
    vg.addColorStop(0, 'rgba(18, 10, 4, 0.42)');
    vg.addColorStop(0.07, 'rgba(18, 10, 4, 0)');
    vg.addColorStop(0.85, 'rgba(18, 10, 4, 0)');
    vg.addColorStop(1, 'rgba(18, 10, 4, 0.22)');
    fctx.fillStyle = vg;
    fctx.fillRect(0, 0, IW, IH);
    fctx.globalCompositeOperation = 'source-over';
    return sp;
  };

  /* ---------- drawing the mast ---------- */
  const wood = (x0: number, x1: number) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#24140a');
    g.addColorStop(0.18, '#6b4224');
    g.addColorStop(0.38, '#bd8654');
    g.addColorStop(0.52, '#9a6a3f');
    g.addColorStop(0.8, '#4a2c16');
    g.addColorStop(1, '#1c0f07');
    return g;
  };
  const rope = (pts: number[], alpha = 1, width = 1.5) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ROPE;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    if (pts.length === 4) ctx.lineTo(pts[2], pts[3]);
    else ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  const sag = (x0: number, y0: number, x1: number, y1: number, s: number) => [x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 + s, x1, y1];
  // a brace runs aft from the yardarm out of the frame, rising a little
  const brace = (y: number, side: number) => sag(mastX + (side * L) / 2, y, side > 0 ? W + 120 : -120, y - H * 0.07, H * 0.025);

  let cam = 0; // world y of the camera
  let time = 0;
  let extra = 0;
  const render = () => {
    if (!W) return;
    const t = time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sy = (wy: number) => yardY + wy - cam;
    // world y grows downward: the masthead on top, sail 0 under it, the last sail lowest; the deck (never drawn)
    // is only the pivot of the ship's roll and the place the mast thickens towards
    const lastW = (n - 1) * GAP;
    const deckW = lastW + sh * 1.12 + 0.3 * GAP;
    const topW = -0.2 * GAP;
    const headW = -0.37 * GAP;
    // below the lowest sail the mast runs on and fades out into the page
    const fadeW0 = lastW + sh * 1.02;
    const mBot = lastW + sh * 1.12 + 0.55 * GAP;
    const wTop = cam - yardY - 60;
    const wBot = cam + (H - yardY) + 60;
    const roll = reduced ? 0 : Math.sin(t * 0.33) * 0.0045 + Math.sin(t * 0.71 + 1) * 0.0015;
    const px = mastX;
    const py = sy(deckW);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(roll);
    ctx.translate(-px, -py);
    ctx.lineCap = 'round';
    const k0 = Math.max(0, Math.floor(wTop / GAP) - 1);
    const k1 = Math.min(n - 1, Math.ceil(wBot / GAP) + 1);

    // braces, running aft from the yardarms out of the frame
    for (let k = k0; k <= k1; k++) {
      const y = sy(k * GAP);
      rope(brace(y, 1), 0.5, 1.3);
      rope(brace(y, -1), 0.5, 1.3);
    }

    // the mast, thickening from the masthead down towards the deck, with its iron hoops
    const mw0 = sw * 0.056;
    const mw1 = sw * 0.03;
    const wAt = (wy: number) => lerp(mw1, mw0, clamp((wy - headW) / (deckW - headW)));
    if (headW < wBot && mBot > wTop) {
      const y0 = Math.max(headW, wTop);
      const y1 = Math.min(mBot, wBot);
      for (let wy = y0; wy < y1; wy += 90) {
        const wb = Math.min(y1, wy + 92);
        const wa = wAt(wy);
        const wbw = wAt(wb);
        ctx.fillStyle = wood(mastX - wbw / 2, mastX + wbw / 2);
        ctx.beginPath();
        ctx.moveTo(mastX - wa / 2, sy(wy));
        ctx.lineTo(mastX + wa / 2, sy(wy));
        ctx.lineTo(mastX + wbw / 2, sy(wb));
        ctx.lineTo(mastX - wbw / 2, sy(wb));
        ctx.fill();
      }
      for (let wy = topW + GAP * 0.3; wy < mBot; wy += GAP * 0.5) {
        if (wy < wTop || wy > wBot) continue;
        const w = wAt(wy) + 3;
        ctx.fillStyle = '#1a100a';
        ctx.fillRect(mastX - w / 2, sy(wy) - 3, w, 6);
        ctx.fillStyle = 'rgba(220, 189, 126, 0.35)';
        ctx.fillRect(mastX - w / 2, sy(wy) - 3, w, 1);
      }
      // the foot of the mast melts away: no deck, no rail, only the dark
      if (fadeW0 < wBot) {
        const a = sy(fadeW0);
        const b = sy(mBot);
        const g = ctx.createLinearGradient(0, a, 0, b);
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(0.35, 'rgba(0, 0, 0, 0.3)');
        g.addColorStop(0.7, 'rgba(0, 0, 0, 0.78)');
        g.addColorStop(1, '#000');
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = g;
        const w = mw0 + 12;
        ctx.fillRect(mastX - w / 2, a, w, b - a + 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // the top: a round platform with its rail, the masthead above it, and the long pennant in the wind
    if (headW - 80 < wBot && topW + 120 > wTop) {
      const y = sy(topW);
      const tw0 = sw * 0.36;
      const tw1 = sw * 0.24;
      for (const side of [-1, 1]) rope([mastX + (side * tw1) / 2, y + 26, mastX + side * mw1 * 0.6, y + 90], 0.7, 1.2);
      ctx.fillStyle = 'rgba(220, 189, 126, 0.5)';
      ctx.strokeStyle = 'rgba(214, 186, 138, 0.7)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(mastX - tw0 / 2 + 4, y - 22);
      ctx.lineTo(mastX + tw0 / 2 - 4, y - 22);
      for (let k = 0; k <= 8; k++) {
        const x = mastX - tw0 / 2 + 4 + ((tw0 - 8) * k) / 8;
        ctx.moveTo(x, y - 22);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      const g = ctx.createLinearGradient(0, y, 0, y + 26);
      g.addColorStop(0, '#c08a56');
      g.addColorStop(0.45, '#7a4c28');
      g.addColorStop(1, '#22130a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(mastX - tw0 / 2, y);
      ctx.lineTo(mastX + tw0 / 2, y);
      ctx.lineTo(mastX + tw1 / 2, y + 26);
      ctx.lineTo(mastX - tw1 / 2, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(246, 229, 184, 0.35)';
      ctx.fillRect(mastX - tw0 / 2, y, tw0, 1.2);
      // the truck at the masthead, a small gilt cap
      const hy = sy(headW);
      ctx.fillStyle = '#d7b26c';
      ctx.beginPath();
      ctx.ellipse(mastX, hy - 4, mw1 * 0.75, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // the pennant, swallow-tailed, streaming to the right
      const Lp = sw * (narrow.matches ? 0.75 : 0.95);
      const N = 28;
      const top: [number, number][] = [];
      const bot: [number, number][] = [];
      for (let j = 0; j <= N; j++) {
        const u = j / N;
        const x = mastX + u * Lp;
        const yc = hy + 12 + u * 14 + Math.sin(u * 7 - t * 3.2) * (3 + 15 * u);
        const w = lerp(22, 7, u);
        top.push([x, yc - w / 2]);
        bot.push([x, yc + w / 2]);
      }
      const end = top[N];
      const endB = bot[N];
      const notch: [number, number] = [end[0] - 20, (end[1] + endB[1]) / 2];
      const pg = ctx.createLinearGradient(mastX, 0, mastX + Lp, 0);
      pg.addColorStop(0, '#c8764e');
      pg.addColorStop(1, '#8f4628');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(top[0][0], top[0][1]);
      top.forEach(([x, y2]) => ctx.lineTo(x, y2));
      ctx.lineTo(notch[0], notch[1]);
      for (let j = N; j >= 0; j--) ctx.lineTo(bot[j][0], bot[j][1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 189, 126, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // yards and sails, from the lowest up, so each yard's lifts disappear behind the sail above it
    for (let k = k1; k >= k0; k--) {
      const wy = k * GAP;
      const y = sy(wy);
      const f = clamp(fill[k], 0, 1.2);
      // lifts from the mast to the yardarms
      const liftY = k === 0 ? sy(topW) + 26 : y - 0.4 * GAP;
      rope([mastX - wAt(wy - 0.4 * GAP) * 0.4, liftY, mastX - L / 2 + 4, y - 3], 0.7, 1.2);
      rope([mastX + wAt(wy - 0.4 * GAP) * 0.4, liftY, mastX + L / 2 - 4, y - 3], 0.7, 1.2);
      // the yard: a tapering spar, lit from above
      const yt0 = sw * 0.024;
      const yt1 = sw * 0.012;
      const yg = ctx.createLinearGradient(0, y - yt0 / 2, 0, y + yt0 / 2);
      yg.addColorStop(0, '#c99260');
      yg.addColorStop(0.45, '#7a4c28');
      yg.addColorStop(1, '#22130a');
      ctx.fillStyle = yg;
      ctx.beginPath();
      ctx.moveTo(mastX - L / 2, y - yt1 / 2);
      ctx.quadraticCurveTo(mastX, y - yt0 / 2 - 1, mastX + L / 2, y - yt1 / 2);
      ctx.lineTo(mastX + L / 2, y + yt1 / 2);
      ctx.quadraticCurveTo(mastX, y + yt0 / 2 + 1, mastX - L / 2, y + yt1 / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1a100a';
      ctx.fillRect(mastX - L / 2 - 2, y - yt1 / 2 - 1, 4, yt1 + 2);
      ctx.fillRect(mastX + L / 2 - 2, y - yt1 / 2 - 1, 4, yt1 + 2);
      // the sail, if any of it is on screen
      const sailVisible = wy + sh * 1.2 > wTop && wy < wBot;
      let cl: [number, number][] = [
        [-sw / 2, sh],
        [sw / 2, sh],
      ];
      if (sailVisible) {
        const sp = renderSail(k, t);
        ctx.drawImage(fin, 0, 0, fin.width, fin.height, mastX - IW / 2, y - padT - 1, IW, IH);
        cl = clews(sp);
        // robands lashing the head to the yard
        ctx.strokeStyle = ROPE;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        const hw = sw * 0.45;
        for (let x = -hw + 10; x <= hw - 10; x += Math.max(14, sw / 26)) {
          ctx.moveTo(mastX + x, y - yt0 * 0.45);
          ctx.lineTo(mastX + x + 1, y + 5);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        // the parrel round the mast
        ctx.fillStyle = '#1a100a';
        ctx.fillRect(mastX - wAt(wy) / 2 - 2, y - yt0 / 2 - 2, wAt(wy) + 4, yt0 + 4);
      }
      // sheets from the clews down to the yardarms below, taut when full; the lowest sail's run on towards a
      // deck that is never shown, fading out on the way
      const sagAmt = 6 + 36 * (1 - Math.min(1, f));
      const lowest = k === n - 1;
      cl.forEach(([cx, cy], side) => {
        const sx = mastX + cx;
        const syy = y + cy;
        const dir = side ? 1 : -1;
        const tx = lowest ? mastX + dir * sw * 0.66 : mastX + (dir * L) / 2;
        const ty = lowest ? syy + GAP * 0.75 : y + GAP;
        if (lowest) {
          const g = ctx.createLinearGradient(0, syy, 0, ty);
          g.addColorStop(0, ROPE);
          g.addColorStop(0.75, 'rgba(214, 186, 138, 0)');
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx, syy);
          ctx.quadraticCurveTo((sx + tx) / 2, (syy + ty) / 2 + sagAmt, tx, ty);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else rope(sag(sx, syy, tx, ty, sagAmt), 0.8, 1.4);
        if (sailVisible) {
          ctx.strokeStyle = '#a7834c';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sx, syy, 3.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
    }

    // gusts: thin pale streaks sweeping across the sail the wind has just caught
    const now = performance.now();
    streaks = streaks.filter((s) => now < s.t0 + s.dur);
    ctx.lineWidth = 1.3;
    for (const s of streaks) {
      const p = (now - s.t0) / s.dur;
      if (p < 0) continue;
      const a = Math.sin(Math.PI * p) * 0.4;
      const x = mastX + (s.x0 + p * 2.3) * sw * 0.6;
      const y = sy(s.wy);
      const g = ctx.createLinearGradient(x - s.len, 0, x, 0);
      g.addColorStop(0, 'rgba(246, 240, 226, 0)');
      g.addColorStop(1, `rgba(246, 240, 226, ${a.toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - s.len, y + s.bend);
      ctx.quadraticCurveTo(x - s.len / 2, y - s.bend, x, y);
      ctx.stroke();
    }
    ctx.restore();

    // the cartouche hangs from the brace of the full sail's yard by two cords
    if (ringPts.length === 2) {
      const cos = Math.cos(roll);
      const sin = Math.sin(roll);
      const rot = (x: number, y: number) => [px + (x - px) * cos - (y - py) * sin, py + (x - px) * sin + (y - py) * cos];
      for (let k = 0; k < n; k++) {
        const a = clamp(fill[k]);
        if (a < 0.02) continue;
        const y = sy(k * GAP);
        const [x0, y0, cxp, cyp, x1, y1] = brace(y, 1);
        for (const r of ringPts) {
          const ty = r.y + signShift;
          const u = clamp((r.x - x0) / (x1 - x0));
          const bx = (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * cxp + u * u * x1;
          const by = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * cyp + u * u * y1;
          const [rx, ry] = rot(bx, by);
          const al = a * clamp((ty - ry - 6) / 40);
          if (al < 0.02) continue;
          rope(sag(rx, ry, r.x, ty, 3), al * 0.9, 1.5);
          ctx.globalAlpha = al;
          ctx.fillStyle = '#a7834c';
          ctx.beginPath();
          ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }

    // the hands over the sails follow them
    hits.forEach((h, k) => {
      const top = sy(k * GAP) - 6;
      const on = top < H && top + sh * 1.12 > 0;
      h.classList.toggle('is-on', on);
      if (on) h.style.transform = `translate3d(${(mastX - sw * 0.58).toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
    });
  };

  /* ---------- the loop ---------- */
  let last = 0;
  const frame = (now: number) => {
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
    last = now;
    if (!W) measure();
    if (!W) return;
    if (reduced) {
      // still: everything goes straight to its place
      camBase = current;
      fill.forEach((_, k) => {
        fill[k] = k === current ? 1 : 0;
        vel[k] = 0;
      });
      cam = camBase * GAP;
      render();
      return;
    }
    time += dt;
    follow.step(now);
    if (camTw) {
      const p = clamp((now - camTw.t0) / camTw.dur);
      camBase = camTw.from + (camTw.to - camTw.from) * easeInOut(p);
      if (p >= 1) camTw = null;
    }
    extra += (extraOf() - extra) * (1 - Math.exp(-dt * 5));
    cam = (camBase + extra) * GAP;
    // the cartouche moves with the scene at the ends of the descent, so it stays hung from its yard
    const shift = pinned() ? -extra * GAP : 0;
    if (Math.abs(shift - signShift) > 0.05) {
      signShift = shift;
      sign.style.transform = Math.abs(shift) > 0.05 ? `translate3d(0, ${shift.toFixed(1)}px, 0)` : '';
    }
    // the wind takes the sail as the camera arrives at it, and lets the others go
    for (let k = 0; k < n; k++) {
      const want = k === current && Math.abs(camBase - current) < 0.32 ? 1 : 0;
      if (want && !aim[k]) gust(k, 7, now);
      aim[k] = want;
    }
    if (aim[current] && fill[current] > 0.9 && now > nextGust) {
      if (nextGust) {
        vel[current] += 0.75;
        gust(current, 3, now);
      }
      nextGust = now + 5000 + Math.random() * 4000;
    }
    for (let sub = 0; sub < 4; sub++) {
      const h = dt / 4;
      for (let k = 0; k < n; k++) {
        const on = aim[k] === 1;
        const K = on ? 36 : 15;
        const c = 2 * Math.sqrt(K) * (on ? 0.5 : 1);
        vel[k] += (K * (aim[k] - fill[k]) - c * vel[k]) * h;
        fill[k] = Math.max(0, fill[k] + vel[k] * h);
      }
    }
    render();
  };

  const loop = loopNear(track, frame, () => (last = 0));

  select(0);
  measure();
  frame(performance.now());
  remeasure([view, cart, tabRow], () => {
    measure();
    fadeTabs();
    if (!loop.running()) frame(performance.now());
  });
  fadeTabs();
  // keep the hold logic honest when the layout switches between phone and wide
  narrow.addEventListener('change', () => {
    follow.release();
    panelBox.style.height = '';
    measure();
    fadeTabs();
  });
}
