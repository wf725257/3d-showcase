/* ============================================================================
   05 · 燃气发生器
   ============================================================================ */
function buildGasGenerator() {
  const root = group([4.3, 0, 0.15]);
  const shell = group();
  const core = group();
  root.add(shell, core);

  shell.add(CY(0.92, 1.0, 1.9, MAT.inconel, 28, [0, 21.2, 0]));
  shell.add(CY(0.68, 0.92, 0.55, MAT.hullDark, 28, [0, 22.4, 0]));
  shell.add(CO(0.95, 1.5, MAT.hullDark, 24, [0, 19.45, 0], [Math.PI, 0, 0]));
  shell.add(TO(1.02, 0.1, MAT.steel, 32, 6, [0, 21.9, 0], [Math.PI / 2, 0, 0]));
  shell.add(TO(0.92, 0.1, MAT.steel, 32, 6, [0, 20.3, 0], [Math.PI / 2, 0, 0]));
  flange(shell, 1.12, 22.72, 0.16, 14);
  // 顶部喷注器
  shell.add(CY(0.78, 0.78, 0.28, MAT.copper, 24, [0, 22.95, 0]));
  boltRing(shell, 0.86, 23.12, 10, MAT.dark, 0.045);
  // 火炬点火器
  shell.add(CY(0.16, 0.16, 0.8, MAT.brass, 8, [0.72, 23.5, 0.3], [0, 0, 0.3]));
  shell.add(SP(0.2, MAT.ledRed, 8, [0.95, 23.75, 0.35]));
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.95, 23.75, 0.35),
    new THREE.Vector3(1.5, 24.2, 0.8),
    new THREE.Vector3(2.2, 23.6, 1.2),
    new THREE.Vector3(2.4, 22.4, 1.4),
  ]);
  shell.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 16, 0.06, 6, false), MAT.rubber));
  // 供应管接口
  shell.add(CY(0.24, 0.24, 0.5, MAT.hullDark, 12, [-0.7, 22.7, 0.1], [0, 0, Math.PI / 2]));
  shell.add(B(0.5, 0.2, 0.04, MAT.warning, [0.6, 20.9, 0.93]));

  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  world.ggGlowMat = glowMat;
  const ggLiner = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 1.5, 24, 1, true), glowMat);
  ggLiner.position.y = 21.1;
  core.add(ggLiner);
  // 小喷口燃气
  const ggExit = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 20, 1, true), glowMat);
  ggExit.position.y = 18.0;
  ggExit.rotation.x = Math.PI;
  core.add(ggExit);

  return addComponent({
    id: 'gg', name: '燃气发生器', en: 'GAS GENERATOR',
    desc: '富燃燃气发生器为涡轮提供驱动工质。少量液氧与煤油在此燃烧，生成约 900 K 的高温富燃燃气，经导管进入涡轮做功后排出。',
    specs: [
      ['循环方式', '富燃燃气发生器'], ['燃气温度', '900 K'], ['燃气流量', '25 kg/s'],
      ['工作压力', '24 MPa'], ['点火方式', '火炬点火'], ['室压', '24 MPa'],
    ],
    tags: ['涡轮工质', '富燃燃烧', '独立点火'],
    root,
    exploders: [{ obj: shell, dir: new THREE.Vector3(0, 1, 0), dist: 5.5 }],
    anchor: new THREE.Vector3(0, 21.2, 0),
    tagSide: [140, -40],
  });
}

/* ============================================================================
   06 · 主阀组
   ============================================================================ */
