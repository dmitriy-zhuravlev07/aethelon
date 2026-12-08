import { reduced, clamp, lerp } from '../core';
import { bringTextUp, centreTab, followTrack, loopNear, markTabs, remeasure, swapPanels, tabKeys } from './shared/pinned-tabs';

/**
 * The painted sky on the Revenne page.
 * Wide screens: the sky is pinned while its track scrolls by. The scroll is split into six stretches (the first
 * one longer, so the reader can settle); the camera comes down through them with the page, from night to dawn, and the chosen cloud follows
 * one stretch at a time, never faster than one step every STEP ms. A click or a tab holds its cloud until the
 * reader scrolls into another stretch.
 * Phones and reduced motion: nothing is pinned; the camera moves to whichever cloud is chosen.
 * A change of cloud is a timed crossfade, not a chase: each cloud tweens its focus from wherever it is, so a fast
 * scroll or a hidden tab can never leave one half-way, and a cloud in passage drifts and mists over.
 */

// where each cloud lives in the sky: across (share of width), up (in screen heights) and how near it is
const HOME = [
  { x: 0.3, z: 0.95 },
  { x: 0.7, z: 0.7 },
  { x: 0.26, z: 0.85 },
  { x: 0.72, z: 0.65 },
  { x: 0.33, z: 0.8 },
  { x: 0.67, z: 0.75 },
];
const GAP = 0.75; // sky between two clouds, in screen heights
const SKY_TOP = (HOME.length - 1) * GAP;
const STEP = 1400;
// one change of cloud: the old one sinks back and mists over while the new one rises in, overlapping
const DUR = 1150;
const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
// the first cloud hangs highest: the reader scrolls down, the camera comes down with them, night to dawn
const skyOf = (i: number) => (HOME.length - 1 - i) * GAP;

