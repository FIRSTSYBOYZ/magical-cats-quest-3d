import * as THREE from 'three';

// Shared 4-band soft Ghibli watercolor toon ramp
export function createToonGradient() {
  const colors = new Uint8Array([
    158, 158, 172, 255, // soft cool-lavender shadow (never muddy black!)
    208, 208, 214, 255, // mid-shadow
    240, 240, 242, 255, // soft lit pastel
    255, 255, 255, 255  // warm sunlight highlight
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x5c4338,
  side: THREE.BackSide
});

function addOutline(mesh, thickness = 1.055) {
  const outline = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
  return outline;
}

function createStarGeometry(outerR = 0.14, innerR = 0.06, depth = 0.05) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  geo.center();
  return geo;
}

function createCrescentGeometry(outerR = 0.065, innerR = 0.052) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0.35, Math.PI * 2 - 0.35, false);
  shape.absarc(0.024, 0.008, innerR, Math.PI * 2 - 0.55, 0.55, true);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false });
  geo.center();
  return geo;
}

/**
 * Builds a fully articulated 3D Cel-Shaded / Toon Cat Model (+Z forward, Y up)
 * with 4 two-joint legs, 5-segment tail, blinking eyelids, twitching ears,
 * licking tongue, optional 2-segment dragon/angel/butterfly/fairy wings,
 * and each cat's unique reference accessories.
 */
