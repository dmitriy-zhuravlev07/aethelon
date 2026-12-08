import { gsap, reduced, mulberry32 } from '../core';

/**
 * The Scars map. Five worlds as medallions; between each pair, a few torn rifts.
 * One rift stands for a handful of Scars (twelve Scars → four rifts, one Scar → one rift),
 * so the bond between former neighbours reads as dense without drowning the map.
 * Where a rift meets a world's rim it leaves a small jagged tear in the colour of the world it leads to.
 */

type World = { slug: string; name: string; accent: string; will: string; total: number };
type Pair = { a: string; b: string; n: number; key: string; callout?: 'record' | 'only' | 'none'; name: string; text: string };
type Data = {
  worlds: World[];
  pairs: Pair[];
  t: { lang: string; one: string; few: string; many: string; leadsTo: string; known: string; callouts: Record<string, string> };
};
type P = { x: number; y: number };

const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
const mk = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
const pd = (pts: P[]) => 'M' + pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L');
const riftsFor = (n: number) => (n === 0 ? 0 : Math.ceil(n / 3));
/** A rift: a ragged almond-shaped tear, pointing away from its base. Width w, length L. */
const RIFT = (L: number, w: number) => {
  const R: [number, number][] = [
    [0.5, 0.12], [0.34, 0.27], [0.62, 0.44], [0.3, 0.6], [0.55, 0.78], [0.22, 0.9],
  ];
  const Lf: [number, number][] = [
    [-0.26, 0.86], [-0.6, 0.7], [-0.32, 0.52], [-0.64, 0.36], [-0.36, 0.2], [-0.46, 0.08],
  ];
  const pt = ([x, y]: [number, number]) => `${(x * w).toFixed(1)} ${(-y * L).toFixed(1)}`;
  return `M0 0 L${R.map(pt).join(' L')} L0 ${(-L).toFixed(1)} L${Lf.map(pt).join(' L')} Z`;
};

