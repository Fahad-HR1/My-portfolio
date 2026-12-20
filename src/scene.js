// Particle scene: one cloud of points that morphs between shapes as the page scrolls.
// Shapes: 0 scattered, 1 the name, 2 a network sphere (people), 3 a bar chart (data),
// 4 a wave field (work), 5 a spiral galaxy (contact).
// The page script drives window.__pState = { progress: 0..5, alpha: 0..1 }.
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute,
  ShaderMaterial, Points, AdditiveBlending, Vector2, Vector3, Color
} from 'three';

const state = window.__pState || (window.__pState = { progress: 0, alpha: 1 });
const canvas = document.getElementById('gl');
const RTL = document.documentElement.dir === 'rtl';
const isAr = document.documentElement.lang === 'ar';

let renderer;
try {
  renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-gl');
  throw e;
}
document.documentElement.classList.add('has-gl');
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));

const scene = new Scene();
const camera = new PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(0, 0, 10);

const small = () => innerWidth < 760;
let N = small() ? 9000 : 22000;

function viewSize() {
  const h = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
  return { w: h * camera.aspect, h };
}
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- shapes ---------- */
function scatter(n) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 6 + Math.random() * 10, t = Math.random() * Math.PI * 2, p = Math.acos(rand(-1, 1));
    a.set([r * Math.sin(p) * Math.cos(t), r * Math.sin(p) * Math.sin(t), r * Math.cos(p) - 4], i * 3);
  }
  return a;
}

function nameShape(n) {
  const { w, h } = viewSize();
  const c = document.createElement('canvas');
  const W = 1600, H = 900; c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = isAr ? ['فهد', 'المالكي'] : ['FAHAD', 'ALMALKI'];
  const fam = isAr ? '"Tajawal"' : '"Inter"';
  let size = 380;
  g.font = `900 ${size}px ${fam}`;
  const widest = Math.max(...lines.map(l => g.measureText(l).width));
  size = Math.min(size, size * (W * 0.94) / widest);
  g.font = `900 ${size}px ${fam}`;
  const lh = size * (isAr ? 1.05 : 0.92);
  lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * lh));
  const data = g.getImageData(0, 0, W, H).data;
  const pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 128) pts.push(x, y);
  const targetW = w * (small() ? 0.9 : 0.5);
  const s = targetW / W;
  const yOff = small() ? h * 0.36 : h * 0.12;
  const xOff = small() ? 0 : (RTL ? 1 : -1) * w * 0.2;
  const a = new Float32Array(n * 3);
  const cnt = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const k = (Math.random() * cnt) | 0;
    a.set([(pts[k * 2] - W / 2) * s + xOff + rand(-0.02, 0.02), -(pts[k * 2 + 1] - H / 2) * s + yOff + rand(-0.02, 0.02), rand(-0.25, 0.25)], i * 3);
  }
  return a;
}

// draw on a 2D canvas, then scatter particles on the painted pixels
function sample(n, W, H, draw, worldW, cx, cy, depth) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g, W, H);
  const d = g.getImageData(0, 0, W, H).data, pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 100) pts.push(x, y);
  const s = worldW / W, cnt = pts.length / 2, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = (Math.random() * cnt) | 0;
    a.set([(pts[k * 2] - W / 2) * s + cx + rand(-0.015, 0.015), -(pts[k * 2 + 1] - H / 2) * s + cy + rand(-0.015, 0.015), rand(-depth, depth)], i * 3);
  }
  return a;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); }

// organization chart: one lead, three functions, six teams
function orgChart(n) {
  const { w, h } = viewSize();
  const worldW = small() ? w * 0.9 : Math.min(w * 0.36, 5.6);
  const cx = small() ? 0 : (RTL ? -1 : 1) * w * 0.27, cy = small() ? h * 0.2 : 0;
  return sample(n, 1000, 760, (g, W, H) => {
    const L0 = [[500, 90]], L1 = [[180, 360], [500, 360], [820, 360]];
    const L2 = [[90, 640], [270, 640], [410, 640], [590, 640], [730, 640], [910, 640]];
    g.lineWidth = 7;
    const link = (p, kids) => { const my = (p[1] + kids[0][1]) / 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], my);
      kids.forEach(k => { g.moveTo(p[0], my); g.lineTo(k[0], my); g.lineTo(k[0], k[1]); }); g.stroke(); };
    link(L0[0], L1); L1.forEach((p, i) => link(p, [L2[i * 2], L2[i * 2 + 1]]));
    const box = (p, bw, bh) => { g.clearRect(p[0] - bw / 2, p[1] - bh / 2, bw, bh); rr(g, p[0], p[1], bw, bh, 22); g.lineWidth = 9; g.stroke();
      g.beginPath(); g.arc(p[0] - bw / 2 + bh / 2, p[1], bh * 0.2, 0, 7); g.fill();
      g.lineWidth = 8; g.beginPath(); g.moveTo(p[0] - bw / 2 + bh * 0.95, p[1] - bh * 0.12); g.lineTo(p[0] + bw / 2 - 24, p[1] - bh * 0.12);
      g.moveTo(p[0] - bw / 2 + bh * 0.95, p[1] + bh * 0.16); g.lineTo(p[0] + bw * 0.12, p[1] + bh * 0.16); g.stroke(); };
    L0.forEach(p => box(p, 300, 120)); L1.forEach(p => box(p, 250, 104)); L2.forEach(p => box(p, 150, 84));
  }, worldW, cx, cy, 0.12);
}

