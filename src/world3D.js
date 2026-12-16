import * as THREE from 'three';

// Rolling storybook sunlit meadow heightfield (gentle hills so cats & shadows sit flush!)
export function getTerrainHeight(x, z) {
  return (
    Math.sin(x * 0.16) * 0.28 +
    Math.cos(z * 0.22 - 0.6) * 0.22 +
    Math.max(0, -z - 2.0) * 0.14
  );
}

export function buildMeadowWorld(scene, toonGradient) {
  // 1. Soft Pastel Storybook Sky Dome (vertex gradient from warm cream horizon to sky blue zenith)
  const skyGeo = new THREE.SphereGeometry(95, 24, 16);
  const skyPos = skyGeo.attributes.position;
  const skyColors = [];
  const topCol = new THREE.Color(0x9bd7f5);
  const midCol = new THREE.Color(0xd5eefc);
  const botCol = new THREE.Color(0xfef9e7);
  for (let i = 0; i < skyPos.count; i++) {
    const ny = THREE.MathUtils.clamp((skyPos.getY(i) + 10) / 80, 0, 1);
    const c = ny > 0.35
      ? midCol.clone().lerp(topCol, (ny - 0.35) / 0.65)
      : botCol.clone().lerp(midCol, ny / 0.35);
    skyColors.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
  );
  scene.add(sky);

  // 2. Warm Sun & Soft Hemisphere Fill Lighting
  const hemi = new THREE.HemisphereLight(0xfffdf5, 0x8cc665, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5d6, 1.35);
  sun.position.set(-10, 18, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 48;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -12;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // Glowing sun disc in upper-left sky
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff8d6, transparent: true, opacity: 0.9, fog: false })
  );
  sunDisc.position.set(-16, 11.5, -38);
  scene.add(sunDisc);

  // 3. Rolling 3D Sunlit Meadow Terrain
  const terrGeo = new THREE.PlaneGeometry(46, 36, 64, 48);
  terrGeo.rotateX(-Math.PI / 2);
  const pos = terrGeo.attributes.position;
  const colArr = [];
  const grassBright = new THREE.Color(0xb8e06c);
  const grassRich = new THREE.Color(0x8bc957);
  const grassSun = new THREE.Color(0xd5eb82);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const sunPatch = 0.5 + 0.5 * Math.sin(x * 0.25 + z * 0.18);
    const c = grassRich.clone().lerp(grassBright, THREE.MathUtils.clamp((y + 0.6) / 1.4, 0, 1));
    c.lerp(grassSun, sunPatch * 0.35);
    colArr.push(c.r, c.g, c.b);
  }
  terrGeo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  terrGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    terrGeo,
    new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 4. Distant Soft Pastel Hills & Treeline Backdrop
  const hillMatFar = new THREE.MeshToonMaterial({ color: 0xa4c9b8, gradientMap: toonGradient });
  const hillMatMid = new THREE.MeshToonMaterial({ color: 0x95c97a, gradientMap: toonGradient });
  [
    { x: -16, y: -0.4, z: -22, rx: 14, ry: 3.4, rz: 7, mat: hillMatFar },
    { x: 4,   y: -0.2, z: -25, rx: 16, ry: 4.1, rz: 8, mat: hillMatFar },
    { x: 20,  y: -0.4, z: -21, rx: 14, ry: 3.2, rz: 7, mat: hillMatFar },
    { x: -13, y: -0.5, z: -15, rx: 9,  ry: 2.3, rz: 5, mat: hillMatMid },
    { x: 14,  y: -0.4, z: -15, rx: 10, ry: 2.5, rz: 5, mat: hillMatMid }
  ].forEach(h => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), h.mat);
    m.position.set(h.x, h.y, h.z);
    m.scale.set(h.rx, h.ry, h.rz);
    scene.add(m);
  });

  // 5. Drifting 3D Fluffy Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGradient });
  for (let i = 0; i < 10; i++) {
    const cg = new THREE.Group();
    const parts = [
      [0, 0, 0, 1.35], [-1.15, -0.2, 0.2, 0.95], [1.15, -0.15, -0.1, 1.05],
      [-0.45, 0.42, -0.2, 0.9], [0.55, 0.35, 0.2, 0.85]
    ];
    parts.forEach(([px, py, pz, r]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
      s.position.set(px, py, pz);
      s.scale.set(1.18, 0.68, 0.85);
      cg.add(s);
    });
    cg.position.set(-22 + i * 5.2 + Math.random() * 1.8, 5.2 + Math.random() * 3.8, -20 - Math.random() * 12);
    cg.scale.setScalar(0.85 + Math.random() * 0.65);
    scene.add(cg);
    clouds.push({ group: cg, speed: 0.32 + Math.random() * 0.32 });
  }

  // 6. Swaying 3D Wildflowers & Grass Tufts scattered around the meadow
  const flowers = [];
  const flowerPalette = [0xffffff, 0xfef08a, 0xfbcfe8, 0xd8b4fe, 0x93c5fd];
  const stemMat = new THREE.MeshToonMaterial({ color: 0x4d9c45, gradientMap: toonGradient });
  const centerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const stemGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.28, 5);
  const petalGeo = new THREE.SphereGeometry(0.085, 8, 6);

  for (let i = 0; i < 68; i++) {
    const fx = (Math.random() - 0.5) * 20;
    const fz = -6.5 + Math.random() * 13.0;
    // Keep very center slightly cleaner while framing edges richly
    if (Math.hypot(fx, fz - 1) < 2.2 && Math.random() < 0.65) continue;
    const fy = getTerrainHeight(fx, fz);

    const fg = new THREE.Group();
    fg.position.set(fx, fy, fz);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.14;
    fg.add(stem);

    const pMat = new THREE.MeshToonMaterial({
      color: flowerPalette[i % flowerPalette.length],
      gradientMap: toonGradient
    });
    const head = new THREE.Mesh(petalGeo, pMat);
    head.position.y = 0.29;
    head.scale.set(1.2, 0.45, 1.2);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), centerMat);
    dot.position.y = 0.31;
    fg.add(head, dot);

    fg.scale.setScalar(0.75 + Math.random() * 0.65);
    scene.add(fg);
    flowers.push({ group: fg, phase: Math.random() * Math.PI * 2 });
  }

  return { terrain, clouds, flowers, sun };
}