export function buildCatModel3D(def, toonGradient) {
  const root = new THREE.Group();
  root.userData.catId = def.id;

  const furMat = new THREE.MeshToonMaterial({
    color: def.fur,
    gradientMap: toonGradient,
    transparent: !!def.translucent,
    opacity: def.translucent ? 0.88 : 1.0
  });
  const bellyMat = new THREE.MeshToonMaterial({
    color: def.belly,
    gradientMap: toonGradient,
    transparent: !!def.translucent,
    opacity: def.translucent ? 0.82 : 1.0
  });
  const earInnerMat = new THREE.MeshToonMaterial({ color: def.earInner, gradientMap: toonGradient });
  const accentMat = new THREE.MeshToonMaterial({ color: def.accent, gradientMap: toonGradient });
  const glowMat = new THREE.MeshBasicMaterial({ color: def.accent });
  const noseMat = new THREE.MeshToonMaterial({ color: 0xf48fb1, gradientMap: toonGradient });
  const tongueMat = new THREE.MeshToonMaterial({ color: 0xfb7185, gradientMap: toonGradient });
  const eyelidMat = new THREE.MeshToonMaterial({ color: def.fur, gradientMap: toonGradient });

  // Body pivot (origin near hips/center, lifts off ground at y = 0.44)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.44, 0);
  root.add(bodyPivot);

  // Sculpted plump torso (capsule rotated along Z forward)
  const torsoGeo = new THREE.CapsuleGeometry(0.26, 0.44, 10, 18);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.scale.set(0.96, 0.94, 1.0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  if (!def.translucent) addOutline(torso, 1.055);
  bodyPivot.add(torso);

  // Soft chest & belly fluff
  const chestGeo = new THREE.SphereGeometry(0.22, 14, 12);
  const chest = new THREE.Mesh(chestGeo, bellyMat);
  chest.position.set(0, -0.04, 0.20);
  chest.scale.set(0.92, 0.88, 0.95);
  bodyPivot.add(chest);

  // --- HEAD GROUP ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.22, 0.34);
  bodyPivot.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.30, 18, 16);
  const head = new THREE.Mesh(headGeo, furMat);
  head.scale.set(1.08, 0.96, 1.0);
  head.castShadow = true;
  if (!def.translucent) addOutline(head, 1.05);
  headPivot.add(head);

  // Cute plump cheeks & muzzle
  const muzzleGeo = new THREE.SphereGeometry(0.115, 12, 10);
  const muzzleL = new THREE.Mesh(muzzleGeo, bellyMat);
  muzzleL.position.set(-0.07, -0.075, 0.23);
  muzzleL.scale.set(1.0, 0.78, 0.85);
  const muzzleR = muzzleL.clone();
  muzzleR.position.x = 0.07;
  headPivot.add(muzzleL, muzzleR);

  // Rosy blush spots
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4, transparent: true, opacity: 0.45 });
  const blushGeo = new THREE.CircleGeometry(0.055, 12);
  const blushL = new THREE.Mesh(blushGeo, blushMat);
  blushL.position.set(-0.20, -0.055, 0.225);
  blushL.rotation.y = -0.55;
  const blushR = new THREE.Mesh(blushGeo, blushMat);
  blushR.position.set(0.20, -0.055, 0.225);
  blushR.rotation.y = 0.55;
  headPivot.add(blushL, blushR);

  // Pink nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), noseMat);
  nose.position.set(0, -0.028, 0.295);
  nose.scale.set(1.2, 0.85, 0.8);
  headPivot.add(nose);

  // Animated 3D Pink Licking Tongue (for Churu!)
  const tonguePivot = new THREE.Group();
  tonguePivot.position.set(0, -0.105, 0.255);
  const tongueMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.055, 6, 8), tongueMat);
  tongueMesh.rotation.x = Math.PI * 0.42;
  tongueMesh.position.set(0, -0.01, 0.03);
  tonguePivot.add(tongueMesh);
  tonguePivot.scale.setScalar(0.001); // hidden until licking!
  headPivot.add(tonguePivot);

  // Whiskers (3 per side)
  const whiskerMat = new THREE.LineBasicMaterial({ color: 0x6b5344 });
  [-1, 1].forEach(side => {
    for (let w = -1; w <= 1; w++) {
      const pts = [
        new THREE.Vector3(side * 0.16, -0.05 + w * 0.028, 0.24),
        new THREE.Vector3(side * 0.37, -0.05 + w * 0.055, 0.20)
      ];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), whiskerMat);
      headPivot.add(line);
    }
  });

  // --- EXPRESSIVE 3D EYES + BLINKING EYELIDS ---
  const eyes = [];
  const eyelids = [];
  const irisMat = new THREE.MeshBasicMaterial({ color: def.eye });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1e1b24 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x4a352a });

  [-1, 1].forEach(side => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.125, 0.028, 0.255);
    eyeGroup.rotation.y = side * 0.28;
    headPivot.add(eyeGroup);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), irisMat);
    iris.scale.set(1.0, 1.08, 0.5);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), pupilMat);
    pupil.position.set(0, 0, 0.018);
    pupil.scale.set(0.95, 1.05, 0.4);
    eyeGroup.add(pupil);

    const shineBig = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 6), shineMat);
    shineBig.position.set(-0.022, 0.024, 0.036);
    const shineSmall = new THREE.Mesh(new THREE.SphereGeometry(0.010, 6, 6), shineMat);
    shineSmall.position.set(0.020, -0.020, 0.036);
    eyeGroup.add(shineBig, shineSmall);
    eyes.push(eyeGroup);

    // 3D Curved Eyelid Shutter (closes smoothly over the eye during blink / sleep / happy lick!)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(side * 0.125, 0.028, 0.264);
    lidPivot.rotation.y = side * 0.28;
    const lidCap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), eyelidMat);
    lidCap.scale.set(1.05, 1.12, 0.55);
    const lashArc = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 6, 14, Math.PI), lashMat);
    lashArc.rotation.z = Math.PI;
    lashArc.position.set(0, -0.005, 0.025);
    lidPivot.add(lidCap, lashArc);
    lidPivot.scale.set(1, 0.01, 1); // starts open!
    headPivot.add(lidPivot);
    eyelids.push(lidPivot);
  });

  // --- TWITCHING 3D EARS ---
  const ears = [];
  const earGeo = new THREE.ConeGeometry(0.11, 0.22, 10);
  const earInnerGeo = new THREE.ConeGeometry(0.068, 0.15, 8);
  const earFurMat = def.markColor
    ? new THREE.MeshToonMaterial({ color: def.markColor, gradientMap: toonGradient })
    : furMat;

  [-1, 1].forEach(side => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.19, 0.22, 0.03);
    earPivot.rotation.z = -side * 0.34;
    earPivot.rotation.x = 0.12;
    headPivot.add(earPivot);

    const earMesh = new THREE.Mesh(earGeo, earFurMat);
    earMesh.position.y = 0.09;
    earMesh.scale.set(1.0, 1.0, 0.65);
    if (!def.translucent) addOutline(earMesh, 1.08);
    const innerMesh = new THREE.Mesh(earInnerGeo, earInnerMat);
    innerMesh.position.set(0, 0.075, 0.032);
    innerMesh.scale.set(1.0, 1.0, 0.45);
    earPivot.add(earMesh, innerMesh);
    ears.push(earPivot);
  });

  // --- 4 FULLY ARTICULATED 2-JOINT 3D LEGS (HIP -> KNEE -> PAW!) ---
  const legs = {};
  const legSpecs = [
    { key: 'fl', x: -0.145, y: -0.12, z:  0.22 },
    { key: 'fr', x:  0.145, y: -0.12, z:  0.22 },
    { key: 'bl', x: -0.155, y: -0.11, z: -0.22 },
    { key: 'br', x:  0.155, y: -0.11, z: -0.22 }
  ];
  const upperLegGeo = new THREE.CapsuleGeometry(0.072, 0.14, 6, 10);
  const lowerLegGeo = new THREE.CapsuleGeometry(0.058, 0.13, 6, 10);
  const pawGeo = new THREE.SphereGeometry(0.072, 10, 8);

  for (const ls of legSpecs) {
    const hip = new THREE.Group();
    hip.position.set(ls.x, ls.y, ls.z);
    bodyPivot.add(hip);

    const upper = new THREE.Mesh(upperLegGeo, furMat);
    upper.position.y = -0.09;
    upper.castShadow = true;
    if (!def.translucent) addOutline(upper, 1.08);
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.set(0, -0.17, 0);
    hip.add(knee);

    const lower = new THREE.Mesh(lowerLegGeo, furMat);
    lower.position.y = -0.07;
    lower.castShadow = true;
    if (!def.translucent) addOutline(lower, 1.08);
    knee.add(lower);

    const paw = new THREE.Mesh(pawGeo, bellyMat);
    paw.position.set(0, -0.15, 0.025);
    paw.scale.set(0.95, 0.72, 1.22);
    knee.add(paw);

    legs[ls.key] = { hip, knee, paw };
  }

  // --- 5-SEGMENT ARTICULATED 3D TAIL ---
  const tailSegs = [];
  let tailParent = bodyPivot;
  const fluff = def.tailFluff || 1.0;
  for (let i = 0; i < 5; i++) {
    const segPivot = new THREE.Group();
    if (i === 0) {
      segPivot.position.set(0, 0.08, -0.36);
      segPivot.rotation.x = 0.65;
    } else {
      segPivot.position.set(0, 0.14, 0);
    }
    tailParent.add(segPivot);

    const r = (0.068 - i * 0.007) * (i >= 2 ? fluff : 1.0);
    const segMat = (def.markColor && i >= 3) ? earFurMat : furMat;
    const segMesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.11, 6, 10), segMat);
    segMesh.position.y = 0.07;
    segMesh.castShadow = true;
    if (!def.translucent) addOutline(segMesh, 1.08);
    segPivot.add(segMesh);

    tailSegs.push(segPivot);
    tailParent = segPivot;
  }

  // --- 2-SEGMENT ARTICULATED 3D WINGS (FOR ALL 6 WINGED / CLOUD CATS!) ---
  const wings = [];
  if (def.canFly) {
    const wMat = new THREE.MeshToonMaterial({
      color: def.wingColor || 0xffffff,
      gradientMap: toonGradient,
      transparent: def.wingStyle === 'butterfly' || def.wingStyle === 'fairy' || def.wingStyle === 'leafFairy',
      opacity: (def.wingStyle === 'butterfly' || def.wingStyle === 'fairy' || def.wingStyle === 'leafFairy') ? 0.84 : 1.0,
      side: THREE.DoubleSide
    });
    const wEdgeMat = new THREE.MeshToonMaterial({ color: def.wingEdge || def.accent, gradientMap: toonGradient });

    [-1, 1].forEach(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.21, 0.16, 0.06);
      bodyPivot.add(shoulder);

      const elbow = new THREE.Group();
      elbow.position.set(side * 0.36, 0.10, -0.04);
      shoulder.add(elbow);

      if (def.wingStyle === 'dragon') {
        // Dragon inner wing arm + membrane
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.42, 6), wEdgeMat);
        arm.rotation.z = side * Math.PI * 0.42;
        arm.position.set(side * 0.18, 0.05, 0);
        const innerMem = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), wMat);
        innerMem.scale.set(1.0, 0.08, 0.85);
        innerMem.position.set(side * 0.20, 0.02, -0.10);
        shoulder.add(arm, innerMem);

        // Dragon outer flexible wingtip phalanx + scalloped membrane!
        const tipMem = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), wMat);
        tipMem.scale.set(1.2, 0.07, 0.82);
        tipMem.position.set(side * 0.28, 0.02, -0.08);
        const rib1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.56, 6), wEdgeMat);
        rib1.rotation.z = side * Math.PI * 0.48;
        rib1.position.set(side * 0.28, 0.04, 0.05);
        const rib2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 6), wEdgeMat);
        rib2.rotation.z = side * Math.PI * 0.42;
        rib2.rotation.y = side * 0.35;
        rib2.position.set(side * 0.22, 0.02, -0.10);
        elbow.add(tipMem, rib1, rib2);
      } else if (def.wingStyle === 'angel') {
        // Layered feathered angel wings
        for (let f = 0; f < 3; f++) {
          const feather = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), wMat);
          feather.scale.set(1.3, 0.18, 0.55);
          feather.position.set(side * (0.16 + f * 0.06), 0.03, -f * 0.08);
          shoulder.add(feather);
        }
        for (let f = 0; f < 4; f++) {
          const tipF = new THREE.Mesh(new THREE.SphereGeometry(0.18 - f * 0.018, 10, 8), wMat);
          tipF.scale.set(1.55, 0.14, 0.42);
          tipF.position.set(side * (0.20 + f * 0.04), 0.02, 0.04 - f * 0.09);
          tipF.rotation.y = -side * (f * 0.12);
          elbow.add(tipF);
        }
      } else if (def.wingStyle === 'cloud') {
        // Billowing cumulus cloud wings
        const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), wMat);
        c1.position.set(side * 0.15, 0.04, -0.02);
        const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), wMat);
        c2.position.set(side * 0.30, 0.08, -0.04);
        shoulder.add(c1, c2);
        const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), wMat);
        c3.position.set(side * 0.16, 0.04, -0.04);
        const c4 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), wMat);
        c4.position.set(side * 0.31, 0.0, -0.06);
        elbow.add(c3, c4);
      } else {
        // Butterfly / Leaf-Fairy / Gossamer Fairy wings (upper + lower translucent lobes!)
        const upperLobe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), wMat);
        upperLobe.scale.set(1.25, 0.08, 0.78);
        upperLobe.position.set(side * 0.24, 0.05, 0.02);
        const lowerLobe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), wMat);
        lowerLobe.scale.set(1.1, 0.08, 0.72);
        lowerLobe.position.set(side * 0.18, 0.02, -0.18);
        const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.42, 6), wEdgeMat);
        vein.rotation.z = side * Math.PI * 0.48;
        vein.position.set(side * 0.22, 0.05, 0.03);
        shoulder.add(lowerLobe, vein);
        elbow.add(upperLobe);
      }

      wings.push({ side, shoulder, elbow });
    });
  }

  // --- PER-CAT SIGNATURE 3D REFERENCE FEATURES ---
  const special = {};

  if (def.feature === 'flowerSprout') {
    // New video 00:00-00:01: Green stem + 2 leaves + BLOOMING 6-petal golden flower on head!
    const sproutGroup = new THREE.Group();
    sproutGroup.position.set(0, 0.29, 0.02);
    headPivot.add(sproutGroup);

    const greenMat = new THREE.MeshToonMaterial({ color: 0x4ade80, gradientMap: toonGradient });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.24, 8), greenMat);
    stem.position.y = 0.11;
    sproutGroup.add(stem);

    [-1, 1].forEach(s => {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), greenMat);
      leaf.scale.set(1.4, 0.25, 0.7);
      leaf.position.set(s * 0.08, 0.12, 0);
      leaf.rotation.z = s * 0.45;
      sproutGroup.add(leaf);
    });

    const flowerHead = new THREE.Group();
    flowerHead.position.y = 0.24;
    sproutGroup.add(flowerHead);
    const petalMat = new THREE.MeshToonMaterial({ color: 0xfde047, emissive: 0x92400e, emissiveIntensity: 0.25, gradientMap: toonGradient });
    const petals = [];
    for (let p = 0; p < 6; p++) {
      const pPivot = new THREE.Group();
      pPivot.rotation.y = (p * Math.PI * 2) / 6;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), petalMat);
      petal.scale.set(0.75, 0.28, 1.35);
      petal.position.set(0, 0.02, 0.07);
      pPivot.add(petal);
      flowerHead.add(pPivot);
      petals.push(pPivot);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    flowerHead.add(center);
    special.flowerSprout = { sproutGroup, flowerHead, petals };
  }

  if (def.feature === 'constellationHalo') {
    // New video 00:02 & old galaxy cat: Silver forehead crescent + glowing constellations + golden halo + orbiting planets!
    const crescent = new THREE.Mesh(createCrescentGeometry(0.068, 0.054), new THREE.MeshBasicMaterial({ color: 0xe0e7ff }));
    crescent.position.set(0, 0.13, 0.285);
    headPivot.add(crescent);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.44, 0);
    headPivot.add(halo);

    // Constellation stars & lines on both flanks!
    const starDotGeo = new THREE.SphereGeometry(0.018, 6, 6);
    const starDotMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.85 });
    [-1, 1].forEach(side => {
      const pts = [
        new THREE.Vector3(side * 0.245, 0.06, 0.18),
        new THREE.Vector3(side * 0.255, -0.02, 0.04),
        new THREE.Vector3(side * 0.250, 0.08, -0.10),
        new THREE.Vector3(side * 0.235, -0.04, -0.22)
      ];
      pts.forEach(pt => {
        const dot = new THREE.Mesh(starDotGeo, starDotMat);
        dot.position.copy(pt);
        bodyPivot.add(dot);
      });
      bodyPivot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    });

    // Orbiting miniature planets for Meditation idle!
    const orbitGroup = new THREE.Group();
    orbitGroup.position.set(0, 0.15, 0);
    bodyPivot.add(orbitGroup);
    [0xfde047, 0xf9a8d4, 0x93c5fd].forEach((c, i) => {
      const planet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: c }));
      const a = (i * Math.PI * 2) / 3;
      planet.position.set(Math.cos(a) * 0.68, 0.1 * i, Math.sin(a) * 0.68);
      orbitGroup.add(planet);
    });
    special.constellation = { halo, orbitGroup };
  }

  if (def.feature === 'crescentForehead') {
    const crescent = new THREE.Mesh(createCrescentGeometry(0.055, 0.044), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    crescent.position.set(0, 0.13, 0.285);
    headPivot.add(crescent);
  }

  if (def.feature === 'companionButterfly') {
    // 3D companion pink butterfly orbiting near nose!
    const bfGroup = new THREE.Group();
    bfGroup.position.set(0, 0.35, 0.72);
    bodyPivot.add(bfGroup);
    const bfMat = new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide });
    const wL = new THREE.Mesh(new THREE.CircleGeometry(0.085, 10), bfMat);
    wL.position.x = -0.06;
    const wR = new THREE.Mesh(new THREE.CircleGeometry(0.085, 10), bfMat);
    wR.position.x = 0.06;
    bfGroup.add(wL, wR);
    special.butterfly = { bfGroup, wL, wR };
  }

  if (def.feature === 'sakuraAntlers') {
    // New video 00:07: Wooden branched deer antlers blooming with pink 3D sakura flowers!
    const woodMat = new THREE.MeshToonMaterial({ color: 0x92684b, gradientMap: toonGradient });
    const sakuraMat = new THREE.MeshBasicMaterial({ color: 0xfbcfe8 });
    const sakuraCenterMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    [-1, 1].forEach(side => {
      const ant = new THREE.Group();
      ant.position.set(side * 0.12, 0.26, 0.04);
      ant.rotation.z = -side * 0.26;
      headPivot.add(ant);
      const mainBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.38, 8), woodMat);
      mainBranch.position.y = 0.18;
      const subBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.20, 6), woodMat);
      subBranch.position.set(side * 0.07, 0.24, 0.03);
      subBranch.rotation.z = -side * 0.65;
      ant.add(mainBranch, subBranch);

      // 4 Pink Sakura blossoms per antler!
      [[0, 0.36, 0.02], [side * 0.13, 0.31, 0.04], [-side * 0.03, 0.22, 0.04], [side * 0.05, 0.15, -0.02]].forEach(([bx, by, bz]) => {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), sakuraMat);
        fl.position.set(bx, by, bz);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), sakuraCenterMat);
        dot.position.set(bx, by, bz + 0.032);
        ant.add(fl, dot);
      });
    });
  }

  if (def.feature === 'mintPatches') {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), earFurMat);
    patch.position.set(0, 0.18, 0.14);
    patch.scale.set(1.2, 0.65, 0.85);
    headPivot.add(patch);
  }

  if (def.feature === 'goldenSpots') {
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    [[-0.14, 0.18, -0.06], [0.14, 0.17, -0.10], [0, 0.22, -0.18], [-0.11, 0.15, -0.22], [0.11, 0.15, 0.05]].forEach(([sx, sy, sz]) => {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), spotMat);
      sp.position.set(sx, sy, sz);
      sp.scale.set(1, 0.4, 1);
      bodyPivot.add(sp);
    });
  }

  if (def.feature === 'starTailTip') {
    // New video 00:12: Glowing 3D 5-point golden star mounted on tail tip!
    const starMesh = new THREE.Mesh(createStarGeometry(0.13, 0.055, 0.045), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    starMesh.position.set(0, 0.16, 0);
    tailSegs[4].add(starMesh);
    special.starTip = starMesh;
  }

  if (def.feature === 'waterDroplets') {
    // New video 00:13-00:14: Glossy water droplets on ears/back + juggled translucent 3D bubble!
    const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.05, metalness: 0.05, transparent: true, opacity: 0.85 });
    [[-0.16, 0.24, 0.0], [0.18, 0.22, -0.12], [0, 0.25, -0.18]].forEach(([dx, dy, dz]) => {
      const dr = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), dropMat);
      dr.position.set(dx, dy, dz);
      bodyPivot.add(dr);
    });
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xa5f3fc, roughness: 0.05, transmission: 0.75, transparent: true, opacity: 0.65 })
    );
    bubble.position.set(0, 0.72, 0.48);
    bodyPivot.add(bubble);
    special.bubble = bubble;
  }

  if (def.feature === 'dragonHorns') {
    const hornMat = new THREE.MeshToonMaterial({ color: 0x7e22ce, gradientMap: toonGradient });
    [-1, 1].forEach(s => {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 8), hornMat);
      h.position.set(s * 0.10, 0.29, 0.08);
      h.rotation.z = -s * 0.3;
      h.rotation.x = -0.25;
      headPivot.add(h);
    });
  }

  if (def.feature === 'cloudPuffs') {
    const puffMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGradient });
    const pillow = new THREE.Group();
    pillow.position.set(0, -0.38, 0);
    [-0.24, 0, 0.24].forEach((px, i) => {
      const c = new THREE.Mesh(new THREE.SphereGeometry(i === 1 ? 0.22 : 0.17, 10, 8), puffMat);
      c.position.set(px, 0, 0);
      c.scale.set(1.1, 0.65, 1.0);
      pillow.add(c);
    });
    bodyPivot.add(pillow);
    special.cloudPillow = pillow;
  }

  if (def.feature === 'tabbyStripes') {
    const stripeMat = new THREE.MeshToonMaterial({ color: 0xd97706, gradientMap: toonGradient });
    for (let s = -1; s <= 1; s++) {
      const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 4, 6), stripeMat);
      st.rotation.z = Math.PI / 2;
      st.position.set(0, 0.24, s * 0.13);
      bodyPivot.add(st);
    }
  }

  // Soft circular 3D ground contact shadow (always stays on terrain under cat!)
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x2c4f24,
    transparent: true,
    opacity: 0.26,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Subtle glowing selection/quest/buff ring on ground
  const ringMat = new THREE.MeshBasicMaterial({
    color: def.accent,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.58, 28), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.04;
  root.add(groundRing);

  return {
    root,
    bodyPivot,
    headPivot,
    ears,
    eyes,
    eyelids,
    tonguePivot,
    legs,
    tailSegs,
    wings,
    special,
    shadow,
    groundRing
  };
}
