import { backdrop } from './canvas-kit';

/**
 * Altessa's high sky instead of the cosmos: deep azure above, a sunlit sea of clouds far below that glows up
 * from the bottom of the screen, long threads of wind running across, now and then a pale crystal shard rising
 * slowly from below (everything in this world pulls away), and a few birds crossing far down near the clouds.
 */
export function initAltessaBg(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  type Thread = { x: number; y: number; len: number; v: number; a: number; w: number; bend: number; ph: number };
  type Shard = { x: number; y: number; s: number; v: number; rot: number; vr: number; a: number; sway: number; ph: number };
  type Bird = { x: number; y: number; v: number; s: number; ph: number; dir: number };
  type Mote = { x: number; y: number; r: number; ph: number; sp: number };
  let threads: Thread[] = [];
  let shards: Shard[] = [];
  let birds: Bird[] = [];
  let motes: Mote[] = [];
  let scrollY = window.scrollY;

  const thread = (fresh = false): Thread => ({
    x: fresh ? -W * 0.6 : Math.random() * W * 1.4 - W * 0.4,
    y: H * (0.08 + Math.random() * 0.84),
    len: 160 + Math.random() * 380,
    v: 0.9 + Math.random() * 1.8,
    a: 0.04 + Math.random() * 0.08,
    w: 0.6 + Math.random() * 0.9,
    bend: (Math.random() - 0.5) * 26,
    ph: Math.random() * 6.28,
  });
  const shard = (fresh = false): Shard => ({
    x: Math.random() * W,
    y: fresh ? H + 30 : Math.random() * H,
    s: 3 + Math.random() * 6,
    v: 0.12 + Math.random() * 0.22,
    rot: Math.random() * 6.28,
    vr: (Math.random() - 0.5) * 0.006,
    a: 0.25 + Math.random() * 0.35,
    sway: 6 + Math.random() * 14,
    ph: Math.random() * 6.28,
  });
  const bird = (): Bird => {
    const dir = Math.random() < 0.5 ? 1 : -1;
    return { x: dir > 0 ? -40 : W + 40, y: H * (0.72 + Math.random() * 0.18), v: 0.35 + Math.random() * 0.35, s: 3 + Math.random() * 2.5, ph: Math.random() * 6.28, dir };
  };

  // backdrop calls this only for a new width or a real change in height (not a phone's address bar)
  const populate = () => {
    threads = Array.from({ length: Math.round(W / 70) }, () => thread());
    shards = Array.from({ length: Math.max(5, Math.round((W * H) / 160000)) }, () => shard());
    motes = Array.from({ length: Math.round((W * H) / 30000) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 1.1, ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.7 }));
    birds = [];
  };

  let nextBird = 4 + Math.random() * 6;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.max(0, Math.min(50, now - last)) / 16.7;
    last = now;
    const t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    const sy = window.scrollY;
    const dScroll = sy - scrollY;
    scrollY = sy;

    // the sea of clouds far below: soft sunlit swells breathing along the bottom edge
    for (let i = 0; i < 5; i++) {
      const cx = ((i + 0.5) / 5) * W + Math.sin(t * 0.05 + i * 1.7) * 60;
      const cy = H * (1.02 + 0.03 * Math.sin(t * 0.08 + i));
      const r = W * (0.28 + 0.05 * Math.sin(i * 2.3));
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(241, 232, 214, 0.075)');
      g.addColorStop(0.5, 'rgba(200, 220, 236, 0.035)');
      g.addColorStop(1, 'rgba(200, 220, 236, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // threads of wind running across, slightly curved, fading at both ends
    for (let i = 0; i < threads.length; i++) {
      const th = threads[i];
      th.x += th.v * dt * (1 + 0.25 * Math.sin(t * 0.3 + th.ph));
      th.y -= dScroll * 0.04;
      if (th.x - th.len > W + 40 || th.y < -40 || th.y > H + 40) {
        threads[i] = thread(true);
        continue;
      }
      const x0 = th.x - th.len;
      const g = ctx.createLinearGradient(x0, 0, th.x, 0);
      g.addColorStop(0, 'rgba(210, 230, 246, 0)');
      g.addColorStop(0.6, `rgba(210, 230, 246, ${th.a})`);
      g.addColorStop(1, 'rgba(210, 230, 246, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = th.w;
      ctx.beginPath();
      ctx.moveTo(x0, th.y);
      ctx.quadraticCurveTo(x0 + th.len / 2, th.y + th.bend * Math.sin(t * 0.4 + th.ph), th.x, th.y);
      ctx.stroke();
    }

    // high, still motes of light
    for (const m of motes) {
      m.y -= dScroll * 0.06;
      if (m.y < -10) m.y += H + 20;
      if (m.y > H + 10) m.y -= H + 20;
      ctx.fillStyle = `rgba(236, 240, 244, ${0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * m.sp + m.ph))})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // crystal shards rising slowly from below, turning, catching the light now and then
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      s.y -= s.v * dt + dScroll * 0.12;
      s.rot += s.vr * dt;
      if (s.y < -30) {
        shards[i] = shard(true);
        continue;
      }
      if (s.y > H + 40) s.y -= H + 70;
      const x = s.x + Math.sin(t * 0.2 + s.ph) * s.sway;
      const glint = Math.max(0, Math.sin(t * 0.7 + s.ph * 3)) ** 8;
      ctx.save();
      ctx.translate(x, s.y);
      ctx.rotate(s.rot);
      ctx.beginPath();
      ctx.moveTo(0, -s.s * 1.6);
      ctx.lineTo(s.s * 0.55, 0);
      ctx.lineTo(0, s.s * 1.2);
      ctx.lineTo(-s.s * 0.55, 0);
      ctx.closePath();
      ctx.fillStyle = `rgba(200, 186, 238, ${s.a * 0.35 + glint * 0.4})`;
      ctx.strokeStyle = `rgba(226, 218, 250, ${s.a * 0.7 + glint * 0.3})`;
      ctx.lineWidth = 0.7;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (glint > 0.05) {
        const g = ctx.createRadialGradient(x, s.y, 0, x, s.y, s.s * 5);
        g.addColorStop(0, `rgba(230, 222, 255, ${glint * 0.25})`);
        g.addColorStop(1, 'rgba(230, 222, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - s.s * 5, s.y - s.s * 5, s.s * 10, s.s * 10);
      }
    }

    // a few birds far below, near the clouds
    nextBird -= dt / 60;
    if (nextBird <= 0 && birds.length < 3) {
      birds.push(bird());
      nextBird = 7 + Math.random() * 10;
    }
    birds = birds.filter((b) => b.x > -60 && b.x < W + 60);
    ctx.strokeStyle = 'rgba(226, 232, 238, 0.35)';
    ctx.lineWidth = 0.9;
    for (const b of birds) {
      b.x += b.v * b.dir * dt;
      const flap = Math.sin(t * 6 + b.ph) * b.s * 0.55;
      ctx.beginPath();
      ctx.moveTo(b.x - b.s, b.y - flap);
      ctx.quadraticCurveTo(b.x - b.s * 0.4, b.y - b.s * 0.2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + b.s * 0.4, b.y - b.s * 0.2, b.x + b.s, b.y - flap);
      ctx.stroke();
    }
  };

  // the canvas, its sizing, the frame loop and the still frame under reduced motion live in canvas-kit
  backdrop(canvas, {
    size: (w, h) => {
      W = w;
      H = h;
    },
    populate,
    frame,
  });
}
