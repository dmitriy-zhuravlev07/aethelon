import { backdrop } from './canvas-kit';

/**
 * Revenne's night instead of the cosmos: deep ultramarine above, a pearl dawn rising from below,
 * dream dust drifting in pearl, pale rose and a little gold, some of it soft and out of focus like
 * candlelight seen through gauze, and two or three faint veils of light swaying slowly like silk.
 */
export function initRevenneBg(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  type Mote = { x: number; y: number; r: number; vx: number; vy: number; c: string; ph: number; sp: number; soft: boolean };
  type Veil = { y: number; amp: number; len: number; ph: number; sp: number; c: string; a: number };
  let motes: Mote[] = [];
  let veils: Veil[] = [];
  let scrollY = window.scrollY;
  const colours = ['236, 230, 218', '236, 230, 218', '232, 190, 186', '220, 196, 140'];

  const spawn = (fresh = false): Mote => {
    const soft = Math.random() < 0.18;
    return {
      x: Math.random() * W,
      y: fresh ? H + 20 : Math.random() * H,
      r: soft ? 6 + Math.random() * 12 : 0.5 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.08,
      vy: -(0.03 + Math.random() * (soft ? 0.06 : 0.14)),
      c: colours[Math.floor(Math.random() * colours.length)],
      ph: Math.random() * Math.PI * 2,
      sp: 0.3 + Math.random() * 0.7,
      soft,
    };
  };

  // backdrop calls this only for a new width or a real change in height (not a phone's address bar)
  const populate = () => {
    motes = Array.from({ length: Math.round((W * H) / 24000) }, () => spawn());
    veils = [
      { y: 0.28, amp: 40, len: 1.6, ph: 0, sp: 0.05, c: '200, 210, 245', a: 0.05 },
      { y: 0.55, amp: 55, len: 1.2, ph: 2, sp: 0.04, c: '235, 196, 190', a: 0.04 },
      { y: 0.78, amp: 35, len: 2.1, ph: 4, sp: 0.06, c: '240, 220, 190', a: 0.045 },
    ];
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

    // veils of light, swaying like silk
    for (const v of veils) {
      const y0 = H * v.y;
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 24) {
        const y = y0 + Math.sin(x / (W / v.len) * Math.PI * 2 + t * v.sp * 6 + v.ph) * v.amp + Math.sin(x / 180 + t * 0.3) * 8;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${v.c}, ${v.a * (0.7 + 0.3 * Math.sin(t * 0.4 + v.ph))})`;
      ctx.lineWidth = 46;
      ctx.lineCap = 'round';
      ctx.filter = 'blur(22px)';
      ctx.stroke();
      ctx.filter = 'none';
    }

    // dream dust, rising slowly and breathing
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += m.vx * dt + Math.sin(t * 0.4 + m.ph) * 0.08;
      m.y += m.vy * dt - dScroll * (m.soft ? 0.05 : 0.1);
      if (m.y < -30) {
        motes[i] = spawn(true);
        continue;
      }
      if (m.y > H + 30) m.y -= H + 60;
      const a = (m.soft ? 0.05 : 0.2) + (m.soft ? 0.05 : 0.45) * (0.5 + 0.5 * Math.sin(t * m.sp + m.ph));
      if (m.soft) {
        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
        g.addColorStop(0, `rgba(${m.c}, ${a})`);
        g.addColorStop(1, `rgba(${m.c}, 0)`);
        ctx.fillStyle = g;
      } else ctx.fillStyle = `rgba(${m.c}, ${a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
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
