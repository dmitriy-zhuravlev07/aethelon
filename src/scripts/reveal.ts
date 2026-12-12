import { gsap, ScrollTrigger, reduced } from './core';

/** Fade-and-rise for anything marked [data-reveal]. data-reveal-delay adds a stagger in seconds. */
export function initReveal() {
  const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
  if (reduced) {
    items.forEach((el) => gsap.set(el, { opacity: 1, y: 0 }));
    return;
  }
  // phones scroll a whole screen with one flick: there the blocks start rising as soon as their top comes in,
  // and rise faster, so the reader never lands on an empty space waiting for them
  const quick = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
  ScrollTrigger.batch(items, {
    start: quick ? 'top bottom' : 'top 88%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: quick ? 0.7 : 1.1,
        ease: 'expo.out',
        stagger: quick ? 0.05 : 0.08,
        delay: (_i: number, el: HTMLElement) => Number(el.dataset.revealDelay ?? 0),
      }),
  });
}
