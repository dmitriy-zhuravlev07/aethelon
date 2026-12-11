/**
 * The sphere of Aethelon before the Break: dark stone with five Wills running through it as veins of light.
 * A single full-quad fragment shader; the canvas is exactly the sphere's bounding square.
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = (octaves: number) => `
#define OCT ${octaves}
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uEnergy;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCT; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return v;
}
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

// The five Wills, in the order they were woven
vec3 will(int i) {
  if (i == 0) return vec3(0.89, 0.58, 0.27); // Transmutation · Ossmark
  if (i == 1) return vec3(0.56, 0.81, 0.49); // Harmony · Ylmara
  if (i == 2) return vec3(0.67, 0.63, 0.89); // Bond · Twain
  if (i == 3) return vec3(0.94, 0.71, 0.75); // Memory · Revenne
  return vec3(0.50, 0.77, 0.93);             // Freedom · Altessa
}
vec3 pal(float t) {
  t = fract(t) * 5.0;
  float fi = floor(t);
  float f = smoothstep(0.15, 0.85, fract(t));
  int i = int(fi);
  int j = int(mod(fi + 1.0, 5.0));
  vec3 a = will(0), b = will(1);
  for (int k = 0; k < 5; k++) {
    if (k == i) a = will(k);
    if (k == j) b = will(k);
  }
  return mix(a, b, f);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * min(uRes.x, uRes.y));
  float r = length(uv);
  float aa = 3.0 / min(uRes.x, uRes.y);
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  vec3 n = vec3(uv, sqrt(max(0.0, 1.0 - r * r)));
  vec3 q = rotX(0.42) * rotY(uTime * 0.05) * n;

  vec3 w = vec3(fbm(q * 1.5 + uTime * 0.025), fbm(q * 1.5 + 5.2), fbm(q * 1.5 + 9.7));
  float f = fbm(q * 2.1 + w * 1.9);
  float f2 = fbm(q * 4.2 + w * 2.6 + 3.3);

  float ang = atan(q.z, q.x) / 6.2831853 + 0.5;
  vec3 c = pal(ang + (w.x - 0.5) * 0.7 + q.y * 0.12);

  float ridge = pow(1.0 - abs(f * 2.0 - 1.0), 12.0);
  float ridge2 = pow(1.0 - abs(f2 * 2.0 - 1.0), 22.0);

  vec3 stone = vec3(0.045, 0.043, 0.055) + c * 0.05 * f;
  float glow = 0.42 + 0.8 * uEnergy;
  vec3 col = stone + c * (ridge * 0.85 + ridge2 * 0.4) * glow;

  vec3 L = normalize(vec3(-0.5, 0.62, 0.62));
  float diff = max(dot(n, L), 0.0);
  col *= 0.28 + 0.95 * diff;
  col += c * 0.06 * n.z * n.z;

  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  col += vec3(1.0, 0.95, 0.86) * pow(max(dot(n, H), 0.0), 70.0) * 0.28;

  float fr = pow(1.0 - n.z, 3.2);
  col += vec3(0.95, 0.86, 0.68) * fr * (0.22 + 0.35 * diff);

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

export interface Sphere {
  canvas: HTMLCanvasElement;
  resize(cssSize: number, dpr: number): void;
  render(time: number, energy: number): void;
  ok: boolean;
}

/** `lite` (phones and tablets): one octave of noise less in every vein field, a fifth less work per pixel */
export function createSphere(canvas: HTMLCanvasElement, lite = false): Sphere {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  const api: Sphere = { canvas, ok: !!gl, resize() {}, render() {} };
  if (!gl) return api;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG(lite ? 4 : 5)));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(prog));
    api.ok = false;
    return api;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uEnergy = gl.getUniformLocation(prog, 'uEnergy');

  api.resize = (cssSize, dpr) => {
    const px = Math.max(2, Math.round(cssSize * dpr));
    canvas.width = px;
    canvas.height = px;
    gl.viewport(0, 0, px, px);
    gl.uniform2f(uRes, px, px);
  };
  api.render = (time, energy) => {
    gl.uniform1f(uTime, time);
    gl.uniform1f(uEnergy, energy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return api;
}
