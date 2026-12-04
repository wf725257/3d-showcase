/* ============================================================================
   NEXUS AERO · 液氧煤油发动机组件注册与主承力结构
   ============================================================================ */
const engineRoot = group();
engineRoot.position.y = 6;
scene.add(engineRoot);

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
  engineRoot.add(cfg.root);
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

/* ------------------------------ 机械细节辅助 ------------------------------ */
function boltRing(parent, radius, y, count, mat = MAT.dark, size = 0.085) {
  const geos = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const g = new THREE.CylinderGeometry(size, size, 0.13, 6);
    g.translate(Math.cos(a) * radius, y, Math.sin(a) * radius);
    geos.push(g);
  }
  parent.add(M(mergeGeo(geos), mat));
}

function flange(parent, radius, y, thick = 0.18, bolts = 16) {
  parent.add(CY(radius, radius, thick, MAT.hullDark, 40, [0, y, 0]));
  boltRing(parent, radius - 0.16, y + thick * 0.5, bolts, MAT.dark, 0.055);
}

function pipeMesh(parent, pts, r, mat, seg = 44) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 8, false), mat);
  parent.add(mesh);
  return { mesh, curve };
}

function bellowsPipe(parent, a, b, radius, count, mat = MAT.hullDark) {
  const from = new THREE.Vector3(a[0], a[1], a[2]);
  const to = new THREE.Vector3(b[0], b[1], b[2]);
  const mid = from.clone().add(to).multiplyScalar(0.5);
  const len = from.distanceTo(to);
  const g = new THREE.Group();
  g.position.copy(mid);
  g.lookAt(to);
  for (let i = 0; i < count; i++) {
    const z = -len / 2 + (i + 0.5) * (len / count);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.24, 6, 16), mat);
    ring.position.z = z;
    g.add(ring);
  }
  const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, len, 14, 1), mat);
  core.rotation.x = Math.PI / 2;
  g.add(core);
  parent.add(g);
  return g;
}

/* ------------------------------ 喷管型面 ------------------------------ */
const NOZZLE_PROFILE = [
  [6.00, 1.50], [5.72, 2.55], [5.34, 3.75], [4.86, 5.05], [4.24, 6.45],
  [3.56, 7.85], [2.90, 9.15], [2.34, 10.35], [1.98, 11.35], [1.74, 12.30], [1.64, 13.05],
];
const CHAMBER_PROFILE = [
  [1.64, 13.05], [1.78, 13.55], [1.98, 14.30], [2.14, 15.40], [2.18, 16.10],
  [2.18, 19.70], [2.22, 20.25], [2.40, 20.80], [2.40, 21.25],
];

function profileR(profile, y) {
  for (let i = 1; i < profile.length; i++) {
    if (y <= profile[i][1]) {
      const a = profile[i - 1], b = profile[i];
      const t = (y - a[1]) / Math.max(0.0001, b[1] - a[1]);
      return lerp(a[0], b[0], t);
    }
  }
  return profile[profile.length - 1][0];
}
const nozzleR = (y) => profileR(NOZZLE_PROFILE, y);

/* ============================================================================
   01 · 推力室（燃烧室 + 喷管 + 再生冷却）
   ============================================================================ */