export function initClouds(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('[data-rv-track]')!;
  const view = root.querySelector<HTMLElement>('[data-rv-view]')!;
  const strip = root.querySelector<HTMLElement>('[data-rv-strip]')!;
  const cart = root.querySelector<HTMLElement>('[data-rv-cart]')!;
  const hazes = [...root.querySelectorAll<HTMLElement>('[data-rv-haze]')];
  const fars = [...root.querySelectorAll<HTMLImageElement>('[data-rv-far]')];
  const clouds = [...root.querySelectorAll<HTMLElement>('[data-rv-cloud]')];
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-rv-tab]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-rv-panel]')];
  const tabRow = root.querySelector<HTMLElement>('[data-rv-tabs]')!;
  const panelBox = root.querySelector<HTMLElement>('[data-rv-panels]')!;
  const tints: string[] = JSON.parse(root.dataset.tints || '[]');
  const narrow = window.matchMedia('(max-width: 900px)');
  const n = clouds.length;
  const pinned = () => !narrow.matches && !reduced;

  /* ---------- choosing a cloud ---------- */
  let current = 0;
  /* phones: the cartouche follows its text's height, easing from the old text's height to the new one
     (growing at once, so the new text has room as it rises; shrinking a beat later, once the old has misted over) */
  let fitTimer = 0;
  const fitPanels = (from: number) => {
    clearTimeout(fitTimer);
    panelBox.style.transition = 'none';
    panelBox.style.height = '';
    if (!narrow.matches || reduced) return;
    const to = panelBox.offsetHeight;
    if (Math.abs(to - from) < 1) return;
    panelBox.style.height = `${from}px`;
    void panelBox.offsetHeight;
    const grow = to > from;
    panelBox.style.transition = `height ${grow ? '0.6s 0s' : '0.7s 0.35s'} cubic-bezier(0.65, 0, 0.35, 1)`;
    panelBox.style.height = `${to}px`;
    fitTimer = window.setTimeout(() => {
      panelBox.style.transition = '';
      panelBox.style.height = '';
    }, grow ? 650 : 1100);
  };
  /* phones: the tab row fades out at whichever end still hides tabs */
  const fadeTabs = () => {
    const max = tabRow.scrollWidth - tabRow.clientWidth;
    const x = tabRow.scrollLeft;
    tabRow.classList.toggle('has-l', max > 2 && x > 2);
    tabRow.classList.toggle('has-r', max > 2 && x < max - 2);
  };
  tabRow.addEventListener('scroll', fadeTabs, { passive: true });

  const select = (i: number, opts: { focus?: boolean; user?: boolean; fromSky?: boolean } = {}) => {
    const changed = i !== current;
    const boxFrom = changed ? panelBox.offsetHeight : 0;
    current = i;
    if (opts.user) follow.hold();
    markTabs(tabs, i);
    swapPanels(panels, i);
    if (changed) fitPanels(boxFrom);
    retarget(performance.now());
    cart.style.setProperty('--rvpc', tints[i] ?? '#ece6da');
    if (opts.focus) tabs[i].focus();
    centreTab(tabRow, tabs, i, changed);
    // on a phone the text is under the sky: bring it up when a cloud is tapped
    if (opts.fromSky && narrow.matches) bringTextUp(cart, tabRow);
    if (reduced) requestAnimationFrame(() => frame(performance.now()));
  };
  tabs.forEach((t, k) => t.addEventListener('click', () => select(k, { user: true })));
  tabKeys(tabRow, n, () => current, (k) => select(k, { focus: true, user: true }));
  clouds.forEach((c, k) => c.addEventListener('click', () => select(k, { user: true, fromSky: true })));

  /* ---------- the scroll: six stretches, the first one longer ---------- */
  const follow = followTrack({
    track,
    weights: Array.from({ length: n }, (_, k) => (k === 0 ? 1.6 : 1)),
    step: STEP,
    pinned,
    current: () => current,
    select: (i) => select(i),
  });

  /* ---------- the sky in motion ---------- */
  let W = 0;
  let H = 0;
  let slot = { x: 0, y: 0, w: 0 };
  const farW: number[] = fars.map(() => 0);
  const measure = () => {
    const r = view.getBoundingClientRect();
    W = r.width;
    H = r.height;
    if (narrow.matches) {
      // the band is only a little taller than the cloud: it sits low in it, just over the tabs
      const w = Math.min(W * 0.98, H * 1.45);
      slot = { x: W / 2, y: Math.max(w / 3 + 4, H - w / 3 - Math.max(6, H * 0.03)), w };
    } else {
      // the chosen cloud sits in the space left of the cartouche
      const c = cart.getBoundingClientRect();
      const left = Math.max(0, (W - Math.min(W, 1400)) / 2);
      const areaL = left + 16;
      const areaR = c.left - r.left - 12;
      const top = 76 + 10;
      const bottom = H - 90;
      const w = Math.max(240, Math.min((areaR - areaL) * 1.08, (bottom - top) * 1.5 * 0.92, 980));
      slot = { x: (areaL + areaR) / 2, y: (top + bottom) / 2, w };
    }
    for (const c of clouds) c.style.width = `${slot.w.toFixed(0)}px`;
    fadeTabs();
    fars.forEach((f, k) => {
      const w = (Number(f.dataset.w) * Math.max(W, 600)).toFixed(0);
      f.style.width = `${w}px`;
      // kept here, so the frame never has to ask the page for it
      farW[k] = Number(w);
    });
  };

  // focus: 0 at home in the sky, 1 in the slot beside the cartouche; each change of cloud is a tween
  const focus: number[] = clouds.map((_, k) => (k === 0 ? 1 : 0));
  const tween: ({ from: number; to: number; t0: number; dur: number } | null)[] = clouds.map(() => null);
  // +1 for the cloud coming in, -1 for those leaving: it decides which way a cloud in passage drifts
  const rise: number[] = clouds.map((_, k) => (k === 0 ? 1 : -1));
  function retarget(now: number) {
    focus.forEach((f, k) => {
      const to = k === current ? 1 : 0;
      const t = tween[k];
      if ((t ? t.to : f) === to) return;
      const d = Math.abs(to - f);
      tween[k] = d < 0.001 ? null : { from: f, to, t0: now, dur: DUR * Math.max(0.5, d) };
      if (d < 0.001) focus[k] = to;
    });
  }
  const tick = (now: number) => {
    tween.forEach((t, k) => {
      if (!t) return;
      const p = clamp((now - t.t0) / t.dur);
      focus[k] = t.from + (t.to - t.from) * easeInOut(p);
      if (p >= 1) tween[k] = null;
    });
  };
  let cam = 0;
  let time = 0;
  const camTarget = () => (pinned() ? SKY_TOP - (follow.seg() - 0.5) * GAP : skyOf(current));

  const render = () => {
    const camU = clamp((cam + 0.6) / (SKY_TOP + 1.2));
    // the strip: dawn at the bottom of it when the camera is low, deep night when it is high
    const stripH = H * 4.2;
    strip.style.transform = `translate3d(0, ${(-(stripH - H) * (1 - camU)).toFixed(1)}px, 0)`;
    hazes.forEach((h, k) => {
      const z = Number(h.dataset.rvHaze);
      const y = H * (0.15 + k * 0.32) + ((cam * (0.3 + z * 0.5)) % 1.6) * H - H * 0.4;
      h.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    });
    fars.forEach((f, k) => {
      const z = Number(f.dataset.z);
      const w = farW[k] || 300;
      const x = Number(f.dataset.x) * W - w / 2 + Math.sin(time * 0.05 + k) * 14;
      const y = H * 0.5 + (cam - Number(f.dataset.y)) * H * (0.25 + z) - (w / 1.5) / 2;
      f.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });
    clouds.forEach((c, i) => {
      const h = HOME[i];
      const par = 0.55 + 0.45 * h.z;
      let hx = h.x * W;
      const hy = H * 0.5 + (cam - skyOf(i)) * H * par;
      let s = 0.42 + 0.28 * h.z;
      let o = 0.5 + 0.4 * h.z;
      if (narrow.matches) s *= 0.8;
      // the others part round whichever cloud holds the slot, by as much as it holds it: no snap mid-change
      let F = 0;
      for (let k = 0; k < n; k++) if (k !== i && focus[k] > F) F = focus[k];
      const near = Math.exp(-Math.abs(hy - slot.y) / (H * 0.6));
      hx += Math.sign(hx - slot.x || 1) * F * W * 0.17 * near;
      o *= 1 - 0.45 * F;
      s *= 1 - 0.1 * F;
      const f = focus[i];
      const drift = reduced ? 0 : 1;
      // in passage (f between 0 and 1) a cloud mists over: the leaving one more, drifting up and spreading
      // a little as it thins; the coming one less, rising in from just below
      const b = reduced ? 0 : 4 * f * (1 - f);
      const lv = (1 - rise[i]) / 2;
      const x = lerp(hx, slot.x, f) + Math.sin(time * 0.12 + i * 1.7) * 10 * drift;
      const y = lerp(hy, slot.y, f) + Math.sin(time * 0.09 + i) * 6 * drift + rise[i] * b * H * 0.035;
      const sc = lerp(s, 1, f) * (1 + 0.05 * b * lv);
      const op = lerp(o, 1, f) * (1 - b * (0.22 + 0.4 * lv));
      const blur = b * (2.5 + 4.5 * lv);
      c.style.transform = `translate3d(${(x - slot.w / 2).toFixed(1)}px, ${(y - slot.w / 3).toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
      c.style.opacity = op.toFixed(3);
      c.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : '';
      // the coming cloud above all, the leaving ones above the sky until they are home
      c.style.zIndex = String(i === current ? 30 : f > 0.01 ? 20 + Math.round(f * 8) : Math.round(h.z * 10));
    });
  };

  let last = 0;
  const frame = (now: number) => {
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
    last = now;
    if (!W) measure();
    if (reduced) {
      // still: everything goes straight to its place
      cam = camTarget();
      focus.forEach((_, k) => {
        focus[k] = k === current ? 1 : 0;
        tween[k] = null;
      });
      render();
      return;
    }
    time += dt;
    follow.step(now);
    const ct = camTarget();
    const ease = 1 - Math.exp(-dt * (pinned() ? 5 : 2.2));
    cam += (ct - cam) * ease;
    tick(now);
    const re = 1 - Math.exp(-dt * 7);
    rise.forEach((v, k) => (rise[k] = v + ((k === current ? 1 : -1) - v) * re));
    render();
  };

  const loop = loopNear(track, frame, () => (last = 0));

  select(0);
  cam = camTarget();
  measure();
  frame(performance.now());
  remeasure([view, cart, tabRow], () => {
    measure();
    if (!loop.running()) frame(performance.now());
  });
  // keep the hold logic honest when the layout switches between phone and wide
  narrow.addEventListener('change', () => {
    follow.release();
    measure();
  });
}
