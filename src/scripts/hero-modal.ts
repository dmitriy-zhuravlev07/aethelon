import { gsap, reduced } from './core';
import { openDialog, closeDialog, onDismiss } from './modal';
import type { ModalHero } from './hero-cards';

export type { ModalHero };

/**
 * The character card used on the home page web and on the world pages.
 * Two pictures with a slider, a fixed header, a scrolling story with abilities and ties.
 * A hero without pictures yet gets a quiet placeholder instead of the slider.
 * `get` may answer later (a card fetched from /{lang}/heroes.json); a hero it cannot find is not opened.
 */
type Get = (slug: string) => ModalHero | undefined | Promise<ModalHero | undefined>;

export function initHeroModal(dlg: HTMLDialogElement, get: Get) {
  const imgs = [...dlg.querySelectorAll<HTMLImageElement>('.hm__img')];
  const dots = [...dlg.querySelectorAll<HTMLButtonElement>('.hm__dot')];
  const f = (k: string) => dlg.querySelector<HTMLElement>(`[data-f="${k}"]`)!;
  const scroller = dlg.querySelector<HTMLElement>('[data-hm-scroll]')!;
  const rest = dlg.querySelector<HTMLElement>('[data-hm-rest]')!;
  const media = dlg.querySelector<HTMLElement>('.hm__media')!;
  const panel = dlg.querySelector<HTMLElement>('.hm__panel')!;
  const tiesSec = f('ties').closest<HTMLElement>('.hm__sec');

  // soft edges: the text fades out where it is cut, top and bottom
  const fades = () => {
    const below = rest.scrollHeight - rest.clientHeight - rest.scrollTop;
    rest.style.setProperty('--ft', `${Math.min(rest.scrollTop, 40).toFixed(0)}px`);
    rest.style.setProperty('--fb', `${Math.min(Math.max(below, 0), 56).toFixed(0)}px`);
  };
  rest.addEventListener('scroll', fades, { passive: true });
  const toTop = () => {
    scroller.scrollTop = 0;
    rest.scrollTop = 0;
    requestAnimationFrame(fades);
  };
  let slide = 0;
  let slides = 2;
  let timer = 0;
  const SLIDE_MS = 6000;

  const go = (i: number) => {
    slide = i;
    imgs.forEach((im, k) => im.classList.toggle('is-on', k === i));
    dots.forEach((dt, k) => {
      dt.classList.toggle('is-on', k === i);
      dt.setAttribute('aria-current', String(k === i));
      const bar = dt.querySelector<HTMLElement>('i')!;
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = '';
    });
    clearTimeout(timer);
    if (!reduced && dlg.open && slides > 1) timer = window.setTimeout(() => go(slide ? 0 : 1), SLIDE_MS);
  };
  dots.forEach((dt, i) => dt.addEventListener('click', () => go(i)));
  dlg.querySelectorAll<HTMLButtonElement>('.hm__arrow').forEach((b) => b.addEventListener('click', () => go((slide + Number(b.dataset.step) + slides) % slides)));
  let sx = 0;
  media.addEventListener('pointerdown', (e) => (sx = e.clientX));
  media.addEventListener('pointerup', (e) => {
    if (slides < 2) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : 0);
    else if (e.target === media || (e.target as Element).classList.contains('hm__img')) go(slide ? 0 : 1);
  });

  const fill = (h: ModalHero) => {
    dlg.style.setProperty('--c', h.accent);
    const pics = [h.portrait, h.action].filter(Boolean) as string[];
    slides = pics.length;
    media.classList.toggle('is-empty', !pics.length);
    media.classList.toggle('is-single', pics.length === 1);
    // the previous hero's pictures go at once; the new ones fade in when they are ready, over the accent wash
    imgs.forEach((im, i) => {
      const src = pics[i];
      im.alt = h.name;
      if (src && im.getAttribute('src') === src && im.complete) return;
      im.classList.add('is-wait');
      im.removeAttribute('src');
      if (!src) return;
      const show = () => {
        if (im.getAttribute('src') === src) im.classList.remove('is-wait');
      };
      im.addEventListener('load', show, { once: true });
      im.addEventListener('error', show, { once: true });
      im.src = src;
      if (im.complete && im.naturalWidth) show();
    });
    f('world').textContent = h.worldLine;
    f('name').textContent = h.name;
    f('role').textContent = h.role;
    f('line').textContent = h.line;
    f('story').textContent = h.story;
    // "Name: what it does" — the name of the ability gets its own weight
    f('can').innerHTML = h.can
      .map((c) => {
        const i = c.indexOf(': ');
        return i > 0 && i < 40 ? `<li><b>${c.slice(0, i)}</b>${c.slice(i + 1)}</li>` : `<li>${c}</li>`;
      })
      .join('');
    f('camp').textContent = h.camp ?? '';
    f('ties').innerHTML = h.ties
      .map((t) => `<li><button type="button" data-to="${t.slug}" style="--tc:${t.color}"><img src="${t.thumb}" alt="" /><span><b>${t.name}</b><small>${t.text}</small></span></button></li>`)
      .join('');
    if (tiesSec) tiesSec.hidden = !h.ties.length;
    f('ties')
      .querySelectorAll<HTMLButtonElement>('[data-to]')
      .forEach((b) => b.addEventListener('click', () => swap(b.dataset.to!)));
  };

  const swap = async (slug: string) => {
    const h = await get(slug);
    if (!h || !dlg.open) return;
    gsap.to(panel, {
      opacity: 0,
      duration: 0.25,
      onComplete: () => {
        fill(h);
        toTop();
        go(0);
        gsap.to(panel, { opacity: 1, duration: 0.5, ease: 'power2.out' });
      },
    });
  };

  // "back": where the reader came from (the quiz result); the button closes the card and goes there
  const backBtn = dlg.querySelector<HTMLButtonElement>('[data-hm-back]');
  let back: (() => void) | null = null;
  backBtn?.addEventListener('click', () => {
    const then = back;
    close(then ?? undefined);
  });

  const open = async (slug: string, opts: { back?: () => void; backLabel?: string } = {}) => {
    const h = await get(slug);
    if (!h) return;
    fill(h);
    back = opts.back ?? null;
    if (backBtn) {
      backBtn.hidden = !back;
      backBtn.querySelector('[data-hm-back-label]')!.textContent = opts.backLabel ?? '';
    }
    openDialog(dlg);
    toTop();
    go(0);
  };
  const close = (then?: () => void) => {
    clearTimeout(timer);
    back = null;
    closeDialog(dlg, then);
  };
  dlg.querySelector('[data-hm-close]')!.addEventListener('click', () => close());
  onDismiss(dlg, () => close());
  /** start loading a hero's pictures before the card is asked for (a finger on a portrait, say) */
  const warmed = new Set<string>();
  const warm = async (slug: string) => {
    if (warmed.has(slug)) return;
    warmed.add(slug);
    const h = await get(slug);
    // the portrait is what the card opens on; the scene follows on its own while the reader takes in the first one
    if (h?.portrait) new Image().src = h.portrait;
  };
  return { open, warm };
}
