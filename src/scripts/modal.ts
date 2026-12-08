import { getLenis } from './core';

/**
 * What every dialog on the site does when it opens and closes (hero card, quiz, store card):
 * the custom cursor moves into the top layer with the dialog, the page stops scrolling, and closing
 * waits for the CSS fade (`.is-open`) before the dialog really closes.
 */
const FADE_MS = 350;
const pending = new WeakMap<HTMLDialogElement, number>();

const cursor = () => document.querySelector<HTMLElement>('.cur');

export function openDialog(dlg: HTMLDialogElement) {
  // reopened while it was still fading out: keep it open
  clearTimeout(pending.get(dlg));
  pending.delete(dlg);
  if (!dlg.open) dlg.showModal();
  const cur = cursor();
  if (cur) dlg.appendChild(cur);
  getLenis()?.stop();
  document.documentElement.classList.add('modal-open');
  requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-open')));
}

export function closeDialog(dlg: HTMLDialogElement, then?: () => void) {
  dlg.classList.remove('is-open');
  clearTimeout(pending.get(dlg));
  pending.set(
    dlg,
    window.setTimeout(() => {
      pending.delete(dlg);
      dlg.close();
      const cur = cursor();
      if (cur && dlg.contains(cur)) document.body.appendChild(cur);
      // another dialog may already be open (the quiz hands over to a hero card and back)
      if (!document.querySelector('dialog[open]')) {
        document.documentElement.classList.remove('modal-open');
        getLenis()?.start();
      }
      then?.();
    }, FADE_MS),
  );
}

/** Escape and a click on the backdrop close the dialog the same way as its close button. */
export function onDismiss(dlg: HTMLDialogElement, close: () => void) {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
}