function buildThrustChamber() {
  const root = group([0, 0, 0]);
  const fixed = group();
  root.add(fixed);

  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x8d4f2c, metalness: 0.92, roughness: 0.42,
    emissive: 0xff3d05, emissiveIntensity: 0.0, side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x7a8797, metalness: 0.98, roughness: 0.29,
    emissive: 0xff3d05, emissiveIntensity: 0.0, side: THREE.DoubleSide,
  });
  world.linerMat = linerMat;
  world.nozzleSkinMat = skinMat;

  // ---------- 内衬（固定，点火时发红）----------
  const linerNozzlePts = NOZZLE_PROFILE.map(p => new THREE.Vector2(p[0] - 0.075, p[1]));
  const linerNozzle = new THREE.Mesh(new THREE.LatheGeometry(linerNozzlePts, 64), linerMat);
  fixed.add(linerNozzle);
  const linerChamberPts = CHAMBER_PROFILE.map(p => new THREE.Vector2(Math.max(0.6, p[0] - 0.075), p[1]));
  const linerChamber = new THREE.Mesh(new THREE.LatheGeometry(linerChamberPts, 64), linerMat);
  fixed.add(linerChamber);

  // 喷管出口高温唇环
  fixed.add(TO(5.95, 0.14, MAT.copperNozzle, 64, 8, [0, 1.55, 0], [Math.PI / 2, 0, 0]));
  const exitGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff7a28, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
  });
  world.exitGlowMat = exitGlowMat;
  const exitDisc = new THREE.Mesh(new THREE.CircleGeometry(5.9, 48), exitGlowMat);
  exitDisc.rotation.x = Math.PI / 2;
  exitDisc.position.y = 1.62;
  fixed.add(exitDisc);

  // 燃烧室燃气核心（拆解后可见）
  const gasMat = new THREE.MeshBasicMaterial({ color: 0xffc08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  world.gasCoreMat = gasMat;
  const gasCore = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 7.6, 32, 1, true), gasMat);
  gasCore.position.y = 17.0;
  fixed.add(gasCore);

  // ---------- 燃烧室外壳（整体上移拆解）----------
  const chamberShell = group();
  root.add(chamberShell);
  const chamberPts = CHAMBER_PROFILE.map(p => new THREE.Vector2(p[0], p[1]));
  const chamberGeo = new THREE.LatheGeometry(chamberPts, 64);
  chamberShell.add(M(chamberGeo, skinMat));
  for (const y of [14.2, 16.0, 18.2, 20.1]) {
    chamberShell.add(TO(profileR(CHAMBER_PROFILE, y) + 0.06, 0.075, MAT.steel, 64, 6, [0, y, 0], [Math.PI / 2, 0, 0]));
  }
  // 纵向加强肋
  const ribs = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const r = 2.19;
    const g = new THREE.BoxGeometry(0.08, 5.6, 0.14);
    g.translate(Math.cos(a) * r, 17.0, Math.sin(a) * r);
    ribs.push(g);
  }
  chamberShell.add(M(mergeGeo(ribs), MAT.hullDark));
  flange(chamberShell, 2.52, 14.0, 0.16, 20);
  flange(chamberShell, 2.46, 20.9, 0.22, 24);
  // 冷却剂集液环
  chamberShell.add(TO(2.36, 0.18, MAT.copper, 64, 8, [0, 15.1, 0], [Math.PI / 2, 0, 0]));
  // 传感器与检测接口
  for (const [ang, yy] of [[0.4, 15.2], [2.2, 18.0], [4.0, 19.4]]) {
    const x = Math.cos(ang) * 2.25, z = Math.sin(ang) * 2.25;
    chamberShell.add(CY(0.14, 0.14, 0.42, MAT.brass, 10, [x, yy, z], [0, 0, 0]));
    chamberShell.add(B(0.24, 0.08, 0.16, MAT.ledCyan, [x * 1.05, yy + 0.28, z * 1.05]));
  }
  // 警示铭牌
  chamberShell.add(B(0.9, 0.36, 0.06, MAT.warning, [0, 17.5, 2.23]));
  chamberShell.add(B(0.7, 0.22, 0.05, MAT.dark, [0, 17.5, 2.27]));

  // ---------- 喷管 4 个扇区（径向拆解）----------
  const sectors = [];
  const sectorAngle = Math.PI / 2;
  for (let s = 0; s < 4; s++) {
    const phiStart = s * sectorAngle + 0.018;
    const phiLength = sectorAngle - 0.036;
    const g = group();
    sectors.push(g);
    root.add(g);

    const pts = NOZZLE_PROFILE.map(p => new THREE.Vector2(p[0], p[1]));
    const geo = new THREE.LatheGeometry(pts, 20, phiStart, phiLength);
    g.add(M(geo, skinMat));

    // 冷却管束（每扇区 4 根）
    for (let i = 0; i < 4; i++) {
      const ang = phiStart + ((i + 0.5) / 4) * phiLength;
      const cps = [];
      for (let k = 0; k <= 10; k++) {
        const y = lerp(2.2, 12.7, k / 10);
        const r = nozzleR(y) + 0.15;
        cps.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
      }
      const curve = new THREE.CatmullRomCurve3(cps);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.062, 6, false), MAT.copperNozzle));
    }

    // 环箍
    for (const y of [3.2, 5.6, 8.2, 10.8]) {
      const rg = group([0, y, 0], [0, phiStart, 0]);
      const r = nozzleR(y) + 0.11;
      rg.add(TO(r, 0.075, MAT.steel, 24, 6, [0, 0, 0], [Math.PI / 2, 0, 0]));
      g.add(rg);
    }
    // 出口加强环
    const eg = group([0, 1.62, 0], [0, phiStart, 0]);
    eg.add(TO(6.0, 0.13, MAT.steel, 28, 8, [0, 0, 0], [Math.PI / 2, 0, 0]));
    g.add(eg);
  }

  // 喷管出口处的冷却剂集流环（固定）
  fixed.add(TO(6.1, 0.2, MAT.copper, 72, 8, [0, 2.2, 0], [Math.PI / 2, 0, 0]));

  const comp = addComponent({
    id: 'chamber', name: '推力室', en: 'THRUST CHAMBER',
    desc: '由燃烧室与收敛-扩张喷管组成。液氧与煤油在燃烧室内混合燃烧，生成约 3 600 K 的高温燃气，经喉部加速后在喷管中膨胀至超音速，将内能转化为推力。',
    specs: [
      ['燃烧室压力', '18.0 MPa'], ['燃烧温度', '3 600 K'], ['喉部直径', '0.32 m'],
      ['喷管面积比', '35 : 1'], ['喷管出口直径', '1.50 m'], ['冷却方式', '再生冷却'],
    ],
    tags: ['高温高压', '再生冷却', '超音速喷管'],
    root,
    exploders: sectors.map((g, i) => {
      const mid = i * sectorAngle + sectorAngle / 2;
      return {
        obj: g,
        dir: new THREE.Vector3(Math.cos(mid), 0, Math.sin(mid)),
        dist: 7.6,
        rot: new THREE.Vector3(0, 0, 0),
      };
    }).concat([{ obj: chamberShell, dir: new THREE.Vector3(0, 1, 0), dist: 7.5 }]),
    anchor: new THREE.Vector3(0, 7.4, 0),
    tagSide: [-170, 40],
  });
  world.chamberComp = comp;
  world.chamberShell = chamberShell;
  world.nozzleSectors = sectors;
  return comp;
}