// people: a team standing together
function people(n) {
  const { w, h } = viewSize();
  const worldW = small() ? w * 0.8 : Math.min(w * 0.27, 4.2);
  const cx = small() ? 0 : (RTL ? -1 : 1) * w * 0.32, cy = small() ? h * 0.24 : h * 0.2;
  return sample(n, 1000, 700, (g, W, H) => {
    const person = (x, y, s) => { g.beginPath(); g.arc(x, y, 46 * s, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x - 92 * s, y + 250 * s); g.bezierCurveTo(x - 92 * s, y + 60 * s, x + 92 * s, y + 60 * s, x + 92 * s, y + 250 * s); g.closePath(); g.fill(); };
    [[140, 330, .8], [860, 330, .8]].forEach(p => person(...p));
    g.globalCompositeOperation = 'destination-out'; [[310, 290, 1.06], [690, 290, 1.06]].forEach(p => person(p[0], p[1], p[2] * 1.12));
    g.globalCompositeOperation = 'source-over'; [[310, 290, 1], [690, 290, 1]].forEach(p => person(...p));
    g.globalCompositeOperation = 'destination-out'; person(500, 240, 1.38);
    g.globalCompositeOperation = 'source-over'; person(500, 240, 1.25);
    g.lineWidth = 5; g.beginPath(); g.arc(500, 300, 430, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    [[115, 110], [300, 0], [500, -40], [700, 0], [885, 110]].forEach(p => { g.beginPath(); g.arc(p[0], p[1] + 75, 12, 0, 7); g.fill(); });
  }, worldW, cx, cy, 0.15);
}

function bars(n) {
  const { w, h } = viewSize();
  const heights = [0.35, 0.5, 0.42, 0.66, 0.58, 0.8, 1.0];
  const count = heights.length;
  const span = Math.min(w * 0.7, 9);
  const bw = (span / count) * 0.55;
  const maxH = h * 0.5;
  const base = -h * 0.12;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const b = i % count;
    const bx = -span / 2 + (b + 0.5) * (span / count);
    const hh = heights[b] * maxH;
    // points on the faces of a box, so each bar reads as a solid column
    const face = Math.random();
    let x = rand(-bw / 2, bw / 2), y = rand(0, hh), z = rand(-bw / 2, bw / 2);
    if (face < 0.4) z = Math.random() < 0.5 ? -bw / 2 : bw / 2;
    else if (face < 0.8) x = Math.random() < 0.5 ? -bw / 2 : bw / 2;
    else if (face < 0.9) y = hh;
    a.set([bx + x, base + y, z], i * 3);
  }
  return a;
}

function wave(n) {
  const { w, h } = viewSize();
  const cols = Math.round(Math.sqrt(n * 2.2)), rows = Math.ceil(n / cols);
  const W = w * 1.6, D = 14;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = (i / cols) | 0;
    const x = (c / (cols - 1) - 0.5) * W;
    const z = -(r / rows) * D + 3;
    const y = -h * 0.32 + Math.sin(x * 0.6) * 0.35 + Math.cos(z * 0.7 + x * 0.2) * 0.35;
    a.set([x, y, z], i * 3);
  }
  return a;
}