function valveAssembly(parent, x, y, z, radius, label, matBand) {
  const g = group([x, y, z]);
  g.add(SP(radius, MAT.hull, 20, [0, 0, 0]));
  g.add(CY(radius * 0.72, radius * 0.72, radius * 1.3, MAT.hullDark, 20, [0, 0, 0], [0, 0, Math.PI / 2]));
  g.add(CY(radius * 0.62, radius * 0.62, radius * 1.5, MAT.hullDark, 20, [0, 0, 0], [Math.PI / 2, 0, 0]));
  g.add(TO(radius * 0.9, radius * 0.1, MAT.steel, 28, 6, [0, 0, 0], [Math.PI / 2, 0, 0]));
  // 阀杆与作动筒
  const act = group([0, radius * 1.1, 0]);
  act.add(CY(radius * 0.42, radius * 0.42, radius * 1.8, MAT.hullDark, 16, [0, radius * 0.9, 0]));
  act.add(CY(radius * 0.55, radius * 0.55, 0.18, MAT.brass, 16, [0, radius * 1.82, 0]));
  act.add(CY(radius * 0.12, radius * 0.12, 0.7, MAT.steel, 8, [0, radius * 1.95, 0]));
  act.add(B(radius * 0.8, 0.14, radius * 0.4, matBand, [0, radius * 1.4, radius * 0.4]));
  g.add(act);
  // 位置指示器
  g.add(CY(0.1, 0.1, 0.24, MAT.ledRed, 8, [radius * 0.95, radius * 0.55, 0]));
  g.add(B(radius * 0.6, 0.16, 0.05, MAT.warning, [0, -radius * 0.75, radius * 0.78]));
  parent.add(g);
  return { group: g, act };
}

function buildValves() {
  const root = group([0, 0, 0]);
  const ox = valveAssembly(root, -2.9, 25.0, 0.55, 0.58, 'LOX', MAT.loxBand);
  const fuel = valveAssembly(root, -3.45, 21.0, 0.55, 0.5, 'RP-1', MAT.keroBand);

  return addComponent({
    id: 'valves', name: '主阀组', en: 'MAIN VALVE ASSEMBLY',
    desc: '液氧主阀与煤油主阀控制推进剂进入喷注器的通断。气动作动筒在 0.15 s 内完成开启，阀位信号参与试车时序联锁与紧急关机。',
    specs: [
      ['阀型式', '气动球阀'], ['通径', 'DN80 / DN60'], ['响应时间', '0.15 s'],
      ['工作压力', '30 MPa'], ['介质', '液氧 / 煤油'], ['控制气源', '氮气 25 MPa'],
    ],
    tags: ['快速响应', '时序联锁', '气动控制'],
    root,
    exploders: [
      { obj: ox.act, dir: new THREE.Vector3(0, 1, 0), dist: 3.2 },
      { obj: fuel.act, dir: new THREE.Vector3(0, 1, 0), dist: 2.8 },
    ],
    anchor: new THREE.Vector3(-3.1, 24.0, 0.55),
    tagSide: [110, -100],
  });
}

/* ============================================================================
   07 · 推进剂管路
   ============================================================================ */