/* ============================================================================
   02 · 喷注器
   ============================================================================ */
function buildInjector() {
  const root = group([0, 0, 0]);
  const lift = group();
  root.add(lift);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x9eabb9, metalness: 0.98, roughness: 0.28 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0x7a4326, metalness: 0.9, roughness: 0.45, emissive: 0xff4a08, emissiveIntensity: 0,
  });
  world.injectorFaceMat = faceMat;

  // 喷注器盘体
  lift.add(CY(2.68, 2.68, 0.52, bodyMat, 64, [0, 21.55, 0]));
  lift.add(CY(2.44, 2.68, 0.24, bodyMat, 64, [0, 21.18, 0]));
  boltRing(lift, 2.44, 21.84, 28, MAT.dark, 0.065);
  // 顶部集液腔
  lift.add(CY(2.28, 2.42, 0.52, bodyMat, 64, [0, 22.0, 0]));
  lift.add(TO(2.2, 0.14, MAT.copper, 64, 8, [0, 22.28, 0], [Math.PI / 2, 0, 0]));
  lift.add(CY(1.1, 1.1, 0.16, MAT.hullDark, 32, [0, 22.32, 0]));
  boltRing(lift, 2.1, 22.34, 16, MAT.dark, 0.05);
  // 液氧/煤油入口法兰（顶部）
  lift.add(CY(0.42, 0.42, 0.5, MAT.loxPipe, 16, [-0.95, 22.55, 0]));
  lift.add(CY(0.34, 0.34, 0.5, MAT.keroPipe, 16, [0.75, 22.55, 0.45]));
  // 两侧检测接口
  for (const a of [0.5, 2.1, 3.7, 5.2]) {
    lift.add(CY(0.11, 0.11, 0.34, MAT.brass, 8, [Math.cos(a) * 2.55, 21.65, Math.sin(a) * 2.55], [0, 0, Math.PI / 2]));
  }
  // 底部喷嘴阵列（同轴离心式）
  const nozzles = [];
  const nozzleGeo = new THREE.CylinderGeometry(0.075, 0.095, 0.22, 8);
  const addNozzle = (x, z) => {
    const g = nozzleGeo.clone();
    g.translate(x, 21.12, z);
    nozzles.push(g);
  };
  addNozzle(0, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    addNozzle(Math.cos(a) * 0.65, Math.sin(a) * 0.65);
  }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + 0.1;
    addNozzle(Math.cos(a) * 1.28, Math.sin(a) * 1.28);
  }
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    addNozzle(Math.cos(a) * 1.9, Math.sin(a) * 1.9);
  }
  lift.add(M(mergeGeo(nozzles), faceMat));
  // 喷嘴面板底环
  lift.add(TO(2.35, 0.1, MAT.copperNozzle, 64, 6, [0, 21.07, 0], [Math.PI / 2, 0, 0]));

  const comp = addComponent({
    id: 'injector', name: '喷注器', en: 'INJECTOR HEAD',
    desc: '推进剂进入燃烧室前的最后一道组件。同轴离心式喷嘴将液氧与煤油雾化、按 2.6 的混合比均匀喷入燃烧室，并通过面板液腔实现冷却与声学稳定。',
    specs: [
      ['喷嘴型式', '同轴离心式'], ['喷嘴数量', '216 个'], ['喷注压降', '1.8 MPa'],
      ['混合比 O/F', '2.60'], ['面板直径', '0.50 m'], ['面速度', '38 m/s'],
    ],
    tags: ['雾化喷注', '同轴离心', '声学稳定'],
    root,
    exploders: [{ obj: lift, dir: new THREE.Vector3(0, 1, 0), dist: 11.5 }],
    anchor: new THREE.Vector3(0, 22.2, 0),
    tagSide: [130, -38],
  });
  world.injectorComp = comp;
  return comp;
}

