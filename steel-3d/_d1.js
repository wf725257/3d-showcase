/* ============================================================================
   场景环境 / 厂房框架 / 管廊
   ============================================================================ */
function buildEnvironment() {
  const env = group();
  scene.add(env);

  // 厂房柱网（只保留远景与两侧，避免遮挡主体）
  const bays = [-46, -28, -10, 8, 26, 44];
  for (const x of bays) {
    column(env, x, -40, 36, 0.9, MAT.dark);
  }
  for (let i = 0; i < bays.length - 1; i++) {
    const x1 = bays[i], x2 = bays[i + 1];
    beam(env, [x1, 35.8, -40], [x2, 35.8, -40], 1.0, 1.2, MAT.dark);
    beam(env, [x1, 30.2, -40], [x2, 30.2, -40], 0.5, 0.5, MAT.dark);
    beam(env, [x1, 30.5, -34], [x2, 30.5, -34], 0.6, 0.6, MAT.hullDark);
  }


  // 高空管廊
  const pipeZ = -37.5;
  for (let i = 0; i < 6; i++) {
    const r = 0.3 + (i % 3) * 0.12;
    const mat = i % 3 === 0 ? MAT.rust : (i % 3 === 1 ? MAT.hullDark : MAT.ledBlue);
    env.add(CY(r, r, 92, mat, 12, [0, 4.4 + i * 0.85, pipeZ], [0, 0, Math.PI / 2]));
  }
  for (let x = -44; x <= 44; x += 11) {
    env.add(B(0.35, 8.0, 0.35, MAT.frame, [x, 4.0, pipeZ]));
    env.add(B(0.35, 0.35, 2.6, MAT.frame, [x, 8.0, pipeZ]));
  }
  // 醒目蓝色管线
  env.add(CY(0.22, 0.22, 88, MAT.ledCyan, 10, [0, 3.0, -35.4], [0, 0, Math.PI / 2]));

  // 地面道路虚线 / 警戒区
  const lineMat = new THREE.LineBasicMaterial({ color: 0x2a6f8c, transparent: true, opacity: 0.55 });
  const lineMat2 = new THREE.LineBasicMaterial({ color: 0xa5742a, transparent: true, opacity: 0.6 });
  function rectLine(cx, cz, w, d, mat) {
    const pts = [
      new THREE.Vector3(cx - w / 2, 0.04, cz - d / 2),
      new THREE.Vector3(cx + w / 2, 0.04, cz - d / 2),
      new THREE.Vector3(cx + w / 2, 0.04, cz + d / 2),
      new THREE.Vector3(cx - w / 2, 0.04, cz + d / 2),
      new THREE.Vector3(cx - w / 2, 0.04, cz - d / 2),
    ];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    env.add(new THREE.Line(g, mat));
  }
  rectLine(-18, -6, 22, 22, lineMat2);
  rectLine(8, 2, 20, 18, lineMat);
  rectLine(23, 10, 16, 30, lineMat);
  rectLine(-31, 5, 22, 30, lineMat);

  // 地面方向箭头（发光条）
  for (let i = 0; i < 6; i++) {
    env.add(B(4.0, 0.04, 0.18, MAT.ledBlue, [-10 + i * 3.4, 0.035, 17]));
  }

  // 远景地标灯与塔
  for (const [x, z, h] of [[-52, -20, 12], [52, -18, 16], [50, 20, 9], [-54, 24, 10]]) {
    env.add(CY(0.8, 1.2, h, MAT.hullDark, 10, [x, h / 2, z]));
    env.add(SP(0.26, MAT.ledRed, 8, [x, h + 0.3, z]));
  }

  // 地面设备控制柜
  for (const [x, z, ry] of [[-8, 17, 0.3], [16, 18, -0.5], [30, 2, 0.8]]) {
    const g = group([x, 0, z], [0, ry, 0]);
    g.add(B(2.4, 2.2, 1.0, MAT.dark, [0, 1.1, 0]));
    g.add(B(1.7, 0.5, 0.05, MAT.ledCyan, [0, 1.55, 0.52]));
    g.add(B(0.4, 0.2, 0.3, MAT.copper, [0, 2.3, 0]));
    env.add(g);
  }
}

/* ============================================================================
   组件装配
   ============================================================================ */
function buildAll() {
  buildEnvironment();
  buildBlastFurnace();
  buildTopCharging();
  buildBustlePipe();
  buildStoves();
  buildStockyard();
  buildGasCleaning();
  buildConverter();
  buildLadleLogistics();
  buildCaster();
  // 统一环境反射强度
  const seen = new Set();
  scene.traverse(o => {
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (seen.has(m.uuid)) continue;
      seen.add(m.uuid);
      if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
        if (m.envMapIntensity === undefined || m.envMapIntensity === 1) m.envMapIntensity = 1.12;
      }
    }
  });
}

