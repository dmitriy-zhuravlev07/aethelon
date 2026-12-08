import { finePointer } from '../core';
import { backdrop } from './canvas-kit';

/**
 * Twain's long twilight instead of the cosmos: slate-blue air with the last light behind the hills, slow mist,
 * a faint drizzle, warm candle glints drifting far away; now and then a spectral bird, a Totem made of pale light,
 * crosses the sky. And the visitor gets a double of their own: a pale light that follows the pointer a little late,
 * held to it by a thread that only shows when they drift apart.
 */
export function initTwainBg(canvas: HTMLCanvasElement) {
  // the same context backdrop() sizes and scales
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  type Glint = { x: number; y: number; r: number; ph: number; sp: number; vx: number };
  type Mist = { x: number; y: number; r: number; v: number; a: number };
  type Drop = { x: number; y: number; l: number; v: number };
  let glints: Glint[] = [];
  let mists: Mist[] = [];
  let drops: Drop[] = [];
  let scrollY = window.scrollY;

  const populate = () => {
    glints = Array.from({ length: Math.round((W * H) / 34000) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.4, ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.8, vx: (Math.random() - 0.5) * 0.05 }));
    mists = Array.from({ length: 6 }, (_, i) => ({ x: Math.random() * W, y: H * (0.35 + (i / 6) * 0.8), r: 260 + Math.random() * 260, v: (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.06), a: 0.025 + Math.random() * 0.025 }));
    drops = Array.from({ length: Math.round(W / 9) }, () => ({ x: Math.random() * W, y: Math.random() * H, l: 8 + Math.random() * 14, v: 3 + Math.random() * 3 }));
  };

  // the visitor's double: a pale light on a spring, a little behind the pointer
  const me = { x: -100, y: -100, on: false };
  const dbl = { x: -100, y: -100, vx: 0, vy: 0 };
  if (finePointer) {
    window.addEventListener('pointermove', (e) => {
      me.x = e.clientX;
      me.y = e.clientY;
      if (!me.on) {
        dbl.x = me.x;
        dbl.y = me.y;
        me.on = true;
      }
    });
    document.addEventListener('pointerleave', () => (me.on = false));
  }

  // a spectral bird crossing the sky now and then
  let bird: { x: number; y: number; dir: number; t0: number; s: number } | null = null;
  let nextBird = performance.now() + 9000;
  const drawBird = (x: number, y: number, s: number, flap: number, dir: number, a: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * s, s);
    const up = Math.sin(flap) * 14;
    ctx.beginPath();
    ctx.moveTo(-30, -up);
    ctx.quadraticCurveTo(-14, -6 - up * 0.4, 0, 0);
    ctx.quadraticCurveTo(14, -6 - up * 0.4, 30, -up);
    ctx.quadraticCurveTo(14, 2, 4, 4);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 6);
    ctx.lineTo(-4, 4);
    ctx.quadraticCurveTo(-14, 2, -30, -up);
    ctx.closePath();
    ctx.fillStyle = `rgba(200, 214, 238, ${0.22 * a})`;
    ctx.shadowColor = `rgba(190, 210, 255, ${0.8 * a})`;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;
  };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(50, now - last) / 16.7;
    last = now;
    const t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    const sy = window.scrollY;
    const dScroll = sy - scrollY;
    scrollY = sy;

    for (const m of mists) {
      m.x += m.v * dt;
      if (m.x - m.r * 1.8 > W) m.x = -m.r * 1.8;
      if (m.x + m.r * 1.8 < 0) m.x = W + m.r * 1.8;
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, `rgba(160, 172, 200, ${m.a})`);
      g.addColorStop(1, 'rgba(160, 172, 200, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.r * 1.9, m.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // a faint drizzle, slanting a little
    ctx.strokeStyle = 'rgba(170, 186, 215, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of drops) {
      d.y += d.v * dt - dScroll * 0.2;
      d.x += d.v * 0.18 * dt;
      if (d.y > H + 20) {
        d.y = -20;
        d.x = Math.random() * W;
      }
      if (d.y < -30) d.y = H;
      if (d.x > W) d.x -= W;
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.l * 0.18, d.y - d.l);
    }
    ctx.stroke();

    // candle glints far off, breathing
    for (const g of glints) {
      g.x += g.vx * dt;
      g.y -= dScroll * 0.06;
      if (g.y < -10) g.y += H + 20;
      if (g.y > H + 10) g.y -= H + 20;
      const a = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * g.sp + g.ph));
      ctx.fillStyle = `rgba(240, 196, 120, ${a})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // a Totem bird crossing
    if (!bird && now > nextBird) bird = { x: 0, y: H * (0.12 + Math.random() * 0.35), dir: Math.random() < 0.5 ? 1 : -1, t0: now, s: 0.7 + Math.random() * 0.5 };
    if (bird) {
      const k = (now - bird.t0) / 9000;
      if (k >= 1) {
        bird = null;
        nextBird = now + 20000 + Math.random() * 15000;
      } else {
        const x = bird.dir > 0 ? -60 + k * (W + 120) : W + 60 - k * (W + 120);
        const y = bird.y + Math.sin(k * 6) * 18;
        drawBird(x, y, bird.s, t * 5, bird.dir, Math.sin(Math.PI * k));
      }
    }

    // the visitor's double
    if (me.on) {
      dbl.vx += (me.x - dbl.x) * 0.012 * dt;
      dbl.vy += (me.y - dbl.y) * 0.012 * dt;
      dbl.vx *= 0.86;
      dbl.vy *= 0.86;
      dbl.x += dbl.vx * dt;
      dbl.y += dbl.vy * dt;
      const dist = Math.hypot(me.x - dbl.x, me.y - dbl.y);
      if (dist > 24) {
        ctx.strokeStyle = `rgba(200, 214, 240, ${Math.min(0.35, (dist - 24) / 260)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(me.x, me.y);
        ctx.quadraticCurveTo((me.x + dbl.x) / 2, (me.y + dbl.y) / 2 + dist * 0.15, dbl.x, dbl.y);
        ctx.stroke();
      }
      const gr = ctx.createRadialGradient(dbl.x, dbl.y, 0, dbl.x, dbl.y, 22);
      gr.addColorStop(0, 'rgba(225, 235, 255, 0.5)');
      gr.addColorStop(0.3, 'rgba(190, 208, 245, 0.18)');
      gr.addColorStop(1, 'rgba(190, 208, 245, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(dbl.x, dbl.y, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  backdrop(canvas, {
    size: (w, h) => {
      W = w;
      H = h;
    },
    populate,
    frame,
  });
}