function buildPlumbing() {
  const root = group([0, 0, 0]);
  const loxGroup = group();
  const keroGroup = group();
  const auxGroup = group();
  root.add(loxGroup, keroGroup, auxGroup);

  world.loxCues = [];
  world.keroCues = [];

  const addLox = (pts, r = 0.32) => {
    const p = pipeMesh(loxGroup, pts, r, MAT.loxPipe, 46);
    world.loxCues.push({ curve: p.curve, radius: r * 1.04 });
    return p;
  };
  const addKero = (pts, r = 0.3) => {
    const p = pipeMesh(keroGroup, pts, r, MAT.keroPipe, 46);
    world.keroCues.push({ curve: p.curve, radius: r * 1.04 });
    return p;
  };

  // 液氧主入口（贮箱 → 氧泵）
  addLox([
    [-6.55, 35.4, 0.15], [-6.55, 32.2, 0.15], [-6.55, 29.4, 0.15],
    [-6.2, 27.9, 0.15], [-5.5, 27.1, 0.15], [-4.9, 26.9, 0.15],
  ], 0.42);
  bellowsPipe(loxGroup, [-6.55, 33.9, 0.15], [-6.55, 31.2, 0.15], 0.5, 6, MAT.loxPipe);
  // 氧泵出口 → 氧主阀 → 喷注器
  addLox([
    [-5.55, 23.1, 0.3], [-4.7, 23.5, 0.42], [-3.9, 24.2, 0.5],
    [-3.3, 24.8, 0.55], [-2.9, 25.2, 0.55], [-2.9, 25.7, 0.55],
    [-2.3, 24.5, 0.4], [-1.3, 23.3, 0.25], [-0.3, 22.8, 0.15], [0, 22.6, 0.1],
  ], 0.28);
  // 再生冷却回路（沿喷管外侧下行）
  addLox([
    [-5.6, 23.0, 0.3], [-7.0, 19.5, 1.6], [-7.3, 14.0, 2.6], [-7.4, 9.0, 3.2],
    [-7.2, 5.0, 3.4], [-6.4, 3.0, 3.8], [-4.0, 2.3, 5.2], [0, 2.2, 6.3],
    [3.6, 2.4, 4.9], [6.4, 3.4, 2.6], [7.2, 6.0, 0.8], [7.0, 11.0, -0.4],
    [6.2, 17.0, 0.6], [4.5, 20.2, 0.8], [2.6, 21.8, 0.6], [1.5, 22.3, 0.35], [0.6, 22.6, 0.2],
  ], 0.14);

  // 煤油主入口（贮箱 → 煤油泵）
  addKero([
    [-8.45, 35.4, -0.35], [-8.45, 31.4, -0.35], [-8.45, 27.0, -0.35],
    [-7.8, 24.6, -0.35], [-6.8, 22.8, -0.35], [-5.9, 22.2, -0.35], [-5.3, 22.0, -0.35],
  ], 0.38);
  bellowsPipe(keroGroup, [-8.45, 34.0, -0.35], [-8.45, 31.2, -0.35], 0.46, 6, MAT.keroPipe);
  // 煤油泵出口 → 煤油主阀 → 喷注器
  addKero([
    [-4.0, 18.6, -0.2], [-3.4, 18.1, 0.05], [-2.6, 18.6, 0.28],
    [-2.2, 19.4, 0.42], [-2.6, 20.4, 0.55], [-3.45, 20.6, 0.55],
    [-3.45, 21.4, 0.55], [-2.5, 21.8, 0.42], [-1.3, 22.1, 0.25], [0.2, 22.5, 0.1],
  ], 0.26);
  // 燃气发生器供应
  addKero([
    [-4.4, 23.2, 0.25], [-2.4, 24.5, 0.35], [0.2, 24.4, 0.5],
    [2.2, 23.6, 0.6], [3.7, 22.9, 0.35], [4.3, 22.3, 0.2],
  ], 0.16);
  // 增压/吹除气管
  const purge = pipeMesh(auxGroup, [
    [-6.2, 32.6, 1.0], [-5.2, 30.0, 1.3], [-4.4, 26.6, 1.2], [-3.4, 24.8, 1.0],
    [-2.4, 23.6, 1.0], [-1.0, 23.2, 1.0],
  ], 0.09, MAT.steel);
  pipeMesh(auxGroup, [
    [6.8, 33.0, -1.2], [5.2, 31.0, -1.2], [3.4, 25.0, -0.8], [2.6, 22.4, -0.4],
  ], 0.08, MAT.steel);

  // 卡箍
  const clampGeo = [];
  for (const y of [29.6, 30.6, 31.6]) {
    const t = new THREE.TorusGeometry(0.47, 0.045, 5, 14);
    t.rotateX(Math.PI / 2);
    t.translate(-6.55, y, 0.15);
    clampGeo.push(t);
  }
  for (const y of [29.4, 30.4, 31.4]) {
    const t = new THREE.TorusGeometry(0.43, 0.042, 5, 14);
    t.rotateX(Math.PI / 2);
    t.translate(-8.45, y, -0.35);
    clampGeo.push(t);
  }
  root.add(M(mergeGeo(clampGeo), MAT.dark));

  return addComponent({
    id: 'plumbing', name: '推进剂管路', en: 'PROPELLANT FEED LINES',
    desc: '连接贮箱、涡轮泵、主阀与喷注器的推进剂输送系统。液氧管包覆绝热层并设波纹管补偿，煤油管参与再生冷却回路，全部管路按 32 MPa 工作压力设计。',
    specs: [
      ['材料', '0Cr18Ni9 不锈钢'], ['通径', 'DN100 / DN80'], ['工作压力', '32 MPa'],
      ['液氧温度', '90 K'], ['补偿形式', '金属波纹管'], ['绝热', '多层包覆'],
    ],
    tags: ['低温输送', '波纹补偿', '再生冷却'],
    root,
    exploders: [
      { obj: loxGroup, dir: new THREE.Vector3(-1, 0.18, 0.1), dist: 5.2 },
      { obj: keroGroup, dir: new THREE.Vector3(-0.9, 0.1, -0.3), dist: 4.6 },
      { obj: auxGroup, dir: new THREE.Vector3(0, 0.8, 1), dist: 3.2 },
    ],
    anchor: new THREE.Vector3(-6.4, 30.5, 0.2),
    tagSide: [-180, 10],
  });
}

