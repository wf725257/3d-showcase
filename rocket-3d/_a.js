/* ============================================================================
   NEXUS AERO — 液氧煤油火箭发动机 3D 拆解可视化
   Three.js r160 · 全代码程序化建模 · 无外部模型
   ============================================================================ */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ------------------------------ 基础工具 ------------------------------ */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = (v) => clamp(v, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
const easeInOutCubic = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

/* ------------------------------ 全局状态 ------------------------------ */
const components = [];
const pickables = [];
const world = {};
const state = {
  selectedId: null,
  hoverId: null,
  running: false,
  phase: '待机',
  post: false,
  ready: false,
};
const seq = { active: false, t: 0, duration: 36 };
const cam = { anim: null };

/* ------------------------------ 渲染器 ------------------------------ */
const canvas = $('webgl');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03070e);
scene.fog = new THREE.FogExp2(0x03070e, 0.0045);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.15, 700);
camera.position.set(36, 30, 50);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 20, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.62;
controls.panSpeed = 0.7;
controls.zoomSpeed = 0.85;
controls.minDistance = 8;
controls.maxDistance = 110;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI * 0.495;
controls.screenSpacePanning = true;
controls.update();

const DEFAULT_CAM = new THREE.Vector3(36, 30, 50);
const DEFAULT_TARGET = new THREE.Vector3(0, 20, 0);

/* ------------------------------ 程序化环境贴图 ------------------------------ */
function makeEnvTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.00, '#4f86b3');
  grad.addColorStop(0.28, '#23506f');
  grad.addColorStop(0.52, '#102a42');
  grad.addColorStop(0.76, '#071523');
  grad.addColorStop(1.00, '#02050a');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);

  const glow = g.createRadialGradient(300, 90, 10, 300, 90, 260);
  glow.addColorStop(0, 'rgba(210,248,255,1)');
  glow.addColorStop(0.35, 'rgba(110,190,255,.6)');
  glow.addColorStop(1, 'rgba(10,30,60,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 1024, 512);

  const glow2 = g.createRadialGradient(780, 60, 8, 780, 60, 190);
  glow2.addColorStop(0, 'rgba(130,210,255,.75)');
  glow2.addColorStop(1, 'rgba(10,30,60,0)');
  g.fillStyle = glow2; g.fillRect(0, 0, 1024, 512);

  const warm = g.createRadialGradient(560, 330, 4, 560, 330, 120);
  warm.addColorStop(0, 'rgba(255,160,80,.55)');
  warm.addColorStop(1, 'rgba(60,20,0,0)');
  g.fillStyle = warm; g.fillRect(0, 0, 1024, 512);

  g.globalAlpha = 0.5;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? 'rgba(70,140,200,.25)' : 'rgba(20,50,80,.4)';
    g.fillRect(0, 250 + i * 14, 1024, 2);
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const pmrem = new THREE.PMREMGenerator(renderer);
const envSource = makeEnvTexture();
const envRT = pmrem.fromEquirectangular(envSource);
scene.environment = envRT.texture;
envSource.dispose();
pmrem.dispose();

/* ------------------------------ 灯光 ------------------------------ */
const hemi = new THREE.HemisphereLight(0x96cef5, 0x0c141e, 1.75);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xe2f2ff, 3.25);
keyLight.position.set(40, 58, 34);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x3f86ff, 2.05);
rimLight.position.set(-48, 26, -36);
scene.add(rimLight);

const warmLight = new THREE.DirectionalLight(0xff7a3a, 0.55);
warmLight.position.set(-16, 8, 26);
scene.add(warmLight);

const fillLight = new THREE.PointLight(0x4fc2f0, 140, 100, 1.6);
fillLight.position.set(18, 18, 34);
scene.add(fillLight);

const furnaceGlow = new THREE.PointLight(0xff5a12, 0, 46, 1.6);
furnaceGlow.position.set(-18, 7, 0);
scene.add(furnaceGlow);

const converterGlow = new THREE.PointLight(0xff7a22, 0, 40, 1.6);
converterGlow.position.set(8, 17, 2);
scene.add(converterGlow);

