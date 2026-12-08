import { gsap, reduced } from '../../core';

/**
 * What the two mini-games with a book share ("Make a stave" on Altessa, the Dream Book on Revenne):
 * the book kept in localStorage, the panel of the book folding open and shut, and pieces carried by mouse or pen
 * onto the stage with a ghost under the pointer (on touch a tap places, so dragging is never started by a finger).
 */

/** the keys kept in the book, or an empty book when there is none or storage is off */
export const loadBook = (store: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(store) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export const saveBook = (store: string, keys: string[]) => {
  try {
    localStorage.setItem(store, JSON.stringify(keys));
  } catch {
    /* storage off: the book lives for this visit only */
  }
};

/** the book's panel opens and folds away under its toggle */
export function bookPanel(toggle: HTMLButtonElement, panel: HTMLElement) {
  const set = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    gsap.killTweensOf(panel);
    if (open) {
      panel.hidden = false;
      if (!reduced) gsap.fromTo(panel, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.6, ease: 'power3.out', clearProps: 'height,opacity' });
    } else if (reduced) panel.hidden = true;
    else
      gsap.to(panel, {
        height: 0,
        opacity: 0,
        duration: 0.4,
        ease: 'power2.in',
        onComplete: () => {
          panel.hidden = true;
          gsap.set(panel, { clearProps: 'height,opacity' });
        },
      });
  };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
  return set;
}

export interface DragOptions<Id extends string> {
  /** the buttons a piece is taken from */
  items: HTMLElement[];
  /** the piece this button gives now, or null when it cannot be taken (already placed, the stage full, busy) */
  pick: (el: HTMLElement) => Id | null;
  /** the ghost that follows the pointer, already on the page */
  ghost: (id: Id) => HTMLElement;
  /** where the pointer holds the ghost, from its top left corner */
  grip: (g: HTMLElement) => [number, number];
  /** the stage: it shows `is-over` while a ghost is over it */
  stage: HTMLElement;
  over: (x: number, y: number) => boolean;
  /** a piece let go over the stage, with the box of its ghost on the page */
  drop: (id: Id, from: DOMRect) => void;
  /** where a piece let go elsewhere flies back to */
  home: (el: HTMLElement) => Element;
  /** how long that flight takes, in seconds */
  back: number;
}

/**
 * Carrying a piece with a mouse or a pen. A drag starts only once the pointer has moved a few pixels, so a plain
 * click still works as a click. The click that ends a drag is swallowed: ask `swallowed()` at the top of the
 * buttons' click handler. The flag lasts only until the end of that task, because when the drag ends somewhere
 * else the click never reaches the button and the next real click must not be eaten.
 */
export function dragToStage<Id extends string>(o: DragOptions<Id>) {
  let drag: { id: Id; el: HTMLElement; x0: number; y0: number; ghost: HTMLElement | null; pid: number } | null = null;
  let swallow = false;
  o.items.forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      const id = o.pick(el);
      if (id === null) return;
      drag = { id, el, x0: e.clientX, y0: e.clientY, ghost: null, pid: e.pointerId };
    });
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      drag.ghost = o.ghost(drag.id);
      drag.el.classList.add('is-dragging');
      document.body.style.userSelect = 'none';
    }
    const g = drag.ghost;
    const [gx, gy] = o.grip(g);
    g.style.left = `${e.clientX - gx}px`;
    g.style.top = `${e.clientY - gy}px`;
    o.stage.classList.toggle('is-over', o.over(e.clientX, e.clientY));
  });
  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    drag = null;
    if (!d.ghost) return;
    swallow = true;
    window.setTimeout(() => (swallow = false), 0);
    document.body.style.userSelect = '';
    o.stage.classList.remove('is-over');
    d.el.classList.remove('is-dragging');
    const g = d.ghost;
    if (e.type === 'pointerup' && o.over(e.clientX, e.clientY)) {
      const r = g.getBoundingClientRect();
      g.remove();
      o.drop(d.id, r);
    } else {
      const r = o.home(d.el).getBoundingClientRect();
      gsap.to(g, { left: r.left, top: r.top, width: r.width, height: r.height, opacity: 0, duration: reduced ? 0 : o.back, ease: 'power2.out', onComplete: () => g.remove() });
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  return {
    /** true once, for the click that ends a drag */
    swallowed: () => {
      if (!swallow) return false;
      swallow = false;
      return true;
    },
  };
}
