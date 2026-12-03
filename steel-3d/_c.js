/* ============================================================================
   07 · 转炉冶炼系统
   ============================================================================ */
function buildConverter() {
  const root = group([8, 0, 2]);
  const rig = group();
  root.add(rig);
  groundShadow(root, 0, 0, 9);

  // 转炉平台（U 形，中间留炉体开口）
  rig.add(B(5.0, 0.32, 10.0, MAT.grate, [-5.1, 7.0, 0]));
  rig.add(B(5.0, 0.32, 10.0, MAT.grate, [5.1, 7.0, 0]));
  rig.add(B(5.1, 0.32, 2.0, MAT.grate, [0, 7.0, -4.2]));
  ringRailing(rig, 5.2, 7.2, 26, MAT.frame, 0.95);
  for (const [x, z] of [[-6.5, -4.6], [-6.5, 4.6], [6.5, -4.6], [6.5, 4.6]]) {
    rig.add(B(0.5, 7.0, 0.5, MAT.frame, [x, 3.5, z]));
    rig.add(B(1.0, 0.3, 1.0, MAT.concrete, [x, 0.15, z]));
  }
  // 平台下层设备
  rig.add(B(6.0, 2.2, 3.4, MAT.dark, [-5.5, 2.2, 3.4]));
  rig.add(B(5.2, 0.25, 2.8, MAT.ledCyan, [-5.5, 3.3, 3.4]));
  rig.add(B(2.0, 2.8, 2.6, MAT.glass, [5.8, 2.4, -3.2]));
  rig.add(B(2.2, 0.3, 2.8, MAT.frame, [5.8, 3.9, -3.2]));

  // 倾动支架
  for (const s of [-1, 1]) {
    const g = group([5.0 * s, 7.0, 0]);
    g.add(B(1.7, 2.6, 1.7, MAT.hullDark, [0, 3.2, 0]));
    g.add(B(1.1, 0.7, 1.1, MAT.steel, [0, 4.4, 0]));
    g.add(B(0.9, 6.4, 0.9, MAT.frame, [-1.2, 0.5, 0]));
    g.add(B(2.6, 0.4, 1.4, MAT.frame, [-1.0, 3.2, 0], [0, 0, -0.5]));
    g.add(B(0.5, 3.0, 0.5, MAT.frame, [1.5, 1.6, 0]));
    rig.add(g);
  }

  // 转炉本体（可倾动）
  const vessel = group([0, 10.6, 0]);
  root.add(vessel);
  world.vessel = vessel;

  const shellLift = group();
  vessel.add(shellLift);

  // 炉壳（上大下小，炉帽收缩）
  const convProfile = [
    [2.55, -3.3], [3.3, -2.5], [3.5, -0.8], [3.45, 0.7],
    [3.12, 1.9], [2.72, 2.9], [2.55, 3.45],
  ];
  const convPts = convProfile.map(p => new THREE.Vector2(p[0], p[1]));
  const convShellGeo = new THREE.LatheGeometry(convPts, 64);
  const convShell = new THREE.Mesh(convShellGeo, MAT.hull);
  shellLift.add(convShell);
  // 炉底
  shellLift.add(CY(2.6, 2.6, 0.4, MAT.hullDark, 40, [0, -3.25, 0]));
  // 炉口加厚环
  shellLift.add(TO(2.58, 0.22, MAT.steel, 64, 8, [0, 3.35, 0], [Math.PI / 2, 0, 0]));
  shellLift.add(TO(2.55, 0.5, MAT.hullDark, 64, 10, [0, 3.5, 0], [Math.PI / 2, 0, 0]));
  // 托圈
  shellLift.add(TO(3.85, 0.42, MAT.steel, 64, 10, [0, 0.15, 0], [Math.PI / 2, 0, 0]));
  // 耳轴
  for (const s of [-1, 1]) {
    const tr = CY(0.48, 0.48, 2.4, MAT.steel, 20, [4.4 * s, 0.15, 0], [0, 0, Math.PI / 2]);
    shellLift.add(tr);
    shellLift.add(CY(0.7, 0.7, 0.36, MAT.dark, 20, [3.3 * s, 0.15, 0], [0, 0, Math.PI / 2]));
  }
  // 倾动大齿轮
  const gearGroup = group([4.2, 0.15, 0]);
  gearGroup.add(CY(2.15, 2.15, 0.34, MAT.brass, 40, [0, 0, 0], [0, 0, Math.PI / 2]));
  gearGroup.add(CY(0.55, 0.55, 0.5, MAT.dark, 20, [0.3, 0, 0], [0, 0, Math.PI / 2]));
  const teeth = [];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.32, 0.5, 0.36);
    g.translate(0, Math.cos(a) * 2.46, Math.sin(a) * 2.46);
    g.rotateX(-a);
    teeth.push(g);
  }
  gearGroup.add(M(mergeGeo(teeth), MAT.brass));
  shellLift.add(gearGroup);
  // 炉壳加强环
  for (let i = 0; i < 4; i++) {
    shellLift.add(TO(3.5 - i * 0.24, 0.08, MAT.hullDark, 56, 6,
      [0, -1.6 + i * 1.1, 0], [Math.PI / 2, 0, 0]));
  }
  // 炉壳上的状态灯
  shellLift.add(B(0.7, 0.16, 0.12, MAT.ledCyan, [0, 2.2, 2.9]));

  // 内衬 + 熔池（拆解时留在原位）
  const inner = group();
  vessel.add(inner);
  const innerPts = convProfile.map(p => new THREE.Vector2(Math.max(0.5, p[0] - 0.42), p[1]));
  const lining = new THREE.Mesh(
    new THREE.LatheGeometry(innerPts, 64, Math.PI * 0.25, Math.PI * 1.55),
    new THREE.MeshStandardMaterial({ color: 0x4a2c22, metalness: 0.1, roughness: 0.95, side: THREE.DoubleSide })
  );
  inner.add(lining);
  const convMoltenMat = new THREE.MeshStandardMaterial({
    color: 0x260800, emissive: 0xff4c08, emissiveIntensity: 0.6, roughness: 0.35,
  });
  world.convMoltenMat = convMoltenMat;
  const convMolten = CY(2.85, 2.85, 1.6, convMoltenMat, 48, [0, -2.1, 0]);
  inner.add(convMolten);
  inner.add(TO(2.9, 0.06, MAT.ledWarm, 64, 4, [0, -1.32, 0], [Math.PI / 2, 0, 0]));
  // 出钢口
  inner.add(CY(0.34, 0.4, 0.5, MAT.copper, 12, [0, -1.9, 2.9], [0.7, 0, 0]));

  // 氧枪系统（塔架固定在 root）
  const tower = group();
  rig.add(tower);
  for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
    tower.add(B(0.26, 21, 0.26, MAT.frame, [x, 17.5, z]));
  }
  tower.add(B(5.0, 0.36, 0.36, MAT.frame, [0, 28.0, -2.2]));
  tower.add(B(5.0, 0.36, 0.36, MAT.frame, [0, 28.0, 2.2]));
  tower.add(B(0.36, 0.36, 4.8, MAT.frame, [2.2, 28.0, 0]));
  tower.add(B(0.36, 0.36, 4.8, MAT.frame, [-2.2, 28.0, 0]));
  tower.add(B(4.6, 0.18, 4.6, MAT.grate, [0, 27.7, 0]));
  ringRailing(tower, 3.3, 27.9, 20, MAT.frame, 0.9);
  // 卷扬机房
  tower.add(B(3.0, 2.2, 2.6, MAT.hull, [0, 30.0, 0]));
  tower.add(B(2.0, 0.16, 0.2, MAT.ledCyan, [0, 30.4, 1.34]));
  tower.add(CY(0.5, 0.5, 0.4, MAT.copper, 14, [2.0, 30.6, 0]));

  // 可升降氧枪
  const lanceGroup = group([0, 0, 0]);
  rig.add(lanceGroup);
  const lanceBody = CY(0.19, 0.19, 15.0, MAT.steel, 14, [0, 20.2, 0]);
  lanceGroup.add(lanceBody);
  lanceGroup.add(CY(0.32, 0.24, 0.9, MAT.copper, 14, [0, 12.6, 0]));
  lanceGroup.add(CY(0.24, 0.42, 1.0, MAT.dark, 14, [0, 12.0, 0]));
  const lanceTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.8, 14),
    new THREE.MeshStandardMaterial({ color: 0x15384a, metalness: 0.6, roughness: 0.35, emissive: 0x33b7dd, emissiveIntensity: 1.6 })
  );
  lanceTip.position.y = 11.35;
  lanceTip.rotation.x = Math.PI;
  lanceGroup.add(lanceTip);
  // 氧枪软管
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 27.4, 0),
    new THREE.Vector3(1.6, 26.2, 0.6),
    new THREE.Vector3(2.8, 24.0, 1.4),
    new THREE.Vector3(2.6, 21.0, 2.0),
    new THREE.Vector3(1.4, 18.0, 1.8),
  ]);
  lanceGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 28, 0.13, 8, false), MAT.rubber));
  world.lance = lanceGroup;
  world.lanceBaseY = 0;

  // 炉口火焰点 / 钢包位置
  world.convMouth = new THREE.Vector3(8, 14.0, 2);
  world.convFlamePos = new THREE.Vector3(8, 14.4, 2);
  world.convFlameLight = new THREE.PointLight(0xff7a2a, 0, 34, 1.7);
  world.convFlameLight.position.set(8, 15.5, 2);
  scene.add(world.convFlameLight);

  // 钢包（转炉出钢位）
  const steelLadle = group([0, 0, 6.4]);
  steelLadle.add(CY(2.2, 2.0, 0.5, MAT.frame, 28, [0, 0.35, 0]));
  const slBody = CY(1.75, 1.55, 3.0, MAT.hullDark, 32, [0, 2.1, 0]);
  steelLadle.add(slBody);
  steelLadle.add(CY(1.15, 1.75, 0.7, MAT.hull, 32, [0, 3.9, 0]));
  steelLadle.add(TO(1.6, 0.12, MAT.steel, 40, 6, [0, 3.55, 0], [Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) {
    steelLadle.add(CY(0.24, 0.24, 0.9, MAT.copper, 10, [1.9 * s, 3.2, 0], [0, 0, Math.PI / 2]));
  }
  const steelLadleMat = new THREE.MeshStandardMaterial({
    color: 0x220700, emissive: 0xff4a08, emissiveIntensity: 0.35, roughness: 0.4,
  });
  world.casterLadleMat = steelLadleMat;
  const steelMolten = CY(1.72, 1.72, 0.6, steelLadleMat, 32, [0, 3.1, 0]);
  steelLadle.add(steelMolten);
  world.steelLadleMolten = steelMolten;
  world.steelLadle = steelLadle;
  rig.add(steelLadle);
  groundShadow(rig, 0, 6.4, 2.6);
  world.steelLadleMat = steelLadleMat;

  // 转炉控制室
  const ctrl = group([-6.2, 7.16, 0]);
  ctrl.add(B(3.0, 2.4, 3.2, MAT.hull));
  ctrl.add(B(2.4, 1.1, 0.12, MAT.glass, [0, 0.45, 1.62]));
  ctrl.add(B(3.0, 0.18, 3.2, MAT.steel, [0, 1.3, 0]));
  ctrl.add(B(0.5, 0.12, 0.5, MAT.ledWhite, [0, 1.45, 1.2]));
  rig.add(ctrl);

  // 平台照明
  rig.add(B(0.16, 4.5, 0.16, MAT.frame, [0, 9.2, -5.2]));
  rig.add(B(0.16, 4.5, 0.16, MAT.frame, [0, 9.2, 5.2]));
  rig.add(B(0.9, 0.12, 0.4, MAT.ledWhite, [0, 11.4, -5.2]));
  rig.add(B(0.9, 0.12, 0.4, MAT.ledWhite, [0, 11.4, 5.2]));

  return addComponent({
    id: 'conv', name: '转炉冶炼系统', en: 'BOF CONVERTER',
    desc: '顶吹氧气转炉完成脱碳、升温与造渣。废钢与铁水装入后，水冷氧枪下降吹氧，炉内形成剧烈的氧化反应；倾动炉体即可出钢，钢水送入精炼与连铸工序。',
    specs: [
      ['公称容量', '260 t'], ['炉容比', '0.98 m³/t'], ['氧枪供氧强度', '≥ 3.6 m³/(t·min)'],
      ['冶炼周期', '≈ 36 min'], ['终点碳', '0.04 – 0.06 %'], ['倾动角度', '± 360°'],
    ],
    tags: ['顶底复吹', '氧枪吹炼', '液压倾动'],
    root,
    exploders: [
      { obj: shellLift, dir: new THREE.Vector3(0, 1, 0), dist: 8.5, rot: new THREE.Vector3(0, 0.2, 0) },
      { obj: lanceGroup, dir: new THREE.Vector3(0, 1, 0), dist: 15 },
    ],
    anchor: new THREE.Vector3(0, 25, 0),
    tagSide: [96, -118],
  });
}

/* ============================================================================
   08 · 铁水罐与渣处理
   ============================================================================ */
function buildLadleLogistics() {
  const root = group([0, 0, 0]);
  groundShadow(root, -10, -0.5, 7, 3);

  // 铁水轨道
  const railGroup = group();
  for (const z of [-1.4, 0.4]) {
    railGroup.add(B(27, 0.16, 0.2, MAT.steel, [-4.5, 0.28, z]));
  }
  const sleepers = [];
  for (let i = 0; i < 28; i++) {
    const g = new THREE.BoxGeometry(0.5, 0.18, 2.6);
    g.translate(-17.5 + i * 0.96, 0.09, -0.5);
    sleepers.push(g);
  }
  railGroup.add(M(mergeGeo(sleepers), MAT.concreteDark));
  root.add(railGroup);

  // 铁水罐车
  const car = group([-12, 0, -0.5]);
  car.add(B(5.6, 0.6, 2.9, MAT.frame, [0, 1.0, 0]));
  car.add(B(4.6, 0.25, 2.2, MAT.grate, [0, 1.4, 0]));
  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-1.2, 1.2]) {
      car.add(CY(0.52, 0.52, 0.24, MAT.dark, 16, [sx, 0.5, sz], [Math.PI / 2, 0, 0]));
      car.add(CY(0.2, 0.2, 0.3, MAT.steel, 10, [sx, 0.5, sz], [Math.PI / 2, 0, 0]));
    }
  }
  car.add(B(0.5, 3.4, 2.0, MAT.frame, [-2.9, 2.9, 0]));
  const drum = group([0, 1.5, 0]);
  drum.add(CY(2.05, 1.9, 3.2, MAT.hullDark, 36, [0, 2.0, 0]));
  drum.add(CY(1.5, 2.05, 0.9, MAT.hull, 36, [0, 4.05, 0]));
  drum.add(TO(1.5, 0.12, MAT.steel, 48, 6, [0, 4.5, 0], [Math.PI / 2, 0, 0]));
  drum.add(CY(1.9, 1.9, 0.4, MAT.dark, 36, [0, 0.4, 0]));
  // 倒铁口
  drum.add(B(0.9, 0.16, 1.5, MAT.copper, [2.0, 4.35, 0], [0, 0, -0.35]));
  // 耳轴
  for (const sz of [-1, 1]) {
    drum.add(CY(0.3, 0.3, 1.2, MAT.steel, 12, [0, 3.6, 1.9 * sz], [Math.PI / 2, 0, 0]));
  }
  // 罐内铁水
  const ladleMoltenMat = new THREE.MeshStandardMaterial({
    color: 0x260800, emissive: 0xff4a08, emissiveIntensity: 0.25, roughness: 0.4,
  });
  const ladleMolten = CY(1.86, 1.86, 1.0, ladleMoltenMat, 36, [0, 3.05, 0]);
  drum.add(ladleMolten);
  drum.add(TO(1.92, 0.05, MAT.ledWarm, 48, 4, [0, 3.56, 0], [Math.PI / 2, 0, 0]));
  car.add(drum);
  // 罐车栏杆
  car.add(B(3.0, 0.08, 0.08, MAT.warning, [0, 1.9, -1.45]));
  car.add(B(3.0, 0.08, 0.08, MAT.warning, [0, 1.9, 1.45]));
  root.add(car);
  world.ladleCar = car;
  world.ladleDrum = drum;
  world.ladleMolten = ladleMolten;
  world.ladleMoltenMat = ladleMoltenMat;

  // 渣罐车
  const slag = group([-23, 0, -12]);
  slag.add(B(4.2, 0.5, 2.4, MAT.frame, [0, 0.8, 0]));
  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-0.9, 0.9]) {
      slag.add(CY(0.42, 0.42, 0.22, MAT.dark, 14, [sx, 0.42, sz], [Math.PI / 2, 0, 0]));
    }
  }
  slag.add(CY(1.75, 1.55, 2.4, MAT.rust, 28, [0, 2.4, 0]));
  slag.add(CY(1.3, 1.75, 0.6, MAT.hullDark, 28, [0, 3.85, 0]));
  slag.add(SP(1.2, MAT.refractoryHot, 20, [0, 4.2, 0], [1, 0.35, 1]));
  root.add(slag);
  world.slagCar = slag;
  groundShadow(root, -23, -12, 3.2);

  // 出铁沟（固定）
  const trough = group();
  const troughPts = [
    new THREE.Vector3(-18.0, 5.55, -0.75),
    new THREE.Vector3(-16.2, 5.0, -0.55),
    new THREE.Vector3(-14.2, 4.4, -0.5),
    new THREE.Vector3(-12.2, 4.6, -0.5),
  ];
  const tCurve = new THREE.CatmullRomCurve3(troughPts);
  const tTube = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 32, 0.62, 8, false), MAT.deeper);
  trough.add(tTube);
  const tGeos = [];
  for (const p of troughPts) {
    const g = new THREE.CylinderGeometry(0.78, 0.78, 0.9, 8, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(p.x, p.y - 0.2, p.z);
    tGeos.push(g);
  }
  const edge = new THREE.Mesh(mergeGeo(tGeos), new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.7, roughness: 0.6, side: THREE.DoubleSide }));
  trough.add(edge);
  // 沟槽支架
  for (const x of [-15.2, -13.4]) {
    trough.add(B(0.24, 4.2, 0.24, MAT.frame, [x, 2.1, -0.5]));
  }
  root.add(trough);

  // 出铁流（世界坐标）
  const ironCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18.0, 5.45, -0.6),
    new THREE.Vector3(-16.4, 4.9, -0.5),
    new THREE.Vector3(-14.4, 4.5, -0.5),
    new THREE.Vector3(-12.6, 4.7, -0.5),
    new THREE.Vector3(-12.0, 4.2, -0.5),
    new THREE.Vector3(-12.0, 3.39, -0.5),
  ]);
  world.ironFlow = createFlow(ironCurve, 0.55, { a: 0xff1200, b: 0xff5a0c, speed: 0.8 });
  world.ironSpout = new THREE.Vector3(-18.0, 5.5, -0.6);

  // 倒罐流（铁水罐 → 转炉）
  const pourCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(6.9, 16.4, 2.05),
    new THREE.Vector3(7.25, 15.8, 2.02),
    new THREE.Vector3(7.6, 15.1, 2.0),
    new THREE.Vector3(7.95, 14.4, 2.0),
  ]);
  world.pourFlow = createFlow(pourCurve, 0.6, { a: 0xff1200, b: 0xff6a10, speed: 1.0 });
  world.pourPos = new THREE.Vector3(6.9, 16.2, 2.05);
  world.pourEnd = new THREE.Vector3(7.95, 14.4, 2.0);

  // 出钢流（转炉 → 钢包）
  const steelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8.0, 12.6, 3.6),
    new THREE.Vector3(8.0, 11.2, 4.8),
    new THREE.Vector3(8.0, 8.6, 6.0),
    new THREE.Vector3(8.0, 5.2, 7.4),
    new THREE.Vector3(8.0, 4.4, 8.2),
  ]);
  world.steelFlow = createFlow(steelCurve, 0.52, { a: 0xff1600, b: 0xff5a0a, speed: 1.15 });
  world.steelSpout = new THREE.Vector3(8.0, 12.8, 3.8);

  return addComponent({
    id: 'ladle', name: '铁水罐与渣处理', en: 'HOT METAL & SLAG LOGISTICS',
    desc: '高炉出铁后，铁水沿主沟流入鱼雷形铁水罐，经轨道运输至转炉加料跨；炉渣由渣罐收集后送渣处理场。全流程配备称量、保温与防喷溅措施。',
    specs: [
      ['鱼雷罐容量', '320 t'], ['铁水温度', '1 450 – 1 500 ℃'], ['轨道长度', '260 m'],
      ['运输周期', '≈ 18 min'], ['渣罐容积', '22 m³'], ['罐衬寿命', '≥ 900 炉次'],
    ],
    tags: ['铁水运输', '鱼雷罐', '渣铁分离'],
    root,
    exploders: [
      { obj: car, dir: new THREE.Vector3(-0.9, 0.55, 0.3), dist: 9, rot: new THREE.Vector3(0, 0, -0.25) },
      { obj: slag, dir: new THREE.Vector3(-0.6, 0.5, -0.8), dist: 8 },
    ],
    anchor: new THREE.Vector3(-12, 6.2, -0.5),
    tagSide: [-120, -20],
  });
}