/* ------------------------------ 材质库 ------------------------------ */
function sm(color, metalness = 0.92, roughness = 0.4, extra = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, metalness, roughness }, extra));
}
const MAT = {
  hull: sm(0xaab6c7, 0.95, 0.32),
  hullDark: sm(0x79879a, 0.93, 0.42),
  panel: sm(0x91a0b3, 0.94, 0.37),
  steel: sm(0xc6d2e2, 1.0, 0.26),
  frame: sm(0x4d5868, 0.88, 0.46),
  dark: sm(0x303a46, 0.82, 0.55),
  deeper: sm(0x1b222b, 0.7, 0.65),
  copper: sm(0xb1734a, 0.94, 0.36),
  brass: sm(0xc39b58, 0.9, 0.32),
  rust: sm(0x714434, 0.6, 0.8),
  concrete: sm(0x4b5563, 0.12, 0.94),
  concreteDark: sm(0x333a45, 0.1, 0.96),
  refractory: sm(0x4c352a, 0.15, 0.96),
  refractoryHot: sm(0x5a2417, 0.1, 0.9, { emissive: 0x932600, emissiveIntensity: 0.35 }),
  rubber: sm(0x171c22, 0.25, 0.88),
  warning: sm(0xc9932f, 0.55, 0.55),
  white: sm(0xdde5ee, 0.5, 0.5),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x0a2233, metalness: 0.35, roughness: 0.06, transparent: true, opacity: 0.72,
    emissive: 0x1d7fa6, emissiveIntensity: 0.45, envMapIntensity: 1.1,
  }),
  deck: new THREE.MeshStandardMaterial({ color: 0x6c7a8a, metalness: 0.9, roughness: 0.46, side: THREE.DoubleSide }),
  grate: new THREE.MeshStandardMaterial({ color: 0x343d48, metalness: 0.8, roughness: 0.6, side: THREE.DoubleSide }),
  hot: new THREE.MeshStandardMaterial({ color: 0x1a0600, emissive: 0xff3c05, emissiveIntensity: 1.9, roughness: 0.55 }),
  hotBright: new THREE.MeshStandardMaterial({ color: 0x2a0a00, emissive: 0xff8a2a, emissiveIntensity: 2.8, roughness: 0.4 }),
  coreGlow: new THREE.MeshBasicMaterial({ color: 0xff7a26, transparent: true, opacity: 0.8 }),
  ledCyan: new THREE.MeshBasicMaterial({ color: 0x8ef4ff }),
  ledBlue: new THREE.MeshBasicMaterial({ color: 0x3f8fff }),
  ledWhite: new THREE.MeshBasicMaterial({ color: 0xe6fbff }),
  ledWarm: new THREE.MeshBasicMaterial({ color: 0xffb46a }),
  ledRed: new THREE.MeshBasicMaterial({ color: 0xff4a3a }),
  lineCyan: new THREE.LineBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.55 }),
};
MAT.glass.side = THREE.DoubleSide;

/* 航天发动机专用材质 */
MAT.inconel = sm(0x9aa8b8, 1.0, 0.27);
MAT.titanium = sm(0xb6c1cd, 1.0, 0.23);
MAT.nozzleSkin = sm(0x808d9c, 0.98, 0.3);
MAT.copperNozzle = sm(0x9a5c36, 0.96, 0.38);
MAT.loxPipe = sm(0x5d93b4, 0.92, 0.34);
MAT.keroPipe = sm(0xa9793f, 0.92, 0.36);
MAT.loxBand = new THREE.MeshBasicMaterial({ color: 0x8cecff });
MAT.keroBand = new THREE.MeshBasicMaterial({ color: 0xffb35c });
MAT.glowBlue = new THREE.MeshBasicMaterial({ color: 0x7fe6ff });
MAT.glowAmber = new THREE.MeshBasicMaterial({ color: 0xffb35c });
MAT.frost = sm(0xdfeef5, 0.15, 0.85);


