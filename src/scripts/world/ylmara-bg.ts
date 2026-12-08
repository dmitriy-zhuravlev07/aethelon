import { backdrop } from './canvas-kit';

/**
 * Ylmara's night instead of the cosmos: near-black green air and low banks of mist; spores drifting upwards,
 * glowing teal, amber or, rarely, fuchsia; fireflies that blink each in their own time until, every so often,
 * a wave of light sweeps across the screen and for a moment they all flash together (the world's one rhythm);
 * a few dark leaves falling and turning; and along the bottom edge a faint mycelium that breathes.
 */
export function initYlmaraBg(canvas: HTMLCanvasElement) {
  // the same context backdrop() sizes and scales
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  let dpr = 1;
  // the resolution the mycelium was grown at
  let mdpr = 1;
  type Spore = { x: number; y: number; vy: number; vx: number; r: number; c: string; ph: number; sp: number };
  type Mist = { x: number; y: number; r: number; v: number; a: number };
  type Fly = { x: number; y: number; hx: number; hy: number; ph: number; w: number; c: string };
  type Leaf = { x: number; y: number; vy: number; rot: number; vr: number; s: number; sway: number };
  let spores: Spore[] = [];
  let mists: Mist[] = [];
  let flies: Fly[] = [];
  let leaves: Leaf[] = [];
  let myc: HTMLCanvasElement | null = null;
  let scrollY = window.scrollY;
  const colours = ['111, 214, 196', '111, 214, 196', '111, 214, 196', '240, 178, 92', '240, 178, 92', '224, 112, 184'];

  const spawnSpore = (fresh = false): Spore => ({
    x: Math.random() * W,
    y: fresh ? H + 10 : Math.random() * H,
    vy: -(0.05 + Math.random() * 0.2),
    vx: (Math.random() - 0.5) * 0.12,
    r: 0.5 + Math.random() * 1.3,
    c: colours[Math.floor(Math.random() * colours.length)],
    ph: Math.random() * Math.PI * 2,
    sp: 0.4 + Math.random() * 0.9,
  });
  const spawnLeaf = (fresh = false): Leaf => ({
    x: Math.random() * W,
    y: fresh ? -20 : Math.random() * H,
    vy: 0.18 + Math.random() * 0.25,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.02,
    s: 0.7 + Math.random() * 0.8,
    sway: Math.random() * Math.PI * 2,
  });

  // a faint mycelium along the bottom edge, drawn once and breathed with alpha
  const growMycelium = () => {
    myc = document.createElement('canvas');
    mdpr = dpr;
    const h = Math.min(220, H * 0.28);
    myc.width = W * dpr;
    myc.height = h * dpr;
    const m = myc.getContext('2d')!;
    m.scale(dpr, dpr);
    m.lineCap = 'round';
    let seed = 11;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
      const steps = Math.max(4, Math.round(len / 8));
      m.beginPath();
      m.moveTo(x, y);
      for (let i = 0; i < steps; i++) {
        ang += (rnd() - 0.5) * 0.5;
        x += Math.cos(ang) * 8;
        y += Math.sin(ang) * 8;
        m.lineTo(x, y);
      }
      m.lineWidth = w;
      m.stroke();
      if (depth > 0) {
        const n = 1 + Math.floor(rnd() * 2);
        for (let k = 0; k < n; k++) branch(x, y, ang + (rnd() - 0.5) * 1.6, len * 0.6, w * 0.6, depth - 1);
      }
    };
    m.strokeStyle = 'rgba(111, 214, 196, 0.55)';
    m.shadowColor = 'rgba(111, 214, 196, 0.8)';
    m.shadowBlur = 6;
    for (let x = 20; x < W; x += 60 + rnd() * 120) branch(x, h + 4, -Math.PI / 2 + (rnd() - 0.5) * 1.2, 40 + rnd() * 90, 1.1, 3);
  };

  const populate = () => {
    spores = Array.from({ length: Math.round((W * H) / 26000) }, () => spawnSpore());
    mists = Array.from({ length: 6 }, (_, i) => ({ x: Math.random() * W, y: H * (0.55 + (i / 6) * 0.6), r: 240 + Math.random() * 260, v: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.08), a: 0.03 + Math.random() * 0.03 }));
    flies = Array.from({ length: Math.round((W * H) / 52000) }, () => {
      const x = Math.random() * W;
      const y = H * (0.15 + Math.random() * 0.8);
      return { x, y, hx: x, hy: y, ph: Math.random(), w: 0.22 + Math.random() * 0.1, c: Math.random() < 0.8 ? '200, 240, 170' : '240, 200, 120' };
    });
    leaves = Array.from({ length: Math.max(4, Math.round(W / 260)) }, () => spawnLeaf());
    growMycelium();
  };

  // every so often a wave of light crosses the screen and every firefly it passes flashes at once
  let wave: { x: number; dir: number; until: number } | null = null;
  let nextWave = performance.now() + 6000;

  const leafPath = (s: number) => {
    ctx.beginPath();
    ctx.moveTo(0, -9 * s);
    ctx.bezierCurveTo(6 * s, -5 * s, 6 * s, 4 * s, 0, 9 * s);
    ctx.bezierCurveTo(-6 * s, 4 * s, -6 * s, -5 * s, 0, -9 * s);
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

    // the mycelium breathes along the bottom
    // the mycelium stays out of the hero: it fades in only once the first screen has scrolled away
    const below = Math.min(1, Math.max(0, (sy - H * 0.6) / (H * 0.5)));
    if (myc && below > 0) {
      ctx.globalAlpha = (0.18 + 0.12 * Math.sin(t * 0.5)) * below;
      ctx.drawImage(myc, 0, H - myc.height / mdpr, W, myc.height / mdpr);
      ctx.globalAlpha = 1;
    }

    // mist lies low and drifts both ways
    for (const m of mists) {
      m.x += m.v * dt;
      if (m.x - m.r * 1.8 > W) m.x = -m.r * 1.8;
      if (m.x + m.r * 1.8 < 0) m.x = W + m.r * 1.8;
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, `rgba(150, 190, 175, ${m.a})`);
      g.addColorStop(1, 'rgba(150, 190, 175, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.r * 1.9, m.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // dark leaves falling and turning, catching a little teal on the edge
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      l.y += l.vy * dt - dScroll * 0.05;
      l.sway += 0.012 * dt;
      l.x += Math.sin(l.sway) * 0.35;
      l.rot += l.vr * dt + Math.cos(l.sway) * 0.004;
      if (l.y > H + 30) {
        leaves[i] = spawnLeaf(true);
        continue;
      }
      if (l.y < -40) l.y = H + 20;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(l.sway * 1.3)));
      leafPath(l.s);
      ctx.fillStyle = 'rgba(28, 46, 32, 0.75)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(111, 214, 196, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }

    // spores rise, sway and breathe
    for (let i = 0; i < spores.length; i++) {
      const s = spores[i];
      s.x += s.vx * dt + Math.sin(t * 0.6 + s.ph) * 0.1;
      s.y += s.vy * dt - dScroll * 0.12;
      if (s.y < -10) {
        spores[i] = spawnSpore(true);
        continue;
      }
      if (s.y > H + 20) s.y -= H + 20;
      const a = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = `rgba(${s.c}, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // fireflies: each on its own beat, until a wave passes and sets them all to the same one
    if (!wave && now > nextWave) wave = { x: 0, dir: Math.random() < 0.5 ? 1 : -1, until: now + 3200 };
    let front = -1;
    if (wave) {
      const k = 1 - (wave.until - now) / 3200;
      front = wave.dir > 0 ? k * (W + 200) - 100 : W + 100 - k * (W + 200);
      if (now > wave.until) {
        wave = null;
        nextWave = now + 11000 + Math.random() * 8000;
      }
    }
    ctx.shadowBlur = 10;
    for (const f of flies) {
      f.ph += (f.w / 60) * dt;
      if (front >= 0 && Math.abs(f.x - front) < 14) f.ph = 0;
      if (f.ph > 1) f.ph -= 1;
      f.x = f.hx + Math.sin(t * 0.3 + f.hy) * 18;
      f.y = f.hy + Math.cos(t * 0.25 + f.hx) * 12 - (sy * 0.04) % H;
      const yy = ((f.y % H) + H) % H;
      // a quick flash and a slow fade, then dark
      const p = f.ph;
      const glow = p < 0.08 ? p / 0.08 : p < 0.45 ? 1 - (p - 0.08) / 0.37 : 0;
      if (glow <= 0.02) continue;
      ctx.fillStyle = `rgba(${f.c}, ${0.85 * glow})`;
      ctx.shadowColor = `rgba(${f.c}, ${glow})`;
      ctx.beginPath();
      ctx.arc(f.x, yy, 1.4 + glow * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  };

  backdrop(canvas, {
    size: (w, h, d) => {
      W = w;
      H = h;
      dpr = d;
    },
    populate,
    frame,
  });
}