/* ============================================================================
   08 · 万向节与摆动机构
   ============================================================================ */
function buildGimbal() {
  const root = group([0, 0, 0]);
  const ring = group();
  const acts = group();
  root.add(ring, acts);

  ring.add(CY(1.35, 1.5, 0.5, MAT.hullDark, 32, [0, 23.15, 0]));
  ring.add(TO(1.05, 0.16, MAT.steel, 48, 8, [0, 23.55, 0], [Math.PI / 2, 0, 0]));
  ring.add(CY(0.55, 0.55, 0.3, MAT.brass, 24, [0, 23.55, 0]));
  // 十字轴
  ring.add(CY(0.17, 0.17, 2.5, MAT.steel, 10, [0, 23.55, 0], [0, 0, Math.PI / 2]));
  ring.add(CY(0.17, 0.17, 2.5, MAT.steel, 10, [0, 23.55, 0], [Math.PI / 2, 0, 0]));
  ring.add(CY(1.25, 1.35, 0.4, MAT.hull, 32, [0, 23.9, 0]));
  ring.add(CY(1.0, 1.0, 0.2, MAT.hullDark, 28, [0, 24.15, 0]));
  boltRing(ring, 1.12, 24.2, 12, MAT.dark, 0.05);

  // 两台伺服作动器
  for (const s of [-1, 1]) {
    const ag = group([2.55 * s, 24.0, 0], [0, 0, 0.06 * s]);
    const act = group();
    act.add(CY(0.3, 0.3, 2.0, MAT.hullDark, 16, [0, 1.0, 0]));
    act.add(CY(0.38, 0.38, 0.22, MAT.brass, 16, [0, 2.1, 0]));
    act.add(CY(0.12, 0.12, 1.4, MAT.steel, 8, [0, 2.6, 0]));
    act.add(SP(0.2, MAT.steel, 10, [0, 3.3, 0]));
    act.add(B(0.5, 0.14, 0.3, MAT.ledCyan, [0.3, 1.4, 0.2]));
    ag.add(act);
    // 上下连接耳片
    ag.add(B(0.5, 0.3, 0.5, MAT.steel, [0, 3.45, 0]));
    ag.add(B(0.5, 0.3, 0.5, MAT.steel, [0, -0.15, 0]));
    acts.add(ag);
    if (s < 0) world.actuatorL = ag; else world.actuatorR = ag;
  }
  // 高压油管
  for (const s of [-1, 1]) {
    pipeMesh(acts, [
      [2.8 * s, 24.2, 0.4], [3.1 * s, 25.4, 0.7], [2.9 * s, 27.4, 0.9], [2.4 * s, 30.5, 0.9],
    ], 0.07, MAT.rubber, 26);
  }

  return addComponent({
    id: 'gimbal', name: '万向节与摆动机构', en: 'GIMBAL & ACTUATION',
    desc: '十字轴万向节承受全部推力并允许发动机在俯仰、偏航方向摆动。两台伺服作动器按飞控指令推动喷管，实现推力矢量控制，摆角 ±8°。',
    specs: [
      ['摆角范围', '± 8°'], ['作动器行程', '120 mm'], ['摆动力', '18 kN'],
      ['伺服频率', '2 Hz'], ['轴承型式', '十字轴'], ['承力', '1 200 kN'],
    ],
    tags: ['推力矢量', '伺服控制', '十字轴'],
    root,
    exploders: [
      { obj: ring, dir: new THREE.Vector3(0, 1, 0), dist: 3.0 },
      { obj: acts, dir: new THREE.Vector3(0, 0.4, 0), dist: 2.2 },
    ],
    anchor: new THREE.Vector3(0, 24.0, 0),
    tagSide: [130, -130],
  });
}

/* ============================================================================
   09 · 推力架
   ============================================================================ */