/* ============================================================================
   03 · 液氧涡轮泵
   ============================================================================ */
function impeller(parent, radius, y, blades, mat) {
  const g = group([0, y, 0]);
  g.add(CY(radius * 0.28, radius * 0.34, 0.55, MAT.hullDark, 20, [0, 0, 0]));
  const geos = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const b = new THREE.BoxGeometry(radius * 0.62, 0.5, 0.14);
    b.translate(radius * 0.58, 0, 0);
    b.rotateY(-a);
    b.translate(0, 0, 0);
    b.rotateZ(0.22);
    geos.push(b);
  }
  g.add(M(mergeGeo(geos), mat));
  parent.add(g);
  return g;
}

function buildOxPump() {
  const root = group([-4.35, 0, 0.15]);
  const shell = group();
  const core = group();
  root.add(shell, core);

  const pumpBodyMat = new THREE.MeshStandardMaterial({ color: 0x9aa9b9, metalness: 0.98, roughness: 0.29 });

  // 泵壳
  shell.add(CY(1.5, 1.62, 3.2, pumpBodyMat, 40, [0, 24.6, 0]));
  shell.add(CY(1.28, 1.5, 0.65, pumpBodyMat, 40, [0, 26.35, 0]));
  shell.add(CY(1.18, 1.28, 0.55, pumpBodyMat, 40, [0, 22.9, 0]));
  // 蜗壳环
  shell.add(TO(1.62, 0.42, MAT.hullDark, 48, 10, [0, 24.35, 0], [Math.PI / 2, 0, 0]));
  shell.add(TO(1.2, 0.18, MAT.steel, 48, 8, [0, 25.85, 0], [Math.PI / 2, 0, 0]));
  // 法兰
  flange(shell, 1.72, 26.55, 0.18, 20);
  flange(shell, 1.52, 22.72, 0.18, 18);
  flange(shell, 1.5, 23.2, 0.12, 16);
  // 泵入口弯管
  pipeMesh(shell, [
    [-0.2, 27.0, 0.15], [-1.2, 27.1, 0.15], [-2.1, 26.7, 0.15], [-2.5, 26.1, 0.15],
  ], 0.55, MAT.loxPipe);
  // 泵出口管
  pipeMesh(shell, [
    [-1.2, 23.0, 0.15], [-2.2, 22.7, 0.3], [-2.9, 23.4, 0.45], [-2.9, 24.2, 0.5],
  ], 0.34, MAT.loxPipe);
  // 齿轮箱
  shell.add(B(2.5, 1.4, 2.0, MAT.frame, [0, 27.35, 0]));
  shell.add(B(2.1, 0.9, 1.6, MAT.hullDark, [0, 28.05, 0]));
  shell.add(CY(0.18, 0.18, 2.4, MAT.steel, 10, [0, 28.0, 0], [Math.PI / 2, 0, 0]));
  // 涡轮壳
  shell.add(CY(1.18, 1.38, 2.1, MAT.hull, 32, [0, 29.3, 0]));
  shell.add(CY(0.9, 1.18, 0.55, MAT.hullDark, 32, [0, 30.45, 0]));
  for (const y of [28.6, 29.4, 30.1]) {
    shell.add(TO(1.22, 0.08, MAT.steel, 48, 6, [0, y, 0], [Math.PI / 2, 0, 0]));
  }
  flange(shell, 1.4, 30.75, 0.16, 18);
  // 涡轮排气管
  pipeMesh(shell, [
    [-0.9, 29.2, 0.15], [-2.1, 29.6, 0.7], [-3.2, 28.8, 1.8], [-3.4, 27.0, 2.4],
  ], 0.5, MAT.hullDark);
  // 转速传感器
  shell.add(CY(0.15, 0.15, 0.5, MAT.brass, 8, [1.35, 28.6, 0.5], [0, 0, Math.PI / 2]));
  shell.add(B(0.5, 0.16, 0.3, MAT.ledCyan, [1.55, 28.6, 0.5]));
  // 铭牌
  shell.add(B(0.8, 0.3, 0.05, MAT.warning, [0, 24.3, 1.63]));
  shell.add(B(0.6, 0.18, 0.04, MAT.dark, [0, 24.3, 1.66]));

  // 叶轮（固定，拆解后可见）
  const spin = impeller(core, 1.28, 24.3, 12, MAT.brass);
  world.oxSpin = spin;
  core.add(CY(0.22, 0.22, 3.2, MAT.steel, 12, [0, 25.5, 0]));

  const comp = addComponent({
    id: 'oxpump', name: '液氧涡轮泵', en: 'LOX TURBOPUMP',
    desc: '液氧涡轮泵由单级冲击式涡轮驱动离心泵，将液氧从贮箱压力增压至 22 MPa 以上，经主阀输送至喷注器。涡轮与泵同轴，转速约 18 000 rpm。',
    specs: [
      ['型式', '离心泵 + 单级涡轮'], ['额定转速', '18 000 rpm'], ['液氧流量', '320 kg/s'],
      ['泵扬程', '22 MPa'], ['涡轮功率', '25 MW'], ['轴承', '液氧自润滑'],
    ],
    tags: ['高速旋转', '液氧介质', '同轴涡轮'],
    root,
    exploders: [{ obj: shell, dir: new THREE.Vector3(0, 1, 0), dist: 6.5 }],
    anchor: new THREE.Vector3(0, 27.4, 0),
    tagSide: [-160, -80],
  });
  world.oxPumpComp = comp;
  return comp;
}