/* ============================================================================
   后处理
   ============================================================================ */
let composer = null;
let bloomPass = null;
let outlinePass = null;

async function initPost() {
  try {
    const [EC, RP, UB, OP, OL] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/postprocessing/OutlinePass.js'),
    ]);
    composer = new EC.EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RP.RenderPass(scene, camera));

    outlinePass = new OL.OutlinePass(new THREE.Vector2(window.innerWidth, window.innerHeight), scene, camera);
    outlinePass.edgeStrength = 2.2;
    outlinePass.edgeGlow = 0.32;
    outlinePass.edgeThickness = 1.0;
    outlinePass.pulsePeriod = 3.0;
    outlinePass.visibleEdgeColor.set(0x3fc3e6);
    outlinePass.hiddenEdgeColor.set(0x11384f);
    outlinePass.selectedObjects = [];
    composer.addPass(outlinePass);

    bloomPass = new UB.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.78, 0.6, 0.68);
    composer.addPass(bloomPass);
    composer.addPass(new OP.OutputPass());
    state.post = true;
  } catch (err) {
    console.warn('[NEXUS] 后处理模块加载失败，已降级为直接渲染。', err);
    state.post = false;
  }
}

/* ============================================================================
   相机过渡
   ============================================================================ */
function flyCamera(pos, target, duration = 1.6) {
  cam.anim = {
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: pos.clone(),
    toTarget: target.clone(),
    t: 0,
    dur: Math.max(0.3, duration),
  };
  controls.enabled = false;
}

function updateCamera(dt) {
  const a = cam.anim;
  if (!a) return;
  a.t += dt;
  const k = easeInOutCubic(clamp01(a.t / a.dur));
  camera.position.lerpVectors(a.fromPos, a.toPos, k);
  controls.target.lerpVectors(a.fromTarget, a.toTarget, k);
  camera.lookAt(controls.target);
  if (a.t >= a.dur) {
    cam.anim = null;
    controls.enabled = true;
    controls.update();
  }
}

function resetView() {
  flyCamera(DEFAULT_CAM, DEFAULT_TARGET, 1.7);
  toast('视角已复位');
}

function focusOn(comp) {
  if (!comp) return;
  const box = new THREE.Box3().setFromObject(comp.root);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const center = sphere.center.clone();
  const radius = Math.max(4, sphere.radius * 0.92);
  const dir = new THREE.Vector3(0.72, 0.55, 0.95).normalize();
  const pos = center.clone().addScaledVector(dir, Math.max(radius * 2.55, 16));
  flyCamera(pos, center, 1.5);
}

/* ============================================================================
   UI 构建
   ============================================================================ */
const compById = {};
let tagEls = [];

function buildUI() {
  const list = $('compList');
  const svg = $('linklayer');
  const tagLayer = $('taglayer');
  const NS = 'http://www.w3.org/2000/svg';

  components.forEach((c, i) => {
    compById[c.id] = c;
    const btn = document.createElement('button');
    btn.className = 'comp-item';
    btn.dataset.id = c.id;
    btn.type = 'button';
    btn.innerHTML =
      '<span class="idx">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<span class="txt"><b>' + c.name + '</b><em>' + c.en + '</em></span>' +
      '<span class="state"></span><span class="dot"></span>';
    btn.addEventListener('click', () => { selectComponent(c, true); });
    list.appendChild(btn);
    c.listEl = btn;

    const tag = document.createElement('div');
    tag.className = 'tag';
    tag.innerHTML = '<b>' + c.name + '</b><span>' + c.en + '</span><i class="tagNo">' + String(i + 1).padStart(2, '0') + '</i>';
    tag.addEventListener('click', (ev) => {
      ev.stopPropagation();
      selectComponent(c, false);
      if (c.target < 0.5) setExplode(c, true);
    });
    tagLayer.appendChild(tag);
    c.tagEl = tag;

    const line = document.createElementNS(NS, 'polyline');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'rgba(79,227,255,.5)');
    line.setAttribute('stroke-width', '1');
    line.setAttribute('stroke-dasharray', '3 4');
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '2.6');
    dot.setAttribute('fill', '#4fe3ff');
    dot.setAttribute('opacity', '.9');
    svg.appendChild(line);
    svg.appendChild(dot);
    c.lineEl = line;
    c.dotEl = dot;
    tagEls.push(tag);
  });

  updateAssemblyReadout();
}

function setSystemState(text, cls) {
  const el = $('sysState');
  if (!el) return;
  el.className = 'sysstate' + (cls ? ' ' + cls : '');
  const span = el.querySelector('span');
  if (span) span.textContent = text;
}

