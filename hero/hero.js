// hero.js: the "cortex of fibres" for the first screen of the personal site.
//
//   import { mountHero } from './hero.js';
//   const h = await mountHero(containerEl, { meshBase: './cortex/', reduced: false });
//   h.highlightNetworks(['Visual', 'Default']);   // light fibres that start in these Schaefer networks, dim the rest
//   h.highlightNetworks([]);                       // reset
//
// Both hemispheres of the fsaverage6 inflated cortex are drawn as dark glass; over them lie about 24,000 fibres
// (streamlines precomputed by build_fibres.mjs, stored in fibres.bin.gz). Every fibre is an instanced, camera facing
// strip; colour is the diffusion tractography convention (red left-right, green front-back, blue up-down), the pulses
// that run along the fibres are computed in the vertex shader from one time uniform.
import * as THREE from 'three';

export const NETWORKS = ['Visual', 'Somatomotor', 'Dorsal attention', 'Ventral attention', 'Limbic', 'Control', 'Default'];
const ALIAS = {
  visual: 0, vis: 0, somatomotor: 1, sommot: 1, motor: 1, somatosensory: 1, dorsalattention: 2, dorsattn: 2, dan: 2, attention: 2,
  ventralattention: 3, ventattn: 3, van: 3, salience: 3, salienceventralattention: 3, limbic: 4,
  control: 5, frontoparietal: 5, fpn: 5, cont: 5, executive: 5, default: 6, defaultmode: 6, dmn: 6,
};
const resolveNetwork = (x) => {
  if (typeof x === 'number') return x >= 0 && x < 7 ? x : -1;
  const k = String(x).toLowerCase().replace(/[^a-z]/g, '');
  return k in ALIAS ? ALIAS[k] : -1;
};

const HERE = new URL('.', import.meta.url);
const GAP = 9;                // mm between the medial walls; must match build_fibres.mjs
const DEFAULTS = {
  meshBase: './cortex/',
  fibres: new URL('fibres.bin.gz', HERE).href,
  poster: new URL('poster.webp', HERE).href,
  reduced: null,            // null: follow prefers-reduced-motion
  quality: 'auto',          // 'auto' | 'high' | 'mid' | 'low'
  anchor: null,             // { x, y, ppm } overrides the automatic composition (fractions of the container, pixels per mm)
  view: { yaw: 0.3, pitch: 0.26 },
  idleSpeed: 0.036,         // rad/s of slow orbit
  turn: true,               // highlightNetworks() eases the brain around to face the lit regions
  onReady: null,
};

