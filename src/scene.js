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
  const targetW = w * (small() ? 0.9 : 0.78);
  const s = targetW / W;
  const yOff = small() ? h * 0.12 : h * 0.1;
  const a = new Float32Array(n * 3);
  const cnt = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const k = (Math.random() * cnt) | 0;
    a.set([(pts[k * 2] - W / 2) * s + rand(-0.02, 0.02), -(pts[k * 2 + 1] - H / 2) * s + yOff + rand(-0.02, 0.02), rand(-0.25, 0.25)], i * 3);
  }
  return a;
}

function sphere(n) {
  const { w } = viewSize();
  const R = small() ? 2.1 : 2.7;
  const cx = small() ? 0 : (RTL ? -1 : 1) * w * 0.24;
  const cy = small() ? 1.2 : 0;
  const a = new Float32Array(n * 3);
  const ga = Math.PI * (3 - Math.sqrt(5));
  // 70% on the surface (people), 30% along arcs between hubs (links)
  const hubs = Array.from({ length: 18 }, () => {
    const v = new Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(R);
    return v;
  });
  for (let i = 0; i < n; i++) {
    let x, y, z;
    if (i < n * 0.7) {
      const yy = 1 - (i / (n * 0.7 - 1)) * 2, r = Math.sqrt(1 - yy * yy), th = ga * i;
      x = Math.cos(th) * r * R; y = yy * R; z = Math.sin(th) * r * R;
    } else {
      const A = hubs[(Math.random() * hubs.length) | 0], B = hubs[(Math.random() * hubs.length) | 0];
      const t = Math.random();
      const v = new Vector3().lerpVectors(A, B, t);
      v.normalize().multiplyScalar(R * (1 + 0.25 * Math.sin(t * Math.PI)));
      x = v.x; y = v.y; z = v.z;
    }
    a.set([x + cx, y + cy, z], i * 3);
  }
  return a;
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

function galaxy(n) {
  const { w } = viewSize();
  const cx = small() ? 0 : (RTL ? -1 : 1) * w * 0.26;
  const a = new Float32Array(n * 3);
  const arms = 3, R = small() ? 2.6 : 3.4;
  const tilt = 1.05;
  for (let i = 0; i < n; i++) {
    const r = Math.pow(Math.random(), 1.6) * R;
    const arm = (i % arms) / arms * Math.PI * 2;
    const ang = arm + r * 1.4 + rand(-0.35, 0.35) * (1.2 - r / R);
    let x = Math.cos(ang) * r, z = Math.sin(ang) * r, y = rand(-0.12, 0.12) * (1.4 - r / R);
    const yy = y * Math.cos(tilt) - z * Math.sin(tilt), zz = y * Math.sin(tilt) + z * Math.cos(tilt);
    a.set([x + cx, yy + 0.2, zz], i * 3);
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
    uA: { value: new Color('#60a5fa') }, uB: { value: new Color('#a78bfa') }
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
      if(i<0.5) return p0; if(i<1.5) return p1; if(i<2.5) return rotY(p2, uC2, uTime*0.18);
      if(i<3.5) return p3; if(i<4.5) return p4; return rotY(p5, uC5, uTime*0.12);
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
  [scatter, nameShape, sphere, bars, wave, galaxy].forEach((fn, i) => geo.setAttribute('p' + i, new BufferAttribute(fn(N), 3)));
  material.uniforms.uSpan.value = viewSize().w;
  const { w } = viewSize();
  material.uniforms.uC2.value.set(small() ? 0 : (RTL ? -1 : 1) * w * 0.24, small() ? 1.2 : 0, 0);
  material.uniforms.uC5.value.set(small() ? 0 : (RTL ? -1 : 1) * w * 0.26, 0.2, 0);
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