// --- 3D Entity Builders (Mice, Shadow Slimes, Storm Clouds, Star Orbs, Quest Rings) ---
export function buildMouse3D(golden, toonGradient) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshToonMaterial({
    color: golden ? 0xfef08a : 0xdbe4ee,
    emissive: golden ? 0xb45309 : 0x000000,
    emissiveIntensity: golden ? 0.22 : 0,
    gradientMap: toonGradient
  });
  const pinkMat = new THREE.MeshToonMaterial({ color: 0xf9a8d4, gradientMap: toonGradient });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), bodyMat);
  body.scale.set(0.82, 0.72, 1.25);
  body.position.y = 0.14;
  body.castShadow = true;
  root.add(body);

  [-1, 1].forEach(s => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), bodyMat);
    ear.scale.set(1, 1, 0.35);
    ear.position.set(s * 0.10, 0.27, 0.10);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), pinkMat);
    earIn.scale.set(1, 1, 0.35);
    earIn.position.set(s * 0.10, 0.27, 0.115);
    root.add(ear, earIn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    eye.position.set(s * 0.07, 0.18, 0.20);
    root.add(eye);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), pinkMat);
  nose.position.set(0, 0.14, 0.25);
  root.add(nose);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.38, 6), pinkMat);
  tail.rotation.x = -Math.PI * 0.42;
  tail.position.set(0, 0.12, -0.34);
  root.add(tail);

  return { root, body, tail };
}

export function buildShadowSlime3D(toonGradient) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshToonMaterial({
    color: 0x5b21b6,
    emissive: 0x3b0764,
    emissiveIntensity: 0.35,
    gradientMap: toonGradient,
    transparent: true,
    opacity: 0.92
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), bodyMat);
  dome.position.y = 0.06;
  dome.castShadow = true;
  root.add(dome);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    e.position.set(s * 0.13, 0.24, 0.32);
    e.scale.set(0.85, 1.15, 0.5);
    root.add(e);
  });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 18),
    new THREE.MeshBasicMaterial({ color: 0x2e1065, transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  return { root, dome, bodyMat, shadow };
}

export function buildStormCloud3D(toonGradient) {
  const root = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({ color: 0x6d5d99, emissive: 0x312e81, emissiveIntensity: 0.25, gradientMap: toonGradient });
  [
    [0, 0.12, 0, 0.56], [-0.46, 0, 0.08, 0.42], [0.46, 0, -0.05, 0.44], [0, -0.1, 0.12, 0.45]
  ].forEach(([x, y, z, r]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    s.position.set(x, y, z);
    root.add(s);
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), eyeMat);
    e.position.set(s * 0.18, 0.06, 0.52);
    e.rotation.z = -s * 0.32;
    root.add(e);
  });
  return root;
}

export function buildStarOrb3D(golden) {
  const root = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(golden ? 0.26 : 0.20, 0);
  const mat = new THREE.MeshBasicMaterial({ color: golden ? 0xfde047 : 0xf9a8d4 });
  const mesh = new THREE.Mesh(geo, mat);
  root.add(mesh);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.32, 18),
    new THREE.MeshBasicMaterial({ color: golden ? 0xfef08a : 0xfbcfe8, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  root.add(halo);
  return { root, mesh, halo };
}

export function buildQuestRing3D(colorHex) {
  const root = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.92, 36),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.05;
  root.add(outer);

  const inner = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.55, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false })
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.06;
  root.add(inner);

  // Floating vertical beacon pillar
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.78, 1.5, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false })
  );
  beacon.position.y = 0.80;
  root.add(beacon);

  return { root, outer, inner, beacon };
}
