/* ============================================================================
   冶炼序列 / 流体与粒子发射
   ============================================================================ */
const PHASES = [
  [0, 4, '原料上料'], [4, 7, '高炉冶炼'], [7, 12, '出铁作业'],
  [12, 16, '铁水转运'], [16, 19, '转炉兑铁'], [19, 23, '氧气吹炼'],
  [23, 27, '出钢作业'], [27, 34, '连铸浇铸'], [34, 36, '产线稳定'],
];
function phaseAt(t) {
  for (const [a, b, name] of PHASES) if (t >= a && t < b) return name;
  return '产线稳定';
}

let sparkAcc = 0;
let flameAcc = 0;
let smokeAcc = 0;
let steelSparkAcc = 0;

function setLadleMolten(k) {
  const kk = clamp01(k);
  const m = world.ladleMolten;
  if (!m) return;
  m.scale.y = Math.max(0.04, kk);
  m.position.y = 2.55 + 0.5 * kk;
  world.ladleMoltenMat.emissiveIntensity = 0.25 + kk * 1.5;
}

function setSystemRunningUI(on) {
  state.running = on;
  if (on) {
    setSystemState('产线运行中', 'running');
  } else {
    setSystemState('系统待机', '');
  }
  $('btnIgnite').disabled = seq.active;
  $('btnIgnite').innerHTML = seq.active
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 冶炼进行中'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 点火冶炼';
}

function resetSequence(instant) {
  seq.active = false;
  seq.t = 0;
  state.running = false;
  for (const f of flows) f.on = false;
  FX.sparks.items.length = 0;
  FX.flame.items.length = 0;
  FX.ember.items.length = 0;
  if (world.ladleCar) {
    world.ladleCar.position.set(-12, 0, -0.5);
    world.ladleCar.rotation.set(0, 0, 0);
  }
  if (world.ladleDrum) world.ladleDrum.rotation.z = 0;
  setLadleMolten(0.18);
  if (world.vessel) world.vessel.rotation.x = 0;
  if (world.lance) world.lance.position.y = 0;
  if (world.steelLadleMolten) {
    world.steelLadleMolten.scale.y = 1;
    world.steelLadleMolten.position.y = 3.1;
  }
  for (const b of world.billets || []) b.mesh.visible = false;
  hudTarget.temp = 25; hudTarget.air = 0; hudTarget.oxy = 0;
  hudTarget.steel = 0; hudTarget.steelOn = false;
  world.convFlameLight.intensity = 0;
  $('seqPct').textContent = 'STANDBY';
  $('seqBar').style.width = '0%';
  $('seqPhase').classList.remove('on');
  setSystemRunningUI(false);
  setSystemState('系统待机', '');
}

function startSequence() {
  if (seq.active) return;
  // 若已拆解则先快速归位，避免爆炸状态下工艺错位
  if (components.some(c => c.target > 0.5)) {
    assembleAll(true);
    toast('设备已自动复位 · 准备点火', 'warn');
  }
  resetSequence(true);
  seq.active = true;
  seq.t = 0;
  state.running = true;
  setSystemState('点火启动', 'hot');
  setSystemRunningUI(true);
  $('seqPhase').classList.add('on');
  $('seqPhase').textContent = '点火中';
  $('btnIgnite').disabled = true;
  $('btnIgnite').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 冶炼进行中';
  hudTarget.temp = 260;
  hudTarget.air = 800;
  toast('点火指令已下达 · 全流程冶炼启动');
}

function stopSequence() {
  if (!seq.active && !state.running) {
    toast('系统当前处于待机状态', 'warn');
    return;
  }
  resetSequence(true);
  toast('紧急停机完成 · 炉体进入保温状态', 'warn');
}

function finishSequence() {
  seq.active = false;
  seq.t = 0;
  state.running = true;
  setSystemState('产线运行中', 'running');
  $('seqPct').textContent = 'RUNNING';
  $('seqBar').style.width = '100%';
  $('seqPhase').textContent = '产线稳定';
  $('seqPhase').classList.add('on');
  $('btnIgnite').disabled = false;
  $('btnIgnite').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 4 5 4 8a7 7 0 1 1-14 0c0-6 5-8 7-14z"/></svg> 再次冶炼';
  hudTarget.temp = 1545;
  hudTarget.air = 4050;
  hudTarget.oxy = 0;
  hudTarget.steel = 1625;
  hudTarget.steelOn = true;
  toast('全流程冶炼完成 · 连铸产线稳定运行');
}

