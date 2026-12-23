/**
 * What each stave does on the scene of "Make a stave" (StaveScene.astro). One function per effect builds a paused
 * GSAP timeline on the scene's parts (marked data-s="…") and on new marks drawn into the two effect layers.
 * Every stave plays in four beats. Charge: the stave itself is drawn in light over the deck, rune by rune, inside
 * a gilt ring, fed by a thread from the staver's wrist, and closed by a stroke down its axis. Release: the sign
 * flares and flies at its target as a streak of light (or, for a stave that argues with itself, jitters, cracks
 * and falls apart), and the camera pushes in on where it lands. Effect: the stave's own timeline (below), with an
 * impact ring and a shake where something is hit. Settle: the camera eases back and the scene is put to rest.
 * Every timeline ends with the scene at rest, so the next stave starts clean; it carries three labels:
 *   release  the stave leaves the sign (the caption is written from here),
 *   peak     the moment that shows the stave best (reduced motion shows only this),
 *   done     from here the next stave may be struck.
 * Scene coordinates are 800 × 500, y down; the wind blows to the right, the enemy is on the right.
 * A part that both turns and travels names its svgOrigin once, in the first tween that turns it. GSAP reads
 * svgOrigin where the part is now, so naming it again on a part already moved and turned shifts the pivot, and
 * the part comes back beside its place instead of in it.
 */
import { gsap } from '~/scripts/core';
import { runeById, type RuneId } from './runes';
import type { Failure, StaveFx } from '~/i18n/altessa/staves.en';
import { AT, place, staveLayout } from './stave-art';

export type FxKind = StaveFx | Failure | `g:${RuneId}`;

export interface Scene {
  svg: SVGSVGElement;
  /** the section: takes .is-calm while the wind is stopped */
  root: HTMLElement;
  s: (name: string) => SVGGraphicsElement;
  sa: (name: string) => SVGGraphicsElement[];
  /** the effect layer in front of everything, and the one behind the ships */
  fx: SVGGElement;
  back: SVGGElement;
  /** the camera: the group that holds the whole scene, pushed in on and shaken by the effects */
  cam: SVGGElement;
  /** the crystal on the page goes dark (dead calm) or comes back */
  dark: (on: boolean) => void;
}

type TL = gsap.core.Timeline;
type Build = (tl: TL, S: Scene) => void;

const NS = 'http://www.w3.org/2000/svg';
function mk<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.append(e);
  return e;
}
const at = (x: number, y: number) => `${x} ${y}`;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** keyframes with an even share of the duration each, all turning about the same point */
function kf(frames: gsap.TweenVars[], total: number, origin?: string): gsap.TweenVars[] {
  const d = total / frames.length;
  return frames.map((f) => ({ duration: d, ease: 'none', ...(origin ? { svgOrigin: origin } : {}), ...f }));
}

/* colours of the effects */
const C = {
  wind: '#eef6fb',
  azure: '#9fd6f6',
  light: '#fff4d8',
  gold: '#f6e5b8',
  ice: '#d8f1ff',
  violet: '#d9ceff',
  bolt: '#f4fbff',
};

/* ── small pieces used by many staves ─────────────────────────────────────────── */

/** a jagged bolt along a quadratic curve */
function boltPath(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, n = 16, amp = 6) {
  let d = `M${x0} ${y0}`;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const j = i === n ? 0 : rand(-amp, amp);
    d += ` L${(x + j).toFixed(1)} ${(y + j * 0.5).toFixed(1)}`;
  }
  return d;
}
/** a stroke that will be drawn along its length */
function line(parent: Element, d: string, stroke: string, width: number, extra: Record<string, string | number> = {}) {
  return mk(parent, 'path', { d, fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, ...extra });
}
const draw = (tl: TL, el: gsap.TweenTarget, pos: number, dur = 0.4, ease = 'power2.out') => tl.to(el, { strokeDashoffset: 0, duration: dur, ease }, pos);

/** a flash over the whole scene */
function flash(tl: TL, S: Scene, pos: number, peak = 0.5, color = '#ffffff') {
  const r = mk(S.fx, 'rect', { x: -50, y: -50, width: 900, height: 600, fill: color, opacity: 0 });
  tl.fromTo(r, { opacity: peak }, { opacity: 0, duration: 0.7, ease: 'power2.out', immediateRender: false }, pos);
}
/** a soft glowing disc */
function glow(parent: Element, x: number, y: number, r: number, color: string, opacity = 0) {
  const id = `stg-${Math.random().toString(36).slice(2, 8)}`;
  const g = mk(parent, 'radialGradient', { id });
  mk(g, 'stop', { offset: 0, 'stop-color': color, 'stop-opacity': 1 });
  mk(g, 'stop', { offset: 0.35, 'stop-color': color, 'stop-opacity': 0.5 });
  mk(g, 'stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 });
  return mk(parent, 'circle', { cx: x, cy: y, r, fill: `url(#${id})`, opacity });
}
/** sparks bursting out of a point */
function sparks(tl: TL, parent: Element, x: number, y: number, pos: number, n = 8, color = C.light, reach = 34) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    const l = mk(parent, 'line', { x1: x, y1: y, x2: x + Math.cos(a) * 8, y2: y + Math.sin(a) * 8, stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0 });
    const d = rand(0.6, 1) * reach;
    tl.fromTo(l, { opacity: 1, x: 0, y: 0 }, { x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, duration: 0.5, ease: 'power2.out', immediateRender: false }, pos);
  }
}
/** a little puff of smoke or dust */
function puff(tl: TL, parent: Element, x: number, y: number, pos: number, n = 5, color = '#c9ccd2', rise = -18) {
  for (let i = 0; i < n; i++) {
    const c = mk(parent, 'circle', { cx: x + rand(-8, 8), cy: y + rand(-3, 3), r: rand(3, 6), fill: color, opacity: 0 });
    tl.fromTo(c, { opacity: 0.6, scale: 0.5, svgOrigin: at(x, y) }, { opacity: 0, scale: 1.8, y: rise + rand(-6, 6), x: rand(-14, 14), duration: 1.1, ease: 'power1.out', immediateRender: false }, pos);
  }
}
/** a person goes down on their knees, and back up later */
function kneel(tl: TL, el: Element, x: number, y: number, pos: number, s = 0.7, hold = 1.2) {
  tl.to(el, { scaleY: s, svgOrigin: at(x, y), duration: 0.3, ease: 'power3.in' }, pos);
  tl.to(el, { scaleY: 1, duration: 0.6, ease: 'power2.out' }, pos + 0.3 + hold);
}
/** a short shake */
function shake(tl: TL, el: Element, pos: number, amp = 3, times = 6) {
  const frames = Array.from({ length: times }, (_, i) => ({ x: i === times - 1 ? 0 : (i % 2 ? -1 : 1) * amp * (1 - i / times) }));
  tl.to(el, { keyframes: kf(frames, 0.06 * times) }, pos);
}
/** wind lines streaming between two points */
function gust(tl: TL, parent: Element, x0: number, y0: number, x1: number, y1: number, pos: number, n = 7, spread = 40, color = C.wind) {
  const dir = x1 >= x0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const dy = rand(-spread, spread);
    const len = rand(36, 80);
    const l = mk(parent, 'line', { x1: 0, y1: 0, x2: dir * len, y2: (len * (y1 - y0)) / Math.max(1, Math.abs(x1 - x0)), stroke: color, 'stroke-width': 1.8, 'stroke-linecap': 'round', opacity: 0 });
    const t = pos + i * 0.06;
    tl.set(l, { x: x0, y: y0 + dy, opacity: 0 }, t);
    tl.to(l, { keyframes: [{ opacity: 0.85, duration: 0.15, ease: 'none' }, { x: x1, y: y1 + dy, duration: 0.55, ease: 'none' }, { opacity: 0, duration: 0.15, ease: 'none' }] }, t);
  }
}
/** the staver's crystal flares as a stave leaves it */
function cast(tl: TL, S: Scene, pos = 0, color = C.violet) {
  const g = glow(S.fx, AT.hand.x, AT.hand.y, 16, color);
  tl.fromTo(g, { opacity: 0, scale: 0.4, svgOrigin: at(AT.hand.x, AT.hand.y) }, { opacity: 1, scale: 1.2, duration: 0.2, immediateRender: false }, pos);
  tl.to(g, { opacity: 0, scale: 1.6, duration: 0.4 }, pos + 0.2);
}

/* ── named staves ─────────────────────────────────────────────────────────────── */

const fa = AT.foeA;
const fb = AT.foeB;
const me = AT.me;