function refreshInfoState() {
  const comp = compById[state.selectedId];
  const btn = $('btnToggleOne');
  if (btn && comp) btn.textContent = comp.target > 0.5 ? '重新组装此部件' : '拆解此部件';
}

function renderInfo(comp) {
  const empty = $('emptyInfo');
  const body = $('compInfo');
  if (!comp) {
    empty.hidden = false;
    body.hidden = true;
    $('infoTitle').textContent = '系统总览';
    return;
  }
  empty.hidden = true;
  body.hidden = false;
  $('infoTitle').textContent = '部件档案';
  $('infoEn').textContent = comp.en;
  $('infoName').textContent = comp.name;
  const tags = $('infoTags');
  tags.innerHTML = '';
  const baseChips = ['结构在线', '可拆解'];
  const allTags = (comp.tags || []).concat(baseChips);
  allTags.forEach((t, i) => {
    const span = document.createElement('span');
    span.className = 'chip' + (i === 0 ? ' orange' : '');
    span.innerHTML = '<i></i>' + t;
    tags.appendChild(span);
  });
  $('infoDesc').textContent = comp.desc;
  const specs = $('infoSpecs');
  specs.innerHTML = '';
  comp.specs.forEach(([k, v], i) => {
    const row = document.createElement('div');
    row.className = 'spec-row';
    row.innerHTML = '<span>' + k + '</span><b' + (i === 0 ? ' class="hot"' : '') + '>' + v + '</b>';
    specs.appendChild(row);
  });
  refreshInfoState();
}

function selectComponent(comp, focus) {
  state.selectedId = comp ? comp.id : null;
  components.forEach(c => {
    if (c.listEl) c.listEl.classList.toggle('active', !!comp && c.id === comp.id);
  });
  renderInfo(comp || null);
  refreshOutline();
  if (focus && comp) focusOn(comp);
}

function clearSelection() {
  if (!state.selectedId) return;
  selectComponent(null, false);
}

function refreshOutline() {
  if (!outlinePass) return;
  const arr = [];
  for (const c of components) {
    if (c.id === state.selectedId || c.progress > 0.06) arr.push(c.root);
  }
  outlinePass.selectedObjects = arr;
}

/* ------------------------------ Toast ------------------------------ */
function toast(msg, type) {
  const box = $('toast');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'warn' ? ' warn' : '');
  el.innerHTML = '<i></i><span>' + msg + '</span>';
  box.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 420);
  }, 2500);
  while (box.children.length > 3) box.firstElementChild.remove();
}

/* ------------------------------ 射线拾取 ------------------------------ */
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const hoverTip = $('hoverTip');
let pointerX = 0, pointerY = 0;
let pointerDown = { x: 0, y: 0, t: 0 };
let hoverTimer = 0;
let hoverDirty = false;

function pickComp(clientX, clientY) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  if (!hits.length) return null;
  let obj = hits[0].object;
  while (obj) {
    if (obj.userData && obj.userData.compId) return compById[obj.userData.compId] || null;
    obj = obj.parent;
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  pointerDown = { x: e.clientX, y: e.clientY, t: performance.now() };
});

canvas.addEventListener('pointerup', (e) => {
  if (e.button !== 0) return;
  const moved = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
  if (moved > 7 || performance.now() - pointerDown.t > 650) return;
  const comp = pickComp(e.clientX, e.clientY);
  if (!comp) { clearSelection(); return; }
  if (state.selectedId === comp.id) {
    setExplode(comp, comp.target < 0.5);
    selectComponent(comp, false);
  } else {
    selectComponent(comp, false);
    if (comp.target < 0.5) setExplode(comp, true);
  }
});

canvas.addEventListener('pointermove', (e) => {
  pointerX = e.clientX;
  pointerY = e.clientY;
  hoverDirty = true;
});

canvas.addEventListener('pointerleave', () => {
  hoverTip.style.display = 'none';
  canvas.style.cursor = 'grab';
  state.hoverId = null;
});

function updateHover(dt) {
  hoverTimer += dt;
  if (hoverTimer < 0.07 || !state.ready) return;
  hoverTimer = 0;
  if (!hoverDirty) return;
  hoverDirty = false;
  const comp = pickComp(pointerX, pointerY);
  if (comp) {
    state.hoverId = comp.id;
    canvas.style.cursor = 'pointer';
    hoverTip.style.display = 'block';
    hoverTip.innerHTML = '<span style="color:#8cecff">' + comp.name + '</span><span style="color:#4f6d85"> · 点击' +
      (comp.target > 0.5 ? '收拢' : '拆解') + '</span>';
    hoverTip.style.transform = 'translate3d(' + (pointerX + 16) + 'px,' + (pointerY + 16) + 'px,0)';
  } else {
    state.hoverId = null;
    canvas.style.cursor = 'grab';
    hoverTip.style.display = 'none';
  }
}

