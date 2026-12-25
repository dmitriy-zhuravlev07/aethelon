import { gsap, reduced, whenVisible, getLenis } from '../core';
import type { RiteContent, RiteOptionId, RiteTotem, TotemId } from '../../i18n/twain/rite.en';
import { RITE_GLYPH, TOTEM_LINE } from '../../components/world/twain/rite-art';

/**
 * The Rite of Meeting (Twain). Four steps of three pictures; four candles light one by one; then the dark, mist
 * condenses into the Totem and its card arrives. Found Totems are kept in a folding bestiary (localStorage).
 *
 * ── The trait model ──────────────────────────────────────────────────────────────────────────────
 * Four leanings, each picture pushes the walker along some of them by −1, 0 or +1 (LEAN below):
 *   pace   stillness (−) … motion (+)
 *   hold   sight (−)     … strength (+)
 *   nerve  patience (−)  … daring (+)
 *   kin    solitude (−)  … company (+)
 * The four pushes are summed; later choices weigh a little more (WEIGHT: the altar has the last word),
 * which also settles ties.
 *
 * The Totem comes from the first three leanings. Each Totem stands where two of them meet (TOTEM_AT): the twelve
 * pairs pace×hold, pace×nerve and hold×nerve, each in four sign combinations (the edges of a cube):
 *   motion+strength stag    motion+sight hawk     stillness+strength bear    stillness+sight hare
 *   motion+daring   lynx    motion+patience wolf  stillness+daring snake     stillness+patience heron
 *   strength+daring boar    strength+patience turtle  sight+daring fox       sight+patience raven
 * The walker meets the Totem whose pair best matches the sum (largest dot product; on an exact tie, the one
 * listed first in TOTEM_AT).
 *
 * The shade comes from the fourth leaning: solitude gives a Totem's first shade, company (or an exact balance)
 * its second (see `shades` in i18n/twain/rite.en.ts: wolf Lone / Leader, turtle Shell / Shield, and so on).
 *
 * Over all 81 paths: stag 4, hawk 6, bear 10, hare 10, lynx 4, wolf 7, snake 4, heron 11, boar 6, turtle 6,
 * fox 7, raven 6. Every Totem can be met in both shades, by at least two paths each.
 */
type Lean = [pace: number, hold: number, nerve: number, kin: number];
const LEAN: Record<RiteOptionId, Lean> = {
  // a door: a house with people behind it · forcing through thorns alone · standing to look at a door to nowhere
  oak: [0, 1, -1, 1],
  hedge: [1, 1, 1, -1],
  field: [-1, -1, 0, -1],
  // a light: a still flame at a hearth · cold light to watch by, alone · the hour to set out
  candle: [-1, 0, -1, 1],
  moon: [-1, -1, 0, -1],
  dawn: [1, 1, 1, 0],
  // a track: a long steady trail · a leap into the air · something heavy keeping watch over a stone
  forest: [1, 0, -1, -1],
  stops: [1, -1, 1, 0],
  circle: [-1, 1, -1, 1],
  // the altar: a door to open for someone · lightness · weight
  key: [-1, -1, 1, 1],
  feather: [1, -1, -1, 0],
  stone: [-1, 1, 0, 0],
};
const WEIGHT = [1, 1.04, 1.08, 1.12];
const TOTEM_AT: [TotemId, [number, number, number]][] = [
  ['stag', [1, 1, 0]],
  ['hawk', [1, -1, 0]],
  ['bear', [-1, 1, 0]],
  ['hare', [-1, -1, 0]],
  ['lynx', [1, 0, 1]],
  ['wolf', [1, 0, -1]],
  ['snake', [-1, 0, 1]],
  ['heron', [-1, 0, -1]],
  ['boar', [0, 1, 1]],
  ['turtle', [0, 1, -1]],
  ['fox', [0, -1, 1]],
  ['raven', [0, -1, -1]],
];

/** The Totem and shade (0 = the solitary shade, 1 = the shade of company) for four choices. */
function riteOutcome(picks: RiteOptionId[]): { totem: TotemId; shade: 0 | 1 } {
  const sum = [0, 0, 0, 0];
  picks.forEach((id, i) => LEAN[id].forEach((v, j) => (sum[j] += v * (WEIGHT[i] ?? 1))));
  let totem: TotemId = TOTEM_AT[0][0];
  let best = -Infinity;
  for (const [id, p] of TOTEM_AT) {
    const s = p[0] * sum[0] + p[1] * sum[1] + p[2] * sum[2];
    if (s > best + 1e-9) {
      best = s;
      totem = id;
    }
  }
  return { totem, shade: sum[3] < -1e-9 ? 0 : 1 };
}

const STORE = 'aethelon:twain-rite';
type Found = Partial<Record<TotemId, number[]>>;
const load = (): Found => {
  try {
    const raw = localStorage.getItem(STORE);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' ? (v as Found) : {};
  } catch {
    return {};
  }
};
const save = (f: Found) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(f));
  } catch {
    /* private mode or storage off: the bestiary lives for this visit only */
  }
};

