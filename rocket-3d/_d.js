/* ============================================================================
   NEXUS AERO · 交互 / 试车时序 / 渲染循环
   ============================================================================ */
const hud = { chamber: 0, rpm: 0, thrust: 0, flow: 0 };
const hudTarget = { chamber: 0, rpm: 0, thrust: 0, flow: 0 };

/* ------------------------------ 后处理 ------------------------------ */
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
    outlinePass.edgeStrength = 3.0;
    outlinePass.edgeGlow = 0.42;
    outlinePass.edgeThickness = 1.0;
    outlinePass.pulsePeriod = 3.0;
    outlinePass.visibleEdgeColor.set(0x3fc3e6);
    outlinePass.hiddenEdgeColor.set(0x11384f);
    outlinePass.selectedObjects = [];
    composer.addPass(outlinePass);
    bloomPass = new UB.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.6, 0.5, 0.82);
    composer.addPass(bloomPass);
    composer.addPass(new OP.OutputPass());
    state.post = true;
  } catch (err) {
    console.warn('[NEXUS] 后处理加载失败，降级为直接渲染。', err);
    state.post = false;
  }
}

/* ------------------------------ 相机 ------------------------------ */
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
  const radius = Math.max(3, sphere.radius * 0.92);
  const dir = new THREE.Vector3(0.72, 0.55, 0.95).normalize();
  const pos = center.clone().addScaledVector(dir, Math.max(radius * 2.6, 12));
  flyCamera(pos, center, 1.5);
}

/* ------------------------------ UI ------------------------------ */
const compById = {};

function setSystemState(text, cls) {
  const el = $('sysState');
  if (!el) return;
  el.className = 'sysstate' + (cls ? ' ' + cls : '');
  const span = el.querySelector('span');
  if (span) span.textContent = text;
}

function updateAssemblyReadout() {
  const total = components.length || 1;
  const open = components.filter(c => c.target > 0.5).length;
  const pct = Math.round((open / total) * 100);
  const el = $('explodePct');
  if (el) el.textContent = pct + ' %';
  const bar = $('explodeBar');
  if (bar) bar.style.width = pct + '%';
  const st = $('stStruct');
  if (st) st.textContent = open === 0 ? '完整装配' : (open === total ? '全系统拆解' : open + ' 组已拆解');
  const online = $('onlineCount');
  if (online) online.textContent = String(total - open).padStart(2, '0');
}

function setExplode(comp, on) {
  comp.target = on ? 1 : 0;
  const item = document.querySelector('.comp-item[data-id="' + comp.id + '"]');
  if (item) {
    item.classList.toggle('exploded', on);
    const st = item.querySelector('.state');
    if (st) st.textContent = on ? 'OPEN' : '';
  }
  if (comp.id === state.selectedId) refreshInfoState();
  updateAssemblyReadout();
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
    $('infoTitle').textContent = '发动机总览';
    return;
  }
  empty.hidden = true;
  body.hidden = false;
  $('infoTitle').textContent = '部件档案';
  $('infoEn').textContent = comp.en;
  $('infoName').textContent = comp.name;
  const tags = $('infoTags');
  tags.innerHTML = '';
  (comp.tags || []).concat(['结构在线', '可拆解']).forEach((t, i) => {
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

function toggleSelected() {
  const comp = compById[state.selectedId];
  if (!comp) { toast('请先在 3D 场景或左侧清单中选择一个部件', 'warn'); return; }
  setExplode(comp, comp.target < 0.5);
  refreshInfoState();
}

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
  });
  updateAssemblyReadout();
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

/* ------------------------------ 拾取 ------------------------------ */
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

/* ------------------------------ 标签 ------------------------------ */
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
    c.lineEl.setAttribute('stroke', sel ? 'rgba(79,227,255,.8)' : 'rgba(127,214,255,.55)');
    c.lineEl.setAttribute('stroke-dasharray', sel ? '4 3' : '2 5');
    c.dotEl.setAttribute('cx', sx);
    c.dotEl.setAttribute('cy', sy);
    c.dotEl.setAttribute('fill', sel ? '#7ff0ff' : '#8cecff');
  }
}

