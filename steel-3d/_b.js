/* ============================================================================
   组件注册与高炉系统建模
   ============================================================================ */
const BELT_TEXTURE = (() => {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a1119'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#16242f' : '#0e1822';
    g.fillRect(0, i * 16, 64, 8);
  }
  g.fillStyle = '#2c7f9c'; g.fillRect(0, 58, 64, 3);
  g.fillStyle = 'rgba(120,230,255,.55)'; g.fillRect(0, 62, 64, 1);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 30);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

function addComponent(cfg) {
  const comp = {
    id: cfg.id,
    name: cfg.name,
    en: cfg.en,
    desc: cfg.desc,
    specs: cfg.specs,
    tags: cfg.tags || [],
    root: cfg.root,
    exploders: (cfg.exploders || []).map(ex => ({
      obj: ex.obj,
      dir: ex.dir.clone().normalize(),
      dist: ex.dist,
      rot: ex.rot || new THREE.Vector3(),
      base: ex.obj.position.clone(),
      baseRot: ex.obj.rotation.clone(),
    })),
    anchor: cfg.anchor || new THREE.Vector3(0, 20, 0),
    tagSide: cfg.tagSide || [70, -70],
    progress: 0,
    target: 0,
    exploded: false,
  };
  cfg.root.traverse(o => {
    if (o.isMesh) {
      o.userData.compId = cfg.id;
      pickables.push(o);
    }
  });
  scene.add(cfg.root);
  components.push(comp);
  return comp;
}