function updateIdle(dt) {
  const running = state.running;
  const bfOpen = compById['bf'] ? compById['bf'].progress : 0;
  const convOpen = compById['conv'] ? compById['conv'].progress : 0;
  if (world.bfMoltenMat) world.bfMoltenMat.emissiveIntensity = damp(world.bfMoltenMat.emissiveIntensity, running ? 1.6 : 0.42 + bfOpen * 1.7, 1.6, dt);
  if (world.tapMat) world.tapMat.emissiveIntensity = damp(world.tapMat.emissiveIntensity, running ? 1.4 : 0.75, 1.6, dt);
  if (world.tapLight) world.tapLight.intensity = damp(world.tapLight.intensity, running ? 20 : 5, 1.5, dt);
  if (world.tuyereMat) world.tuyereMat.emissiveIntensity = damp(world.tuyereMat.emissiveIntensity, running ? 1.5 : 0.4, 1.6, dt);
  if (world.convMoltenMat) world.convMoltenMat.emissiveIntensity = damp(world.convMoltenMat.emissiveIntensity, running ? 1.35 : 0.5 + convOpen * 1.7, 1.6, dt);
  if (world.steelLadleMolten) {
    const target = running ? 1.7 : 0.7;
    world.steelLadleMolten.scale.y = damp(world.steelLadleMolten.scale.y, target, 1.2, dt);
    world.steelLadleMolten.position.y = 2.6 + 0.5 * world.steelLadleMolten.scale.y;
  }
  if (world.casterLadleMat2) world.casterLadleMat2.emissiveIntensity = damp(world.casterLadleMat2.emissiveIntensity, running ? 1.1 : 0.28, 1.4, dt);
  if (world.moldMat) world.moldMat.emissiveIntensity = damp(world.moldMat.emissiveIntensity, running ? 1.6 : 0.55, 1.4, dt);
  if (world.convFlameLight) world.convFlameLight.intensity = damp(world.convFlameLight.intensity, 0, 2, dt);
  furnaceGlow.intensity = damp(furnaceGlow.intensity, running ? 46 : 8 + bfOpen * 28, 1.2, dt);
  converterGlow.intensity = damp(converterGlow.intensity, running ? 20 : 2 + convOpen * 26, 1.2, dt);
  for (const f of flows) f.on = false;
  updateBillets(dt, running);
  if (running) {
    // 稳定运行：烟囱轻烟
    smokeAcc += dt * 3.2;
    while (smokeAcc >= 1) {
      smokeAcc -= 1;
      const p = world.chimneyTop;
      FX.smoke.spawn(
        p.x + rnd(-1.4, 1.4), p.y + rnd(-0.6, 0.6), p.z + rnd(-1.4, 1.4),
        rnd(-0.6, 0.6), rnd(1.4, 2.6), rnd(-0.6, 0.6), rnd(3.0, 4.6), rnd(4, 7),
        0x93a8b4, 0x23303a, 0.55
      );
    }
  }
}

function updateBillets(dt, active) {
  for (const b of world.billets || []) {
    b.mesh.visible = active;
    if (!active) continue;
    b.t = (b.t + dt * 0.1) % 1;
    const p = world.strandCurve.getPoint(b.t);
    const tan = world.strandCurve.getTangent(b.t).normalize();
    b.mesh.position.set(p.x, p.y, p.z);
    b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    b.mat.emissiveIntensity = lerp(3.4, 0.55, smooth(b.t));
  }
}

function spawnTapSparks(dt) {
  sparkAcc += dt * 34;
  const p = world.ironSpout;
  while (sparkAcc >= 1) {
    sparkAcc -= 1;
    FX.sparks.spawn(
      p.x + rnd(-0.25, 0.25), p.y + rnd(-0.15, 0.2), p.z + rnd(-0.3, 0.3),
      rnd(1.6, 5.5), rnd(-0.5, 4.0), rnd(-2.0, 2.0),
      rnd(0.45, 1.0), rnd(0.55, 1.4), 0xffb060, 0xff3a00
    );
  }
}