/* ------------------------------ HUD ------------------------------ */
function updateHUD(dt) {
  hud.chamber = damp(hud.chamber, hudTarget.chamber, 2.2, dt);
  hud.rpm = damp(hud.rpm, hudTarget.rpm, 1.8, dt);
  hud.thrust = damp(hud.thrust, hudTarget.thrust, 2.0, dt);
  hud.flow = damp(hud.flow, hudTarget.flow, 2.2, dt);

  $('mChamber').textContent = hud.chamber.toFixed(2);
  $('mRpm').textContent = Math.round(hud.rpm).toLocaleString('en-US');
  $('mThrust').textContent = Math.round(hud.thrust).toLocaleString('en-US');
  $('mFlow').textContent = hud.flow.toFixed(1);

  $('bChamber').style.width = clamp(hud.chamber / 18 * 100, 0, 100) + '%';
  $('bRpm').style.width = clamp(hud.rpm / 18000 * 100, 0, 100) + '%';
  $('bThrust').style.width = clamp(hud.thrust / 1200 * 100, 0, 100) + '%';
  $('bFlow').style.width = clamp(hud.flow / 320 * 100, 0, 100) + '%';
  $('metricChamber').classList.toggle('hot', hud.chamber > 8);
  $('metricThrust').classList.toggle('hot', hud.thrust > 400);
}

function updateClock() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const el = $('clock');
  if (el) el.textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
updateClock();
setInterval(updateClock, 1000);

/* ============================================================================
   粒子 / 试车特效
   ============================================================================ */
FX.jet = new ParticleField(900, { gravity: -3.2, drag: 0.28 });
FX.vapor = new ParticleField(260, { blending: THREE.NormalBlending, gravity: 0.35, drag: 0.55, opacity: 0.32 });
const ENGINE_Y = 6;

function initFlows() {
  const shift = (curve) => new THREE.CatmullRomCurve3(curve.getPoints(70).map(p => p.clone().setY(p.y + ENGINE_Y)));
  world.loxFlows = (world.loxCues || []).map((c, i) => {
    const f = createFlow(shift(c.curve), c.radius * (i === 2 ? 1.14 : 1.24), { a: 0x1f7fff, b: 0xb8f0ff, speed: 0.62, opacity: 0.5 });
    f.maxOpacity = i === 2 ? 0.42 : 0.62;
    f.mat.uniforms.uOpacity.value = 0;
    f.mesh.visible = false;
    return f;
  });
  world.keroFlows = (world.keroCues || []).map((c, i) => {
    const f = createFlow(shift(c.curve), c.radius * 1.22, { a: 0xe05510, b: 0xffd08a, speed: 0.72, opacity: 0.45 });
    f.maxOpacity = i === 2 ? 0.4 : 0.55;
    f.mat.uniforms.uOpacity.value = 0;
    f.mesh.visible = false;
    return f;
  });
}

let jetAcc = 0;
let sparkAcc = 0;
let vaporAcc = 0;
let groundAcc = 0;

function setFlows(flows, on) {
  if (!flows) return;
  for (const f of flows) f.on = on;
}

function spawnJet(dt, power) {
  if (power < 0.04) return;
  jetAcc += dt * (260 * power);
  while (jetAcc >= 1) {
    jetAcc -= 1;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 3.6;
    FX.jet.spawn(
      Math.cos(a) * r * 0.5, 7.0 + rnd(-0.4, 0.4), Math.sin(a) * r * 0.5,
      Math.cos(a) * rnd(0.5, 3.2), rnd(-30, -38), Math.sin(a) * rnd(0.5, 3.2),
      rnd(0.35, 0.75), rnd(1.4, 3.4), 0xfff4cc, 0xff3a00, 0.55
    );
  }
}

function spawnIgnitionSparks(dt) {
  sparkAcc += dt * 70;
  while (sparkAcc >= 1) {
    sparkAcc -= 1;
    FX.sparks.spawn(
      rnd(-2.2, 2.2), 27.2 + rnd(-0.5, 0.5), rnd(-2.2, 2.2),
      rnd(-6, 6), rnd(-2, 5), rnd(-6, 6),
      rnd(0.4, 0.9), rnd(0.5, 1.3), 0xffd08a, 0xff3a00
    );
    if (Math.random() < 0.45) {
      FX.sparks.spawn(
        4.3 + rnd(-0.4, 0.4), 26.5 + rnd(-0.3, 0.3), 0.2 + rnd(-0.4, 0.4),
        rnd(-4, 4), rnd(-2, 4), rnd(-4, 4),
        rnd(0.3, 0.7), rnd(0.4, 0.9), 0xffd08a, 0xff3a00
      );
    }
  }
}