function updateComponents(dt) {
  for (const c of components) {
    const delta = c.target - c.progress;
    if (Math.abs(delta) > 0.0002) {
      c.progress = damp(c.progress, c.target, 3.4, dt);
      const e = easeInOutCubic(clamp01(c.progress));
      for (const ex of c.exploders) {
        ex.obj.position.copy(ex.base).addScaledVector(ex.dir, ex.dist * e);
        ex.obj.rotation.set(
          ex.baseRot.x + ex.rot.x * e,
          ex.baseRot.y + ex.rot.y * e,
          ex.baseRot.z + ex.rot.z * e
        );
      }
    } else {
      c.progress = c.target;
    }
    c.exploded = c.progress > 0.03;
  }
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

/* ============================================================================
   01 · 高炉本体
   ============================================================================ */
const BF_X = -18, BF_Z = -6;
const BF_BASE_Y = 3.2;
const BF_PROFILE = [
  [4.7, 0], [4.7, 6.6], [5.15, 8.2], [5.35, 10.2], [5.2, 11.8], [4.95, 13.2],
  [4.7, 15.0], [4.45, 18.0], [4.05, 22.0], [3.6, 26.0], [3.15, 29.5], [2.95, 32.0],
  [2.85, 34.0], [2.8, 34.9],
];
const BF_TOP = BF_BASE_Y + 34.9;

function bfRadiusAt(h) {
  const y = clamp(h, 0, BF_PROFILE[BF_PROFILE.length - 1][1]);
  for (let i = 1; i < BF_PROFILE.length; i++) {
    if (y <= BF_PROFILE[i][1]) {
      const a = BF_PROFILE[i - 1], b = BF_PROFILE[i];
      const t = (y - a[1]) / Math.max(0.0001, b[1] - a[1]);
      return lerp(a[0], b[0], t);
    }
  }
  return BF_PROFILE[BF_PROFILE.length - 1][0];
}

function buildBlastFurnace() {
  const root = group([BF_X, 0, BF_Z]);
  const shell = group();
  root.add(shell);

  // 基础与底座
  put(root,
    CY(7.2, 8.0, 1.1, MAT.concreteDark, 48, [0, 0.55, 0]),
    CY(6.1, 6.7, 2.0, MAT.concrete, 48, [0, 2.1, 0]),
  );
  groundShadow(root, 0, 0, 9.4);

  // 炉体支撑柱
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 5.55, z = Math.sin(a) * 5.55;
    const c = B(0.85, 3.4, 0.85, MAT.frame, [x, 1.7, z], [0, -a, 0]);
    c.add(B(1.24, 0.3, 1.24, MAT.hullDark, [0, 1.55, 0]));
    shell.add(c);
  }

  // 炉壳
  const lathePts = BF_PROFILE.map(p => new THREE.Vector2(p[0], p[1]));
  const shellGeo = new THREE.LatheGeometry(lathePts, 72);
  const shellMesh = new THREE.Mesh(shellGeo, MAT.hull);
  shellMesh.position.y = BF_BASE_Y;
  shell.add(shellMesh);

  // 炉底封板
  shell.add(CY(4.72, 4.72, 0.5, MAT.hullDark, 48, [0, BF_BASE_Y + 0.2, 0]));

  // 环箍
  const hoopHeights = [2.5, 6.2, 9.2, 12.2, 15.5, 19, 22.5, 26, 29, 32, 34.3];
  for (const h of hoopHeights) {
    const r = bfRadiusAt(h) + 0.08;
    const hoop = TO(r, 0.13, MAT.steel, 80, 8, [0, BF_BASE_Y + h, 0], [Math.PI / 2, 0, 0]);
    shell.add(hoop);
  }

  // 竖向加劲肋
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = bfRadiusAt(18) + 0.12;
    const rib = B(0.13, 8.5, 0.22, MAT.hullDark, [Math.cos(a) * r, BF_BASE_Y + 18.5, Math.sin(a) * r], [0, -a, 0]);
    shell.add(rib);
  }

  // 平台 1（炉腰）
  const deck1Y = BF_BASE_Y + 16.2;
  ringDeck(shell, bfRadiusAt(16.2) + 0.15, 7.9, deck1Y);
  ringRailing(shell, 7.85, deck1Y, 34);
  // 平台 2（炉身中段）
  const deck2Y = BF_BASE_Y + 26.5;
  ringDeck(shell, bfRadiusAt(26.5) + 0.15, 6.6, deck2Y);
  ringRailing(shell, 6.55, deck2Y, 30);

  // 平台间走梯
  ladder(shell, -7.2, deck1Y, 0.5, deck2Y - deck1Y, 0, MAT.steel);
  ladder(shell, 5.8, BF_BASE_Y, 0.2, 16.2, Math.PI, MAT.steel);

  // 出铁口
  const tap = group([0, BF_BASE_Y + 2.55, 4.55]);
  tap.add(B(2.7, 3.0, 0.55, MAT.hullDark, [0, 0, 0]));
  tap.add(B(2.1, 2.0, 0.8, MAT.frame, [0, 0, 0.25]));
  const tapMat = new THREE.MeshStandardMaterial({
    color: 0x2a0800, emissive: 0xff3c05, emissiveIntensity: 1.2, roughness: 0.5,
  });
  const tapCore = B(1.45, 1.15, 0.25, tapMat, [0, -0.1, 0.72]);
  tap.add(tapCore);
  world.tapCore = tapCore;
  world.tapMat = tapMat;
  tap.add(TO(0.95, 0.09, MAT.copper, 32, 6, [0, -0.1, 0.82]));
  tap.add(B(3.4, 0.24, 1.6, MAT.warning, [0, 1.72, 0.3]));
  shell.add(tap);

  // 渣口
  const slag = group([-2.4, BF_BASE_Y + 5.5, 3.8], [0, -0.55, 0]);
  slag.add(B(1.6, 1.5, 0.5, MAT.hullDark, [0, 0, 0]));
  slag.add(B(1.0, 0.7, 0.32, MAT.refractoryHot, [0, 0, 0.3]));
  shell.add(slag);

  // 上升管（炉顶导出管）
  for (const ang of [0.6, 2.4, 4.2, 5.6]) {
    const r0 = bfRadiusAt(30) + 0.1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * (r0 - 0.4), BF_BASE_Y + 27.5, Math.sin(ang) * (r0 - 0.4)),
      new THREE.Vector3(Math.cos(ang) * (r0 + 0.9), BF_BASE_Y + 30.5, Math.sin(ang) * (r0 + 0.9)),
      new THREE.Vector3(Math.cos(ang) * (r0 + 0.6), BF_BASE_Y + 34.0, Math.sin(ang) * (r0 + 0.6)),
      new THREE.Vector3(Math.cos(ang) * (r0 - 1.4), BF_BASE_Y + 35.4, Math.sin(ang) * (r0 - 1.4)),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.26, 8, false), MAT.hullDark);
    shell.add(tube);
  }

  // 平台 LED 灯带
  const led1 = TO(7.92, 0.045, MAT.ledCyan, 96, 4, [0, deck1Y + 0.06, 0], [Math.PI / 2, 0, 0]);
  const led2 = TO(6.62, 0.04, MAT.ledCyan, 80, 4, [0, deck2Y + 0.06, 0], [Math.PI / 2, 0, 0]);
  shell.add(led1, led2);

  // 顶部环梁
  shell.add(TO(3.1, 0.2, MAT.steel, 64, 8, [0, BF_TOP + 0.1, 0], [Math.PI / 2, 0, 0]));

  // ---------- 内部结构（固定，不随炉壳移动）----------
  const core = group([0, BF_BASE_Y, 0]);
  root.add(core);
  const corePts = BF_PROFILE.map(p => new THREE.Vector2(Math.max(0.9, p[0] - 0.62), p[1]));
  const coreGeo = new THREE.LatheGeometry(corePts, 64, Math.PI * 0.72, Math.PI * 1.56);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x4a352b, metalness: 0.08, roughness: 0.97, side: THREE.DoubleSide,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  core.add(coreMesh);

  // 炉缸熔池
  const moltenMat = new THREE.MeshStandardMaterial({
    color: 0x210700, emissive: 0xff4a08, emissiveIntensity: 0.55, roughness: 0.4,
  });
  world.bfMoltenMat = moltenMat;
  const molten = CY(3.9, 3.9, 2.3, moltenMat, 48, [0, 3.4, 0]);
  core.add(molten);
  const moltenTop = CY(4.02, 4.02, 0.12, MAT.ledWarm, 48, [0, 4.5, 0]);
  core.add(moltenTop);

  // 内衬环带
  for (let h = 5; h < 34; h += 3.2) {
    const r = bfRadiusAt(h) - 0.66;
    const ring = TO(Math.max(0.8, r), 0.045, MAT.refractoryHot, 56, 4,
      [0, h, 0], [Math.PI / 2, 0, 0]);
    core.add(ring);
  }

  // 内部支撑
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.4;
    core.add(B(0.4, 31, 0.4, MAT.deeper, [Math.cos(a) * 2.6, 18, Math.sin(a) * 2.6]));
  }

  // 出铁口内热芯的静态光
  const tapLight = new THREE.PointLight(0xff5a12, 8, 14, 1.8);
  tapLight.position.set(0, 5.6, 5.6);
  root.add(tapLight);
  world.tapLight = tapLight;

  world.bfShell = shell;
  return addComponent({
    id: 'bf', name: '高炉本体', en: 'BLAST FURNACE',
    desc: '钢铁联合企业的核心反应器。铁矿石、焦炭与熔剂由炉顶分层装入，热风从风口鼓入，在炉内完成还原、熔化与渣铁分离，液态铁水从出铁口定时排出。',
    specs: [
      ['有效容积', '4 350 m³'], ['炉缸直径', '11.2 m'], ['炉体高度', '38.1 m'],
      ['设计炉顶压力', '0.25 MPa'], ['利用系数', '2.35 t/(m³·d)'], ['一代炉龄', '≥ 15 年'],
    ],
    tags: ['高温反应器', '连续生产', '耐火内衬'],
    root,
    exploders: [{ obj: shell, dir: new THREE.Vector3(0.06, 1, 0.02), dist: 19 }],
    anchor: new THREE.Vector3(0, 33.5, 0),
    tagSide: [86, -96],
  });
}

