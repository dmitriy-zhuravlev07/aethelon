import { gsap, reduced, whenVisible, getLenis } from '../core';
import type { BranchId, FragmentId, SonnikContent, SonnikFragment } from '../../i18n/revenne/sonnik.en';
import { FRAGMENT_GLYPH } from '../../components/world/revenne/sonnik-art';
import { bookPanel, dragToStage, loadBook, saveBook } from './shared/book-and-drag';

/**
 * The Dream Book (Revenne). Three of nine fragments go into the mirror (drag, or click / tap / Enter); read,
 * they spiral into the centre on a whorl of pearl light, the glass ripples like water, a soft flash, and the dream
 * resolves into one picture while the reading is written in beside the mirror. Read dreams are kept in a
 * dream book (localStorage).
 *
 * ── How a reading is assembled ───────────────────────────────────────────────────────────────────
 * Every fragment carries the same set of parts (see i18n/revenne/sonnik.en.ts): a dreamer's name, a "who" clause,
 * a skill, how long it holds, a thing, a place and an odd condition, plus a "tell" for the leaning.
 *
 * Roles. The three fragments are put in catalogue order (ORDER) and rotated by the sum of their positions mod 3,
 * so no fragment always takes the same role. The rotated three are r0, r1, r2:
 *   The dreamer   r0.dreamer, then "A dreamer {r1.who}."
 *   Brought out   "…the skill of {r2.skill}. It holds {r0.holds}."
 *   A bringer-out "{r1.thing} would appear {r2.place}{r0.odd}."
 * Each fragment speaks in every reading, and no two of the 84 sets read the same.
 *
 * The leaning. Each fragment leans to one branch strongly (2) and to another a little (1) (LEAN); the three are
 * summed and the strongest branch wins. On a tie, the branch of the first fragment in role order whose strong
 * leaning is among the tied ones. The "tell" comes from the fragment that leans hardest to the winner.
 * Over the 84 sets: fighter 27, healer 30, bringer-out 27.
 */
const ORDER: FragmentId[] = ['lighthouse', 'stair', 'mask', 'door', 'candle', 'horse', 'key', 'swallows', 'garden'];
const BRANCHES: BranchId[] = ['fighter', 'healer', 'bringer'];
/** [fighter, healer, bringer] */
const LEAN: Record<FragmentId, [number, number, number]> = {
  lighthouse: [1, 2, 0],
  stair: [2, 0, 1],
  mask: [2, 1, 0],
  door: [1, 0, 2],
  candle: [1, 2, 0],
  horse: [2, 0, 1],
  key: [0, 2, 1],
  swallows: [0, 1, 2],
  garden: [0, 1, 2],
};

/** the key of a set: its three fragments in catalogue order */
const dreamKey = (set: FragmentId[]) => [...set].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).join('+');

/** roles, leaning and the fragment that tells it, for a set of three */
function readDream(set: FragmentId[]): { roles: [FragmentId, FragmentId, FragmentId]; branch: BranchId; tell: FragmentId } {
  const sorted = [...set].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const rot = sorted.reduce((s, id) => s + ORDER.indexOf(id), 0) % 3;
  const roles = [...sorted.slice(rot), ...sorted.slice(0, rot)] as [FragmentId, FragmentId, FragmentId];
  const sum = [0, 1, 2].map((k) => roles.reduce((s, id) => s + LEAN[id][k], 0));
  const top = Math.max(...sum);
  const tied = [0, 1, 2].filter((k) => sum[k] === top);
  let win = tied[0];
  if (tied.length > 1) {
    for (const id of roles) {
      const strong = LEAN[id].indexOf(2);
      if (tied.includes(strong)) {
        win = strong;
        break;
      }
    }
  }
  let tell = roles[0];
  for (const id of roles) if (LEAN[id][win] > LEAN[tell][win]) tell = id;
  return { roles, branch: BRANCHES[win], tell };
}

