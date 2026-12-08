import { gsap, reduced } from '../core';
import { GLYPH, NUMERALS, type PartId } from './glyphs';

/**
 * The Workbench (Ossmark). Three blueprints with a fixed scheme and a free sheet.
 * Each blueprint is a clean technical drawing in the middle of the sheet, with four sockets around it,
 * each joined by a leader line to the place in the device where its part belongs.
 * Parts are dragged from the drawer onto the sockets (or tapped: part, then socket) and can be dragged off again.
 * The od runs from the first part into the device and on through the others: a wrong part stalls it,
 * wrong settings make it burst; a right build gathers the parts into the middle and the device appears.
 */

type Anchor = { x: number; y: number };
type Socket = { at: 0 | 1 | 2 | 3; a: Anchor; part?: PartId };
type Piece = { d: string; k: 'main' | 'detail' | 'axis' | 'od' };
type Blueprint = { id: string; device: string; draw: Piece[]; sockets: Socket[]; pressure?: number; rhythm?: number };
type Text = {
  parts: Record<PartId, string>;
  blueprints: { id: string; name: string; note: string; done: string }[];
  inventions: string[];
  defects: string[];
  pick: string;
  stalled: string;
  burst: string;
  reject: string;
  patent: string;
  socket: string;
  socketEmpty: string;
};


const NS = 'http://www.w3.org/2000/svg';
const mk = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

/* the drawing lives in a 100 × 100 box in the middle of the 600 × 380 sheet */
const BOX = { x: 160, y: 40, k: 2.8 };
const toSheet = (p: Anchor) => ({ x: BOX.x + p.x * BOX.k, y: BOX.y + p.y * BOX.k });
const CENTER = toSheet({ x: 50, y: 50 });
// the four socket places around the drawing
const SPOTS = [
  { x: 96, y: 112 },
  { x: 504, y: 112 },
  { x: 96, y: 268 },
  { x: 504, y: 268 },
];
// on wide screens the sheet shows a band of the 600 × 380 drawing, a little lower than tall: y 30…350
const WIDE_VIEW = '0 30 600 320';