/* ============================================================================
   09 · 连铸机与钢包
   ============================================================================ */
function buildCaster() {
  const root = group([23, 0, 8]);
  const rig = group();
  root.add(rig);
  groundShadow(root, 0, 0, 9);

  // 钢包回转台
  const turret = group([0, 0, -5]);
  turret.add(CY(2.4, 2.8, 0.8, MAT.concrete, 32, [0, 0.4, 0]));
  turret.add(CY(1.0, 1.2, 11.0, MAT.frame, 24, [0, 5.9, 0]));
  turret.add(CY(1.45, 1.45, 0.8, MAT.steel, 24, [0, 11.4, 0]));
  turret.add(B(2.0, 1.0, 9.4, MAT.hullDark, [0, 12.1, 0]));
  turret.add(TO(0.8, 0.2, MAT.brass, 32, 6, [0, 11.36, 0], [0, 0, 0]));
  const ladleA = group([0, 12.8, -4.2]);
  ladleA.add(CY(1.5, 1.2, 2.8, MAT.hull, 28, [0, -1.4, 0]));
  ladleA.add(CY(0.95, 1.5, 0.5, MAT.hullDark, 28, [0, 0.2, 0]));
  ladleA.add(TO(1.48, 0.1, MAT.steel, 40, 5, [0, -2.7, 0], [Math.PI / 2, 0, 0]));
  const casterLadleMat = new THREE.MeshStandardMaterial({
    color: 0x200700, emissive: 0xff4c08, emissiveIntensity: 0.3, roughness: 0.4,
  });
  world.casterLadleMat2 = casterLadleMat;
  ladleA.add(CY(1.36, 1.36, 0.5, casterLadleMat, 28, [0, -1.0, 0]));
  const ladleB = group([0, 12.8, 4.2]);
  ladleB.add(CY(1.45, 1.2, 2.8, MAT.hullDark, 28, [0, -1.4, 0]));
  ladleB.add(CY(0.95, 1.45, 0.5, MAT.hull, 28, [0, 0.2, 0]));
  turret.add(ladleA, ladleB);
  rig.add(turret);
  world.casterLadleA = ladleA;

  // 中间包
  const tundish = group([0, 8.0, 0]);
  tundish.add(B(4.6, 0.3, 3.6, MAT.frame, [0, 1.4, 0]));
  tundish.add(B(4.2, 2.2, 3.2, MAT.hull, [0, 0.1, 0]));
  tundish.add(B(3.6, 0.18, 0.18, MAT.ledCyan, [0, 1.3, 1.7]));
  tundish.add(CY(0.34, 0.34, 0.8, MAT.copper, 12, [0, -1.3, 0]));
  tundish.add(B(0.18, 3.2, 0.18, MAT.frame, [-1.7, 2.9, 0]));
  tundish.add(B(0.18, 3.2, 0.18, MAT.frame, [1.7, 2.9, 0]));
  tundish.add(B(3.6, 0.18, 0.18, MAT.frame, [0, 4.4, 0]));
  rig.add(tundish);

  // 结晶器
  const mold = group([0, 5.6, 2.0]);
  mold.add(B(2.6, 2.6, 2.6, MAT.hullDark));
  mold.add(B(2.2, 2.4, 0.18, MAT.copper, [0, 0, 1.34]));
  mold.add(B(2.2, 2.4, 0.18, MAT.copper, [0, 0, -1.34]));
  mold.add(B(0.18, 2.4, 2.2, MAT.copper, [-1.34, 0, 0]));
  mold.add(B(0.18, 2.4, 2.2, MAT.copper, [1.34, 0, 0]));
  const moldMat = new THREE.MeshStandardMaterial({
    color: 0x1a0600, emissive: 0xff5a10, emissiveIntensity: 1.0, roughness: 0.4,
  });
  const moldGlow = B(1.8, 2.0, 1.8, moldMat, [0, 0, 0]);
  mold.add(moldGlow);
  world.moldGlow = moldGlow;
  world.moldMat = moldMat;
  // 振动台
  mold.add(B(4.2, 0.4, 3.4, MAT.steel, [0, -1.7, 0]));
  rig.add(mold);

  // 二冷段（垂直）
  const cool = group([0, 3.0, 2.0]);
  cool.add(B(3.4, 0.3, 3.0, MAT.frame, [0, 1.5, 0]));
  for (const sx of [-1.5, 1.5]) {
    cool.add(B(0.22, 4.4, 0.22, MAT.frame, [sx, 0, -1.2]));
    cool.add(B(0.22, 4.4, 0.22, MAT.frame, [sx, 0, 1.2]));
  }
  // 喷淋环
  for (let i = 0; i < 3; i++) {
    cool.add(TO(1.5, 0.07, MAT.ledBlue, 36, 4, [0, 0.4 - i * 1.2, 0], [Math.PI / 2, 0, 0]));
  }
  for (const s of [-1, 1]) {
    cool.add(CY(0.12, 0.12, 3.6, MAT.copper, 8, [1.55 * s, 0.2, 0.6]));
    cool.add(B(0.1, 0.1, 1.2, MAT.ledCyan, [1.55 * s, 1.9, 0.6]));
  }
  rig.add(cool);

  // 铸流路径（垂直 → 弯曲 → 水平）
  const strandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.3, 2.0),
    new THREE.Vector3(0, 2.2, 2.0),
    new THREE.Vector3(0, 1.25, 3.4),
    new THREE.Vector3(0, 1.15, 7.0),
    new THREE.Vector3(0, 1.15, 18.0),
  ]);
  world.strandCurve = strandCurve;
  // 沿铸流布置辊子
  const rollerGeos = [];
  const nR = 26;
  for (let i = 0; i < nR; i++) {
    const p = strandCurve.getPoint(i / (nR - 1));
    const tangent = strandCurve.getTangent(i / (nR - 1));
    const sideX = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3().crossVectors(tangent, sideX).normalize();
    for (const s of [-1, 1]) {
      const g = new THREE.CylinderGeometry(0.17, 0.17, 1.7, 8, 1);
      g.rotateZ(Math.PI / 2);
      g.translate(0, 0, 1.05 * s);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
      m.setPosition(p.x, p.y, p.z);
      g.applyMatrix4(m);
      rollerGeos.push(g);
    }
  }
  rig.add(M(mergeGeo(rollerGeos), MAT.steel));

  // 弧形段侧板
  const arcGeos = [];
  for (let i = 0; i < 16; i++) {
    const p = strandCurve.getPoint(0.28 + (i / 15) * 0.35);
    const g = new THREE.BoxGeometry(0.12, 0.8, 1.4);
    g.translate(p.x, p.y, p.z);
    arcGeos.push(g);
  }
  rig.add(M(mergeGeo(arcGeos), MAT.frame));

  // 水平辊道
  const runGeos = [];
  for (let i = 0; i < 22; i++) {
    const z = 5.0 + i * 0.62;
    for (const sx of [-1.05, 1.05]) {
      const g = new THREE.CylinderGeometry(0.15, 0.15, 2.2, 8, 1);
      g.rotateZ(Math.PI / 2);
      g.translate(sx, 0.95, z);
      runGeos.push(g);
    }
  }
  rig.add(M(mergeGeo(runGeos), MAT.steel));
  // 辊道支架
  for (const z of [5.5, 8.5, 12.0, 15.5, 18.5]) {
    rig.add(B(3.0, 0.5, 0.4, MAT.frame, [0, 0.5, z]));
    rig.add(B(0.25, 1.0, 0.25, MAT.frame, [-1.4, 0.5, z]));
    rig.add(B(0.25, 1.0, 0.25, MAT.frame, [1.4, 0.5, z]));
  }

  // 切割机
  const cutter = group([0, 0, 14.5]);
  cutter.add(B(0.3, 3.2, 0.3, MAT.frame, [-1.8, 1.6, 0]));
  cutter.add(B(0.3, 3.2, 0.3, MAT.frame, [1.8, 1.6, 0]));
  cutter.add(B(4.0, 0.3, 0.4, MAT.frame, [0, 3.2, 0]));
  cutter.add(B(0.8, 0.8, 1.2, MAT.dark, [0, 2.5, 0]));
  cutter.add(B(0.1, 0.6, 0.06, MAT.ledRed, [0, 1.8, 0.4]));
  rig.add(cutter);
  world.cutter = cutter;

  // 输出台 / 钢坯收集
  rig.add(B(4.0, 0.5, 2.2, MAT.frame, [0, 0.5, 19.5]));

  // 钢坯（沿路径运行）
  const billetMat = new THREE.MeshStandardMaterial({
    color: 0x2a0a00, emissive: 0xff6a14, emissiveIntensity: 2.2, roughness: 0.42,
  });
  const billets = [];
  for (let i = 0; i < 3; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 5.0), billetMat.clone());
    mesh.visible = false;
    root.add(mesh);
    billets.push({ mesh, t: i / 3, mat: mesh.material });
  }
  world.billets = billets;

  // 连铸平台与栏杆
  rig.add(B(10.0, 0.3, 8.0, MAT.grate, [0, 7.4, 0]));
  rig.add(B(2.4, 0.3, 1.2, MAT.grate, [0, 7.4, 4.3]));
  // 矩形平台护栏（合并几何）
  const railGeos = [];
  const railY = 7.55;
  const railEdges = [[-5, -4, 5, -4], [5, -4, 5, 4], [-5, 4, 5, 4], [-5, -4, -5, 4]];
  for (const [x1, z1, x2, z2] of railEdges) {
    const L = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.round(L / 1.1));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const g = new THREE.BoxGeometry(0.05, 1.0, 0.05);
      g.translate(x1 + (x2 - x1) * t, railY + 0.5, z1 + (z2 - z1) * t);
      railGeos.push(g);
    }
    const top = new THREE.BoxGeometry(0.06, 0.06, L);
    top.rotateY(Math.atan2(x2 - x1, z2 - z1));
    top.translate((x1 + x2) / 2, railY + 1.0, (z1 + z2) / 2);
    railGeos.push(top);
  }
  rig.add(M(mergeGeo(railGeos), MAT.frame));
  ladder(rig, 5.2, 0.6, 2.0, 6.8, Math.PI / 2, MAT.warning);
  // 电气室
  rig.add(B(4.2, 3.2, 3.0, MAT.hull, [-6.5, 1.8, -7.0]));
  rig.add(B(3.2, 0.18, 0.14, MAT.ledCyan, [-6.5, 2.6, -5.44]));
  rig.add(B(0.25, 1.2, 0.25, MAT.frame, [-8.4, 3.2, -7.0]));

  // 天车（跨厂房，独立于拆解）
  const crane = group([-8, 37.2, 12.5]);
  crane.add(B(34, 0.8, 1.2, MAT.frame, [0, 0, -2.4]));
  crane.add(B(34, 0.8, 1.2, MAT.frame, [0, 0, 2.4]));
  crane.add(B(1.2, 1.2, 6.2, MAT.frame, [-16.5, 0, 0]));
  crane.add(B(1.2, 1.2, 6.2, MAT.frame, [16.5, 0, 0]));
  const trolley = group([0, 1.2, 0]);
  trolley.add(B(4.2, 1.2, 3.2, MAT.hull));
  trolley.add(B(2.0, 0.7, 1.6, MAT.dark, [0, 1.2, 0]));
  trolley.add(B(0.08, 5.0, 0.08, MAT.steel, [-0.8, -2.9, 0]));
  trolley.add(B(0.08, 5.0, 0.08, MAT.steel, [0.8, -2.9, 0]));
  trolley.add(B(1.8, 0.6, 1.2, MAT.copper, [0, -5.6, 0]));
  trolley.add(SP(0.18, MAT.ledWhite, 8, [0, -6.1, 0]));
  crane.add(trolley);
  crane.add(B(3.4, 2.2, 2.4, MAT.glass, [-19.5, -1.6, 0]));
  rig.add(crane);
  world.craneTrolley = trolley;
  world.crane = crane;

  // 冷却水配管
  rig.add(CY(0.26, 0.26, 18, MAT.rust, 10, [-3.6, 4.0, -2.8], [Math.PI / 2, 0, 0]));
  rig.add(CY(0.2, 0.2, 12, MAT.ledBlue, 10, [3.6, 3.0, -3.0], [Math.PI / 2, 0, 0]));

  return addComponent({
    id: 'caster', name: '连铸机与钢包', en: 'CONTINUOUS CASTER',
    desc: '钢包回转台将精炼钢水送至中间包，经浸入式水口注入结晶器快速凝固成坯壳，再经二冷喷淋、拉矫与切割形成定尺连铸坯，直供轧钢工序。',
    specs: [
      ['铸机形式', '直弧型板坯连铸机'], ['铸坯断面', '230 × 1 800 mm'], ['拉速', '1.6 m/min'],
      ['冶金长度', '32 m'], ['钢包容量', '260 t'], ['年产能', '320 万 t'],
    ],
    tags: ['连铸连轧', '结晶器振动', '二冷控温'],
    root,
    exploders: [{ obj: rig, dir: new THREE.Vector3(0.55, 1, 0.15), dist: 14, rot: new THREE.Vector3(0.08, 0.4, 0) }],
    anchor: new THREE.Vector3(0, 19, 4),
    tagSide: [-30, -130],
  });
}
