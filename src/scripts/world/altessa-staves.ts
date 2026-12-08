import { gsap, reduced, whenVisible, getLenis } from '../core';
import type { Failure, NamedStave, StavesContent } from '../../i18n/altessa/staves.en';
import { runeById, runeSvg, runeText, type RuneId } from '../../components/world/altessa/runes';
const rt = runeText(document.documentElement.lang);
import { staveLayout, staveSvg } from '../../components/world/altessa/stave-art';
import { buildFx, clearFx, type FxKind, type Scene } from '../../components/world/altessa/stave-fx';
import { bookPanel, dragToStage, loadBook, saveBook } from './shared/book-and-drag';

/**
 * Make a stave (Altessa). Two or three of the twelve runes go onto the crystal in order (click / tap / Enter, or
 * drag with a mouse); they fuse along one axis. Strike closes the stave with a stroke down the axis and it goes
 * off on the scene (charge, release, effect, settle: stave-fx.ts); what happened is written under the scene.
 *
 * ── How a stave is read ─────────────────────────────────────────────────────────────────────────
 * 1. Named and secret staves are looked up by their runes in order (staves.en.ts).
 * 2. Otherwise, a stave that holds two runes that argue (rise and weight, bind and release, thunder and calm,
 *    downwind and calm, hold and release) goes wrong; the first such pair decides how (FAILURES).
 * 3. Anything else is described from its runes: "{what} {how}, {how much}", and the first rune decides what is
 *    seen on the other deck.
 * The crystal wears: 1 for a light stave, 2 for a fighting one, 3 for a strong one; at 9 it is spent and has to
 * be replaced, and once it has any crack at all it may be swapped for a new one. Named and secret staves are kept
 * in the book of staves (localStorage). A "?" opens a small card of hints.
 */

const OPPOSED: [RuneId, RuneId, Failure][] = [
  ['aun', 'dess', 'heel'],
  ['mer', 'lis', 'tangle'],
  ['bra', 'hesh', 'fizzle'],
  ['vey', 'hesh', 'backwind'],
  ['tal', 'lis', 'crack'],
];
const LIMIT = 9;
const STORE = 'aethelon:altessa-staves';
const NS = 'http://www.w3.org/2000/svg';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Outcome {
  kind: 'named' | 'secret' | 'fail' | 'generic';
  key: string;
  runes: RuneId[];
  name: string;
  text: string;
  fx: FxKind;
  wear: number;
}