function buildThrustFrame() {
  const root = group([0, 0, 0]);
  const ring = group();
  root.add(ring);
  const struts = [];

  ring.add(TO(4.55, 0.3, MAT.titanium, 64, 10, [0, 34.0, 0], [Math.PI / 2, 0, 0]));
  ring.add(TO(4.2, 0.16, MAT.hullDark, 64, 8, [0, 33.65, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    ring.add(B(0.45, 0.36, 0.45, MAT.steel, [Math.cos(a) * 4.55, 34.0, Math.sin(a) * 4.55]));
  }
  // 顶部安装座
  ring.add(CY(3.6, 3.6, 0.35, MAT.hullDark, 48, [0, 34.55, 0]));
  ring.add(TO(3.3, 0.12, MAT.steel, 56, 6, [0, 34.72, 0], [Math.PI / 2, 0, 0]));

  for (let i = 0; i < 4; i++) {
    const sx = i < 2 ? 1 : -1;
    const sz = i % 2 === 0 ? 1 : -1;
    const g = group();
    const from = new THREE.Vector3(sx * 4.35, 33.8, sz * 4.35);
    const to = new THREE.Vector3(sx * 1.9, 27.4, sz * 1.9);
    const dir = to.clone().sub(from);
    const len = dir.length();
    const mid = from.clone().addScaledVector(dir, 0.5);
    g.position.copy(mid);
    g.lookAt(to);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, len, 12), MAT.titanium);
    beam.rotation.x = Math.PI / 2;
    g.add(beam);
    // 加强板
    g.add(B(0.7, 0.1, 1.2, MAT.hullDark, [0, 0, -len * 0.18]));
    g.add(B(0.5, 0.5, 0.2, MAT.steel, [0, 0, -len / 2 + 0.2]));
    ring.add(g);
    struts.push(g);
  }
  // 中心承力锥
  ring.add(CY(0.75, 1.5, 3.0, MAT.hullDark, 24, [0, 32.4, 0]));

  return addComponent({
    id: 'frame', name: '推力架', en: 'THRUST FRAME',
    desc: '将发动机推力传递至试车台/箭体结构的承力构件。四根钛合金斜撑把 1 200 kN 推力汇聚到顶部安装环，并通过万向节座将载荷传入推力室头部。',
    specs: [
      ['额定推力', '1 200 kN'], ['材料', '钛合金 TC4'], ['安全系数', '1.5'],
      ['结构重量', '420 kg'], ['传力路径', '4 斜撑'], ['安装接口', '8 × M42'],
    ],
    tags: ['主承力', '钛合金', '推力传递'],
    root,
    exploders: struts.map((g, i) => {
      const sx = i < 2 ? 1 : -1;
      const sz = i % 2 === 0 ? 1 : -1;
      return {
        obj: g,
        dir: new THREE.Vector3(sx, 0.55, sz),
        dist: 4.5,
      };
    }).concat([{ obj: ring, dir: new THREE.Vector3(0, 1, 0), dist: 2.5 }]),
    anchor: new THREE.Vector3(0, 34.0, 0),
    tagSide: [150, -80],
  });
}

/* ============================================================================
   试车台环境
   ============================================================================ */
