import { gsap, reduced, finePointer } from './core';

/**
 * An astrolabe for a cursor: a gold four-point star that follows exactly,
 * a slow ring with four ticks that trails behind, and a few sparks shed on movement.
 * Interactive elements (and anything with data-cursor) open the ring; data-cursor-color tints it,
 * data-cursor-drag adds two arrows for things you turn or pull.
 */
export function initCursor() {
  if (!finePointer || reduced) return;
  const root = document.querySelector<HTMLElement>('[data-cursor-root]');
  if (!root) return;
  const star = root.querySelector<HTMLElement>('.cur__star')!;
  const ring = root.querySelector<HTMLElement>('.cur__ring')!;
  const drag = root.querySelector<HTMLElement>('.cur__drag');
  const glow = root.querySelector<HTMLElement>('.cur__glow')!;
  const sparks = root.querySelector<HTMLElement>('.cur__sparks')!;

  const pos = { x: -100, y: -100 };
  const rp = { x: -100, y: -100 };
  let shown = false;
  let lastSpark = 0;
  let lx = 0;
  let ly = 0;

  const pool: HTMLElement[] = Array.from({ length: 16 }, () => {
    const s = document.createElement('i');
    sparks.appendChild(s);
    return s;
  });
  let pi = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!shown) {
        shown = true;
        rp.x = pos.x;
        rp.y = pos.y;
        root.classList.add('is-on');
        document.documentElement.classList.add('has-cursor');
      }
      const now = performance.now();
      const d = Math.hypot(pos.x - lx, pos.y - ly);
      if (now - lastSpark > 45 && d > 14) {
        lastSpark = now;
        lx = pos.x;
        ly = pos.y;
        const s = pool[pi++ % pool.length];
        s.style.left = `${pos.x + (Math.random() - 0.5) * 6}px`;
        s.style.top = `${pos.y + (Math.random() - 0.5) * 6}px`;
        s.style.setProperty('--dx', `${(Math.random() - 0.5) * 18}px`);
        s.style.setProperty('--dy', `${8 + Math.random() * 16}px`);
        s.classList.remove('go');
        void s.offsetWidth;
        s.classList.add('go');
      }
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    shown = false;
    root.classList.remove('is-on');
  });
  window.addEventListener('pointerdown', () => root.classList.add('is-down'));
  window.addEventListener('pointerup', () => root.classList.remove('is-down'));

  let current: Element | null = null;
  document.addEventListener('pointerover', (e) => {
    // things you can turn or pull get two little arrows beside the star
    root.classList.toggle('is-drag', !!(e.target as Element).closest('[data-cursor-drag]'));
    const t = (e.target as Element).closest('[data-cursor], a, button, [role="button"], [tabindex="0"]');
    if (t === current) return;
    current = t;
    const color = t?.getAttribute('data-cursor-color') ?? '';
    root.classList.toggle('is-hover', !!t);
    root.style.setProperty('--cur-c', color || 'var(--gold)');
  });

  gsap.ticker.add(() => {
    rp.x += (pos.x - rp.x) * 0.2;
    rp.y += (pos.y - rp.y) * 0.2;
    star.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    ring.style.transform = `translate3d(${rp.x}px, ${rp.y}px, 0)`;
    if (drag) drag.style.transform = `translate3d(${rp.x}px, ${rp.y}px, 0)`;
    glow.style.transform = `translate3d(${rp.x}px, ${rp.y}px, 0) scale(${root.classList.contains('is-hover') ? 1 : 0.4})`;
  });
}