function spawnVapor(dt) {
  vaporAcc += dt * 22;
  while (vaporAcc >= 1) {
    vaporAcc -= 1;
    FX.vapor.spawn(
      rnd(-8.2, -5.4), rnd(33, 39), rnd(-0.8, 0.8),
      rnd(-0.6, 0.6), rnd(-1.6, -0.3), rnd(-0.6, 0.6),
      rnd(1.2, 2.4), rnd(2.0, 4.0), 0xe0f8ff, 0x2a5568, 0.45
    );
  }
}

function spawnGroundSmoke(dt, power) {
  if (power < 0.2) return;
  groundAcc += dt * 26 * power;
  while (groundAcc >= 1) {
    groundAcc -= 1;
    const a = Math.random() * Math.PI * 2;
    const r = rnd(1.5, 6.0);
    FX.smoke.spawn(
      Math.cos(a) * r, rnd(0.7, 1.6), Math.sin(a) * r,
      Math.cos(a) * rnd(2, 7), rnd(0.2, 1.8), Math.sin(a) * rnd(2, 7),
      rnd(1.2, 2.4), rnd(2.5, 5.5), 0xc8d8e0, 0x1a242c, 0.5
    );
  }
}

/* ============================================================================
   试车时序
   ============================================================================ */
const PHASES = [
  [0, 3, '贮箱预冷'], [3, 5, '涡轮泵启动'], [5, 7, '主阀开启'],
  [7, 9, '喷注器预混'], [9, 11, '燃烧室点火'], [11, 30, '主级工作'], [30, 36, '关机'],
];
function phaseAt(t) {
  for (const [a, b, name] of PHASES) if (t >= a && t < b) return name;
  return '关机';
}

function setSystemRunningUI(running) {
  state.running = running;
  $('btnIgnite').disabled = seq.active;
  $('btnIgnite').innerHTML = seq.active
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 试车进行中'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 点火试车';
}

function resetSequence() {
  seq.active = false;
  seq.t = 0;
  state.running = false;
  for (const f of flows) f.on = false;
  FX.jet.items.length = 0;
  FX.sparks.items.length = 0;
  FX.smoke.items.length = 0;
  FX.vapor.items.length = 0;
  if (world.plumeMat) world.plumeMat.uniforms.uPower.value = 0;
  if (world.shockMat) world.shockMat.opacity = 0;
  if (world.flameLight) world.flameLight.intensity = 0;
  if (world.groundGlow) world.groundGlow.material.opacity = 0;
  if (world.linerMat) world.linerMat.emissiveIntensity = 0;
  if (world.nozzleSkinMat) world.nozzleSkinMat.emissiveIntensity = 0;
  if (world.exitGlowMat) world.exitGlowMat.opacity = 0;
  if (world.gasCoreMat) world.gasCoreMat.opacity = 0;
  if (world.injectorFaceMat) world.injectorFaceMat.emissiveIntensity = 0;
  if (world.ggGlowMat) world.ggGlowMat.opacity = 0;
  hudTarget.chamber = 0; hudTarget.rpm = 0; hudTarget.thrust = 0; hudTarget.flow = 0;
  $('seqPct').textContent = 'STANDBY';
  $('seqBar').style.width = '0%';
  $('seqPhase').classList.remove('on');
  setSystemRunningUI(false);
  $('btnIgnite').disabled = false;
  $('btnIgnite').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 点火试车';
}

function startSequence() {
  if (seq.active) return;
  if (components.some(c => c.target > 0.5)) {
    assembleAll(true);
    toast('发动机已复位 · 准备试车', 'warn');
  }
  resetSequence();
  seq.active = true;
  seq.t = 0;
  state.running = true;
  setSystemState('预冷', 'hot');
  setSystemRunningUI(true);
  $('seqPhase').classList.add('on');
  $('seqPhase').textContent = '贮箱预冷';
  hudTarget.flow = 80;
  toast('试车指令已下达 · 液氧预冷开始');
}

function stopSequence() {
  if (!seq.active && !state.running) {
    toast('发动机已处于待机状态', 'warn');
    return;
  }
  resetSequence();
  setSystemState('关机', '');
  toast('紧急关机完成 · 推进剂供应已切断', 'warn');
}

function finishSequence() {
  seq.active = false;
  seq.t = 0;
  state.running = false;
  setSystemState('关机', '');
  $('seqPct').textContent = 'COMPLETE';
  $('seqBar').style.width = '100%';
  $('seqPhase').textContent = '关机';
  $('seqPhase').classList.add('on');
  setSystemRunningUI(false);
  $('btnIgnite').disabled = false;
  hudTarget.chamber = 0; hudTarget.rpm = 0; hudTarget.thrust = 0; hudTarget.flow = 0;
  toast('试车完成 · 发动机安全关机');
}