/* ------------------------------ 几何辅助 ------------------------------ */
function M(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  return m;
}
const B = (w, h, d, mat, pos, rot, scale) => M(new THREE.BoxGeometry(w, h, d), mat, pos, rot, scale);
const CY = (rt, rb, h, mat, seg = 28, pos, rot) => M(new THREE.CylinderGeometry(rt, rb, h, seg, 1), mat, pos, rot);
const SP = (r, mat, seg = 24, pos, scale) => M(new THREE.SphereGeometry(r, seg, Math.max(8, seg >> 1)), mat, pos, [0, 0, 0], scale);
const TO = (r, tube, mat, seg = 64, tub = 10, pos, rot) => M(new THREE.TorusGeometry(r, tube, tub, seg), mat, pos, rot);
const CO = (r, h, mat, seg = 24, pos, rot) => M(new THREE.ConeGeometry(r, h, seg, 1), mat, pos, rot);

function group(pos = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  return g;
}
function put(parent, ...objs) { objs.forEach(o => parent.add(o)); return parent; }

function mergeGeo(list) {
  const g = mergeGeometries(list, false);
  list.forEach(x => x.dispose());
  if (!g) throw new Error('mergeGeometries failed');
  return g;
}

function ringRailing(parent, radius, y, count, mat = MAT.frame, height = 1.05) {
  const geos = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const g = new THREE.CylinderGeometry(0.032, 0.032, height, 4, 1);
    g.translate(Math.cos(a) * radius, y + height / 2, Math.sin(a) * radius);
    geos.push(g);
  }
  const rail = new THREE.TorusGeometry(radius, 0.032, 4, Math.max(48, count * 4));
  rail.rotateX(Math.PI / 2);
  rail.translate(0, y + height, 0);
  geos.push(rail);
  const mid = new THREE.TorusGeometry(radius, 0.022, 4, Math.max(48, count * 4));
  mid.rotateX(Math.PI / 2);
  mid.translate(0, y + height * 0.55, 0);
  geos.push(mid);
  parent.add(M(mergeGeo(geos), mat));
}

function ringDeck(parent, rIn, rOut, y, mat = MAT.deck) {
  const m = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 80), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  parent.add(m);
  return m;
}

function ladder(parent, x, y, z, height, ry = 0, mat = MAT.warning) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = ry;
  const rails = [];
  for (const dx of [-0.28, 0.28]) {
    const c = new THREE.CylinderGeometry(0.045, 0.045, height, 5, 1);
    c.translate(dx, height / 2, 0);
    rails.push(c);
  }
  for (let i = 0; i < Math.floor(height / 0.55); i++) {
    const b = new THREE.BoxGeometry(0.52, 0.035, 0.05);
    b.translate(0, 0.35 + i * 0.55, 0);
    rails.push(b);
  }
  g.add(M(mergeGeo(rails), mat));
  parent.add(g);
  return g;
}

function column(parent, x, z, h, w = 0.5, mat = MAT.frame) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(B(w, h, w * 0.28, mat, [0, h / 2, 0]));
  g.add(B(w * 0.28, h, w, mat, [0, h / 2, 0]));
  g.add(B(w * 1.6, 0.16, w * 1.6, mat, [0, 0.08, 0]));
  g.add(B(w * 1.35, 0.14, w * 1.35, mat, [0, h, 0]));
  parent.add(g);
  return g;
}

function beam(parent, a, b, w, h, mat = MAT.frame, thick = 0.14) {
  const from = new THREE.Vector3(a[0], a[1], a[2]);
  const to = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = to.clone().sub(from);
  const len = dir.length();
  const g = new THREE.Group();
  g.position.copy(from).addScaledVector(dir, 0.5);
  g.lookAt(to);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat);
  g.add(body);
  if (w > 0.6) {
    for (const sx of [-w / 2, w / 2]) {
      g.add(B(thick, h * 1.5, len, mat, [sx, 0, 0]));
    }
    const steps = Math.max(2, Math.floor(len / 2.2));
    for (let i = 0; i < steps; i++) {
      const z = -len / 2 + (i + 0.5) * (len / steps);
      g.add(B(w * 1.02, 0.08, 0.09, MAT.warning, [0, h * 0.5 - 0.04, z]));
    }
  }
  parent.add(g);
  return g;
}

