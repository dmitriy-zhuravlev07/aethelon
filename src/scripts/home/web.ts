import { gsap, reduced, finePointer } from '../core';
import { initHeroModal } from '../hero-modal';
import { modalHero, SEAM_GOLD, type HeroCards } from '../hero-cards';

/**
 * The web of connections. Seven seamwalkers in the middle, the ten heroes of the cycles around them,
 * two beside each world. Ties are taut threads: the cursor pushes them aside and they spring back.
 * Hover lights a hero's ties; click opens the hero card.
 * On phones the web becomes three columns: heroes of each world left and right, seamwalkers down the middle.
 */

type Data = HeroCards & {
  seam: string[];
  cycle: string[];
  worlds: { slug: string; name: string; accent: string }[];
};
type P = { x: number; y: number };
type Tie = {
  a: string;
  b: string;
  A: P;
  B: P;
  q: P; // resting control point
  o: P; // displacement
  v: P; // velocity
  path: SVGPathElement;
  glint: SVGPathElement;
};

const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
const mk = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
const curve = (t: Tie) =>
  `M${t.A.x.toFixed(1)} ${t.A.y.toFixed(1)} Q${(t.q.x + t.o.x).toFixed(1)} ${(t.q.y + t.o.y).toFixed(1)} ${t.B.x.toFixed(1)} ${t.B.y.toFixed(1)}`;