function updateIdle(dt) {
  if (world.plumeMat) world.plumeMat.uniforms.uPower.value = damp(world.plumeMat.uniforms.uPower.value, 0, 2.5, dt);
  if (world.plume) world.plume.visible = world.plumeMat.uniforms.uPower.value > 0.005;
  if (world.shockMat) world.shockMat.opacity = damp(world.shockMat.opacity, 0, 3, dt);
  if (world.flameLight) world.flameLight.intensity = damp(world.flameLight.intensity, 0, 3, dt);
  if (world.groundGlow) world.groundGlow.material.opacity = damp(world.groundGlow.material.opacity, 0, 3, dt);
  if (world.coreMat) world.coreMat.opacity = damp(world.coreMat.opacity, 0, 3, dt);
  if (world.linerMat) world.linerMat.emissiveIntensity = damp(world.linerMat.emissiveIntensity, 0, 3, dt);
  if (world.nozzleSkinMat) world.nozzleSkinMat.emissiveIntensity = damp(world.nozzleSkinMat.emissiveIntensity, 0, 3, dt);
  if (world.exitGlowMat) world.exitGlowMat.opacity = damp(world.exitGlowMat.opacity, 0, 3, dt);
  if (world.gasCoreMat) world.gasCoreMat.opacity = damp(world.gasCoreMat.opacity, 0, 3, dt);
  if (world.injectorFaceMat) world.injectorFaceMat.emissiveIntensity = damp(world.injectorFaceMat.emissiveIntensity, 0, 3, dt);
  if (world.ggGlowMat) world.ggGlowMat.opacity = damp(world.ggGlowMat.opacity, 0, 3, dt);
  for (const f of flows) f.on = false;
  engineRoot.rotation.x = damp(engineRoot.rotation.x, 0, 2, dt);
  engineRoot.rotation.z = damp(engineRoot.rotation.z, 0, 2, dt);
}