const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false });
function groundShadow(parent, x, z, rx, rz = rx) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), shadowMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.02, z);
  m.scale.set(rx, rz, 1);
  m.renderOrder = 1;
  parent.add(m);
}

/* ------------------------------ 点粒子系统 ------------------------------ */
const particleUniforms = { uPixelRatio: { value: renderer.getPixelRatio() } };
const particleMaterial = new THREE.ShaderMaterial({
  uniforms: particleUniforms,
  vertexShader: `
    attribute float aSize;
    attribute float aAlpha;
    attribute vec3 aColor;
    uniform float uPixelRatio;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vAlpha = aAlpha;
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uPixelRatio * (300.0 / max(-mv.z, 1.0));
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d = length(p);
      if (d > 0.5) discard;
      float a = pow(1.0 - d * 2.0, 1.7);
      gl_FragColor = vec4(vColor, a * vAlpha);
    }`,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const _cA = new THREE.Color();
const _v = new THREE.Vector3();

class ParticleField {
  constructor(max = 700, { blending = THREE.AdditiveBlending, gravity = 0, drag = 0.5, opacity = 1 } = {}) {
    this.max = max;
    this.gravity = gravity;
    this.drag = drag;
    this.opacity = opacity;
    this.items = [];
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.alp = new Float32Array(max);
    this.siz = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alp, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.geo = geo;
    const mat = particleMaterial.clone();
    mat.blending = blending;
    mat.uniforms = THREE.UniformsUtils.clone(particleMaterial.uniforms);
    mat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    this.mat = mat;
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, size, cStart, cEnd = cStart, gravityScale = 1) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({
      x, y, z, vx, vy, vz, life, max: life, size,
      c0: new THREE.Color(cStart), c1: new THREE.Color(cEnd), gs: gravityScale,
    });
  }
  update(dt) {
    const alive = [];
    for (const p of this.items) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += this.gravity * p.gs * dt;
      const d = Math.exp(-this.drag * dt);
      p.vx *= d; p.vz *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      alive.push(p);
    }
    this.items = alive;
    const n = alive.length;
    for (let i = 0; i < n; i++) {
      const p = alive[i];
      const k = p.life / p.max;
      const i3 = i * 3;
      this.pos[i3] = p.x; this.pos[i3 + 1] = p.y; this.pos[i3 + 2] = p.z;
      _cA.copy(p.c1).lerp(p.c0, smooth(k));
      this.col[i3] = _cA.r; this.col[i3 + 1] = _cA.g; this.col[i3 + 2] = _cA.b;
      this.alp[i] = Math.pow(clamp01(k * 1.45), 1.15) * this.opacity;
      this.siz[i] = p.size * (0.6 + 0.4 * k);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.setDrawRange(0, n);
  }
}

const FX = {
  sparks: new ParticleField(420, { gravity: -13, drag: 0.9 }),
  flame: new ParticleField(420, { gravity: 2.2, drag: 1.1, opacity: 0.95 }),
  ember: new ParticleField(300, { gravity: -6, drag: 0.7 }),
  smoke: new ParticleField(260, { blending: THREE.NormalBlending, gravity: 1.1, drag: 0.35, opacity: 0.16 }),
};

/* ------------------------------ 熔融流体 ------------------------------ */
const flows = [];
function createFlow(curve, radius, options = {}) {
  const {
    a = 0xff2a00, b = 0xffd27a, speed = 0.5, opacity = 1, segments = 90, radialSegments = 10,
  } = options;
  const geo = new THREE.TubeGeometry(curve, segments, radius, radialSegments, false);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color(a) },
      uB: { value: new THREE.Color(b) },
      uSpeed: { value: speed },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uOpacity;
      uniform vec3 uA;
      uniform vec3 uB;
      varying vec2 vUv;
      void main() {
        float f = fract(vUv.x * 2.4 - uTime * uSpeed);
        float band = smoothstep(0.0, 0.30, f) * smoothstep(1.0, 0.60, f);
        float ripple = 0.5 + 0.5 * sin((vUv.x * 22.0 - uTime * uSpeed * 18.0) * 3.14159);
        float pulse = 0.5 + 0.5 * sin(vUv.y * 12.566 + uTime * 3.0);
        vec3 col = mix(uA, uB, clamp(band * 0.72 + ripple * 0.3 + pulse * 0.12, 0.0, 1.0));
        float a = uOpacity * (0.62 + 0.38 * band);
        gl_FragColor = vec4(col * 0.82, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 4;
  m.visible = false;
  scene.add(m);
  const flow = { mesh: m, mat, curve, radius, t: 0, on: false };
  flows.push(flow);
  return flow;
}

function updateFlows(dt, t) {
  for (const f of flows) {
    f.mat.uniforms.uTime.value = t;
    const target = f.on ? (f.maxOpacity === undefined ? 1 : f.maxOpacity) : 0;
    f.mat.uniforms.uOpacity.value = damp(f.mat.uniforms.uOpacity.value, target, 6.5, dt);
    f.mesh.visible = f.mat.uniforms.uOpacity.value > 0.012;
  }
}

/* ------------------------------ 地面 ------------------------------ */
function buildGround() {
  const geo = new THREE.PlaneGeometry(620, 620, 1, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(0x071220) },
      uLine: { value: new THREE.Color(0x2b86ad) },
      uLine2: { value: new THREE.Color(0x174464) },
    },
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 vW;
      uniform vec3 uBase;
      uniform vec3 uLine;
      uniform vec3 uLine2;
      float grid(vec2 p, float scale) {
        vec2 q = abs(fract(p * scale - 0.5) - 0.5) / fwidth(p * scale);
        return 1.0 - min(min(q.x, q.y), 1.0);
      }
      void main() {
        vec2 p = vW.xz;
        float l1 = grid(p, 0.25);
        float l2 = grid(p, 0.04);
        float dist = length(p);
        float fade = smoothstep(190.0, 24.0, dist);
        vec3 col = uBase;
        col += uLine * l1 * 0.11 + uLine2 * l2 * 0.20;
        col += uLine * 0.018 * smoothstep(80.0, 0.0, dist);
        col *= mix(0.1, 1.0, fade);
        gl_FragColor = vec4(col, 1.0);
      }`,
    depthWrite: true,
  });
  const ground = new THREE.Mesh(geo, mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);
  return ground;
}

/* ------------------------------ 背景微粒与星尘 ------------------------------ */
function buildDust() {
  const N = 900;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const r = rnd(12, 130);
    const a = rnd(0, Math.PI * 2);
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = rnd(0.4, 46);
    pos[i * 3 + 2] = Math.sin(a) * r * 0.9;
    c.setHSL(rnd(0.52, 0.6), rnd(0.5, 0.9), rnd(0.45, 0.8));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.28, vertexColors: true, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  world.dust = pts;

  const towerGeo = new THREE.BoxGeometry(0.5, 1, 0.5);
  const towerMat = new THREE.MeshBasicMaterial({ color: 0x1b5c7c, transparent: true, opacity: 0.6 });
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, 42);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + rnd(-0.05, 0.05);
    const r = rnd(120, 175);
    const h = rnd(4, 22);
    m.makeScale(1, h, 1);
    m.setPosition(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    towers.setMatrixAt(i, m);
  }
  towers.instanceMatrix.needsUpdate = true;
  scene.add(towers);
}

function buildSky() {
  const geo = new THREE.SphereGeometry(330, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 bottom = vec3(0.020, 0.052, 0.082);
        vec3 top = vec3(0.004, 0.011, 0.024);
        vec3 col = mix(bottom, top, smoothstep(0.46, 0.92, h));
        float glow = pow(clamp(1.0 - abs(vDir.y), 0.0, 1.0), 7.0);
        col += vec3(0.04, 0.13, 0.19) * glow;
        float halo = pow(clamp(1.0 - length(vDir.xz - vec2(0.45, 0.55)), 0.0, 1.0), 12.0);
        col += vec3(0.06, 0.16, 0.24) * halo;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
}

buildSky();
buildGround();
buildDust();

function updateDust(dt, t) {
  if (world.dust) {
    world.dust.rotation.y += dt * 0.004;
    world.dust.position.y = Math.sin(t * 0.12) * 0.6;
  }
}