function spawnBlowFX(dt) {
  flameAcc += dt * 230;
  const p = world.convFlamePos;
  while (flameAcc >= 1) {
    flameAcc -= 1;
    FX.flame.spawn(
      p.x + rnd(-1.1, 1.1), p.y + rnd(-0.2, 0.5), p.z + rnd(-1.1, 1.1),
      rnd(-1.4, 1.4), rnd(6.0, 13.0), rnd(-1.4, 1.4),
      rnd(0.35, 0.85), rnd(1.4, 3.0), 0xfff0b8, 0xff2d00
    );
  }
  // 喷溅火花
  steelSparkAcc += dt * 46;
  while (steelSparkAcc >= 1) {
    steelSparkAcc -= 1;
    FX.sparks.spawn(
      p.x + rnd(-1.4, 1.4), p.y + rnd(-0.4, 0.4), p.z + rnd(-1.4, 1.4),
      rnd(-3.5, 3.5), rnd(2.0, 7.0), rnd(-3.5, 3.5),
      rnd(0.5, 1.1), rnd(0.5, 1.2), 0xffa050, 0xff3a00
    );
  }
}

function spawnPourFX(dt) {
  sparkAcc += dt * 26;
  const p = world.pourPos;
  while (sparkAcc >= 1) {
    sparkAcc -= 1;
    FX.ember.spawn(
      p.x + rnd(-0.3, 0.3), p.y + rnd(-0.5, 0.2), p.z + rnd(-0.3, 0.3),
      rnd(0.8, 2.6), rnd(-2.0, 1.0), rnd(-0.6, 0.6),
      rnd(0.5, 1.0), rnd(0.7, 1.5), 0xffa050, 0xff3000
    );
  }
}

function spawnSteelFX(dt) {
  steelSparkAcc += dt * 30;
  const p = world.steelSpout;
  while (steelSparkAcc >= 1) {
    steelSparkAcc -= 1;
    FX.sparks.spawn(
      p.x + rnd(-0.4, 0.4), p.y + rnd(-0.3, 0.3), p.z + rnd(-0.3, 0.5),
      rnd(-1.8, 1.8), rnd(-3.0, 1.5), rnd(0.4, 3.0),
      rnd(0.5, 1.1), rnd(0.5, 1.1), 0xff9040, 0xff3a00
    );
  }
}

