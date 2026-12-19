import {
  gsap,
  ScrollTrigger,
  getLenis,
  reduced,
  finePointer,
  clamp,
  lerp,
  range,
  easeInOutCubic,
  easeOutCubic,
  mulberry32,
  hexToRgb,
} from '../core';
import { createSphere } from './sphere-gl';
import { onReveal } from '../preloader';

/**
 * Hero: the sphere of Aethelon cracks under scroll and breaks along five seams.
 * Each piece is a real 3D card: its front is the slice of the sphere, its back is a crystal
 * with the world painted in it. The pieces burst out, tumble towards their place in the arc
 * and turn over. Scroll progress p (0..1) drives everything, so scrolling up rebuilds the sphere.
 */

type Pt = [number, number];

function centroid(poly: Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  a *= 0.5;
  return [cx / (6 * a), cy / (6 * a)];
}

/** A fracture line: few straight segments with small kinks, like broken glass. */
function fracture(a: Pt, b: Pt, steps: number, amp: number, rnd: () => number): Pt[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  const pts: Pt[] = [a];
  for (let i = 1; i < steps; i++) {
    const t = i / steps + (rnd() - 0.5) * (0.4 / steps);
    const off = (rnd() - 0.5) * 2 * amp;
    pts.push([a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]);
  }
  pts.push(b);
  return pts;
}

/** A clean crystal: pointed top and bottom, straight sides; each one slightly different. */
function crystal(w: number, h: number, seed: number): Pt[] {
  const r = mulberry32(seed);
  const j = () => r() - 0.5;
  return [
    [w * (0.5 + j() * 0.16), 0],
    [w, h * (0.15 + j() * 0.06)],
    [w, h * (0.84 + j() * 0.05)],
    [w * (0.5 + j() * 0.16), h],
    [0, h * (0.86 + j() * 0.05)],
    [0, h * (0.14 + j() * 0.06)],
  ];
}
function inset(poly: Pt[], d: number): Pt[] {
  const c = centroid(poly);
  return poly.map(([x, y]) => {
    const vx = x - c[0];
    const vy = y - c[1];
    const l = Math.hypot(vx, vy) || 1;
    return [x - (vx / l) * d, y - (vy / l) * d];
  });
}
const pts2str = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
const pts2clip = (pts: Pt[]) => `polygon(${pts.map((p) => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`;

/* ── crack pattern (unit sphere, fixed seed) ──────────────── */

const J: Pt = [-0.07, 0.06];
const rndCrack = mulberry32(1515);
const rimAngles = Array.from({ length: 5 }, (_, k) => -Math.PI / 2 + (k * 2 * Math.PI) / 5 + (rndCrack() - 0.5) * 0.3);
const cracks: Pt[][] = rimAngles.map((a) => fracture(J, [Math.cos(a) * 1.03, Math.sin(a) * 1.03], 4, 0.07, rndCrack));
const branches: Pt[][] = cracks.slice(0, 4).map((c, k) => {
  const from = c[1 + (k % 2)];
  const ang = Math.atan2(from[1] - J[1], from[0] - J[0]) + (k % 2 ? 0.75 : -0.75);
  const len = 0.14 + rndCrack() * 0.1;
  return fracture(from, [from[0] + Math.cos(ang) * len, from[1] + Math.sin(ang) * len], 2, 0.02, rndCrack);
});
const wedgesUnit: Pt[][] = rimAngles.map((a0, k) => {
  const a1 = k === 4 ? rimAngles[0] + Math.PI * 2 : rimAngles[k + 1];
  const poly: Pt[] = [...cracks[k]];
  const steps = Math.ceil((a1 - a0) / 0.06);
  for (let s = 1; s < steps; s++) {
    const a = a0 + ((a1 - a0) * s) / steps;
    poly.push([Math.cos(a) * 1.03, Math.sin(a) * 1.03]);
  }
  poly.push(...[...cracks[(k + 1) % 5]].reverse().slice(0, -1));
  return poly;
});
const wedgeCentroids = wedgesUnit.map(centroid);

/* ── main ─────────────────────────────────────────────────── */

