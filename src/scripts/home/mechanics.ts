import { gsap, ScrollTrigger, reduced, clamp, lerp, range, easeInOutCubic, mulberry32, hexToRgb, getLenis } from '../core';
import { scarPairs } from '~/data/scars';

/**
 * "How Aethelon works" — a scroll-driven diagram in four states:
 *  0  the Source: five strands braided into one ring
 *  1  the Break: the braid comes apart into separate, torn rings
 *  2  the Hearts: each strand coils into its own Heart
 *  3  aether: every Heart gives off its power in its own way
 * The state follows the step text that sits in the middle of the screen.
 * Under reduced motion the section is not pinned (it is one screen tall), so the step buttons choose the step.
 */

type RGB = [number, number, number];
const M = 200; // points per strand
const TAU = Math.PI * 2;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

export function initMechanics(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('.mech__canvas')!;
  const ctx = canvas.getContext('2d')!;
  const panels = [...root.querySelectorAll<HTMLElement>('.mech__panel')];
  const navBtns = [...root.querySelectorAll<HTMLButtonElement>('.mech__navbtn')];
  const track = root.querySelector<HTMLElement>('.mech__track')!;
  const labels = [...root.querySelectorAll<HTMLElement>('.mech__heart')];
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('.ae__tab')];
  const cardsAe = [...root.querySelectorAll<HTMLElement>('.ae__card')];
  const colors: RGB[] = labels.map((l) => hexToRgb(getComputedStyle(l).getPropertyValue('--c').trim() || '#ffffff'));
  // Scars between the worlds (data/scars.ts) as [heart, heart, count]; the hearts stand in the order of the labels
  const heartOf = Object.fromEntries(labels.map((l, i) => [l.dataset.slug!, i]));
  const SCARS = scarPairs.map((p): [number, number, number] => [heartOf[p.a], heartOf[p.b], p.n]);
  const source: RGB = [246, 223, 168];

  let W = 0;
  let H = 0;
  let S = 0;
  let cx = 0;
  let cy = 0;
  let dpr = 1;
  let SP = 0; // particle scale: aether spreads wider than the knot
  let hearts: [number, number][] = [];

  const layout = () => {
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    S = Math.min(W, H) * 1.08;
    SP = S * 1.0;
    cx = W / 2;
    cy = H / 2;
    hearts = colors.map((_, i) => {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      return [cx + Math.cos(a) * S * 0.255, cy + Math.sin(a) * S * 0.255];
    });
    labels.forEach((l, i) => {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      const lx = cx + Math.cos(a) * S * 0.255;
      const ly = cy + Math.sin(a) * S * 0.255 + S * (i === 0 ? -0.12 : 0.12);
      l.style.transform = `translate(${lx}px, ${ly}px) translate(-50%, -50%)`;
    });
  };

  /* ── state from scroll ─────────────────────────────────── */
  // The section is pinned; its scroll progress walks through four plateaus.
  let target = 0;
  let state = 0;
  let active = -1;
  let progress = 0;
  let chosen = 0; // the step picked with the buttons (reduced motion)
  const STEPS = 4;
  const rawFrom = (pr: number) => clamp(pr * (STEPS - 0.4) - 0.2, 0, STEPS - 1);
  ScrollTrigger.create({
    trigger: root,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => (progress = self.progress),
  });
  const readScroll = () => {
    const raw = reduced ? chosen : rawFrom(progress);
    const k = Math.floor(raw);
    target = Math.min(STEPS - 1, k + smooth(0.3, 0.7, raw - k));
    const a = Math.round(raw);
    track.style.setProperty('--progress', String(raw / (STEPS - 1)));
    if (a !== active) {
      active = a;
      panels.forEach((p, i) => {
        p.classList.toggle('is-on', i === a);
        p.setAttribute('aria-hidden', String(i !== a));
      });
      navBtns.forEach((b, i) => {
        b.classList.toggle('is-on', i === a);
        if (i === a) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
      });
      if (a === STEPS - 1 && focus < 0) select(selected, false);
      if (a !== STEPS - 1) setFocus(-1);
    }
  };
  navBtns.forEach((b, i) => {
    b.addEventListener('click', () => {
      if (reduced) {
        chosen = i;
        readScroll();
        return;
      }
      const top = root.offsetTop;
      const span = root.offsetHeight - window.innerHeight;
      const pr = (i + 0.2) / (STEPS - 0.4);
      const y = top + span * clamp(pr);
      const l = getLenis();
      if (l) l.scrollTo(y, { duration: 1.4 });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });

  /* ── focus: the selected world in step IV ───────────────── */
  let focus = -1;
  let selected = 0;
  let touched = false;
  let cycleT = 0;
  const focusAmt = colors.map(() => 1);
  const setFocus = (i: number) => {
    focus = i;
    labels.forEach((el, k) => el.classList.toggle('is-dim', i >= 0 && k !== i));
  };
  const select = (i: number, user: boolean) => {
    selected = i;
    if (user) touched = true;
    cycleT = 0;
    tabs.forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    cardsAe.forEach((c, k) => c.classList.toggle('is-on', k === i));
    setFocus(i);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i, true));
    t.addEventListener('pointerenter', () => select(i, true));
    t.addEventListener('focus', () => select(i, true));
  });
  canvas.parentElement!.addEventListener('pointermove', (e) => {
    if (active !== STEPS - 1) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    let best = -1;
    let bd = S * 0.12;
    hearts.forEach((h, i) => {
      const d = Math.hypot(h[0] - x, h[1] - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0 && best !== selected) select(best, true);
  });
  select(0, false);
  setFocus(-1);

  /* ── particle seeds ────────────────────────────────────── */
  const rnd = mulberry32(42);
  const oss = Array.from({ length: 26 }, () => {
    const a = rnd() * TAU;
    const r = Math.pow(rnd(), 0.7) * 0.06;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8, ph: rnd(), sp: 0.5 + rnd(), sz: 1.6 + rnd() * 1.8 };
  });
  const yl = Array.from({ length: 18 }, () => ({ r: 0.03 + rnd() * 0.075, a: rnd() * TAU, sz: 1 + rnd() * 1.4 }));
  const tw = Array.from({ length: 5 }, () => ({ r: 0.035 + rnd() * 0.05, a: rnd() * TAU, ph: rnd() * TAU, o: 0.01 + rnd() * 0.008 }));
  const rv = Array.from({ length: 14 }, (_, k) => ({ P: 3 + rnd() * 2.5, off: rnd() * 6, k }));
  const al = Array.from({ length: 16 }, () => ({ a: rnd() * TAU, v: 0.6 + rnd() * 0.8, ph: rnd(), sz: 2 + rnd() * 2.6 }));
  const hash = (n: number) => {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };

  /* ── strand positions per state ────────────────────────── */
  const ringPt = (i: number, u: number, t: number) => {
    const th = u * TAU + t * 0.12;
    const ph = th * 3 + (i * TAU) / 5;
    const r = S * 0.25 + Math.sin(ph) * S * 0.045;
    return { x: cx + Math.cos(th) * r, y: cy + Math.sin(th) * r, z: Math.cos(ph) };
  };
  const brokenPt = (i: number, u: number, t: number) => {
    const th = u * TAU + t * 0.04 + i * 0.05;
    const seam = -Math.PI / 2 + (i * TAU) / 5 + Math.PI / 5;
    let d = Math.abs(((th - seam + Math.PI * 3) % TAU) - Math.PI);
    const g = d < 0.32 ? 1 - d / 0.32 : 0;
    const r =
      S * 0.27 +
      (i - 2) * S * 0.026 +
      g * g * S * 0.09 +
      Math.sin(th * 9 + t * 2.4 + i * 1.7) * S * 0.004;
    return { x: cx + Math.cos(th) * r, y: cy + Math.sin(th) * r, z: 0, gap: g };
  };
  const knotPt = (i: number, u: number, t: number, tight: number) => {
    const ph = u * TAU + t * 0.35 * (i % 2 ? 1 : -1);
    const rk = S * (0.062 - 0.01 * tight) * (1 + 0.32 * Math.sin(ph * 3 + t * 0.9 + i));
    const h = hearts[i];
    return { x: h[0] + Math.cos(ph) * rk, y: h[1] + Math.sin(ph) * rk, z: Math.sin(ph * 3 + t * 0.9 + i) };
  };

  /* ── draw ──────────────────────────────────────────────── */
  let time = 0;
  let visible = false;

  const draw = () => {
    const s = state;
    const t = time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (let i = 0; i < 5; i++) focusAmt[i] = lerp(focusAmt[i], focus < 0 || focus === i ? 1 : 0.32, reduced ? 1 : 0.12);

    // the Source: light in the middle of the braid
    const src = 1 - smooth(0.4, 1.2, s);
    const flash = Math.max(0, 1 - Math.abs(s - 1) / 0.35);
    if (src + flash > 0.01) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * (0.22 + flash * 0.25));
      g.addColorStop(0, rgba(source, 0.32 * src + 0.5 * flash));
      g.addColorStop(0.4, rgba(source, 0.08 * src + 0.12 * flash));
      g.addColorStop(1, rgba(source, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Scars between the hearts (state 3)
    const scarA = range(s, 2.45, 3);
    if (scarA > 0) {
      for (const [a, b, n] of SCARS) {
        const ha = hearts[a];
        const hb = hearts[b];
        const mx = (ha[0] + hb[0]) / 2;
        const my = (ha[1] + hb[1]) / 2;
        // bow the line slightly towards the centre
        const qx = lerp(mx, cx, 0.18);
        const qy = lerp(my, cy, 0.18);
        const grad = ctx.createLinearGradient(ha[0], ha[1], hb[0], hb[1]);
        const fa = Math.min(focusAmt[a], focusAmt[b]) * 0.6 + 0.4 * Math.max(focusAmt[a], focusAmt[b]);
        const alpha = scarA * (n === 0 ? 0.08 : 0.08 + (n / 12) * 0.4) * fa;
        grad.addColorStop(0, rgba(colors[a], alpha));
        grad.addColorStop(1, rgba(colors[b], alpha));
        ctx.strokeStyle = grad;
        ctx.lineWidth = n === 0 ? 0.6 : 0.6 + (n / 12) * 1.6;
        ctx.setLineDash(n === 0 ? [2, 6] : []);
        ctx.beginPath();
        ctx.moveTo(ha[0], ha[1]);
        ctx.quadraticCurveTo(qx, qy, hb[0], hb[1]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // heart glow
    const heartA = range(s, 1.4, 2.1);
    if (heartA > 0) {
      hearts.forEach((h, i) => {
        const pulse = 1 + 0.08 * Math.sin(t * 1.6 + i * 1.3);
        const rr = S * 0.15 * pulse;
        const g = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], rr);
        g.addColorStop(0, rgba(colors[i], 0.4 * heartA * focusAmt[i]));
        g.addColorStop(0.35, rgba(colors[i], 0.1 * heartA * focusAmt[i]));
        g.addColorStop(1, rgba(colors[i], 0));
        ctx.fillStyle = g;
        ctx.fillRect(h[0] - rr, h[1] - rr, rr * 2, rr * 2);
      });
    }

    // strands
    const tight = range(s, 2, 3);
    for (let i = 0; i < 5; i++) {
      const c = colors[i];
      const fa = focusAmt[i];
      let px = 0;
      let py = 0;
      for (let j = 0; j <= M; j++) {
        const u = (j % M) / M;
        let x: number, y: number, z: number;
        let gapFade = 1;
        if (s <= 1) {
          const k = easeInOutCubic(clamp((s - u * 0.3) / 0.7));
          const A = ringPt(i, u, t);
          const B = brokenPt(i, u, t);
          x = lerp(A.x, B.x, k);
          y = lerp(A.y, B.y, k);
          z = lerp(A.z, 0, k);
          gapFade = 1 - B.gap * k * 0.85;
        } else {
          const k = easeInOutCubic(clamp((s - 1 - u * 0.35) / 0.65));
          const B = brokenPt(i, u, t);
          const C = knotPt(i, u, t, tight);
          x = lerp(B.x, C.x, k);
          y = lerp(B.y, C.y, k);
          z = lerp(0, C.z, k);
          gapFade = 1 - B.gap * (1 - k) * 0.85;
        }
        if (j > 0) {
          const depth = (z + 1) / 2;
          const a = (0.25 + 0.75 * depth) * gapFade * fa;
          ctx.strokeStyle = rgba(c, a * 0.18);
          ctx.lineWidth = 5 + depth * 3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.strokeStyle = rgba(c, a * 0.95);
          ctx.lineWidth = 0.8 + depth * 1.1;
          ctx.stroke();
        }
        px = x;
        py = y;
      }
    }

    // aether, five ways
    const ae = range(s, 2.3, 3);
    if (ae > 0) {
      drawOssmark(0, ae * focusAmt[0], t);
      drawYlmara(1, ae * focusAmt[1], t);
      drawTwain(2, ae * focusAmt[2], t);
      drawRevenne(3, ae * focusAmt[3], t);
      drawAltessa(4, ae * focusAmt[4], t);
    }

    ctx.globalCompositeOperation = 'source-over';

    // labels
    labels.forEach((l) => (l.style.opacity = String(range(s, 1.5, 2.1))));
  };

  // Ossmark: od — dense, heavy, barely moving; now and then it jumps as a short arc
  const drawOssmark = (i: number, A: number, t: number) => {
    const [hx, hy] = hearts[i];
    const c = colors[i];
    for (const q of oss) {
      const f = (t * 0.04 * q.sp + q.ph) % 1;
      const x = hx + q.x * SP;
      const y = hy + q.y * SP + f * SP * 0.045;
      const a = Math.sin(Math.PI * f) * 0.85 * A;
      ctx.fillStyle = rgba(c, a);
      ctx.fillRect(x - q.sz * 0.75, y - q.sz * 0.75, q.sz * 1.5, q.sz * 1.5);
    }
    const period = 1.7;
    const n = Math.floor(t / period);
    const lt = (t % period) / period;
    if (lt < 0.1) {
      const p1 = oss[Math.floor(hash(n) * oss.length)];
      const p2 = oss[Math.floor(hash(n + 7.3) * oss.length)];
      const x1 = hx + p1.x * SP * 1.6;
      const y1 = hy + p1.y * SP * 1.6;
      const x2 = hx + p2.x * SP * 1.6 + SP * 0.04;
      const y2 = hy + p2.y * SP * 1.6 - SP * 0.03;
      ctx.strokeStyle = rgba([255, 230, 190], A * (1 - lt / 0.1));
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let k = 1; k < 6; k++) {
        const u = k / 6;
        ctx.lineTo(lerp(x1, x2, u) + (hash(n * 3 + k) - 0.5) * SP * 0.02, lerp(y1, y2, u) + (hash(n * 5 + k) - 0.5) * SP * 0.02);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  };

  // Ylmara: one rhythm — everything breathes together
  const drawYlmara = (i: number, A: number, t: number) => {
    const [hx, hy] = hearts[i];
    const c = colors[i];
    const period = 2.6;
    const breath = Math.sin((TAU * t) / period);
    for (let k = 0; k < 3; k++) {
      const f = (t / period + k / 3) % 1;
      ctx.strokeStyle = rgba(c, Math.pow(1 - f, 1.6) * 0.5 * A);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hx, hy, SP * (0.04 + f * 0.065), 0, TAU);
      ctx.stroke();
    }
    for (const q of yl) {
      const r = q.r * SP * (1 + 0.2 * breath);
      const a = q.a + t * 0.12;
      ctx.fillStyle = rgba(c, (0.55 + 0.35 * breath) * A);
      ctx.beginPath();
      ctx.arc(hx + Math.cos(a) * r, hy + Math.sin(a) * r, q.sz * 1.3, 0, TAU);
      ctx.fill();
    }
  };

  // Twain: everything in pairs — a light and its shadow, tied together
  const drawTwain = (i: number, A: number, t: number) => {
    const [hx, hy] = hearts[i];
    const c = colors[i];
    for (const q of tw) {
      const a = q.a + t * 0.1;
      const px = hx + Math.cos(a) * q.r * SP;
      const py = hy + Math.sin(a) * q.r * SP;
      const o = q.o * SP;
      const b = t * 1.4 + q.ph;
      const lx = px + Math.cos(b) * o;
      const ly = py + Math.sin(b) * o;
      const sx = px - Math.cos(b) * o;
      const sy = py - Math.sin(b) * o;
      ctx.strokeStyle = rgba(c, 0.3 * A);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.fillStyle = rgba([236, 232, 255], 0.9 * A);
      ctx.beginPath();
      ctx.arc(lx, ly, 2.6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(c, 0.75 * A);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, TAU);
      ctx.stroke();
    }
  };

  // Revenne: memories that flicker, trail off and turn up somewhere else
  const drawRevenne = (i: number, A: number, t: number) => {
    const [hx, hy] = hearts[i];
    const c = colors[i];
    for (const q of rv) {
      const tt = t + q.off;
      const n = Math.floor(tt / q.P);
      const l = (tt % q.P) / q.P;
      const ang = hash(n * 13.1 + q.k) * TAU;
      const rad = Math.sqrt(hash(n * 7.7 + q.k * 3.3)) * 0.1 * SP;
      const dir = hash(n * 2.9 + q.k) * TAU;
      const bx = hx + Math.cos(ang) * rad;
      const by = hy + Math.sin(ang) * rad;
      const vis = Math.pow(Math.sin(Math.PI * l), 2);
      for (let k = 0; k < 7; k++) {
        const ll = Math.max(0, l - k * 0.025);
        const x = bx + Math.cos(dir) * ll * SP * 0.04;
        const y = by + Math.sin(dir) * ll * SP * 0.04;
        const a = vis * (1 - k / 7) * 0.7 * A;
        ctx.fillStyle = rgba(c, a);
        ctx.fillRect(x - 1.4, y - 1.4, 2.8, 2.8);
        if (k === 0) {
          // the echo: the same moment, slightly displaced
          ctx.fillStyle = rgba(c, a * 0.3);
          ctx.fillRect(x + SP * 0.012 - 1, y - SP * 0.008 - 1, 2, 2);
        }
      }
    }
  };

  // Altessa: crystals pulling away from the centre and from each other
  const drawAltessa = (i: number, A: number, t: number) => {
    const [hx, hy] = hearts[i];
    const c = colors[i];
    for (const q of al) {
      const l = (t * q.v * 0.22 + q.ph) % 1;
      const d = Math.pow(l, 1.7) * SP * 0.1 + SP * 0.03;
      const x = hx + Math.cos(q.a + l * 0.4) * d;
      const y = hy + Math.sin(q.a + l * 0.4) * d;
      const rot = t * 1.5 + q.ph * 6;
      const a = Math.sin(Math.PI * l) * 0.9 * A;
      const sz = q.sz * 1.4 * (1 - l * 0.4);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = rgba(c, a * 0.5);
      ctx.strokeStyle = rgba(c, a);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.6);
      ctx.lineTo(sz * 0.7, 0);
      ctx.lineTo(0, sz * 1.6);
      ctx.lineTo(-sz * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  /* ── loop ──────────────────────────────────────────────── */
  new IntersectionObserver((en) => (visible = en[en.length - 1].isIntersecting), { rootMargin: '200px' }).observe(root);
  // under reduced motion nothing moves by itself: draw only when the step or the chosen world changes
  let drawn = '';
  const tick = (_t: number, dms: number) => {
    if (!visible) return;
    const dt = Math.min(dms, 50) / 1000;
    if (!reduced) time += dt;
    readScroll();
    state = reduced ? target : state + (target - state) * Math.min(1, dt * 5);
    // in step IV, walk through the worlds until someone picks one
    if (active === STEPS - 1 && !touched && !reduced) {
      cycleT += dt;
      if (cycleT > 4.5) select((selected + 1) % 5, false);
    }
    if (reduced) {
      const key = `${state}|${focus}`;
      if (key === drawn) return;
      drawn = key;
    }
    draw();
  };

  layout();
  readScroll();
  state = target;
  new ResizeObserver(() => {
    layout();
    draw();
  }).observe(canvas);
  gsap.ticker.add(tick);
}