function updateSequence(dt) {
  if (!seq.active) { updateIdle(dt); return; }
  seq.t += dt;
  const t = seq.t;
  if (t >= seq.duration) { finishSequence(); return; }
  const st = seq.t;

  /* ---------- 高炉升温 ---------- */
  const heat = smooth((st - 2) / 5);
  world.bfMoltenMat.emissiveIntensity = 0.45 + heat * 2.0 + Math.sin(st * 5) * 0.06;
  world.tapMat.emissiveIntensity = 0.7 + heat * 1.5;
  world.tapLight.intensity = heat * 16;
  world.tuyereMat.emissiveIntensity = 0.4 + heat * 1.7;
  furnaceGlow.intensity = 10 + heat * 55 * (0.9 + 0.1 * Math.sin(st * 7));

  /* ---------- 出铁 ---------- */
  const tapping = st >= 7.0 && st < 12.4;
  world.ironFlow.on = tapping;
  if (tapping) spawnTapSparks(dt);
  const fill = smooth((st - 7.5) / 4.6);
  setLadleMolten(0.18 + fill * 0.82);
  if (st >= 16.4) {
    const drain = smooth((st - 16.4) / 1.7);
    setLadleMolten(lerp(1.0, 0.12, drain));
  }

  /* ---------- 铁水罐转运 / 兑铁 ---------- */
  const car = world.ladleCar;
  const moveK = smooth((st - 12.4) / 3.0);
  const liftK = smooth((st - 15.8) / 1.2);
  const dropK = smooth((st - 19.2) / 1.6);
  car.position.x = lerp(-12, 4.6, moveK);
  car.position.z = lerp(-0.5, 2.0, moveK);
  car.position.y = 10.5 * liftK * (1 - dropK);
  const tilt = smooth((st - 16.2) / 0.9) * (1 - smooth((st - 18.2) / 0.7));
  world.ladleDrum.rotation.z = -tilt * 0.6;
  world.pourFlow.on = tilt > 0.25;
  if (tilt > 0.3) spawnPourFX(dt);

  /* ---------- 转炉吹炼 ---------- */
  const blow = smooth((st - 18.7) / 1.0) * (1 - smooth((st - 22.1) / 0.7));
  world.lance.position.y = -blow * 5.7;
  const convHeat = smooth((st - 16.6) / 2.4);
  world.convMoltenMat.emissiveIntensity = 0.5 + convHeat * 1.0 + blow * 1.1 + Math.sin(st * 9) * 0.06 * blow;
  converterGlow.intensity = 8 + convHeat * 45 + blow * 175 * (0.82 + 0.18 * Math.sin(st * 24));
  if (blow > 0.15) {
    spawnBlowFX(dt);
    world.convFlameLight.intensity = blow * (95 + Math.sin(st * 27) * 20);
  } else {
    world.convFlameLight.intensity = damp(world.convFlameLight.intensity, 0, 3, dt);
  }

  /* ---------- 出钢 / 连铸 ---------- */
  const tiltOut = smooth((st - 22.8) / 0.9) * (1 - smooth((st - 25.6) / 0.9));
  world.vessel.rotation.x = tiltOut * 0.52;
  world.steelFlow.on = st >= 23.2 && st < 26.2;
  if (world.steelFlow.on) spawnSteelFX(dt);
  const steelFill = smooth((st - 23.0) / 3.2);
  if (world.steelLadleMolten) {
    const sc = 0.55 + steelFill * 0.75;
    world.steelLadleMolten.scale.y = sc;
    world.steelLadleMolten.position.y = 2.6 + 0.5 * sc;
    world.steelLadleMat.emissiveIntensity = 0.3 + steelFill * 1.8;
  }
  if (world.casterLadleMat2) {
    world.casterLadleMat2.emissiveIntensity = 0.28 + smooth((st - 27.0) / 2.5) * 1.6;
  }
  if (world.moldMat) {
    world.moldMat.emissiveIntensity = 0.5 + smooth((st - 27.2) / 2.0) * 1.9;
  }
  updateBillets(dt, st > 28.0);
  if (world.craneTrolley) {
    world.craneTrolley.position.x = lerp(-8, 7, smooth((st - 23.0) / 5.0));
  }

  /* ---------- 烟囱 ---------- */
  smokeAcc += dt * 7;
  while (smokeAcc >= 1) {
    smokeAcc -= 1;
    const p = world.chimneyTop;
    FX.smoke.spawn(
      p.x + rnd(-1.6, 1.6), p.y + rnd(-0.6, 0.6), p.z + rnd(-1.6, 1.6),
      rnd(-0.8, 0.8), rnd(1.8, 3.4), rnd(-0.8, 0.8), rnd(3.2, 5.0), rnd(4.5, 8),
      0x9fb2bd, 0x202c35, 0.6
    );
  }

  /* ---------- HUD 目标 ---------- */
  if (st < 4) {
    hudTarget.temp = lerp(300, 1380, smooth(st / 4));
    hudTarget.air = 2600 * smooth(st / 3.5);
    hudTarget.oxy = 0; hudTarget.steelOn = false;
  } else if (st < 7) {
    hudTarget.temp = lerp(1380, 1530, smooth((st - 4) / 3));
    hudTarget.air = 4200; hudTarget.steelOn = false;
  } else if (st < 19) {
    hudTarget.temp = 1530; hudTarget.air = 4100;
    hudTarget.steel = lerp(1440, 1490, smooth((st - 7) / 5));
    hudTarget.steelOn = true;
  } else if (st < 23) {
    hudTarget.temp = 1540; hudTarget.air = 4050;
    hudTarget.oxy = 680 * smooth((st - 19) / 1.2);
    hudTarget.steel = 1490 + smooth((st - 19) / 3) * 170;
    hudTarget.steelOn = true;
  } else {
    hudTarget.temp = 1545; hudTarget.air = 4000;
    hudTarget.oxy = st < 24 ? lerp(680, 0, smooth((st - 23) / 1)) : 0;
    hudTarget.steel = st < 27 ? 1680 : 1625;
    hudTarget.steelOn = true;
  }

  /* ---------- 进度 UI ---------- */
  const phase = phaseAt(st);
  $('seqPct').textContent = Math.round((st / seq.duration) * 100) + '%';
  $('seqBar').style.width = clamp((st / seq.duration) * 100, 0, 100) + '%';
  $('seqPhase').textContent = phase;
  $('seqPhase').classList.add('on');
  if (state.phase !== phase) {
    state.phase = phase;
    setSystemState(phase, 'hot');
  }
}