/* ============================================================================
   02 · 炉顶装料系统
   ============================================================================ */
function buildTopCharging() {
  const root = group([BF_X, BF_TOP, BF_Z]);
  const rig = group();
  root.add(rig);

  // 炉顶平台
  rig.add(CY(4.2, 4.4, 0.35, MAT.deck, 48, [0, 0.25, 0]));
  ringRailing(rig, 4.15, 0.42, 28, MAT.frame, 0.95);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    rig.add(B(0.32, 2.1, 0.32, MAT.frame, [Math.cos(a) * 3.6, -1.0, Math.sin(a) * 3.6]));
  }

  // 受料斗
  rig.add(CO(2.5, 2.8, MAT.hullDark, 32, [0, 4.2, 0], [0, 0, 0], [1, 1, 1]));
  const funnel = CO(2.5, 2.6, MAT.hull, 32, [0, 4.1, 0], [Math.PI, 0, 0]);
  rig.add(funnel);
  rig.add(TO(2.5, 0.1, MAT.steel, 48, 6, [0, 5.5, 0], [Math.PI / 2, 0, 0]));

  // 料钟 / 布料器
  rig.add(CY(1.9, 2.3, 1.1, MAT.hull, 40, [0, 6.1, 0]));
  rig.add(CO(1.85, 1.2, MAT.steel, 40, [0, 7.05, 0]));
  rig.add(CY(0.5, 0.5, 1.5, MAT.copper, 20, [0, 8.0, 0]));

  // 齿轮环
  const gear = TO(2.36, 0.18, MAT.brass, 64, 6, [0, 6.15, 0], [Math.PI / 2, 0, 0]);
  rig.add(gear);
  const teeth = [];
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.22, 0.42, 0.34);
    g.rotateY(-a);
    g.translate(Math.cos(a) * 2.6, 6.15, Math.sin(a) * 2.6);
    teeth.push(g);
  }
  rig.add(M(mergeGeo(teeth), MAT.brass));

  // 驱动电机
  const motor = group([3.1, 6.4, 0]);
  motor.add(CY(0.62, 0.62, 1.4, MAT.dark, 18, [0, 0, 0], [0, 0, Math.PI / 2]));
  motor.add(CY(0.72, 0.72, 0.2, MAT.copper, 18, [0.72, 0, 0], [0, 0, Math.PI / 2]));
  rig.add(motor);
  rig.add(B(0.4, 0.4, 1.6, MAT.frame, [2.8, 6.4, 0]));

  // 煤气导出管（上升 + 侧向）
  const gasCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.5, 2.0, 1.2),
    new THREE.Vector3(1.8, 2.6, 2.4),
    new THREE.Vector3(4.4, 3.0, 2.3),
    new THREE.Vector3(6.0, 3.8, 1.0),
    new THREE.Vector3(6.4, 6.4, -0.4),
  ]);
  const gasTube = new THREE.Mesh(new THREE.TubeGeometry(gasCurve, 32, 0.72, 14, false), MAT.hullDark);
  rig.add(gasTube);
  rig.add(CY(0.92, 0.92, 0.5, MAT.copper, 20, [0.5, 2.05, 1.2], [Math.PI / 2, 0, 0.4]));

  // 探尺 / 放散阀
  for (const [x, z] of [[-2.0, -1.3], [2.1, -1.2], [-1.9, 1.6], [1.8, 1.7]]) {
    rig.add(CY(0.13, 0.13, 2.4, MAT.steel, 8, [x, 2.8, z]));
    rig.add(SP(0.2, MAT.ledRed, 8, [x, 4.05, z]));
  }
  // 检修平台
  rig.add(B(5.2, 0.16, 1.2, MAT.grate, [0, 5.75, -2.5]));
  rig.add(B(0.06, 1.0, 1.2, MAT.frame, [-2.6, 6.3, -2.5]));
  rig.add(B(0.06, 1.0, 1.2, MAT.frame, [2.6, 6.3, -2.5]));

  // 顶部灯
  rig.add(SP(0.16, MAT.ledCyan, 8, [0, 8.9, 0]));

  return addComponent({
    id: 'top', name: '炉顶装料系统', en: 'TOP CHARGING',
    desc: '由受料斗、料钟、旋转布料器和探尺组成。矿石与焦炭按布料矩阵分批装入炉喉，形成稳定的矿焦层，同时通过导出管回收高炉煤气。',
    specs: [
      ['料罐容积', '2 × 45 m³'], ['布料方式', '并罐无料钟'], ['布料档位', '11 档'],
      ['探尺行程', '0 – 6.5 m'], ['炉顶压力', '0.22 MPa'], ['装料周期', '≈ 6 min/批'],
    ],
    tags: ['炉顶设备', '无料钟', '自动布料'],
    root,
    exploders: [{ obj: rig, dir: new THREE.Vector3(0, 1, 0), dist: 30, rot: new THREE.Vector3(0, 0.55, 0) }],
    anchor: new THREE.Vector3(0, 7.5, 0),
    tagSide: [110, -30],
  });
}