function updateSequence(dt) {
  if (!seq.active) { updateIdle(dt); return; }
  seq.t += dt;
  const st = seq.t;
  if (st >= seq.duration) { finishSequence(); return; }

  /* ---- 推进剂流动 ---- */
  const loxOn = st > 0.4 && st < 31.0;
  const keroOn = st > 7.0 && st < 31.0;
  setFlows(world.loxFlows, loxOn);
  setFlows(world.keroFlows, keroOn);

  /* ---- 预冷蒸汽 ---- */
  if (st > 0.6 && st < 6.5) spawnVapor(dt);

  /* ---- 点火与主级 ---- */
  const plumePower = smooth((st - 9.0) / 1.8) * (1 - smooth((st - 29.5) / 4.0));
  const heat = smooth((st - 8.7) / 1.4) * (1 - smooth((st - 30.5) / 3.8));
  const injectorGlow = smooth((st - 7.0) / 1.2) * (1 - smooth((st - 31.0) / 2.5));
  const ggGlow = smooth((st - 8.6) / 1.0) * (1 - smooth((st - 31.0) / 2.5));

  if (world.plumeMat) {
    world.plumeMat.uniforms.uPower.value = plumePower;
    world.plumeMat.uniforms.uTime.value = elapsed;
  }
  if (world.plume) {
    world.plume.visible = plumePower > 0.005;
    world.plume.scale.set(1, 0.72 + 0.28 * plumePower, 1);
  }
  if (world.shockMat) world.shockMat.opacity = plumePower * 0.7;
  if (world.coreMat) world.coreMat.opacity = plumePower * 0.5;
  if (world.flameLight) {
    world.flameLight.intensity = plumePower * (190 + Math.sin(elapsed * 32) * 24);
    world.flameLight.position.y = -4.2 - plumePower * 0.8;
  }
  if (world.groundGlow) world.groundGlow.material.opacity = plumePower * 0.32;
  if (world.linerMat) world.linerMat.emissiveIntensity = heat * 1.15;
  if (world.nozzleSkinMat) world.nozzleSkinMat.emissiveIntensity = heat * 0.1;
  if (world.exitGlowMat) world.exitGlowMat.opacity = heat * 0.32;
  if (world.gasCoreMat) world.gasCoreMat.opacity = heat * 0.22;
  if (world.injectorFaceMat) world.injectorFaceMat.emissiveIntensity = injectorGlow * 1.0;
  if (world.ggGlowMat) world.ggGlowMat.opacity = ggGlow * 0.4;

  if (st > 9.0 && st < 10.6) spawnIgnitionSparks(dt);
  spawnJet(dt, plumePower);
  spawnGroundSmoke(dt, plumePower);

  /* ---- 泵转速与偏摆 ---- */
  const rpmNorm = smooth((st - 3.0) / 2.0) * (1 - smooth((st - 30.0) / 3.5));
  if (world.oxSpin) world.oxSpin.rotation.y += dt * rpmNorm * 22;
  if (world.fuelSpin) world.fuelSpin.rotation.y += dt * rpmNorm * 18;
  const sway = st > 10.5 && st < 29.5 ? 0.0065 : 0;
  engineRoot.rotation.z = damp(engineRoot.rotation.z, Math.sin(elapsed * 1.7) * sway, 2.8, dt);
  engineRoot.rotation.x = damp(engineRoot.rotation.x, Math.cos(elapsed * 1.25) * sway * 0.65, 2.8, dt);

  /* ---- HUD 目标 ---- */
  let chamber = 0, rpm = 0, thrust = 0, flow = 0;
  if (st < 3) {
    flow = 80 * smooth(st / 2.5);
  } else if (st < 5) {
    flow = lerp(80, 210, smooth((st - 3) / 2));
    rpm = lerp(0, 9000, smooth((st - 3) / 2));
  } else if (st < 7) {
    flow = lerp(210, 290, smooth((st - 5) / 2));
    rpm = lerp(9000, 14000, smooth((st - 5) / 2));
  } else if (st < 9) {
    flow = lerp(290, 315, smooth((st - 7) / 2));
    rpm = lerp(14000, 16800, smooth((st - 7) / 2));
    chamber = lerp(0, 4.5, smooth((st - 7.5) / 1.5));
  } else if (st < 11) {
    flow = 320; rpm = 18000;
    chamber = lerp(4.5, 18, smooth((st - 9) / 1.8));
    thrust = lerp(0, 1200, smooth((st - 9.3) / 1.7));
  } else if (st < 30) {
    flow = 320; rpm = 18000; chamber = 18; thrust = 1200;
    chamber += Math.sin(elapsed * 13) * 0.05;
    thrust += Math.sin(elapsed * 17) * 3;
  } else {
    const off = smooth((st - 30) / 4.5);
    flow = lerp(320, 0, smooth((st - 30) / 3.5));
    rpm = lerp(18000, 0, off);
    chamber = lerp(18, 0, smooth((st - 30) / 3.0));
    thrust = lerp(1200, 0, smooth((st - 30) / 3.2));
  }
  hudTarget.chamber = chamber;
  hudTarget.rpm = rpm;
  hudTarget.thrust = thrust;
  hudTarget.flow = flow;

  /* ---- 状态栏 ---- */
  const phase = phaseAt(st);
  $('seqPct').textContent = Math.round((st / seq.duration) * 100) + '%';
  $('seqBar').style.width = clamp((st / seq.duration) * 100, 0, 100) + '%';
  $('seqPhase').textContent = phase;
  $('seqPhase').classList.add('on');
  if (state.phase !== phase) {
    state.phase = phase;
    let cls = 'hot';
    let text = phase;
    if (phase === '主级工作') { text = '主级'; }
    if (phase === '燃烧室点火') { text = '点火'; }
    if (phase === '涡轮泵启动') { text = '泵启动'; }
    setSystemState(text, cls);
  }
}

/* ------------------------------ 全系统操作 ------------------------------ */
function explodeAll() {
  components.forEach(c => setExplode(c, true));
  selectComponent(null, false);
  flyCamera(new THREE.Vector3(36, 31, 46), new THREE.Vector3(0, 23, 0), 1.9);
  toast('分层爆炸拆解 · 9 组组件已展开');
}

function assembleAll(instant) {
  components.forEach(c => {
    setExplode(c, false);
    if (instant) {
      c.progress = 0;
      c.target = 0;
      for (const ex of c.exploders) {
        ex.obj.position.copy(ex.base);
        ex.obj.rotation.copy(ex.baseRot);
      }
    }
  });
  updateAssemblyReadout();
  refreshInfoState();
  refreshOutline();
  if (!instant) {
    flyCamera(DEFAULT_CAM, DEFAULT_TARGET, 1.7);
    toast('全部组件重新组装完成');
  }
}

