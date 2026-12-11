import { reduced } from './core';

/**
 * A row of cards that becomes a swipeable carousel on phones (≤ 768px): the list itself scrolls sideways with snap
 * (styles: `.mslider` in styles/global.css), and this adds the nav under it — two small faceted arrows and a gold mark
 * per card, synced with the scroll and clickable. With the list focused, ←/→/Home/End move between cards.
 * On wider screens the list keeps its own grid, the nav is hidden and the list is not a tab stop.
 *
 * Markup: `<ul class="… mslider" data-mslider>`; optional `data-mslider-label` names the carousel for screen readers.
 * When another card comes to rest, the list fires `mslider:change` with the card's index in `detail`.
 */
const MQ = '(max-width: 768px)';
// the interface words in the page's language (layouts/Base.astro puts them on <html data-ui>)
const UI = { carousel: 'carousel', cards: 'Cards', prev: 'Previous card', next: 'Next card', of: '{n} of {total}' };
try {
  Object.assign(UI, JSON.parse(document.documentElement.dataset.ui ?? '{}'));
} catch {}

export function initMobileSlider(list: HTMLElement) {
  if (list.dataset.msliderReady) return;
  list.dataset.msliderReady = '1';
  const items = [...list.children] as HTMLElement[];
  if (items.length < 2) return;
  const n = items.length;
  const label = list.dataset.msliderLabel ?? UI.cards;
  const mq = matchMedia(MQ);

  const nav = document.createElement('div');
  nav.className = 'mslider__nav';
  const arrow = (dir: -1 | 1) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `mslider__arrow mslider__arrow--${dir < 0 ? 'prev' : 'next'}`;
    b.setAttribute('aria-label', dir < 0 ? UI.prev : UI.next);
    b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${dir < 0 ? 'M10 3 L5 8 L10 13' : 'M6 3 L11 8 L6 13'}"/></svg>`;
    b.addEventListener('click', () => go(cur + dir));
    return b;
  };
  const prev = arrow(-1);
  const next = arrow(1);
  const dotsBox = document.createElement('div');
  dotsBox.className = 'mslider__dots';
  const dots = items.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mslider__dot';
    b.setAttribute('aria-label', UI.of.replace('{n}', String(i + 1)).replace('{total}', String(n)));
    b.addEventListener('click', () => go(i));
    dotsBox.append(b);
    return b;
  });
  nav.append(prev, dotsBox, next);
  list.after(nav);

  // where the list has to be scrolled for card i to sit at the start (the last ones stop at the end);
  // the list is positioned while it is a carousel, so offsetLeft is measured from its own padding edge
  let pad = 0;
  const measure = () => (pad = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0);
  const target = (i: number) => {
    const max = list.scrollWidth - list.clientWidth;
    return Math.max(0, Math.min(max, items[i].offsetLeft - pad));
  };
  let cur = -1;
  const mark = (i: number) => {
    if (i === cur) return;
    cur = i;
    dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
    if (mq.matches) list.dispatchEvent(new CustomEvent('mslider:change', { detail: i }));
  };
  const go = (i: number) => {
    const j = Math.max(0, Math.min(n - 1, i));
    list.scrollTo({ left: target(j), behavior: reduced ? 'auto' : 'smooth' });
    mark(j);
  };
  // the card whose resting place is nearest to the current scroll
  const sync = () => {
    const x = list.scrollLeft;
    let best = 0;
    let dist = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(target(i) - x);
      if (d < dist - 0.5) {
        dist = d;
        best = i;
      }
    }
    mark(best);
  };
  list.addEventListener('scroll', sync, { passive: true });
  list.addEventListener('keydown', (e) => {
    if (e.target !== list) return; // controls inside the cards keep their own keys
    let j = -1;
    if (e.key === 'ArrowRight') j = cur + 1;
    else if (e.key === 'ArrowLeft') j = cur - 1;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = n - 1;
    if (j < 0) return;
    e.preventDefault();
    go(j);
  });

  const apply = () => {
    if (mq.matches) {
      list.tabIndex = 0;
      list.setAttribute('aria-roledescription', UI.carousel);
      list.setAttribute('aria-label', label);
      measure();
      cur = -1;
      sync();
    } else {
      list.removeAttribute('tabindex');
      list.removeAttribute('aria-roledescription');
      list.removeAttribute('aria-label');
    }
  };
  // the cards beyond the first are off to the side, where a lazy picture waits until it is half swiped in and
  // shows an empty frame meanwhile: once the carousel comes near the screen, all its pictures load
  eagerNear(list);

  mq.addEventListener('change', apply);
  new ResizeObserver(() => {
    if (!mq.matches) return;
    measure();
    sync();
  }).observe(list);
  apply();
}

/** Turn the lazy pictures inside `root` eager once it comes within `margin` of the screen (vertically). */
export function eagerNear(root: Element, margin = 900) {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      root.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((im) => (im.loading = 'eager'));
    },
    { rootMargin: `${margin}px 0px` },
  );
  io.observe(root);
}

/** Every carousel on the page. */
export function initMobileSliders(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-mslider]').forEach(initMobileSlider);
}