// ------------------------------------------------------------------ shaders
const FIBRE_VERT = /* glsl */`
precision highp float;
attribute vec2 corner;            // x: 0 start / 1 end of the segment, y: -1 / +1 across
attribute vec4 aP0;               // xyz, packed (fibre length*4)*2048 + arc length*16
attribute vec4 aP1;
attribute vec4 aB;                // network, brightness, width, phase (0..255)

uniform float uTime;
uniform float uT0;                // time the reveal starts
uniform vec2  uView;              // css px
uniform vec2  uPtr;               // css px, y up
uniform float uPtrAmt;
uniform float uPtrR;
uniform float uSigma;             // core sigma in css px
uniform float uGain;
uniform float uHL[8];
uniform float uHLany;
uniform float uD;                 // camera distance to the target
uniform float uCull;              // 1: drop far side fibres
uniform vec3  uHemiC;             // |cx|, cy, cz
uniform vec3  uHemiK;             // 1 / radius^2

varying vec3  vCol;
varying float vSide;
varying float vInt;
varying float vSig;

const vec3 CX = vec3(1.000, 0.302, 0.369);   // --dti-x
const vec3 CY = vec3(0.239, 0.863, 0.518);   // --dti-y
const vec3 CZ = vec3(0.302, 0.553, 1.000);   // --dti-z

void main() {
  float side = corner.y;
  float endSel = corner.x;
  float L40 = floor(aP0.w / 2048.0);
  float s0 = aP0.w - L40 * 2048.0;
  float L41 = floor(aP1.w / 2048.0);
  float s1 = aP1.w - L41 * 2048.0;
  if (s1 <= s0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); vSide = 0.0; vInt = 0.0; vSig = 1.0; return; }

  vec3 p = mix(aP0.xyz, aP1.xyz, endSel);
  float s = mix(s0, s1, endSel) * 0.0625;
  float L = L40 * 0.25;

  // approximate outward normal (hemispheres are blobby ellipsoids) -> facing term, back side culling.
  // Everything that decides whether a segment is drawn must be the same for both of its ends (use the segment start).
  vec3 hc = vec3(sign(aP0.x) * uHemiC.x, uHemiC.y, uHemiC.z);
  vec3 nA = normalize((aP0.xyz - hc) * uHemiK);
  vec3 toCam = cameraPosition - aP0.xyz;
  float dist = length(toCam);
  float fac = dot(nA, toCam / dist);
  if (uCull > 0.5 && fac < -0.32) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); vSide = 0.0; vInt = 0.0; vSig = 1.0; return; }

  vec4 c0 = projectionMatrix * modelViewMatrix * vec4(aP0.xyz, 1.0);
  vec4 c1 = projectionMatrix * modelViewMatrix * vec4(aP1.xyz, 1.0);
  vec4 clip = mix(c0, c1, endSel);
  vec2 d = (c1.xy / c1.w - c0.xy / c0.w) * uView * 0.5;
  float dl = length(d);
  vec2 dir = dl > 1e-5 ? d / dl : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);

  float net = aB.x;
  float bright = aB.y / 255.0;
  float rw = aB.z / 255.0;
  float ph = aB.w / 255.0;

  // width: thinner far away, with a little per fibre variety
  float dsc = clamp(pow(uD / dist, 1.15), 0.68, 1.5);
  float sig = uSigma * (0.78 + 0.5 * rw) * dsc;
  vec2 off = perp * side * (3.6 * sig) / (uView * 0.5);
  gl_Position = vec4(clip.xy + off * clip.w, clip.z, clip.w);
  vSide = side;
  vSig = sig;

  // colour by direction: diffusion tractography convention, tokens --dti-x/y/z
  vec3 dw = normalize(aP1.xyz - aP0.xyz);
  vec3 a = abs(dw);
  float m = max(a.x, max(a.y, a.z));
  vec3 w = pow(a / m, vec3(3.2));
  vec3 col = w.x * CX + w.y * CY + w.z * CZ;
  col /= max(col.r, max(col.g, col.b));
  float lum = dot(col, vec3(0.3, 0.59, 0.11));

  // pointer proximity (screen space)
  vec2 sp = (clip.xy / clip.w * 0.5 + 0.5) * uView;
  float dp = length(sp - uPtr);
  float wp = uPtrAmt * exp(-0.5 * dp * dp / (uPtrR * uPtrR));

  // pulses that travel along the fibre (from its start, towards its end)
  float spd = mix(8.5, 15.0, fract(rw * 5.31));
  float per = mix(220.0, 480.0, fract(rw * 3.17 + 0.37));
  float head = mod(ph * per + spd * uTime, per);
  float e = mod(s - head + per * 0.5, per) - per * 0.5;
  float pulse = e < 0.0 ? exp(e / 9.0) : exp(-e * e / 2.6);
  float per2 = per * 0.58;
  float head2 = mod(ph * per2 * 3.0 + spd * 3.4 * uTime, per2);
  float e2 = mod(s - head2 + per2 * 0.5, per2) - per2 * 0.5;
  float pulse2 = e2 < 0.0 ? exp(e2 / 7.5) : exp(-e2 * e2 / 3.0);

  float hl = uHL[int(net + 0.5)];
  float hlMul = mix(1.0, mix(0.13, 1.6, hl), uHLany);
  float hlPulse = mix(1.0, mix(0.4, 1.5, hl), uHLany);

  float baseI = 0.035 + 0.40 * bright;
  float pls = hlPulse * pulse * (0.8 + 0.7 * bright) + 1.6 * wp * pulse2;
  float inten = baseI * (1.0 + 1.1 * wp) + 1.05 * pls;

  // fibres grow out of their start once, then stay
  float front = (uTime - uT0 - 1.5 * fract(ph * 7.31 + rw * 3.7)) * 46.0;
  float grown = smoothstep(0.0, 4.0, front - s);
  float hd = (front - s) / 2.5;
  float spark = 1.0 + 1.6 * exp(-hd * hd);

  float ends = smoothstep(0.0, 6.0, s) * smoothstep(0.0, 6.0, L - s);
  float limb = smoothstep(-0.26, 0.2, fac);
  float dn = clamp((dist - (uD - 95.0)) / 190.0, 0.0, 1.0);
  float df = mix(1.15, 0.5, dn);

  vInt = uGain * inten * ends * limb * df * hlMul * grown * spark;
  // unlit fibres lose colour while a highlight is on
  float desat = (1.0 - hl) * uHLany * 0.7;
  vCol = mix(col, vec3(lum), desat);
  vCol = mix(vCol, vec3(1.0), clamp(pls * 0.45, 0.0, 0.5));   // the head of a pulse runs white hot
}
`;