/* ============================================================================
   03 · 热风围管与风口
   ============================================================================ */
function buildBustlePipe() {
  const root = group([BF_X, 0, BF_Z]);
  const rig = group();
  root.add(rig);

  const ringY = BF_BASE_Y + 10.35;
  const R = 6.55;

  // 环形热风总管
  rig.add(TO(R, 0.62, MAT.hullDark, 96, 14, [0, ringY, 0], [Math.PI / 2, 0, 0]));
  rig.add(TO(R, 0.66, MAT.hull, 96, 14, [0, ringY + 0.7, 0], [Math.PI / 2, 0, 0]));
  // 蓝色能量环
  rig.add(TO(R + 0.04, 0.035, MAT.ledCyan, 120, 4, [0, ringY + 0.34, 0], [Math.PI / 2, 0, 0]));

  // 16 个风口支管
  const hotNozzleMat = new THREE.MeshStandardMaterial({
    color: 0x5a2a12, roughness: 0.5, metalness: 0.6, emissive: 0xff3a00, emissiveIntensity: 0.85,
  });
  world.tuyereMat = hotNozzleMat;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 32;
    const inner = bfRadiusAt(10.35) + 0.12;
    const x1 = Math.cos(a) * inner, z1 = Math.sin(a) * inner;
    const x2 = Math.cos(a) * (R - 0.5), z2 = Math.sin(a) * (R - 0.5);
    const g = new THREE.Group();
    g.position.set(x2, ringY - 0.3, z2);
    g.lookAt(new THREE.Vector3(x1, ringY - 0.3, z1));
    g.add(CY(0.18, 0.3, 1.5, MAT.hullDark, 10, [0, 0, 0.65], [Math.PI / 2, 0, 0]));
    g.add(CY(0.34, 0.34, 0.24, hotNozzleMat, 12, [0, 0, 1.42], [Math.PI / 2, 0, 0]));
    rig.add(g);
    // 竖吊杆
    rig.add(B(0.16, 2.4, 0.16, MAT.frame, [Math.cos(a) * (R + 0.32), ringY - 1.5, Math.sin(a) * (R + 0.32)]));
  }

  // 热风总管接口（朝 -x）
  rig.add(CY(1.15, 1.15, 3.2, MAT.hull, 24, [-R - 0.6, ringY, 0], [0, 0, Math.PI / 2]));
  rig.add(TO(1.18, 0.12, MAT.steel, 32, 6, [-R - 2.1, ringY, 0], [0, Math.PI / 2, 0]));
  rig.add(CY(1.5, 1.5, 0.7, MAT.dark, 24, [-R - 2.4, ringY, 0], [0, 0, Math.PI / 2]));

  // 支撑腿
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4;
    rig.add(B(0.22, ringY - 0.8, 0.22, MAT.frame, [Math.cos(a) * (R + 0.5), (ringY - 0.8) / 2, Math.sin(a) * (R + 0.5)]));
  }

  // 风口平台
  const deckY = ringY - 2.6;
  ringDeck(rig, R - 0.4, R + 2.2, deckY, MAT.grate);
  ringRailing(rig, R + 2.15, deckY, 30, MAT.frame, 0.95);
  ladder(rig, -R - 1.4, 2.0, 1.6, deckY - 2.0, 0, MAT.warning);

  return addComponent({
    id: 'bustle', name: '热风围管与风口', en: 'BUSTLE PIPE & TUYERES',
    desc: '热风炉产生的高温高压热风经围管分配至 16 个风口，以 1150 ℃ 以上高速鼓入炉缸，为焦炭燃烧和铁矿石还原提供热量与还原性气体。',
    specs: [
      ['围管直径', 'Ø 3 200 mm'], ['风口数量', '16 个'], ['热风温度', '1 150 – 1 250 ℃'],
      ['热风压力', '0.42 MPa'], ['单风口风量', '≈ 260 m³/min'], ['冷却方式', '软水闭路循环'],
    ],
    tags: ['热风分配', '高温高压', '铜质风口'],
    root,
    exploders: [{ obj: rig, dir: new THREE.Vector3(0.05, 0.32, 1), dist: 15 }],
    anchor: new THREE.Vector3(0, 12.5, 5.8),
    tagSide: [-150, -56],
  });
}