const STORE = 'aethelon:revenne-sonnik';

/** where the three fragments sit in the mirror, and their own slow rhythms */
const SLOTS = [
  { x: '50%', y: '35%', dur: '11s', del: '0s' },
  { x: '31%', y: '63%', dur: '13s', del: '-4s' },
  { x: '69%', y: '63%', dur: '12s', del: '-8s' },
];
/** a piece in the mirror is this share of the glass's width */
const LAYER = 0.46;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function initSonnik(root: HTMLElement) {
  const t = JSON.parse(root.dataset.text || '{}') as SonnikContent;
  const art = JSON.parse(root.dataset.art || '{}') as Partial<Record<FragmentId, { big: string; small: string }>>;
  const q = <E extends Element = HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const qa = <E extends Element = HTMLElement>(s: string) => Array.from(root.querySelectorAll<E>(s));

  const plate = q('.sn__plate');
  const frags = qa<HTMLButtonElement>('[data-frag]');
  const mirror = q('[data-mirror]');
  const glass = q('[data-glass]');
  const dream = q('[data-dream]');
  const pearl = q('[data-pearl]');
  const swirl = q('[data-swirl]');
  const ripples = qa('[data-ripple]');
  const slotMarks = qa('.sn-mirror__slot');
  const compose = q('[data-compose]');
  const head = q('.sn-pick__head');
  const pickGrid = q('.sn-pick__grid');
  const pickFoot = q('.sn-pick__foot');
  // phones: one column, the status over the mirror (Sonnik.astro, max-width 600px)
  const phone = window.matchMedia('(max-width: 600px)');
  const scrollToY = (y: number, duration: number) => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };
  /** the line just under the fixed header */
  const underHeader = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76) + 12;
  const reading = q('[data-reading]');
  const againWrap = q('[data-again-wrap]');
  const again = q<HTMLButtonElement>('[data-again]');
  const pips = qa('[data-pip]');
  const status = q('[data-status]');
  const readBtn = q<HTMLButtonElement>('[data-read]');
  const bookToggle = q<HTMLButtonElement>('[data-book-toggle]');
  const bookBox = q('[data-book-panel]');
  const bookList = q('[data-book-list]');
  const bookEmpty = q('[data-book-empty]');
  const countEl = q('[data-count]');
  const R = (k: string) => q(`[data-r="${k}"]`);

  const byId = new Map<FragmentId, SonnikFragment>(t.fragments.map((f) => [f.id, f]));
  const slots: (FragmentId | null)[] = [null, null, null];
  let busy = false;
  let book = loadBook(STORE);
  let readTl: ReturnType<typeof gsap.timeline> | null = null;

  whenVisible(root, (v) => root.classList.toggle('is-off', !v));

  /** the picture of a fragment: the author's art, or the line drawing */
  const figure = (id: FragmentId, big: boolean): HTMLElement | SVGSVGElement => {
    const a = art[id];
    if (a) {
      const img = new Image();
      img.src = big ? a.big : a.small;
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      return img;
    }
    const g = FRAGMENT_GLYPH[id];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = (g.faint ? `<path class="f-faint" d="${g.faint}"/>` : '') + `<path class="f-line" d="${g.line}"/>` + (g.warm ? `<path class="f-warm" d="${g.warm}"/>` : '');
    return svg;
  };

  /* ── composing ─────────────────────────────────────────────────────────────── */
  const count = () => slots.filter(Boolean).length;
  const refresh = () => {
    const n = count();
    pips.forEach((p, i) => p.classList.toggle('is-on', i < n));
    slotMarks.forEach((m, i) => m.classList.toggle('is-taken', !!slots[i]));
    frags.forEach((f) => f.setAttribute('aria-pressed', String(slots.includes(f.dataset.frag as FragmentId))));
    status.textContent = n === 0 ? t.status.empty : n === 3 ? t.status.full : n === 2 ? t.status.one : t.status.more.replace('{n}', String(3 - n));
    readBtn.disabled = n < 3;
    mirror.classList.toggle('is-full', n === 3);
    root.classList.toggle('is-full', n === 3);
  };

  const makeLayer = (id: FragmentId, i: number) => {
    const s = SLOTS[i];
    const f = byId.get(id)!;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `sn-layer${art[id] ? '' : ' sn-layer-glow'}`;
    b.dataset.layer = id;
    b.style.setProperty('--x', s.x);
    b.style.setProperty('--y', s.y);
    b.style.setProperty('--dur', s.dur);
    b.style.setProperty('--del', s.del);
    b.style.setProperty('--glow', FRAGMENT_GLYPH[id].glow);
    b.setAttribute('aria-label', t.takeOut.replace('{name}', f.name));
    // the button is a point at the piece's place; the picture is centred on it and drifts on its own,
    // so moving the point (left/top) and the drift (transform) never fight
    const pic = document.createElement('span');
    pic.className = 'sn-layer__art';
    pic.append(figure(id, true));
    b.append(pic);
    return b;
  };

  /** the centre of slot i, on the page */
  const slotPoint = (i: number) => {
    const r = glass.getBoundingClientRect();
    return { x: r.left + (parseFloat(SLOTS[i].x) / 100) * r.width, y: r.top + (parseFloat(SLOTS[i].y) / 100) * r.height, size: r.width * LAYER };
  };

  /** a fragment flies from `from` (a box on the page) into its slot, then settles into the dream */
  const place = (id: FragmentId, from?: DOMRect) => {
    if (busy || root.classList.contains('is-read') || slots.includes(id)) return;
    const i = slots.indexOf(null);
    if (i < 0) return;
    slots[i] = id;
    const layer = makeLayer(id, i);
    dream.append(layer);
    refresh();
    if (reduced || !from) {
      gsap.fromTo(layer, { opacity: 0 }, { opacity: 1, duration: reduced ? 0.3 : 0.7, clearProps: 'opacity' });
      return;
    }
    const to = slotPoint(i);
    const fly = document.createElement('div');
    fly.className = 'sn-ghost';
    fly.style.setProperty('--glow', FRAGMENT_GLYPH[id].glow);
    fly.append(figure(id, false));
    document.body.append(fly);
    gsap.set(fly, { left: from.left, top: from.top, width: from.width, height: from.height });
    gsap.set(layer, { opacity: 0 });
    gsap.to(fly, {
      left: to.x - to.size / 2,
      top: to.y - to.size / 2,
      width: to.size,
      height: to.size,
      opacity: 0.2,
      duration: 0.7,
      ease: 'power3.inOut',
      onComplete: () => fly.remove(),
    });
    gsap.to(layer, { opacity: 1, duration: 0.6, delay: 0.45, ease: 'power1.out', clearProps: 'opacity' });
  };

  const takeOut = (id: FragmentId) => {
    if (busy || root.classList.contains('is-read')) return;
    const i = slots.indexOf(id);
    if (i < 0) return;
    slots[i] = null;
    const layer = dream.querySelector<HTMLElement>(`[data-layer="${id}"]`);
    refresh();
    if (!layer) return;
    if (reduced) layer.remove();
    else gsap.to(layer, { opacity: 0, scale: 0.85, duration: 0.4, ease: 'power2.in', onComplete: () => layer.remove() });
  };

  /* ── dragging (mouse and pen; on touch a tap places) ───────────────────────── */
  const overMirror = (x: number, y: number) => {
    const r = glass.getBoundingClientRect();
    const dx = (x - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (y - (r.top + r.height / 2)) / (r.height / 2);
    return dx * dx + dy * dy <= 1.2;
  };
  const dragging = dragToStage<FragmentId>({
    items: frags,
    pick: (el) => {
      if (busy || root.classList.contains('is-read')) return null;
      const id = el.dataset.frag as FragmentId;
      return slots.includes(id) || count() >= 3 ? null : id;
    },
    ghost: (id) => {
      const g = document.createElement('div');
      g.className = 'sn-ghost';
      g.style.setProperty('--glow', FRAGMENT_GLYPH[id].glow);
      g.append(figure(id, false));
      document.body.append(g);
      return g;
    },
    grip: (g) => {
      const s = g.offsetWidth || 104;
      return [s / 2, s / 2];
    },
    stage: mirror,
    over: overMirror,
    drop: (id, r) => place(id, r),
    home: (el) => el.querySelector('.sn-frag__gem')!,
    back: 0.4,
  });

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const frag = target.closest<HTMLButtonElement>('[data-frag]');
    if (frag) {
      if (dragging.swallowed()) return;
      const id = frag.dataset.frag as FragmentId;
      if (slots.includes(id)) takeOut(id);
      else place(id, frag.querySelector('.sn-frag__gem')!.getBoundingClientRect());
      return;
    }
    const layer = target.closest<HTMLElement>('[data-layer]');
    if (layer) return takeOut(layer.dataset.layer as FragmentId);
    const entry = target.closest<HTMLElement>('[data-dream-key]');
    if (entry) reopen(entry.dataset.dreamKey!);
  });

  /* ── the book ──────────────────────────────────────────────────────────────── */
  const renderBook = () => {
    bookList.replaceChildren();
    bookEmpty.hidden = book.length > 0;
    countEl.textContent = t.count.replace('{n}', String(book.length)).replace('{total}', '84');
    for (const key of [...book].reverse()) {
      const ids = key.split('+') as FragmentId[];
      if (ids.length !== 3 || !ids.every((id) => byId.has(id))) continue;
      const r = readDream(ids);
      const title = byId.get(r.roles[0])!.dreamer;
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sn-dream';
      b.dataset.dreamKey = key;
      b.setAttribute('aria-label', t.reopen.replace('{dreamer}', title));
      const gems = document.createElement('span');
      gems.className = 'sn-dream__gems';
      gems.setAttribute('aria-hidden', 'true');
      for (const id of ids) {
        const s = document.createElement('span');
        s.className = 'sn-dream__gem';
        s.style.setProperty('--glow', FRAGMENT_GLYPH[id].glow);
        s.append(figure(id, false));
        gems.append(s);
      }
      const text = document.createElement('span');
      text.className = 'sn-dream__text';
      const bt = document.createElement('b');
      bt.textContent = title;
      const st = document.createElement('span');
      st.textContent = `${t.branches[r.branch].name} · ${ids.map((id) => byId.get(id)!.name).join(', ')}`;
      text.append(bt, st);
      b.append(gems, text);
      li.append(b);
      bookList.append(li);
    }
  };
  renderBook();

  bookPanel(bookToggle, bookBox);

  /* ── the reading ───────────────────────────────────────────────────────────── */
  const fillReading = (set: FragmentId[]) => {
    const r = readDream(set);
    const [a, b, c] = r.roles.map((id) => byId.get(id)!);
    R('dreamer').textContent = a.dreamer;
    R('who').textContent = t.dreamerLine.replace('{who}', b.who);
    R('branch').textContent = t.branches[r.branch].name;
    R('branchText').textContent = t.branches[r.branch].text;
    R('tell').textContent = byId.get(r.tell)!.tell;
    R('skill').textContent = t.skillLine.replace('{skill}', c.skill).replace('{holds}', a.holds);
    R('bringer').textContent = t.bringerLine.replace('{thing}', cap(b.thing)).replace('{place}', c.place).replace('{odd}', a.odd);
  };

  /** the read dream in the glass: the leading piece in front, the other two behind it like a double exposure,
   *  and the names of the three pieces under it */
  const makeMerged = (roles: [FragmentId, FragmentId, FragmentId]) => {
    const wrap = document.createElement('div');
    wrap.className = 'sn-merged';
    wrap.setAttribute('aria-hidden', 'true');
    roles.forEach((id, i) => wrap.style.setProperty(`--g${i}`, FRAGMENT_GLYPH[id].glow));
    const drift = document.createElement('div');
    drift.className = 'sn-merged__drift';
    const halo = document.createElement('span');
    halo.className = 'sn-merged__halo';
    const ghosts = [
      { id: roles[1], at: 'translate(-10%, 4%) scale(1.14)', r: '-7deg' },
      { id: roles[2], at: 'translate(10%, 4%) scale(1.14)', r: '7deg' },
    ].map(({ id, at, r }) => {
      const g = document.createElement('span');
      g.className = 'sn-merged__pic is-ghost';
      g.style.setProperty('--at', at);
      g.style.setProperty('--r', r);
      g.append(figure(id, true));
      return g;
    });
    const front = document.createElement('span');
    front.className = 'sn-merged__pic';
    front.append(figure(roles[0], true));
    drift.append(halo, ...ghosts, front);
    wrap.append(drift);
    const cap = document.createElement('p');
    cap.className = 'sn-merged__cap';
    cap.setAttribute('aria-hidden', 'true');
    // the dots keep to the name before them, so a line never starts with one
    cap.textContent = roles.map((id) => byId.get(id)!.name).join(' · ');
    return { wrap, cap, ghosts };
  };

  /** the pieces spiral into the centre, the glass ripples, a soft flash, and the dream resolves into one picture
   *  while the reading is written in where the pieces were */
  const read = () => {
    if (busy || count() < 3) return;
    busy = true;
    // on a phone the mirror sits above the pieces and the button: bring it into view, so the dream is seen
    // being read, with the reading written in just under it
    const onPhone = phone.matches;
    // on a phone the status over the mirror folds away while the pieces are drawn in: reckon with it
    const fold = onPhone ? head.offsetHeight + (parseFloat(getComputedStyle(head.parentElement!).rowGap) || 0) : 0;
    if (window.matchMedia('(max-width: 860px)').matches) {
      const m = mirror.getBoundingClientRect();
      const top = m.top - fold;
      const want = onPhone ? underHeader() : 96;
      if (top < want - 36 || m.bottom - fold > window.innerHeight) scrollToY(window.scrollY + top - want, 0.9);
    }
    const set = slots.filter(Boolean) as FragmentId[];
    const key = dreamKey(set);
    book = [...book.filter((k) => k !== key), key];
    saveBook(STORE, book);
    fillReading(set);
    renderBook();
    if (!reduced) gsap.fromTo(countEl, { opacity: 0.2 }, { opacity: 1, duration: 1.2, delay: 1.5, clearProps: 'opacity' });

    const layers = Array.from(dream.querySelectorAll<HTMLElement>('.sn-layer'));
    layers.forEach((l) => (l.tabIndex = -1));
    gsap.killTweensOf(layers);
    const merged = makeMerged(readDream(set).roles);
    dream.append(merged.wrap, merged.cap);
    const writes = ['dreamer', 'who', 'branch', 'branchText', 'tell', 'skill', 'bringer'].map(R);
    const labels = qa('.sn-reading__label');

    const show = () => {
      root.classList.add('is-read');
      compose.hidden = true;
      reading.hidden = false;
    };

    if (reduced) {
      show();
      gsap.set(layers, { autoAlpha: 0 });
      gsap.set(pearl, { opacity: 0.22 });
      gsap.fromTo([merged.wrap, merged.cap, reading], { opacity: 0 }, { opacity: 1, duration: 0.5, clearProps: 'opacity' });
      R('dreamer').focus({ preventScroll: true });
      busy = false;
      return;
    }

    gsap.set([merged.wrap, merged.cap], { opacity: 0 });
    const tl = gsap.timeline({
      onComplete: () => {
        busy = false;
        readTl = null;
      },
    });
    readTl = tl;
    if (onPhone) {
      // the pieces' box lends its children to the column there: fade them one by one, and fold the status
      // (its height and the gap under it) so that the mirror glides up instead of jumping when it goes
      tl.to([pickGrid, pickFoot], { opacity: 0, y: 8, duration: 0.5, ease: 'power1.in' }, 0);
      tl.to(head, { opacity: 0, height: 0, marginBottom: -fold + head.offsetHeight, duration: 0.55, ease: 'power2.inOut' }, 0);
    } else tl.to(compose, { opacity: 0, y: 8, duration: 0.5, ease: 'power1.in' }, 0);

    // the pieces are drawn in along a spiral, each from its own place, shrinking and blurring into light
    const w = glass.offsetWidth;
    const h = glass.offsetHeight;
    const MEET = 1.25;
    layers.forEach((l) => {
      const s = SLOTS[slots.indexOf(l.dataset.layer as FragmentId)] ?? SLOTS[0];
      const dx = ((parseFloat(s.x) - 50) / 100) * w;
      const dy = ((parseFloat(s.y) - 50) / 100) * h;
      const r0 = Math.hypot(dx, dy);
      const a0 = Math.atan2(dy, dx);
      const p = { t: 0 };
      tl.to(
        p,
        {
          t: 1,
          duration: MEET,
          ease: 'power2.in',
          onUpdate: () => {
            const a = a0 + p.t * Math.PI * 1.1;
            const r = r0 * (1 - p.t);
            l.style.left = `${50 + ((Math.cos(a) * r) / w) * 100}%`;
            l.style.top = `${50 + ((Math.sin(a) * r) / h) * 100}%`;
          },
        },
        0.05,
      );
      tl.fromTo(l, { filter: 'blur(0px) brightness(1)' }, { scale: 0.5, rotation: 40, filter: 'blur(5px) brightness(1.7)', duration: MEET, ease: 'power2.in', immediateRender: false }, 0.05);
      tl.to(l, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, MEET - 0.2);
    });
    // a whorl of pearl light turns with them and tightens to the centre
    tl.fromTo(swirl, { opacity: 0, scale: 1.1, rotation: 0 }, { scale: 0.35, rotation: 220, duration: MEET + 0.1, ease: 'power2.in' }, 0);
    tl.to(swirl, { opacity: 0.85, duration: 0.7, ease: 'power1.out' }, 0.1);
    tl.to(swirl, { opacity: 0, duration: 0.35, ease: 'power1.in' }, MEET - 0.15);
    // where they meet: a soft flash, and rings run out across the glass as on water
    tl.fromTo(pearl, { opacity: 0, scale: 0.15 }, { opacity: 0.95, scale: 0.85, duration: 0.35, ease: 'power2.out' }, MEET - 0.1);
    tl.to(pearl, { opacity: 0.22, scale: 1.05, duration: 1.3, ease: 'power2.inOut' }, MEET + 0.25);
    tl.fromTo(ripples, { opacity: 0.8, scale: 0.12 }, { opacity: 0, scale: 1.55, duration: 1.7, ease: 'power2.out', stagger: 0.26, immediateRender: false }, MEET);
    // the dream resolves out of the light: first the leading piece, then the other two behind it
    tl.fromTo(
      merged.wrap,
      { opacity: 0, scale: 0.72, filter: 'blur(10px) brightness(1.6)' },
      { opacity: 1, scale: 1, filter: 'blur(0px) brightness(1)', duration: 1.3, ease: 'power2.out', clearProps: 'filter,transform' },
      MEET + 0.1,
    );
    tl.fromTo(merged.ghosts, { opacity: 0 }, { opacity: 0.34, duration: 1.2, ease: 'power1.out', stagger: 0.15, clearProps: 'opacity' }, MEET + 0.5);
    tl.fromTo(merged.cap, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', clearProps: 'transform' }, MEET + 0.9);
    tl.call(
      () => {
        show();
        gsap.set([compose, head, pickGrid, pickFoot], { clearProps: 'opacity,transform,height,marginBottom' });
        gsap.set([...writes, ...labels, againWrap], { opacity: 0 });
      },
      [],
      0.55,
    );
    // the reading is written in, part after part, in reading order
    let at = MEET + 0.15;
    const order: [HTMLElement | null, HTMLElement][] = [
      [labels[0], writes[0]],
      [null, writes[1]],
      [labels[1], writes[2]],
      [null, writes[3]],
      [null, writes[4]],
      [labels[2], writes[5]],
      [labels[3], writes[6]],
    ];
    for (const [label, el] of order) {
      if (label) tl.to(label, { opacity: 1, duration: 0.5 }, at - 0.15);
      const len = (el.textContent || '').length;
      const dur = Math.min(1.3, 0.4 + len / 160);
      tl.call(() => el.classList.add('is-writing'), [], at);
      tl.fromTo(el, { opacity: 1, '--w': '0%' }, { '--w': '114%', duration: dur, ease: 'power1.inOut', onComplete: () => el.classList.remove('is-writing') }, at);
      at += dur * 0.6;
    }
    tl.to(againWrap, { opacity: 1, duration: 0.6 }, at);
    tl.call(() => R('dreamer').focus({ preventScroll: true }), [], MEET + 0.2);
  };
  readBtn.addEventListener('click', read);

  /** back to an empty mirror and nine pieces */
  const reset = (animate: boolean) => {
    const done = () => {
      readTl?.kill();
      readTl = null;
      root.classList.remove('is-read');
      dream.replaceChildren();
      slots.fill(null);
      reading.hidden = true;
      compose.hidden = false;
      gsap.set(pearl, { opacity: 0, scale: 1 });
      gsap.set([swirl, ...ripples], { clearProps: 'all' });
      gsap.set([reading, againWrap], { clearProps: 'opacity' });
      gsap.set([compose, head, pickGrid, pickFoot], { clearProps: 'opacity,transform,height,marginBottom' });
      refresh();
    };
    if (!animate || reduced) return done();
    return new Promise<void>((res) =>
      gsap.to([reading, pearl, dream], {
        opacity: 0,
        duration: 0.45,
        onComplete: () => {
          done();
          gsap.set(dream, { clearProps: 'opacity' });
          // on a phone the pieces' box has no box of its own, so its parts fade in themselves
          const back = phone.matches ? [head, ...frags, pickFoot] : [compose, ...frags];
          gsap.fromTo(back, { opacity: 0 }, { opacity: 1, duration: 0.6, stagger: 0.025, ease: 'power2.out', clearProps: 'opacity' });
          res();
        },
      }),
    );
  };
  again.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    await reset(true);
    busy = false;
    frags[0]?.focus({ preventScroll: true });
    // on a phone the reading was long and the pieces are back above it: return to the status and the mirror
    if (phone.matches) {
      const h = head.getBoundingClientRect();
      if (h.top < underHeader() - 4 || h.top > window.innerHeight * 0.4) scrollToY(window.scrollY + h.top - underHeader(), 0.9);
    }
  });

  /** a dream from the book: set it in the mirror and read it again */
  const reopen = async (key: string) => {
    if (busy) return;
    const ids = key.split('+') as FragmentId[];
    if (ids.length !== 3 || !ids.every((id) => byId.has(id))) return;
    busy = true;
    if (root.classList.contains('is-read')) await reset(true);
    else reset(false);
    busy = false;
    ids.forEach((id) => place(id));
    const r = plate.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.4) {
      const y = window.scrollY + r.top - 90;
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration: 1 });
      else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }
    window.setTimeout(read, reduced ? 50 : 700);
  };

  refresh();
}
