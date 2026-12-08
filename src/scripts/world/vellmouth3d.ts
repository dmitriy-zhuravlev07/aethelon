import { reduced } from '../core';
import { mulberry32 } from '../rand';

/**
 * Vellmouth as a cutaway block you can turn: two cliffs with the bottomless Vell between them,
 * the tiers of the city on platforms and ledges, a bridge with the Hanging Market slung beneath it,
 * the Great Hoist, mine galleries in the walls and the glow of od far below.
 * Drawn in SVG with a small hand-made projection (yaw by drag, fixed pitch), painter-sorted faces.
 */

type V = [number, number, number];
type Face = { pts: V[]; cls: string; n: V; strata?: boolean };
type Line = { pts: V[]; cls: string };

const NS = 'http://www.w3.org/2000/svg';
const mk = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

/** where each place sits in the block: x across, y up, z into the screen */
const PLACES: Record<string, V> = {
  crown: [-0.6, 0.56, 0.02],
  cathedral: [0.53, 0.5, -0.34],
  lantern: [-0.2, 0.16, 0.12],
  brass: [0.2, 0.06, 0.2],
  market: [0.01, -0.06, 0.35],
  hoist: [0.06, 0.62, -0.26],
  sump: [-0.19, -0.36, 0.02],
  deepings: [0.3, -0.66, -0.16],
};
// the order the story goes down through the city
const ROUTE = ['crown', 'lantern', 'market', 'hoist', 'sump', 'deepings'];

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cls: string, strata = false): Face[] => [
  { pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], cls: `${cls} f-top`, n: [0, 1, 0] },
  { pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], cls: `${cls} f-side`, n: [0, 0, 1], strata },
  { pts: [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], cls: `${cls} f-side`, n: [0, 0, -1], strata },
  { pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], cls: `${cls} f-end`, n: [-1, 0, 0], strata },
  { pts: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], cls: `${cls} f-end`, n: [1, 0, 0], strata },
];