/* ============================================================================
   04 · 热风炉组
   ============================================================================ */
function buildStoves() {
  const root = group([-31.5, 0, 5]);
  const rig = group();
  root.add(rig);
  groundShadow(root, 0, 0, 12);

  const stoveZ = [-12, -4, 4, 12];
  for (let s = 0; s < stoveZ.length; s++) {
    const z = stoveZ[s];
    const g = group([0, 0, z]);
    g.add(CY(4.0, 4.6, 1.8, MAT.concrete, 40, [0, 0.9, 0]));
    g.add(CY(3.45, 3.7, 20.5, MAT.hull, 40, [0, 12.0, 0]));
    const dome = SP(3.45, MAT.hull, 32, [0, 22.25, 0], [1, 0.82, 1]);
    g.add(dome);
    // 燃烧室
    g.add(CY(1.05, 1.15, 18.5, MAT.hullDark, 20, [3.55, 11.2, 0]));
    g.add(SP(1.05, MAT.hullDark, 20, [3.55, 20.5, 0], [1, 0.9, 1]));
    // 环形加强箍
    for (let i = 0; i < 5; i++) {
      g.add(TO(3.48 + i * 0.02, 0.09, MAT.steel, 56, 6, [0, 4.6 + i * 3.9, 0], [Math.PI / 2, 0, 0]));
    }
    // 红白警示带
    for (let i = 0; i < 3; i++) {
      g.add(TO(3.49, 0.22, i % 2 ? MAT.white : MAT.rust, 56, 4, [0, 9.6 + i * 1.0, 0], [Math.PI / 2, 0, 0]));
    }
    // 热风出口
    g.add(CY(0.95, 0.95, 2.4, MAT.copper, 20, [-2.2, 21.4, 0], [0, 0, 1.25]));
    g.add(TO(1.0, 0.12, MAT.steel, 28, 6, [-3.1, 22.1, 0], [0, Math.PI / 2, 0]));
    // 顶部放散阀
    g.add(CY(0.3, 0.4, 1.3, MAT.steel, 12, [0, 24.6, 0]));
    g.add(SP(0.18, MAT.ledRed, 8, [0, 25.4, 0]));
    // 平台/梯子
    ringDeck(g, 3.55, 5.0, 14.0, MAT.grate);
    ringRailing(g, 4.95, 14.0, 20, MAT.frame, 0.9);
    ladder(g, -4.7, 1.2, 0.6, 12.8, 0, MAT.warning);
    // 热风支管（全部使用热风炉根节点局部坐标）
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.2, 22.1, z),
      new THREE.Vector3(-2.4, 20.0, z * 0.85),
      new THREE.Vector3(-0.2, 16.6, z * 0.6),
      new THREE.Vector3(1.2, 14.4, z * 0.25),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.52, 10, false), MAT.hullDark);
    rig.add(tube);
    // 支管阀门
    const valve = CY(0.75, 0.75, 0.5, MAT.copper, 16, [0, 0, 0]);
    const pos = curve.getPoint(0.72);
    valve.position.copy(pos);
    valve.lookAt(curve.getPoint(0.74));
    valve.rotateX(Math.PI / 2);
    rig.add(valve);
    rig.add(g);
  }

  // 热风总管 → 高炉热风围管接口（世界 -25.15, 13.55, -6）
  const manifoldCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.2, 14.4, -12),
    new THREE.Vector3(1.2, 14.2, 0),
    new THREE.Vector3(1.2, 14.2, 12),
    new THREE.Vector3(4.2, 14.0, 8),
    new THREE.Vector3(6.35, 13.6, -6),
    new THREE.Vector3(6.35, 13.55, -11),
  ]);
  rig.add(new THREE.Mesh(new THREE.TubeGeometry(manifoldCurve, 64, 0.68, 10, false), MAT.hull));
  rig.add(CY(0.95, 0.95, 0.8, MAT.copper, 18, [1.2, 14.2, 3.0], [0, 0, Math.PI / 2]));
  rig.add(CY(1.28, 1.28, 2.2, MAT.dark, 20, [6.35, 13.55, -11.2], [0, 0, Math.PI / 2]));

  // 换热器 / 管道装饰
  rig.add(B(4.2, 5.0, 3.2, MAT.hullDark, [8.2, 2.6, 2.0]));
  rig.add(B(2.0, 2.0, 0.2, MAT.glass, [8.2, 3.0, 3.65]));
  rig.add(B(0.3, 3.4, 0.3, MAT.frame, [8.2, 7.4, 2.0]));
  rig.add(CY(0.55, 0.55, 16, MAT.rust, 16, [6.4, 8.2, 2.0]));

  return addComponent({
    id: 'stove', name: '热风炉组', en: 'HOT BLAST STOVES',
    desc: '四座蓄热式热风炉交替燃烧与送风。格子砖蓄积燃烧烟气热量，再将冷风加热至 1200 ℃ 左右送入高炉，是高炉稳定顺行的能量中枢。',
    specs: [
      ['座数', '4 座'], ['单座蓄热面积', '68 500 m²'], ['拱顶温度', '1 420 ℃'],
      ['送风温度', '1 200 ℃'], ['换炉周期', '≈ 60 min'], ['热效率', '≥ 81 %'],
    ],
    tags: ['蓄热式换热', '四座交替', '高风温'],
    root,
    exploders: [{ obj: rig, dir: new THREE.Vector3(-1, 0.16, 0), dist: 16 }],
    anchor: new THREE.Vector3(-8, 24, 0),
    tagSide: [-120, -70],
  });
}