/* ------------------------------ 全系统操作 ------------------------------ */
function explodeAll() {
  components.forEach(c => setExplode(c, true));
  selectComponent(null, false);
  flyCamera(new THREE.Vector3(62, 46, 74), new THREE.Vector3(0, 24, 0), 1.9);
  toast('分层爆炸拆解 · 9 组模块已展开');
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
    toast('全部模块重新组装完成');
  }
}

/* ============================================================================
   传送带 / 矿石 / 信标 / 天车微动
   ============================================================================ */
function updateBelt(dt) {
  if (world.beltTexture) {
    const spd = seq.active ? 0.55 : 0.06;
    world.beltTexture.offset.y -= dt * spd;
  }
  if (!world.ores) return;
  const speed = seq.active ? 0.13 : 0.025;
  for (const o of world.ores) {
    o.offset = (o.offset + speed * dt) % 1;
    const p = _v.copy(world.beltLocalFrom).lerp(world.beltLocalTo, o.offset);
    o.mesh.position.set(p.x, p.y + 1.75, p.z);
    o.mesh.rotation.x += dt * 0.9;
    o.mesh.rotation.y += dt * 0.5;
  }
}

function updateBeacon(t) {
  if (world.stackBeacon) {
    const s = 0.7 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2), 3);
    world.stackBeacon.scale.setScalar(s);
  }
}

/* ============================================================================
   渲染循环 / 尺寸自适应
   ============================================================================ */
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
  updateDust(dt, elapsed);
  updateHover(dt);
  updateLabels();
  updateHUD(dt);
  updateBelt(dt);
  updateBeacon(elapsed);

  if (world.craneTrolley && !seq.active) {
    world.craneTrolley.position.x = damp(world.craneTrolley.position.x, Math.sin(elapsed * 0.09) * 8, 0.6, dt);
  }
  if (world.crane) {
    // 轻微吊钩摆动
    world.crane.rotation.z = Math.sin(elapsed * 0.42) * 0.0015;
  }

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

/* ============================================================================
   UI 绑定
   ============================================================================ */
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

/* ============================================================================
   启动
   ============================================================================ */
function bootProgress(p, text) {
  const bar = $('bootBar');
  if (bar) bar.style.width = clamp(p, 0, 100) + '%';
  if (text) $('bootStatus').textContent = text;
}

async function boot() {
  try {
    bootProgress(12, '初始化三维渲染管线…');
    await new Promise(r => setTimeout(r, 60));
    buildAll();
    bootProgress(46, '生成高炉炉体与热风系统…');
    await new Promise(r => setTimeout(r, 60));
    buildUI();
    bindUI();
    window.__NEXUS__ = { seq: seq, state: state, components: components, world: world, startSequence: startSequence, stopSequence: stopSequence, explodeAll: explodeAll, assembleAll: assembleAll, camera: camera, controls: controls };
    var linkEl = document.getElementById('stLink');
    if (linkEl) {
      linkEl.textContent = (window.__CDN_MODE__ || 'jsdelivr').toUpperCase();
      linkEl.classList.remove('warn');
      linkEl.style.color = 'var(--cyan-soft)';
    }
    bootProgress(72, '装配转炉、连铸与物流系统…');
    updateIdle(0.016);
    await new Promise(r => setTimeout(r, 60));

    // 开场镜头
    camera.position.set(82, 66, 98);
    controls.target.set(0, 16, 0);
    camera.lookAt(controls.target);
    flyCamera(DEFAULT_CAM, DEFAULT_TARGET, 4.0);
    clock.start();
    lastFrame = performance.now();
    animate();
    bootProgress(88, '建立数字孪生数据链路…');
    initPost();

    // 开场自动演示：入镜后自动展开一次拆解？不打扰用户，保持装配完成。

    await new Promise(r => setTimeout(r, 420));
    bootProgress(100, '数字孪生链路在线');
    setTimeout(() => {
      $('boot').classList.add('gone');
      state.ready = true;
      setSystemState('系统待机', '');
      setTimeout(() => {
        toast('数字孪生已就绪 · 点击任意设备开始拆解');
      }, 700);
    }, 520);

    clearTimeout(window.__BOOT_FAIL);
    window.__BOOT_FAIL = null;
  } catch (err) {
    console.error('[NEXUS] 初始化失败', err);
    if (window.__BOOT_FAIL) { clearTimeout(window.__BOOT_FAIL); window.__BOOT_FAIL = null; }
    $('bootStatus').textContent = '初始化失败：' + (err && err.message ? err.message : err);
    $('bootHint').classList.add('show');
  }
}

boot();