/* ============================================================================
   04 · 煤油泵
   ============================================================================ */
function buildFuelPump() {
  const root = group([-5.0, 0, -0.35]);
  const shell = group();
  const core = group();
  root.add(shell, core);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x9aa7b4, metalness: 0.98, roughness: 0.3 });

  shell.add(CY(1.3, 1.45, 2.7, bodyMat, 40, [0, 20.0, 0]));
  shell.add(CY(1.08, 1.3, 0.55, bodyMat, 40, [0, 21.35, 0]));
  shell.add(CY(1.0, 1.08, 0.5, bodyMat, 40, [0, 18.6, 0]));
  shell.add(TO(1.42, 0.36, MAT.hullDark, 44, 10, [0, 19.8, 0], [Math.PI / 2, 0, 0]));
  flange(shell, 1.55, 21.6, 0.18, 18);
  flange(shell, 1.32, 18.4, 0.16, 16);
  // 入口弯管
  pipeMesh(shell, [
    [-1.0, 21.9, -0.35], [-1.9, 21.8, -0.35], [-2.5, 21.2, -0.35],
  ], 0.45, MAT.keroPipe);
  // 出口管
  pipeMesh(shell, [
    [1.0, 18.7, -0.35], [1.8, 18.3, -0.2], [2.3, 19.2, 0.1], [2.4, 20.1, 0.2],
  ], 0.3, MAT.keroPipe);
  // 齿轮箱连接轴
  shell.add(CY(0.16, 0.16, 3.4, MAT.steel, 8, [0, 22.8, 0]));
  shell.add(B(1.6, 1.0, 1.4, MAT.frame, [0, 22.3, 0]));
  shell.add(TO(0.7, 0.12, MAT.brass, 32, 6, [0, 22.3, 0]));
  // 铭牌与警示带
  shell.add(B(0.7, 0.26, 0.05, MAT.warning, [0, 19.4, 1.45]));
  shell.add(B(0.5, 0.14, 0.04, MAT.dark, [0, 19.4, 1.48]));

  const spin = impeller(core, 1.1, 19.8, 10, MAT.brass);
  world.fuelSpin = spin;
  core.add(CY(0.2, 0.2, 2.4, MAT.steel, 12, [0, 20.4, 0]));

  return addComponent({
    id: 'fuelpump', name: '煤油泵', en: 'KEROSENE PUMP',
    desc: '与液氧泵同轴驱动的离心式煤油泵，将煤油增压至 26 MPa 后送入主阀与再生冷却夹套。煤油同时作为喷管冷却剂，吸热后返回喷注器。',
    specs: [
      ['型式', '离心泵'], ['额定转速', '18 000 rpm'], ['煤油流量', '125 kg/s'],
      ['泵扬程', '26 MPa'], ['效率', '72 %'], ['密封', '机械密封 + 吹除'],
    ],
    tags: ['煤油介质', '再生冷却', '同轴驱动'],
    root,
    exploders: [{ obj: shell, dir: new THREE.Vector3(0, 1, 0), dist: 5.5 }],
    anchor: new THREE.Vector3(0, 20.2, 0),
    tagSide: [-160, 50],
  });
}
