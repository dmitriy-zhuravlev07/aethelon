import { ScrollTrigger, clamp, getLenis, reduced, whenVisible } from '../../core';

/**
 * What the two pinned "How … lives" blocks share (the sails of Altessa, the clouds of Revenne): a row of tabs
 * with a panel each, a tall track the stage is pinned in on wide screens, the scroll split into stretches that
 * choose the picture one step at a time, and a loop that runs only while the track is near the screen.
 * Each page keeps its own camera, its own panel box and its own drawing.
 */

/** the chosen tab is selected and the only one in the tab order */
export function markTabs(tabs: HTMLButtonElement[], i: number) {
  tabs.forEach((t, k) => {
    t.setAttribute('aria-selected', String(k === i));
    t.tabIndex = k === i ? 0 : -1;
  });
}

/** the chosen panel comes in, the one that was on goes out */
export function swapPanels(panels: HTMLElement[], i: number) {
  panels.forEach((p, k) => {
    const on = k === i;
    if (on && !p.classList.contains('is-on') && p.classList.contains('is-out')) {
      // a panel that has fully gone comes back from below, not from where it left
      if (getComputedStyle(p).visibility === 'hidden') {
        p.style.transition = 'none';
        p.classList.remove('is-out');
        void p.offsetWidth;
        p.style.transition = '';
      } else p.classList.remove('is-out');
    }
    if (!on && p.classList.contains('is-on')) p.classList.add('is-out');
    p.classList.toggle('is-on', on);
  });
}

/** phones: the row of tabs slides, and the chosen tab is brought to its middle */
export function centreTab(tabRow: HTMLElement, tabs: HTMLButtonElement[], i: number, changed: boolean) {
  if (tabRow.scrollWidth <= tabRow.clientWidth) return;
  const t = tabs[i];
  tabRow.scrollTo({ left: t.offsetLeft - (tabRow.clientWidth - t.offsetWidth) / 2, behavior: reduced || !changed ? 'auto' : 'smooth' });
}

/** phones: the text is under the picture; when the picture is tapped, bring the text up if it is out of sight */
export function bringTextUp(cart: HTMLElement, tabRow: HTMLElement) {
  const r = cart.getBoundingClientRect();
  if (r.top > window.innerHeight * 0.7 || r.bottom < 80) {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(tabRow, { offset: -90, duration: 1.1 });
    else tabRow.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }
}

/** the arrows (and Home, End) move along the row of tabs */
export function tabKeys(tabRow: HTMLElement, n: number, current: () => number, go: (k: number) => void) {
  tabRow.addEventListener('keydown', (e) => {
    const c = current();
    let k = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') k = (c + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') k = (c + n - 1) % n;
    else if (e.key === 'Home') k = 0;
    else if (e.key === 'End') k = n - 1;
    if (k < 0) return;
    e.preventDefault();
    go(k);
  });
}

/**
 * The scroll of the track, split into stretches by `weights` (a longer stretch for a picture the reader should
 * settle on). The picture follows the stretch one step at a time, never faster than one step every `step` ms,
 * and a fling or a dragged scrollbar goes straight to its picture in one move. A picture chosen by hand is held
 * until the reader scrolls into another stretch.
 */
export function followTrack(o: {
  track: HTMLElement;
  weights: number[];
  step: number;
  pinned: () => boolean;
  current: () => number;
  select: (i: number) => void;
}) {
  const n = o.weights.length;
  const total = o.weights.reduce((a, b) => a + b, 0);
  const segOf = (p: number) => {
    let acc = 0;
    const at = clamp(p) * total;
    for (let k = 0; k < n; k++) {
      if (at < acc + o.weights[k]) return k + (at - acc) / o.weights[k];
      acc += o.weights[k];
    }
    return n - 0.001;
  };
  let seg = 0;
  let followed = 0;
  let heldAt: number | null = null;
  let lastStep = 0;
  const followTo = (p: number) => {
    seg = segOf(p);
    // a picture is let go only well into the next stretch, so a nudge of the wheel never changes it
    if (seg < followed - 0.2 || seg > followed + 1.2) followed = Math.min(n - 1, Math.max(0, Math.floor(seg)));
    if (heldAt !== null && followed !== heldAt) heldAt = null;
  };
  ScrollTrigger.create({
    trigger: o.track,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => followTo(self.progress),
    onRefresh: (self) => followTo(self.progress),
  });
  return {
    /** where the scroll is, in stretches */
    seg: () => seg,
    /** a picture chosen by hand: hold it while the reader stays in this stretch */
    hold: () => {
      heldAt = followed;
    },
    /** forget a held picture (the layout switched between phone and wide) */
    release: () => {
      heldAt = null;
    },
    /** called every frame: take the next step towards the stretch the reader is in */
    step: (now: number) => {
      const current = o.current();
      if (!o.pinned() || heldAt !== null || followed === current) return;
      if (Math.abs(followed - current) >= 2) {
        lastStep = now;
        o.select(followed);
        return;
      }
      if (now - lastStep < o.step) return;
      lastStep = now;
      o.select(followed);
    },
  };
}

/** a frame loop that runs only while the track is near the screen, and never with reduced motion */
export function loopNear(track: HTMLElement, frame: (now: number) => void, onStart: () => void) {
  let running = false;
  let raf = 0;
  const loop = (now: number) => {
    frame(now);
    if (running) raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (running || reduced) return;
    running = true;
    onStart();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  whenVisible(track, (v) => (v ? start() : stop()), '100px');
  return { running: () => running };
}

/** measure again when any of the boxes changes size (once it has settled) and once the page has loaded */
export function remeasure(boxes: Element[], again: () => void) {
  let rt = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(again, 120);
  });
  boxes.forEach((b) => ro.observe(b));
  window.addEventListener('load', again);
}