export function initWeb(stage: HTMLElement) {
  const section = stage.closest('section')!;
  const data = JSON.parse(stage.dataset.webJson ?? '{}') as Data;
  const svg = stage.querySelector<SVGSVGElement>('.web__svg')!;
  const defs = svg.querySelector('defs')!;
  const gTies = svg.querySelector<SVGGElement>('.web__ties')!;
  const labels = stage.querySelector<HTMLElement>('.web__labels')!;
  const tip = stage.querySelector<HTMLElement>('[data-tip]')!;
  const nodes = new Map([...stage.querySelectorAll<HTMLElement>('.node')].map((n) => [n.dataset.hero!, n]));
  const bySlug = new Map(data.heroes.map((h) => [h.slug, h]));
  const pos = new Map<string, P>();
  let ties: Tie[] = [];

  const build = () => {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!W || !H) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    defs.replaceChildren();
    gTies.replaceChildren();
    labels.replaceChildren();
    const small = W < 700;
    const cx = W / 2;
    const cy = H / 2;

    if (small) {
      // three columns: a world per row, its heroes left and right, the seamwalkers down the middle
      data.worlds.forEach((w, wi) => {
        const y = H * (0.08 + wi * 0.21);
        const pair = data.cycle.filter((s) => bySlug.get(s)!.world === w.slug);
        pair.forEach((slug, j) => pos.set(slug, { x: W * (j === 0 ? 0.15 : 0.85), y }));
      });
      data.seam.forEach((slug, i) => pos.set(slug, { x: W * 0.5, y: H * (0.06 + (i * 0.88) / (data.seam.length - 1)) }));
    } else {
      const R = Math.min(W * 0.46, H * 0.47);
      const at = (a: number, r: number): P => ({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.92 });
      data.seam.forEach((slug, i) => pos.set(slug, at(-Math.PI / 2 + ((i + 0.5) * TAU) / data.seam.length, R * 0.4)));
      data.worlds.forEach((w, wi) => {
        const a = -Math.PI / 2 + (wi * TAU) / 5;
        const pair = data.cycle.filter((s) => bySlug.get(s)!.world === w.slug);
        pair.forEach((slug, j) => pos.set(slug, at(a + (j === 0 ? -0.2 : 0.2), R * 0.86)));
        const lp = at(a, R * 1.08);
        const span = document.createElement('span');
        span.textContent = w.name;
        span.style.left = `${lp.x}px`;
        span.style.top = `${lp.y}px`;
        span.style.color = w.accent;
        labels.appendChild(span);
      });
    }
    pos.forEach((p, slug) => {
      const n = nodes.get(slug)!;
      n.style.left = `${p.x}px`;
      n.style.top = `${p.y}px`;
    });

    ties = data.ties.map((t, i) => {
      const A = pos.get(t.a)!;
      const B = pos.get(t.b)!;
      const ha = bySlug.get(t.a)!;
      const hb = bySlug.get(t.b)!;
      const mx = (A.x + B.x) / 2;
      const my = (A.y + B.y) / 2;
      // threads sag a little towards the middle, like silk under its own weight
      const q = small ? { x: mx + (cx - mx) * 0.3, y: my + 14 } : { x: mx + (cx - mx) * 0.22, y: my + (cy - my) * 0.22 + 10 };
      const gid = `wt-${i}`;
      const grad = mk('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: A.x, y1: A.y, x2: B.x, y2: B.y });
      grad.appendChild(mk('stop', { offset: 0, 'stop-color': ha.kind === 'seam' ? SEAM_GOLD : ha.accent }));
      grad.appendChild(mk('stop', { offset: 1, 'stop-color': hb.kind === 'seam' ? SEAM_GOLD : hb.accent }));
      defs.appendChild(grad);
      const tie: Tie = { a: t.a, b: t.b, A, B, q, o: { x: 0, y: 0 }, v: { x: 0, y: 0 }, path: mk('path', { class: 'tie', stroke: `url(#${gid})` }), glint: mk('path', { class: 'tie-glint' }) };
      tie.glint.style.animationDelay = `${(-i * 0.7).toFixed(1)}s`;
      const d = curve(tie);
      tie.path.setAttribute('d', d);
      tie.glint.setAttribute('d', d);
      gTies.appendChild(tie.path);
      gTies.appendChild(tie.glint);
      return tie;
    });
  };

  /* ── threads that feel the cursor ─────────────────────── */
  let px = -9999;
  let py = -9999;
  let active = false;
  let visible = false;
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    px = e.clientX - r.left;
    py = e.clientY - r.top;
    wake();
  });
  stage.addEventListener('pointerleave', () => {
    px = py = -9999;
  });
  const step = () => {
    if (!visible) return;
    let moving = false;
    for (const t of ties) {
      // nearest point of the thread is close enough to its midpoint for a soft push
      const mx = 0.25 * t.A.x + 0.5 * (t.q.x + t.o.x) + 0.25 * t.B.x;
      const my = 0.25 * t.A.y + 0.5 * (t.q.y + t.o.y) + 0.25 * t.B.y;
      const dx = mx - px;
      const dy = my - py;
      const d = Math.hypot(dx, dy);
      let fx = 0;
      let fy = 0;
      if (d < 110 && d > 0.01) {
        const k = (1 - d / 110) * 2.4;
        fx = (dx / d) * k;
        fy = (dy / d) * k;
      }
      // a spring with little damping, so a plucked thread wobbles before it settles
      t.v.x = (t.v.x + fx - t.o.x * 0.06) * 0.88;
      t.v.y = (t.v.y + fy - t.o.y * 0.06) * 0.88;
      t.o.x += t.v.x;
      t.o.y += t.v.y;
      if (Math.abs(t.v.x) + Math.abs(t.v.y) + Math.abs(t.o.x) + Math.abs(t.o.y) > 0.05) {
        moving = true;
        const dd = curve(t);
        t.path.setAttribute('d', dd);
        t.glint.setAttribute('d', dd);
      }
    }
    if (!moving && px < -1000) sleep();
  };
  const wake = () => {
    if (active || reduced || !finePointer) return;
    active = true;
    gsap.ticker.add(step);
  };
  const sleep = () => {
    active = false;
    gsap.ticker.remove(step);
  };
  new IntersectionObserver((en) => (visible = en[en.length - 1].isIntersecting)).observe(stage);

  /* ── hover focus ───────────────────────────────────────── */
  const focus = (slug: string | null) => {
    section.classList.toggle('is-focus', !!slug);
    const linked = new Set<string>(slug ? [slug] : []);
    ties.forEach((t) => {
      const on = !!slug && (t.a === slug || t.b === slug);
      t.path.classList.toggle('is-lit', on);
      t.glint.classList.toggle('is-lit', on);
      if (on) {
        linked.add(t.a);
        linked.add(t.b);
      }
    });
    nodes.forEach((n, s) => n.classList.toggle('is-lit', linked.has(s)));
    tip.textContent = slug ? bySlug.get(slug)!.line : '';
  };
  nodes.forEach((n, slug) => {
    // hover lighting is for a mouse: a tap goes straight to the card, without dimming the whole web on the way
    n.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && focus(slug));
    n.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && focus(null));
    n.addEventListener('focus', () => n.matches(':focus-visible') && focus(slug));
    n.addEventListener('blur', () => focus(null));
    n.addEventListener('click', () => open(slug));
    // a finger (or the mouse) coming down on a portrait starts the card's pictures before the click arrives
    n.addEventListener('pointerdown', () => modal.warm(slug), { passive: true });
  });

  /* ── hero modal ────────────────────────────────────────── */
  const modal = initHeroModal(section.querySelector<HTMLDialogElement>('[data-hm]')!, (slug) => modalHero(data, slug));
  const open = (slug: string) => modal.open(slug);
  // other parts of the page (the quiz result) may ask for a hero's card, with a way back to where they were
  document.documentElement.dataset.heroCards = 'all';
  document.addEventListener('aeth:hero', (e) => {
    const d = (e as CustomEvent<string | { slug: string; back?: () => void; backLabel?: string }>).detail;
    if (typeof d === 'string') modal.open(d);
    else modal.open(d.slug, { back: d.back, backLabel: d.backLabel });
  });

  build();
  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(build, 80);
  }).observe(stage);
}