export function initHero(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.hero__stage')!;
  const word = root.querySelector<HTMLElement>('.hero__word')!;
  const letters = [...word.querySelectorAll<HTMLElement>('.hero__ch')];
  const lettersInner = [...word.querySelectorAll<HTMLElement>('.hero__chi')];
  const sphereEl = root.querySelector<HTMLElement>('.hero__sphere')!;
  const glCanvas = root.querySelector<HTMLCanvasElement>('.hero__gl')!;
  const crackSvg = root.querySelector<SVGSVGElement>('.hero__cracks')!;
  const halo = root.querySelector<HTMLElement>('.hero__halo')!;
  const core = root.querySelector<HTMLElement>('.hero__core')!;
  const circle = root.querySelector<HTMLElement>('.mcircle')!;
  const fxCanvas = root.querySelector<HTMLCanvasElement>('.hero__fx')!;
  const group = root.querySelector<HTMLElement>('.hero__shards')!;
  const hint = root.querySelector<HTMLElement>('.hero__hint')!;
  const shardEls = [...root.querySelectorAll<HTMLAnchorElement>('.shard')];

  // touch screens (phones, tablets) get a lighter sphere: one octave of noise less and fewer pixels;
  // the veins are soft light, the difference does not show at that size
  const lite = !finePointer;
  root.classList.toggle('hero--flat', lite && !reduced);
  const sphere = createSphere(glCanvas, lite);
  const fx = fxCanvas.getContext('2d')!;

  const shards = shardEls.map((el, i) => ({
    el,
    front: el.querySelector<HTMLElement>('.shard__front')!,
    crystal: el.querySelector<HTMLElement>('.shard__crystal')!,
    slice: el.querySelector<HTMLCanvasElement>('.shard__slice')!,
    sliceCtx: el.querySelector<HTMLCanvasElement>('.shard__slice')!.getContext('2d')!,
    edge: el.querySelector<SVGPolygonElement>('.shard__edge polygon')!,
    img: el.querySelector<HTMLElement>('.shard__img')!,
    bezelOuter: el.querySelector<SVGPolygonElement>('.bezel-outer')!,
    bezelInner: el.querySelector<SVGPolygonElement>('.bezel-inner')!,
    facet: el.querySelector<SVGPathElement>('.bezel-facet')!,
    accent: el.dataset.accent ?? '#ffffff',
    slot: i,
    hover: 0,
    hoverTarget: 0,
    isBack: false,
    mx: 0,
    my: 0,
    mxT: 0,
    myT: 0,
  }));

  // leftmost piece of the sphere flies to the leftmost card
  const order = wedgeCentroids.map((c, k) => ({ k, x: c[0] })).sort((a, b) => a.x - b.x);
  const wedgeOfSlot: number[] = [];
  order.forEach((o, slot) => (wedgeOfSlot[slot] = o.k));

  /* crack paths */
  const NS = 'http://www.w3.org/2000/svg';
  const toD = (pts: Pt[]) => 'M' + pts.map((p) => `${p[0].toFixed(4)} ${p[1].toFixed(4)}`).join(' L');
  const mkPath = (pts: Pt[], cls: string) => {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', toD(pts));
    el.setAttribute('pathLength', '1');
    el.setAttribute('class', cls);
    crackSvg.appendChild(el);
    return el;
  };
  const crackPaths = cracks.map((c) => mkPath(c, 'crack'));
  const branchPaths = branches.map((b) => mkPath(b, 'crack crack--branch'));

  /* particles */
  const rndP = mulberry32(77);
  const palette = shards.map((s) => hexToRgb(s.accent)).concat([
    [246, 223, 168],
    [255, 248, 232],
    [255, 248, 232],
  ]);
  const burst = Array.from({ length: lite ? 100 : 170 }, () => ({
    a: rndP() * Math.PI * 2,
    s: 0.3 + rndP() ** 1.5 * 1.8,
    g: 0.2 + rndP() * 0.6,
    size: 0.6 + rndP() * 2,
    c: palette[Math.floor(rndP() * palette.length)],
    tw: rndP() * 6,
  }));

  /* ── layout ─────────────────────────────────────────────── */

  let W = 0;
  let H = 0;
  let dpr = 1;
  let mobile = false;
  const sc = { x: 0, y: 0, r: 0 };
  let baseY = 0;
  type Card = { x: number; y: number; z: number; w: number; h: number; rot: number };
  let cards: Card[] = [];

  const fitWord = () => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `500 100px ${getComputedStyle(word).fontFamily}`;
    const w100 = ctx.measureText(word.textContent?.trim() || 'Aethelon').width || 360;
    const k = mobile ? 0.84 : 0.72;
    word.style.fontSize = `${Math.min(((k * W) / w100) * 100, H * 0.36)}px`;
    word.style.top = `${H * (mobile ? 0.28 : 0.31)}px`;
  };

  const layout = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 1.75);
    mobile = W < 720;

    sc.r = mobile ? Math.min(W * 0.34, H * 0.2) : Math.min(W * 0.165, H * 0.24);
    sc.x = W / 2;
    baseY = H * 0.56;
    sc.y = baseY;

    const box = sc.r * 2;
    Object.assign(sphereEl.style, { width: `${box}px`, height: `${box}px`, left: `${sc.x - sc.r}px`, top: `${baseY - sc.r}px` });
    Object.assign(halo.style, { width: `${box * 2.4}px`, height: `${box * 2.4}px`, left: `${sc.x - box * 1.2}px`, top: `${baseY - box * 1.2}px` });
    const cd = sc.r * 2 * (mobile ? 1.6 : 1.75);
    Object.assign(circle.style, { width: `${cd}px`, height: `${cd}px`, left: `${sc.x - cd / 2}px`, top: `${baseY - cd / 2}px` });
    sphere.resize(box, dpr);
    crackSvg.style.setProperty('--sw', String(1.6 / sc.r));
    crackSvg.style.setProperty('--sw-b', String(1 / sc.r));
    fxCanvas.width = Math.round(W * dpr);
    fxCanvas.height = Math.round(H * dpr);

    cards = shards.map((_, i) => {
      const o = i - 2;
      if (mobile) {
        const w = Math.min(W * 0.25, H * 0.13);
        const h = w * 1.68;
        const top = i < 3;
        const col = top ? i - 1 : i === 3 ? -0.55 : 0.55;
        return {
          w,
          h,
          x: W / 2 + col * w * 1.14,
          y: H * 0.42 + (top ? (i === 1 ? -H * 0.02 : 0) : h + 58),
          z: top && i === 1 ? 30 : 0,
          rot: top ? (i - 1) * 2 : i === 3 ? -2 : 2,
        };
      }
      const w = Math.min(W * 0.145, H * 0.25);
      const h = Math.min(w * 1.85, H * 0.47);
      return {
        w,
        h,
        x: W / 2 + o * w * 1.22,
        y: H * 0.46 + Math.abs(o) * H * 0.065,
        z: (2 - Math.abs(o)) * 40,
        rot: o * 2,
      };
    });

    shards.forEach((s) => {
      const c = cards[s.slot];
      const k = wedgeOfSlot[s.slot];
      const cu = wedgeCentroids[k];
      s.el.style.width = `${c.w}px`;
      s.el.style.height = `${c.h}px`;
      s.el.style.zIndex = String(mobile ? 10 - s.slot : 10 - Math.abs(s.slot - 2));

      // front: the wedge of the sphere, drawn around the element centre
      const wedgeLocal: Pt[] = wedgesUnit[k].map(([x, y]) => [(x - cu[0]) * sc.r + c.w / 2, (y - cu[1]) * sc.r + c.h / 2]);
      s.front.style.clipPath = pts2clip(wedgeLocal);
      s.edge.setAttribute('points', pts2str(wedgeLocal));
      Object.assign(s.slice.style, {
        width: `${box}px`,
        height: `${box}px`,
        left: `${c.w / 2 - sc.r - cu[0] * sc.r}px`,
        top: `${c.h / 2 - sc.r - cu[1] * sc.r}px`,
      });
      s.slice.width = sphere.canvas.width;
      s.slice.height = sphere.canvas.height;

      // back: the crystal with a gold bezel and one facet catching light
      const cr = crystal(c.w, c.h, 40 + s.slot * 13);
      s.crystal.style.clipPath = pts2clip(cr);
      s.bezelOuter.setAttribute('points', pts2str(cr));
      s.bezelInner.setAttribute('points', pts2str(inset(cr, Math.max(7, c.w * 0.035))));
      const fx0 = (c.w * 0.5).toFixed(1);
      const fy0 = (c.h * 0.2).toFixed(1);
      s.facet.setAttribute(
        'd',
        `M${cr[0][0].toFixed(1)} ${cr[0][1].toFixed(1)} L${fx0} ${fy0} M${cr[5][0].toFixed(1)} ${cr[5][1].toFixed(1)} L${fx0} ${fy0} L${cr[1][0].toFixed(1)} ${cr[1][1].toFixed(1)}`,
      );
    });

    fitWord();
    // resized canvases come back empty: a phone takes its picture of the sphere again
    sliced = false;
  };

  /* ── state ──────────────────────────────────────────────── */

  let target = reduced ? 1 : 0;
  let p = target;
  const intro = { k: reduced ? 1 : 0 };
  let time = 0;
  let visible = true;
  let gmx = 0;
  let gmy = 0;
  let gmxT = 0;
  let gmyT = 0;

  // On touch screens the break is not tied to the finger: a slow or hesitant scroll moved the sphere back and
  // forth across the moment it breaks, and the flash, the cracks and the pieces flickered with it. There, once the
  // reader starts down, the whole break plays through by itself at its own pace (crack, burst, the pieces flying
  // to their cards), and it plays back the same way only when they return to the very top.
  const drive = { v: target };
  let opened = false;
  let tw: gsap.core.Tween | null = null;
  const OPEN = 0.72; // every piece has landed (and the cards take taps) by here
  const FREE = 0.6; // the page lets go here: the last pieces are already settling into place
  // While the break plays out the page holds still, so a quick flick cannot carry the reader past the hero before
  // the pieces have landed. The finger is held (touchmove), a fling already under way is stopped (overflow), and
  // the page is kept where it stopped; it lets go the moment the cards are in place.
  let locked = false;
  let lockY = 0;
  const hold = (e: Event) => e.cancelable && e.preventDefault();
  const pin = () => window.scrollY !== lockY && window.scrollTo(0, lockY);
  const lock = (on: boolean) => {
    if (on === locked) return;
    locked = on;
    document.documentElement.classList.toggle('scroll-hold', on);
    const lenis = getLenis();
    if (on) {
      lockY = window.scrollY;
      lenis?.stop();
      window.addEventListener('touchmove', hold, { passive: false });
      window.addEventListener('wheel', hold, { passive: false });
      window.addEventListener('scroll', pin, { passive: true });
    } else {
      lenis?.start();
      window.removeEventListener('touchmove', hold);
      window.removeEventListener('wheel', hold);
      window.removeEventListener('scroll', pin);
    }
  };
  const playTo = (to: number) => {
    tw?.kill();
    lock(false);
    if (!visible) {
      drive.v = to;
      return;
    }
    const span = Math.abs(to - drive.v) / OPEN;
    if (to > drive.v && drive.v < FREE) lock(true);
    tw = gsap.to(drive, {
      v: to,
      duration: (to ? 2.7 : 1.5) * span,
      ease: 'sine.inOut',
      // not held through the slow end of the ease: free as soon as the cards are all but in place
      onUpdate: () => locked && drive.v >= FREE && lock(false),
      onComplete: () => lock(false),
    });
  };
  // in pixels scrolled into the hero: opens after a small, deliberate move; closes only back at the very top
  const pick = (px: number) => {
    if (!opened && px > 24) {
      opened = true;
      playTo(OPEN);
    } else if (opened && px < 4) {
      opened = false;
      playTo(0);
    }
  };

  if (!reduced) {
    ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        target = self.progress;
        if (lite) pick(self.progress * (self.end - self.start));
      },
      onRefresh: (self) => lite && pick(self.progress * (self.end - self.start)),
    });
  }

  if (finePointer) {
    stage.addEventListener('pointermove', (e) => {
      gmxT = e.clientX / W - 0.5;
      gmyT = e.clientY / H - 0.5;
    });
  }

  shards.forEach((s) => {
    const on = () => (s.hoverTarget = 1);
    const off = () => {
      s.hoverTarget = 0;
      s.mxT = 0;
      s.myT = 0;
    };
    s.el.addEventListener('pointerenter', on);
    s.el.addEventListener('pointerleave', off);
    s.el.addEventListener('focus', on);
    s.el.addEventListener('blur', off);
    s.el.addEventListener('pointermove', (e) => {
      if (!finePointer) return;
      const r = s.el.getBoundingClientRect();
      s.mxT = ((e.clientX - r.left) / r.width - 0.5) * 2;
      s.myT = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
  });

  /* ── frame ──────────────────────────────────────────────── */

  let lastP = -1;
  let lastK = 0;
  let sliced = false;
  let idleGl = 0;
  const frame = (_t: number, deltaMs: number) => {
    if (!visible) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    time += dt;
    if (lite && !reduced) p = drive.v;
    else {
      p += (target - p) * (reduced ? 1 : Math.min(1, dt * 8));
      if (Math.abs(target - p) < 0.0004) p = target;
    }

    // at rest at the top (the whole sphere, nothing scrolled, the intro done, the pointer still) only the sphere
    // itself turns: every other value would be written again unchanged, so the frame draws the sphere and stops.
    // On touch screens its slow turn is drawn at about 30 frames a second.
    // (the frame after the intro ends, and after any move, still runs in full, so the last values are written)
    const still = p === 0 && lastP === 0 && lastK >= 1 && Math.abs(gmxT - gmx) < 1e-3 && Math.abs(gmyT - gmy) < 1e-3;
    lastP = p;
    lastK = intro.k;
    if (still) {
      idleGl += dt;
      if (sphere.ok && (!lite || idleGl >= 1 / 32)) {
        idleGl = 0;
        sphere.render(reduced ? 3 : time, 0.15);
      }
      return;
    }

    const T = range(p, 0, 0.15);
    const eT = easeInOutCubic(T);
    const B = range(p, 0.13, 0.26);
    const eB = easeOutCubic(B);
    const pulse = Math.sin(Math.PI * B);
    const intact = B <= 0.001;
    const ready = p > 0.7;
    root.classList.toggle('is-ready', ready);
    root.classList.toggle('is-hovering', ready && shards.some((s) => s.hoverTarget > 0));

    gmx += (gmxT - gmx) * Math.min(1, dt * 4);
    gmy += (gmyT - gmy) * Math.min(1, dt * 4);

    /* word */
    letters.forEach((l, i) => {
      const wob = reduced ? 0 : pulse * Math.sin(i * 2.1) * 7;
      l.style.transform = `translate3d(${(-gmx * 10).toFixed(2)}px, ${(-H * 0.045 * eT + wob - gmy * 6).toFixed(2)}px, 0)`;
    });
    word.style.opacity = String(1 - 0.3 * range(p, 0.3, 0.7));

    /* sphere drift + tremor */
    sc.y = baseY + H * 0.05 * eT;
    // the sphere trembles as it strains. On touch screens it does not: there the frames come unevenly while a
    // finger scrolls, and a random jolt on every frame reads as the page juddering, not the sphere
    const amp = reduced || lite ? 0 : T * T * 1.6 + pulse * 5;
    const sx = amp ? (Math.random() - 0.5) * amp : 0;
    const sy = amp ? (Math.random() - 0.5) * amp : 0;
    const dy = sc.y - baseY;
    sphereEl.style.transform = `translate3d(${sx}px, ${dy + sy}px, 0) scale(${lerp(0.94, 1, intro.k)})`;
    // the sphere never fades over the title: it opens out from its centre as a solid disc,
    // so the letters behind it are covered, not seen through it
    sphereEl.style.opacity = intact ? String(clamp(intro.k * 6)) : '0';
    sphereEl.style.clipPath = intro.k < 1 ? `circle(${(intro.k * 72).toFixed(2)}% at 50% 50%)` : '';
    halo.style.transform = `translate3d(0, ${dy}px, 0) scale(${1 + 0.1 * eT + 0.3 * eB})`;
    halo.style.opacity = String(intro.k * (1 - range(B, 0.05, 0.5)));

    // the circle wakes as the sphere strains, flares at the break, then fades out
    const cA = intro.k * (0.85 + 0.15 * eT + 0.4 * pulse) * (1 - range(p, 0.24, 0.5));
    const cS = 1 + 0.04 * eT + 0.12 * easeOutCubic(range(p, 0.13, 0.5));
    circle.style.opacity = String(clamp(cA));
    circle.style.transform = `translate3d(0, ${dy}px, 0) scale(${cS})`;
    // (a glow redrawn at a new size on every frame: desktop only)
    if (!lite) circle.style.filter = pulse > 0.01 ? `drop-shadow(0 0 ${(pulse * 10).toFixed(1)}px rgb(246 223 168 / 0.7))` : '';

    /* cracks */
    const len = eT;
    crackPaths.forEach((c, i) => (c.style.strokeDashoffset = String(1 - clamp(len * (1 + 0.1 * (i - 2))))));
    const bl = range(T, 0.4, 1);
    branchPaths.forEach((b) => (b.style.strokeDashoffset = String(1 - bl)));
    crackSvg.style.opacity = String(clamp(T * 8) * (0.65 + 0.35 * T + pulse * 0.5));

    /* inner light at the junction */
    const jx = sc.x + J[0] * sc.r + sx;
    const jy = sc.y + J[1] * sc.r + sy;
    // on touch screens the flash belongs to the break, not to the pieces finding their way back
    const flash = lite && !opened ? 0 : Math.sin(Math.PI * range(p, 0.12, 0.34));
    // (on touch screens a softer, smaller flash: a white-out of half the screen read as a glitch there)
    const fk = lite ? 0.6 : 1;
    core.style.transform = `translate3d(${jx}px, ${jy}px, 0) translate(-50%, -50%) scale(${0.3 + 0.6 * eT + 3 * fk * flash})`;
    core.style.opacity = String(intro.k * clamp(0.3 * eT * (1 - range(p, 0.3, 0.5)) + 1.1 * fk * flash));

    /* sphere shader while any slice of it is still showing */
    const flights = shards.map((s) => range(p, 0.2 + s.slot * 0.03, 0.56 + s.slot * 0.03));
    // On touch screens the pieces carry a still picture of the sphere taken at the moment it breaks, instead of
    // the shader running on and being copied into five canvases on every frame of the flight
    if (intact) sliced = false;
    const snap = lite && !intact && !sliced;
    const anyFront = lite ? intact || snap : intact || flights.some((F) => F < 0.55);
    if (sphere.ok && anyFront) sphere.render(reduced ? 3 : time, 0.15 + eT * 0.6 + pulse * 1.3);

    /* the arc turns a little with the pointer */
    group.style.transform = `rotateX(${(-gmy * 5).toFixed(2)}deg) rotateY(${(gmx * 7).toFixed(2)}deg)`;

    /* pieces */
    shards.forEach((s, i) => {
      const c = cards[s.slot];
      const k = wedgeOfSlot[s.slot];
      const cu = wedgeCentroids[k];
      const F = flights[i];
      const eF = easeInOutCubic(F);

      let dx = cu[0] - J[0];
      let dyy = cu[1] - J[1];
      const dl = Math.hypot(dx, dyy) || 1;
      dx /= dl;
      dyy /= dl;

      // burst: out from the junction, towards the viewer, opening like petals
      const bx = sc.x + cu[0] * sc.r + dx * sc.r * 0.2 * eB;
      const by = sc.y + cu[1] * sc.r + dyy * sc.r * 0.2 * eB;
      const bz = 70 * eB;
      const bRotX = -dyy * 28 * eB;
      const bRotY = dx * 28 * eB;

      s.hover += (s.hoverTarget * (ready ? 1 : 0) - s.hover) * Math.min(1, dt * 9);
      s.mx += (s.mxT - s.mx) * Math.min(1, dt * 8);
      s.my += (s.myT - s.my) * Math.min(1, dt * 8);

      const bob = reduced || lite || !ready ? 0 : Math.sin(time * 0.9 + s.slot * 1.3) * 4 * range(p, 0.7, 0.8);
      const arc = Math.sin(Math.PI * eF);
      const x = lerp(bx, c.x, eF);
      const y = lerp(by, c.y, eF) - arc * H * 0.08 + bob;
      const z = lerp(bz, c.z, eF) + arc * 260 + s.hover * 70;
      const flip = 180 * easeInOutCubic(range(F, 0.15, 0.85));
      const rx = lerp(bRotX, 0, eF) + arc * (s.slot % 2 ? 22 : -18) - s.my * 10 * s.hover;
      const ry = lerp(bRotY, 0, eF) + flip - s.mx * 14 * s.hover;
      const rz = lerp((k % 2 ? 1 : -1) * 4 * eB, c.rot, eF) + arc * (s.slot < 2 ? -16 : 16);

      if (lite) {
        // flat: depth becomes size, the turn becomes a narrowing to the edge and back, the faces swap at the edge
        const k = 1600 / (1600 - Math.min(z, 900));
        const sxK = Math.max(0.02, Math.abs(Math.cos((flip * Math.PI) / 180)));
        const syK = Math.max(0.7, Math.cos((rx * Math.PI) / 180));
        s.el.style.transform =
          `translate3d(${(x - c.w / 2).toFixed(2)}px, ${(y - c.h / 2).toFixed(2)}px, 0) ` +
          `rotate(${rz.toFixed(2)}deg) scale(${(k * sxK).toFixed(3)}, ${(k * syK).toFixed(3)})`;
        const back = flip > 90;
        if (back !== s.isBack) {
          s.isBack = back;
          s.el.classList.toggle('is-back', back);
        }
        // from the first crack the pieces are laid out, all but invisible, so the phone has them painted in time
        s.el.style.visibility = intact && p < 0.01 ? 'hidden' : 'visible';
        s.el.style.opacity = intact ? '0.01' : '';
      } else {
        s.el.style.transform =
          `translate3d(${(x - c.w / 2).toFixed(2)}px, ${(y - c.h / 2).toFixed(2)}px, ${z.toFixed(1)}px) ` +
          `rotateZ(${rz.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
        s.el.style.visibility = intact ? 'hidden' : 'visible';
      }
      s.el.style.setProperty('--edge', String(range(B, 0.1, 0.6)));

      if (lite ? snap : !intact && F < 0.55) {
        s.sliceCtx.clearRect(0, 0, s.slice.width, s.slice.height);
        s.sliceCtx.drawImage(sphere.canvas, 0, 0);
      }

      s.img.style.transform = `translate3d(${(s.mx * 10).toFixed(2)}px, ${(-s.my * 8).toFixed(2)}px, 0) scale(${1.04 + s.hover * 0.04})`;
      s.el.style.setProperty('--sheen', `${(80 - s.mx * 35 * s.hover - range(F, 0.5, 1) * 40).toFixed(1)}%`);
      s.el.style.setProperty('--lab', String(range(F, 0.82, 1)));
      const ti = ready ? 0 : -1;
      if (s.el.tabIndex !== ti) s.el.tabIndex = ti;
    });
    if (snap) sliced = true;

    hint.style.opacity = String(intro.k * (1 - range(p, 0, 0.05)));

    drawFx(B, jx, jy);
  };

  let fxDirty = true;
  const drawFx = (B: number, jx: number, jy: number) => {
    const bp = range(p, 0.13, 0.6);
    // outside the burst the canvas stays empty: cleared once, not on every frame
    if ((bp <= 0 || bp >= 1) && !fxDirty) return;
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.clearRect(0, 0, W, H);
    fxDirty = false;
    if (bp <= 0 || bp >= 1) return;
    fxDirty = true;
    fx.globalCompositeOperation = 'lighter';
    const ease = 1 - Math.pow(1 - bp, 3);
    const fadeIn = clamp(bp / 0.04);
    for (const q of burst) {
      const dist = q.s * ease * sc.r * 1.9;
      const x = jx + Math.cos(q.a) * dist;
      const y = jy + Math.sin(q.a) * dist + bp * bp * sc.r * 0.3 * q.g;
      const a = fadeIn * Math.pow(1 - bp, 1.3) * (0.6 + 0.4 * Math.sin(time * 9 + q.tw));
      fx.fillStyle = `rgba(${q.c[0]},${q.c[1]},${q.c[2]},${a.toFixed(3)})`;
      const sz = q.size * (1 + B);
      fx.save();
      fx.translate(x, y);
      fx.rotate(Math.PI / 4);
      fx.fillRect(-sz / 2, -sz / 2, sz, sz);
      fx.restore();
    }
    fx.globalCompositeOperation = 'source-over';
  };

  /* ── intro ──────────────────────────────────────────────── */

  const playIntro = () => {
    if (reduced) return;
    gsap.fromTo(
      lettersInner,
      { yPercent: 60, opacity: 0, filter: 'blur(12px)' },
      { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.6, ease: 'expo.out', stagger: 0.06, delay: 0.15 },
    );
    gsap.to(intro, { k: 1, duration: 2, ease: 'power2.out', delay: 0.3 });
  };

  // the worlds' paintings on the backs of the pieces sit hidden until the sphere breaks; decoded only then, a
  // phone showed an empty frame for a moment as each piece turned. Decode them as soon as they arrive.
  root.querySelectorAll<HTMLImageElement>('.shard__img img').forEach((img) => {
    const dec = () => img.decode?.().catch(() => {});
    if (img.complete) dec();
    else img.addEventListener('load', dec, { once: true });
  });

  layout();
  new ResizeObserver(() => layout()).observe(stage);
  document.fonts?.ready.then(fitWord);
  new IntersectionObserver((en) => (visible = en[en.length - 1].isIntersecting), { rootMargin: '100px' }).observe(stage);
  gsap.ticker.add(frame);
  onReveal(playIntro);
}
