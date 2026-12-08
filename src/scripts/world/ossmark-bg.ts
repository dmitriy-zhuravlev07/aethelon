import { backdrop } from './canvas-kit';

/**
 * Ossmark's sky instead of the cosmos: soot-dark air, slow banks of smoke drifting sideways,
 * embers rising from the Deepings and, now and then, a short amber arc somewhere in the dark.
 */
export function initOssmarkBg(canvas: HTMLCanvasElement) {
  // the same context backdrop() sizes and scales
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  type Ember = { x: number; y: number; vy: number; vx: number; r: number; life: number; age: number };
  type Puff = { x: number; y: number; r: number; v: number; a: number };
  let embers: Ember[] = [];
  let puffs: Puff[] = [];
  let arc: { x: number; y: number; until: number } | null = null;
  let scrollY = window.scrollY;

  const spawn = (fresh = false): Ember => ({
    x: Math.random() * W,
    y: fresh ? H + 10 : Math.random() * H,
    vy: -(0.15 + Math.random() * 0.45),
    vx: (Math.random() - 0.5) * 0.15,
    r: 0.6 + Math.random() * 1.6,
    life: 6 + Math.random() * 10,
    age: fresh ? 0 : Math.random() * 6,
  });

  const populate = () => {
    const n = Math.round((W * H) / 26000);
    embers = Array.from({ length: n }, () => spawn());
    puffs = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * W, y: (i / 7) * H * 1.2, r: 220 + Math.random() * 260, v: 0.08 + Math.random() * 0.12, a: 0.035 + Math.random() * 0.03 }));
  };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(50, now - last) / 16.7;
    last = now;
    ctx.clearRect(0, 0, W, H);
    const sy = window.scrollY;
    const dScroll = sy - scrollY;
    scrollY = sy;

    // smoke banks drift right and slide a little with the scroll
    for (const p of puffs) {
      p.x += p.v * dt;
      p.y -= dScroll * 0.08;
      if (p.x - p.r > W) p.x = -p.r;
      if (p.y < -p.r) p.y += H + p.r * 2;
      if (p.y > H + p.r) p.y -= H + p.r * 2;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(150, 140, 128, ${p.a})`);
      g.addColorStop(1, 'rgba(150, 140, 128, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.6, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // embers rise and fade
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.age += dt / 60;
      e.x += e.vx * dt + Math.sin((e.age + i) * 1.3) * 0.12;
      e.y += e.vy * dt - dScroll * 0.15;
      const k = e.age / e.life;
      if (k >= 1 || e.y < -10) {
        embers[i] = spawn(true);
        continue;
      }
      const a = Math.sin(Math.PI * k) * 0.85;
      ctx.fillStyle = `rgba(255, ${170 + Math.round(40 * (1 - k))}, 110, ${a})`;
      ctx.shadowColor = 'rgba(227, 148, 69, 0.9)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // a rare, short od arc far away in the dark
    if (!arc && Math.random() < 0.002) arc = { x: W * (0.1 + Math.random() * 0.8), y: H * (0.2 + Math.random() * 0.6), until: now + 260 };
    if (arc) {
      if (now > arc.until) arc = null;
      else {
        ctx.strokeStyle = 'rgba(255, 214, 150, 0.55)';
        ctx.lineWidth = 1;
        ctx.shadowColor = '#e39445';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        let x = arc.x;
        let y = arc.y;
        ctx.moveTo(x, y);
        for (let j = 0; j < 6; j++) {
          x += 6 + Math.random() * 8;
          y += (Math.random() - 0.5) * 12;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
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