export function initStaves(root: HTMLElement) {
  const t = JSON.parse(root.dataset.text || '{}') as StavesContent;
  const q = <E extends Element = HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const qa = <E extends Element = HTMLElement>(s: string) => Array.from(root.querySelectorAll<E>(s));

  const plate = q('.st__plate');
  const runeBtns = qa<HTMLButtonElement>('[data-rune]');
  const frame = q('[data-frame]');
  const frameSvg = q<SVGSVGElement>('.st-frame__svg');
  const crystal = q<SVGGElement>('[data-crystal]');
  const staveG = q<SVGGElement>('[data-stave]');
  const travel = q<SVGPathElement>('[data-travel]');
  const cracks = qa<SVGPathElement>('[data-crack]');
  const labels = q('[data-labels]');
  const status = q('[data-status]');
  const tipBtn = q<HTMLButtonElement>('[data-tip-btn]');
  const tip = q('[data-tip]');
  const tipClose = q<HTMLButtonElement>('[data-tip-close]');
  const strikeBtn = q<HTMLButtonElement>('[data-strike]');
  const clearBtn = q<HTMLButtonElement>('[data-clear]');
  const refitBtn = q<HTMLButtonElement>('[data-refit]');
  const capEl = q('[data-cap]');
  const capSign = q('[data-cap-sign]');
  const capHead = q('[data-cap-head]');
  const capName = q('[data-cap-name]');
  const capRunes = q('[data-cap-runes]');
  const capText = q('[data-cap-text]');
  const bookToggle = q<HTMLButtonElement>('[data-book-toggle]');
  const bookBox = q('[data-book-panel]');
  const bookList = q('[data-book-list]');
  const bookEmpty = q('[data-book-empty]');
  const countEl = q('[data-count]');
  const svg = q<SVGSVGElement>('[data-scene-svg]');
  const scene = q('[data-scene]');
  /** phones (as in Staves.astro): the rose on top, the buttons, then the scene under them */
  const narrow = window.matchMedia('(max-width: 860px)');
  const HEAD = 84;

  const S: Scene = {
    svg,
    root,
    s: (n) => svg.querySelector<SVGGraphicsElement>(`[data-s="${n}"]`)!,
    sa: (n) => Array.from(svg.querySelectorAll<SVGGraphicsElement>(`[data-s="${n}"]`)),
    fx: svg.querySelector<SVGGElement>('[data-s="fx"]')!,
    back: svg.querySelector<SVGGElement>('[data-s="fxBack"]')!,
    cam: svg.querySelector<SVGGElement>('[data-s="cam"]')!,
    dark: (on) => frame.classList.toggle('is-dark', on),
  };

  /* ── reading a stave ───────────────────────────────────────────────────────── */
  const byKey = new Map<string, { s: NamedStave; secret: boolean }>();
  t.named.forEach((s) => byKey.set(s.runes.join('+'), { s, secret: false }));
  t.secrets.forEach((s) => byKey.set(s.runes.join('+'), { s, secret: true }));

  const resolve = (ids: RuneId[]): Outcome => {
    const key = ids.join('+');
    const found = byKey.get(key);
    if (found) {
      const { s, secret } = found;
      return { kind: secret ? 'secret' : 'named', key, runes: ids, name: s.name, text: s.text, fx: s.fx, wear: s.wear };
    }
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const pair = OPPOSED.find(([a, b]) => (a === ids[i] && b === ids[j]) || (a === ids[j] && b === ids[i]));
        if (pair) {
          const f = t.failures[pair[2]];
          return { kind: 'fail', key, runes: ids, name: f.name, text: f.text, fx: pair[2], wear: f.wear };
        }
      }
    const [a, b, c] = ids.map((id) => t.runes[id]);
    const name = `${a.what} ${b.how}${c ? `, ${c.much}` : ''}`;
    return { kind: 'generic', key, runes: ids, name, text: `${a.scene} ${t.unnamed[ids.length - 2]}`, fx: `g:${ids[0]}`, wear: ids.length === 3 ? 3 : 1 };
  };

  /* ── state ─────────────────────────────────────────────────────────────────── */
  let order: RuneId[] = [];
  const els = new Map<RuneId, SVGGElement>();
  let wear = 0;
  let spent = false;
  let striking = false;
  let refitting = false;
  let current: gsap.core.Timeline | null = null;
  let heldByView = false;
  let book = loadBook(STORE).filter((k) => byKey.has(k));

  /* ── the controls ──────────────────────────────────────────────────────────── */
  const refresh = () => {
    const n = order.length;
    runeBtns.forEach((b) => b.setAttribute('aria-pressed', String(order.includes(b.dataset.rune as RuneId))));
    status.textContent = spent ? t.status.broken : [t.status.empty, t.status.one, t.status.two, t.status.full][n];
    strikeBtn.disabled = n < 2 || striking || spent || refitting;
    clearBtn.disabled = n === 0 || refitting;
    refitBtn.disabled = wear === 0 || striking || refitting;
    root.classList.toggle('is-spent', spent);
    root.classList.toggle('is-full', n === 3);
    root.classList.toggle('is-ready', n >= 2 && !spent && !striking);
  };

  /* ── the stave on the crystal ──────────────────────────────────────────────── */
  const makeRune = (id: RuneId) => {
    const r = runeById[id];
    const g = document.createElementNS(NS, 'g');
    g.dataset.id = id;
    g.innerHTML = `<path class="rune__axis" d="${r.axis}" pathLength="1"/><path class="rune__marks" d="${r.marks}"/>`;
    staveG.append(g);
    return g;
  };

  /** the extent of the stave on the crystal, in crystal units */
  const extent = () => {
    const { at, k } = staveLayout(order.length);
    return { top: (at[0] - 40) * k, bottom: (at[at.length - 1] + 40) * k };
  };

  /** a glow runs along the axis, top to bottom */
  const runGlow = (dur = 0.7, delay = 0) => {
    if (!order.length) return;
    const { top, bottom } = extent();
    travel.setAttribute('d', `M0 ${top - 4} V${bottom + 4}`);
    if (reduced) return;
    gsap.killTweensOf(travel);
    gsap.fromTo(travel, { opacity: 1, strokeDashoffset: 0.16 }, { strokeDashoffset: -1.3, duration: dur, delay, ease: 'power1.inOut' });
    gsap.to(travel, { opacity: 0, duration: 0.2, delay: delay + dur - 0.1 });
  };

  const renderLabels = () => {
    const { at, k } = staveLayout(order.length);
    labels.replaceChildren();
    order.forEach((id, i) => {
      const r = runeById[id];
      const top = `${(((at[i] * k + 150) / 300) * 100).toFixed(2)}%`;
      const role = document.createElement('span');
      role.className = 'st-lab st-lab--role';
      role.style.top = top;
      role.textContent = t.roles[i];
      const rn = document.createElement('span');
      rn.className = 'st-lab st-lab--rune';
      rn.style.top = top;
      const b = document.createElement('b');
      b.textContent = rt.names[r.id];
      rn.append(b, document.createTextNode(rt.senses[r.id]));
      labels.append(role, rn);
    });
    if (!reduced) gsap.fromTo(labels.children, { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.04, clearProps: 'opacity' });
  };

  /** put the runes of the stave in their places: new ones slide in and are drawn, the rest close up */
  const layout = (added?: RuneId) => {
    const { at, k } = staveLayout(order.length);
    order.forEach((id, i) => {
      let g = els.get(id);
      const y = at[i] * k;
      if (!g) {
        g = makeRune(id);
        els.set(id, g);
        const btn = runeBtns.find((b) => b.dataset.rune === id);
        const side = btn && parseFloat(btn.style.left) < 50 ? -1 : 1;
        if (reduced) {
          gsap.set(g, { svgOrigin: '0 0', y, scale: k });
          gsap.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.3 });
        } else {
          gsap.set(g, { svgOrigin: '0 0', y, scale: k, x: side * 26, opacity: 0 });
          gsap.to(g, { x: 0, opacity: 1, duration: 0.55, ease: 'power3.out' });
          const [axis, marks] = Array.from(g.children);
          gsap.fromTo(axis, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, delay: 0.1, ease: 'power2.out', clearProps: 'strokeDasharray,strokeDashoffset' });
          gsap.fromTo(marks, { scale: 1.35, opacity: 0, svgOrigin: '0 0' }, { scale: 1, opacity: 1, duration: 0.55, delay: 0.2, ease: 'back.out(1.6)' });
        }
      } else if (reduced) gsap.set(g, { svgOrigin: '0 0', y, scale: k });
      else gsap.to(g, { svgOrigin: '0 0', y, scale: k, duration: 0.5, ease: 'power3.inOut' });
    });
    for (const [id, g] of els) {
      if (order.includes(id)) continue;
      els.delete(id);
      if (reduced) g.remove();
      else gsap.to(g, { opacity: 0, x: 22, duration: 0.3, ease: 'power2.in', onComplete: () => g.remove() });
    }
    frame.classList.toggle('is-set', order.length > 0);
    renderLabels();
    // where the runes join, the axis runs into one line: a glow goes down it
    if (added && order.length > 1) runGlow(0.7, 0.45);
  };

  /** where rune i of the stave will stand, on the page */
  const slotRect = (i: number) => {
    const { at, k } = staveLayout(order.length);
    const r = frameSvg.getBoundingClientRect();
    const h = ((80 * k) / 300) * r.height;
    const w = (48 / 88) * h * 1.1;
    const cy = r.top + ((at[i] * k + 150) / 300) * r.height;
    return { left: r.left + r.width / 2 - w / 2, top: cy - h / 2, width: w, height: h };
  };

  const ghostOf = (id: RuneId) => {
    const g = document.createElement('div');
    g.className = 'st-ghost';
    g.innerHTML = runeSvg(id, '');
    document.body.append(g);
    return g;
  };

  const add = (id: RuneId, from?: DOMRect) => {
    if (order.includes(id) || order.length >= 3 || refitting) return;
    order.push(id);
    refresh();
    if (reduced || !from) return layout(id);
    const to = slotRect(order.length - 1);
    const g = ghostOf(id);
    gsap.set(g, { left: from.left, top: from.top, width: from.width, height: from.height });
    gsap.to(g, { left: to.left, top: to.top, width: to.width, height: to.height, duration: 0.5, ease: 'power3.inOut' });
    gsap.to(g, { opacity: 0, duration: 0.2, delay: 0.42, onComplete: () => g.remove() });
    gsap.delayedCall(0.3, () => layout(id));
  };

  const remove = (id: RuneId) => {
    if (!order.includes(id) || refitting) return;
    order = order.filter((x) => x !== id);
    refresh();
    layout();
  };

  const clear = () => {
    if (!order.length || refitting) return;
    order = [];
    refresh();
    layout();
  };

  /* ── clicking and dragging (mouse and pen; on touch a tap places) ──────────── */
  const overFrame = (x: number, y: number) => {
    const r = frame.getBoundingClientRect();
    const pad = r.width * 0.6;
    return x > r.left - pad && x < r.right + pad && y > r.top - 10 && y < r.bottom + 10;
  };
  const glyphOf = (el: HTMLElement) => el.querySelector('.st-rune__glyph')!;
  const dragging = dragToStage<RuneId>({
    items: runeBtns,
    pick: (el) => {
      const id = el.dataset.rune as RuneId;
      return order.includes(id) || order.length >= 3 ? null : id;
    },
    ghost: ghostOf,
    grip: (g) => [g.offsetWidth / 2, g.offsetHeight / 2],
    stage: frame,
    over: overFrame,
    drop: (id, r) => add(id, r),
    home: glyphOf,
    back: 0.35,
  });
  runeBtns.forEach((el) => {
    el.addEventListener('click', () => {
      if (dragging.swallowed()) return;
      const id = el.dataset.rune as RuneId;
      if (order.includes(id)) remove(id);
      else add(id, glyphOf(el).getBoundingClientRect());
    });
  });
  clearBtn.addEventListener('click', clear);

  /* ── the crystal wears ─────────────────────────────────────────────────────── */
  const setWear = (w: number, animate: boolean) => {
    const prev = wear;
    wear = Math.min(LIMIT, w);
    cracks.forEach((c, i) => {
      const on = i < wear;
      gsap.killTweensOf(c);
      if (on && i >= prev && animate && !reduced) gsap.to(c, { strokeDashoffset: 0, duration: 0.35, delay: (i - prev) * 0.14, ease: 'power2.out' });
      else gsap.set(c, { strokeDashoffset: on ? 0 : 1 });
    });
  };

  /** the cracked crystal slips down out of the mount and fades, a new one slides in from above with a gleam,
   *  and the stave is cut on it again; allowed as soon as the old one has a single crack */
  const refit = () => {
    if (wear === 0 || striking || refitting) return;
    const hadFocus = document.activeElement === refitBtn;
    refitting = true;
    refresh();
    const done = () => {
      spent = false;
      refitting = false;
      frame.classList.remove('is-spent');
      setWear(0, false);
      refresh();
      if (hadFocus) (order.length >= 2 ? strikeBtn : runeBtns[0]).focus({ preventScroll: true });
    };
    if (reduced) {
      done();
      return;
    }
    const sheen = q('.st-sheen');
    const tl = gsap.timeline({ onComplete: done });
    tl.to(crystal, { y: 46, rotation: 4, svgOrigin: '0 0', opacity: 0, duration: 0.4, ease: 'power2.in' });
    tl.call(() => {
      frame.classList.remove('is-spent');
      setWear(0, false);
    });
    tl.set(crystal, { y: -46, rotation: 0 });
    tl.to(crystal, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out' }, '+=0.08');
    tl.fromTo(sheen, { x: -10 }, { x: 110, duration: 0.6, ease: 'power2.inOut', clearProps: 'transform' }, '-=0.25');
    tl.fromTo(staveG, { opacity: 0 }, { opacity: 1, duration: 0.35, clearProps: 'opacity' }, '-=0.3');
    tl.call(() => runGlow(0.6));
  };
  refitBtn.addEventListener('click', refit);

  /* ── the book ──────────────────────────────────────────────────────────────── */
  const renderBook = () => {
    bookList.replaceChildren();
    bookEmpty.hidden = book.length > 0;
    const named = book.filter((k) => !byKey.get(k)!.secret).length;
    const secret = book.length - named;
    countEl.textContent = t.count.replace('{n}', String(named)).replace('{total}', String(t.named.length)) + (secret ? t.countSecret.replace('{n}', String(secret)) : '');
    const all = [...t.named, ...t.secrets].map((s) => s.runes.join('+'));
    for (const key of all) {
      if (!book.includes(key)) continue;
      const { s, secret: isSecret } = byKey.get(key)!;
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `st-entry${isSecret ? ' is-secret' : ''}`;
      b.dataset.key = key;
      b.setAttribute('aria-label', t.reopen.replace('{name}', s.name));
      b.innerHTML = staveSvg(s.runes);
      const text = document.createElement('span');
      text.className = 'st-entry__text';
      const bt = document.createElement('b');
      bt.textContent = s.name;
      const st = document.createElement('span');
      st.textContent = s.runes.map((id) => rt.names[id]).join(' · ') + (isSecret ? ` · ${t.secret}` : '');
      text.append(bt, st);
      b.append(text);
      li.append(b);
      bookList.append(li);
    }
  };
  renderBook();

  bookPanel(bookToggle, bookBox);

  /* ── the caption under the scene ───────────────────────────────────────────── */
  const writeCaption = (o: Outcome, isNew: boolean) => {
    capEl.classList.remove('is-idle');
    capHead.hidden = false;
    capSign.innerHTML = staveSvg(o.runes);
    capName.textContent = o.kind === 'generic' ? cap(o.name) : o.name;
    capName.classList.toggle('is-generic', o.kind === 'generic');
    capEl.classList.toggle('is-fail', o.kind === 'fail' || o.fx === 'burst');
    capRunes.replaceChildren(document.createTextNode(o.runes.map((id) => rt.names[id]).join(' · ')));
    if (o.kind === 'secret' || isNew) {
      const badge = document.createElement('span');
      badge.className = `st-cap__badge${o.kind === 'secret' ? ' st-cap__badge--secret' : ''}`;
      badge.textContent = o.kind === 'secret' ? t.secret : t.found;
      capRunes.append(badge);
    }
    capText.textContent = o.text;
    if (!reduced) {
      gsap.fromTo(capSign, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)', clearProps: 'opacity,transform' });
      gsap.fromTo([capName, capRunes, capText], { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out', clearProps: 'opacity,transform' });
    }
  };

  /* ── striking ──────────────────────────────────────────────────────────────── */
  /** the last stave's effect is run to its end (quickly) and wiped, so the scene is at rest */
  const settle = () =>
    new Promise<void>((res) => {
      const tl = current;
      if (!tl) return res();
      const finish = () => {
        tl.eventCallback('onComplete', null);
        tl.revert();
        clearFx(S);
        if (current === tl) current = null;
        res();
      };
      if (reduced || tl.progress() >= 1) {
        tl.progress(1);
        return finish();
      }
      heldByView = false;
      tl.eventCallback('onComplete', finish);
      tl.timeScale(12).play();
    });

  /** the stylus closes the stave: a bright stroke down the axis, the runes flare */
  const closeStave = () => {
    frame.classList.add('is-lit');
    runGlow(0.45);
    window.setTimeout(() => frame.classList.remove('is-lit'), reduced ? 500 : 900);
    if (!reduced) gsap.fromTo(q('.st-glass'), { opacity: 1.6 }, { opacity: 1, duration: 0.8, clearProps: 'opacity' });
  };

  const strike = async () => {
    if (striking || order.length < 2 || spent || refitting) return;
    striking = true;
    refresh();
    const o = resolve([...order]);
    const scrollTo = (y: number) => {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 0.8 });
      else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    };
    if (narrow.matches) {
      // a phone: the scene is under the buttons; scroll only as far as it takes to see all of it
      const sc = scene.getBoundingClientRect();
      if (sc.top < HEAD) scrollTo(window.scrollY + sc.top - HEAD);
      else if (sc.bottom > window.innerHeight - 8) scrollTo(window.scrollY + Math.min(sc.bottom - window.innerHeight + 16, sc.top - HEAD));
    } else {
      // the scene beside the runes: bring it into view if it is off the screen
      const stage = q('.st-stage').getBoundingClientRect();
      if (stage.top < 0 || stage.bottom > window.innerHeight + stage.height * 0.4) scrollTo(window.scrollY + stage.top - 80);
    }
    await settle();
    closeStave();
    const isNew = (o.kind === 'named' || o.kind === 'secret') && !book.includes(o.key);
    if (isNew) {
      book = [...book, o.key];
      saveBook(STORE, book);
      renderBook();
    }
    const tl = buildFx(o.fx, S, o.runes, o.kind === 'fail' || o.fx === 'burst');
    current = tl;
    const finishStrike = () => {
      striking = false;
      if (wear >= LIMIT && !spent) {
        spent = true;
        frame.classList.add('is-spent');
      }
      refresh();
      if (spent && document.activeElement === strikeBtn) refitBtn.focus({ preventScroll: true });
    };
    // the old caption steps back while the stave charges; the new one is written as the stave is released
    if (!reduced) gsap.to(capEl, { opacity: 0.25, duration: 0.3, ease: 'power1.in' });
    const go = () => {
      setWear(wear + o.wear, true);
      if (reduced) {
        writeCaption(o, isNew);
        tl.seek('peak', false);
        window.setTimeout(finishStrike, 300);
        return;
      }
      tl.call(
        () => {
          gsap.set(capEl, { opacity: 1 });
          writeCaption(o, isNew);
        },
        [],
        'release',
      );
      tl.call(finishStrike, [], 'done');
      tl.play(0);
    };
    if (reduced) go();
    else gsap.delayedCall(0.45, go);
  };
  strikeBtn.addEventListener('click', strike);

  /** a stave from the book: set it on the crystal and strike it again */
  bookList.addEventListener('click', (e) => {
    const entry = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
    if (!entry || striking || refitting) return;
    const key = entry.dataset.key!;
    if (!byKey.has(key)) return;
    order = key.split('+') as RuneId[];
    refresh();
    layout(order[order.length - 1]);
    const r = plate.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.4) {
      const y = window.scrollY + r.top - 90;
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 1 });
      else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }
    if (spent) {
      refitBtn.focus({ preventScroll: true });
      return;
    }
    window.setTimeout(strike, reduced ? 50 : 1000);
  });

  /* ── the hints card ────────────────────────────────────────────────────────── */
  const setTip = (open: boolean, focusBack = false) => {
    if (open === !tip.hasAttribute('hidden')) return;
    tipBtn.setAttribute('aria-expanded', String(open));
    gsap.killTweensOf(tip);
    if (open) {
      // on a phone the card is fixed to the screen: the plate must not hold a transform left over from its reveal
      if (narrow.matches && !gsap.isTweening(plate)) plate.style.transform = 'none';
      tip.hidden = false;
      // the card takes the focus, so the keyboard reaches its close button next
      tip.focus({ preventScroll: true });
      if (!reduced) gsap.fromTo(tip, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', clearProps: 'opacity,transform' });
    } else {
      tip.hidden = true;
      if (focusBack) tipBtn.focus({ preventScroll: true });
    }
  };
  tipBtn.addEventListener('click', () => setTip(tip.hasAttribute('hidden')));
  tipClose.addEventListener('click', () => setTip(false, true));
  // the slides of the card, switched by the diamonds at the bottom (and the arrow keys inside the card)
  const tipSlides = [...root.querySelectorAll<HTMLElement>('[data-tip-slide]')];
  const tipDots = [...root.querySelectorAll<HTMLButtonElement>('[data-tip-dot]')];
  let tipAt = 0;
  const showSlide = (n: number) => {
    tipAt = (n + tipSlides.length) % tipSlides.length;
    tipSlides.forEach((sl, i) => sl.classList.toggle('is-on', i === tipAt));
    tipDots.forEach((d, i) => d.setAttribute('aria-pressed', String(i === tipAt)));
  };
  tipDots.forEach((d, i) => d.addEventListener('click', () => showSlide(i)));
  root.querySelector('[data-tip-prev]')?.addEventListener('click', () => showSlide(tipAt - 1));
  root.querySelector('[data-tip-next]')?.addEventListener('click', () => showSlide(tipAt + 1));
  tip.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') showSlide(tipAt + 1);
    else if (e.key === 'ArrowLeft') showSlide(tipAt - 1);
    else return;
    e.preventDefault();
  });
  document.addEventListener('pointerdown', (e) => {
    if (tip.hidden) return;
    const el = e.target as Node;
    if (!tip.contains(el) && !tipBtn.contains(el)) setTip(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !tip.hidden) {
      e.stopPropagation();
      setTip(false, true);
    }
  });
  // tabbing out of the card and its button closes it
  root.addEventListener('focusout', (e) => {
    if (tip.hidden) return;
    const next = (e as FocusEvent).relatedTarget as Node | null;
    if (next && !tip.contains(next) && next !== tipBtn) setTip(false);
  });

  /* ── off screen, everything waits ──────────────────────────────────────────── */
  whenVisible(root, (v) => {
    root.classList.toggle('is-off', !v);
    if (!current) return;
    if (!v && current.isActive()) {
      current.pause();
      heldByView = true;
    } else if (v && heldByView) {
      heldByView = false;
      current.resume();
    }
  });

  capEl.classList.add('is-idle');
  refresh();
}