/* ------------------------------ 绑定 ------------------------------ */
function bindUI() {
  $('btnIgnite').addEventListener('click', startSequence);
  $('btnStop').addEventListener('click', stopSequence);
  $('btnExplodeAll').addEventListener('click', explodeAll);
  $('btnAssemble').addEventListener('click', () => assembleAll(false));
  $('btnResetView').addEventListener('click', resetView);
  $('btnToggleOne').addEventListener('click', toggleSelected);
  $('btnFocusOne').addEventListener('click', () => {
    const c = compById[state.selectedId];
    if (c) focusOn(c);
    else toast('请先选择一个部件', 'warn');
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (seq.active) stopSequence();
      else startSequence();
    } else if (e.key === 'r' || e.key === 'R') {
      resetView();
    } else if (e.key === 'e' || e.key === 'E') {
      explodeAll();
    } else if (e.key === 'a' || e.key === 'A') {
      assembleAll(false);
    } else if (e.key === 'Escape') {
      clearSelection();
    }
  });
}

/* ------------------------------ 渲染循环 ------------------------------ */
const clock = new THREE.Clock();
let elapsed = 0;
let lastFrame = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastFrame) / 1000, 0.055);
  lastFrame = now;
  elapsed += dt;

  updateComponents(dt);
  updateSequence(dt);
  updateCamera(dt);
  updateFlows(dt, elapsed);
  FX.sparks.update(dt);
  FX.flame.update(dt);
  FX.ember.update(dt);
  FX.smoke.update(dt);
  FX.jet.update(dt);
  FX.vapor.update(dt);
  updateDust(dt, elapsed);
  updateHover(dt);
  updateLabels();
  updateHUD(dt);

  if (!cam.anim) controls.update();
  refreshOutline();

  if (state.post && composer) composer.render();
  else renderer.render(scene, camera);
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  if (outlinePass) outlinePass.setSize(w, h);
  if (bloomPass) bloomPass.setSize(w, h);
  particleUniforms.uPixelRatio.value = renderer.getPixelRatio();
  for (const k in FX) FX[k].mat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
}
window.addEventListener('resize', onResize);

/* ------------------------------ 启动 ------------------------------ */
function bootProgress(p, text) {
  const bar = $('bootBar');
  if (bar) bar.style.width = clamp(p, 0, 100) + '%';
  if (text) $('bootStatus').textContent = text;
}

async function boot() {
  try {
    bootProgress(10, '初始化三维渲染管线…');
    await new Promise(r => setTimeout(r, 60));
    buildAll();
    bootProgress(45, '生成推力室与涡轮泵结构…');
    await new Promise(r => setTimeout(r, 60));
    initFlows();
    buildUI();
    bindUI();
    updateIdle(0.016);
    updateHUD(0.016);
    bootProgress(72, '装配试车台与推进剂系统…');
    await new Promise(r => setTimeout(r, 60));

    var linkEl = document.getElementById('stLink');
    if (linkEl) {
      linkEl.textContent = (window.__CDN_MODE__ || 'jsdelivr').toUpperCase();
      linkEl.classList.remove('warn');
      linkEl.style.color = 'var(--cyan-soft)';
    }

    window.__NEXUS__ = { seq, state, components, world, engineRoot, startSequence, stopSequence, explodeAll, assembleAll, camera, controls };
    camera.position.set(52, 42, 64);
    controls.target.set(0, 24, 0);
    camera.lookAt(controls.target);
    flyCamera(DEFAULT_CAM, DEFAULT_TARGET, 4.0);
    clock.start();
    lastFrame = performance.now();
    animate();
    bootProgress(88, '建立试车台数字孪生链路…');
    initPost();

    await new Promise(r => setTimeout(r, 420));
    bootProgress(100, '发动机数字孪生在线');
    setTimeout(() => {
      $('boot').classList.add('gone');
      state.ready = true;
      setSystemState('发动机待机', '');
      setTimeout(() => toast('数字孪生已就绪 · 点击任意组件查看内部结构'), 700);
    }, 520);

    if (window.__BOOT_FAIL) { clearTimeout(window.__BOOT_FAIL); window.__BOOT_FAIL = null; }
  } catch (err) {
    console.error('[NEXUS] 初始化失败', err);
    if (window.__BOOT_FAIL) { clearTimeout(window.__BOOT_FAIL); window.__BOOT_FAIL = null; }
    $('bootStatus').textContent = '初始化失败：' + (err && err.message ? err.message : err);
    $('bootHint').classList.add('show');
  }
}

boot();