function buildEnvironment() {
  const env = group();
  scene.add(env);

  // 圆形试车台基座
  const base = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 13.5, 0.8, 64), MAT.concreteDark);
  base.position.y = 0.1;
  env.add(base);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(12.2, 64), MAT.grate);
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.52;
  env.add(deck);
  env.add(TO(12.3, 0.16, MAT.steel, 72, 6, [0, 0.53, 0], [Math.PI / 2, 0, 0]));

  // 中央导流槽
  const pit = new THREE.Mesh(new THREE.CircleGeometry(6.6, 48), MAT.deeper);
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = 0.54;
  env.add(pit);
  const grateGeos = [];
  for (let i = 0; i < 18; i++) {
    const g = new THREE.BoxGeometry(12.0, 0.1, 0.16);
    g.translate(0, 0.6, -6.0 + i * 0.7);
    grateGeos.push(g);
  }
  env.add(M(mergeGeo(grateGeos), MAT.frame));
  env.add(TO(6.7, 0.22, MAT.steel, 64, 6, [0, 0.6, 0], [Math.PI / 2, 0, 0]));

  // 后置龙门架（避免立柱遮挡发动机）
  for (const x of [-12, 12]) {
    column(env, x, -13, 46, 0.9, MAT.dark);
    env.add(B(1.2, 0.5, 1.2, MAT.concreteDark, [x, 0.25, -13]));
  }
  beam(env, [-12, 45.4, -13], [12, 45.4, -13], 1.2, 1.6, MAT.frame);
  for (const x of [-12, 12]) {
    beam(env, [x, 45.4, -13], [x, 45.4, 4], 1.0, 1.3, MAT.frame);
    beam(env, [x, 45.4, 4], [x * 0.38, 42.0, 4], 0.5, 0.6, MAT.frame);
  }
  for (const z of [-1.5, 1.5]) {
    env.add(B(24, 0.7, 0.6, MAT.frame, [0, 45.4, z]));
    for (const x of [-4.6, 4.6]) {
      env.add(B(0.16, 3.4, 0.16, MAT.steel, [x, 43.7, z]));
    }
  }
  // 吊挂梁
  for (const z of [-1.5, 1.5]) {
    env.add(B(13.0, 0.9, 0.7, MAT.hullDark, [0, 42.0, z]));
  }
  for (const x of [-4.6, 4.6]) {
    for (const z of [-4.6, 4.6]) {
      env.add(B(0.34, 2.2, 0.34, MAT.steel, [x, 41.1, z]));
      env.add(B(0.9, 0.35, 0.9, MAT.hullDark, [x, 40.0, z]));
    }
  }
  // 顶部检修平台
  env.add(B(10.0, 0.25, 3.0, MAT.grate, [0, 42.9, 5.0]));
  // 后侧管廊
  for (let i = 0; i < 4; i++) {
    env.add(CY(0.25 + i * 0.06, 0.25 + i * 0.06, 20, i === 0 ? MAT.loxPipe : MAT.rust, 10,
      [14.5, 3.0 + i * 0.7, -9], [Math.PI / 2, 0, 0]));
  }
  for (const x of [8, 14.5, 20]) {
    env.add(B(0.3, 4.0, 0.3, MAT.frame, [x, 2.0, -9]));
  }

  // 液氧罐 / 煤油罐
  const tank = (x, z, r, h, mat, band) => {
    const g = group([x, 0, z]);
    g.add(CY(r * 1.05, r * 1.15, 1.2, MAT.concreteDark, 40, [0, 0.6, 0]));
    g.add(CY(r, r, h, mat, 40, [0, h / 2 + 1.2, 0]));
    g.add(SP(r, mat, 32, [0, h + 1.2, 0], [1, 0.5, 1]));
    g.add(TO(r + 0.04, 0.18, band, 48, 6, [0, h * 0.72, 0], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 4; i++) {
      g.add(TO(r + 0.02, 0.06, MAT.steel, 48, 4, [0, 2.0 + i * h / 4, 0], [Math.PI / 2, 0, 0]));
    }
    g.add(CY(0.45, 0.55, 2.0, MAT.hullDark, 16, [0, h + 1.8, 0]));
    ladder(g, r + 0.3, 1.2, 0.4, h * 0.75, 0, MAT.warning);
    env.add(g);
  };
  tank(21, -17, 3.6, 12, MAT.white, MAT.loxBand);
  tank(27, -10, 2.8, 9, MAT.hull, MAT.keroBand);

  // 地面加注管路
  pipeMesh(env, [
    [18.0, 1.2, -16.0], [15.0, 0.8, -14.0], [12.0, 0.65, -9.0], [8.0, 0.65, -5.0], [4.0, 0.65, -2.5],
  ], 0.36, MAT.loxPipe, 48);
  pipeMesh(env, [
    [24.0, 1.0, -10.0], [20.0, 0.75, -6.0], [15.0, 0.65, -1.0], [9.0, 0.65, 3.0],
  ], 0.3, MAT.keroPipe, 48);

  // 控制室
  const ctrl = group([-19, 0, 15], [0, 0.4, 0]);
  ctrl.add(B(7.0, 3.4, 5.0, MAT.hullDark, [0, 1.7, 0]));
  ctrl.add(B(6.6, 0.3, 5.2, MAT.steel, [0, 3.5, 0]));
  ctrl.add(B(5.2, 1.2, 0.12, MAT.glass, [0, 2.0, 2.56]));
  ctrl.add(B(3.0, 0.18, 0.14, MAT.ledCyan, [0, 3.0, 2.58]));
  ctrl.add(B(0.5, 0.5, 0.5, MAT.ledWhite, [-3.6, 3.8, -1.4]));
  env.add(ctrl);

  // 探照灯
  for (const [x, y, z] of [[-11.0, 27.0, -9.0], [11.0, 31.0, -8.0], [-10.0, 33.0, 9.0], [10.5, 24.0, 9.0]]) {
    env.add(B(0.8, 0.5, 0.8, MAT.dark, [x, y, z]));
    env.add(B(0.6, 0.06, 0.6, MAT.ledCyan, [x, y - 0.3, z]));
  }

  // 地面警示线
  const wmat = new THREE.LineBasicMaterial({ color: 0x2a7f9f, transparent: true, opacity: 0.5 });
  const pts = [
    new THREE.Vector3(-9, 0.56, -9), new THREE.Vector3(9, 0.56, -9),
    new THREE.Vector3(9, 0.56, 9), new THREE.Vector3(-9, 0.56, 9), new THREE.Vector3(-9, 0.56, -9),
  ];
  env.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wmat));

  // 远处塔架
  for (const [x, z, h] of [[-26, -20, 22], [30, 18, 16], [-32, 8, 12]]) {
    env.add(CY(0.8, 1.1, h, MAT.frame, 10, [x, h / 2, z]));
    env.add(SP(0.26, MAT.ledRed, 8, [x, h + 0.2, z]));
  }

  groundShadow(env, 0, 0, 13, 13);
  buildPlume();
}