export function initVellmouth(root: HTMLElement, onPick: (id: string) => void) {
  const svg = root.querySelector<SVGSVGElement>('[data-v3d]')!;
  const pinLayer = root.querySelector<HTMLElement>('[data-v3d-pins]')!;
  const pins = new Map([...pinLayer.querySelectorAll<HTMLElement>('[data-place]')].map((p) => [p.dataset.place!, p]));

  const rnd = mulberry32(7);
  const faces: Face[] = [];
  const lines: Line[] = [];
  const lights: V[] = [];

  // the two cliffs; the Vell between them has no bottom
  const rock: Face[] = [...box(-1, -0.3, -0.95, 0.32, -0.6, 0.6, 'rock', true), ...box(0.3, 1, -0.95, 0.32, -0.6, 0.6, 'rock', true)];
  // Crown Platform raised on columns above the left rim
  faces.push(...box(-0.9, -0.34, 0.5, 0.54, -0.34, 0.34, 'plate plate--crown'));
  for (const [cx, cz] of [[-0.84, -0.28], [-0.4, -0.28], [-0.84, 0.28], [-0.4, 0.28]]) lines.push({ pts: [[cx, 0.32, cz], [cx, 0.5, cz]], cls: 'l-iron' });
  // three buildings on the square
  faces.push(...box(-0.78, -0.62, 0.54, 0.66, -0.26, -0.1, 'house'), ...box(-0.52, -0.38, 0.54, 0.62, -0.26, -0.12, 'house'), ...box(-0.7, -0.5, 0.54, 0.6, 0.12, 0.28, 'house'));
  // cathedral on the right rim with its spire
  faces.push(...box(0.44, 0.62, 0.32, 0.44, -0.44, -0.24, 'house'));
  faces.push({ pts: [[0.48, 0.44, -0.38], [0.58, 0.44, -0.38], [0.53, 0.62, -0.34]], cls: 'house f-side', n: [0, 0.3, -1] });
  faces.push({ pts: [[0.58, 0.44, -0.38], [0.58, 0.44, -0.3], [0.53, 0.62, -0.34]], cls: 'house f-end', n: [1, 0.3, 0] }, { pts: [[0.48, 0.44, -0.3], [0.58, 0.44, -0.3], [0.53, 0.62, -0.34]], cls: 'house f-side', n: [0, 0.3, 1] }, { pts: [[0.48, 0.44, -0.38], [0.48, 0.44, -0.3], [0.53, 0.62, -0.34]], cls: 'house f-end', n: [-1, 0.3, 0] });
  // ledges cut into the walls: Lantern Row, the Brassworks, the Sump
  faces.push(...box(-0.3, -0.12, 0.12, 0.15, -0.2, 0.4, 'plate'));
  faces.push(...box(0.12, 0.3, 0.02, 0.05, -0.12, 0.44, 'plate'));
  faces.push(...box(-0.3, -0.1, -0.4, -0.37, -0.3, 0.34, 'plate plate--sump'));
  // chimneys on the Brassworks
  for (const cx of [0.16, 0.22, 0.27]) faces.push(...box(cx, cx + 0.022, 0.05, 0.2, 0.32, 0.342, 'house'));
  // the bridge across the Vell, the Hanging Market slung under it on chains
  faces.push(...box(-0.3, 0.3, 0.28, 0.31, 0.3, 0.4, 'plate'));
  faces.push(...box(-0.1, 0.12, -0.1, -0.06, 0.28, 0.42, 'plate plate--market'));
  for (const cx of [-0.08, 0.1]) for (const cz of [0.3, 0.4]) lines.push({ pts: [[cx, 0.28, cz], [cx, -0.06, cz]], cls: 'l-chain' });
  // the Great Hoist: a lattice tower in the chasm
  faces.push(...box(0.02, 0.1, -0.78, 0.66, -0.3, -0.22, 'hoist'));
  for (let y = -0.75; y < 0.62; y += 0.09) lines.push({ pts: [[0.02, y, -0.22], [0.1, y + 0.09, -0.22]], cls: 'l-iron' });
  // galleries in the right wall: the Deepings
  for (let i = 0; i < 4; i++) {
    const zc = -0.42 + i * 0.26;
    const yc = -0.72 + (i % 2) * 0.1;
    const arch: V[] = [];
    for (let a = 0; a <= 12; a++) {
      const t = Math.PI * (a / 12);
      arch.push([0.3, yc + Math.sin(t) * 0.07, zc + Math.cos(t) * 0.06]);
    }
    lines.push({ pts: [[0.3, yc, zc + 0.06], ...arch, [0.3, yc, zc - 0.06]], cls: 'l-gallery' });
  }
  // the city itself: rows of houses on the cliff tops and the ledges, chimneys here and there
  const houses = (x0: number, x1: number, y: number, z0: number, z1: number, rows: number, tall = 0.07) => {
    for (let r = 0; r < rows; r++) {
      const zc = z0 + ((r + 0.5) * (z1 - z0)) / rows;
      let x = x0;
      while (x < x1 - 0.03) {
        const w = 0.035 + rnd() * 0.04;
        const h = 0.025 + rnd() * tall;
        const d = Math.min(0.07, ((z1 - z0) / rows) * 0.7);
        faces.push(...box(x, Math.min(x + w, x1), y, y + h, zc - d / 2, zc + d / 2, 'house'));
        if (rnd() < 0.25) faces.push(...box(x + w * 0.6, x + w * 0.6 + 0.012, y + h, y + h + 0.05, zc - 0.006, zc + 0.006, 'house'));
        x += w + 0.008 + rnd() * 0.02;
      }
    }
  };
  houses(-0.98, -0.36, 0.32, 0.36, 0.58, 2);
  houses(-0.98, -0.92, 0.32, -0.56, 0.3, 3);
  houses(0.66, 0.98, 0.32, -0.56, 0.0, 3);
  houses(0.34, 0.98, 0.32, 0.08, 0.58, 3);
  houses(-0.29, -0.13, 0.15, 0.05, 0.38, 2, 0.05);
  houses(-0.29, -0.11, -0.37, -0.28, 0.32, 3, 0.045);
  // lit windows on every inhabited surface
  const scatter = (x0: number, x1: number, y: number, z0: number, z1: number, n: number) => {
    for (let i = 0; i < n; i++) lights.push([x0 + rnd() * (x1 - x0), y, z0 + rnd() * (z1 - z0)]);
  };
  scatter(-0.88, -0.36, 0.55, -0.3, 0.3, 14);
  scatter(-0.29, -0.13, 0.16, -0.18, 0.38, 10);
  scatter(0.13, 0.29, 0.06, -0.1, 0.42, 10);
  scatter(-0.29, -0.11, -0.36, -0.28, 0.32, 12);
  scatter(-0.95, -0.35, 0.33, -0.55, 0.55, 18);
  scatter(0.35, 0.95, 0.33, -0.55, 0.55, 16);
  scatter(-0.08, 0.1, -0.05, 0.3, 0.4, 6);

  // static SVG scaffold
  const defs = mk('defs');
  const glow = mk('radialGradient', { id: 'v3d-od' });
  glow.appendChild(mk('stop', { offset: 0, 'stop-color': '#ffb25e', 'stop-opacity': 0.75 }));
  glow.appendChild(mk('stop', { offset: 1, 'stop-color': '#e39445', 'stop-opacity': 0 }));
  const smoke = mk('radialGradient', { id: 'v3d-smoke' });
  smoke.appendChild(mk('stop', { offset: 0, 'stop-color': '#a89c8c', 'stop-opacity': 0.22 }));
  smoke.appendChild(mk('stop', { offset: 1, 'stop-color': '#a89c8c', 'stop-opacity': 0 }));
  defs.append(glow, smoke);
  const gScene = mk('g');
  const gRoute = mk('g', { class: 'route' });
  const gSmoke = mk('g', { class: 'smoke' });
  svg.append(defs, gScene, gRoute, gSmoke);

  let W = 0;
  let H = 0;
  let yaw = -0.5;
  let target = -0.5;
  const pitch = 0.5;
  let zoom = 1;
  let zoomTarget = 1;
  let t0 = performance.now();
  let dragging = false;
  let idle = true;

  const project = ([x, y, z]: V) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const x1 = x * c - z * s;
    const z1 = x * s + z * c;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y2 = y * cp - z1 * sp;
    const d = y * sp + z1 * cp;
    const k = Math.min(W, H * 1.3) * (W < 600 ? 0.46 : 0.34) * zoom;
    return { x: W / 2 + x1 * k, y: H * 0.47 - y2 * k, d };
  };

  const pathOf = (pts: V[], close = true) => {
    const p = pts.map(project);
    return p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ') + (close ? 'Z' : '');
  };

  const smokeBits = Array.from({ length: 9 }, () => ({ x: rnd() * 2 - 1, y: 0.6 + rnd() * 0.35, z: rnd() * 1.2 - 0.6, r: 0.16 + rnd() * 0.18, v: 0.0006 + rnd() * 0.0008 }));

  /* every element is made once; a frame only moves them (and puts them in painter's order again when it changes) */
  type Slot = { f: Face; el: SVGPathElement; strata: { el: SVGPathElement; y: number }[] };
  const slot = (f: Face): Slot => {
    const strata: Slot['strata'] = [];
    if (f.strata) {
      // rock strata: a few level lines across the face
      const ys = f.pts.map((q) => q[1]);
      const yMin = Math.min(...ys);
      const yMax = Math.max(...ys);
      for (let y = yMin + 0.07; y < yMax - 0.02; y += 0.085) strata.push({ el: mk('path', { class: 'strata' }), y });
    }
    return { f, el: mk('path', { class: f.cls }), strata };
  };
  const rockSlots = rock.map(slot);
  const faceSlots = faces.map(slot);
  const glowEl = mk('ellipse', { fill: 'url(#v3d-od)', class: 'od-glow' });
  const lineEls = lines.map((l) => mk('path', { class: l.cls }));
  const lightEls = lights.map(() => mk('circle', { class: 'win' }));
  const routeEl = mk('path', { class: 'route__line' });
  gRoute.appendChild(routeEl);
  const smokeEls = smokeBits.map(() => mk('ellipse', { fill: 'url(#v3d-smoke)' }));
  gSmoke.append(...smokeEls);
  let order: Element[] = [];

  let last = '';
  let box0 = '';
  const draw = () => {
    W = svg.clientWidth;
    H = svg.clientHeight;
    const key = `${W}|${H}|${yaw.toFixed(4)}|${zoom.toFixed(3)}`;
    const still = key === last;
    last = key;
    const vb = `0 0 ${W} ${H}`;
    if (vb !== box0) {
      svg.setAttribute('viewBox', vb);
      box0 = vb;
    }
    if (still) {
      drawSmoke();
      return;
    }

    // od glow far below, in the throat of the chasm
    const floor = project([0, -0.95, 0]);
    const k = Math.min(W, H * 1.3) * (W < 600 ? 0.46 : 0.34) * zoom;
    glowEl.setAttribute('cx', String(floor.x));
    glowEl.setAttribute('cy', String(floor.y));
    glowEl.setAttribute('rx', String(k * 0.34));
    glowEl.setAttribute('ry', String(k * 0.22));
    const next: Element[] = [glowEl];

    // painter's order: farthest first, cull faces turned away
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const facing = (n: V) => n[1] * Math.sin(pitch) + (n[0] * sn + n[2] * c) * Math.cos(pitch) > 0.001;
    const sorted = (list: Slot[]) =>
      list
        .filter((s) => facing(s.f.n))
        .map((s) => {
          const p = s.f.pts.map(project);
          return { s, p, d: p.reduce((a, q) => a + q.d, 0) / p.length };
        })
        .sort((a, b) => a.d - b.d);
    // the walls of the chasm are the backdrop: everything else hangs in front of them
    for (const o of [...sorted(rockSlots), ...sorted(faceSlots)]) {
      o.s.el.setAttribute('d', o.p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ') + 'Z');
      next.push(o.s.el);
      if (o.s.strata.length) {
        const [a, b, c2, d2] = o.s.f.pts;
        for (const st of o.s.strata) {
          const y = st.y;
          const lerp = (p: V, q: V): V => {
            const tt = (y - p[1]) / (q[1] - p[1] || 1);
            return [p[0] + (q[0] - p[0]) * tt, y, p[2] + (q[2] - p[2]) * tt];
          };
          // the two vertical edges of an axis-aligned face
          const e1 = a[1] !== b[1] ? lerp(a, b) : lerp(a, d2);
          const e2 = c2[1] !== d2[1] ? lerp(d2, c2) : lerp(b, c2);
          st.el.setAttribute('d', pathOf([e1, e2], false));
          next.push(st.el);
        }
      }
    }
    lines.forEach((l, i) => {
      lineEls[i].setAttribute('d', pathOf(l.pts, false));
      next.push(lineEls[i]);
    });
    lights.forEach((v, i) => {
      const q = project(v);
      const el = lightEls[i];
      el.setAttribute('cx', q.x.toFixed(1));
      el.setAttribute('cy', q.y.toFixed(1));
      el.setAttribute('r', String(1.3 * zoom));
      next.push(el);
    });
    // the DOM is touched only when a face turns away or towards us, or two of them change places
    if (next.length !== order.length || next.some((el, i) => el !== order[i])) {
      gScene.replaceChildren(...next);
      order = next;
    }

    // the route of the story, a dashed thread through the city
    const rp = ROUTE.map((id) => project(PLACES[id]));
    let d = `M${rp[0].x} ${rp[0].y}`;
    for (let i = 1; i < rp.length; i++) {
      const a = rp[i - 1];
      const b = rp[i];
      d += ` Q${((a.x + b.x) / 2 + (b.y - a.y) * 0.15).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    routeEl.setAttribute('d', d);

    drawSmoke();

    // pins follow their places
    pins.forEach((el, id) => {
      const q = project(PLACES[id]);
      el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
      el.style.zIndex = String(Math.round(1000 + q.d * 100));
    });
  };

  const drawSmoke = () => {
    const k = Math.min(W, H * 1.3) * (W < 600 ? 0.46 : 0.34) * zoom;
    smokeBits.forEach((s, i) => {
      if (!reduced) s.x += s.v * 16;
      if (s.x > 1.3) s.x = -1.3;
      const q = project([s.x, s.y, s.z]);
      const el = smokeEls[i];
      el.setAttribute('cx', String(q.x));
      el.setAttribute('cy', String(q.y));
      el.setAttribute('rx', String(s.r * k * 1.6));
      el.setAttribute('ry', String(s.r * k * 0.6));
    });
  };

  // turning: drag, arrow keys, a slow sway when left alone, and two zoom buttons
  const turn = (to: number) => {
    target = Math.max(-1.25, Math.min(1.25, to));
    svg.setAttribute('aria-valuenow', String(Math.round((target * 180) / Math.PI)));
  };
  let lastX = 0;
  svg.addEventListener('pointerdown', (e) => {
    dragging = true;
    idle = false;
    lastX = e.clientX;
    svg.setPointerCapture(e.pointerId);
    root.classList.add('is-dragging');
  });
  svg.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    turn(target + (e.clientX - lastX) * 0.006);
    lastX = e.clientX;
  });
  const end = () => {
    dragging = false;
    root.classList.remove('is-dragging');
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', (e) => {
    const step: Record<string, number> = { ArrowRight: 0.15, ArrowUp: 0.15, ArrowLeft: -0.15, ArrowDown: -0.15 };
    if (e.key in step) turn(target + step[e.key]);
    else if (e.key === 'Home') turn(-1.25);
    else if (e.key === 'End') turn(1.25);
    else return;
    e.preventDefault();
    idle = false;
    kick();
  });
  root.querySelector('[data-zoom-in]')?.addEventListener('click', () => {
    zoomTarget = Math.min(1.6, zoomTarget + 0.2);
    kick();
  });
  root.querySelector('[data-zoom-out]')?.addEventListener('click', () => {
    zoomTarget = Math.max(0.8, zoomTarget - 0.2);
    kick();
  });
  pins.forEach((el, id) => el.addEventListener('click', () => onPick(id)));

  /* the loop runs only while the map is on screen */
  let visible = false;
  let raf = 0;
  const tick = (now: number) => {
    raf = 0;
    if (!visible) return;
    raf = requestAnimationFrame(tick);
    if (idle && !reduced) target = -0.5 + Math.sin((now - t0) / 5200) * 0.35;
    yaw += (target - yaw) * 0.08;
    zoom += (zoomTarget - zoom) * 0.12;
    draw();
  };
  function kick() {
    if (!raf && visible) raf = requestAnimationFrame(tick);
  }
  new IntersectionObserver((en) => {
    visible = en[en.length - 1].isIntersecting;
    kick();
  }).observe(svg);
  draw();
}