const FIBRE_FRAG = /* glsl */`
precision highp float;
varying vec3  vCol;
varying float vSide;
varying float vInt;
varying float vSig;
void main() {
  float d = abs(vSide) * 3.6;
  float core = exp(-0.5 * d * d);
  float halo = exp(-0.5 * d * d / 2.56);
  float prof = core + 0.22 * halo;
  vec3 c = min(vCol * (vInt * prof), vec3(1.0));
  gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
}
`;

const GLASS_VERT = /* glsl */`
attribute float aSulc;
attribute float aWall;
varying vec3 vN;
varying vec3 vV;
varying float vS;
varying float vWall;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = mv.xyz;
  vS = aSulc;
  vWall = aWall;
  gl_Position = projectionMatrix * mv;
}
`;

const GLASS_FRAG = /* glsl */`
precision highp float;
uniform vec3 uBase;
uniform vec3 uRim;
varying vec3 vN;
varying vec3 vV;
varying float vS;
varying float vWall;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(-vV);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.8);
  vec3 L1 = normalize(vec3(-0.5, 0.8, 0.6));
  vec3 L2 = normalize(vec3(0.7, -0.5, 0.35));
  float diff = 0.55 * max(dot(N, L1), 0.0) + 0.45 * max(dot(N, L2), 0.0);
  vec3 H = normalize(L1 + V);
  float spec = pow(max(dot(N, H), 0.0), 70.0);
  vec3 col = uBase * (0.62 + 0.55 * vS) * (0.55 + 1.0 * diff);
  col += uRim * fres * 0.85;
  col += vec3(0.55, 0.68, 1.0) * spec * 0.22;
  col *= mix(1.0, 0.72, vWall);
  gl_FragColor = vec4(col, 1.0);
}
`;

