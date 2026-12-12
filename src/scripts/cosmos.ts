import { gsap, reduced, finePointer, mulberry32 } from './core';

/**
 * The void between worlds: a fixed starfield behind the whole site.
 * Three depths of stars with scroll and pointer parallax, a few bright stars with glints,
 * slow nebula clouds (CSS layer), and now and then a falling star.
 */
export function initCosmos() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-cosmos]');
  const nebula = document.querySelector<HTMLElement>('[data-nebula]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d')!;

  let W = 0;
  let H = 0;
  let dpr = 1;
  type Star = { x: number; y: number; z: number; r: number; tw: number; sp: number; hue: number; bright: boolean };
  let stars: Star[] = [];
  const FIELD = 3; // the field is three screens tall and wraps
  let fieldH = 0; // kept from the last full build, so a change of height alone does not move the stars

  const hues = [
    [255, 244, 226],
    [214, 226, 255],
    [255, 226, 190],
    [226, 214, 255],
  ];

  const fit = () => {
    W = window.innerWidth;
    // the sky is as tall as the screen with the browser's address bar hidden (CSS: 100lvh), so it stays the
    // same size while the bar slides in and out on a phone, and never leaves a dark strip under it
    H = canvas.clientHeight || window.innerHeight;
    // phones redraw the sky at a lower density: the stars are dots of light, they keep their look
    dpr = Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  const build = () => {
    fit();
    fieldH = H * FIELD;
    const rnd = mulberry32(1500);
    const count = Math.round((W * H) / 2100);
    stars = Array.from({ length: count }, () => {
      const z = Math.pow(rnd(), 2.2); // most stars are far away
      const bright = rnd() < 0.018;
      return {
        x: rnd() * W,
        y: rnd() * H * FIELD,
        z,
        r: bright ? 1.1 + rnd() * 0.9 : 0.35 + z * 1.1 + rnd() * 0.3,
        tw: rnd() * Math.PI * 2,
        sp: 0.4 + rnd() * 1.6,
        hue: Math.floor(rnd() * hues.length),
        bright,
      };
    });
  };

  let mx = 0;
  let my = 0;
  let tmx = 0;
  let tmy = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      tmx = e.clientX / W - 0.5;
      tmy = e.clientY / H - 0.5;
    },
    { passive: true },
  );

  // falling stars
  type Meteor = { x: number; y: number; vx: number; vy: number; life: number };
  let meteor: Meteor | null = null;
  let nextMeteor = 4 + Math.random() * 6;

  let t = 0;
  const draw = (dt: number) => {
    t += dt;
    mx += (tmx - mx) * 0.04;
    my += (tmy - my) * 0.04;
    const scroll = window.scrollY;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (const s of stars) {
      const par = 0.04 + s.z * 0.22;
      let y = (s.y - scroll * par - my * 18 * s.z) % fieldH;
      if (y < 0) y += fieldH;
      if (y > H + 4) continue;
      const x = s.x - mx * 26 * s.z;
      const tw = reduced ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.sp + s.tw);
      const c = hues[s.hue];
      const a = (0.25 + s.z * 0.6) * tw;
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
      if (s.bright) {
        // a bright star: soft core and a thin four-point glint
        const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 5);
        g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${(0.5 * tw).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - s.r * 5, y - s.r * 5, s.r * 10, s.r * 10);
        ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(0.35 * tw).toFixed(3)})`;
        ctx.lineWidth = 0.6;
        const L = s.r * 7 * tw;
        ctx.beginPath();
        ctx.moveTo(x - L, y);
        ctx.lineTo(x + L, y);
        ctx.moveTo(x, y - L);
        ctx.lineTo(x, y + L);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,250,240,${(0.9 * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, s.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x - s.r / 2, y - s.r / 2, s.r, s.r);
      }
    }

    if (!reduced) {
      nextMeteor -= dt;
      if (!meteor && nextMeteor <= 0) {
        const fromLeft = Math.random() < 0.5;
        meteor = {
          x: fromLeft ? Math.random() * W * 0.5 : W * 0.5 + Math.random() * W * 0.5,
          y: Math.random() * H * 0.4,
          vx: (fromLeft ? 1 : -1) * (520 + Math.random() * 300),
          vy: 160 + Math.random() * 140,
          life: 0,
        };
        nextMeteor = 9 + Math.random() * 10;
      }
      if (meteor) {
        meteor.life += dt;
        meteor.x += meteor.vx * dt;
        meteor.y += meteor.vy * dt;
        const a = Math.sin(Math.min(1, meteor.life / 0.9) * Math.PI);
        const len = 0.16;
        const g = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * len, meteor.y - meteor.vy * len);
        g.addColorStop(0, `rgba(255,240,210,${(0.8 * a).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,240,210,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(meteor.x, meteor.y);
        ctx.lineTo(meteor.x - meteor.vx * len, meteor.y - meteor.vy * len);
        ctx.stroke();
        if (meteor.life > 0.9) meteor = null;
      }
    }

    if (nebula) {
      nebula.style.transform = `translate3d(${(-mx * 30).toFixed(1)}px, ${(-scroll * 0.03 - my * 20).toFixed(1)}px, 0)`;
    }
  };

  build();
  // Phones change the height while scrolling (the address bar comes and goes): then only the canvas follows,
  // over the same field of stars (three screens tall, so a taller window is still full of them).
  // A new width, or a height past what the field covers, lays the stars out again.
  window.addEventListener('resize', () => {
    const h = canvas.clientHeight || window.innerHeight;
    if (window.innerWidth === W && h === H) return;
    if (window.innerWidth === W && h * 2 <= fieldH) fit();
    else build();
    if (reduced) draw(0); // nothing redraws a still sky by itself
  });
  if (reduced) {
    draw(0);
    return;
  }
  gsap.ticker.add((_time, dms) => draw(Math.min(dms, 50) / 1000));
}