/* ------------------------------ 标签与连线 ------------------------------ */
const _tagWorld = new THREE.Vector3();
function updateLabels() {
  const W = window.innerWidth, H = window.innerHeight;
  const inView = (sx, sy) => sx > 10 && sx < W - 10 && sy > 70 && sy < H - 90;
  for (const c of components) {
    const show = state.selectedId === c.id || c.progress > 0.055;
    if (!show) {
      c.tagEl.style.display = 'none';
      c.lineEl.style.display = 'none';
      c.dotEl.style.display = 'none';
      continue;
    }
    _tagWorld.copy(c.anchor);
    c.root.updateMatrixWorld();
    c.root.localToWorld(_tagWorld);
    const proj = _tagWorld.clone().project(camera);
    if (proj.z > 1) {
      c.tagEl.style.display = 'none';
      c.lineEl.style.display = 'none';
      c.dotEl.style.display = 'none';
      continue;
    }
    const sx = (proj.x * 0.5 + 0.5) * W;
    const sy = (-proj.y * 0.5 + 0.5) * H;
    if (!inView(sx, sy)) {
      c.tagEl.style.display = 'none';
      c.lineEl.style.display = 'none';
      c.dotEl.style.display = 'none';
      continue;
    }
    const sel = state.selectedId === c.id;
    const tw = 148, th = 38;
    let tx = sx + c.tagSide[0];
    let ty = sy + c.tagSide[1];
    tx = clamp(tx, 14, W - tw - 14);
    ty = clamp(ty, 90, H - 110);
    c.tagEl.style.display = 'flex';
    c.tagEl.classList.toggle('hot', !sel && c.progress > 0.5);
    c.tagEl.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
    c.lineEl.style.display = 'block';
    c.dotEl.style.display = 'block';
    const kneeX = sx + c.tagSide[0] * 0.32;
    const kneeY = sy + c.tagSide[1] * 0.55;
    c.lineEl.setAttribute('points', sx + ',' + sy + ' ' + kneeX + ',' + kneeY + ' ' + tx + ',' + (ty + 19));
    c.lineEl.setAttribute('stroke', sel ? 'rgba(79,227,255,.8)' : 'rgba(255,129,66,.55)');
    c.lineEl.setAttribute('stroke-dasharray', sel ? '4 3' : '2 5');
    c.dotEl.setAttribute('cx', sx);
    c.dotEl.setAttribute('cy', sy);
    c.dotEl.setAttribute('fill', sel ? '#7ff0ff' : '#ff8a4a');
  }
}

/* ------------------------------ HUD ------------------------------ */
const hud = { temp: 25, air: 0, oxy: 0, steel: 0, steelOn: false };
const hudTarget = { temp: 25, air: 0, oxy: 0, steel: 0, steelOn: false };

function updateHUD(dt) {
  hud.temp = damp(hud.temp, hudTarget.temp, 2.2, dt);
  hud.air = damp(hud.air, hudTarget.air, 2.2, dt);
  hud.oxy = damp(hud.oxy, hudTarget.oxy, 2.6, dt);
  hud.steel = damp(hud.steel, hudTarget.steel, 1.6, dt);

  $('mTemp').textContent = Math.round(hud.temp).toLocaleString('en-US');
  $('mAir').textContent = Math.round(hud.air).toLocaleString('en-US');
  $('mOxy').textContent = Math.round(hud.oxy).toLocaleString('en-US');
  $('mSteel').textContent = hud.steelOn ? Math.round(hud.steel).toLocaleString('en-US') : '--';

  $('bTemp').style.width = clamp(hud.temp / 1700 * 100, 0, 100) + '%';
  $('bAir').style.width = clamp(hud.air / 4500 * 100, 0, 100) + '%';
  $('bOxy').style.width = clamp(hud.oxy / 800 * 100, 0, 100) + '%';
  $('bSteel').style.width = clamp(hud.steel / 1750 * 100, 0, 100) + '%';
  $('metricTemp').classList.toggle('hot', hud.temp > 900);
  $('metricSteel').classList.toggle('hot', hud.steelOn && hud.steel > 1200);
}

function updateClock() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const el = $('clock');
  if (el) el.textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
updateClock();
setInterval(updateClock, 1000);

/* ------------------------------ 操作按钮 ------------------------------ */
function toggleSelected() {
  const comp = compById[state.selectedId];
  if (!comp) { toast('请先在 3D 场景或左侧清单中选择一个部件', 'warn'); return; }
  setExplode(comp, comp.target < 0.5);
  refreshInfoState();
}