/* ============================================================================
   05 · 原料场与上料皮带
   ============================================================================ */
function buildStockyard() {
  const root = group([-40, 0, -18]);
  const rig = group();
  root.add(rig);
  groundShadow(root, 0, 0, 15);

  // 料仓群
  const bunkerPos = [
    [-5.4, -4.2], [0.4, -4.2], [6.2, -4.2],
    [-5.4, 3.4], [0.4, 3.4], [6.2, 3.4],
  ];
  for (let i = 0; i < bunkerPos.length; i++) {
    const [x, z] = bunkerPos[i];
    const g = group([x, 0, z]);
    // 支腿
    for (const [sx, sz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      g.add(B(0.34, 8.4, 0.34, MAT.frame, [sx, 4.2, sz]));
      g.add(B(0.3, 0.3, 4.6, MAT.frame, [sx, 5.0, 0]));
    }
    // 锥斗
    g.add(CO(2.5, 3.4, MAT.hullDark, 4, [0, 7.1, 0], [Math.PI, Math.PI / 4, 0]));
    // 仓体
    g.add(B(4.7, 4.6, 4.7, MAT.hull, [0, 11.0, 0]));
    g.add(B(4.9, 0.28, 4.9, MAT.steel, [0, 13.35, 0]));
    g.add(B(4.85, 0.2, 0.1, MAT.ledCyan, [0, 11.8, 2.36]));
    // 顶部人孔
    g.add(CY(0.6, 0.6, 0.4, MAT.dark, 12, [0, 13.7, 0]));
    // 卸料闸门
    g.add(B(1.0, 0.25, 1.0, MAT.copper, [0, 5.1, 0]));
    rig.add(g);
  }

  // 料堆
  const oreMat = sm(0x4a2c20, 0.12, 0.98);
  const coalMat = sm(0x14171b, 0.05, 1.0);
  for (let i = 0; i < 5; i++) {
    const pile = SP(rnd(2.8, 4.2), i % 2 ? coalMat : oreMat, 18,
      [rnd(-11, 9), 0.4, rnd(9, 14)], [1, 0.34, 1]);
    rig.add(pile);
  }
  // 挡墙
  rig.add(B(22, 1.4, 0.5, MAT.concreteDark, [0, 0.7, 8.6]));
  rig.add(B(22, 0.15, 0.15, MAT.ledBlue, [0, 1.45, 8.6]));

  // 上料皮带通廊
  const beltFrom = new THREE.Vector3(-2.0, 13.6, -4.2);
  const beltTo = new THREE.Vector3(22.0, 37.9, 12.4); // 相对 root
  // 相对世界：root (-40,-18) → (-42, 13.6, -22.2) → (-18, 37.9, -5.6)
  const dir = beltTo.clone().sub(beltFrom);
  const len = dir.length();
  // 沿皮带方向对齐的通廊
  const bg = new THREE.Group();
  bg.position.copy(beltFrom).addScaledVector(dir, 0.5);
  bg.lookAt(root.position.clone().add(beltTo));
  bg.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, len), MAT.frame));
  // 桁架侧板
  bg.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.5, len), MAT.hullDark));
  const side1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, len), MAT.hullDark);
  side1.position.x = 1.56; bg.add(side1);
  const side2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, len), MAT.hullDark);
  side2.position.x = -1.56; bg.add(side2);
  // 顶盖
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, len), MAT.hull);
  roof.position.y = 1.55; bg.add(roof);
  // 传送带
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x1a2733, metalness: 0.6, roughness: 0.62,
    map: BELT_TEXTURE, emissive: 0x2e9dbd, emissiveIntensity: 0.28, emissiveMap: BELT_TEXTURE,
  });
  const beltSurface = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, len * 0.98), beltMat);
  beltSurface.position.y = 1.0;
  bg.add(beltSurface);
  world.beltMat = beltMat;
  world.beltTexture = BELT_TEXTURE;
  // 栏杆
  const railGeo = [];
  for (let i = 0; i < 22; i++) {
    const z = -len / 2 + (i / 21) * len;
    for (const sx of [-1.55, 1.55]) {
      const g = new THREE.BoxGeometry(0.06, 1.1, 0.06);
      g.translate(sx, 2.3, z);
      railGeo.push(g);
    }
  }
  bg.add(new THREE.Mesh(mergeGeo(railGeo), MAT.frame));
  // 支撑柱
  const supportTs = [0.12, 0.35, 0.6, 0.84];
  for (const t of supportTs) {
    const p = beltFrom.clone().lerp(beltTo, t);
    const worldP = root.position.clone().add(p);
    const h = worldP.y - 0.4;
    rig.add(B(0.6, h, 0.6, MAT.frame, [p.x, h / 2, p.z]));
    rig.add(B(0.9, 0.2, 0.9, MAT.concrete, [p.x, 0.1, p.z]));
    rig.add(B(4.0, 0.18, 0.5, MAT.frame, [p.x, h - 0.4, p.z], [0, Math.atan2(dir.z, dir.x), 0]));
  }
  rig.add(bg);

  // 头部转运站
  rig.add(B(5.0, 4.2, 5.0, MAT.hullDark, [23.5, 38.0, 12.4]));
  rig.add(B(4.2, 0.2, 4.2, MAT.steel, [23.5, 40.2, 12.4]));

  // 除铁器 / 电机
  const motorBox = B(2.0, 1.4, 1.6, MAT.dark, [0, 14.6, -4.2]);
  rig.add(motorBox);
  rig.add(CY(0.5, 0.5, 2.6, MAT.copper, 14, [0, 15.6, -4.2], [0, 0, Math.PI / 2]));

  // 矿石块
  const oreGeo = new THREE.IcosahedronGeometry(0.46, 0);
  const oreMats = [sm(0x5a3424, 0.3, 0.85), sm(0x3a2a22, 0.2, 0.9), sm(0x6b4530, 0.25, 0.82)];
  const ores = [];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(oreGeo, oreMats[i % 3]);
    m.scale.set(rnd(0.7, 1.3), rnd(0.6, 1.2), rnd(0.7, 1.3));
    rig.add(m);
    ores.push({ mesh: m, offset: i / 22 });
  }
  world.ores = ores;
  world.beltLocalFrom = beltFrom.clone();
  world.beltLocalTo = beltTo.clone();

  // 传送带动态纹理
  return addComponent({
    id: 'stock', name: '原料场与上料皮带', en: 'STOCKYARD & CONVEYOR',
    desc: '铁矿粉、球团、焦炭与熔剂在原料场分类堆存，经配料称量与倾斜皮带通廊输送至高炉炉顶受料斗。皮带机配除铁器与跑偏监测，保障连续供料。',
    specs: [
      ['料仓数量', '6 仓'], ['单仓容积', '420 m³'], ['皮带带宽', '1 400 mm'],
      ['输送能力', '1 800 t/h'], ['带速', '2.0 m/s'], ['倾角', '13.5°'],
    ],
    tags: ['原料储运', '自动配料', '长距离皮带'],
    root,
    exploders: [{ obj: rig, dir: new THREE.Vector3(-1, 0.35, -0.6), dist: 14 }],
    anchor: new THREE.Vector3(0, 22, 0),
    tagSide: [-140, -40],
  });
}