const SVG = 'http://www.w3.org/2000/svg';
let ghostN = 0;
/** the stand-in Totem: a pale outline with a soft body of light */
function ghost(id: TotemId): SVGSVGElement {
  const ln = TOTEM_LINE[id];
  const gid = `rt-ghost-${++ghostN}`;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'rt-ghost');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    `<defs><radialGradient id="${gid}" cx="50%" cy="42%" r="65%">` +
    `<stop offset="0" stop-color="rgb(232,238,248)" stop-opacity="0.34"/>` +
    `<stop offset="0.6" stop-color="rgb(180,196,228)" stop-opacity="0.12"/>` +
    `<stop offset="1" stop-color="rgb(150,170,210)" stop-opacity="0.03"/></radialGradient></defs>` +
    (ln.tube ? `<path class="t-halo" d="${ln.tube.d}" style="stroke-width:${ln.tube.w + 2.4}"/>` : '') +
    `<path class="t-halo" d="${ln.body}"/>` +
    (ln.tube
      ? `<path class="t-tube-edge" d="${ln.tube.d}" style="stroke-width:${ln.tube.w + 0.9}"/>` +
        `<path class="t-tube-core" d="${ln.tube.d}" style="stroke-width:${ln.tube.w}"/>` +
        `<path class="t-tube-sheen" d="${ln.tube.d}" style="stroke-width:${ln.tube.w}"/>`
      : '') +
    `<path class="t-body" d="${ln.body}" fill="url(#${gid})"/>` +
    (ln.detail ? `<path class="t-detail" d="${ln.detail}"/>` : '');
  return svg;
}

/** a small line picture of a rite option, for the path on the card */
function riteMini(id: RiteOptionId, label: string): SVGSVGElement {
  const g = RITE_GLYPH[id];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.innerHTML = (g.dots ? `<path class="g-dots" d="${g.dots}"/>` : '') + `<path class="g-line" d="${g.line}"/>` + (g.warm ? `<path class="g-warm" d="${g.warm}"/>` : '');
  return svg;
}

/**
 * Points of light inside a Totem's shape, for the mist to condense into: the picture (or the stand-in outline)
 * drawn small, its bright pixels kept as [u, v, brightness] in 0–1.
 */
