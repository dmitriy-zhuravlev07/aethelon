declare global {
  interface Window {
    __aethRevealed?: boolean;
  }
}

/**
 * Run a page's opening animation once the loading veil lifts (components/Preloader.astro).
 * Runs at once when there is no veil (no `pl-wait`) or it has already lifted.
 */
export function onReveal(cb: () => void) {
  if (window.__aethRevealed || !document.documentElement.classList.contains('pl-wait')) cb();
  else document.addEventListener('aeth:reveal', cb, { once: true });
}