const NAMED: Record<StaveFx, Build> = {
  /* Aun + Lis: thrown up, the bonds snap, he falls */
  sky(tl, S) {
    const A = S.s('foeA');
    cast(tl, S, 0);
    const ring = mk(S.fx, 'ellipse', { cx: fa.x, cy: fa.y - 26, rx: 15, ry: 32, fill: 'none', stroke: C.azure, 'stroke-width': 1.4, 'stroke-dasharray': '5 4', opacity: 0 });
    tl.fromTo(ring, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.15);
    tl.to(ring, { y: -128, duration: 0.5, ease: 'power2.out' }, 0.3);
    tl.to(ring, { scale: 1.9, opacity: 0, svgOrigin: at(fa.x, fa.y - 26), duration: 0.35, ease: 'power2.out' }, 0.8);
    sparks(tl, S.fx, fa.x, fa.y - 154, 0.8, 10, C.azure, 34);
    tl.to(A, { y: -140, rotation: -14, svgOrigin: at(fa.x, fa.y - 26), duration: 1, ease: 'power2.out' }, 0.3);
    tl.addLabel('peak', 1.15);
    tl.to(A, { x: 6, duration: 0.4, ease: 'sine.inOut' }, 1.25);
    tl.to(A, { y: 0, x: 0, rotation: 0, duration: 0.5, ease: 'power2.in' }, 1.65);
    kneel(tl, A, fa.x, fa.y, 2.15, 0.62, 0.5);
    tl.to(S.s('foe'), { y: 4, duration: 0.08, yoyo: true, repeat: 1 }, 2.15);
    puff(tl, S.fx, fa.x, fa.y, 2.15, 6, '#d8d2c6', -10);
    tl.addLabel('done', 2.2);
  },

  /* Lis + Kor: the sabre torn out of his hand and spun over the gap */
  disarm(tl, S) {
    const blade = S.s('blade');
    const hx = fa.x - 11;
    const hy = fa.y - 55;
    const o = at(hx - 10, hy - 8);
    cast(tl, S, 0);
    gust(tl, S.fx, AT.hand.x + 10, AT.hand.y, hx, hy, 0.05, 4, 10, C.azure);
    const sw = mk(S.fx, 'circle', { cx: hx - 10, cy: hy - 8, r: 18, fill: 'none', stroke: C.azure, 'stroke-width': 1.2, 'stroke-dasharray': '10 6', opacity: 0 });
    tl.fromTo(sw, { opacity: 0, rotation: 0, svgOrigin: o }, { opacity: 0.9, rotation: 300, duration: 0.6, ease: 'power1.inOut' }, 0.3);
    tl.to(sw, { opacity: 0, duration: 0.3 }, 0.9);
    tl.to(
      blade,
      {
        keyframes: [
          { x: -30, y: -80, rotation: -400, duration: 0.6, ease: 'power2.out', svgOrigin: o },
          { x: -80, y: -60, rotation: -760, duration: 0.5, ease: 'none' },
          { x: -110, y: 260, rotation: -1300, opacity: 0, duration: 1, ease: 'power2.in' },
        ],
      },
      0.4,
    );
    tl.addLabel('peak', 1.1);
    tl.to(S.s('foeArm'), { rotation: 50, svgOrigin: at(fa.x - 2, fa.y - 43), duration: 0.3, ease: 'power2.out' }, 0.45);
    tl.to(S.s('foeA'), { rotation: 6, svgOrigin: at(fa.x, fa.y), duration: 0.25, yoyo: true, repeat: 1 }, 0.45);
    tl.addLabel('done', 1.6);
    // a new blade from his belt, for the next stave
    tl.to(S.s('foeArm'), { rotation: 0, duration: 0.5, ease: 'power2.inOut' }, 2.8);
    tl.set(blade, { x: 0, y: 0, rotation: 0 }, 2.9);
    tl.to(blade, { opacity: 1, duration: 0.4 }, 2.95);
  },

  /* Dess + Ren: everything inside the ring weighs tenfold, they go down on their knees */
  weight(tl, S) {
    cast(tl, S, 0);
    const cx = 562;
    const ring = mk(S.fx, 'ellipse', { cx, cy: AT.foeDeck, rx: 84, ry: 11, fill: 'rgba(246,229,184,0.14)', stroke: C.gold, 'stroke-width': 2.4, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 });
    draw(tl, ring, 0.15, 0.45);
    // a column of heavy gold light stands on the ring, and the weight comes down through it in waves
    const gid = `stw-${Math.random().toString(36).slice(2, 7)}`;
    const grad = mk(S.fx, 'linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
    mk(grad, 'stop', { offset: 0, 'stop-color': C.gold, 'stop-opacity': 0 });
    mk(grad, 'stop', { offset: 1, 'stop-color': C.gold, 'stop-opacity': 0.34 });
    const pillar = mk(S.fx, 'path', { d: `M${cx - 84} ${AT.foeDeck} L${cx - 70} 120 L${cx + 70} 120 L${cx + 84} ${AT.foeDeck} Z`, fill: `url(#${gid})`, opacity: 0 });
    tl.to(pillar, { opacity: 1, duration: 0.4 }, 0.35);
    tl.to(pillar, { opacity: 0, duration: 0.6 }, 2.2);
    const col = mk(S.fx, 'g', { opacity: 0 });
    for (let i = 0; i < 11; i++) {
      const x = cx - 72 + i * 14.4;
      const l = mk(col, 'path', { d: `M${x} 150 L${x} 184 M${x - 4} 178 L${x} 186 L${x + 4} 178`, fill: 'none', stroke: C.gold, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.8 });
      tl.fromTo(l, { y: -20 }, { y: 96, duration: 0.55, repeat: 2, ease: 'power2.in', delay: (i % 3) * 0.12 }, 0.35);
    }
    tl.to(col, { opacity: 1, duration: 0.3 }, 0.35);
    tl.to(col, { opacity: 0, duration: 0.4 }, 2.3);
    puff(tl, S.fx, cx - 40, AT.foeDeck, 0.6, 4, '#d8d2c6', -6);
    puff(tl, S.fx, cx + 40, AT.foeDeck, 0.65, 4, '#d8d2c6', -6);
    kneel(tl, S.s('foeA'), fa.x, fa.y, 0.5, 0.62, 1.4);
    kneel(tl, S.s('foeB'), fb.x, fb.y, 0.55, 0.78, 1.4);
    kneel(tl, S.s('crates'), AT.crates.x, AT.crates.y, 0.55, 0.9, 1.4);
    tl.to(S.s('foe'), { y: 18, duration: 0.5, ease: 'power2.in' }, 0.5);
    tl.addLabel('peak', 1.1);
    tl.addLabel('done', 1.5);
    tl.to(S.s('foe'), { y: 0, duration: 0.8, ease: 'power2.out' }, 2.3);
    tl.to(ring, { opacity: 0, duration: 0.5 }, 2.3);
  },

  /* Bra + Vey: the wind carries the bolt over the crates onto the man behind them */
  arc(tl, S) {
    cast(tl, S, 0, C.bolt);
    const d = boltPath(AT.hand.x + 4, AT.hand.y - 2, 470, 40, fb.x - 2, fb.y - 34, 22, 6);
    const halo = line(S.fx, d, C.azure, 6, { opacity: 0.45 });
    const core = line(S.fx, d, C.bolt, 1.8);
    gust(tl, S.fx, AT.hand.x, 150, fb.x, 140, 0.05, 6, 30);
    draw(tl, halo, 0.25, 0.35, 'power1.in');
    draw(tl, core, 0.25, 0.35, 'power1.in');
    flash(tl, S, 0.6, 0.45);
    tl.addLabel('peak', 0.62);
    sparks(tl, S.fx, fb.x - 2, fb.y - 34, 0.6, 9, C.bolt, 22);
    shake(tl, S.s('foeB'), 0.6, 3, 8);
    tl.to(S.s('foeB'), { rotation: 22, svgOrigin: at(fb.x, fb.y), duration: 0.3, ease: 'power2.in' }, 1.1);
    tl.to([halo, core], { opacity: 0, duration: 0.5 }, 0.8);
    puff(tl, S.fx, fb.x, fb.y - 34, 0.75, 4, '#9aa3ad', -24);
    tl.addLabel('done', 1.3);
    tl.to(S.s('foeB'), { rotation: 0, duration: 0.8, ease: 'power2.out' }, 2.6);
  },

  /* Ren + Tal + Vey: a wall of wind over the gap holds arrows and boarding hooks */
  wall(tl, S) {
    cast(tl, S, 0);
    const wx = 432;
    const wall = mk(S.fx, 'g', { opacity: 0 });
    for (let i = 0; i < 9; i++) {
      const x = wx - 16 + i * 4;
      const l = mk(wall, 'path', { d: `M${x} 330 Q${x + 6} 250 ${x - 3} 170 Q${x + 4} 120 ${x} 96`, fill: 'none', stroke: C.wind, 'stroke-width': 1, 'stroke-dasharray': '18 26', opacity: 0.55 });
      tl.fromTo(l, { strokeDashoffset: 0 }, { strokeDashoffset: -88, duration: 0.9, ease: 'none', repeat: 3 }, 0.1 + i * 0.03);
    }
    tl.to(wall, { opacity: 1, duration: 0.4 }, 0.15);
    // arrows from their deck
    [
      { y: 214, dy: 0 },
      { y: 236, dy: 8 },
      { y: 258, dy: -6 },
    ].forEach((s, i) => {
      const g = mk(S.fx, 'g', { opacity: 0 });
      mk(g, 'line', { x1: 0, y1: 0, x2: 22, y2: 0, stroke: '#e6dccb', 'stroke-width': 1.3 });
      mk(g, 'path', { d: 'M0 0 L5 -2.5 L5 2.5 Z', fill: '#e6dccb' });
      mk(g, 'path', { d: 'M19 0 L24 -3 M19 0 L24 3', stroke: '#c8764e', 'stroke-width': 1.2 });
      const t0 = 0.35 + i * 0.18;
      tl.fromTo(g, { x: 640, y: s.y, opacity: 1 }, { x: wx + 6, y: s.y + s.dy, duration: 0.4, ease: 'power3.out', immediateRender: false }, t0);
      tl.to(g, { rotation: 8, svgOrigin: '0 0', duration: 0.08, yoyo: true, repeat: 3 }, t0 + 0.4);
      tl.to(g, { y: 520, rotation: -70, opacity: 0, duration: 1, ease: 'power2.in' }, 2 + i * 0.12);
    });
    // and a boarding hook from the man behind the crates, on its rope
    const hook = S.s('hook');
    const hx = fb.x - 17;
    const hy = fb.y - 28;
    const rope = mk(S.fx, 'path', { d: `M${hx} ${hy} L${hx} ${hy}`, fill: 'none', stroke: '#9aa4ad', 'stroke-width': 1 });
    const hp = { x: 0, y: 0 };
    const upd = () => rope.setAttribute('d', `M${hx} ${hy} Q${hx + hp.x / 2} ${hy - 50 + hp.y} ${hx + hp.x} ${hy + hp.y}`);
    const dx = wx + 8 - hx;
    tl.to(hp, { x: dx, y: -40, duration: 0.5, ease: 'power2.out', onUpdate: upd }, 0.5);
    tl.to(hook, { x: dx, y: -40, rotation: -40, svgOrigin: at(hx, hy), duration: 0.5, ease: 'power2.out' }, 0.5);
    tl.addLabel('peak', 1.05);
    tl.to(hp, { y: 160, duration: 0.9, ease: 'power2.in', onUpdate: upd }, 2.1);
    tl.to(hook, { y: 160, rotation: 20, duration: 0.9, ease: 'power2.in' }, 2.1);
    tl.to([rope, hook], { opacity: 0, duration: 0.3 }, 2.8);
    tl.set(hook, { x: 0, y: 0, rotation: 0 }, 3.2);
    tl.to(hook, { opacity: 1, duration: 0.4 }, 3.25);
    tl.to(wall, { opacity: 0, duration: 0.6 }, 2.6);
    tl.addLabel('done', 1.6);
  },

  /* Sev + Mer: his blade frozen to the rail, his boots to the deck */
  ice(tl, S) {
    cast(tl, S, 0, C.ice);
    for (let i = 0; i < 10; i++) {
      const c = mk(S.fx, 'circle', { cx: 0, cy: 0, r: rand(1, 2), fill: C.ice, opacity: 0 });
      tl.fromTo(c, { x: AT.hand.x, y: AT.hand.y + rand(-4, 4), opacity: 0.9 }, { x: fa.x - 4, y: fa.y - rand(4, 40), opacity: 0.2, duration: 0.45, ease: 'power1.in', immediateRender: false }, 0.05 + i * 0.03);
    }
    const ice = mk(S.fx, 'g');
    for (const d of ['M-14 0 L-11 -12 L-7 -4 L-4 -16 L0 -6 L4 -14 L7 -3 L11 -10 L14 0 Z', 'M-18 0 L-16 -6 L-12 -1 Z M13 0 L17 -7 L19 0 Z']) {
      const p = mk(ice, 'path', { d: place(d, fa.x, fa.y), fill: 'rgba(216,241,255,0.72)', stroke: '#ffffff', 'stroke-width': 0.7 });
      tl.fromTo(p, { scaleY: 0, svgOrigin: at(fa.x, fa.y) }, { scaleY: 1, duration: 0.35, ease: 'back.out(2)' }, 0.45);
    }
    // the blade, cased in ice and tied down to the rail by a column of it
    const bx = fa.x - 11;
    const by = fa.y - 55;
    const casing = mk(ice, 'path', { d: `M${bx + 2} ${by + 3} L${bx - 22} ${by - 18} L${bx - 18} ${by - 22} L${bx + 4} ${by - 2} Z`, fill: 'rgba(216,241,255,0.6)', stroke: '#ffffff', 'stroke-width': 0.6 });
    const col = mk(ice, 'path', { d: `M${bx - 4} ${by} L${bx - 10} ${fa.y} L${bx + 4} ${fa.y} L${bx + 3} ${by + 2} Z`, fill: 'rgba(216,241,255,0.45)', stroke: '#ffffff', 'stroke-width': 0.6 });
    tl.fromTo(casing, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.55);
    tl.fromTo(col, { scaleY: 0, svgOrigin: at(bx, fa.y) }, { scaleY: 1, duration: 0.4, ease: 'power2.out' }, 0.6);
    sparks(tl, S.fx, fa.x, fa.y - 6, 0.5, 6, C.ice, 16);
    tl.addLabel('peak', 1.05);
    tl.to(S.s('foeA'), { keyframes: kf([{ rotation: 4 }, { rotation: -3 }, { rotation: 5 }, { rotation: -2 }, { rotation: 0 }], 0.8, at(fa.x, fa.y)) }, 1.1);
    tl.addLabel('done', 1.5);
    tl.to(ice, { opacity: 0, duration: 0.9 }, 3.6);
  },

  /* Kor + Dess + Aun: a funnel under their ship turns it down into the clouds */
  funnel(tl, S) {
    cast(tl, S, 0);
    const cx = 640;
    const fun = mk(S.back, 'g', { opacity: 0 });
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const e = mk(fun, 'ellipse', { cx, cy: 360 + t * 110, rx: 140 - t * 110, ry: 18 - t * 12, fill: 'none', stroke: C.wind, 'stroke-width': 1.3 - t * 0.5, 'stroke-dasharray': '34 22', opacity: 0.7 - t * 0.3 });
      tl.fromTo(e, { strokeDashoffset: 0 }, { strokeDashoffset: -224, duration: 1.2 - t * 0.5, ease: 'none', repeat: 3 }, 0.1);
    }
    tl.to(fun, { opacity: 1, duration: 0.6 }, 0.1);
    gust(tl, S.fx, 500, 330, 700, 380, 0.3, 8, 20);
    const foe = S.s('foe');
    tl.to(foe, { y: 240, rotation: 9, svgOrigin: at(cx, 320), duration: 2.4, ease: 'power2.in' }, 0.4);
    tl.addLabel('peak', 1.9);
    tl.to(fun, { opacity: 0, duration: 0.8 }, 2.8);
    tl.addLabel('done', 2.6);
    // another ship of theirs takes the same place, for the next stave
    tl.set(foe, { opacity: 0, y: 0, rotation: 0 }, 3.4);
    tl.to(foe, { opacity: 1, duration: 1 }, 3.5);
  },

  /* Hesh + Ren: dead calm; nothing works inside, your own crystal included */
  calm(tl, S) {
    cast(tl, S, 0, '#c7ced6');
    const dome = mk(S.fx, 'ellipse', { cx: 470, cy: 300, rx: 340, ry: 200, fill: 'rgba(200,214,226,0.08)', stroke: 'rgba(230,238,244,0.45)', 'stroke-width': 1.2, 'stroke-dasharray': '2 6' });
    tl.fromTo(dome, { scale: 0.05, opacity: 0, svgOrigin: at(470, 300) }, { scale: 1, opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.1);
    tl.call(
      () => {
        S.root.classList.add('is-calm');
        S.dark(true);
      },
      [],
      0.3,
    );
    tl.to(S.s('ourSail'), { scaleX: 0.93, svgOrigin: at(200, 90), duration: 1, ease: 'power2.out' }, 0.3);
    tl.to(S.s('foeSwing'), { scaleX: 0.9, svgOrigin: at(652, 160), duration: 1, ease: 'power2.out' }, 0.3);
    tl.to(S.s('ourPennant'), { rotation: 74, svgOrigin: at(200, 30), duration: 1.2, ease: 'power2.out' }, 0.3);
    tl.to(S.s('foePennant'), { rotation: 74, svgOrigin: at(652, 26), duration: 1.2, ease: 'power2.out' }, 0.3);
    tl.to(S.s('meGlow'), { opacity: 0, duration: 0.4 }, 0.3);
    tl.addLabel('peak', 1.3);
    tl.addLabel('done', 1.4);
    tl.call(
      () => {
        S.root.classList.remove('is-calm');
        S.dark(false);
      },
      [],
      3.9,
    );
    tl.to([S.s('ourSail'), S.s('foeSwing')], { scaleX: 1, duration: 0.8, ease: 'power2.inOut' }, 3.9);
    tl.to([S.s('ourPennant'), S.s('foePennant')], { rotation: 0, duration: 0.8, ease: 'power2.inOut' }, 3.9);
    tl.to(S.s('meGlow'), { opacity: 1, duration: 0.6 }, 4);
    tl.to(dome, { opacity: 0, duration: 0.8 }, 3.8);
  },

  /* Mer + Vey: the wind takes you across the gap like a rope */
  leap(tl, S) {
    cast(tl, S, 0);
    const M = S.s('me');
    const tx = 494 - me.x;
    const ty = AT.foeDeck - me.y;
    const ribbon = line(S.fx, `M${me.x} ${me.y - 30} Q${me.x + tx / 2} ${me.y - 190} ${me.x + tx} ${me.y + ty - 30}`, C.wind, 1.4, { opacity: 0.6 });
    draw(tl, ribbon, 0.1, 0.5, 'power1.out');
    const o = at(me.x, me.y - 26);
    /* across and back: x evenly, y in an arc, a lean forward at the top */
    const hop = (t0: number, x: number, y: number) => {
      tl.to(M, { x, duration: 1, ease: 'sine.inOut', svgOrigin: o }, t0);
      tl.to(M, { keyframes: [{ y: (y + (y === 0 ? ty : 0)) / 2 - 160, duration: 0.5, ease: 'power2.out', svgOrigin: o }, { y, duration: 0.5, ease: 'power2.in', svgOrigin: o }] }, t0);
      tl.to(M, { keyframes: [{ rotation: 14, duration: 0.5, ease: 'sine.out', svgOrigin: o }, { rotation: 0, duration: 0.5, ease: 'sine.in', svgOrigin: o }] }, t0);
    };
    hop(0.25, tx, ty);
    gust(tl, S.fx, me.x, me.y - 60, me.x + tx, me.y - 160, 0.25, 6, 26);
    tl.addLabel('peak', 0.75);
    tl.to(ribbon, { opacity: 0, duration: 0.5 }, 1.1);
    tl.to(S.s('foeA'), { x: 10, rotation: 10, svgOrigin: at(fa.x, fa.y), duration: 0.25, ease: 'power2.out' }, 1.2);
    puff(tl, S.fx, 494, AT.foeDeck, 1.25, 4, '#d8d2c6', -8);
    tl.addLabel('done', 1.5);
    // and, a little later, back again the same way
    hop(3, 0, 0);
    tl.to(S.s('foeA'), { x: 0, rotation: 0, duration: 0.6, ease: 'power2.inOut' }, 3.2);
  },

  /* Tal + Lis: the contradiction goes off in your hand */
  burst(tl, S) {
    const hx = AT.hand.x;
    const hy = AT.hand.y;
    const g = glow(S.fx, hx, hy, 18, C.violet);
    tl.fromTo(g, { opacity: 0, scale: 0.3, svgOrigin: at(hx, hy) }, { opacity: 1, scale: 1, duration: 0.4, ease: 'power1.in' }, 0);
    tl.to(S.s('meArm'), { keyframes: kf([{ rotation: -3 }, { rotation: 3 }, { rotation: -4 }, { rotation: 0 }], 0.4, at(me.x + 3, me.y - 42)) }, 0);
    const bang = glow(S.fx, hx, hy, 70, C.light);
    tl.fromTo(bang, { opacity: 0, scale: 0.1, svgOrigin: at(hx, hy) }, { opacity: 1, scale: 1, duration: 0.12, immediateRender: false }, 0.4);
    tl.to(bang, { opacity: 0, scale: 1.4, duration: 0.5 }, 0.52);
    tl.to(g, { opacity: 0, duration: 0.2 }, 0.45);
    flash(tl, S, 0.42, 0.4);
    for (let i = 0; i < 9; i++) {
      const sh = mk(S.fx, 'path', { d: 'M0 -3 L2 0 L0 4 L-2 0 Z', fill: C.violet, opacity: 0 });
      const a = rand(-Math.PI, 0.3);
      const d = rand(30, 70);
      tl.fromTo(sh, { x: hx, y: hy, opacity: 1, rotation: 0 }, { x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d + 60, rotation: rand(-300, 300), opacity: 0, duration: 0.9, ease: 'power1.in', immediateRender: false }, 0.42);
    }
    puff(tl, S.fx, hx, hy, 0.5, 7, '#aeb3ba', -30);
    tl.addLabel('peak', 0.48);
    const M = S.s('me');
    tl.to(M, { x: -16, rotation: -12, svgOrigin: at(me.x, me.y), duration: 0.25, ease: 'power3.out' }, 0.42);
    tl.to(M, { x: 0, rotation: 0, duration: 0.9, ease: 'power2.inOut' }, 1.5);
    tl.addLabel('done', 1.4);
  },

  /* Aun + Tal: a barrel hangs in the air where you put it */
  hang(tl, S) {
    cast(tl, S, 0);
    const b = S.s('barrelA');
    const ring = mk(S.fx, 'ellipse', { cx: AT.barrelA.x, cy: AT.barrelA.y, rx: 14, ry: 3.5, fill: 'none', stroke: C.azure, 'stroke-width': 1.2, opacity: 0 });
    tl.to(ring, { opacity: 0.9, duration: 0.3 }, 0.2);
    tl.to([b, ring], { y: -44, duration: 0.9, ease: 'power2.out' }, 0.25);
    tl.to([b, ring], { y: -40, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 1.15);
    tl.addLabel('peak', 1.1);
    tl.addLabel('done', 1.2);
    tl.to([b, ring], { y: 0, duration: 0.8, ease: 'power2.inOut' }, 4.8);
    tl.to(ring, { opacity: 0, duration: 0.3 }, 5.4);
  },

  /* Tal + Aun: held and hauled up until the hold snaps */
  snap(tl, S) {
    cast(tl, S, 0);
    const b = S.s('barrelA');
    const bx = AT.barrelA.x;
    const by = AT.barrelA.y;
    const ring = mk(S.fx, 'ellipse', { cx: bx, cy: by - 14, rx: 17, ry: 20, fill: 'none', stroke: C.azure, 'stroke-width': 1.3, 'stroke-dasharray': '4 3', opacity: 0 });
    tl.to(ring, { opacity: 1, duration: 0.25 }, 0.15);
    tl.to([b, ring], { y: -14, duration: 0.6, ease: 'power1.in' }, 0.3);
    tl.to(b, { keyframes: kf([{ x: -1.5 }, { x: 1.5 }, { x: -1.5 }, { x: 1.5 }, { x: -1 }, { x: 1 }, { x: 0 }], 0.6) }, 0.6);
    tl.to([b, ring], { y: -30, duration: 0.6, ease: 'power1.in' }, 0.9);
    tl.addLabel('peak', 1.35);
    tl.to(ring, { scale: 1.8, opacity: 0, svgOrigin: at(bx, by - 14), duration: 0.3 }, 1.5);
    sparks(tl, S.fx, bx, by - 44, 1.5, 9, C.azure, 26);
    tl.to(b, { y: -440, rotation: 120, svgOrigin: at(bx, by - 14), duration: 0.6, ease: 'power2.in' }, 1.5);
    tl.addLabel('done', 1.7);
    // it does come down, and close
    tl.set(b, { rotation: 0, x: 0 }, 3.4);
    tl.to(b, { y: 0, duration: 0.9, ease: 'bounce.out' }, 3.4);
    tl.to(S.s('ours'), { y: 3, duration: 0.07, yoyo: true, repeat: 1 }, 3.72);
    puff(tl, S.fx, bx, by, 3.72, 5, '#d8d2c6', -8);
  },

  /* Vey + Ilu: a spark the wind carries to whoever you have in mind */
  signal(tl, S) {
    const x0 = AT.hand.x + 2;
    const y0 = AT.hand.y - 2;
    const x1 = AT.farLight.x;
    const y1 = AT.farLight.y;
    const cx = 300;
    const cy = 10;
    const trail = line(S.fx, `M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`, C.light, 1, { opacity: 0.45 });
    const spark = glow(S.fx, 0, 0, 9, C.light, 0);
    gsap.set(spark, { x: x0, y: y0 });
    const p = { t: 0 };
    tl.fromTo(spark, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0);
    tl.to(
      p,
      {
        t: 1,
        duration: 1.5,
        ease: 'sine.inOut',
        onUpdate: () => {
          const t = p.t;
          gsap.set(spark, { x: (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y: (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1 });
        },
      },
      0.25,
    );
    draw(tl, trail, 0.25, 1.5, 'sine.inOut');
    gust(tl, S.fx, x0, y0 - 20, x1, y1 - 10, 0.3, 5, 18);
    tl.to(spark, { opacity: 0, duration: 0.3 }, 1.7);
    tl.to(trail, { opacity: 0, duration: 1 }, 1.8);
    tl.to(S.s('farLight'), { keyframes: [{ opacity: 1, duration: 0.15 }, { opacity: 0.1, duration: 0.3 }, { opacity: 1, duration: 0.15 }, { opacity: 0, duration: 0.5 }] }, 1.9);
    const answer = glow(S.fx, x1, y1, 14, C.light);
    tl.fromTo(answer, { opacity: 0 }, { opacity: 0.8, duration: 0.2, yoyo: true, repeat: 3 }, 1.9);
    tl.addLabel('peak', 1.95);
    tl.addLabel('done', 2);
  },

  /* Sev + Hesh: still cold; the stores frost over and keep */
  keep(tl, S) {
    cast(tl, S, 0, C.ice);
    const ice = mk(S.fx, 'g', { opacity: 0 });
    for (const b of [AT.barrelA, AT.barrelB]) {
      mk(ice, 'path', { d: place('M-11 0 Q-14 -14 -11 -28 L11 -28 Q14 -14 11 0 Z', b.x, b.y), fill: 'rgba(222,244,255,0.55)', stroke: '#ffffff', 'stroke-width': 0.8 });
      mk(ice, 'path', { d: place('M-8 -28 L-6 -33 L-3 -28 M2 -28 L5 -34 L8 -28', b.x, b.y), fill: 'none', stroke: '#ffffff', 'stroke-width': 0.8 });
    }
    tl.to(ice, { opacity: 1, duration: 1, ease: 'power1.in' }, 0.3);
    for (let i = 0; i < 8; i++) {
      const c = mk(S.fx, 'ellipse', { cx: 120 + i * 30, cy: AT.ourDeck - 4, rx: rand(10, 18), ry: rand(2.5, 4), fill: C.ice, opacity: 0 });
      tl.fromTo(c, { opacity: 0, x: -10 }, { opacity: 0.35, x: 10, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.2 + i * 0.08);
    }
    sparks(tl, S.fx, AT.barrelA.x + 14, AT.barrelA.y - 28, 0.9, 6, '#ffffff', 14);
    tl.addLabel('peak', 1.3);
    tl.addLabel('done', 1.3);
    tl.to(ice, { opacity: 0, duration: 1.2 }, 4);
  },

  /* Bra + Kor: a whirling squall over their deck */
  squall(tl, S) {
    cast(tl, S, 0, C.bolt);
    const cx = 600;
    const cy = 214;
    const whirl = mk(S.fx, 'g', { opacity: 0 });
    for (let i = 0; i < 6; i++) {
      const e = mk(whirl, 'ellipse', { cx, cy: cy + i * 14, rx: 70 - i * 8, ry: 9 - i * 0.8, fill: 'none', stroke: C.wind, 'stroke-width': 1.2, 'stroke-dasharray': '30 18', opacity: 0.75 });
      tl.fromTo(e, { strokeDashoffset: 0 }, { strokeDashoffset: i % 2 ? 192 : -192, duration: 0.7, ease: 'none', repeat: 3 }, 0.1);
    }
    tl.to(whirl, { opacity: 1, duration: 0.3 }, 0.1);
    tl.to(whirl, { opacity: 0, duration: 0.5 }, 2.2);
    const small = line(S.fx, boltPath(cx - 10, cy - 4, cx + 6, cy + 20, cx - 4, cy + 46, 6, 4), C.bolt, 1.4);
    draw(tl, small, 0.6, 0.12);
    tl.to(small, { opacity: 0, duration: 0.3 }, 0.8);
    tl.to(S.s('foeSwing'), { keyframes: kf([{ scaleX: 0.82 }, { scaleX: 1.06 }, { scaleX: 0.86 }, { scaleX: 1.03 }, { scaleX: 1 }], 1.6, at(652, 160)) }, 0.2);
    const hat = S.s('hat');
    const ho = at(fa.x, fa.y - 56);
    tl.to(hat, { keyframes: [{ x: -40, y: -100, rotation: -260, duration: 0.7, ease: 'power2.out', svgOrigin: ho }, { x: -90, y: 260, rotation: -620, opacity: 0, duration: 1.2, ease: 'power2.in' }] }, 0.3);
    tl.addLabel('peak', 0.75);
    tl.to(S.s('foeA'), { keyframes: kf([{ rotation: 9 }, { rotation: -7 }, { rotation: 5 }, { rotation: 0 }], 1.2, at(fa.x, fa.y)) }, 0.3);
    shake(tl, S.s('foeB'), 0.35, 2.5, 10);
    tl.addLabel('done', 1.6);
    tl.set(hat, { x: 0, y: 0, rotation: 0 }, 3);
    tl.to(hat, { opacity: 1, duration: 0.5 }, 3.05);
  },

  /* Ilu + Bra: a flash as bright as noon looked at straight */
  flash(tl, S) {
    const x = 572;
    const y = 206;
    const seed = glow(S.fx, x, y, 8, C.light);
    tl.fromTo(seed, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.05);
    const ball = glow(S.fx, x, y, 260, C.light);
    tl.fromTo(ball, { opacity: 0, scale: 0.05, svgOrigin: at(x, y) }, { opacity: 1, scale: 1, duration: 0.18, immediateRender: false }, 0.3);
    tl.to(ball, { opacity: 0, scale: 1.15, duration: 0.9 }, 0.48);
    tl.to(seed, { opacity: 0, duration: 0.2 }, 0.32);
    flash(tl, S, 0.3, 0.75, '#fffaf0');
    tl.addLabel('peak', 0.36);
    tl.to(S.s('foeArm'), { rotation: -40, svgOrigin: at(fa.x - 2, fa.y - 43), duration: 0.2 }, 0.35);
    tl.to(S.s('foeA'), { x: 10, rotation: 8, svgOrigin: at(fa.x, fa.y), duration: 0.3, ease: 'power2.out' }, 0.35);
    tl.to(S.s('foeB'), { rotation: 16, svgOrigin: at(fb.x, fb.y), duration: 0.3, ease: 'power2.out' }, 0.38);
    tl.addLabel('done', 1.2);
    tl.to([S.s('foeArm'), S.s('foeA'), S.s('foeB')], { x: 0, rotation: 0, duration: 0.8, ease: 'power2.inOut' }, 2.4);
  },

  /* Kor + Vey: the wind swings their boom across the deck */
  boom(tl, S) {
    cast(tl, S, 0);
    gust(tl, S.fx, 380, 200, 760, 180, 0.05, 8, 50);
    const sw = S.s('foeSwing');
    tl.to(sw, { scaleX: -1, svgOrigin: at(652, 160), duration: 0.6, ease: 'power2.in' }, 0.35);
    tl.to(S.s('foeA'), { rotation: -74, svgOrigin: at(fa.x, fa.y), duration: 0.35, ease: 'power2.in' }, 0.78);
    tl.to(S.s('foeB'), { rotation: -50, svgOrigin: at(fb.x, fb.y), duration: 0.3, ease: 'power2.in' }, 0.66);
    puff(tl, S.fx, fa.x - 30, fa.y, 1.1, 5, '#d8d2c6', -6);
    tl.addLabel('peak', 1.05);
    tl.addLabel('done', 1.4);
    tl.to(sw, { scaleX: 1, duration: 1.2, ease: 'power2.inOut' }, 2.6);
    tl.to([S.s('foeA'), S.s('foeB')], { rotation: 0, duration: 0.8, ease: 'power2.out' }, 2.8);
  },

  /* Dess + Sev: hail out of a small dark cloud */
  hail(tl, S) {
    cast(tl, S, 0, C.ice);
    const cloud = mk(S.fx, 'g', { opacity: 0 });
    for (const [x, y, r] of [
      [560, 150, 24],
      [590, 140, 30],
      [624, 148, 26],
      [652, 156, 20],
      [538, 158, 16],
    ])
      mk(cloud, 'circle', { cx: x, cy: y, r, fill: '#55606e' });
    tl.fromTo(cloud, { opacity: 0, scale: 0.6, svgOrigin: at(596, 150) }, { opacity: 0.92, scale: 1, duration: 0.6, ease: 'power2.out' }, 0.1);
    for (let i = 0; i < 46; i++) {
      const x = rand(526, 680);
      const st = mk(S.fx, 'circle', { cx: x, cy: 0, r: rand(1.1, 1.9), fill: '#f3fbff', opacity: 0 });
      const t = 0.5 + rand(0, 1.6);
      tl.fromTo(st, { y: 166, opacity: 1 }, { y: AT.foeDeck - 2, duration: rand(0.35, 0.5), ease: 'power1.in', immediateRender: false }, t);
      tl.to(st, { y: AT.foeDeck - rand(6, 12), opacity: 0, duration: 0.3, ease: 'power1.out' }, t + 0.5);
    }
    kneel(tl, S.s('foeA'), fa.x, fa.y, 0.7, 0.74, 1.5);
    tl.to(S.s('foeArm'), { rotation: -30, svgOrigin: at(fa.x - 2, fa.y - 43), duration: 0.3, yoyo: true, repeat: 1, repeatDelay: 1.4 }, 0.7);
    tl.addLabel('peak', 1.3);
    tl.addLabel('done', 1.6);
    tl.to(cloud, { opacity: 0, duration: 0.9 }, 2.6);
  },

  /* secret: Lis + Mer + Ren, the unbinding of an island; the old stave of the archipelago takes it back */
  unbind(tl, S) {
    cast(tl, S, 0, C.gold);
    const island = S.s('island');
    const ours = S.s('ours');
    shake(tl, island, 0, 2, 12);
    const crack = S.s('islandCrack');
    tl.to(crack, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut' }, 0.3);
    // the moorings snap
    S.sa('moor').forEach((m, i) => {
      tl.to(m, { opacity: 0, duration: 0.15 }, 0.7 + i * 0.12);
      const path = m as SVGPathElement;
      const mid = path.getPointAtLength(path.getTotalLength() / 2);
      sparks(tl, S.fx, mid.x, mid.y, 0.7 + i * 0.12, 6, C.gold, 14);
    });
    // the island and everything on it begins to leave: rocks first, then the crystals, then the whole of it
    S.sa('bit').forEach((b, i) => {
      tl.to(b, { y: -rand(120, 200), x: rand(-30, 30), rotation: rand(-60, 60), svgOrigin: at(20 + i * 90, 190), duration: 2.2, ease: 'power1.in' }, 0.8 + i * 0.1);
    });
    S.sa('shard').forEach((b, i) => {
      tl.to(b, { y: -rand(260, 380), x: rand(-30, 40), rotation: rand(-90, 90), svgOrigin: at(40 + i * 25, 420), duration: 2.2, ease: 'power1.in' }, 0.6 + i * 0.08);
    });
    tl.to(island, { y: -70, rotation: -4, svgOrigin: at(70, 320), duration: 2, ease: 'power1.in' }, 0.8);
    tl.to(ours, { x: 10, y: -58, rotation: 3.5, svgOrigin: at(220, 330), duration: 2, ease: 'power1.in' }, 0.95);
    tl.to(S.s('me'), { rotation: -8, svgOrigin: at(me.x, me.y), duration: 0.6, ease: 'power2.out' }, 1.1);
    // loose crystals come up out of the cloud sea all over the sky: everything here wants to go
    for (let i = 0; i < 14; i++) {
      const x = rand(20, 780);
      const s = rand(0.6, 1.3);
      const sh = mk(S.back, 'path', { d: `M${x} 0 l${4 * s} ${-5 * s} l${4 * s} ${5 * s} l${-3 * s} ${16 * s} Z`, fill: C.violet, 'fill-opacity': 0.75, stroke: '#efe9ff', 'stroke-width': 0.6, opacity: 0 });
      tl.fromTo(sh, { y: rand(430, 480), opacity: 0 }, { y: rand(-40, 120), opacity: 0.9, rotation: rand(-50, 50), svgOrigin: at(x, 0), duration: rand(1.6, 2.4), ease: 'power1.in', immediateRender: false }, 0.9 + rand(0, 0.8));
      tl.to(sh, { opacity: 0, duration: 0.6 }, 3.3 + rand(0, 0.4));
    }
    // the other crew see the ground leave and grab what they can
    tl.to(S.s('foeA'), { keyframes: kf([{ rotation: -10 }, { rotation: -6 }, { rotation: -9 }], 0.9, at(fa.x, fa.y)) }, 1.2);
    kneel(tl, S.s('foeB'), fb.x, fb.y, 1.3, 0.85, 1.4);
    tl.to(S.cam, { keyframes: kf([{ x: 3 }, { x: -3 }, { x: 2 }, { x: -2 }, { x: 0 }], 0.5) }, 1.2);
    tl.addLabel('peak', 2.7);

    // the old stave of the archipelago wakes: a ring of runes round the island, some of them only half there,
    // the parts nobody remembers; it closes and draws everything back
    const ringC = { x: 140, y: 250 };
    const ring = mk(S.fx, 'g', { opacity: 0 });
    const seq: RuneId[] = ['tal', 'mer', 'ren', 'dess', 'tal', 'hesh', 'mer', 'ren', 'tal', 'kor', 'mer', 'dess', 'ren', 'tal'];
    seq.forEach((id, i) => {
      const a = (i / seq.length) * Math.PI * 2 - Math.PI / 2;
      const x = ringC.x + Math.cos(a) * 210;
      const y = ringC.y + Math.sin(a) * 140;
      const g = mk(ring, 'g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(0.42)` });
      const r = runeById[id];
      const faded = i % 3 === 2;
      for (const d of [r.axis, r.marks]) mk(g, 'path', { d, fill: 'none', stroke: C.gold, 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': faded ? '3 6' : 'none', opacity: faded ? 0.5 : 1 });
    });
    mk(ring, 'ellipse', { cx: ringC.x, cy: ringC.y, rx: 210, ry: 140, fill: 'none', stroke: C.gold, 'stroke-width': 1, 'stroke-dasharray': '2 7', opacity: 0.6 });
    tl.fromTo(ring, { opacity: 0, scale: 1.35, svgOrigin: at(ringC.x, ringC.y) }, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out' }, 2.75);
    tl.to(ring, { rotation: 8, svgOrigin: at(ringC.x, ringC.y), duration: 2.2, ease: 'sine.inOut' }, 2.75);
    const halo = glow(S.back, ringC.x, ringC.y - 20, 230, C.gold);
    tl.fromTo(halo, { opacity: 0 }, { opacity: 0.4, duration: 0.8, yoyo: true, repeat: 1, repeatDelay: 0.8 }, 2.8);
    const old = S.s('oldStave');
    tl.to(old, { opacity: 1, duration: 0.6 }, 3);
    tl.addLabel('done', 3.3);
    tl.to([...S.sa('bit'), ...S.sa('shard')], { x: 0, y: 0, rotation: 0, duration: 1.5, ease: 'power3.inOut', stagger: 0.05 }, 3.3);
    tl.to(island, { y: 0, rotation: 0, duration: 1.5, ease: 'power3.inOut' }, 3.4);
    tl.to(ours, { x: 0, y: 0, rotation: 0, duration: 1.5, ease: 'power3.inOut' }, 3.45);
    tl.to(S.s('me'), { rotation: 0, duration: 0.8, ease: 'power2.inOut' }, 3.6);
    tl.to(S.s('foeA'), { rotation: 0, duration: 0.8, ease: 'power2.inOut' }, 3.6);
    tl.to(ring, { scale: 0.85, opacity: 0, duration: 1, ease: 'power2.in' }, 4.3);
    tl.to(crack, { opacity: 0, duration: 0.8 }, 4.4);
    tl.to(S.sa('moor'), { opacity: 1, duration: 0.8 }, 4.8);
    tl.to(old, { opacity: 0, duration: 1 }, 5);
  },

  /* secret: Aun + Vey + Tal, a toy boat of Tomás Verel's sails off on a steady course */
  toy(tl, S) {
    cast(tl, S, 0, C.gold);
    const x0 = AT.barrelB.x + 30;
    const y0 = AT.ourDeck;
    const boat = mk(S.fx, 'g', { opacity: 0 });
    const hull = mk(boat, 'g', { transform: 'scale(1.5)' });
    mk(hull, 'path', { d: 'M-11 -4 L11 -4 Q10 1 6 3 L-7 3 Q-10 0 -11 -4 Z', fill: '#2b3f58', stroke: C.gold, 'stroke-width': 0.6 });
    mk(hull, 'path', { d: 'M0 -4 L0 -22', stroke: '#2b3f58', 'stroke-width': 1.2 });
    mk(hull, 'path', { d: 'M1 -21 Q9 -14 1 -6 Z', fill: '#e2b26b' });
    mk(hull, 'path', { d: 'M-1 -19 L-8 -6 L-1 -6 Z', fill: '#f0d3a0' });
    const rune = mk(hull, 'circle', { cx: -5, cy: -0.5, r: 1.2, fill: C.violet });
    tl.set(boat, { x: x0, y: y0 }, 0);
    tl.to(boat, { opacity: 1, duration: 0.2 }, 0.15);
    tl.fromTo(rune, { opacity: 0.3 }, { opacity: 1, duration: 0.25, repeat: 9, yoyo: true }, 0.2);
    // it lifts off, thinks, picks a heading and holds it, very seriously, past everyone and out of the sky
    tl.to(boat, { y: y0 - 70, duration: 0.9, ease: 'power2.out' }, 0.25);
    tl.to(boat, { rotation: -4, transformOrigin: '50% 100%', duration: 0.4, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.7);
    tl.to(boat, { x: 860, y: y0 - 100, duration: 3.4, ease: 'none' }, 1.15);
    gust(tl, S.fx, x0 + 10, y0 - 80, 520, y0 - 90, 1.15, 4, 10);
    // the crew over there turn to watch it go by
    tl.to(S.s('foeA'), { rotation: -7, svgOrigin: at(fa.x, fa.y), duration: 0.5, ease: 'power2.out' }, 2.3);
    tl.to(S.s('foeB'), { rotation: -8, svgOrigin: at(fb.x, fb.y), duration: 0.5, ease: 'power2.out' }, 2.7);
    tl.addLabel('peak', 2.4);
    tl.addLabel('done', 2.8);
    tl.to([S.s('foeA'), S.s('foeB')], { rotation: 0, duration: 0.8, ease: 'power2.inOut' }, 4.2);
  },

  /* secret: Ilu + Dess + Lis, a lamp let down through the clouds; something below shines back */
  lamp(tl, S) {
    const x0 = AT.hand.x + 2;
    const y0 = AT.hand.y;
    const lampF = glow(S.back, 0, 0, 10, C.light, 0);
    gsap.set(lampF, { x: x0, y: y0 });
    tl.fromTo(lampF, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0);
    tl.to(lampF, { x: AT.gap.x, y: 300, duration: 0.9, ease: 'sine.inOut' }, 0.3);
    tl.to(lampF, { y: 470, duration: 2.2, ease: 'power1.in' }, 1.2);
    tl.to(lampF, { opacity: 0, duration: 0.6 }, 2.9);
    const below = mk(S.fx, 'g', { opacity: 0 });
    const id = `stb-${Math.random().toString(36).slice(2, 7)}`;
    const g = mk(below, 'radialGradient', { id });
    mk(g, 'stop', { offset: 0, 'stop-color': '#cff2e4', 'stop-opacity': 0.9 });
    mk(g, 'stop', { offset: 1, 'stop-color': '#cff2e4', 'stop-opacity': 0 });
    mk(below, 'ellipse', { cx: AT.gap.x + 6, cy: 478, rx: 90, ry: 26, fill: `url(#${id})` });
    tl.to(below, { opacity: 0.85, duration: 0.7, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 3.5);
    tl.addLabel('peak', 3.6);
    tl.addLabel('done', 3.3);
  },

  /* secret: Kor + Aun + Sev, a cloud twisted up out of the sea and wrung out over your deck */
  rain(tl, S) {
    cast(tl, S, 0, C.ice);
    const d = `M${AT.gap.x} 430 Q${AT.gap.x + 30} 340 ${AT.gap.x - 10} 280 Q${AT.gap.x - 50} 210 300 176`;
    const spout = line(S.back, d, '#f3f7fa', 12, { opacity: 0.5 });
    const spin = line(S.back, d, '#ffffff', 2, { opacity: 0.8, 'stroke-dasharray': '0.03 0.03', 'stroke-dashoffset': 0 });
    draw(tl, spout, 0.2, 1, 'power2.inOut');
    tl.fromTo(spin, { strokeDashoffset: 0 }, { strokeDashoffset: -0.6, duration: 2.4, ease: 'none' }, 0.2);
    tl.fromTo(spin, { opacity: 0 }, { opacity: 0.8, duration: 0.6 }, 0.2);
    tl.to([spout, spin], { opacity: 0, duration: 0.8 }, 1.8);
    const cloud = mk(S.fx, 'g', { opacity: 0 });
    for (const [x, y, r] of [
      [272, 176, 20],
      [300, 166, 26],
      [330, 174, 22],
      [352, 182, 16],
      [252, 184, 14],
    ])
      mk(cloud, 'circle', { cx: x, cy: y, r, fill: '#c9d3dc' });
    tl.fromTo(cloud, { opacity: 0, scale: 0.5, svgOrigin: at(300, 176) }, { opacity: 0.95, scale: 1, duration: 0.8, ease: 'power2.out' }, 1);
    for (let i = 0; i < 44; i++) {
      const x = rand(246, 356);
      const r = mk(S.fx, 'line', { x1: x, y1: 0, x2: x - 2, y2: 8, stroke: '#dcecf6', 'stroke-width': 1, 'stroke-linecap': 'round', opacity: 0 });
      tl.fromTo(r, { y: 190, opacity: 0.8 }, { y: AT.ourDeck - 8, duration: 0.45, ease: 'none', repeat: 3, immediateRender: false }, 1.5 + rand(0, 0.5));
      tl.to(r, { opacity: 0, duration: 0.2 }, 3.4 + rand(0, 0.3));
    }
    const sheen = mk(S.fx, 'line', { x1: 240, y1: AT.ourDeck - 0.5, x2: 362, y2: AT.ourDeck - 0.5, stroke: '#e9f5ff', 'stroke-width': 1.4, opacity: 0 });
    tl.to(sheen, { opacity: 0.8, duration: 0.8 }, 2);
    tl.addLabel('peak', 2.2);
    tl.addLabel('done', 2.2);
    tl.to([cloud, sheen], { opacity: 0, duration: 1 }, 4.2);
  },
};

/* ── staves that argue with themselves ───────────────────────────────────────── */

const FAIL: Record<Failure, Build> = {
  /* rise and weight: the ship heels over */
  heel(tl, S) {
    cast(tl, S, 0);
    const o = at(220, 340);
    tl.to(S.s('ours'), { keyframes: [{ rotation: -8, duration: 0.5, ease: 'power2.out', svgOrigin: o }, { rotation: 5, duration: 0.6, ease: 'sine.inOut', svgOrigin: o }, { rotation: -2.5, duration: 0.5, ease: 'sine.inOut', svgOrigin: o }, { rotation: 0, duration: 0.6, ease: 'sine.out', svgOrigin: o }] }, 0.15);
    tl.to([S.s('barrelA'), S.s('barrelB')], { keyframes: [{ x: -16, duration: 0.5, ease: 'sine.inOut' }, { x: 6, duration: 0.6, ease: 'sine.inOut' }, { x: 0, duration: 0.6, ease: 'sine.inOut' }] }, 0.2);
    tl.to(S.s('me'), { keyframes: kf([{ rotation: -9, ease: 'sine.inOut' }, { rotation: 7, ease: 'sine.inOut' }, { rotation: 0, ease: 'sine.inOut' }], 1.6, at(me.x, me.y)) }, 0.2);
    tl.addLabel('peak', 0.6);
    tl.addLabel('done', 1.4);
  },
  /* bind and release: every knot on your own deck ties and unties */
  tangle(tl, S) {
    cast(tl, S, 0);
    const knots = mk(S.fx, 'g');
    for (const [x, y] of [
      [170, 170],
      [236, 190],
      [120, 220],
      [280, 120],
      [300, 214],
    ]) {
      const k = mk(knots, 'path', { d: `M${x - 6} ${y} C${x - 6} ${y - 9} ${x + 6} ${y - 9} ${x + 4} ${y} C${x + 2} ${y + 7} ${x - 8} ${y + 4} ${x - 2} ${y - 3} L${x + 7} ${y + 6}`, fill: 'none', stroke: C.gold, 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: 0 });
      tl.fromTo(k, { opacity: 0, scale: 0.2, svgOrigin: at(x, y) }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(3)' }, 0.3 + Math.random() * 0.4);
      tl.to(k, { rotation: 360, svgOrigin: at(x, y), duration: 0.8 }, 0.7);
      tl.to(k, { opacity: 0, duration: 0.4 }, 1.8);
    }
    tl.to(S.s('ourSail'), { keyframes: kf([{ scaleX: 0.95 }, { scaleX: 1.03 }, { scaleX: 0.97 }, { scaleX: 1 }], 1, at(200, 90)) }, 0.3);
    tl.to(S.s('ourPennant'), { keyframes: kf([{ rotation: 40 }, { rotation: -20 }, { rotation: 0 }], 1, at(200, 30)) }, 0.3);
    tl.addLabel('peak', 0.9);
    tl.addLabel('done', 1.4);
  },
  /* quiet thunder: a pop and singed hair */
  fizzle(tl, S) {
    const hx = AT.hand.x;
    const hy = AT.hand.y;
    const g = glow(S.fx, hx, hy, 16, C.bolt);
    tl.fromTo(g, { opacity: 0, scale: 0.2, svgOrigin: at(hx, hy) }, { opacity: 1, scale: 1, duration: 0.1, immediateRender: false }, 0.3);
    tl.to(g, { opacity: 0, scale: 1.2, duration: 0.3 }, 0.4);
    sparks(tl, S.fx, hx, hy, 0.3, 5, C.bolt, 12);
    puff(tl, S.fx, hx, hy - 4, 0.38, 5, '#7d838b', -34);
    tl.to(S.s('me'), { x: -4, rotation: -6, svgOrigin: at(me.x, me.y), duration: 0.12, yoyo: true, repeat: 1 }, 0.3);
    tl.addLabel('peak', 0.45);
    tl.addLabel('done', 1.1);
  },
  /* downwind in a calm: the wind comes back at you */
  backwind(tl, S) {
    cast(tl, S, 0);
    gust(tl, S.fx, 520, 210, 120, 220, 0.15, 10, 70);
    tl.to(S.s('ourSail'), { scaleX: -0.55, svgOrigin: at(200, 160), duration: 0.4, ease: 'power2.out' }, 0.35);
    tl.to(S.s('ourPennant'), { scaleX: -1, svgOrigin: at(200, 30), duration: 0.3 }, 0.35);
    tl.to(S.s('me'), { rotation: -10, x: -5, svgOrigin: at(me.x, me.y), duration: 0.3, ease: 'power2.out' }, 0.4);
    tl.addLabel('peak', 0.8);
    tl.addLabel('done', 1.2);
    tl.to(S.s('ourSail'), { scaleX: 1, duration: 0.8, ease: 'power2.inOut' }, 1.8);
    tl.to(S.s('ourPennant'), { scaleX: 1, duration: 0.4 }, 1.8);
    tl.to(S.s('me'), { rotation: 0, x: 0, duration: 0.6 }, 1.6);
  },
  /* let go and grab back: nothing out there, a great deal in the crystal */
  crack(tl, S) {
    const g = glow(S.fx, AT.hand.x, AT.hand.y, 14, C.violet);
    tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.15, yoyo: true, repeat: 3 }, 0.2);
    sparks(tl, S.fx, AT.hand.x, AT.hand.y, 0.4, 7, C.violet, 16);
    tl.to(S.s('meArm'), { rotation: 14, svgOrigin: at(me.x + 3, me.y - 42), duration: 0.15, yoyo: true, repeat: 1 }, 0.4);
    tl.addLabel('peak', 0.5);
    tl.addLabel('done', 1);
  },
};

/* ── any other stave: the first rune decides what is seen ─────────────────────── */

const GENERIC: Record<RuneId, Build> = {
  aun(tl, S) {
    const b = S.s('foeBarrel');
    tl.to(b, { y: -46, duration: 0.7, ease: 'power2.out' }, 0.3);
    tl.to(b, { y: 0, duration: 0.6, ease: 'bounce.out' }, 1.3);
    tl.addLabel('peak', 1);
  },
  dess(tl, S) {
    tl.to(S.s('foe'), { y: 12, duration: 0.5, ease: 'power2.in' }, 0.3);
    kneel(tl, S.s('foeA'), fa.x, fa.y, 0.35, 0.85, 0.6);
    tl.to(S.s('foe'), { y: 0, duration: 0.9, ease: 'power2.out' }, 1.4);
    tl.addLabel('peak', 0.9);
  },
  vey(tl, S) {
    gust(tl, S.fx, 360, 200, 780, 190, 0.1, 9, 60);
    tl.to(S.s('foeSwing'), { scaleX: 0.86, svgOrigin: at(652, 160), duration: 0.4, yoyo: true, repeat: 1, repeatDelay: 0.3 }, 0.45);
    tl.to(S.s('foe'), { rotation: 2.5, svgOrigin: at(640, 330), duration: 0.5, yoyo: true, repeat: 1, repeatDelay: 0.2 }, 0.45);
    tl.addLabel('peak', 0.8);
  },
  kor(tl, S) {
    const b = AT.foeBarrel;
    tl.to(S.s('foeBarrel'), { rotation: 720, svgOrigin: at(b.x, b.y - 14), duration: 1.8, ease: 'power1.inOut' }, 0.3);
    tl.addLabel('peak', 1);
  },
  tal(tl, S) {
    // their rigging locks rigid: every line lit gold and taut, and the crew over there cannot haul a single one
    const rig = S.s('foeRig').getAttribute('d')!;
    const halo = line(S.fx, rig, C.gold, 6, { opacity: 0.3 });
    const lit = line(S.fx, rig, C.gold, 2);
    draw(tl, [halo, lit], 0.2, 0.45, 'power2.out');
    for (const [x, y] of [
      [478, 290],
      [602, 296],
      [700, 296],
      [652, 58],
    ]) {
      const k = glow(S.fx, x, y, 9, C.gold);
      tl.fromTo(k, { opacity: 0, scale: 0.3, svgOrigin: at(x, y) }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, 0.55);
      tl.to(k, { opacity: 0, duration: 0.5 }, 2.1);
    }
    tl.to(S.s('foeArm'), { keyframes: kf([{ rotation: -14 }, { rotation: -10 }, { rotation: -16 }, { rotation: -11 }, { rotation: 0 }], 1.4, at(fa.x - 2, fa.y - 43)) }, 0.6);
    shake(tl, S.s('foeB'), 0.7, 1.5, 10);
    tl.to([halo, lit], { opacity: 0, duration: 0.6 }, 2);
    tl.addLabel('peak', 0.8);
  },
  lis(tl, S) {
    const pen = S.s('foePennant');
    const po = at(676, 26);
    sparks(tl, S.fx, 652, 26, 0.25, 8, C.azure, 26);
    tl.to(pen, { keyframes: [{ x: -10, y: 60, rotation: 40, duration: 0.6, svgOrigin: po, ease: 'sine.inOut' }, { x: -60, y: 200, rotation: -30, duration: 0.8, ease: 'sine.inOut' }, { x: -110, y: 360, rotation: 50, opacity: 0, duration: 0.9, ease: 'sine.inOut' }] }, 0.3);
    tl.addLabel('peak', 0.9);
    tl.set(pen, { x: 0, y: 0, rotation: 0 }, 3);
    tl.to(pen, { opacity: 1, duration: 0.6 }, 3.05);
  },
  mer(tl, S) {
    // a taut line of wind from rail to rail pulls the two ships towards each other
    const d = 'M384 300 Q432 316 484 292';
    const halo = line(S.fx, d, C.gold, 7, { opacity: 0.3 });
    const t = line(S.fx, d, C.gold, 2.2);
    draw(tl, [halo, t], 0.2, 0.35);
    sparks(tl, S.fx, 484, 292, 0.55, 6, C.gold, 18);
    tl.to(S.s('ours'), { x: 8, duration: 0.4, ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 0.7 }, 0.5);
    tl.to(S.s('foe'), { x: -12, rotation: -1.5, svgOrigin: at(640, 320), duration: 0.4, ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 0.7 }, 0.5);
    tl.to([halo, t], { opacity: 0, duration: 0.5 }, 1.9);
    tl.addLabel('peak', 0.85);
  },
  ren(tl, S) {
    // a bright line drawn down the gap, and nobody in a hurry to cross it
    const d = 'M432 90 L432 360';
    const h = line(S.fx, d, C.gold, 10, { opacity: 0.25 });
    const l = line(S.fx, d, C.gold, 2.2);
    draw(tl, [l, h], 0.2, 0.6, 'power1.inOut');
    for (const y of [90, 360]) {
      const g = glow(S.fx, 432, y, 14, C.gold);
      tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.3 }, y === 90 ? 0.2 : 0.75);
      tl.to(g, { opacity: 0, duration: 0.6 }, 2);
    }
    tl.to(S.s('foeA'), { x: 8, duration: 0.35, ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 0.9 }, 0.8);
    tl.to([l, h], { opacity: 0, duration: 0.6 }, 2);
    tl.addLabel('peak', 0.9);
  },
  ilu(tl, S) {
    // very good light over their deck, and an arm up over the eyes
    const x = 590;
    const y = 190;
    const g = glow(S.fx, x, y, 80, C.light);
    tl.fromTo(g, { opacity: 0, scale: 0.2, svgOrigin: at(x, y) }, { opacity: 0.95, scale: 1, duration: 0.6, ease: 'power2.out' }, 0.2);
    const rays = mk(S.fx, 'g', { opacity: 0 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      mk(rays, 'line', { x1: x + Math.cos(a) * 18, y1: y + Math.sin(a) * 18, x2: x + Math.cos(a) * (i % 2 ? 46 : 64), y2: y + Math.sin(a) * (i % 2 ? 46 : 64), stroke: C.light, 'stroke-width': 1.6, 'stroke-linecap': 'round' });
    }
    tl.to(rays, { opacity: 0.8, duration: 0.4 }, 0.35);
    tl.to(rays, { rotation: 30, svgOrigin: at(x, y), duration: 2, ease: 'none' }, 0.35);
    tl.to(S.s('foeArm'), { rotation: -40, svgOrigin: at(fa.x - 2, fa.y - 43), duration: 0.25 }, 0.45);
    tl.to(S.s('foeArm'), { rotation: 0, duration: 0.6 }, 2.2);
    tl.to([g, rays], { opacity: 0, duration: 0.8 }, 1.9);
    tl.addLabel('peak', 0.9);
  },
  sev(tl, S) {
    const f = line(S.fx, `M490 ${AT.foeDeck - 0.5} L790 ${AT.foeDeck - 0.5}`, C.ice, 3);
    const fh = line(S.fx, `M490 ${AT.foeDeck - 1} L790 ${AT.foeDeck - 1}`, C.ice, 9, { opacity: 0.3 });
    draw(tl, [f, fh], 0.2, 0.6);
    for (let i = 0; i < 8; i++) {
      const x = 500 + i * 38;
      const sp = mk(S.fx, 'path', { d: `M${x - 4} ${AT.foeDeck} L${x} ${AT.foeDeck - rand(6, 12)} L${x + 4} ${AT.foeDeck} Z`, fill: 'rgba(216,241,255,0.8)', stroke: '#ffffff', 'stroke-width': 0.6 });
      tl.fromTo(sp, { scaleY: 0, svgOrigin: at(x, AT.foeDeck) }, { scaleY: 1, duration: 0.3, ease: 'back.out(2)' }, 0.25 + i * 0.06);
      tl.to(sp, { opacity: 0, duration: 0.6 }, 2);
    }
    sparks(tl, S.fx, 540, AT.foeDeck - 3, 0.6, 6, '#ffffff', 16);
    kneel(tl, S.s('foeA'), fa.x, fa.y, 0.6, 0.72, 0.5);
    tl.to([f, fh], { opacity: 0, duration: 0.8 }, 2);
    tl.addLabel('peak', 0.95);
  },
  bra(tl, S) {
    const d = boltPath(600, -10, 560, 120, 570, 250, 12, 7);
    const h = line(S.fx, d, C.azure, 7, { opacity: 0.45 });
    const b = line(S.fx, d, C.bolt, 2.2);
    draw(tl, [h, b], 0.3, 0.12, 'none');
    flash(tl, S, 0.42, 0.4);
    sparks(tl, S.fx, 570, 250, 0.42, 10, C.bolt, 30);
    tl.to([h, b], { opacity: 0, duration: 0.3 }, 0.55);
    shake(tl, S.s('foeA'), 0.45, 3, 8);
    puff(tl, S.fx, 570, 250, 0.5, 5, '#9aa3ad', -22);
    tl.addLabel('peak', 0.44);
  },
  hesh(tl, S) {
    // a wave of stillness goes out from your wrist; the wind drops and the pennants hang
    const w = mk(S.fx, 'ellipse', { cx: AT.hand.x, cy: AT.hand.y, rx: 20, ry: 14, fill: 'rgba(200,214,226,0.06)', stroke: 'rgba(230,238,244,0.6)', 'stroke-width': 1.4, 'stroke-dasharray': '2 6', opacity: 0 });
    tl.fromTo(w, { opacity: 1, scale: 0.4, svgOrigin: at(AT.hand.x, AT.hand.y) }, { opacity: 0, scale: 14, duration: 1.4, ease: 'power2.out', immediateRender: false }, 0.15);
    tl.call(() => S.root.classList.add('is-calm'), [], 0.2);
    tl.call(() => S.root.classList.remove('is-calm'), [], 1.8);
    tl.to(S.s('ourPennant'), { rotation: 60, svgOrigin: at(200, 30), duration: 0.6, yoyo: true, repeat: 1, repeatDelay: 0.6 }, 0.25);
    tl.to(S.s('foePennant'), { rotation: 60, svgOrigin: at(652, 26), duration: 0.6, yoyo: true, repeat: 1, repeatDelay: 0.6 }, 0.25);
    tl.addLabel('peak', 0.8);
    tl.to({}, { duration: 0.2 }, 1.9);
  },
};

/* ── the four beats round every stave ───────────────────────────────────────── */

type Pt = [number, number];
interface Beat {
  /** where the streak of the released stave lands; none: the stave works where it is */
  to?: Pt;
  /** the colour of its light */
  col?: string;
  /** the camera pushes in to this scale, about this point */
  zoom?: [number, number, number];
  /** an impact ring where it lands (at `hit`, in the effect's own time; at its peak by default) */
  ring?: boolean;
  hit?: number;
  /** no streak: the effect draws its own way there */
  own?: boolean;
  /** a camera shake: strength, and when (in the effect's own time) */
  shake?: [number, number];
}
const FOE: Pt = [560, 240];
const BEAT: Record<StaveFx | Failure, Beat> = {
  sky: { to: [514, 262], col: C.azure, zoom: [1.12, 520, 210], ring: true, hit: 0.25 },
  disarm: { to: [496, 236], col: C.azure, zoom: [1.2, 495, 230], ring: true, hit: 0.3 },
  weight: { to: [562, 280], col: C.gold, zoom: [1.12, 565, 262], ring: true, hit: 0.3, shake: [3, 0.55] },
  arc: { to: [604, 262], col: C.bolt, zoom: [1.08, 560, 230], own: true, ring: true, hit: 0.6, shake: [4, 0.6] },
  wall: { to: [432, 220], col: C.wind, zoom: [1.1, 450, 230] },
  ice: { to: [510, 262], col: C.ice, zoom: [1.22, 505, 262], ring: true, hit: 0.4 },
  funnel: { to: [640, 360], col: C.wind, ring: true, hit: 0.3, shake: [2, 0.6] },
  calm: { col: '#c7ced6' },
  leap: { col: C.wind, zoom: [1.06, 430, 250] },
  burst: { col: C.violet, zoom: [1.25, 343, 258], shake: [5, 0.42] },
  hang: { to: [146, 290], col: C.azure, zoom: [1.25, 160, 270], ring: true, hit: 0.25 },
  snap: { to: [146, 294], col: C.azure, zoom: [1.12, 170, 250], ring: true, hit: 0.25, shake: [3, 3.72] },
  signal: { col: C.light, own: true },
  keep: { to: [160, 290], col: C.ice, zoom: [1.22, 170, 280], ring: true, hit: 0.3 },
  squall: { to: [600, 214], col: C.wind, zoom: [1.12, 590, 230], ring: true, hit: 0.25, shake: [2, 0.6] },
  flash: { to: [572, 206], col: C.light, zoom: [1.05, 572, 220], shake: [3, 0.32] },
  boom: { to: [700, 200], col: C.wind, zoom: [1.1, 620, 240], shake: [3, 1.05] },
  hail: { to: [596, 150], col: C.ice, zoom: [1.12, 590, 230], ring: true, hit: 0.2 },
  unbind: { col: C.gold },
  toy: { to: [204, 300], col: C.gold },
  lamp: { col: C.light, zoom: [1.08, 432, 380], own: true },
  rain: { to: [432, 400], col: C.ice, zoom: [1.1, 320, 240] },
  heel: { zoom: [1.08, 230, 280], shake: [2, 0.2] },
  tangle: { zoom: [1.08, 220, 200] },
  fizzle: { zoom: [1.3, 343, 250], shake: [3, 0.3] },
  backwind: { zoom: [1.06, 250, 200] },
  crack: { zoom: [1.3, 343, 255], shake: [2, 0.4] },
};
const BEAT_G: Record<RuneId, Beat> = {
  aun: { to: [712, 282], zoom: [1.12, 680, 260] },
  dess: { to: [560, 290], zoom: [1.1, 560, 262], shake: [3, 0.55] },
  vey: { to: [650, 190], zoom: [1.06, 600, 220] },
  kor: { to: [712, 282], zoom: [1.15, 690, 260] },
  tal: { to: [600, 170], zoom: [1.08, 600, 200] },
  lis: { to: [652, 30], zoom: [1.1, 650, 120] },
  mer: { to: [484, 292], zoom: [1.1, 432, 280] },
  ren: { to: [432, 220], zoom: [1.06, 432, 230] },
  ilu: { to: [590, 190], zoom: [1.08, 590, 210] },
  sev: { to: [560, 296], zoom: [1.12, 560, 270] },
  bra: { to: FOE, own: true, zoom: [1.08, 570, 220], shake: [4, 0.44] },
  hesh: {},
};
/** the colour a stave's light takes from the family of its first rune */
const FAMILY_COL: Record<string, string> = { draw: C.azure, bonds: C.gold, qualities: C.violet };

/** where the stave is drawn in light during the charge: over the gap, clear of both ships */
const SIGN = { x: 396, y: 142 };
/** how long the charge takes before the stave is released */
const CHARGE = 0.8;
const WARN = '#f2a07a';

/** the charge: the stave drawn in light inside a gilt ring, fed from the staver's wrist, closed down its axis */
function charge(tl: TL, S: Scene, runes: RuneId[], col: string) {
  const { x, y } = SIGN;
  const g = mk(S.fx, 'g', { opacity: 0 });
  const halo = glow(g, x, y, 96, col, 0.5);
  const ring = mk(g, 'circle', { cx: x, cy: y, r: 58, fill: 'none', stroke: C.gold, 'stroke-width': 1.5, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, opacity: 0.9 });
  const ring2 = mk(g, 'circle', { cx: x, cy: y, r: 66, fill: 'none', stroke: C.gold, 'stroke-width': 1.1, 'stroke-dasharray': '1.5 7', opacity: 0.6 });
  const ticks = mk(g, 'g', {});
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
    const cx = x + Math.cos(a) * 58;
    const cy = y + Math.sin(a) * 58;
    mk(ticks, 'path', { d: `M${cx} ${cy - 5} L${cx + 3.5} ${cy} L${cx} ${cy + 5} L${cx - 3.5} ${cy} Z`, fill: C.gold });
  }
  // the runes, stacked on one axis as on the crystal
  const { at: rows, k } = staveLayout(runes.length);
  const s = 0.38 * k;
  const body = mk(g, 'g', {});
  const parts = runes.map((id, i) => {
    const wrap = mk(body, 'g', { opacity: 0 });
    const r = runeById[id];
    const inner = mk(wrap, 'g', { transform: `translate(${x} ${(y + rows[i] * s).toFixed(2)}) scale(${s.toFixed(3)})` });
    for (const d of [r.axis, r.marks]) mk(inner, 'path', { d, fill: 'none', stroke: '#f6f8ff', 'stroke-width': 3 / 0.38, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    return wrap;
  });
  const top = y + (rows[0] - 42) * s;
  const bottom = y + (rows[rows.length - 1] + 42) * s;
  const axis = line(g, `M${x} ${top.toFixed(1)} V${bottom.toFixed(1)}`, '#fff6dc', 2.6);
  // the thread from the wrist up to the sign
  const thread = line(S.fx, `M${AT.hand.x} ${AT.hand.y} Q${AT.hand.x + 46} ${AT.hand.y - 40} ${x} ${y + 62}`, col, 1.6, { opacity: 0.75 });
  const wrist = glow(S.fx, AT.hand.x, AT.hand.y, 14, col);

  tl.fromTo(g, { opacity: 0, scale: 0.7, svgOrigin: at(x, y) }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, 0.05);
  tl.to(ring, { strokeDashoffset: 0, duration: 0.55, ease: 'power2.inOut' }, 0.1);
  tl.fromTo(ring2, { rotation: 0, svgOrigin: at(x, y) }, { rotation: 120, duration: CHARGE + 0.4, ease: 'none' }, 0);
  tl.fromTo(ticks, { rotation: -45, svgOrigin: at(x, y) }, { rotation: 0, duration: 0.6, ease: 'power3.out' }, 0.1);
  parts.forEach((p, i) => tl.fromTo(p, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 0.18 + i * 0.12));
  tl.fromTo(wrist, { opacity: 0, scale: 0.4, svgOrigin: at(AT.hand.x, AT.hand.y) }, { opacity: 1, scale: 1.3, duration: CHARGE, ease: 'power1.in' }, 0);
  draw(tl, thread, 0.05, 0.35, 'power1.out');
  tl.to(S.s('meArm'), { rotation: -12, svgOrigin: at(me.x + 3, me.y - 42), duration: 0.35, ease: 'power2.out' }, 0);
  draw(tl, axis, CHARGE - 0.25, 0.22, 'power2.in');
  tl.to(halo, { opacity: 0.9, duration: 0.2 }, CHARGE - 0.2);
  return { g, halo, ring, ring2, body, parts, thread, wrist };
}

/** the release: the sign flares and goes; a streak of light flies to where the stave lands */
function release(tl: TL, S: Scene, c: ReturnType<typeof charge>, b: Beat, col: string) {
  const t = CHARGE;
  const { x, y } = SIGN;
  tl.to(c.g, { scale: 1.25, svgOrigin: at(x, y), duration: 0.12, ease: 'power2.out' }, t);
  tl.to(c.g, { scale: 0.5, opacity: 0, duration: 0.3, ease: 'power2.in' }, t + 0.12);
  tl.to([c.thread, c.wrist], { opacity: 0, duration: 0.25 }, t);
  tl.to(S.s('meArm'), { rotation: 0, duration: 0.4, ease: 'power2.out' }, t + 0.05);
  sparks(tl, S.fx, x, y, t, 10, col, 40);
  if (!b.to || b.own) return;
  const [x1, y1] = b.to;
  const cx = (x + x1) / 2;
  const cy = Math.min(y, y1) - 40;
  const d = `M${x} ${y} Q${cx} ${cy} ${x1} ${y1}`;
  const trail = line(S.fx, d, col, 7, { opacity: 0.3 });
  const core = line(S.fx, d, '#ffffff', 2);
  draw(tl, [trail, core], t + 0.04, 0.26, 'power1.in');
  tl.to([trail, core], { opacity: 0, duration: 0.45 }, t + 0.32);
  const head = glow(S.fx, 0, 0, 12, col, 0);
  const p = { k: 0 };
  tl.set(head, { x, y, opacity: 1 }, t + 0.04);
  tl.to(
    p,
    {
      k: 1,
      duration: 0.26,
      ease: 'power1.in',
      onUpdate: () => {
        const k = p.k;
        gsap.set(head, { x: (1 - k) ** 2 * x + 2 * (1 - k) * k * cx + k * k * x1, y: (1 - k) ** 2 * y + 2 * (1 - k) * k * cy + k * k * y1 });
      },
    },
    t + 0.04,
  );
  tl.to(head, { opacity: 0, duration: 0.2 }, t + 0.3);
}

/** a stave that argues with itself: the sign jitters, turns hot, cracks and falls apart */
function breakSign(tl: TL, S: Scene, c: ReturnType<typeof charge>) {
  const t = CHARGE;
  const { x, y } = SIGN;
  const paths = c.body.querySelectorAll('path');
  tl.to(paths, { stroke: WARN, duration: 0.2 }, t - 0.3);
  tl.to(c.body, { keyframes: kf([{ x: -2.5 }, { x: 2.5 }, { x: -2 }, { x: 2 }, { x: -1 }, { x: 0 }], 0.3) }, t - 0.3);
  tl.to(c.halo, { opacity: 0.4, duration: 0.2 }, t - 0.2);
  const crack = line(S.fx, `M${x - 30} ${y - 34} L${x - 6} ${y - 12} L${x - 12} ${y + 4} L${x + 10} ${y + 18} L${x + 4} ${y + 30} L${x + 28} ${y + 40}`, '#ffffff', 1.8);
  draw(tl, crack, t - 0.05, 0.12, 'none');
  tl.to(crack, { opacity: 0, duration: 0.3 }, t + 0.25);
  c.parts.forEach((p, i) => {
    const dir = i % 2 ? 1 : -1;
    tl.to(p, { x: dir * rand(18, 34), y: rand(50, 90), rotation: dir * rand(20, 60), svgOrigin: at(x, y), opacity: 0, duration: 0.8, ease: 'power2.in' }, t + 0.05);
  });
  tl.to([c.ring, c.ring2], { scale: 1.35, opacity: 0, svgOrigin: at(x, y), duration: 0.45, ease: 'power2.out' }, t);
  tl.to(c.halo, { opacity: 0, duration: 0.35 }, t + 0.05);
  tl.to([c.thread, c.wrist], { opacity: 0, duration: 0.25 }, t);
  tl.to(S.s('meArm'), { rotation: 0, duration: 0.4, ease: 'power2.out' }, t + 0.05);
  sparks(tl, S.fx, x, y, t, 12, WARN, 44);
}

/** a ring of light and a few sparks where the stave lands */
function impact(tl: TL, S: Scene, [x, y]: Pt, pos: number, col: string) {
  const r = mk(S.fx, 'circle', { cx: x, cy: y, r: 8, fill: 'none', stroke: col, 'stroke-width': 2.4, opacity: 0 });
  tl.fromTo(r, { opacity: 1, scale: 0.6, svgOrigin: at(x, y) }, { opacity: 0, scale: 6, duration: 0.65, ease: 'power2.out', immediateRender: false }, pos);
  const r2 = mk(S.fx, 'circle', { cx: x, cy: y, r: 8, fill: 'none', stroke: '#ffffff', 'stroke-width': 1, opacity: 0 });
  tl.fromTo(r2, { opacity: 0.9, scale: 0.4, svgOrigin: at(x, y) }, { opacity: 0, scale: 3.6, duration: 0.5, ease: 'power2.out', immediateRender: false }, pos + 0.05);
  const g = glow(S.fx, x, y, 26, col);
  tl.fromTo(g, { opacity: 0.95, scale: 0.5, svgOrigin: at(x, y) }, { opacity: 0, scale: 1.6, duration: 0.6, ease: 'power2.out', immediateRender: false }, pos);
  sparks(tl, S.fx, x, y, pos, 9, col, 34);
}

/** build the paused timeline of a stave on the scene: charge, release, the effect itself, settle */
export function buildFx(kind: FxKind, S: Scene, runes: RuneId[] = [], fails = false): TL {
  const tl = gsap.timeline({ paused: true });
  const fx = gsap.timeline();
  let b: Beat;
  if (kind.startsWith('g:')) {
    const id = kind.slice(2) as RuneId;
    cast(fx, S, 0);
    GENERIC[id](fx, S);
    b = { ...BEAT_G[id], col: FAMILY_COL[runeById[id].family], ring: !!BEAT_G[id].to };
  } else if (kind in NAMED) {
    NAMED[kind as StaveFx](fx, S);
    b = BEAT[kind as StaveFx];
  } else {
    FAIL[kind as Failure](fx, S);
    b = BEAT[kind as Failure];
  }
  if (fx.labels.peak === undefined) fx.addLabel('peak', fx.duration() / 2);
  if (fx.labels.done === undefined) fx.addLabel('done', Math.min(fx.duration(), 1.4));
  const col = b.col ?? (fails ? WARN : C.violet);

  const c = charge(tl, S, runes.length ? runes : ['vey'], fails ? '#e8c9b8' : col);
  if (fails) breakSign(tl, S, c);
  else release(tl, S, c, b, col);
  tl.addLabel('release', CHARGE);
  tl.add(fx, CHARGE);
  const peak = fx.labels.peak;
  const done = fx.labels.done;
  if (b.ring && b.to && !fails) impact(tl, S, b.to, CHARGE + (b.hit ?? peak), col);
  // the camera pushes in on where it lands, and eases back once the stave has had its moment
  if (b.zoom) {
    const [z, zx, zy] = b.zoom;
    tl.to(S.cam, { scale: z, svgOrigin: at(zx, zy), duration: 0.75, ease: 'power2.inOut' }, CHARGE - 0.1);
    tl.to(S.cam, { scale: 1, svgOrigin: at(zx, zy), duration: 1.1, ease: 'power2.inOut' }, CHARGE + Math.max(peak + 0.9, done + 0.3));
  }
  if (b.shake) {
    const [amp, when] = b.shake;
    const frames = Array.from({ length: 8 }, (_, i) => (i === 7 ? { x: 0, y: 0 } : { x: (i % 2 ? -1 : 1) * amp * (1 - i / 8), y: (i % 3 ? 1 : -1) * amp * 0.5 * (1 - i / 8) }));
    tl.to(S.cam, { keyframes: kf(frames, 0.4) }, CHARGE + when);
  }
  tl.addLabel('peak', CHARGE + peak);
  tl.addLabel('done', CHARGE + done);
  return tl;
}

/** clear the effect layers and whatever a stave left on the scene */
export function clearFx(S: Scene) {
  S.fx.replaceChildren();
  S.back.replaceChildren();
  // every moved part goes back to its drawn place, and GSAP forgets the points it turned it about, so origins
  // from one stave never leak into the next
  for (const el of [S.svg, ...Array.from(S.svg.querySelectorAll<SVGElement>('[data-s]'))]) {
    if (el !== S.svg) el.removeAttribute('transform');
    el.removeAttribute('data-svg-origin');
    el.style.removeProperty('transform');
    el.style.removeProperty('translate');
    el.style.removeProperty('rotate');
    el.style.removeProperty('scale');
    el.style.removeProperty('opacity');
    el.style.removeProperty('stroke-dashoffset');
    el.style.removeProperty('transform-origin');
    delete (el as unknown as { _gsap?: unknown })._gsap;
  }
  S.root.classList.remove('is-calm');
  S.dark(false);
}