/* ============================================================================
   尾焰 / 喷流特效
   ============================================================================ */
function buildPlume() {
  const plume = group([0, 1.5, 0]);
  engineRoot.add(plume);
  world.plume = plume;

  const flameMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0 },
      uColorA: { value: new THREE.Color(0xffe0a0) },
      uColorB: { value: new THREE.Color(0xff3200) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float y = vUv.y;
        float streak = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 24.0);
        float flicker = 0.72 + 0.28 * sin(uTime * 41.0 + vUv.y * 18.0);
        float body = smoothstep(0.0, 0.35, y) * smoothstep(1.0, 0.62, y);
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        vec3 col = mix(uColorB, uColorA, pow(y, 1.4) * 0.8 + streak * 0.15);
        float a = body * edge * flicker * uPower * 0.82;
        gl_FragColor = vec4(col * 1.18, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  world.plumeMat = flameMat;

  const outer = new THREE.Mesh(new THREE.ConeGeometry(4.4, 7.4, 32, 1, true), flameMat);
  outer.rotation.x = Math.PI;
  outer.position.y = -3.7;
  plume.add(outer);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.0, 24, 1, true), flameMat);
  inner.rotation.x = Math.PI;
  inner.position.y = -3.0;
  // 白热核心
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
  world.coreMat = coreMat;
  const core = new THREE.Mesh(new THREE.ConeGeometry(1.25, 4.4, 20, 1, true), coreMat);
  core.rotation.x = Math.PI;
  core.position.y = -2.1;
  plume.add(core);
  plume.add(inner);

  // 马赫环
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffe2b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  world.shockMat = shockMat;
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4 - i * 0.3, 0.08, 6, 32), shockMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.6 - i * 1.3;
    plume.add(ring);
  }

  // 尾焰光源
  const flameLight = new THREE.PointLight(0xff7a2a, 0, 80, 1.35);
  flameLight.position.set(0, -4.0, 0);
  plume.add(flameLight);
  world.flameLight = flameLight;

  // 地面反射光斑
  const groundGlow = new THREE.Mesh(
    new THREE.CircleGeometry(9.0, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff6a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.set(0, 0.64, 0);
  scene.add(groundGlow);
  world.groundGlow = groundGlow;
}

/* ============================================================================
   装配总表
   ============================================================================ */
function buildAll() {
  buildEnvironment();
  buildThrustChamber();
  buildInjector();
  buildOxPump();
  buildFuelPump();
  buildGasGenerator();
  buildValves();
  buildPlumbing();
  buildGimbal();
  buildThrustFrame();
  const seen = new Set();
  scene.traverse(o => {
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (seen.has(m.uuid)) continue;
      seen.add(m.uuid);
      if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
        if (m.envMapIntensity === undefined || m.envMapIntensity === 1) m.envMapIntensity = 1.05;
      }
    }
  });
}