const shapeCache = new Map<string, [number, number, number][]>();
function sampleShape(key: string, src: string): Promise<[number, number, number][]> {
  const hit = shapeCache.get(key);
  if (hit) return Promise.resolve(hit);
  return new Promise((done) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const S = 72;
      const c = document.createElement('canvas');
      c.width = c.height = S;
      const x = c.getContext('2d', { willReadFrequently: true });
      if (!x) return done([]);
      let data: Uint8ClampedArray;
      try {
        x.drawImage(img, 0, 0, S, S);
        data = x.getImageData(0, 0, S, S).data;
      } catch {
        return done([]);
      }
      const pts: [number, number, number][] = [];
      for (let y = 0; y < S; y++) {
        for (let i = 0; i < S; i++) {
          const k = (y * S + i) * 4;
          const lum = ((data[k] * 0.3 + data[k + 1] * 0.59 + data[k + 2] * 0.11) / 255) * (data[k + 3] / 255);
          if (lum > 0.14) pts.push([(i + Math.random()) / S, (y + Math.random()) / S, lum]);
        }
      }
      for (let i = pts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pts[i], pts[j]] = [pts[j], pts[i]];
      }
      const out = pts.slice(0, 460);
      shapeCache.set(key, out);
      done(out);
    };
    img.onerror = () => done([]);
    img.src = src;
  });
}
/** the stand-in outline as a white silhouette, for sampling */
const outlineSrc = (id: TotemId) => {
  const ln = TOTEM_LINE[id];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
    (ln.tube ? `<path d="${ln.tube.d}" fill="none" stroke="#fff" stroke-width="${ln.tube.w}" stroke-linecap="round"/>` : '') +
    `<path d="${ln.body}" fill="#fff"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
const withTimeout = <T>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function initRite(root: HTMLElement) {
  const t = JSON.parse(root.dataset.text || '{}') as RiteContent;
  const art = JSON.parse(root.dataset.art || '{}') as { rite: Partial<Record<RiteOptionId, string>>; totem: Partial<Record<TotemId, { big: string; small: string }>> };
  const q = <E extends Element = HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const qa = <E extends Element = HTMLElement>(s: string) => Array.from(root.querySelectorAll<E>(s));

  const altar = q('[data-altar]');
  const bar = q('.rt__bar');
  const prompt = q('[data-prompt]');
  const candleList = q('[data-candles]');
  const candles = qa('[data-candle]');
  const stepsWrap = q('[data-steps]');
  const steps = qa('[data-step]');
  const dark = q('[data-dark]');
  const darkLine = q('[data-dark-line]');
  const result = q('[data-result]');
  const beast = q('[data-beast]');
  const totemBox = q('[data-totem]');
  const glow = q('[data-glow]');
  const card = q('[data-card]');
  const nameEl = q('[data-name]');
  const shadeEl = q('[data-shade]');
  const mannerEl = q('[data-manner]');
  const facet = (k: string) => q(`[data-facet="${k}"]`);
  const mine = q('[data-mine]');
  const other = q('[data-other]');
  const pathBox = q('[data-path]');
  const pathList = q('[data-path-list]');
  const again = q<HTMLButtonElement>('[data-again]');
  const countEl = q('[data-count]');
  const bookToggle = q<HTMLButtonElement>('[data-book-toggle]');
  const bookPanel = q('[data-book-panel]');
  const pips = qa('[data-pip]');
  const slots = qa<HTMLButtonElement>('[data-slot]');

  const byId = new Map<TotemId, RiteTotem>(t.totems.map((x) => [x.id, x]));
  const labelOf = new Map<RiteOptionId, string>(t.steps.flatMap((s) => s.options.map((o) => [o.id, o.label] as const)));
  const total = t.steps.length;

  let step = 0;
  let picks: RiteOptionId[] = [];
  let busy = false;
  let found = load();
  let tl: ReturnType<typeof gsap.timeline> | null = null;

  const shapeFor = (id: TotemId) => {
    const a = art.totem[id];
    return a ? sampleShape(id, a.big) : sampleShape(`outline-${id}`, outlineSrc(id));
  };

  /* ── the mist: drifting puffs, grains that gather into the Totem, motes that rise ─────────── */
  const canvas = q<HTMLCanvasElement>('[data-mist]');
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let running = false;
  let onScreen = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  /** thick: how dense and wide the mist is; gather: 0 scattered … 1 condensed; grains / motes: their strength */
  const fx = { thick: 1, gather: 1, grains: 0, motes: 1 };
  type Puff = { a: number; r: number; rx: number; ry: number; sp: number; ph: number; al: number };
  type Mote = { x: number; y: number; v: number; ph: number; r: number };
  type Grain = { sx: number; sy: number; tx: number; ty: number; d: number; sw: number; r0: number; r1: number; a: number };
  const puffs: Puff[] = Array.from({ length: 8 }, (_, i) => ({
    a: (i / 8) * Math.PI * 2,
    r: 0.2 + (i % 3) * 0.06,
    rx: 0.1 + Math.random() * 0.12,
    ry: 0.05 + Math.random() * 0.06,
    sp: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.06),
    ph: Math.random() * 6.28,
    al: 0.04 + Math.random() * 0.04,
  }));
  const motes: Mote[] = Array.from({ length: 22 }, () => ({ x: 0.25 + Math.random() * 0.5, y: Math.random(), v: 0.01 + Math.random() * 0.016, ph: Math.random() * 6.28, r: 0.5 + Math.random() * 1.1 }));
  let grains: Grain[] = [];

  // one soft dot, drawn once and stamped for every grain
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  {
    const s = sprite.getContext('2d');
    if (s) {
      const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(236,242,252,1)');
      g.addColorStop(0.35, 'rgba(200,214,240,0.45)');
      g.addColorStop(1, 'rgba(160,180,220,0)');
      s.fillStyle = g;
      s.fillRect(0, 0, 64, 64);
    }
  }

  /** the Totem picture sits at 2% inside its box; the canvas reaches 8% outside it */
  const toCanvas = (u: number) => (0.1 + 0.96 * u) / 1.16;
  const buildGrains = (pts: [number, number, number][]) => {
    const src = pts.length ? pts : Array.from({ length: 300 }, () => [0.5 + (Math.random() - 0.5) * 0.6, 0.55 + (Math.random() - 0.5) * 0.4, 0.5] as [number, number, number]);
    grains = src.map(([u, v, l]) => {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.2 + Math.random() * 0.17;
      return {
        sx: 0.5 + Math.cos(ang) * rad,
        sy: 0.62 + Math.sin(ang) * rad * 0.55,
        tx: toCanvas(u),
        ty: toCanvas(v),
        d: Math.random() * 0.4,
        sw: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.9),
        r0: 0.03 + Math.random() * 0.04,
        r1: 0.006 + l * 0.009,
        a: 0.35 + l * 0.55,
      };
    });
  };

  const size = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = r.width;
    H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const draw = () => {
    if (!ctx || !W) return;
    ctx.clearRect(0, 0, W, H);
    const m = Math.min(W, H);
    ctx.globalCompositeOperation = 'lighter';
    // slow puffs that drift in wide and close in round the Totem as the mist thins
    const spread = 1 + (fx.thick - 1) * 1.1;
    for (const p of puffs) {
      const a = p.a + time * p.sp;
      const x = W / 2 + Math.cos(a) * W * p.rx * 1.6 * spread;
      const y = H * 0.58 + Math.sin(a * 1.3 + p.ph) * H * p.ry * spread + Math.sin(time * 0.2 + p.ph) * H * 0.02;
      const r = m * (p.r + 0.05 * Math.sin(time * 0.3 + p.ph)) * (0.85 + fx.thick * 0.25);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const al = p.al * (0.6 + fx.thick * 0.55);
      g.addColorStop(0, `rgba(190,204,230,${al.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(150,168,206,${(al * 0.4).toFixed(3)})`);
      g.addColorStop(1, 'rgba(120,140,190,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // a low band of ground mist the Totem stands in
    const gy = H * 0.8;
    const band = ctx.createRadialGradient(W / 2, gy, 0, W / 2, gy, W * 0.46);
    band.addColorStop(0, `rgba(200,212,236,${(0.08 + fx.thick * 0.05).toFixed(3)})`);
    band.addColorStop(1, 'rgba(200,212,236,0)');
    ctx.save();
    ctx.translate(0, gy);
    ctx.scale(1, 0.22);
    ctx.translate(0, -gy);
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.arc(W / 2, gy, W * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // grains of mist swirling in and condensing into the shape
    if (fx.grains > 0.002 && grains.length) {
      const cx = 0.5;
      const cy = 0.58;
      for (const p of grains) {
        const l = clamp01((fx.gather - p.d) / (1 - p.d));
        const e = easeInOut(l);
        const ang = p.sw * (1 - e);
        const dx = p.sx - cx;
        const dy = p.sy - cy;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const ox = cx + dx * ca - dy * sa;
        const oy = cy + dx * sa + dy * ca;
        const x = (ox + (p.tx - ox) * e) * W;
        const y = (oy + (p.ty - oy) * e) * H;
        const r = (p.r0 + (p.r1 - p.r0) * e) * m;
        const al = p.a * (0.05 + 0.6 * e * e) * fx.grains * (0.85 + 0.15 * Math.sin(time * 3 + p.sw * 9));
        if (al < 0.004) continue;
        ctx.globalAlpha = Math.min(1, al);
        ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    }
    // a few motes of light rising slowly from the Totem
    if (fx.motes > 0.002) {
      for (const s of motes) {
        const y = (((s.y - time * s.v) % 1) + 1) % 1;
        const x = s.x + Math.sin(time * 0.4 + s.ph) * 0.025;
        const fade = Math.sin(y * Math.PI);
        const al = 0.55 * fade * fx.motes * (0.6 + 0.4 * Math.sin(time * 1.6 + s.ph));
        ctx.fillStyle = `rgba(232,238,250,${al.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x * W, (0.14 + y * 0.72) * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    time += dt;
    draw();
    if (running && onScreen && !reduced) raf = requestAnimationFrame(frame);
  };
  const mistGo = () => {
    cancelAnimationFrame(raf);
    if (!running) return;
    size();
    if (reduced || !onScreen) {
      draw();
      return;
    }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  whenVisible(totemBox, (v) => {
    onScreen = v;
    mistGo();
  });
  let rz = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = window.setTimeout(() => running && mistGo(), 150);
  });

  /* ── the bestiary ──────────────────────────────────────────────────────────── */
  const renderBook = (fresh?: TotemId) => {
    let n = 0;
    for (const slot of slots) {
      const id = slot.dataset.slot as TotemId;
      const tm = byId.get(id);
      const got = found[id];
      if (!tm || !got?.length) continue;
      n++;
      slot.disabled = false;
      slot.classList.add('is-found');
      slot.setAttribute('aria-label', t.open.replace('{name}', tm.name));
      const text = slot.querySelector<HTMLElement>('[data-slot-text]');
      const shades = [0, 1].filter((i) => got.includes(i));
      if (text) text.textContent = shades.map((i) => tm.shades[i].name).join(' · ');
      slot.querySelectorAll<HTMLElement>('[data-mark]').forEach((m) => m.classList.toggle('is-on', got.includes(Number(m.dataset.mark))));
    }
    pips.forEach((p) => p.classList.toggle('is-on', !!found[p.dataset.pip as TotemId]?.length));
    countEl.textContent = t.count.replace('{n}', String(n)).replace('{total}', String(t.totems.length));
    if (fresh && !reduced) {
      const pip = pips.find((p) => p.dataset.pip === fresh);
      gsap.fromTo([countEl, pip].filter(Boolean), { opacity: 0.2 }, { opacity: 1, duration: 1.4, ease: 'power2.out', clearProps: 'opacity' });
    }
  };
  renderBook();

  const setBook = (open: boolean) => {
    bookToggle.setAttribute('aria-expanded', String(open));
    gsap.killTweensOf(bookPanel);
    if (open) {
      bookPanel.hidden = false;
      if (!reduced) gsap.fromTo(bookPanel, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.6, ease: 'power3.out', clearProps: 'height,opacity' });
    } else if (reduced) bookPanel.hidden = true;
    else
      gsap.to(bookPanel, {
        height: 0,
        opacity: 0,
        duration: 0.4,
        ease: 'power2.in',
        onComplete: () => {
          bookPanel.hidden = true;
          gsap.set(bookPanel, { clearProps: 'height,opacity' });
        },
      });
  };
  bookToggle.addEventListener('click', () => setBook(bookToggle.getAttribute('aria-expanded') !== 'true'));

  /* ── the card ──────────────────────────────────────────────────────────────── */
  const fillCard = (id: TotemId, shade: number, path: RiteOptionId[] | null) => {
    const tm = byId.get(id)!;
    nameEl.textContent = tm.name;
    shadeEl.textContent = tm.shades[shade].name;
    mannerEl.textContent = tm.manner;
    facet('merging').textContent = tm.merging;
    facet('thread').textContent = tm.thread;
    facet('eyes').textContent = tm.eyes;
    facet('price').textContent = tm.price;
    const fill = (el: HTMLElement, i: number) => {
      el.querySelector('b')!.textContent = tm.shades[i].name;
      el.querySelector('span')!.textContent = tm.shades[i].twist;
    };
    fill(mine, shade);
    fill(other, 1 - shade);

    pathList.replaceChildren();
    pathBox.hidden = !path;
    if (path) {
      pathList.setAttribute('aria-label', t.path);
      for (const p of path) {
        const li = document.createElement('li');
        const src = art.rite[p];
        if (src) {
          const img = new Image();
          img.src = src;
          img.alt = labelOf.get(p) ?? '';
          li.append(img);
        } else li.append(riteMini(p, labelOf.get(p) ?? ''));
        pathList.append(li);
      }
    }
  };
  /** the Totem itself: the picture (screen-blended) or the stand-in outline */
  const placeBeast = (id: TotemId): HTMLElement | SVGSVGElement => {
    beast.replaceChildren();
    const a = art.totem[id];
    if (a) {
      const img = new Image();
      img.src = a.big;
      img.alt = '';
      img.decoding = 'async';
      beast.append(img);
      return img;
    }
    const g = ghost(id);
    beast.append(g);
    return g;
  };

  /* ── the dark: smoke from the wicks, and motes of light that swirl in and condense into the Totem ── */
  /** seconds from the fall of the dark to the moment the motes hold the Totem's shape and the reveal takes over */
  const HANDOFF = 2.3;
  /** when the swirl stops widening its spiral and the motes begin to settle into the shape */
  const CONDENSE = 1.3;
  const smoke = (() => {
    const cv = q<HTMLCanvasElement>('[data-dark-fx]');
    const c2 = cv.getContext('2d');
    type Pt = { x: number; y: number; vx: number; vy: number; age: number; ph: number };
    type Thread = { pts: Pt[]; ox: number; oy: number; emit: number; acc: number; drift: number; ph: number };
    /** a mote's own swirl: where it starts round the centre, how fast it circles, how big it shines */
    type Orbit = { a0: number; r0: number; om: number; rs: number; ph: number };
    /** the Totem's box, measured in the layout of the reveal, in the coordinates of the dark */
    type Geo = { left: number; top: number; w: number };
    const LIFE = 3.2;
    const EMIT = 1.4;
    let threads: Thread[] = [];
    let orbits: Orbit[] = [];
    let geo: Geo | null = null;
    let on = false;
    let id = 0;
    let lastT = 0;
    let t0 = 0;
    let w = 0;
    let h = 0;
    const fit = () => {
      const r = dark.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = r.width;
      h = r.height;
      // a fixed size: when the altar changes height for the reveal, the drawing must not stretch
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      cv.width = Math.max(1, Math.round(w * dpr));
      cv.height = Math.max(1, Math.round(h * dpr));
      c2?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000 || 0);
      lastT = now;
      const t = (now - t0) / 1000;
      if (!c2) return;
      c2.clearRect(0, 0, w, h);
      c2.lineCap = 'round';
      for (const th of threads) {
        // a thin thread pours from the wick for a moment after the flame is gone
        if (th.emit > 0) {
          th.emit -= dt;
          th.acc += dt;
          while (th.acc > 0.035) {
            th.acc -= 0.035;
            th.pts.push({ x: th.ox, y: th.oy, vx: (Math.random() - 0.5) * 0.8, vy: -(13 + Math.random() * 2), age: 0, ph: th.ph + t * 0.9 });
          }
        }
        for (const p of th.pts) {
          p.age += dt;
          p.vy *= 1 - dt * 0.4;
          // it rises, slows, curls and drifts across the dark
          p.x += (p.vx + th.drift * p.age * 15 + Math.sin(p.age * 1.7 + p.ph) * 8 * p.age) * dt;
          p.y += Math.cos(p.age * 1.7 + p.ph) * 3 * p.age * dt;
          p.y += p.vy * dt;
        }
        th.pts = th.pts.filter((p) => p.age < LIFE);
        const strength = 0.4 + 0.6 * Math.max(0, th.emit / EMIT);
        for (let i = 1; i < th.pts.length; i++) {
          const a = th.pts[i - 1];
          const b = th.pts[i];
          const life = 1 - b.age / LIFE;
          const al = 0.22 * life * life * strength;
          // a soft wide veil, and a fine thread inside it
          c2.beginPath();
          c2.moveTo(a.x, a.y);
          c2.lineTo(b.x, b.y);
          c2.strokeStyle = `rgba(176,190,218,${(al * 0.28).toFixed(3)})`;
          c2.lineWidth = 3 + b.age * 9;
          c2.stroke();
          c2.strokeStyle = `rgba(206,216,234,${al.toFixed(3)})`;
          c2.lineWidth = 0.7 + b.age * 2.2;
          c2.stroke();
        }
      }
      // motes of light: they drift and swirl over the whole altar, spiral in, then settle into the Totem's shape.
      // Their end points and sizes are the reveal's own grains, so the mist there takes over without a seam.
      if (geo && orbits.length === grains.length) {
        const Wm = geo.w * 1.16;
        const mx = geo.left - geo.w * 0.08;
        const my = geo.top - geo.w * 0.08;
        const spiral = Math.pow(clamp01(t / HANDOFF), 1.6);
        // the swirl turns round the middle of the altar at first and drifts over to where the Totem will stand
        const cx = w / 2 + (geo.left + geo.w / 2 - w / 2) * spiral;
        const cy = h / 2 + (geo.top + geo.w * 0.55 - h / 2) * spiral;
        const settle = clamp01((t - CONDENSE) / (HANDOFF - CONDENSE));
        const show = clamp01((t - 0.15) / 0.7);
        c2.globalCompositeOperation = 'lighter';
        for (let i = 0; i < grains.length; i++) {
          const p = grains[i];
          const o = orbits[i];
          const ang = o.a0 + o.om * t * (1 + spiral * 0.8);
          const rad = o.r0 * (1 - 0.8 * spiral);
          const sx = cx + Math.cos(ang) * rad * w + Math.sin(t * 1.3 + o.ph) * 7;
          const sy = cy + Math.sin(ang) * rad * h + Math.cos(t * 1.1 + o.ph) * 7;
          const l = clamp01((settle - p.d * 0.6) / (1 - p.d * 0.6));
          const e = easeInOut(l);
          const tx = mx + p.tx * Wm;
          const ty = my + p.ty * Wm;
          const x = sx + (tx - sx) * e;
          const y = sy + (ty - sy) * e;
          const r = o.rs + (p.r1 * Wm - o.rs) * e;
          // bright while they swirl, easing to the reveal's own brightness as they settle
          const al = show * p.a * (0.95 - 0.3 * e) * (0.85 + 0.15 * Math.sin(t * 3 + p.sw * 9));
          if (al < 0.004) continue;
          c2.globalAlpha = Math.min(1, al);
          c2.drawImage(sprite, x - r, y - r, r * 2, r * 2);
        }
        c2.globalAlpha = 1;
        c2.globalCompositeOperation = 'source-over';
      }
      if (on) id = requestAnimationFrame(step);
    };
    return {
      start() {
        threads = [];
        orbits = [];
        geo = null;
        fit();
        on = true;
        t0 = lastT = performance.now();
        cancelAnimationFrame(id);
        id = requestAnimationFrame(step);
      },
      /** the Totem's box (in altar coordinates) is known and the grains are built: give every mote its swirl */
      motes(g: Geo) {
        geo = { left: g.left - 1, top: g.top - 1, w: g.w };
        orbits = grains.map(() => {
          // anywhere over the altar; the orbit is measured in fractions of its width and height so it stays inside
          const u = Math.random() - 0.5;
          const v = Math.random() - 0.5;
          return { a0: Math.atan2(v, u), r0: Math.min(0.5, Math.hypot(u, v)), om: 0.5 + Math.random() * 0.45, rs: 2.6 + Math.random() * 2.8, ph: Math.random() * 6.28 };
        });
      },
      /** a thread of smoke from candle i; its wick is measured where the candle stands now */
      puff(i: number) {
        const svg = candles[i]?.querySelector('svg');
        if (!svg) return;
        const cr = svg.getBoundingClientRect();
        const dr = dark.getBoundingClientRect();
        threads.push({ pts: [], ox: cr.left + cr.width / 2 - dr.left, oy: cr.top + cr.height * (11 / 44) - dr.top, emit: EMIT, acc: 0, drift: -(1.3 + Math.random() * 0.8), ph: Math.random() * 6.28 });
      },
      stop() {
        on = false;
        cancelAnimationFrame(id);
        threads = [];
        orbits = [];
        geo = null;
        c2?.clearRect(0, 0, w, h);
        cv.style.width = '';
        cv.style.height = '';
      },
    };
  })();

  /** where the Totem's box will be once the reveal is laid out: switch the layout, measure, switch back (no paint between) */
  const measureTotem = () => {
    const was = [bar.hidden, stepsWrap.hidden, result.hidden];
    bar.hidden = true;
    stepsWrap.hidden = true;
    result.hidden = false;
    const a = altar.getBoundingClientRect();
    const b = totemBox.getBoundingClientRect();
    [bar.hidden, stepsWrap.hidden, result.hidden] = was;
    return { left: b.left - a.left, top: b.top - a.top, w: b.width };
  };

  /* ── steps and candles ─────────────────────────────────────────────────────── */
  const setCandles = (lit: number, now: number) => {
    candles.forEach((c, i) => {
      c.classList.toggle('is-lit', i < lit);
      c.classList.toggle('is-now', i === now);
      if (now >= 0) c.classList.remove('is-ember');
    });
    candleList.setAttribute('aria-label', t.progress.replace('{n}', String(Math.min(Math.max(now, 0), total - 1) + 1)).replace('{total}', String(total)));
  };
  const setPrompt = (text: string) => {
    prompt.textContent = text;
    gsap.fromTo(prompt, { opacity: 0 }, { opacity: 1, duration: reduced ? 0.3 : 0.7, ease: 'power1.out', clearProps: 'opacity' });
  };
  /* ── phones: the cards of a step are a row to swipe, the active one in the middle (CSS, max-width 640px) ── */
  const phone = window.matchMedia('(max-width: 640px)');
  const isRow = () => phone.matches;
  const MIDDLE = 1;
  const dots = qa('[data-swipe-dot]');
  const swipeGo = qa<HTMLButtonElement>('[data-swipe-go]');
  const optsOf = (s: HTMLElement) => Array.from(s.querySelectorAll<HTMLElement>('.rt-opt'));
  /** which card stands nearest the middle of the row: it is lit, the dots and arrows follow it */
  const markActive = (s: HTMLElement) => {
    const sr = s.getBoundingClientRect();
    const mid = sr.left + sr.width / 2;
    const opts = optsOf(s);
    let best = 0;
    let bd = Infinity;
    opts.forEach((o, i) => {
      const r = o.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    opts.forEach((o, i) => o.classList.toggle('is-active', i === best));
    dots.forEach((d, i) => d.classList.toggle('is-on', i === best));
    if (swipeGo.length === 2) {
      swipeGo[0].disabled = best === 0;
      swipeGo[1].disabled = best === opts.length - 1;
    }
    return best;
  };
  const activeOf = (s: HTMLElement) => Math.max(0, optsOf(s).findIndex((o) => o.classList.contains('is-active')));
  /** bring card i of a step to the middle of the row */
  const centre = (s: HTMLElement, i: number, smooth: boolean) => {
    const o = optsOf(s)[i];
    if (!o || s.hidden) return;
    const sr = s.getBoundingClientRect();
    const r = o.getBoundingClientRect();
    s.scrollTo({ left: s.scrollLeft + r.left + r.width / 2 - (sr.left + sr.width / 2), behavior: smooth && !reduced ? 'smooth' : 'auto' });
    if (!smooth || reduced) markActive(s);
  };
  steps.forEach((s) => s.addEventListener('scroll', () => isRow() && markActive(s), { passive: true }));
  const recentre = () => {
    const s = steps[step];
    if (isRow() && s && !s.hidden && !stepsWrap.hidden) centre(s, activeOf(s), false);
  };
  phone.addEventListener('change', () => {
    const s = steps[step];
    if (isRow() && s && !s.hidden) centre(s, MIDDLE, false);
  });
  let resizeT = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeT);
    resizeT = window.setTimeout(recentre, 150);
  });
  // a card reached with the keyboard comes to the middle as well
  stepsWrap.addEventListener('focusin', (e) => {
    const opt = (e.target as HTMLElement).closest<HTMLElement>('[data-option]');
    const s = opt?.closest<HTMLElement>('[data-step]');
    if (opt && s && isRow() && !opt.classList.contains('is-active')) centre(s, optsOf(s).indexOf(opt), true);
  });

  const showStep = (i: number, focus: boolean) => {
    steps.forEach((s, k) => {
      s.hidden = k !== i;
      s.classList.remove('is-chosen');
      s.querySelectorAll('.is-picked').forEach((b) => b.classList.remove('is-picked'));
    });
    const opts = optsOf(steps[i]);
    // on a phone every step opens on its middle card, a neighbour showing at each side
    if (isRow()) centre(steps[i], MIDDLE, false);
    if (reduced) gsap.fromTo(opts, { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.06, clearProps: 'opacity' });
    else gsap.fromTo(opts, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.09, ease: 'power3.out', clearProps: 'opacity,transform' });
    if (focus) (isRow() ? (opts[MIDDLE] ?? opts[0]) : opts[0])?.focus({ preventScroll: true });
  };

  const bringIntoView = () => {
    const r = altar.getBoundingClientRect();
    if (r.top >= 0 && r.top < window.innerHeight * 0.35) return;
    const y = window.scrollY + r.top - 90;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };

  /**
   * The Totem comes: the mist thickens and swirls in, its grains condense into the Totem's own shape, the glow
   * breathes in, the picture clears out of the brightness, the grains fade into it and motes begin to rise;
   * once the Totem has settled, the card arrives. `slow` is the full rite; from the bestiary it runs quicker.
   */
  const reveal = (id: TotemId, shade: number, path: RiteOptionId[] | null, shape: [number, number, number][], slow: boolean) => {
    tl?.kill();
    fillCard(id, shade, path);
    const el = placeBeast(id);
    totemBox.classList.remove('is-breathing');
    bar.hidden = true;
    stepsWrap.hidden = true;
    result.hidden = false;
    running = true;
    // from the dark the grains were built when the dark fell, and the motes there already stand on them
    if (!slow || grains.length === 0) buildGrains(shape);
    nameEl.focus({ preventScroll: true });
    const parts = Array.from(card.children);

    if (reduced) {
      fx.thick = 1;
      fx.grains = 0;
      fx.motes = 1;
      mistGo();
      gsap.set(dark, { autoAlpha: 0 });
      gsap.set(glow, { clearProps: 'all' });
      totemBox.classList.add('is-breathing');
      gsap.fromTo([el, canvas], { opacity: 0 }, { opacity: 1, duration: 0.8, clearProps: 'opacity' });
      gsap.fromTo(card, { opacity: 0 }, { opacity: 1, duration: 0.6, delay: 0.3, clearProps: 'opacity' });
      busy = false;
      return;
    }

    // from the dark the motes already hold the Totem's shape: the grains take over where they are.
    // From the bestiary the mist gathers here, quicker.
    const at = slow
      ? { glow: 0.1, el: 0.35, elDur: 2, fade: 1.2, fadeDur: 1.4, motes: 1.5, breathe: 2.4, card: 2.2 }
      : { glow: 0.55, el: 0.94, elDur: 1.1, fade: 1.32, fadeDur: 0.8, motes: 1.6, breathe: 2.04, card: 1.82 };
    Object.assign(fx, { thick: slow ? 1.5 : 1.9, gather: slow ? 1 : 0, grains: 1, motes: 0 });
    mistGo();
    tl = gsap.timeline({ onComplete: () => void (busy = false) });
    // after the rite the Totem should not keep the reader waiting
    if (!slow) tl.timeScale(1.35);
    if (slow) {
      gsap.set(canvas, { opacity: 1 });
      tl.to(dark, { autoAlpha: 0, duration: 1.6, ease: 'power1.inOut' }, 0);
    } else {
      tl.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power1.out', clearProps: 'opacity' }, 0);
      tl.to(fx, { gather: 1, duration: 1.32, ease: 'power1.inOut' }, 0.11);
    }
    tl.to(fx, { thick: 1, duration: slow ? 3 : 2, ease: 'power2.inOut' }, 0);
    tl.fromTo(glow, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 2.2, ease: 'power2.out' }, at.glow);
    tl.fromTo(el, { opacity: 0, scale: 0.97, filter: 'blur(14px) brightness(1.9)' }, { opacity: 1, scale: 1, filter: 'blur(0px) brightness(1)', duration: at.elDur, ease: 'power2.out' }, at.el);
    tl.to(fx, { grains: 0, duration: at.fadeDur, ease: 'power1.in' }, at.fade);
    tl.to(fx, { motes: 1, duration: 2.4, ease: 'power1.out' }, at.motes);
    tl.call(
      () => {
        gsap.set([el, glow], { clearProps: 'opacity,transform,filter,scale' });
        totemBox.classList.add('is-breathing');
      },
      [],
      at.breathe,
    );
    tl.fromTo(card, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', clearProps: 'opacity,transform' }, at.card);
    tl.fromTo(parts, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', clearProps: 'opacity,transform' }, at.card);
  };

  const finish = () => {
    const out = riteOutcome(picks);
    const got = found[out.totem] ?? [];
    found = { ...found, [out.totem]: [...got.filter((x) => x !== out.shade), out.shade] };
    save(found);
    const path = picks.slice();
    const shape = withTimeout(shapeFor(out.totem), reduced ? 2600 : 900, []);
    if (reduced) {
      setCandles(0, -1);
      shape.then((s) => {
        reveal(out.totem, out.shade, path, s, false);
        renderBook(out.totem);
      });
      return;
    }
    // the candles go out one by one, each leaving an ember and a thread of smoke; the dark falls and breathes;
    // motes of light swirl over the whole altar, spiral in and condense into the Totem, and the reveal takes over
    const dk = gsap.timeline();
    altar.classList.add('is-dark');
    smoke.start();
    shape.then((s) => {
      // the card is filled first: its height decides where the Totem will stand
      fillCard(out.totem, out.shade, path);
      buildGrains(s);
      smoke.motes(measureTotem());
    });
    dk.set(dark, { autoAlpha: 0 });
    dk.set(darkLine, { opacity: 0 });
    dk.to(dark, { autoAlpha: 1, duration: 1.2, ease: 'power2.inOut' }, 0.15);
    dk.fromTo(darkLine, { opacity: 0, y: 4, filter: 'blur(4px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1, ease: 'power2.out' }, 0.6);
    candles.forEach((c, i) =>
      dk.call(
        () => {
          c.classList.remove('is-lit');
          c.classList.add('is-ember');
          smoke.puff(i);
        },
        [],
        0.3 + i * 0.2,
      ),
    );
    dk.to(darkLine, { opacity: 0, y: -3, filter: 'blur(3px)', duration: 0.7, ease: 'power1.in' }, HANDOFF - 0.8);
    dk.add(() => {
      dk.pause();
      shape.then((s) => {
        altar.classList.remove('is-dark');
        setCandles(0, -1);
        reveal(out.totem, out.shade, path, s, true);
        renderBook(out.totem);
        window.setTimeout(smoke.stop, 1800);
      });
    }, HANDOFF);
  };

  const choose = (btn: HTMLElement) => {
    if (busy) return;
    const host = btn.closest<HTMLElement>('[data-step]');
    if (!host || Number(host.dataset.step) !== step) return;
    busy = true;
    // a choice made while the cards are still rising: stop their entrance so the dimming shows
    const opts = Array.from(host.querySelectorAll<HTMLElement>('.rt-opt'));
    gsap.killTweensOf(opts);
    gsap.set(opts, { clearProps: 'opacity,transform' });
    picks[step] = btn.dataset.option as RiteOptionId;
    host.classList.add('is-chosen');
    btn.classList.add('is-picked');
    setCandles(step + 1, step + 1 < total ? step + 1 : -1);
    const done = step === total - 1;
    window.setTimeout(
      () => {
        if (done) {
          finish();
          return;
        }
        step++;
        setPrompt(t.steps[step].prompt);
        showStep(step, document.activeElement === btn);
        busy = false;
      },
      reduced ? 350 : 850,
    );
  };

  const restart = () => {
    if (busy) return;
    // nothing else starts while the reveal fades out: the bestiary waits for the altar to be laid again
    busy = true;
    tl?.kill();
    step = 0;
    picks = [];
    const go = () => {
      smoke.stop();
      running = false;
      cancelAnimationFrame(raf);
      totemBox.classList.remove('is-breathing');
      result.hidden = true;
      bar.hidden = false;
      stepsWrap.hidden = false;
      gsap.set([card, glow, canvas, beast.firstElementChild].filter(Boolean), { clearProps: 'opacity,transform,filter,scale' });
      prompt.textContent = t.steps[0].prompt;
      setCandles(0, 0);
      showStep(0, true);
      busy = false;
    };
    if (reduced) go();
    // fade the pieces, never their container: a faded container would cut the Totem out of the screen blend
    else gsap.to([card, glow, canvas, beast.firstElementChild].filter(Boolean), { opacity: 0, duration: 0.45, onComplete: go });
  };

  /* ── input ─────────────────────────────────────────────────────────────────── */
  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const opt = target.closest<HTMLElement>('[data-option]');
    if (opt) {
      // on a phone a tap on a neighbour brings it to the middle first; the card in the middle is the choice
      const host = opt.closest<HTMLElement>('[data-step]');
      if (isRow() && host && e.detail !== 0 && !opt.classList.contains('is-active')) return centre(host, optsOf(host).indexOf(opt), true);
      return choose(opt);
    }
    const go = target.closest<HTMLElement>('[data-swipe-go]');
    if (go) {
      const s = steps[step];
      if (!s || busy) return;
      const n = optsOf(s).length;
      return centre(s, Math.min(n - 1, Math.max(0, activeOf(s) + Number(go.dataset.swipeGo))), true);
    }
    // phones: the button under the row takes the picture in the middle
    if (target.closest('[data-swipe-choose]')) {
      const s = steps[step];
      const pic = s && optsOf(s)[activeOf(s)];
      if (pic) choose(pic);
      return;
    }
    const slot = target.closest<HTMLButtonElement>('[data-slot]');
    if (slot && !slot.disabled && !busy) {
      const id = slot.dataset.slot as TotemId;
      const got = found[id];
      if (!got?.length) return;
      busy = true;
      gsap.set(dark, { autoAlpha: 0 });
      altar.classList.remove('is-dark');
      bringIntoView();
      withTimeout(shapeFor(id), 900, []).then((s) => reveal(id, got[got.length - 1], null, s, false));
    }
  });
  again.addEventListener('click', restart);
  // arrows move between the three pictures of a step
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const opt = (e.target as HTMLElement).closest<HTMLElement>('[data-option]');
    if (!opt) return;
    const sib = Array.from(opt.parentElement!.querySelectorAll<HTMLElement>('[data-option]'));
    const i = sib.indexOf(opt);
    const next = sib[(i + (e.key === 'ArrowRight' ? 1 : sib.length - 1)) % sib.length];
    e.preventDefault();
    // on a phone the focus handler brings the card to the middle of the row
    next.focus({ preventScroll: isRow() });
    if (!isRow()) next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  });
  // the first step opens on its middle card too
  if (isRow()) centre(steps[0], MIDDLE, false);
}