/* ============================================================================
   06 · 煤气净化与除尘
   ============================================================================ */
function buildGasCleaning() {
  const root = group([-2, 0, -22]);
  const rig = group();
  root.add(rig);
  groundShadow(root, 0, 0, 13);

  // 重力除尘器
  const dust = group([-6.5, 0, 0]);
  dust.add(CY(3.2, 3.4, 11.5, MAT.hull, 40, [0, 9.3, 0]));
  dust.add(CO(3.2, 2.6, MAT.hullDark, 40, [0, 2.4, 0], [Math.PI, 0, 0]));
  dust.add(SP(3.2, MAT.hull, 28, [0, 15.05, 0], [1, 0.55, 1]));
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4;
    dust.add(B(0.4, 4.0, 0.4, MAT.frame, [Math.cos(a) * 3.2, 2.0, Math.sin(a) * 3.2]));
  }
  for (let i = 0; i < 3; i++) {
    dust.add(TO(3.28, 0.12, MAT.steel, 48, 6, [0, 6 + i * 3, 0], [Math.PI / 2, 0, 0]));
  }
  ladder(dust, -3.35, 0.5, 0.5, 13.4, 0, MAT.warning);
  rig.add(dust);

  // 布袋除尘器
  const bag = group([5.0, 0, 0]);
  bag.add(B(9.4, 10.5, 7.0, MAT.hull, [0, 8.2, 0]));
  bag.add(B(9.8, 0.4, 7.4, MAT.steel, [0, 13.6, 0]));
  bag.add(B(9.7, 0.3, 7.3, MAT.hullDark, [0, 2.95, 0]));
  for (let i = 0; i < 4; i++) {
    bag.add(B(2.0, 0.22, 0.22, MAT.ledCyan, [-3.4 + i * 2.25, 6.2, 3.52]));
  }
  for (const x of [-3.4, 3.4]) {
    bag.add(B(0.8, 5.0, 0.5, MAT.dark, [x, 8.2, 3.66]));
    bag.add(B(0.52, 3.0, 0.1, MAT.warning, [x, 8.0, 3.94]));
  }
  ladder(bag, 5.2, 0.4, 3.9, 10.0, 0, MAT.warning);
  rig.add(bag);

  // 烟囱
  const stack = group([12.5, 0, -5]);
  stack.add(CY(2.7, 3.4, 44, MAT.hull, 40, [0, 22, 0]));
  for (let i = 0; i < 8; i++) {
    stack.add(TO(2.72 + i * 0.08, 0.09, MAT.steel, 48, 6, [0, 6 + i * 5.2, 0], [Math.PI / 2, 0, 0]));
  }
  // 红白环带
  for (let i = 0; i < 4; i++) {
    stack.add(TO(2.82 + i * 0.02, 0.42, i % 2 ? MAT.white : MAT.rust, 48, 4,
      [0, 30 + i * 2.4, 0], [Math.PI / 2, 0, 0]));
  }
  stack.add(CY(3.1, 2.8, 1.6, MAT.hullDark, 40, [0, 44.6, 0]));
  const beacon = SP(0.3, MAT.ledRed, 10, [0, 45.7, 0]);
  stack.add(beacon);
  world.stackBeacon = beacon;
  ladder(stack, 2.9, 1.0, 0, 41, 0, MAT.warning);
  rig.add(stack);
  world.chimneyTop = new THREE.Vector3(root.position.x + 12.5, 45.8, root.position.z - 5);

  // 粗煤气管道：高炉顶 → 除尘器（先按世界坐标，再转为局部）
  const gasWorldPts = [
    new THREE.Vector3(BF_X, BF_TOP + 1.2, BF_Z),
    new THREE.Vector3(BF_X + 3.2, BF_TOP + 2.4, BF_Z + 2.2),
    new THREE.Vector3(-12.5, 23.0, -14.0),
    new THREE.Vector3(-9.2, 17.5, -20.5),
    new THREE.Vector3(root.position.x - 6.5, 15.5, root.position.z),
  ];
  const gasCurve = new THREE.CatmullRomCurve3(gasWorldPts.map(p => p.clone().sub(root.position)));
  const gasPipe = new THREE.Mesh(new THREE.TubeGeometry(gasCurve, 60, 0.85, 14, false), MAT.hullDark);
  rig.add(gasPipe);
  // 管道支架
  for (const t of [0.35, 0.62, 0.85]) {
    const p = gasCurve.getPoint(t);
    const h = Math.max(1, p.y - 2.2);
    rig.add(B(0.36, h, 0.36, MAT.frame, [p.x, p.y - h / 2, p.z]));
  }

  // 净煤气管道：除尘器 → 布袋 → 烟囱
  const clean1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.8, 13.5, 0),
    new THREE.Vector3(-1.0, 13.0, 0),
    new THREE.Vector3(2.2, 12.2, 0),
  ]);
  rig.add(new THREE.Mesh(new THREE.TubeGeometry(clean1, 24, 0.6, 12, false), MAT.hull));
  const clean2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(9.6, 12.8, 0),
    new THREE.Vector3(12.0, 12.0, -1.2),
    new THREE.Vector3(12.5, 8.0, -3.0),
    new THREE.Vector3(12.5, 3.0, -4.6),
  ]);
  rig.add(new THREE.Mesh(new THREE.TubeGeometry(clean2, 36, 0.55, 12, false), MAT.hull));

  // 平台 + 小灯
  rig.add(B(6.0, 0.18, 2.0, MAT.grate, [-6.5, 16.4, 2.2]));
  rig.add(B(6.0, 0.06, 0.06, MAT.frame, [-6.5, 17.4, 3.14]));
  for (let i = 0; i < 5; i++) rig.add(B(0.05, 1.0, 0.05, MAT.frame, [-9.2 + i * 1.35, 17.0, 3.14]));
  const beacon2 = SP(0.16, MAT.ledCyan, 8, [-10, 17.6, 3.1]);
  rig.add(beacon2);

  return addComponent({
    id: 'gas', name: '煤气净化与除尘', en: 'GAS CLEANING SYSTEM',
    desc: '高炉粗煤气经重力除尘器除去大颗粒后进入布袋除尘器精除尘，净煤气送热风炉与管网回用。系统配套烟囱放散、灰仓输灰与在线浓度监测。',
    specs: [
      ['粗煤气量', '≈ 760 000 m³/h'], ['除尘效率', '≥ 99.9 %'], ['出口含尘', '≤ 5 mg/m³'],
      ['烟囱高度', '45 m'], ['净煤气热值', '3.2 MJ/m³'], ['系统压损', '≤ 12 kPa'],
    ],
    tags: ['煤气回收', '干法除尘', '超低排放'],
    root,
    exploders: [{ obj: rig, dir: new THREE.Vector3(0.12, 0.16, -1), dist: 15 }],
    anchor: new THREE.Vector3(-2, 28, -6),
    tagSide: [-150, -46],
  });
}