export function initScarsMap(root: HTMLElement) {
  const data = JSON.parse(root.dataset.map ?? '{}') as Data;
  // one / few / many by the page language's plural rules (Ukrainian and Russian have three forms)
  const rules = new Intl.PluralRules(data.t.lang);
  const plural = (n: number) => { const k = rules.select(n); return k === 'one' ? data.t.one : k === 'few' ? data.t.few : data.t.many; };
  const board = root.querySelector<HTMLElement>('.smap__board')!;
  const svg = root.querySelector<SVGSVGElement>('.smap__svg')!;
  const defs = svg.querySelector('defs')!;
  const gThreads = svg.querySelector<SVGGElement>('.smap__threads')!;
  const gMarks = svg.querySelector<SVGGElement>('.smap__marks')!;
  const gBadges = svg.querySelector<SVGGElement>('.smap__badges')!;
  const medals = [...root.querySelectorAll<HTMLElement>('.medal')];
  const views = Object.fromEntries([...root.querySelectorAll<HTMLElement>('.pv')].map((v) => [v.dataset.view!, v])) as Record<
    'default' | 'world' | 'pair',
    HTMLElement
  >;
  const f = (name: string) => root.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  const idx = Object.fromEntries(data.worlds.map((w, i) => [w.slug, i])) as Record<string, number>;

  let bundles: { g: SVGGElement; pair: number; cores: SVGPathElement[] }[] = [];
  let marks: { g: SVGGElement; pair: number }[] = [];
  let badges: { g: SVGGElement; pair: number }[] = [];
  // the map draws itself in once, when it comes into view; until then every rebuild starts hidden
  let played = reduced;
  let builtW = 0;
  let builtH = 0;

  const build = () => {
    const W = board.clientWidth;
    const H = board.clientHeight;
    // the observer also reports the size the map was just built at
    if (!W || !H || (W === builtW && H === builtH)) return;
    builtW = W;
    builtH = H;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    [defs, gThreads, gMarks, gBadges].forEach((g) => g.replaceChildren());
    bundles = [];
    marks = [];
    badges = [];

    const small = W < 600;
    // medallions sit close on a tight pentagon, so the threads fill the space between them
    const m = Math.min(W, H) * (small ? 0.2 : 0.2);
    const R = Math.min(W * (small ? 0.36 : 0.37), H * (small ? 0.32 : 0.36));
    const cx = W / 2;
    const cy = H * (small ? 0.53 : 0.52);
    const pos: P[] = data.worlds.map((_, i) => {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * (small ? 1.2 : 1) };
    });
    medals.forEach((md, i) => {
      md.dataset.cap = i === 0 ? 'top' : 'bottom';
      md.style.setProperty('--m', `${m}px`);
      md.style.left = `${pos[i].x}px`;
      md.style.top = `${pos[i].y}px`;
    });

    const ring = m / 2 + 8;
    const isNeighbours = (a: P, b: P) => Math.hypot((a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy) > R * 0.5;

    // the place where the Source was: a faint ring and a spark where the far rifts cross
    const src = mk('g', { class: 'source', transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)})` });
    const sg = mk('radialGradient', { id: 'source-glow' });
    sg.appendChild(mk('stop', { offset: 0, 'stop-color': '#f6dfa8', 'stop-opacity': 0.16 }));
    sg.appendChild(mk('stop', { offset: 1, 'stop-color': '#f6dfa8', 'stop-opacity': 0 }));
    defs.appendChild(sg);
    src.appendChild(mk('circle', { r: R * 0.34, class: 'source__glow' }));
    src.appendChild(mk('circle', { r: R * 0.26, class: 'source__ring source__ring--turn' }));
    src.appendChild(mk('circle', { r: R * 0.17, class: 'source__ring' }));
    src.appendChild(mk('circle', { r: R * 0.08, class: 'source__ring source__ring--in' }));
    src.appendChild(mk('rect', { x: -3.5, y: -3.5, width: 7, height: 7, transform: 'rotate(45)', class: 'source__gem' }));
    gThreads.appendChild(src);

    // one tear on each rim per pair, turned toward the side the bundle bows to
    const anchor = (wi: number, other: number) => {
      const p = pos[wi];
      const q = pos[other];
      let dir = Math.atan2(q.y - p.y, q.x - p.x);
      const mx = (p.x + q.x) / 2 - cx;
      const my = (p.y + q.y) / 2 - cy;
      const cross = Math.cos(dir) * my - Math.sin(dir) * mx;
      // on phones the captions sit under the medallions, so neighbour threads leave from the inner side
      if (Math.hypot(mx, my) > R * 0.5) dir += (cross > 0 ? 1 : -1) * (small ? -0.45 : 0.3);
      const ox = Math.cos(dir);
      const oy = Math.sin(dir);
      return { x: p.x + ox * ring, y: p.y + oy * ring, ox, oy, th: dir };
    };

    data.pairs.forEach((pr, pi) => {
      const ia = idx[pr.a];
      const ib = idx[pr.b];
      const A = pos[ia];
      const B = pos[ib];
      const k = riftsFor(pr.n);
      const g = mk('g', { class: 'bundle' });
      const cores: SVGPathElement[] = [];
      const neighbours = isNeighbours(A, B);
      const base0 = anchor(ia, ib);
      const base3 = anchor(ib, ia);
      const dist = Math.hypot(base3.x - base0.x, base3.y - base0.y);
      const mx = (A.x + B.x) / 2 - cx;
      const my = (A.y + B.y) / 2 - cy;
      let nx = -(B.y - A.y);
      let ny = B.x - A.x;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      if (nx * mx + ny * my < 0) {
        nx = -nx;
        ny = -ny;
      }
      const rnd = mulberry32(500 + pi * 13);
      // every Scar of a pair is its own tear: its own slit on each rim and its own thread, with air between them
      const spread = small ? 0.15 : 0.18;
      const rim = (bse: typeof base0, wi: number, shift: number) => {
        const th = bse.th + shift;
        return { x: pos[wi].x + Math.cos(th) * ring, y: pos[wi].y + Math.sin(th) * ring, ox: Math.cos(th), oy: Math.sin(th), th };
      };
      const N = 40;
      const curve = (o: number) => {
        // turn each anchor so that a positive offset always moves the tear towards the bow side (n),
        // whatever way round the pair happens to sit; otherwise some bundles squeeze together
        const sideA = -Math.sin(base0.th) * nx + Math.cos(base0.th) * ny >= 0 ? 1 : -1;
        const sideB = -Math.sin(base3.th) * nx + Math.cos(base3.th) * ny >= 0 ? 1 : -1;
        const p0 = rim(base0, ia, o * spread * sideA);
        const p3 = rim(base3, ib, o * spread * sideB);
        let c1: P;
        let c2: P;
        if (neighbours) {
          const L = dist * 0.28;
          const bow = dist * ((small ? -0.05 : 0.1) + o * (small ? 0.05 : 0.07));
          c1 = { x: p0.x + p0.ox * L + nx * bow, y: p0.y + p0.oy * L + ny * bow };
          c2 = { x: p3.x + p3.ox * L + nx * bow, y: p3.y + p3.oy * L + ny * bow };
        } else {
          // long links are drawn into the Source and out again: where the Wills once touched
          const off = o * (small ? 9 : 13);
          c1 = { x: p0.x + (cx - p0.x) * 0.74 + nx * off, y: p0.y + (cy - p0.y) * 0.74 + ny * off };
          c2 = { x: p3.x + (cx - p3.x) * 0.74 + nx * off, y: p3.y + (cy - p3.y) * 0.74 + ny * off };
        }
        const kinks = [0.25, 0.5, 0.75].map((t) => ({ t, v: (rnd() - 0.5) * 3 }));
        const pts: P[] = [];
        for (let s2 = 0; s2 <= N; s2++) {
          const t = s2 / N;
          const u = 1 - t;
          const x = u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x;
          const y = u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y;
          let kv = 0;
          let prev = { t: 0, v: 0 };
          for (const kk of [...kinks, { t: 1, v: 0 }]) {
            if (t <= kk.t) {
              kv = prev.v + ((t - prev.t) / (kk.t - prev.t)) * (kk.v - prev.v);
              break;
            }
            prev = kk;
          }
          pts.push({ x: x + nx * kv, y: y + ny * kv });
        }
        return { pts, p0, p3 };
      };
      const mid = curve(0);
      const badgeAt = mid.pts[Math.round(N * (neighbours ? 0.5 : 0.24))];

      if (k === 0) {
        g.appendChild(mk('path', { class: 'thr-none', d: pd(mid.pts) }));
      } else {
        const gid = `sg-${pi}`;
        const grad = mk('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: A.x, y1: A.y, x2: B.x, y2: B.y });
        grad.appendChild(mk('stop', { offset: 0, 'stop-color': data.worlds[ia].accent }));
        grad.appendChild(mk('stop', { offset: 0.5, 'stop-color': '#f6dfa8' }));
        grad.appendChild(mk('stop', { offset: 1, 'stop-color': data.worlds[ib].accent }));
        defs.appendChild(grad);
        const stroke = `url(#${gid})`;
        for (let j = 0; j < k; j++) {
          const c = curve(j - (k - 1) / 2);
          const d = pd(c.pts);
          g.appendChild(mk('path', { class: 'thr-glow', d, stroke, 'stroke-width': 5 }));
          const core = mk('path', { class: 'thr', d, stroke });
          g.appendChild(core);
          cores.push(core);
          if (!reduced) {
            const flow = mk('path', { class: 'thr-flow', d });
            flow.style.animationDuration = `${(5 + rnd() * 4).toFixed(2)}s`;
            flow.style.animationDelay = `${(-rnd() * 8).toFixed(2)}s`;
            g.appendChild(flow);
          }
          // a small glowing slit where this thread leaves each rim
          [
            [c.p0, ib],
            [c.p3, ia],
          ].forEach(([an, other]) => {
            const at = an as typeof c.p0;
            const col = data.worlds[other as number].accent;
            const mg = mk('g', { class: 'mark', transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${((at.th * 180) / Math.PI).toFixed(1)})` });
            const len = small ? 5.5 : 7;
            const w = 2.2;
            const slit = `M${-len} 0 Q${-len * 0.3} ${-w} 0 ${-w * 0.6} Q${len * 0.4} ${-w * 1.1} ${len} 0 Q${len * 0.3} ${w} 0 ${w * 0.7} Q${-len * 0.4} ${w * 1.05} ${-len} 0 Z`;
            mg.appendChild(mk('path', { class: 'slit-glow', d: slit, fill: col, transform: 'rotate(90) scale(1.6)' }));
            mg.appendChild(mk('path', { class: 'slit', d: slit, fill: col, transform: 'rotate(90)' }));
            mg.appendChild(mk('path', { class: 'slit-core', d: `M${-len * 0.7} 0 L${len * 0.7} 0`, transform: 'rotate(90)' }));
            gMarks.appendChild(mg);
            marks.push({ g: mg, pair: pi });
          });
        }
      }

      const hit = mk('path', { class: 'thr-hit', d: pd(mid.pts) });
      hit.addEventListener('pointerenter', () => focusPair(pi));
      hit.addEventListener('click', () => focusPair(pi));
      g.appendChild(hit);
      gThreads.appendChild(g);
      bundles.push({ g, pair: pi, cores });

      const bg = mk('g', { class: 'badge', transform: `translate(${badgeAt.x.toFixed(1)} ${badgeAt.y.toFixed(1)})`, tabindex: 0, role: 'button' });
      bg.setAttribute('aria-label', `${data.worlds[ia].name} – ${data.worlds[ib].name}: ${pr.n} ${plural(pr.n)}`);
      bg.appendChild(mk('rect', { x: -10, y: -10, width: 20, height: 20, transform: 'rotate(45)' }));
      const tx = mk('text', { x: 0, y: 0.5 });
      tx.textContent = String(pr.n);
      bg.appendChild(tx);
      bg.addEventListener('pointerenter', () => focusPair(pi));
      bg.addEventListener('focus', () => focusPair(pi));
      bg.addEventListener('click', () => focusPair(pi));
      gBadges.appendChild(bg);
      badges.push({ g: bg, pair: pi });
    });

    if (!played) hide();
    applyFocus();
  };

  /* ── focus ─────────────────────────────────────────────── */
  let fWorld = -1;
  let fPair = -1;
  const show = (v: 'default' | 'world' | 'pair') => Object.entries(views).forEach(([k, n]) => n.classList.toggle('is-on', k === v));
  const lit = (pi: number) =>
    fPair >= 0 ? pi === fPair : fWorld >= 0 && (idx[data.pairs[pi].a] === fWorld || idx[data.pairs[pi].b] === fWorld);

  const applyFocus = () => {
    root.classList.toggle('is-focus', fWorld >= 0 || fPair >= 0);
    bundles.forEach((b) => b.g.classList.toggle('is-lit', lit(b.pair)));
    marks.forEach((m) => m.g.classList.toggle('is-lit', lit(m.pair)));
    badges.forEach((b) => b.g.classList.toggle('is-lit', lit(b.pair)));
    medals.forEach((md, i) => {
      const on = fWorld === i || (fPair >= 0 && (idx[data.pairs[fPair].a] === i || idx[data.pairs[fPair].b] === i));
      md.classList.toggle('is-lit', on);
    });
  };

  const icon = (c: string) => `<svg class="ricon" viewBox="-6 -17 12 18" aria-hidden="true"><path d="${RIFT(16, 7)}" style="--bc:${c}" /></svg>`;

  const focusWorld = (i: number) => {
    if (fWorld === i && fPair < 0) return;
    fWorld = i;
    fPair = -1;
    const w = data.worlds[i];
    views.world.style.setProperty('--c', w.accent);
    views.world.querySelectorAll<HTMLElement>('.banner__img').forEach((b) => b.classList.toggle('is-on', b.dataset.slug === w.slug));
    f('will').textContent = w.will;
    f('name').textContent = w.name;
    f('total').textContent = String(w.total);
    f('totalWord').textContent = plural(w.total);
    const rows = data.pairs
      .filter((p) => p.a === w.slug || p.b === w.slug)
      .map((p) => ({ other: data.worlds[idx[p.a === w.slug ? p.b : p.a]], n: p.n }))
      .sort((a, b) => b.n - a.n);
    f('dest').innerHTML = rows
      .map(
        (r, k) =>
          `<li style="--bc:${r.other.accent};--d:${k * 70}ms">${icon(r.other.accent)}<span class="dest__name">${r.other.name}</span><span class="tally">${'<i></i>'.repeat(r.n) || '<em>—</em>'}</span><span class="n">${r.n}</span></li>`,
      )
      .join('');
    show('world');
    applyFocus();
  };

  const focusPair = (pi: number) => {
    if (fPair === pi) return;
    fPair = pi;
    fWorld = -1;
    const p = data.pairs[pi];
    const A = data.worlds[idx[p.a]];
    const B = data.worlds[idx[p.b]];
    views.pair.querySelectorAll<HTMLElement>('.duo__slot').forEach((slot) => {
      const slug = slot.dataset.side === 'a' ? A.slug : B.slug;
      slot.querySelectorAll<HTMLElement>('.duo__img').forEach((im) => im.classList.toggle('is-on', im.dataset.slug === slug));
    });
    const tag = p.callout ? data.t.callouts[p.callout] : '';
    f('pairTag').textContent = tag;
    f('pairTag').style.display = tag ? '' : 'none';
    f('pairTitle').innerHTML = `${A.name}<i>&amp;</i>${B.name}`;
    f('pairN').textContent = String(p.n);
    f('pairWord').textContent = plural(p.n);
    f('knownWrap').style.display = p.name ? '' : 'none';
    f('kname').textContent = p.name;
    f('ptext').textContent = p.text;
    f('ptext').style.display = p.text ? '' : 'none';
    show('pair');
    applyFocus();
  };

  const clear = () => {
    fWorld = -1;
    fPair = -1;
    show('default');
    applyFocus();
  };

  medals.forEach((md, i) => {
    md.addEventListener('pointerenter', () => focusWorld(i));
    md.addEventListener('focus', () => focusWorld(i));
    md.addEventListener('click', () => focusWorld(i));
  });
  // leaving the map for the card keeps what you were looking at; leaving both resets it
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') clear();
  });

  // rows in the default card light their pair on the map without leaving the default view
  root.querySelectorAll<HTMLElement>('.notable__row').forEach((row) => {
    const pi = Number(row.dataset.pair);
    const on = () => {
      fPair = pi;
      fWorld = -1;
      applyFocus();
    };
    const off = () => {
      fPair = -1;
      applyFocus();
    };
    row.addEventListener('pointerenter', on);
    row.addEventListener('pointerleave', off);
    row.addEventListener('focus', on);
    row.addEventListener('blur', off);
    row.addEventListener('click', () => focusPair(pi));
  });
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget as Node)) clear();
  });

  /* ── reveal ────────────────────────────────────────────── */
  // a rebuild before the map was seen starts hidden too
  const hide = () => {
    gsap.set(medals, { opacity: 0, scale: 0.8 });
    gsap.set([...marks.map((m) => m.g), ...badges.map((b) => b.g)], { opacity: 0 });
    gsap.set(gThreads.querySelectorAll('.thr-glow, .thr-flow, .thr-none'), { opacity: 0 });
    bundles.forEach((b) =>
      b.cores.forEach((p) => {
        const len = p.getTotalLength();
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len}`;
      }),
    );
  };
  const play = () => {
    played = true;
    gsap.to(medals, { opacity: 1, scale: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08, clearProps: 'transform,opacity' });
    gsap.to(
      marks.map((m) => m.g),
      { opacity: 1, duration: 0.5, delay: 0.5, stagger: { each: 0.015, from: 'random' }, clearProps: 'opacity' },
    );
    bundles.forEach((b, i) =>
      b.cores.forEach((p, k) =>
        gsap.to(p.style, {
          strokeDashoffset: 0,
          duration: 1.4,
          ease: 'power3.inOut',
          delay: 0.6 + i * 0.06 + k * 0.05,
          onComplete: () => {
            p.style.strokeDasharray = '';
            p.style.strokeDashoffset = '';
          },
        }),
      ),
    );
    gsap.to(gThreads.querySelectorAll('.thr-glow, .thr-flow, .thr-none'), { opacity: 1, duration: 1, delay: 1.5, clearProps: 'opacity' });
    gsap.to(
      badges.map((b) => b.g),
      { opacity: 1, duration: 0.6, delay: 1.6, stagger: 0.05, clearProps: 'opacity' },
    );
  };
  if (!played) {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        play();
      },
      { threshold: 0.3 },
    );
    io.observe(board);
  }

  build();
  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(build, 80);
  }).observe(board);
}
