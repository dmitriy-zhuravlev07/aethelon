import { gsap, ScrollTrigger, reduced } from './core';

/** Fade-and-rise for anything marked [data-reveal]. data-reveal-delay adds a stagger in seconds. */
export function initReveal() {
  const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
  if (reduced) {
    items.forEach((el) => gsap.set(el, { opacity: 1, y: 0 }));
    return;
  }
  ScrollTrigger.batch(items, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: 1.1,
        ease: 'expo.out',
        stagger: 0.08,
        delay: (_i: number, el: HTMLElement) => Number(el.dataset.revealDelay ?? 0),
      }),
  });
}
