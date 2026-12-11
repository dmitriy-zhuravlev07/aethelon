import { ScrollTrigger, getLenis } from './core';

/**
 * Switching the language keeps the reader where they were. Every language has the same page with the same blocks
 * in the same order (the children of <main>), so the link remembers which block is under the reading line and how
 * far into it, and the page in the other language scrolls there once its fonts are in (texts differ in length,
 * so the place is kept as a share of the block, not in pixels). Links: `a[data-lang-link]` (header, menu, footer).
 */
const KEY = 'aethelon:lang-keep';
const LINE = 0.3; // the reading line, as a share of the screen height
type Keep = { path: string; i: number; f: number };

// the blocks in the page's flow: not the scripts between them, nor the dialogs
const blocks = () =>
  ([...(document.getElementById('main')?.children ?? [])] as HTMLElement[]).filter(
    (b) => b.offsetHeight > 0 && b.tagName !== 'DIALOG' && getComputedStyle(b).position !== 'fixed',
  );
const bare = (p: string) => p.replace(/\/+$/, '') || '/';

export function initLangKeep() {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-lang-link]');
    if (!a || a.getAttribute('aria-current') === 'true') return;
    const line = window.innerHeight * LINE;
    const list = blocks();
    let i = -1;
    list.forEach((b, k) => {
      if (b.getBoundingClientRect().top <= line) i = k;
    });
    if (i < 0) return;
    const r = list[i].getBoundingClientRect();
    const keep: Keep = { path: bare(new URL(a.href).pathname), i, f: r.height ? (line - r.top) / r.height : 0 };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(keep));
    } catch {}
  });

  let keep: Keep | null = null;
  try {
    keep = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    sessionStorage.removeItem(KEY);
  } catch {}
  if (!keep || keep.path !== bare(location.pathname)) return;
  const k = keep;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // once the reader scrolls on their own, the page is theirs
  let touched = false;
  const mine = () => (touched = true);
  for (const ev of ['wheel', 'touchstart', 'keydown']) window.addEventListener(ev, mine, { once: true, passive: true });

  const go = () => {
    if (touched) return;
    ScrollTrigger.refresh();
    const b = blocks()[k.i];
    if (!b) return;
    const r = b.getBoundingClientRect();
    const y = Math.max(0, window.scrollY + r.top + k.f * r.height - window.innerHeight * LINE);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  };
  // first as soon as the text has its fonts, then once more when everything has loaded and settled
  (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(go));
  if (document.readyState === 'complete') requestAnimationFrame(go);
  else window.addEventListener('load', () => requestAnimationFrame(go), { once: true });
}