const ring = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`;
const ticks = (cx: number, cy: number, r1: number, r2: number, from: number, to: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    return `M${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)} L${(cx + Math.cos(a) * r2).toFixed(1)} ${(cy + Math.sin(a) * r2).toFixed(1)}`;
  }).join(' ');

const plate = (cx: number, y: number) => `M${cx - 2.6} ${y} H${cx + 2.6} V${y + 7} L${cx} ${y + 9} L${cx - 2.6} ${y + 7} Z`;
const rivets = (pts: [number, number][], r = 0.9) => pts.map(([x, y]) => ring(x, y, r)).join(' ');
/** socket places in the drawing's own units, for sheets where the sockets themselves are the drawing */
const toBox = (p: Anchor) => ({ x: (p.x - BOX.x) / BOX.k, y: (p.y - BOX.y) / BOX.k });

const DRAW: Record<string, Piece[]> = {
  // a fingerless gauntlet seen from the back: five fingers, brass guards, copper lines to the crystal, a riveted cuff
  arc: [
    { k: 'axis', d: 'M51 2 V100' },
    {
      k: 'main',
      d:
        'M31 73 L18.5 51 Q15 44.5 19.5 41 Q24 38.5 27.5 44 L33 53 ' +
        'L32.5 16 A4.75 4.75 0 0 1 42 16 L42 40 ' +
        'L43 40 L43 9 A5 5 0 0 1 53 9 L53 40 ' +
        'L54 40 L54 13 A4.75 4.75 0 0 1 63.5 13 L63.5 42 ' +
        'L64.5 42 L64.5 24 A4.25 4.25 0 0 1 73 24 L73 64 Q73 74 69 78 L35 78 Q32 76.5 31 73 Z',
    },
    // the open finger ends
    { k: 'detail', d: 'M33 16 Q37.25 18 41.5 16 M43.5 9 Q48 11 52.5 9 M54.5 13 Q58.75 15 63 13 M65 24 Q68.75 26 72.5 24' },
    // brass finger guards with a rivet each
    {
      k: 'main',
      d: 'M32 24 H42.5 V31 H32 Z M42.5 17 H53.5 V24 H42.5 Z M53.5 21 H64 V28 H53.5 Z M64 31 H73.5 V37 H64 Z M20.6 46.2 L27.2 42.4 L30.7 48.5 L24.1 52.3 Z',
    },
    { k: 'detail', d: rivets([[37.25, 27.5], [48, 20.5], [58.75, 24.5], [68.75, 34], [25.6, 47.4]]) },
    // the copper lines from the setting to each guard
    { k: 'detail', d: 'M46 52 Q37.5 47 37.25 31 M49 50 Q48 40 48 24 M53 50 Q58.75 42 58.75 28 M56 54 Q68.5 50 68.75 37 M43 61 Q32 59 27.4 51' },
    // the setting on the back of the hand and the cuff
    { k: 'main', d: 'M42 60 A9 11 0 1 0 60 60 A9 11 0 1 0 42 60 Z' },
    { k: 'main', d: 'M33 78 H71 L75 97 H29 Z' },
    { k: 'detail', d: `M31.4 84 H72.4 M30.4 90 H73.6 ${rivets([[35, 87], [43, 87], [51, 87], [59, 87], [67, 87]], 1)}` },
    { k: 'od', d: 'M51 51.5 L55 56 L54.2 65 L51 68.5 L47.8 65 L47 56 Z' },
  ],
  // the featherbelt: a leather belt in perspective, brass plates along it, the crystal in a buckle with a small rotor on top
  lift: [
    { k: 'axis', d: 'M50 6 V98' },
    { k: 'main', d: 'M6 52 A44 14 0 0 1 94 52' },
    { k: 'detail', d: 'M10 56.5 A40 10 0 0 1 90 56.5' },
    { k: 'main', d: 'M6 52 A44 14 0 0 0 94 52 L94 64 A44 14 0 0 1 6 64 Z' },
    { k: 'detail', d: 'M7.5 55 A42.5 13.6 0 0 0 92.5 55 M7.5 61.5 A42.5 13.6 0 0 0 92.5 61.5' },
    { k: 'main', d: `${plate(14, 61)} ${plate(25, 64.5)} ${plate(75, 64.5)} ${plate(86, 61)}` },
    { k: 'detail', d: rivets([[14, 66], [25, 69.5], [75, 69.5], [86, 66]]) },
    { k: 'main', d: 'M40 58 H60 L63 61 V83 L60 86 H40 L37 83 V61 Z' },
    { k: 'detail', d: `M42 62 H58 V82 H42 Z M44.5 65 Q43 73 45.5 80 M55.5 65 Q57 73 54.5 80 ${rivets([[39.8, 60.8], [60.2, 60.8], [39.8, 83.2], [60.2, 83.2]])}` },
    { k: 'main', d: `M47 53 H53 V58 H47 Z ${ring(50, 47, 6)}` },
    { k: 'detail', d: `${ring(50, 47, 1.6)} M50 41 V53 M44 47 H56 M45.8 42.8 L54.2 51.2 M54.2 42.8 L45.8 51.2` },
    { k: 'od', d: 'M50 64 L53 67.5 V76.5 L50 80 L47 76.5 V67.5 Z' },
  ],
  // a pocket-watch dial on a wooden grip with a probe
  vein: [
    { k: 'axis', d: 'M50 2 V100 M20 34 H80' },
    { k: 'main', d: ring(50, 34, 22) },
    { k: 'detail', d: ring(50, 34, 18) },
    { k: 'detail', d: ticks(50, 34, 14.5, 17.5, 200, 340, 13) },
    { k: 'detail', d: 'M50 34 L60 24' },
    { k: 'main', d: 'M46 7 H54 V12 H46 Z M24 31 H28 V37 H24 Z M72 31 H76 V37 H72 Z' },
    { k: 'main', d: 'M45 56 H55 L54 62 H46 Z' },
    { k: 'main', d: 'M44 62 H56 L57 84 Q50 88 43 84 Z' },
    { k: 'detail', d: 'M44.5 68 H55.5 M44.7 74 H55.3 M44.9 80 H55.1' },
    { k: 'main', d: 'M47 87 H53 L51.5 92 H48.5 Z' },
    { k: 'od', d: 'M50 92 L52.2 95 L50 98.5 L47.8 95 Z' },
  ],
  free: [],
};

// pressure and rhythm: 0 = low/slow, 50 = middle/steady, 100 = high/quick
const BLUEPRINTS: Blueprint[] = [
  {
    id: 'arc',
    device: 'arc',
    draw: DRAW.arc,
    pressure: 100,
    rhythm: 100,
    sockets: [
      { at: 2, a: { x: 31, y: 87 }, part: 'capacitor' },
      { at: 3, a: { x: 51, y: 60 }, part: 'core' },
      { at: 1, a: { x: 64, y: 47 }, part: 'conductor' },
      { at: 0, a: { x: 37.25, y: 16 }, part: 'lens' },
    ],
  },
  {
    id: 'feather',
    device: 'lift',
    draw: DRAW.lift,
    pressure: 0,
    rhythm: 0,
    sockets: [
      { at: 2, a: { x: 14, y: 65 }, part: 'spring' },
      { at: 3, a: { x: 50, y: 72 }, part: 'core' },
      { at: 1, a: { x: 86, y: 65 }, part: 'regulator' },
      { at: 0, a: { x: 50, y: 47 }, part: 'flywheel' },
    ],
  },
  {
    id: 'vein',
    device: 'vein',
    draw: DRAW.vein,
    pressure: 50,
    rhythm: 0,
    sockets: [
      { at: 2, a: { x: 24, y: 34 }, part: 'valve' },
      { at: 0, a: { x: 42, y: 27 }, part: 'lens' },
      { at: 1, a: { x: 76, y: 34 }, part: 'conductor' },
      { at: 3, a: { x: 56, y: 74 }, part: 'regulator' },
    ],
  },
  {
    id: 'free',
    device: '',
    draw: DRAW.free,
    sockets: [
      { at: 0, a: toBox(SPOTS[0]) },
      { at: 1, a: toBox(SPOTS[1]) },
      { at: 3, a: toBox(SPOTS[3]) },
      { at: 2, a: toBox(SPOTS[2]) },
    ],
  },
];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export function initWorkbench(root: HTMLElement) {
  const t = JSON.parse(root.dataset.text!) as Text;
  const art = JSON.parse(root.dataset.art ?? '{}') as Partial<Record<PartId, string>>;
  const sheet = root.querySelector<SVGSVGElement>('[data-sheet]')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-bp]')];
  const tray = [...root.querySelectorAll<HTMLElement>('[data-part]')];
  const pressure = root.querySelector<HTMLInputElement>('[data-pressure]')!;
  const rhythm = root.querySelector<HTMLInputElement>('[data-rhythm]')!;
  const note = root.querySelector<HTMLElement>('[data-note]')!;
  const sheetName = root.querySelector<HTMLElement>('[data-sheet-name]')!;
  const sheetNum = root.querySelector<HTMLElement>('[data-sheet-num]')!;
  const msg = root.querySelector<HTMLElement>('[data-msg]')!;
  const journal = root.querySelector<HTMLElement>('[data-journal]')!;
  const bench = root.querySelector<HTMLElement>('[data-bench]')!;
  const wheel = root.querySelector<HTMLButtonElement>('[data-ignite]')!;
  const results = [...root.querySelectorAll<HTMLElement>('[data-result]')];
  const resultBox = root.querySelector<HTMLElement>('[data-result-box]');
  const caption = root.querySelector<HTMLElement>('[data-caption]');

  // on phones the sheet is cropped to the drawing and its sockets, so both come out larger
  const narrow = window.matchMedia('(max-width: 640px)');
  const fit = () => sheet.setAttribute('viewBox', narrow.matches ? '40 36 520 300' : WIDE_VIEW);
  fit();
  narrow.addEventListener('change', fit);

  let bp = BLUEPRINTS[0];
  let placed: (PartId | null)[] = [];
  let selected: PartId | null = null;
  let flow: SVGPathElement;
  let flowStops: number[] = [];
  let fx: SVGGElement;
  let drawing: SVGGElement;
  let socketEls: SVGGElement[] = [];
  let turns = 0;
  const logged = new Set<string>();

  /* one build at a time: while the od runs and the device assembles, the bench waits for it.
     A new sheet or a clear bench cancels the build in flight, so nothing of it lands on the next one */
  let busy = false;
  let gen = 0;
  let runTween: ReturnType<typeof gsap.to> | null = null;
  let assembleTl: ReturnType<typeof gsap.timeline> | null = null;
  const cancel = () => {
    gen++;
    busy = false;
    runTween?.kill();
    runTween = null;
    assembleTl?.kill();
    assembleTl = null;
  };

  const say = (s: string, kind = '') => {
    msg.textContent = s;
    msg.dataset.kind = kind;
  };
  const showResult = (kind: string | null, text = '') => {
    results.forEach((r) => r.classList.toggle('is-on', r.dataset.result === kind));
    root.classList.toggle('has-result', !!kind);
    resultBox?.classList.toggle('is-on', !!kind);
    if (caption) caption.textContent = text;
  };
  const resetParts = () => socketEls.forEach((g) => gsap.set(g.querySelectorAll('.wb-socket__part, .wb-socket__ring, .wb-socket__halo, .wb-leader'), { clearProps: 'all' }));

  /* a right build: the parts lift, fly into the heart of the drawing, gather in a growing light,
     a flash and a spray of sparks, and the finished device lands on the bench with its caption */
  const assemble = (kind: string, text: string) => {
    if (reduced) {
      showResult(kind, text);
      busy = false;
      return;
    }
    const C = CENTER;
    const tl = gsap.timeline();
    assembleTl = tl;
    const star = mk('path', { d: 'M0 -1 L0.18 -0.18 L1 0 L0.18 0.18 L0 1 L-0.18 0.18 L-1 0 L-0.18 -0.18 Z', class: 'wb-star', transform: `translate(${C.x} ${C.y}) scale(0)` });
    const starState = { s: 0, r: 0 };
    const paintStar = () => star.setAttribute('transform', `translate(${C.x} ${C.y}) rotate(${starState.r.toFixed(1)}) scale(${starState.s.toFixed(2)})`);
    fx.appendChild(star);
    tl.to([drawing, flow], { opacity: 0, duration: 0.5, ease: 'power1.in' }, 0.15);
    socketEls.forEach((g, i) => {
      const s = SPOTS[bp.sockets[i].at];
      const slot = g.querySelector<SVGGElement>('.wb-socket__part')!;
      const at = i * 0.1;
      tl.to(g.querySelectorAll('.wb-socket__ring, .wb-socket__halo, .wb-leader'), { opacity: 0, duration: 0.25 }, at);
      gsap.set(slot, { transformOrigin: '50% 50%' });
      tl.to(slot, { y: -10, scale: 1.12, duration: 0.22, ease: 'power2.out' }, at);
      tl.to(slot, { x: C.x - s.x, y: C.y - s.y, scale: 0.3, rotation: 160, duration: 0.6, ease: 'power3.in' }, at + 0.22);
      tl.to(slot, { opacity: 0, duration: 0.1 }, at + 0.76);
      // a bright trail along the part's path
      const trail = mk('path', { d: `M${s.x} ${s.y} L${C.x} ${C.y}`, class: 'wb-trail', pathLength: 1 });
      fx.insertBefore(trail, star);
      tl.fromTo(trail, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': -1 }, duration: 0.55, ease: 'power3.in', onComplete: () => trail.remove() }, at + 0.3);
      // each arriving part makes the star a little larger
      tl.to(starState, { s: 10 + i * 5, r: 45 * (i + 1), duration: 0.22, ease: 'back.out(3)', onUpdate: paintStar }, at + 0.82);
    });
    tl.to(starState, { s: 4, r: '+=90', duration: 0.16, ease: 'power2.in', onUpdate: paintStar });
    tl.add(() => {
      star.remove();
      // rays shooting out, two thin rings, sparks
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + (k % 2 ? 0.12 : 0);
        const long = k % 2 ? 110 : 170;
        const ray = mk('path', { d: `M${C.x} ${C.y} L${C.x + Math.cos(a) * long} ${C.y + Math.sin(a) * long}`, class: 'wb-ray', pathLength: 1 });
        fx.appendChild(ray);
        gsap.fromTo(ray, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': -1 }, duration: 0.55, ease: 'power2.out', onComplete: () => ray.remove() });
      }
      const ring1 = mk('circle', { cx: C.x, cy: C.y, r: 8, class: 'wb-ring' });
      const ring2 = mk('circle', { cx: C.x, cy: C.y, r: 4, class: 'wb-ring wb-ring--thin' });
      fx.append(ring1, ring2);
      gsap.to(ring1, { attr: { r: 230 }, opacity: 0, duration: 0.9, ease: 'power2.out', onComplete: () => ring1.remove() });
      gsap.to(ring2, { attr: { r: 150 }, opacity: 0, duration: 1.1, delay: 0.08, ease: 'power2.out', onComplete: () => ring2.remove() });
      for (let k = 0; k < 22; k++) {
        const a = Math.random() * Math.PI * 2;
        const d = 70 + Math.random() * 140;
        const spark = mk('circle', { cx: C.x, cy: C.y, r: 1 + Math.random() * 1.6, class: 'wb-spark' });
        fx.appendChild(spark);
        gsap.to(spark, { attr: { cx: C.x + Math.cos(a) * d, cy: C.y + Math.sin(a) * d + 20 }, opacity: 0, duration: 0.7 + Math.random() * 0.6, ease: 'power3.out', onComplete: () => spark.remove() });
      }
      gsap.fromTo(bench, { x: -3 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
      showResult(kind, text);
      busy = false;
      assembleTl = null;
    });
  };

  const socketLabel = (i: number, part: PartId | null) => t.socket.replace('{n}', String(i + 1)).replace('{part}', part ? t.parts[part] : t.socketEmpty);

  const draw = () => {
    cancel();
    sheet.replaceChildren();
    const grid = mk('g', { class: 'wb-grid' });
    for (let x = 0; x <= 600; x += 20) grid.appendChild(mk('line', { x1: x, y1: 0, x2: x, y2: 380, class: x % 100 ? '' : 'major' }));
    for (let y = 0; y <= 380; y += 20) grid.appendChild(mk('line', { x1: 0, y1: y, x2: 600, y2: y, class: y % 100 ? '' : 'major' }));
    sheet.appendChild(grid);

    // the drawing
    drawing = mk('g', { class: 'wb-device' });
    const g = mk('g', { transform: `translate(${BOX.x} ${BOX.y}) scale(${BOX.k})` });
    for (const pc of bp.draw) g.appendChild(mk('path', { d: pc.d, class: `bp bp--${pc.k}`, 'vector-effect': 'non-scaling-stroke' }));
    drawing.appendChild(g);

    // leader lines from each socket to its place in the device, with a dot at the end
    bp.sockets.forEach((s, i) => {
      const from = SPOTS[s.at];
      const to = toSheet(s.a);
      if (Math.hypot(to.x - from.x, to.y - from.y) < 50) {
        // a free sheet: a line from this socket to the next one round
        const next = SPOTS[bp.sockets[(i + 1) % bp.sockets.length].at];
        const ang = Math.atan2(next.y - from.y, next.x - from.x);
        const link = mk('g', { class: 'wb-leader wb-leader--link', 'data-leader': i });
        link.appendChild(
          mk('path', {
            d: `M${(from.x + Math.cos(ang) * 44).toFixed(1)} ${(from.y + Math.sin(ang) * 44).toFixed(1)} L${(next.x - Math.cos(ang) * 44).toFixed(1)} ${(next.y - Math.sin(ang) * 44).toFixed(1)}`,
          }),
        );
        drawing.appendChild(link);
        return;
      }
      const ang = Math.atan2(to.y - from.y, to.x - from.x);
      const sx = from.x + Math.cos(ang) * 40;
      const sy = from.y + Math.sin(ang) * 40;
      const leader = mk('g', { class: 'wb-leader', 'data-leader': i });
      leader.appendChild(mk('path', { d: `M${sx.toFixed(1)} ${sy.toFixed(1)} L${to.x.toFixed(1)} ${to.y.toFixed(1)}` }));
      leader.appendChild(mk('circle', { cx: to.x.toFixed(1), cy: to.y.toFixed(1), r: 3 }));
      drawing.appendChild(leader);
    });
    sheet.appendChild(drawing);

    // the od enters at the first part and runs on through the device, place by place
    const pts = [SPOTS[bp.sockets[0].at], ...bp.sockets.map((s) => toSheet(s.a))];
    flowStops = [];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      flowStops.push(acc);
    }
    flow = mk('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '), class: 'wb-flow' });
    flow.style.strokeDasharray = `${acc}`;
    flow.style.strokeDashoffset = `${acc}`;
    sheet.appendChild(flow);
    fx = mk('g', { class: 'wb-fx' });

    socketEls = bp.sockets.map((s, i) => {
      const at = SPOTS[s.at];
      const sg = mk('g', { class: 'wb-socket', transform: `translate(${at.x} ${at.y})`, tabindex: 0, role: 'button', 'aria-label': socketLabel(i, null), 'data-socket': i });
      sg.appendChild(mk('circle', { r: 42, class: 'wb-socket__halo' }));
      sg.appendChild(mk('circle', { r: 36, class: 'wb-socket__ring' }));
      if (s.part) sg.appendChild(mk('path', { d: GLYPH[s.part], class: 'wb-socket__hint' }));
      sg.appendChild(mk('g', { class: 'wb-socket__part' }));
      sg.addEventListener('click', () => {
        if (!dropped) onSocket(i);
      });
      sg.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSocket(i);
        }
      });
      sg.addEventListener('pointerdown', (e) => {
        if (placed[i]) startDrag(e, placed[i]!, i);
      });
      sheet.appendChild(sg);
      return sg;
    });
    sheet.appendChild(fx);
    placed = bp.sockets.map(() => null);
    const idx = BLUEPRINTS.indexOf(bp);
    const txt = t.blueprints[idx];
    note.textContent = txt.note;
    sheetName.textContent = txt.name;
    sheetNum.textContent = NUMERALS[idx];
    root.dataset.bp = bp.id;
    root.classList.remove('is-live', 'is-burst');
    showResult(null);
    say(t.pick);
  };

  const setPart = (i: number, part: PartId | null) => {
    placed[i] = part;
    const g = socketEls[i];
    g.classList.toggle('is-filled', !!part);
    g.classList.remove('is-bad');
    g.setAttribute('aria-label', socketLabel(i, part));
    // a socket with a part in it is always fully there, whatever animation it was caught in
    gsap.killTweensOf(g, 'opacity');
    gsap.set(g, { clearProps: 'opacity' });
    const slot = g.querySelector<SVGGElement>('.wb-socket__part')!;
    slot.replaceChildren();
    if (part) {
      if (art[part]) slot.appendChild(mk('image', { href: art[part]!, x: -32, y: -32, width: 64, height: 64 }));
      else slot.appendChild(mk('path', { d: GLYPH[part] }));
      if (!reduced) gsap.fromTo(slot, { scale: 0.3, opacity: 0, transformOrigin: '0 0' }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2.2)' });
    }
    root.classList.remove('is-live', 'is-burst');
  };

  const select = (p: PartId | null) => {
    selected = p;
    tray.forEach((b) => {
      b.classList.toggle('is-on', b.dataset.part === p);
      b.setAttribute('aria-pressed', String(b.dataset.part === p));
    });
    root.classList.toggle('is-holding', !!p);
  };

  const onSocket = (i: number) => {
    if (busy || root.classList.contains('has-result')) return;
    if (selected) {
      setPart(i, selected);
      select(null);
    } else if (placed[i]) setPart(i, null);
  };

  /* dragging: from the drawer onto a socket, or from a socket to another socket or off the sheet.
     A tap without a drag selects a part (drawer) or is left to the socket's own click (sheet).
     On phones the drawer scrolls sideways and the sheet lets the page scroll, so the browser may take the
     gesture over (pointercancel): then nothing is placed, and a part lifted from a socket goes back */
  let hover: SVGGElement | null = null;
  let dropped = false;
  const startDrag = (e: PointerEvent, part: PartId, from: number | null) => {
    if (e.button !== 0 || busy || root.classList.contains('has-result')) return;
    const sx = e.clientX;
    const sy = e.clientY;
    let ghost: HTMLElement | null = null;
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      root.classList.remove('is-holding');
      hover?.classList.remove('is-target');
      hover = null;
    };
    const cancel = () => {
      stop();
      if (!ghost) return;
      ghost.remove();
      if (from !== null) setPart(from, part);
    };
    const move = (ev: PointerEvent) => {
      if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
        ghost = document.createElement('div');
        ghost.className = 'wb-ghost';
        ghost.innerHTML = art[part] ? `<img src="${art[part]}" alt="">` : `<svg viewBox="-24 -24 48 48"><path d="${GLYPH[part]}"/></svg>`;
        document.body.appendChild(ghost);
        root.classList.add('is-holding');
        if (from !== null) setPart(from, null);
      }
      if (ghost) {
        ghost.style.transform = `translate(${ev.clientX - 40}px, ${ev.clientY - 40}px)`;
        const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<SVGGElement>('[data-socket]') ?? null;
        if (hit !== hover) {
          hover?.classList.remove('is-target');
          hit?.classList.add('is-target');
          hover = hit;
        }
      }
    };
    const up = (ev: PointerEvent) => {
      stop();
      if (ghost) {
        // the click that follows a drag must not toggle the socket it ended on
        dropped = true;
        setTimeout(() => (dropped = false), 0);
        const gh = ghost as HTMLElement;
        const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<SVGGElement>('[data-socket]');
        if (hit) {
          setPart(Number(hit.dataset.socket), part);
          gh.remove();
        } else if (!reduced) gsap.to(gh, { opacity: 0, scale: 0.6, duration: 0.25, onComplete: () => gh.remove() });
        else gh.remove();
        select(null);
      } else if (from === null) select(selected === part ? null : part);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };
  tray.forEach((b) => {
    const part = b.dataset.part as PartId;
    b.addEventListener('pointerdown', (e) => startDrag(e, part, null));
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(selected === part ? null : part);
      }
    });
  });

  tabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      bp = BLUEPRINTS.find((b) => b.id === tab.dataset.bp)!;
      tabs.forEach((x) => {
        x.setAttribute('aria-selected', String(x === tab));
        x.tabIndex = x === tab ? 0 : -1;
      });
      draw();
      if (!reduced) gsap.fromTo(sheet.querySelectorAll('.wb-device, .wb-socket'), { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.05, ease: 'power2.out', clearProps: 'opacity' });
    }),
  );
  // arrows, Home and End move along the row of sheets
  tabs.forEach((tab, i) =>
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const k = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
      if (k < 0) return;
      e.preventDefault();
      tabs[k].focus();
      tabs[k].click();
    }),
  );

  const log = (title: string, text: string, thumb: string, stamp?: { label: string; kind: string }) => {
    journal.querySelector('[data-empty]')?.remove();
    const li = document.createElement('li');
    li.className = 'wb-entry';
    const src = root.querySelector<HTMLElement>(`[data-result="${thumb}"] .device__art`);
    li.innerHTML = `<span class="wb-entry__thumb">${src ? src.innerHTML : ''}</span><span class="wb-entry__body"><b>${title}</b><span>${text}</span></span>${stamp ? `<em class="wb-stamp wb-stamp--${stamp.kind}">${stamp.label}</em>` : ''}`;
    journal.prepend(li);
    const count = root.querySelector<HTMLElement>('[data-count]');
    if (count) count.textContent = String(journal.querySelectorAll('.wb-entry').length);
    if (!reduced) gsap.from(li, { y: -12, opacity: 0, duration: 0.6, ease: 'power3.out' });
  };

  const bolts = (n: number, ms: number, from?: { x: number; y: number }) => {
    if (reduced) return;
    const until = performance.now() + ms;
    const g0 = gen;
    const tick = () => {
      if (gen !== g0) return;
      fx.querySelectorAll('.wb-bolt').forEach((b) => b.remove());
      if (performance.now() > until) return;
      for (let k = 0; k < n; k++) {
        const s = from ?? toSheet(bp.sockets[Math.floor(Math.random() * bp.sockets.length)].a);
        const a = Math.random() * Math.PI * 2;
        const len = 40 + Math.random() * 50;
        let d = `M${s.x} ${s.y}`;
        for (let j = 1; j <= 5; j++) d += ` L${(s.x + Math.cos(a) * len * (j / 5) + (Math.random() - 0.5) * 14).toFixed(1)} ${(s.y + Math.sin(a) * len * (j / 5) + (Math.random() - 0.5) * 14).toFixed(1)}`;
        fx.appendChild(mk('path', { d, class: 'wb-bolt' }));
      }
      setTimeout(tick, 60);
    };
    tick();
  };

  // od runs from the first part into the device, up to the given place
  const run = (upTo: number, done: () => void) => {
    const total = flowStops[flowStops.length - 1];
    const len = flowStops[Math.min(upTo, flowStops.length - 1)];
    flow.style.strokeDashoffset = `${total}`;
    if (reduced) {
      flow.style.strokeDashoffset = `${total - len}`;
      done();
      return;
    }
    runTween = gsap.to(flow, {
      strokeDashoffset: total - len,
      duration: 0.35 + upTo * 0.3,
      ease: 'power1.inOut',
      onComplete: () => {
        runTween = null;
        done();
      },
    });
  };

  const reset = () => {
    cancel();
    fx.replaceChildren();
    showResult(null);
    resetParts();
    if (drawing) gsap.set([drawing, flow], { clearProps: 'opacity' });
    placed.forEach((_, i) => setPart(i, null));
    flow.style.strokeDashoffset = String(flowStops[flowStops.length - 1]);
    root.classList.remove('is-live', 'is-burst');
    say(t.pick);
  };

  const ignite = () => {
    if (busy || root.classList.contains('has-result')) return;
    turns += 1;
    wheel.style.setProperty('--turn', `${turns * 120}deg`);
    root.classList.remove('is-live', 'is-burst');
    fx.replaceChildren();
    if (placed.some((p) => !p)) {
      say(t.pick);
      if (!reduced) gsap.fromTo(socketEls.filter((_, i) => !placed[i]), { scale: 1 }, { scale: 1.12, yoyo: true, repeat: 1, duration: 0.15, transformOrigin: 'center' });
      return;
    }
    const p = Number(pressure.value);
    const r = Number(rhythm.value);
    const txt = t.blueprints[BLUEPRINTS.indexOf(bp)];
    busy = true;

    if (bp.id === 'free') {
      const h = hash([...placed].sort().join('+') + `|${p}|${r}`);
      const good = h % 7 < 2;
      run(bp.sockets.length - 1, () => {
        const s = good ? t.inventions[h % t.inventions.length] : t.defects[h % t.defects.length];
        root.classList.add(good ? 'is-live' : 'is-burst');
        assemble(good ? 'invention' : 'reject', s);
        say(s, good ? 'good' : 'reject');
        if (!logged.has(s)) log(txt.name, s, good ? 'invention' : 'reject', good ? { label: t.patent, kind: 'patent' } : { label: t.reject, kind: 'reject' });
        logged.add(s);
      });
      return;
    }

    const wrong = bp.sockets.findIndex((s, i) => s.part !== placed[i]);
    if (wrong >= 0) {
      run(wrong, () => {
        busy = false;
        socketEls[wrong].classList.add('is-bad');
        say(t.stalled, 'bad');
      });
      return;
    }
    run(bp.sockets.length - 1, () => {
      if (p !== bp.pressure || r !== bp.rhythm) {
        busy = false;
        root.classList.add('is-burst');
        bolts(6, 500);
        say(t.burst, 'bad');
        if (!reduced) gsap.fromTo(bench, { x: -6 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.25)' });
        return;
      }
      root.classList.add('is-live');
      assemble(bp.device, txt.done);
      say(txt.done, 'good');
      if (!logged.has(bp.id)) log(txt.name, txt.done, bp.device);
      logged.add(bp.id);
    });
  };

  wheel.addEventListener('click', ignite);
  root.querySelector('[data-clear]')!.addEventListener('click', reset);
  root.querySelector('[data-again]')?.addEventListener('click', reset);
  [pressure, rhythm].forEach((inp) => {
    const sync = () => {
      inp.closest<HTMLElement>('.wb-lever')!.style.setProperty('--v', inp.value);
      inp.closest<HTMLElement>('.wb-lever')!.querySelectorAll<HTMLElement>('[data-step]').forEach((s) => s.classList.toggle('is-on', s.dataset.step === inp.value));
    };
    inp.addEventListener('input', () => {
      sync();
      root.classList.remove('is-live', 'is-burst');
    });
    inp.closest<HTMLElement>('.wb-lever')!.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) =>
      b.addEventListener('click', () => {
        inp.value = b.dataset.step!;
        inp.dispatchEvent(new Event('input'));
      }),
    );
    sync();
  });
  draw();
}