/* ---------- geometry + material ---------- */
const geo = new BufferGeometry();
const material = new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending,
  uniforms: {
    uProg: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 1 },
    uMouse: { value: new Vector3(99, 99, 0) }, uSize: { value: small() ? 3.0 : 3.1 },
    uPR: { value: renderer.getPixelRatio() }, uSpan: { value: 10 },
    uC2: { value: new Vector3() }, uC5: { value: new Vector3() },
    uA: { value: new Color('#b07f3c') }, uB: { value: new Color('#f3dfb3') }
  },
  vertexShader: /* glsl */`
    attribute vec3 p0; attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4; attribute vec3 p5;
    attribute float rnd;
    uniform float uProg, uTime, uSize, uPR, uSpan;
    uniform vec3 uMouse, uA, uB;
    varying vec3 vCol; varying float vA;
    uniform vec3 uC2, uC5;
    vec3 rotY(vec3 p, vec3 c, float ang){
      vec3 q = p - c; float cs = cos(ang), sn = sin(ang);
      return c + vec3(cs*q.x + sn*q.z, q.y, -sn*q.x + cs*q.z);
    }
    vec3 shapeAt(float i){
      if(i<0.5) return p0; if(i<1.5) return p1; if(i<2.5) return rotY(p2, uC2, sin(uTime*0.4)*0.22);
      if(i<3.5) return p3; if(i<4.5) return p4; return rotY(p5, uC5, sin(uTime*0.35)*0.2);
    }
    void main(){
      float f = clamp(uProg, 0., 5.);
      float a = min(floor(f), 4.);
      float t = f - a;
      float st = smoothstep(rnd*0.35, rnd*0.35+0.65, t);
      vec3 A = shapeAt(a), B = shapeAt(a+1.);
      vec3 pos = mix(A, B, st);
      // swirl outward mid-morph
      float mid = sin(st*3.14159);
      pos += normalize(pos + vec3(0.001)) * mid * (0.4 + rnd*1.2);
      pos.xz = mat2(cos(mid*0.6*rnd), -sin(mid*0.6*rnd), sin(mid*0.6*rnd), cos(mid*0.6*rnd)) * pos.xz;
      // breathing
      pos += 0.035 * vec3(sin(uTime*1.3 + rnd*40.), cos(uTime*1.1 + rnd*31.), sin(uTime*0.9 + rnd*23.));
      // wave field keeps flowing
      float wv = smoothstep(3.0, 4.0, f) * (1.0 - smoothstep(4.0, 5.0, f));
      pos.y += wv * 0.25 * sin(pos.x*0.8 + uTime*1.2) * cos(pos.z*0.6 + uTime*0.8);
      // mouse pushes particles away
      vec2 d = pos.xy - uMouse.xy;
      float l = length(d);
      float push = smoothstep(1.4, 0.0, l);
      pos.xy += normalize(d + vec2(0.0001)) * push * 0.9;
      pos.z += push * 0.6;
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * uPR * (0.55 + rnd*0.9) * (10.0 / -mv.z) * (1.0 + push*1.2);
      float g = clamp(pos.x / uSpan + 0.5 + (rnd-0.5)*0.25, 0., 1.);
      vCol = mix(uA, uB, g);
      if(rnd > 0.975) vCol = mix(vCol, vec3(1.0), 0.7);
      vA = (0.75 + rnd*0.5) * (1.0 + push*0.6);
    }`,
  fragmentShader: /* glsl */`
    uniform float uAlpha;
    varying vec3 vCol; varying float vA;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float s = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vCol, s * vA * uAlpha);
    }`
});
const points = new Points(geo, material);
points.frustumCulled = false;
scene.add(points);

function build() {
  const r = new Float32Array(N);
  for (let i = 0; i < N; i++) r[i] = Math.random();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('rnd', new BufferAttribute(r, 1));
  [scatter, nameShape, orgChart, bars, wave, people].forEach((fn, i) => geo.setAttribute('p' + i, new BufferAttribute(fn(N), 3)));
  material.uniforms.uSpan.value = viewSize().w;
  const { w } = viewSize();
  material.uniforms.uC2.value.set(small() ? 0 : (RTL ? -1 : 1) * w * 0.27, 0, 0);
  material.uniforms.uC5.value.set(small() ? 0 : (RTL ? -1 : 1) * w * 0.32, 0, 0);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

/* ---------- mouse ---------- */
const ndc = new Vector2(9, 9), target = new Vector3(99, 99, 0), tmp = new Vector3();
let rx = 0, ry = 0;
addEventListener('pointermove', e => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  tmp.set(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
  const t = -camera.position.z / tmp.z;
  target.copy(camera.position).addScaledVector(tmp, t);
}, { passive: true });
document.addEventListener('pointerleave', () => { target.set(99, 99, 0); ndc.set(0, 0) });

/* ---------- start ---------- */
const fontReady = document.fonts ? Promise.all([
  document.fonts.load(`900 200px ${isAr ? '"Tajawal"' : '"Inter"'}`)
]).catch(() => {}) : Promise.resolve();

fontReady.then(() => {
  resize(); build();
  let lastW = innerWidth, to;
  addEventListener('resize', () => {
    resize();
    clearTimeout(to);
    to = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 80) { lastW = innerWidth; N = small() ? 9000 : 22000; build(); } else { material.uniforms.uSpan.value = viewSize().w; } }, 200);
  });
  const t0 = performance.now();
  const mouse = material.uniforms.uMouse.value;
  (function frame(now) {
    const u = material.uniforms;
    u.uTime.value = (now - t0) / 1000;
    u.uProg.value = state.progress;
    u.uAlpha.value = state.alpha;
    mouse.lerp(target, 0.12);
    rx += (ndc.y * 0.12 - rx) * 0.05; ry += (ndc.x * 0.22 - ry) * 0.05;
    points.rotation.x = -rx; points.rotation.y = ry;
    if (state.alpha > 0.01) renderer.render(scene, camera);
    else renderer.clear();
    requestAnimationFrame(frame);
  })(t0);
  window.dispatchEvent(new Event('particles:ready'));
});