// ------------------------------------------------------------------ data
export async function fetchBuffer(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  let ab = await r.arrayBuffer();
  const u = new Uint8Array(ab, 0, 4);
  if (u[0] === 0x1f && u[1] === 0x8b) {                       // gzip magic: unpack (some servers already do it for us)
    if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream missing');
    ab = await new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  return ab;
}

const FACE_BINS = 48;
export function decodeFibres(ab) {
  const dv = new DataView(ab);
  if (dv.getUint32(0, true) !== 0x31424946) throw new Error('not a fibre file');         // 'FIB1'
  const n = dv.getUint32(8, true), N = dv.getUint32(12, true), q = dv.getFloat32(16, true), gap = dv.getFloat32(24, true);
  let o = 32;
  const npts = new Uint8Array(ab, o, n); o += n;
  const net = new Uint8Array(ab, o, n); o += n;
  const bright = new Uint8Array(ab, o, n); o += n;
  const width = new Uint8Array(ab, o, n); o += n;
  const phase = new Uint8Array(ab, o, n); o += n;
  o += n;                                                      // family column (unused at runtime)
  o += (4 - ((6 * n) % 4)) % 4;
  const start = new Int16Array(ab, o, n * 3); o += n * 6;
  const res = new Int8Array(ab, o, (N - n) * 3);
  const F = new Float32Array(N * 4), B = new Uint8Array(N * 4), fibStart = new Uint32Array(n + 1);
  // how well each yaw bin sees each network (start points, ellipsoid normals): used to turn the brain toward a highlighted network
  const face = new Float32Array(7 * FACE_BINS), hc = gap / 2 + 41.4;
  let k = 0, r = 0;
  for (let f = 0; f < n; f++) {
    fibStart[f] = k;
    const cnt = npts[f], base = k;
    let x = start[f * 3] / 100, y = start[f * 3 + 1] / 100, z = start[f * 3 + 2] / 100, px = x, py = y, pz = z, s = 0;
    // coherent phase: neighbouring fibres pulse together, so waves of light cross the brain instead of noise
    if (net[f] < 7) {
      const cx = x < 0 ? -hc : hc, nx = (x - cx) / (46 * 46), ny = y / (110 * 110), nz = z / (74 * 74), nl = Math.hypot(nx, ny, nz) || 1;
      for (let b = 0; b < FACE_BINS; b++) { const a = -Math.PI + (b + 0.5) * 2 * Math.PI / FACE_BINS; face[net[f] * FACE_BINS + b] += Math.max(0, (-Math.cos(a) * nx + Math.sin(a) * ny) / nl); }
    }
    const coh = (x * 0.0032 + y * 0.0058 - z * 0.0021) % 1;
    const ph = (((phase[f] / 255) * 0.42 + coh) % 1 + 1) % 1;
    for (let i = 0; i < cnt; i++, k++) {
      if (i === 1) { px = x; py = y; pz = z; x += res[r++] * q; y += res[r++] * q; z += res[r++] * q; }
      else if (i >= 2) { const nx = 2 * x - px + res[r++] * q, ny = 2 * y - py + res[r++] * q, nz = 2 * z - pz + res[r++] * q; px = x; py = y; pz = z; x = nx; y = ny; z = nz; }
      if (i > 0) s += Math.hypot(x - F[(k - 1) * 4], y - F[(k - 1) * 4 + 1], z - F[(k - 1) * 4 + 2]);
      F[k * 4] = x; F[k * 4 + 1] = y; F[k * 4 + 2] = z; F[k * 4 + 3] = s;
      B[k * 4] = net[f]; B[k * 4 + 1] = bright[f]; B[k * 4 + 2] = width[f]; B[k * 4 + 3] = Math.round(ph * 255);
    }
    const L4 = Math.min(255, Math.round(s * 4));
    for (let i = 0, kk = base; i < cnt; i++, kk++) F[kk * 4 + 3] = L4 * 2048 + Math.min(2047, Math.round(F[kk * 4 + 3] * 16));
  }
  fibStart[n] = k;
  return { n, N, gap, F, B, fibStart, face };
}

async function loadMesh(base) {
  const meta = await (await fetch(base + 'mesh.json')).json();
  const buf = await (await fetch(base + 'mesh.bin')).arrayBuffer();
  return { meta, buf };
}

function buildGlass(meta, buf, gap) {
  const NV = meta.hemispheres[0].vertices, V = NV * 2;
  const pos = new Float32Array(V * 3), sulc = new Float32Array(V), wall = new Float32Array(V);
  const idx = new Uint32Array(meta.hemispheres[0].faces[1] / 2 * 2);
  let io = 0;
  meta.hemispheres.forEach((h, hi) => {
    const p = new Int16Array(buf, h.positions[0], h.vertices * 3), pc = new Uint16Array(buf, h.parcel[0], h.vertices);
    const su = new Uint8Array(buf, h.sulc[0], h.vertices), fa = new Uint16Array(buf, h.faces[0], h.faces[1] / 2);
    let mn = 1e9, mx = -1e9;
    for (let i = 0; i < h.vertices; i++) { const x = p[i * 3] * meta.scale + meta.centre[0]; mn = Math.min(mn, x); mx = Math.max(mx, x); }
    const dx = hi === 0 ? -gap / 2 - mx : gap / 2 - mn;
    for (let i = 0; i < h.vertices; i++) {
      const v = hi * NV + i;
      pos[v * 3] = p[i * 3] * meta.scale + meta.centre[0] + dx; pos[v * 3 + 1] = p[i * 3 + 1] * meta.scale + meta.centre[1]; pos[v * 3 + 2] = p[i * 3 + 2] * meta.scale + meta.centre[2];
      sulc[v] = su[i] / 255; wall[v] = pc[i] >= 1000 ? 1 : 0;
    }
    for (let i = 0; i < fa.length; i++) idx[io++] = fa[i] + hi * NV;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSulc', new THREE.BufferAttribute(sulc, 1));
  g.setAttribute('aWall', new THREE.BufferAttribute(wall, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch (_) { return false; }
}
function gpuName() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    gl && gl.getExtension('WEBGL_lose_context')?.loseContext();
    return n;
  } catch (_) { return ''; }
}
function detectTier(pref) {
  if (pref === 'high' || pref === 'mid' || pref === 'low') return pref;
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const small = Math.min(screen.width, screen.height) < 700, coarse = matchMedia('(pointer: coarse)').matches;
  const gpu = gpuName();
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) || cores <= 2 || mem <= 2 || (coarse && small)) return 'low';
  if (small || coarse || cores <= 4 || mem <= 4 || /intel(?!.*arc)|mali|adreno|powervr|videocore|apple a\d/i.test(gpu)) return 'mid';
  return 'high';
}
const TIERS = {
  high: { fibres: 1.0, dpr: 2, msaa: true, gain: 1.0 },
  mid: { fibres: 0.6, dpr: 1.5, msaa: false, gain: 1.12 },
  low: { fibres: 0.3, dpr: 1.5, msaa: false, gain: 1.3 },
};

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ------------------------------------------------------------------ mount
export async function mountHero(container, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const reduced = o.reduced === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : !!o.reduced;
  container.classList.add('hero-art');
  const readyCbs = [];
  let isReady = false, resolveReady;
  const readyPromise = new Promise((r) => { resolveReady = r; });
  const handle = {
    fallback: false, networks: NETWORKS.slice(), tier: 'high',
    ready: readyPromise,
    onReady(cb) { if (isReady) { cb(handle); } else readyCbs.push(cb); return readyPromise; },
    highlightNetworks() {}, setTime() {}, play() {}, setView() {}, setPointer() {}, resize() {}, dispose() {},
  };
  if (typeof o.onReady === 'function') readyCbs.push(o.onReady);
  const markReady = () => { isReady = true; container.classList.add('hero-ready'); resolveReady(handle); readyCbs.splice(0).forEach((cb) => cb(handle)); };

  const showPoster = () => {
    handle.fallback = true;
    container.classList.add('hero-fallback');
    const img = new Image();
    img.className = 'hero-poster'; img.alt = 'Fibres traced over both hemispheres of the cortex, coloured by direction'; img.decoding = 'async';
    img.onload = () => container.classList.add('hero-ready');
    img.src = o.poster; container.prepend(img);
    handle.dispose = () => img.remove();
    markReady();
    return handle;
  };

  // ---- renderer (falls back to the poster when WebGL is not available)
  if (!hasWebGL()) return showPoster();
  const tier = detectTier(o.quality), T = TIERS[tier]; handle.tier = tier;
  let renderer;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Both hemispheres of the cortex woven from about twenty-four thousand fibres, coloured by direction. Drag to rotate.');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: T.msaa, alpha: true, powerPreference: 'high-performance', premultipliedAlpha: true });
  } catch (e) { return showPoster(); }
  if (!renderer.getContext()) return showPoster();
  renderer.setClearColor(0x000000, 0);
  container.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 120, 1200);
  camera.up.set(0, 0, 1);
  const target = new THREE.Vector3(0, 0, 0);

  // ---- state
  let cw = 1, ch = 1, dpr = 1, dprCap = T.dpr, fibreFrac = T.fibres, level = 0;
  let time = 0, manual = false, revealT0 = reduced ? -100 : 0, revealArmed = !reduced;
  let yaw = o.view.yaw, pitch = o.view.pitch, userYaw = 0, userPitch = 0, idleAngle = 0, idleMult = 1, lastTouch = -10;
  let velYaw = 0, velPitch = 0, dragging = false;
  let ptrAmt = 0, ptrTarget = 0, ptrX = -1e4, ptrY = -1e4, ptrForced = false;
  let visible = true, raf = 0, last = 0, disposed = false, dirty = true;
  const turn = { from: 0, to: 0, t0: -10, dur: 1.3 };
  const turnOff = () => turn.from + (turn.to - turn.from) * ease((time - turn.t0) / turn.dur);
  const hl = { from: new Float32Array(8), to: new Float32Array(8), anyFrom: 0, anyTo: 0, t0: -10, dur: reduced ? 0 : 0.3 };

  // ---- materials and meshes (built when the data has arrived)
  const fibreUniforms = {
    uTime: { value: 0 }, uT0: { value: reduced ? -100 : 1e5 }, uView: { value: new THREE.Vector2(1, 1) }, uPtr: { value: new THREE.Vector2(-1e4, -1e4) },
    uPtrAmt: { value: 0 }, uPtrR: { value: 120 }, uSigma: { value: 0.55 }, uGain: { value: T.gain }, uHL: { value: new Float32Array(8) }, uHLany: { value: 0 },
    uD: { value: 500 }, uCull: { value: 1 }, uHemiC: { value: new THREE.Vector3(44, 0, 0) }, uHemiK: { value: new THREE.Vector3(1 / (46 * 46), 1 / (110 * 110), 1 / (74 * 74)) },
  };
  const fibreMat = new THREE.ShaderMaterial({
    vertexShader: FIBRE_VERT, fragmentShader: FIBRE_FRAG, uniforms: fibreUniforms, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const glassMat = new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
    uniforms: { uBase: { value: new THREE.Color(0.044, 0.075, 0.150) }, uRim: { value: new THREE.Color(0.22, 0.34, 0.70) } },
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
  });
  let glassMesh = null, fibreMesh = null, fibreGeo = null, fibData = null;

  // ---- composition
  function layout() {
    const a = o.anchor;
    const landscape = cw / ch >= 1.1;
    const ax = a?.x ?? (landscape ? 0.735 : 0.56), ay = a?.y ?? (landscape ? 0.52 : 0.67);
    const ppm = a?.ppm ?? (landscape ? Math.min(cw * 0.0030, ch * 0.0049) : Math.min(cw * 0.0072, ch * 0.0036));
    const fov = camera.fov * Math.PI / 180;
    const D = (ch / 2) / (ppm * Math.tan(fov / 2));
    return { ax, ay, ppm, D };
  }
  let lay = layout();
  function resize() {
    const r = container.getBoundingClientRect();
    cw = Math.max(1, Math.round(r.width)); ch = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr); renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    lay = layout();
    camera.setViewOffset(cw, ch, -(lay.ax - 0.5) * cw, -(lay.ay - 0.5) * ch, cw, ch);
    fibreUniforms.uView.value.set(cw, ch);
    fibreUniforms.uD.value = lay.D;
    fibreUniforms.uPtrR.value = clamp(Math.min(cw, ch) * 0.13, 70, 150);
    fibreUniforms.uSigma.value = 0.5 + 0.12 * clamp(lay.ppm / 5, 0.6, 1.3);
    dirty = true;
  }

  function place() {
    const ya = yaw + userYaw + idleAngle + turnOff(), pa = clamp(pitch + userPitch, -1.2, 1.25);
    const cp = Math.cos(pa);
    camera.position.set(-Math.cos(ya) * cp * lay.D, Math.sin(ya) * cp * lay.D, Math.sin(pa) * lay.D);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  function render() {
    // highlight easing is a pure function of the animation clock, so captures are deterministic
    const k = ease((time - hl.t0) / Math.max(hl.dur, 1e-6));
    for (let i = 0; i < 8; i++) fibreUniforms.uHL.value[i] = hl.from[i] + (hl.to[i] - hl.from[i]) * (hl.dur === 0 ? 1 : k);
    fibreUniforms.uHLany.value = hl.anyFrom + (hl.anyTo - hl.anyFrom) * (hl.dur === 0 ? 1 : k);
    fibreUniforms.uTime.value = time;
    fibreUniforms.uPtrAmt.value = ptrAmt;
    fibreUniforms.uPtr.value.set(ptrX, ch - ptrY);
    place();
    renderer.render(scene, camera);
    dirty = false;
  }

  // ---- highlight
  function faceYaw(idx) {                   // yaw that shows most of the lit fibres, from the precomputed table
    const t = new Float32Array(FACE_BINS);
    for (const i of idx) if (i < 7) for (let b = 0; b < FACE_BINS; b++) t[b] += fibData.face[i * FACE_BINS + b];
    let best = 0, bv = -1;
    for (let b = 0; b < FACE_BINS; b++) { const v = t[(b + FACE_BINS - 1) % FACE_BINS] + 2 * t[b] + t[(b + 1) % FACE_BINS]; if (v > bv) { bv = v; best = b; } }
    return -Math.PI + (best + 0.5) * 2 * Math.PI / FACE_BINS;
  }
  handle.highlightNetworks = (names, opts) => {
    const list = (Array.isArray(names) ? names : names == null ? [] : [names]);
    const idx = new Set();
    for (const n of list) { const i = resolveNetwork(n); if (i >= 0) idx.add(i); else console.warn('hero: unknown network', n); }
    const cur = hl.dur === 0 ? 1 : ease((time - hl.t0) / hl.dur);
    for (let i = 0; i < 8; i++) hl.from[i] = hl.from[i] + (hl.to[i] - hl.from[i]) * cur;
    hl.anyFrom = hl.anyFrom + (hl.anyTo - hl.anyFrom) * cur;
    if (idx.size) { for (let i = 0; i < 8; i++) hl.to[i] = idx.has(i) ? 1 : 0; hl.anyTo = 1; }
    else { hl.anyTo = 0; }                  // keep the per network weights so the fade out is smooth
    hl.t0 = time; dirty = true;
    if (idx.size && o.turn && opts?.turn !== false && !reduced && !dragging && fibData?.face) {
      // ease the brain around so the lit regions face the viewer; it keeps drifting with the idle orbit afterwards
      const base = yaw + userYaw + idleAngle, cur = base + turnOff();
      let want = faceYaw(idx); want += Math.round((cur - want) / (2 * Math.PI)) * 2 * Math.PI;
      turn.from = turnOff(); turn.to = want - base; turn.t0 = time;
    }
    if (reduced || manual) render();
    return [...idx].map((i) => NETWORKS[i]);
  };

  // ---- interaction
  function onPointerMove(e) {
    const r = canvas.getBoundingClientRect();
    if (ptrForced) return;
    ptrX = e.clientX - r.left; ptrY = e.clientY - r.top;
    const inside = ptrX >= -20 && ptrY >= -20 && ptrX <= r.width + 20 && ptrY <= r.height + 20;
    ptrTarget = inside && (e.pointerType !== 'touch' || dragging) ? 1 : 0;
    if (dragging && e.pointerId === dragId) {
      const dx = e.clientX - lx, dy = e.clientY - ly, now = performance.now(), dt = Math.max(1, now - lt) / 1000;
      lx = e.clientX; ly = e.clientY; lt = now;
      userYaw += dx * 0.0052; userPitch += dy * 0.0042;
      velYaw = 0.6 * velYaw + 0.4 * (dx * 0.0052 / dt); velPitch = 0.6 * velPitch + 0.4 * (dy * 0.0042 / dt);
      lastTouch = time; dirty = true;
      if (reduced) render();
    }
  }
  let dragId = -1, lx = 0, ly = 0, lt = 0;
  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true; dragId = e.pointerId; lx = e.clientX; ly = e.clientY; lt = performance.now(); velYaw = velPitch = 0; lastTouch = time;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    canvas.classList.add('grabbing');
  }
  function onPointerUp(e) {
    if (!dragging || e.pointerId !== dragId) return;
    dragging = false; canvas.classList.remove('grabbing'); lastTouch = time;
    if (performance.now() - lt > 90) velYaw = velPitch = 0;
    if (e.pointerType === 'touch') ptrTarget = 0;
  }
  function onOut(e) { if (!e.relatedTarget) ptrTarget = 0; }
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  document.addEventListener('pointerout', onOut);
  canvas.addEventListener('keydown', (e) => { const s = { ArrowLeft: -0.12, ArrowRight: 0.12 }[e.key]; if (s) { userYaw += s; dirty = true; if (reduced || manual) render(); e.preventDefault(); } });
  canvas.tabIndex = 0;

  // ---- loop
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!manual) {
      time += dt;
      if (revealArmed && fibreMesh) { revealT0 = time; fibreUniforms.uT0.value = revealT0; revealArmed = false; }
      const idleOn = !dragging && time - lastTouch > 2.5;
      idleMult += ((idleOn ? 1 : 0) - idleMult) * (1 - Math.exp(-dt * (idleOn ? 0.9 : 6)));
      idleAngle += o.idleSpeed * idleMult * dt;
      if (!dragging) { userYaw += velYaw * dt; userPitch += velPitch * dt; const f = Math.exp(-dt / 0.55); velYaw *= f; velPitch *= f; }
    }
    ptrAmt += (ptrTarget - ptrAmt) * (1 - Math.exp(-dt * 7));
    render();
    governor(dt);
  }
  // keep the frame rate: after a warm up, lower resolution and fibre count if frames are slow
  let gSum = 0, gN = 0, gWarm = 0;
  function governor(dt) {
    if (manual || level >= 3) return;
    if (++gWarm < 50) return;
    gSum += dt; gN++;
    if (gN < 70) return;
    const avg = gSum / gN; gSum = 0; gN = 0; gWarm = 20;
    if (avg > 1 / 26) {
      level++;
      if (level === 1) { dprCap = Math.min(dprCap, 1.25); }
      if (level === 2) { fibreFrac = Math.min(fibreFrac, 0.55); }
      if (level === 3) { dprCap = 1; fibreFrac = Math.min(fibreFrac, 0.3); }
      applyDensity(); resize();
    }
  }
  function applyDensity() {
    if (!fibreGeo || !fibData) return;
    const k = Math.max(1, Math.round(fibData.n * fibreFrac));
    const cnt = k >= fibData.n ? fibData.N - 1 : fibData.fibStart[k];
    fibreGeo.instanceCount = cnt;
    fibreUniforms.uGain.value = T.gain * Math.pow(1 / Math.max(fibreFrac, 0.25), 0.38);
  }
  function start() { if (raf || reduced || disposed || !visible || document.hidden) return; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const io = new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) { reduced ? render() : start(); } else stop(); });
  io.observe(container);
  const onVis = () => { if (document.hidden) stop(); else if (visible) start(); };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(() => { resize(); if (reduced || manual) render(); });
  ro.observe(container);
  resize();

  // ---- API
  handle.setTime = (t) => {                 // deterministic clock for captures: orbit, pulses, reveal and transitions are all functions of t
    manual = true; stop(); time = t; idleAngle = o.idleSpeed * t; idleMult = 1; revealT0 = 0; fibreUniforms.uT0.value = 0;
    if (!ptrForced) { ptrAmt = 0; ptrTarget = 0; }
    render();
  };
  handle.play = () => { if (!manual) return; manual = false; idleMult = 1; start(); };
  handle.setView = (y, p) => { yaw = y; if (p !== undefined) pitch = p; userYaw = userPitch = 0; turn.from = turn.to = 0; dirty = true; if (manual || reduced) render(); };
  handle.setPointer = (x, y, amt = 1) => {  // drive the pointer by hand (captures); setPointer(null) gives control back to the real pointer
    if (x === null) { ptrForced = false; ptrTarget = 0; ptrAmt = 0; } else { ptrForced = true; ptrX = x; ptrY = y; ptrAmt = amt; ptrTarget = amt; }
    if (manual || reduced) render();
  };
  handle.resize = () => { resize(); if (manual || reduced) render(); };
  handle.dispose = () => {
    disposed = true; stop(); io.disconnect(); ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pointermove', onPointerMove); window.removeEventListener('pointerup', onPointerUp); window.removeEventListener('pointercancel', onPointerUp);
    document.removeEventListener('pointerout', onOut);
    canvas.remove(); glassMat.dispose(); fibreMat.dispose(); glassMesh?.geometry.dispose(); fibreGeo?.dispose(); renderer.dispose();
    container.classList.remove('hero-art', 'hero-ready');
  };
  window.__heroSetTime = handle.setTime;
  handle._dbg = { fibreMat, fibreUniforms, glassMat, scene, camera, renderer, render: () => render() };
  handle._debug = () => ({ info: JSON.parse(JSON.stringify({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles })), err: renderer.getContext().getError(), inst: fibreGeo?.instanceCount, cw, ch, dpr, D: lay.D, level, tier });

  // ---- load: the glass first (it only needs mesh.bin), then the fibres fade in when they are decoded
  const fibreP = fetchBuffer(o.fibres).then(decodeFibres);
  fibreP.catch(() => {});                                   // handled below
  try {
    const { meta, buf } = await loadMesh(o.meshBase);
    glassMesh = new THREE.Mesh(buildGlass(meta, buf, GAP), glassMat);
    glassMesh.frustumCulled = false; glassMesh.renderOrder = 0; scene.add(glassMesh);
    resize(); render();
    canvas.classList.add('on');
    if (reduced) { time = 9; idleAngle = o.idleSpeed * 9; } else start();
  } catch (err) {
    console.warn('hero: falling back to the poster', err);
    stop(); canvas.remove(); renderer.dispose();
    return showPoster();
  }
  fibreP.then((fib) => {
    if (disposed) return;
    if (Math.abs(fib.gap - GAP) > 1e-3) console.warn('hero: fibre file was built for another hemisphere gap', fib.gap);
    const stride = 4;
    const ibF = new THREE.InstancedInterleavedBuffer(fib.F, stride, 1), ibB = new THREE.InstancedInterleavedBuffer(fib.B, stride, 1);
    fibreGeo = new THREE.InstancedBufferGeometry();
    fibreGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3));
    fibreGeo.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), 2));
    fibreGeo.setIndex([0, 1, 2, 2, 1, 3]);
    fibreGeo.setAttribute('aP0', new THREE.InterleavedBufferAttribute(ibF, 4, 0, false));
    fibreGeo.setAttribute('aP1', new THREE.InterleavedBufferAttribute(ibF, 4, stride, false));
    fibreGeo.setAttribute('aB', new THREE.InterleavedBufferAttribute(ibB, 4, 0, false));
    fibreMesh = new THREE.Mesh(fibreGeo, fibreMat);
    fibreMesh.frustumCulled = false; fibreMesh.renderOrder = 1; scene.add(fibreMesh);
    fibData = fib; applyDensity();
    fibData = { n: fib.n, N: fib.N, fibStart: fib.fibStart, face: fib.face };      // let go of the CPU copies
    fib.F = null; fib.B = null;
    fibreUniforms.uHemiC.value.set(GAP / 2 + 41.4, 0, 0);
    if (manual || reduced) { if (reduced) { time = 9; idleAngle = o.idleSpeed * 9; } render(); }
    markReady();
  }).catch((err) => {
    console.warn('hero: fibres unavailable, showing the poster', err);
    if (disposed) return;
    const img = new Image(); img.className = 'hero-poster'; img.alt = ''; img.src = o.poster; container.prepend(img);
    img.onload = () => { container.classList.add('hero-ready', 'hero-fallback'); };
    markReady();
  });
  return handle;
}
