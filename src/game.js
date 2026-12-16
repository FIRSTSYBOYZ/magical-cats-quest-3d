import * as THREE from 'three';
import { CAT_CATALOG, CHURU_FLAVORS } from './catCatalog.js';
import { createToonGradient, buildCatModel3D } from './catModel3D.js';
import {
  getTerrainHeight,
  buildMeadowWorld,
  buildMouse3D,
  buildShadowSlime3D,
  buildStormCloud3D,
  buildStarOrb3D,
  buildQuestRing3D
} from './world3D.js';
import { SoundEngine } from './audio.js';

const STORAGE_KEY = 'magical_cats_3d_quest_highscore';
const ROUND_TIME = 90.0;
const BOUNDS_X = 7.4;
const BOUNDS_Z_MIN = -3.8;
const BOUNDS_Z_MAX = 4.6;

function lerpAngle(current, target, t) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

export function bootGame() {
  const stage = document.getElementById('stageWrapper');
  const glContainer = document.getElementById('glHost');
  const overlayCanvas = document.getElementById('uiOverlay');
  const octx = overlayCanvas.getContext('2d');

  // UI DOM
  const startOverlay = document.getElementById('startOverlay');
  const endOverlay = document.getElementById('endOverlay');
  const startGameBtn = document.getElementById('startGameBtn');
  const startSandboxBtn = document.getElementById('startSandboxBtn');
  const playAgainBtn = document.getElementById('playAgainBtn');
  const goSandboxBtn = document.getElementById('goSandboxBtn');
  const modeSwitchBtn = document.getElementById('modeSwitchBtn');
  const restartQuickBtn = document.getElementById('restartQuickBtn');
  const soundBtn = document.getElementById('soundBtn');
  const fsBtn = document.getElementById('fsBtn');
  const playBtn = document.getElementById('playBtn');
  const churuBtn = document.getElementById('churuBtn');
  const churuMenu = document.getElementById('churuMenu');
  const closeChuruBtn = document.getElementById('closeChuruBtn');
  const flyAllBtn = document.getElementById('flyAllBtn');
  const gatherBtn = document.getElementById('gatherBtn');
  const allMagicBtn = document.getElementById('allMagicBtn');
  const spawnWaveBtn = document.getElementById('spawnWaveBtn');

  const scorePill = document.getElementById('scorePill');
  const sandboxPill = document.getElementById('sandboxPill');
  const centerHud = document.getElementById('centerHud');
  const scoreVal = document.getElementById('scoreVal');
  const comboPill = document.getElementById('comboPill');
  const timerVal = document.getElementById('timerVal');
  const feverFill = document.getElementById('feverFill');
  const feverBtn = document.getElementById('feverBtn');
  const highScoreLabel = document.getElementById('highScoreLabel');
  const endTitle = document.getElementById('endTitle');
  const endRank = document.getElementById('endRank');
  const endScore = document.getElementById('endScore');
  const endDefeated = document.getElementById('endDefeated');
  const endCombo = document.getElementById('endCombo');
  const endMvp = document.getElementById('endMvp');
  const endHighScore = document.getElementById('endHighScore');

  const catToast = document.getElementById('catToast');
  const toastDot = document.getElementById('toastDot');
  const toastName = document.getElementById('toastName');
  const toastPower = document.getElementById('toastPower');

  const sound = new SoundEngine();

  // --- THREE.JS SCENE SETUP ---
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd8f0fa, 22, 68);

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 160);
  const baseCamPos = new THREE.Vector3(0, 4.75, 13.9);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 1.35, -0.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  glContainer.appendChild(renderer.domElement);

  const toonGradient = createToonGradient();
  const world = buildMeadowWorld(scene, toonGradient);

  // --- 3D PARTICLE POOL ---
  const particles3D = [];
  const pGeoSphere = new THREE.SphereGeometry(0.08, 8, 6);
  const pGeoRing = new THREE.TorusGeometry(0.14, 0.025, 6, 16);

  function spawn3DParticle(x, y, z, vx, vy, vz, color, size = 1.0, maxLife = 0.9, isRing = false) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(isRing ? pGeoRing : pGeoSphere, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    if (isRing) mesh.rotation.x = Math.PI / 2;
    scene.add(mesh);
    particles3D.push({ mesh, mat, vx, vy, vz, life: 0, maxLife, isRing, baseSize: size });
  }

  function burstSparkles3D(x, y, z, color, count = 12, speed = 2.6) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.15) * Math.PI * 0.6;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      spawn3DParticle(
        x + (Math.random() - 0.5) * 0.3,
        y + (Math.random() - 0.5) * 0.3,
        z + (Math.random() - 0.5) * 0.3,
        Math.cos(a) * Math.cos(el) * sp,
        Math.sin(el) * sp + 1.2,
        Math.sin(a) * Math.cos(el) * sp,
        color,
        0.55 + Math.random() * 0.7,
        0.65 + Math.random() * 0.6
      );
    }
  }

  // --- 2D FLOATING OVERLAY POPUPS (Score, Hearts, Churu Tube) ---
  const floatingTexts = [];
  function addFloatingText(worldPos, text, color = '#d97706', scale = 1.0) {
    if (floatingTexts.length >= 9) floatingTexts.shift();
    const pos = worldPos.clone();
    pos.x += (Math.random() - 0.5) * 0.65;
    pos.y += (floatingTexts.length % 3) * 0.28;
    floatingTexts.push({
      pos,
      vy: 1.55,
      text,
      color,
      life: 0,
      maxLife: 1.05,
      scale
    });
  }

  function projectToOverlay(worldPos) {
    const v = worldPos.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * overlayCanvas.width,
      y: (-v.y * 0.5 + 0.5) * overlayCanvas.height,
      visible: v.z < 1
    };
  }

  // --- BUILD ALL 12 ARTICULATED 3D CATS ---
  const cats = CAT_CATALOG.map((def, idx) => {
    const rig = buildCatModel3D(def, toonGradient);
    const [hx, hz] = def.home;
    const hy = getTerrainHeight(hx, hz);
    rig.root.position.set(hx, hy, hz);
    const initYaw = idx % 2 === 0 ? 0.45 : -0.45;
    rig.root.rotation.y = initYaw;
    scene.add(rig.root);

    return {
      def,
      rig,
      x: hx,
      z: hz,
      altitude: 0,
      vz: 0,
      yaw: initYaw,
      targetYaw: initYaw,
      targetX: hx,
      targetZ: hz,
      targetAlt: 0,
      state: 'idle', // idle, walk, chase, fly, pounce, cast, eat, lick, dance, picked, falling, land
      stateTimer: 1.5 + idx * 0.35,
      idleTime: Math.random() * 4,
      actionTimer: 0,
      actionFired: false,
      walkPhase: Math.random() * Math.PI * 2,
      breathPhase: Math.random() * Math.PI * 2,
      // Blinking & ear twitch
      blinkTimer: 1.4 + Math.random() * 3.0,
      blinkValue: 0,
      earTwitchTimer: 2.0 + Math.random() * 4.0,
      earTwitchVal: 0,
      // 4-phase Dragon Flight
      flightStage: 'takeoff',
      flightCycle: 0,
      flapCount: 0,
      glideTimer: 0,
      // Picked-up pendulum
      pendulumRoll: 0,
      pendulumVel: 0,
      // Targets & buffs
      chaseTargetId: null,
      spellTarget: null,
      buffType: null,
      buffTimer: 0,
      lickCooldown: 0,
      pointsEarned: 0,
      hearts: 1
    };
  });

  // --- GAME STATE ---
  let mode = 'title'; // title | playing | ended | sandbox
  let isPlaying = true;
  let elapsed = 0;
  let lastTs = performance.now();

  let score = 0;
  let highScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let timeLeft = ROUND_TIME;
  let combo = 0, maxCombo = 1, comboTimer = 0;
  let defeatedCount = 0;
  let feverCharge = 0, feverActiveTimer = 0;
  let screenShake = 0;

  let churuMode = false;
  let churuFlavor = 'tuna';
  let isSqueezingChuru = false;
  let pointerScreenX = 640, pointerScreenY = 360;
  const churuWorldPos = new THREE.Vector3(0, 0.8, 1.5);

  let mouseNormX = 0, mouseNormY = 0;
  let camYawOffset = 0;
  let isOrbiting = false;
  let hoveredCat = null;
  let draggedCat = null;
  let dragStartScreen = { x: 0, y: 0 };
  let dragMoved = false;
  let lastDragX = 0;
  let toastTimer = null;

  const questRings = [];
  const starOrbs = [];
  const mice = [];
  const shadowSlimes = [];
  const stormClouds = [];
  const magicBolts = [];
  let nextId = 1;

  let questSpawnTimer = 1.6, orbSpawnTimer = 2.0, mouseSpawnTimer = 2.2, slimeSpawnTimer = 5.5, cloudSpawnTimer = 11.0;

  highScoreLabel.textContent = `🏆 คะแนนสูงสุด: ${highScore.toLocaleString()}`;

  // Raycaster & Drag Planes
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const dragVerticalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitPoint = new THREE.Vector3();

  function showToast(color, title, subtitle) {
    toastDot.style.background = color;
    toastName.textContent = title;
    toastPower.textContent = subtitle ? `• ${subtitle}` : '';
    catToast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => catToast.classList.remove('visible'), 2300);
  }

  function setChuruMode(enabled) {
    churuMode = enabled;
    isSqueezingChuru = false;
    churuBtn.classList.toggle('active-churu', churuMode);
    churuMenu.classList.toggle('open', churuMode);
    stage.classList.toggle('churu-active', churuMode);
    if (churuMode) {
      draggedCat = null;
      const fl = CHURU_FLAVORS[churuFlavor];
      showToast(fl.tube, `🐟 หยิบขนมแมวเลียรส${fl.name}แล้ว!`, 'เลื่อนเมาส์ใกล้น้องแมวแล้วกดค้างบีบให้แลบลิ้นเลีย ♥');
    }
  }

  document.querySelectorAll('.flavor-btn[data-flavor]').forEach(btn => {
    btn.addEventListener('click', () => {
      churuFlavor = btn.dataset.flavor;
      document.querySelectorAll('.flavor-btn[data-flavor]').forEach(b => b.classList.toggle('selected', b === btn));
      const fl = CHURU_FLAVORS[churuFlavor];
      showToast(fl.tube, `เปลี่ยนเป็นแมวเลียรส${fl.name}`, `บัฟ: ${fl.label}`);
    });
  });

  // --- SCORING & HUD ---
  function addScore(basePoints, worldPos, color, cat, prefix = '') {
    if (cat) {
      cat.pointsEarned += basePoints;
      if (cat.pointsEarned >= cat.hearts * 320 && cat.hearts < 5) {
        cat.hearts++;
        addFloatingText(new THREE.Vector3(cat.x, getTerrainHeight(cat.x, cat.z) + 1.5, cat.z), `❤️ Lv.${cat.hearts}!`, '#ec4899', 1.1);
        burstSparkles3D(cat.x, getTerrainHeight(cat.x, cat.z) + 0.9, cat.z, 0xf472b6, 12, 2.5);
      }
    }
    if (mode !== 'playing') {
      if (prefix) addFloatingText(worldPos, prefix.trim(), color, 0.95);
      return;
    }
    combo = Math.min(12, combo + 1);
    comboTimer = 5.2;
    if (combo > maxCombo) maxCombo = combo;
    const feverMul = feverActiveTimer > 0 ? 2 : 1;
    const pts = Math.round(basePoints * (1 + (combo - 1) * 0.25) * feverMul);
    score += pts;
    if (cat) cat.pointsEarned += (pts - basePoints);
    if (feverActiveTimer <= 0) feverCharge = Math.min(100, feverCharge + (basePoints >= 150 ? 20 : 10));
    addFloatingText(worldPos, `${prefix}+${pts}`, color, basePoints >= 150 ? 1.18 : 1.0);
    updateHud();
  }

  function updateHud() {
    scoreVal.textContent = score.toLocaleString();
    if (combo >= 2 && mode === 'playing') {
      comboPill.textContent = `x${combo}${feverActiveTimer > 0 ? ' • 2X!' : ''}`;
      comboPill.classList.add('active');
    } else if (feverActiveTimer > 0 && mode === 'playing') {
      comboPill.textContent = '🌈 2X!';
      comboPill.classList.add('active');
    } else comboPill.classList.remove('active');

    const secs = Math.max(0, Math.ceil(timeLeft));
    timerVal.textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    timerVal.classList.toggle('urgent', mode === 'playing' && timeLeft <= 15);
    const pct = feverActiveTimer > 0 ? (feverActiveTimer / 10.0) * 100 : feverCharge;
    feverFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    feverFill.classList.toggle('ready', feverCharge >= 100 || feverActiveTimer > 0);
    feverBtn.classList.toggle('show', mode === 'playing' && feverCharge >= 100 && feverActiveTimer <= 0);
  }

  function applyModeUI() {
    const isGame = mode === 'playing' || mode === 'ended';
    const isSandbox = mode === 'sandbox';
    scorePill.classList.toggle('hidden-el', !isGame);
    centerHud.classList.toggle('hidden-el', !isGame);
    sandboxPill.classList.toggle('hidden-el', !isSandbox);
    restartQuickBtn.classList.toggle('hidden-el', !isGame);
    modeSwitchBtn.innerHTML = isSandbox ? '🎮 <span class="lbl">โหมดเกม</span>' : '🌿 <span class="lbl">เล่นอิสระ</span>';
    updateHud();
  }

  // --- WORLD ENTITY SPAWNERS ---
  function clearDynamicEntities() {
    [questRings, starOrbs, mice, shadowSlimes, stormClouds, magicBolts].forEach(arr => {
      arr.forEach(item => scene.remove(item.mesh || item.root));
      arr.length = 0;
    });
  }

  function spawnQuestRing() {
    if (questRings.length >= 2) return;
    const activeIds = new Set(questRings.map(q => q.catId));
    const pool = cats.filter(c => !activeIds.has(c.def.id));
    if (!pool.length) return;
    const targetCat = pool[Math.floor(Math.random() * pool.length)];
    const x = (Math.random() - 0.5) * 10.5;
    const z = -2.2 + Math.random() * 5.6;
    const y = getTerrainHeight(x, z);
    const obj = buildQuestRing3D(targetCat.def.accent);
    obj.root.position.set(x, y, z);
    scene.add(obj.root);
    questRings.push({ id: nextId++, catId: targetCat.def.id, catDef: targetCat.def, x, y, z, ...obj, life: 0, maxLife: 20.0 });
    burstSparkles3D(x, y + 0.5, z, targetCat.def.accent, 10, 2.2);
  }

  function spawnStarOrb(golden = false) {
    if (starOrbs.length >= 7) return;
    const x = (Math.random() - 0.5) * 12.0;
    const z = -2.8 + Math.random() * 6.5;
    const targetY = getTerrainHeight(x, z) + 0.42;
    const isGold = golden || Math.random() < 0.28;
    const obj = buildStarOrb3D(isGold);
    obj.root.position.set(x, targetY + 4.5, z);
    scene.add(obj.root);
    starOrbs.push({ id: nextId++, x, y: targetY + 4.5, z, targetY, landed: false, golden: isGold, ...obj, life: 0, maxLife: 14.0 });
  }

  function spawnMouse(golden = false) {
    if (mice.length >= 3) return;
    const fromLeft = Math.random() > 0.5;
    const x = fromLeft ? -7.2 : 7.2;
    const z = -2.2 + Math.random() * 5.8;
    const isGold = golden || Math.random() < 0.28;
    const obj = buildMouse3D(isGold, toonGradient);
    obj.root.position.set(x, getTerrainHeight(x, z), z);
    scene.add(obj.root);
    mice.push({
      id: nextId++, x, z, tx: (Math.random() - 0.5) * 10, tz: -2.2 + Math.random() * 5.8,
      yaw: fromLeft ? Math.PI / 2 : -Math.PI / 2, golden: isGold,
      speed: isGold ? 3.2 : 2.3, phase: Math.random() * 6, ...obj, life: 0, maxLife: 19.0
    });
    sound.playSqueak();
  }

  function spawnShadowSlime() {
    if (shadowSlimes.length >= 2) return;
    const fromLeft = Math.random() > 0.5;
    const x = fromLeft ? -7.0 : 7.0;
    const z = -2.0 + Math.random() * 5.2;
    const obj = buildShadowSlime3D(toonGradient);
    obj.root.position.set(x, getTerrainHeight(x, z), z);
    scene.add(obj.root);
    shadowSlimes.push({
      id: nextId++, x, z, tx: (Math.random() - 0.5) * 9, tz: -2.0 + Math.random() * 5.2,
      hp: 2, maxHp: 2, hitFlash: 0, hopPhase: Math.random() * 6, ...obj, life: 0, maxLife: 24.0
    });
    showToast('#7c3aed', '👾 สไลม์เงามืด 3D บุกทุ่งหญ้า!', 'คลิกที่สไลม์ให้น้องแมวยิงเวทมนตร์ใส่!');
  }

  function spawnStormCloud() {
    if (stormClouds.length >= 2) return;
    const fromLeft = Math.random() > 0.5;
    const x = fromLeft ? -8.5 : 8.5;
    const y = 3.6 + Math.random() * 1.4;
    const z = -2.0 + Math.random() * 3.5;
    const root = buildStormCloud3D(toonGradient);
    root.position.set(x, y, z);
    scene.add(root);
    stormClouds.push({ id: nextId++, x, y, z, vx: (fromLeft ? 1 : -1) * 1.05, root, life: 0, maxLife: 20.0 });
    showToast('#6d28d9', '⛈️ เมฆฝนป่วนลอยมาบนฟ้า!', 'กด 🐉 บินโฉบ หรืออุ้มแมวขึ้นไปชนได้เลย!');
  }

  function fireMagicBolt(cat, targetObj, targetKind) {
    const start = new THREE.Vector3(cat.x, getTerrainHeight(cat.x, cat.z) + cat.altitude + 0.85, cat.z);
    const mat = new THREE.MeshBasicMaterial({ color: cat.def.accent });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat);
    mesh.position.copy(start);
    scene.add(mesh);
    magicBolts.push({
      mesh, cat, targetId: targetObj.id, targetKind,
      dmg: cat.buffType === 'magic' ? 2 : 1,
      speed: 12.5, life: 0, maxLife: 2.2
    });
  }

  function completeQuestRing(idx, cat) {
    const q = questRings[idx];
    scene.remove(q.root);
    questRings.splice(idx, 1);
    defeatedCount++;
    screenShake = 0.25;
    cat.x = q.x; cat.z = q.z; cat.altitude = 0;
    startCatCast(cat, false, null);
    sound.playFanfare(combo + 1);
    addScore(150, new THREE.Vector3(q.x, q.y + 1.3, q.z), cat.def.accentHex, cat, `${cat.def.icon} เควสสำเร็จ! `);
    showToast(cat.def.accentHex, `${cat.def.icon} ${cat.def.name} ร่ายเวทสำเร็จ!`, 'รับโบนัสคอมโบและดาวทอง!');
    spawnStarOrb(true);
  }

  function clearStormCloud(idx, cat) {
    const cl = stormClouds[idx];
    scene.remove(cl.root);
    stormClouds.splice(idx, 1);
    defeatedCount++;
    screenShake = 0.30;
    burstSparkles3D(cl.x, cl.y, cl.z, 0xfde047, 22, 3.8);
    burstSparkles3D(cl.x, cl.y, cl.z, 0xf472b6, 14, 3.2);
    sound.playFanfare(combo + 2);
    addScore(200, new THREE.Vector3(cl.x, cl.y + 0.6, cl.z), '#059669', cat, '🌈 ปัดเมฆ! ');
    showToast('#10b981', '🌈 เปลี่ยนเมฆฝนเป็นสายรุ้งสำเร็จ!', '+200 คะแนนและดาวโบนัส!');
    spawnStarOrb(true);
  }

  function activateFever() {
    if (mode !== 'playing' || feverCharge < 100 || feverActiveTimer > 0) return;
    feverCharge = 0;
    feverActiveTimer = 10.0;
    screenShake = 0.4;
    sound.playFanfare(6);
    showToast('#f59e0b', '🌈 RAINBOW FEVER TIME! (คะแนน x2 นาน 10 วิ!)', 'แมวทั้ง 12 ตัวปลดปล่อยเวทมนตร์รวมพลัง!');

    for (let i = shadowSlimes.length - 1; i >= 0; i--) {
      const sl = shadowSlimes[i];
      burstSparkles3D(sl.x, getTerrainHeight(sl.x, sl.z) + 0.5, sl.z, 0xfde047, 18, 3.5);
      addScore(160, new THREE.Vector3(sl.x, 1.2, sl.z), '#8b5cf6', cats[1], '🌈 ');
      scene.remove(sl.root);
      shadowSlimes.splice(i, 1);
      defeatedCount++;
    }
    for (let i = stormClouds.length - 1; i >= 0; i--) clearStormCloud(i, cats[3]);
    for (let i = starOrbs.length - 1; i >= 0; i--) {
      const o = starOrbs[i];
      burstSparkles3D(o.x, o.y, o.z, 0xfef08a, 10, 2.5);
      addScore(o.golden ? 100 : 50, new THREE.Vector3(o.x, o.y + 0.4, o.z), '#d97706', null, '⭐ ');
      scene.remove(o.root);
      starOrbs.splice(i, 1);
    }
    cats.forEach((c, idx) => setTimeout(() => startCatCast(c, false, null), idx * 55));
    for (let k = 0; k < 5; k++) spawnStarOrb(true);
    updateHud();
  }

  // --- CAT ACTION STARTERS ---
  function startDragonFlight(cat, destX, destZ) {
    if (!cat.def.canFly || cat.state === 'picked') return;
    cat.state = 'fly';
    cat.flightStage = 'takeoff';
    cat.actionTimer = 0;
    cat.flightCycle = 0;
    cat.flapCount = 0;
    cat.glideTimer = 0;
    cat.vz = 0;
    cat.targetX = destX ?? (Math.random() - 0.5) * 12.5;
    cat.targetZ = destZ ?? (-2.6 + Math.random() * 6.0);
    cat.targetAlt = 2.4 + Math.random() * 1.4;
    cat.targetYaw = Math.atan2(cat.targetX - cat.x, cat.targetZ - cat.z);
  }

  function startCatChaseMouse(cat, mouse) {
    if (cat.state === 'picked') return;
    cat.state = 'chase';
    cat.chaseTargetId = mouse.id;
    cat.actionTimer = 0;
    cat.targetYaw = Math.atan2(mouse.x - cat.x, mouse.z - cat.z);
  }

  function startCatPounce(cat, mouse) {
    cat.state = 'pounce';
    cat.actionTimer = 0;
    cat.actionFired = false;
    cat.chaseTargetId = mouse.id;
    cat.targetYaw = Math.atan2(mouse.x - cat.x, mouse.z - cat.z);
  }

  function startCatEat(cat, wasGolden) {
    cat.state = 'eat';
    cat.actionTimer = 0;
    cat.altitude = 0;
    cat.vz = 0;
    burstSparkles3D(cat.x, getTerrainHeight(cat.x, cat.z) + 0.8, cat.z, 0xf472b6, wasGolden ? 14 : 8, 2.2);
    sound.playChime(cat.def.note, 0.08, 0);
    sound.playChime(cat.def.note * 1.5, 0.08, 0.1);
  }

  function startCatDance(cat) {
    if (cat.state === 'picked') return;
    cat.state = 'dance';
    cat.actionTimer = 0;
  }

  function startCatCast(cat, showBanner = false, explicitTarget = null) {
    if (cat.state === 'picked') return;
    cat.state = 'cast';
    cat.actionTimer = 0;
    cat.actionFired = false;
    cat.spellTarget = explicitTarget;
    cat.altitude = 0;
    cat.vz = 0;
    if (explicitTarget) {
      cat.targetYaw = Math.atan2(explicitTarget.obj.x - cat.x, explicitTarget.obj.z - cat.z);
    }
    const gy = getTerrainHeight(cat.x, cat.z);
    spawn3DParticle(cat.x, gy + 0.08, cat.z, 0, 0.12, 0, cat.def.accent, 3.6, 1.35, true);
    if (showBanner) showToast(cat.def.accentHex, `${cat.def.icon} ${cat.def.name} ใช้พลังวิเศษ!`, cat.def.power);
  }

  // --- 3D SKELETAL ANIMATION & DRAGON FLIGHT KINEMATICS ---
  function applyCatSkeletonPose(cat, dt) {
    const r = cat.rig;
    const def = cat.def;
    const isMoving = cat.state === 'walk' || cat.state === 'chase';
    const isSprint = cat.state === 'chase';

    // 1. Blinking 3D Eyelids & Twitching Ears
    cat.blinkTimer -= dt;
    if (cat.blinkTimer <= 0) {
      cat.blinkValue = 1.0;
      cat.blinkTimer = Math.random() < 0.22 ? 0.30 : (2.2 + Math.random() * 3.2);
    } else if (cat.blinkValue > 0) {
      cat.blinkValue = Math.max(0, cat.blinkValue - dt * 7.5);
    }
    const forceHappyClose = cat.state === 'lick' || cat.state === 'eat' || (cat.state === 'idle' && def.idleKind === 'sunGroom');
    const lidScaleY = forceHappyClose ? 1.0 : Math.max(0.01, cat.blinkValue);
    r.eyelids.forEach(lid => { lid.scale.y = lidScaleY; });

    cat.earTwitchTimer -= dt;
    if (cat.earTwitchTimer <= 0) {
      cat.earTwitchVal = 1.0;
      cat.earTwitchTimer = 2.0 + Math.random() * 4.5;
    } else if (cat.earTwitchVal > 0) {
      cat.earTwitchVal = Math.max(0, cat.earTwitchVal - dt * 6.5);
    }
    r.ears[0].rotation.z = 0.34 + Math.sin(cat.earTwitchVal * Math.PI) * 0.28;
    r.ears[1].rotation.z = -0.34 - Math.sin(cat.earTwitchVal * Math.PI) * 0.14;

    // 2. Animated 3D Pink Licking Tongue (Churu!)
    if (cat.state === 'lick') {
      const lick = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 16 + cat.breathPhase));
      r.tonguePivot.scale.set(1, 1, lick);
      r.tonguePivot.rotation.x = 0.35 + lick * 0.35;
    } else {
      r.tonguePivot.scale.setScalar(0.001);
    }

    // 3. 5-Segment Travelling-Wave 3D Tail
    const tailFreq = isSprint ? 11 : (cat.state === 'picked' ? 9 : 3.8);
    const tailAmp = isSprint ? 0.22 : (cat.state === 'picked' ? 0.32 : 0.16);
    r.tailSegs.forEach((seg, i) => {
      if (i === 0) {
        seg.rotation.x = cat.state === 'picked' ? 2.4 : (cat.state === 'pounce' ? 1.35 : 0.62);
        seg.rotation.z = Math.sin(elapsed * tailFreq + cat.breathPhase) * tailAmp;
      } else {
        seg.rotation.z = Math.sin(elapsed * tailFreq - i * 0.65 + cat.breathPhase) * tailAmp * 1.15;
        seg.rotation.x = (cat.state === 'picked' ? 0.08 : -0.14) + Math.cos(elapsed * tailFreq * 0.7 - i * 0.5) * 0.07;
      }
    });

    // 4. 4 Two-Joint 3D Legs + Body Pitch/Roll/Stretch
    let bodyY = 0.44 + cat.altitude;
    let bodyPitchX = 0;
    let bodyRollZ = 0;
    let headPitchX = 0;
    let headYawY = 0;
    let headRollZ = 0;

    if (cat.state === 'picked') {
      // REAL 3D Dangling Picked-Up Pose!
      bodyPitchX = -0.82; // Elongated vertical dangle!
      bodyRollZ = cat.pendulumRoll;
      headPitchX = 0.68; // Head looks up adorably while body dangles!
      const kick = Math.sin(elapsed * 11 + cat.breathPhase);
      r.legs.fl.hip.rotation.x = 0.65 + kick * 0.32;
      r.legs.fr.hip.rotation.x = 0.65 - kick * 0.32;
      r.legs.bl.hip.rotation.x = 0.85 - kick * 0.28;
      r.legs.br.hip.rotation.x = 0.85 + kick * 0.28;
      Object.values(r.legs).forEach(l => { l.knee.rotation.x = 0.25; });
    } else if (isMoving) {
      // TRUE 4-Legged Diagonal Quadruped Stride (Front + Hind Legs + Knees ALL Articulating!)
      const p = cat.walkPhase;
      const amp = isSprint ? 0.78 : 0.52;
      const setLeg = (leg, phase) => {
        const swing = Math.sin(phase);
        const lift = Math.max(0, Math.cos(phase));
        leg.hip.rotation.x = swing * amp;
        leg.knee.rotation.x = -lift * (isSprint ? 0.82 : 0.55);
      };
      setLeg(r.legs.fl, p);
      setLeg(r.legs.br, p + 0.18);
      setLeg(r.legs.fr, p + Math.PI);
      setLeg(r.legs.bl, p + Math.PI + 0.18);

      bodyY += Math.abs(Math.sin(p)) * (isSprint ? 0.14 : 0.06);
      bodyPitchX = isSprint ? 0.14 + Math.sin(p * 2) * 0.08 : Math.sin(p * 2) * 0.03;
      bodyRollZ = Math.sin(p) * 0.05;
    } else if (cat.state === 'cast') {
      if (cat.actionTimer < 0.34) {
        // Crouch charge!
        bodyY -= 0.11;
        bodyPitchX = 0.18;
        headPitchX = -0.25;
        Object.values(r.legs).forEach(l => { l.hip.rotation.x = -0.35; l.knee.rotation.x = 0.75; });
      } else {
        // Rearing up on hind legs casting magic!
        bodyY += 0.22;
        bodyPitchX = -0.72;
        headPitchX = 0.45;
        const wave = Math.sin(cat.actionTimer * 14) * 0.35;
        r.legs.fl.hip.rotation.x = -0.85 + wave;
        r.legs.fr.hip.rotation.x = -0.85 - wave;
        r.legs.fl.knee.rotation.x = -0.45;
        r.legs.fr.knee.rotation.x = -0.45;
        r.legs.bl.hip.rotation.x = 0.65;
        r.legs.br.hip.rotation.x = 0.65;
        r.legs.bl.knee.rotation.x = 0.15;
        r.legs.br.knee.rotation.x = 0.15;
      }
    } else if (cat.state === 'pounce') {
      if (cat.actionTimer < 0.28) {
        bodyY -= 0.14;
        bodyPitchX = 0.26;
        bodyRollZ = Math.sin(cat.actionTimer * 44) * 0.12; // Cute butt-wiggle before pounce!
        Object.values(r.legs).forEach(l => { l.hip.rotation.x = -0.45; l.knee.rotation.x = 0.85; });
      } else {
        bodyPitchX = -0.25;
        r.legs.fl.hip.rotation.x = -0.8; r.legs.fr.hip.rotation.x = -0.8;
        r.legs.bl.hip.rotation.x = 0.75; r.legs.br.hip.rotation.x = 0.75;
        Object.values(r.legs).forEach(l => { l.knee.rotation.x = -0.2; });
      }
    } else if (cat.state === 'eat' || cat.state === 'lick') {
      const bob = Math.sin(elapsed * 16 + cat.breathPhase);
      bodyY -= 0.04;
      headPitchX = (cat.state === 'lick' ? -0.32 : 0.32) + bob * 0.14;
      r.legs.fl.hip.rotation.x = -0.15; r.legs.fr.hip.rotation.x = -0.15;
      r.legs.bl.hip.rotation.x = 0.25; r.legs.br.hip.rotation.x = 0.25;
      Object.values(r.legs).forEach(l => { l.knee.rotation.x = 0.1; });
    } else if (cat.state === 'dance') {
      const hop = Math.abs(Math.sin(cat.actionTimer * 9.5));
      bodyY += hop * 0.55;
      bodyPitchX = -0.48;
      bodyRollZ = Math.sin(cat.actionTimer * 9.5) * 0.22;
      r.legs.fl.hip.rotation.x = -0.9; r.legs.fr.hip.rotation.x = -0.9;
      r.legs.bl.hip.rotation.x = 0.45; r.legs.br.hip.rotation.x = 0.45;
    } else if (cat.state === 'fly') {
      // Aerodynamic tucked-paws dragon flight posture!
      bodyPitchX = cat.flightStage === 'takeoff' ? -0.35
        : cat.flightStage === 'flare' ? -0.42
        : cat.flightStage === 'glide' ? 0.14
        : THREE.MathUtils.clamp(-cat.vz * 0.08, -0.3, 0.25);
      bodyRollZ = cat.flightStage === 'glide' ? Math.sin(elapsed * 2.5 + cat.breathPhase) * 0.26 : 0;
      r.legs.fl.hip.rotation.x = 0.55; r.legs.fr.hip.rotation.x = 0.55;
      r.legs.bl.hip.rotation.x = 0.72; r.legs.br.hip.rotation.x = 0.72;
      Object.values(r.legs).forEach(l => { l.knee.rotation.x = -0.65; });
    } else {
      // IDLE: 12 Completely Unique Signature Idle Animations!
      const t = cat.idleTime;
      Object.values(r.legs).forEach(l => { l.hip.rotation.x = 0; l.knee.rotation.x = 0; });
      bodyY += Math.sin(cat.breathPhase) * 0.018;

      switch (def.idleKind) {
        case 'flowerBloom': {
          // Head sprout blooms smoothly from closed bud to glowing open golden flower!
          const bloom = 0.5 + 0.5 * Math.sin(t * 1.4);
          headPitchX = -0.12 - bloom * 0.12;
          if (r.special.flowerSprout) {
            r.special.flowerSprout.petals.forEach(p => { p.rotation.x = THREE.MathUtils.lerp(-1.1, 0.15, bloom); });
            r.special.flowerSprout.flowerHead.rotation.y = t * 0.9;
          }
          break;
        }
        case 'orbitMeditate': {
          // Levitates serenely while 3D planets & golden halo orbit!
          bodyY += 0.38 + Math.sin(t * 2.5) * 0.14;
          r.legs.fl.hip.rotation.x = 0.45; r.legs.fr.hip.rotation.x = 0.45;
          r.legs.bl.hip.rotation.x = -0.45; r.legs.br.hip.rotation.x = -0.45;
          if (r.special.constellation) {
            r.special.constellation.orbitGroup.rotation.y = t * 1.8;
            r.special.constellation.halo.position.y = 0.44 + Math.sin(t * 3.5) * 0.04;
          }
          break;
        }
        case 'dandelionBat': {
          // Playfully rears & bats upward at floating dandelion seeds!
          const bat = Math.max(0, Math.sin(t * 3.6));
          r.legs.fl.hip.rotation.x = -0.95 * bat;
          headPitchX = -0.22 * bat;
          break;
        }
        case 'noseButterfly': {
          // 3D companion butterfly hovers near nose; head tracks & tilts curiously!
          headRollZ = Math.sin(t * 2.6) * 0.22;
          headYawY = Math.sin(t * 2.0) * 0.28;
          if (r.special.butterfly) {
            const bf = r.special.butterfly;
            bf.bfGroup.position.set(Math.sin(t * 2.0) * 0.26, 0.34 + Math.cos(t * 3.4) * 0.12, 0.72);
            const fl = Math.sin(t * 18) * 0.75;
            bf.wL.rotation.y = fl;
            bf.wR.rotation.y = -fl;
          }
          break;
        }
        case 'sakuraPrance': {
          // Graceful prancing front-paw tap shaking loose sakura petals!
          const tap = Math.sin(t * 5.0);
          r.legs.fl.hip.rotation.x = Math.min(0, tap * 0.65);
          r.legs.fr.hip.rotation.x = Math.min(0, -tap * 0.65);
          headPitchX = -0.14;
          break;
        }
        case 'leafWhirlwind': {
          // Playful rhythmic bounce & happy head wiggle!
          bodyY += Math.abs(Math.sin(t * 4.5)) * 0.12;
          headRollZ = Math.sin(t * 4.5) * 0.16;
          break;
        }
        case 'sunGroom': {
          // Warm sun-basking paw groom + big fluffy tail swish!
          bodyY -= 0.08;
          r.legs.fl.hip.rotation.x = -0.85;
          r.legs.fl.knee.rotation.x = -0.55;
          headPitchX = 0.24 + Math.sin(t * 6.5) * 0.12;
          break;
        }
        case 'starTailPlay': {
          // Crouches playfully watching its glowing 3D star-tipped tail!
          bodyY -= 0.07;
          headYawY = Math.sin(t * 3.0) * 0.45;
          if (r.special.starTip) r.special.starTip.rotation.z = t * 3.5;
          break;
        }
        case 'bubbleJuggle': {
          // Bounces translucent 3D bubble above its nose!
          const bounce = Math.abs(Math.sin(t * 4.2));
          headPitchX = -0.25 - bounce * 0.15;
          if (r.special.bubble) {
            r.special.bubble.position.y = 0.65 + bounce * 0.55;
            r.special.bubble.scale.setScalar(0.85 + bounce * 0.25);
          }
          break;
        }
        case 'dragonSmoke': {
          // Proud chest lift puffing violet 3D torus smoke rings!
          headPitchX = -0.18 + Math.sin(t * 2.4) * 0.08;
          break;
        }
        case 'cloudPillow': {
          // Joyful bounce on its fluffy 3D cloud pillow!
          const b = Math.abs(Math.sin(t * 3.8));
          bodyY += 0.18 + b * 0.26;
          if (r.special.cloudPillow) r.special.cloudPillow.position.y = -0.38 - b * 0.12;
          break;
        }
        case 'fairyGroom': {
          // Cute rhythmic ear-grooming paw bob!
          r.legs.fr.hip.rotation.x = -0.95;
          r.legs.fr.knee.rotation.x = -0.6;
          headRollZ = -0.18 + Math.sin(t * 7.0) * 0.14;
          break;
        }
      }
    }

    r.bodyPivot.position.y = bodyY;
    r.bodyPivot.rotation.set(bodyPitchX, 0, bodyRollZ);
    r.headPivot.rotation.set(headPitchX, headYawY, headRollZ);

    // 5. 2-Segment Articulated 3D Dragon Wings Kinematics!
    if (r.wings.length > 0) {
      let shoulderZ = 0.25;
      let elbowZ = 0.20;

      if (cat.state === 'fly') {
        if (cat.flightStage === 'takeoff') {
          const u = Math.min(1, cat.actionTimer / 0.42);
          shoulderZ = u < 0.45 ? 1.05 : THREE.MathUtils.lerp(1.05, -0.95, (u - 0.45) / 0.55);
          elbowZ = u < 0.45 ? -0.35 : 0.35;
        } else if (cat.flightStage === 'glide') {
          shoulderZ = 0.24 + Math.sin(elapsed * 3.8 + cat.breathPhase) * 0.07;
          elbowZ = -0.06;
        } else if (cat.flightStage === 'flare') {
          shoulderZ = -0.58;
          elbowZ = -0.22;
        } else {
          // Asymmetric Dragon Wingbeat: 35% Fast Power Downstroke / 65% Folded Recovery Upstroke!
          const p = cat.flightCycle % 1;
          if (p < 0.35) {
            const u = p / 0.35;
            const e = u * u * (3 - 2 * u);
            shoulderZ = THREE.MathUtils.lerp(1.08, -0.92, e);
            elbowZ = THREE.MathUtils.lerp(-0.18, 0.35, e);
          } else {
            const u = (p - 0.35) / 0.65;
            const e = u * u * (3 - 2 * u);
            shoulderZ = THREE.MathUtils.lerp(-0.92, 1.08, e);
            elbowZ = 0.25 + Math.sin(u * Math.PI) * 0.92; // Sharp wingtip fold on upstroke!
          }
        }
      } else if (cat.state === 'cast' || cat.state === 'dance') {
        shoulderZ = 0.55 + Math.sin(elapsed * 12) * 0.35;
        elbowZ = 0.1;
      } else {
        shoulderZ = 0.22 + Math.sin(elapsed * 3.2 + cat.breathPhase) * 0.14;
        elbowZ = 0.18;
      }

      r.wings.forEach(w => {
        w.shoulder.rotation.z = w.side * shoulderZ;
        w.elbow.rotation.z = w.side * elbowZ;
      });
    }

    // 6. Ground Shadow & Quest/Buff Ring
    const sf = Math.max(0.28, 1 - cat.altitude / 6.0);
    r.shadow.scale.setScalar(sf);
    r.shadow.material.opacity = 0.26 * sf;

    const isWanted = mode === 'playing' && questRings.some(q => q.catId === def.id);
    if (isWanted) {
      r.groundRing.material.color.setHex(0xfacc15);
      r.groundRing.material.opacity = 0.55 + 0.35 * Math.sin(elapsed * 7);
    } else if (cat.buffType) {
      r.groundRing.material.color.setHex(cat.buffType === 'speed' ? 0x38bdf8 : cat.buffType === 'magic' ? 0xfbbf24 : 0xf472b6);
      r.groundRing.material.opacity = 0.65;
    } else if (hoveredCat === cat) {
      r.groundRing.material.color.setHex(def.accent);
      r.groundRing.material.opacity = 0.65;
    } else {
      r.groundRing.material.opacity = 0;
    }
  }

  // --- UPDATE CAT AI & PHYSICS ---
  function updateCat(cat, dt) {
    const buffSpd = cat.buffType === 'speed' ? 1.35 : 1.0;
    const feverSpd = feverActiveTimer > 0 ? 1.3 : 1.0;
    const spdMul = buffSpd * feverSpd;

    cat.breathPhase += dt * 3.0;
    if (cat.buffTimer > 0) { cat.buffTimer -= dt; if (cat.buffTimer <= 0) cat.buffType = null; }
    if (cat.lickCooldown > 0) cat.lickCooldown = Math.max(0, cat.lickCooldown - dt);

    // Smooth 360° 3D Y-axis turning!
    cat.yaw = lerpAngle(cat.yaw, cat.targetYaw, Math.min(1, dt * 9.5));
    cat.rig.root.rotation.y = cat.yaw;

    // CHURU MAGNET & LICKING
    if (churuMode && cat.state !== 'picked' && cat.state !== 'fly' && cat.state !== 'falling') {
      const dist = Math.hypot(churuWorldPos.x - cat.x, churuWorldPos.z - cat.z);
      if (dist < 1.95 && isSqueezingChuru) {
        cat.state = 'lick';
        cat.targetYaw = Math.atan2(churuWorldPos.x - cat.x, churuWorldPos.z - cat.z);
        if (cat.lickCooldown <= 0) {
          cat.lickCooldown = 0.95;
          const fl = CHURU_FLAVORS[churuFlavor];
          cat.buffType = fl.buff;
          cat.buffTimer = 14.0;
          burstSparkles3D(cat.x, getTerrainHeight(cat.x, cat.z) + 0.85, cat.z, 0xf472b6, 6, 1.8);
          sound.playPurrPop(cat.def.note);
          addScore(fl.buff === 'hearts' ? 75 : 50, new THREE.Vector3(cat.x, getTerrainHeight(cat.x, cat.z) + 1.4, cat.z), '#ec4899', cat, '🐟 แผล็บๆ! ');
        }
        applyCatSkeletonPose(cat, dt);
        return;
      } else if (dist < 5.6 && dist >= 1.55 && (cat.state === 'idle' || cat.state === 'walk' || cat.state === 'lick')) {
        const idx = CAT_CATALOG.findIndex(d => d.id === cat.def.id);
        const angle = (idx / CAT_CATALOG.length) * Math.PI * 2;
        cat.targetX = THREE.MathUtils.clamp(churuWorldPos.x + Math.cos(angle) * 1.65, -BOUNDS_X, BOUNDS_X);
        cat.targetZ = THREE.MathUtils.clamp(churuWorldPos.z + Math.sin(angle) * 1.45, BOUNDS_Z_MIN, BOUNDS_Z_MAX);
        cat.state = 'walk';
      } else if (cat.state === 'lick' && (!isSqueezingChuru || dist >= 2.15)) {
        cat.state = 'idle'; cat.stateTimer = 0.8;
      }
    } else if (cat.state === 'lick') {
      cat.state = 'idle'; cat.stateTimer = 0.8;
    }

    // Auto-collect Star Orbs
    if (mode === 'playing' && cat.state !== 'picked') {
      for (let i = starOrbs.length - 1; i >= 0; i--) {
        const o = starOrbs[i];
        if (Math.hypot(o.x - cat.x, o.z - cat.z) < 1.0 && Math.abs(o.y - (getTerrainHeight(cat.x, cat.z) + cat.altitude + 0.5)) < 1.1) {
          burstSparkles3D(o.x, o.y, o.z, 0xfef08a, 12, 2.5);
          sound.playChime(cat.def.note * 1.25, 0.08);
          addScore(o.golden ? 100 : 50, new THREE.Vector3(o.x, o.y + 0.5, o.z), '#d97706', cat, '⭐ ');
          scene.remove(o.root);
          starOrbs.splice(i, 1);
        }
      }
    }

    // State Machine
    if (cat.state === 'picked') {
      cat.actionTimer += dt;
      cat.pendulumVel += (-32 * cat.pendulumRoll - 5.5 * cat.pendulumVel) * dt;
      cat.pendulumRoll = THREE.MathUtils.clamp(cat.pendulumRoll + cat.pendulumVel * dt, -0.55, 0.55);
      // Swoop into Storm Clouds while holding!
      const gy = getTerrainHeight(cat.x, cat.z);
      for (let i = stormClouds.length - 1; i >= 0; i--) {
        const cl = stormClouds[i];
        if (Math.hypot(cl.x - cat.x, cl.y - (gy + cat.altitude + 0.6), cl.z - cat.z) < 1.55) {
          clearStormCloud(i, cat);
        }
      }
    } else if (cat.state === 'falling') {
      cat.vz -= (cat.def.canFly ? 6.5 : 16.5) * dt;
      cat.altitude += cat.vz * dt;
      if (cat.altitude <= 0) {
        cat.altitude = 0; cat.vz = 0;
        if (mode === 'playing') {
          const rIdx = questRings.findIndex(q => q.catId === cat.def.id && Math.hypot(q.x - cat.x, q.z - cat.z) < 1.55);
          if (rIdx !== -1) { completeQuestRing(rIdx, cat); return; }
        }
        const nearMouse = mice.find(m => Math.hypot(m.x - cat.x, m.z - cat.z) < 2.2);
        if (nearMouse) { startCatPounce(cat, nearMouse); return; }
        const nearSlime = shadowSlimes.find(s => Math.hypot(s.x - cat.x, s.z - cat.z) < 3.4);
        if (nearSlime) { startCatCast(cat, false, { kind: 'slime', obj: nearSlime }); return; }
        sound.playChime(cat.def.note * 0.75, 0.05);
        cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 1.5 + Math.random() * 2.0;
      }
    } else if (cat.state === 'cast') {
      cat.actionTimer += dt;
      if (cat.actionTimer >= 0.34 && !cat.actionFired) {
        cat.actionFired = true;
        const gy = getTerrainHeight(cat.x, cat.z);
        burstSparkles3D(cat.x, gy + 0.85, cat.z, cat.def.accent, 18, 3.2);
        sound.playChime(cat.def.note, 0.08, 0);
        sound.playChime(cat.def.note * 1.25, 0.06, 0.08);
        let tgt = cat.spellTarget;
        if (!tgt && shadowSlimes.length > 0) {
          const sl = [...shadowSlimes].sort((a, b) => Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z))[0];
          if (Math.hypot(sl.x - cat.x, sl.z - cat.z) < 7.0) tgt = { kind: 'slime', obj: sl };
        }
        if (!tgt && stormClouds.length > 0 && Math.hypot(stormClouds[0].x - cat.x, stormClouds[0].z - cat.z) < 5.5) {
          tgt = { kind: 'cloud', obj: stormClouds[0] };
        }
        if (tgt) {
          cat.targetYaw = Math.atan2(tgt.obj.x - cat.x, tgt.obj.z - cat.z);
          fireMagicBolt(cat, tgt.obj, tgt.kind);
        }
      }
      if (cat.actionTimer >= 1.35) { cat.spellTarget = null; cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 1.8 + Math.random() * 2.2; }
    } else if (cat.state === 'pounce') {
      cat.actionTimer += dt;
      const m = mice.find(item => item.id === cat.chaseTargetId);
      if (cat.actionTimer >= 0.28) {
        if (!cat.actionFired) { cat.actionFired = true; cat.vz = 5.2; }
        if (m) {
          const dx = m.x - cat.x, dz = m.z - cat.z, d = Math.hypot(dx, dz);
          if (d > 0.15) { cat.x += (dx / d) * Math.min(d, 6.2 * dt); cat.z += (dz / d) * Math.min(d, 6.2 * dt); }
        }
        cat.vz -= 16.5 * dt;
        cat.altitude += cat.vz * dt;
        if (cat.altitude <= 0) {
          cat.altitude = 0; cat.vz = 0;
          const hitIdx = mice.findIndex(item => Math.hypot(item.x - cat.x, item.z - cat.z) < 1.2);
          if (hitIdx !== -1) {
            const caught = mice[hitIdx];
            scene.remove(caught.root);
            mice.splice(hitIdx, 1);
            defeatedCount++;
            addScore(caught.golden ? 180 : 120, new THREE.Vector3(cat.x, getTerrainHeight(cat.x, cat.z) + 1.3, cat.z), '#ec4899', cat, caught.golden ? '🐭✨ ง่ำๆ หนูทอง! ' : '🐭 ง่ำๆ! ');
            showToast(cat.def.accentHex, `${cat.def.icon} ${cat.def.name} จับหนูได้แล้ว!`, 'ง่ำๆ อร่อยจังเลย ♥');
            startCatEat(cat, caught.golden);
          } else { cat.state = 'idle'; cat.stateTimer = 1.0; }
        }
      }
    } else if (cat.state === 'eat') {
      cat.actionTimer += dt;
      if (cat.actionTimer >= 1.3) startCatDance(cat);
    } else if (cat.state === 'dance') {
      cat.actionTimer += dt;
      cat.targetYaw += dt * 4.5;
      if (cat.actionTimer >= 1.15) { cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 1.8 + Math.random() * 2.0; }
    } else if (cat.state === 'chase') {
      const m = mice.find(item => item.id === cat.chaseTargetId);
      if (!m) { cat.state = 'idle'; cat.stateTimer = 0.6; }
      else {
        const dx = m.x - cat.x, dz = m.z - cat.z, d = Math.hypot(dx, dz);
        if (d < 1.75) startCatPounce(cat, m);
        else {
          const sp = cat.def.speed * 1.75 * spdMul;
          cat.x += (dx / d) * Math.min(d, sp * dt);
          cat.z += (dz / d) * Math.min(d, sp * dt);
          cat.targetYaw = Math.atan2(dx, dz);
          cat.walkPhase += dt * 15 * spdMul;
        }
      }
    } else if (cat.state === 'fly') {
      // 4-PHASE 3D DRAGON FLIGHT BIOMECHANICS
      cat.actionTimer += dt;
      if (stormClouds.length > 0) {
        const cl = stormClouds[0];
        cat.targetX = cl.x; cat.targetZ = cl.z; cat.targetAlt = Math.max(2.0, cl.y - getTerrainHeight(cl.x, cl.z));
        if (Math.hypot(cl.x - cat.x, cl.y - (getTerrainHeight(cat.x, cat.z) + cat.altitude + 0.5), cl.z - cat.z) < 1.3) {
          clearStormCloud(0, cat);
          cat.flightStage = 'flare'; cat.actionTimer = 0;
        }
      }
      const dx = cat.targetX - cat.x, dz = cat.targetZ - cat.z, d = Math.hypot(dx, dz);
      if (cat.flightStage === 'takeoff') {
        if (cat.actionTimer >= 0.18) {
          if (cat.vz === 0) {
            cat.vz = 5.4;
            sound.playWingWhoosh();
            spawn3DParticle(cat.x, getTerrainHeight(cat.x, cat.z) + 0.1, cat.z, 0, 0.3, 0, 0xffffff, 3.2, 0.6, true);
          }
          cat.altitude += cat.vz * dt;
          cat.vz -= 4.2 * dt;
          if (cat.actionTimer >= 0.44) { cat.flightStage = 'flap'; cat.flightCycle = 0; cat.flapCount = 0; }
        }
      } else if (cat.flightStage === 'flare') {
        cat.altitude -= 2.6 * dt;
        if (cat.altitude <= 0) {
          cat.altitude = 0; cat.vz = 0;
          spawn3DParticle(cat.x, getTerrainHeight(cat.x, cat.z) + 0.1, cat.z, 0, 0.15, 0, 0xffffff, 2.8, 0.5, true);
          cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 2.0 + Math.random() * 2.0;
        }
      } else if (d < 0.85) {
        cat.flightStage = 'flare'; cat.actionTimer = 0;
      } else {
        const sp = cat.def.speed * (cat.flightStage === 'glide' ? 1.65 : 1.32) * spdMul;
        cat.x += (dx / d) * Math.min(d, sp * dt);
        cat.z += (dz / d) * Math.min(d, sp * dt);
        cat.targetYaw = Math.atan2(dx, dz);
        if (cat.flightStage === 'flap') {
          const prev = cat.flightCycle % 1;
          cat.flightCycle += dt * 2.15;
          const cur = cat.flightCycle % 1;
          if (prev < 0.18 && cur >= 0.18) {
            cat.vz = Math.min(3.5, (cat.targetAlt - cat.altitude) * 1.4 + 1.8);
            sound.playWingWhoosh();
            spawn3DParticle(cat.x, getTerrainHeight(cat.x, cat.z) + cat.altitude, cat.z, 0, -0.5, 0, cat.def.wingColor || 0xffffff, 2.4, 0.45, true);
          }
          cat.vz -= 4.6 * dt;
          cat.altitude = Math.max(0.9, cat.altitude + cat.vz * dt);
          if (Math.floor(cat.flightCycle) > cat.flapCount) {
            cat.flapCount = Math.floor(cat.flightCycle);
            if (cat.flapCount >= 2 && cat.altitude >= cat.targetAlt * 0.78 && d > 2.2) {
              cat.flightStage = 'glide';
              cat.glideTimer = 1.2 + Math.random() * 0.55;
            }
          }
        } else if (cat.flightStage === 'glide') {
          cat.glideTimer -= dt;
          cat.altitude = Math.max(1.0, cat.altitude - 0.35 * dt);
          // Twin wingtip vortex sparkles!
          if (Math.random() < 0.6) {
            const gy = getTerrainHeight(cat.x, cat.z) + cat.altitude + 0.55;
            spawn3DParticle(cat.x + Math.cos(cat.yaw) * 0.7, gy, cat.z - Math.sin(cat.yaw) * 0.7, 0, 0.1, 0, cat.def.wingColor || 0xffffff, 0.45, 0.45);
            spawn3DParticle(cat.x - Math.cos(cat.yaw) * 0.7, gy, cat.z + Math.sin(cat.yaw) * 0.7, 0, 0.1, 0, cat.def.accent, 0.45, 0.45);
          }
          if (cat.glideTimer <= 0 || cat.altitude < cat.targetAlt * 0.65) {
            cat.flightStage = 'flap'; cat.flightCycle = 0; cat.flapCount = 0;
          }
        }
      }
    } else if (cat.state === 'walk') {
      const dx = cat.targetX - cat.x, dz = cat.targetZ - cat.z, d = Math.hypot(dx, dz);
      if (d < 0.25) {
        if (mode === 'playing') {
          const rIdx = questRings.findIndex(q => q.catId === cat.def.id && Math.hypot(q.x - cat.x, q.z - cat.z) < 1.45);
          if (rIdx !== -1) { completeQuestRing(rIdx, cat); return; }
        }
        cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 2.6 + Math.random() * 2.8;
      } else {
        const sp = cat.def.speed * spdMul;
        cat.x += (dx / d) * Math.min(d, sp * dt);
        cat.z += (dz / d) * Math.min(d, sp * dt);
        cat.targetYaw = Math.atan2(dx, dz);
        cat.walkPhase += dt * 9.5 * spdMul;
      }
    } else {
      // IDLE
      cat.idleTime += dt;
      // Dragon idle emits cute violet 3D torus smoke rings!
      if (cat.def.idleKind === 'dragonSmoke' && Math.random() < dt * 0.8) {
        const gy = getTerrainHeight(cat.x, cat.z) + 0.72;
        spawn3DParticle(cat.x + Math.sin(cat.yaw) * 0.55, gy, cat.z + Math.cos(cat.yaw) * 0.55, Math.sin(cat.yaw) * 0.6, 0.55, Math.cos(cat.yaw) * 0.6, 0xc084fc, 0.7, 1.2, true);
      }
      if (cat.def.idleKind === 'sakuraPrance' && Math.random() < dt * 2.2) {
        spawn3DParticle(cat.x + (Math.random() - 0.5) * 0.6, getTerrainHeight(cat.x, cat.z) + 1.1, cat.z + (Math.random() - 0.5) * 0.6, 0.3, -0.35, 0.1, 0xfbcfe8, 0.5, 1.3);
      }
      if (cat.def.idleKind === 'dandelionBat' && Math.random() < dt * 1.4) {
        spawn3DParticle(cat.x + (Math.random() - 0.5) * 0.5, getTerrainHeight(cat.x, cat.z) + 0.9, cat.z + (Math.random() - 0.5) * 0.5, 0.4, 0.45, 0.1, 0xffffff, 0.45, 1.6);
      }

      cat.stateTimer -= dt;
      if (cat.stateTimer <= 0) {
        const closeMouse = mice.find(m => Math.hypot(m.x - cat.x, m.z - cat.z) < 4.5);
        if (closeMouse && Math.random() < 0.72) { startCatChaseMouse(cat, closeMouse); }
        else {
          const closeSlime = shadowSlimes.find(s => Math.hypot(s.x - cat.x, s.z - cat.z) < 5.5);
          if (closeSlime && Math.random() < 0.65) startCatCast(cat, false, { kind: 'slime', obj: closeSlime });
          else if (cat.def.canFly && stormClouds.length > 0 && Math.random() < 0.55) startDragonFlight(cat, stormClouds[0].x, stormClouds[0].z);
          else {
            const r = Math.random();
            if (cat.def.canFly && r < 0.34) startDragonFlight(cat);
            else if (r < 0.80) {
              cat.targetX = (Math.random() - 0.5) * 13.0;
              cat.targetZ = BOUNDS_Z_MIN + Math.random() * (BOUNDS_Z_MAX - BOUNDS_Z_MIN);
              cat.state = 'walk';
            } else if (r < 0.92) startCatCast(cat, false, null);
            else startCatDance(cat);
          }
        }
      }
    }

    // Snap cat root cleanly to 3D terrain height!
    cat.x = THREE.MathUtils.clamp(cat.x, -BOUNDS_X, BOUNDS_X);
    cat.z = THREE.MathUtils.clamp(cat.z, BOUNDS_Z_MIN, BOUNDS_Z_MAX);
    cat.rig.root.position.set(cat.x, getTerrainHeight(cat.x, cat.z), cat.z);
    applyCatSkeletonPose(cat, dt);
  }

  // --- UPDATE WORLD ---
  function updateWorld(dt) {
    // Drifting clouds & swaying meadow flowers
    world.clouds.forEach(c => {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 26) c.group.position.x = -26;
    });
    world.flowers.forEach(f => {
      f.group.rotation.z = Math.sin(elapsed * 2.1 + f.phase) * 0.14;
    });

    // Update 3D particles
    for (let i = particles3D.length - 1; i >= 0; i--) {
      const p = particles3D[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        scene.remove(p.mesh);
        p.mat.dispose();
        particles3D.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const prog = p.life / p.maxLife;
      p.mat.opacity = Math.sin(prog * Math.PI) * 0.88;
      if (p.isRing) p.mesh.scale.setScalar(p.baseSize * (0.6 + prog * 1.1));
      else p.mesh.scale.setScalar(p.baseSize * (1 - prog * 0.45));
    }

    // Mice
    for (let i = mice.length - 1; i >= 0; i--) {
      const m = mice[i];
      m.life += dt; m.phase += dt * 18;
      const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz);
      if (d < 0.35) { m.tx = (Math.random() - 0.5) * 12; m.tz = -2.2 + Math.random() * 5.8; }
      else {
        m.x += (dx / d) * Math.min(d, m.speed * dt);
        m.z += (dz / d) * Math.min(d, m.speed * dt);
        m.yaw = lerpAngle(m.yaw, Math.atan2(dx, dz), Math.min(1, dt * 10));
      }
      m.root.position.set(m.x, getTerrainHeight(m.x, m.z) + Math.abs(Math.sin(m.phase)) * 0.08, m.z);
      m.root.rotation.y = m.yaw;
      m.tail.rotation.z = Math.sin(m.phase) * 0.45;
      if (m.life >= m.maxLife) { scene.remove(m.root); mice.splice(i, 1); }
    }

    // Shadow Slimes
    for (let i = shadowSlimes.length - 1; i >= 0; i--) {
      const s = shadowSlimes[i];
      s.life += dt; s.hopPhase += dt * 5.0;
      if (s.hitFlash > 0) {
        s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
        s.bodyMat.emissive.setHex(s.hitFlash > 0.2 ? 0xf472b6 : 0x3b0764);
      }
      const bounce = Math.max(0, Math.sin(s.hopPhase));
      const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { s.tx = (Math.random() - 0.5) * 10; s.tz = -2.0 + Math.random() * 5.2; }
      else {
        const move = bounce * 1.45;
        s.x += (dx / d) * Math.min(d, move * dt);
        s.z += (dz / d) * Math.min(d, move * dt);
        s.root.rotation.y = Math.atan2(dx, dz);
      }
      s.root.position.set(s.x, getTerrainHeight(s.x, s.z), s.z);
      s.dome.position.y = 0.06 + bounce * 0.55;
      s.dome.scale.set(1 + (0.4 - bounce) * 0.22, 1 - (0.4 - bounce) * 0.22, 1 + (0.4 - bounce) * 0.22);
      if (s.life >= s.maxLife) { scene.remove(s.root); shadowSlimes.splice(i, 1); }
    }

    // Homing Magic Bolts
    for (let i = magicBolts.length - 1; i >= 0; i--) {
      const b = magicBolts[i]; b.life += dt;
      const target = b.targetKind === 'slime' ? shadowSlimes.find(s => s.id === b.targetId) : stormClouds.find(c => c.id === b.targetId);
      if (!target || b.life >= b.maxLife) { scene.remove(b.mesh); magicBolts.splice(i, 1); continue; }
      const tp = new THREE.Vector3(target.x, b.targetKind === 'slime' ? getTerrainHeight(target.x, target.z) + 0.45 : target.y, target.z);
      const dir = tp.clone().sub(b.mesh.position);
      if (dir.length() < 0.55) {
        burstSparkles3D(tp.x, tp.y, tp.z, b.cat.def.accent, 16, 3.0);
        if (b.targetKind === 'slime') {
          target.hp -= b.dmg; target.hitFlash = 1.0;
          sound.playChime(b.cat.def.note * 1.4, 0.08);
          if (target.hp <= 0) {
            const idx = shadowSlimes.findIndex(s => s.id === target.id);
            if (idx !== -1) { scene.remove(target.root); shadowSlimes.splice(idx, 1); }
            defeatedCount++; screenShake = 0.28;
            burstSparkles3D(tp.x, tp.y, tp.z, 0xfde047, 22, 3.8);
            sound.playFanfare(combo + 1);
            addScore(160, tp.clone().add(new THREE.Vector3(0, 0.6, 0)), '#7c3aed', b.cat, '✨ กำจัดสไลม์! ');
            if (mode === 'playing') spawnStarOrb(true);
            startCatDance(b.cat);
          } else addFloatingText(tp.clone().add(new THREE.Vector3(0, 0.5, 0)), 'ZAP! ✨', b.cat.def.accentHex, 0.95);
        } else {
          const idx = stormClouds.findIndex(c => c.id === target.id);
          if (idx !== -1) clearStormCloud(idx, b.cat);
        }
        scene.remove(b.mesh); magicBolts.splice(i, 1); continue;
      }
      b.mesh.position.add(dir.normalize().multiplyScalar(b.speed * dt));
      if (Math.random() < 0.65) spawn3DParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 0.2, 0, b.cat.def.accent, 0.5, 0.35);
    }

    // Storm Clouds
    for (let i = stormClouds.length - 1; i >= 0; i--) {
      const cl = stormClouds[i]; cl.life += dt;
      cl.x += cl.vx * dt;
      cl.root.position.set(cl.x, cl.y + Math.sin(elapsed * 2.4 + cl.id) * 0.22, cl.z);
      if (cl.life >= cl.maxLife || Math.abs(cl.x) > 10.5) { scene.remove(cl.root); stormClouds.splice(i, 1); }
    }

    // Quest Rings & Star Orbs
    for (let i = questRings.length - 1; i >= 0; i--) {
      const q = questRings[i]; q.life += dt;
      q.outer.rotation.z = elapsed * 1.1;
      q.inner.rotation.z = -elapsed * 1.6;
      if (q.life >= q.maxLife) { scene.remove(q.root); questRings.splice(i, 1); }
    }
    for (let i = starOrbs.length - 1; i >= 0; i--) {
      const o = starOrbs[i]; o.life += dt;
      o.mesh.rotation.y = elapsed * 2.6;
      o.halo.lookAt(camera.position);
      if (!o.landed) {
        o.y -= 2.2 * dt;
        if (o.y <= o.targetY) { o.y = o.targetY; o.landed = true; }
      }
      o.root.position.set(o.x, o.y + (o.landed ? Math.sin(elapsed * 4 + o.id) * 0.12 : 0), o.z);
      if (o.life >= o.maxLife) { scene.remove(o.root); starOrbs.splice(i, 1); }
    }

    if (mode !== 'playing') {
      mouseSpawnTimer -= dt;
      if (mouseSpawnTimer <= 0 && mice.length < 1 && mode === 'sandbox') { spawnMouse(false); mouseSpawnTimer = 11.0; }
      return;
    }

    // Timed Game Round
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; finishGameRound(); return; }
    if (combo > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }
    if (feverActiveTimer > 0) feverActiveTimer = Math.max(0, feverActiveTimer - dt);

    questSpawnTimer -= dt; if (questSpawnTimer <= 0) { spawnQuestRing(); questSpawnTimer = 6.5; }
    orbSpawnTimer -= dt; if (orbSpawnTimer <= 0) { spawnStarOrb(feverActiveTimer > 0); orbSpawnTimer = feverActiveTimer > 0 ? 1.5 : 3.2; }
    mouseSpawnTimer -= dt; if (mouseSpawnTimer <= 0) { spawnMouse(false); mouseSpawnTimer = 5.8 + Math.random() * 2.5; }
    slimeSpawnTimer -= dt; if (slimeSpawnTimer <= 0) { spawnShadowSlime(); slimeSpawnTimer = 9.0 + Math.random() * 3.5; }
    cloudSpawnTimer -= dt; if (cloudSpawnTimer <= 0) { spawnStormCloud(); cloudSpawnTimer = 15.0 + Math.random() * 5.0; }
    updateHud();
  }

  // --- 2D OVERLAY RENDERER (Labels, Quest Ring Icons, Floating Scores, Churu Tube) ---
  function render2DOverlay(dt) {
    octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    // Quest ring floating icon pills
    for (const q of questRings) {
      const p = projectToOverlay(new THREE.Vector3(q.x, q.y + 1.35, q.z));
      if (!p.visible) continue;
      const matched = draggedCat && draggedCat.def.id === q.catId;
      octx.save();
      octx.font = '800 13px "Segoe UI", "Noto Sans Thai", sans-serif';
      const txt = matched ? 'ปล่อยลงตรงนี้! ✨' : `วาง ${q.catDef.icon} ${q.catDef.name.replace('น้องแมว', '')}`;
      const tw = octx.measureText(txt).width;
      octx.fillStyle = matched ? '#fef08a' : 'rgba(255, 252, 244, 0.92)';
      octx.strokeStyle = q.catDef.accentHex;
      octx.lineWidth = 2;
      octx.beginPath();
      octx.roundRect(p.x - tw / 2 - 10, p.y - 13, tw + 20, 26, 13);
      octx.fill(); octx.stroke();
      octx.fillStyle = '#3b2f2f';
      octx.textAlign = 'center'; octx.textBaseline = 'middle';
      octx.fillText(txt, p.x, p.y);
      octx.restore();
    }

    // Hover / Quest beacon label on cats
    for (const cat of cats) {
      const isWanted = mode === 'playing' && questRings.some(q => q.catId === cat.def.id);
      if ((isWanted && cat.state !== 'picked') || (hoveredCat === cat && !draggedCat && !churuMode && mode !== 'title' && mode !== 'ended')) {
        const gy = getTerrainHeight(cat.x, cat.z);
        const p = projectToOverlay(new THREE.Vector3(cat.x, gy + cat.altitude + 1.48, cat.z));
        if (!p.visible) continue;
        const labelY = Math.max(68, p.y);
        octx.save();
        octx.font = '700 12.5px "Segoe UI", "Noto Sans Thai", sans-serif';
        const txt = isWanted ? `${cat.def.icon} อุ้มลงวงเวท!` : `${cat.def.icon} ${cat.def.name} (♥${cat.hearts})`;
        const tw = octx.measureText(txt).width;
        octx.fillStyle = isWanted ? '#fef08a' : 'rgba(255, 252, 244, 0.90)';
        octx.strokeStyle = isWanted ? '#d97706' : 'rgba(168, 139, 108, 0.4)';
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.roundRect(p.x - tw / 2 - 10, labelY - 12, tw + 20, 24, 12);
        octx.fill(); octx.stroke();
        octx.fillStyle = '#3b2f2f';
        octx.textAlign = 'center'; octx.textBaseline = 'middle';
        octx.fillText(txt, p.x, labelY);
        octx.restore();
      }
    }

    // Floating score popups
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) { floatingTexts.splice(i, 1); continue; }
      ft.pos.y += ft.vy * dt;
      ft.vy *= 0.95;
      const p = projectToOverlay(ft.pos);
      if (!p.visible) continue;
      const prog = ft.life / ft.maxLife;
      octx.save();
      octx.globalAlpha = prog < 0.65 ? 1 : (1 - prog) / 0.35;
      octx.font = `800 ${Math.round(16 * ft.scale)}px "Segoe UI", "Noto Sans Thai", sans-serif`;
      octx.textAlign = 'center';
      octx.strokeStyle = 'rgba(255,255,255,0.95)';
      octx.lineWidth = 4;
      const py = Math.max(64, p.y);
      octx.strokeText(ft.text, p.x, py);
      octx.fillStyle = ft.color;
      octx.fillText(ft.text, p.x, py);
      octx.restore();
    }

    // Churu Squeeze Tube Cursor
    if (churuMode) {
      const fl = CHURU_FLAVORS[churuFlavor];
      const sq = isSqueezingChuru ? 0.88 : 1.0;
      octx.save();
      octx.translate(pointerScreenX, pointerScreenY);
      octx.rotate(-0.42);
      octx.fillStyle = fl.cream; octx.strokeStyle = '#d97706'; octx.lineWidth = 1.5;
      octx.beginPath(); octx.arc(-20, 0, isSqueezingChuru ? 8 + Math.sin(elapsed * 20) * 2 : 5, 0, Math.PI * 2); octx.fill(); octx.stroke();
      octx.scale(1, sq);
      octx.fillStyle = fl.tube; octx.strokeStyle = fl.accent; octx.lineWidth = 2.2;
      octx.beginPath(); octx.roundRect(-14, -13, 66, 26, [4, 8, 8, 4]); octx.fill(); octx.stroke();
      octx.fillStyle = '#fff'; octx.beginPath(); octx.roundRect(0, -9, 36, 18, 5); octx.fill();
      octx.fillStyle = fl.accent; octx.font = '800 10px "Segoe UI", sans-serif'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
      octx.fillText('CHURU', 18, 0);
      octx.fillStyle = fl.accent; octx.fillRect(48, -13, 6, 26);
      octx.restore();
    }
  }

  // --- START / END / SANDBOX ---
  function startGameRound() {
    mode = 'playing'; isPlaying = true; playBtn.textContent = '⏸'; setChuruMode(false);
    score = 0; timeLeft = ROUND_TIME; combo = 0; maxCombo = 1; comboTimer = 0;
    defeatedCount = 0; feverCharge = 0; feverActiveTimer = 0;
    clearDynamicEntities();
    cats.forEach(c => { c.pointsEarned = 0; c.hearts = 1; c.state = 'idle'; c.altitude = 0; c.buffType = null; });
    startOverlay.classList.add('hidden'); endOverlay.classList.add('hidden');
    spawnQuestRing(); spawnStarOrb(true); spawnMouse(false); spawnShadowSlime();
    questSpawnTimer = 4.5; orbSpawnTimer = 2.8; mouseSpawnTimer = 5.0; slimeSpawnTimer = 8.5; cloudSpawnTimer = 11.0;
    applyModeUI(); sound.playFanfare(1);
    showToast('#f59e0b', '🎮 เริ่มเกม 3D ทุ่งหญ้าแมวเวทมนตร์!', 'ป้อนแมวเลีย จับหนู ยิงเวทใส่สไลม์ และอุ้มลงวงเวท!');
  }

  function enterSandboxMode() {
    mode = 'sandbox'; isPlaying = true; playBtn.textContent = '⏸';
    clearDynamicEntities(); feverActiveTimer = 0;
    startOverlay.classList.add('hidden'); endOverlay.classList.add('hidden');
    spawnMouse(false);
    applyModeUI();
    showToast('#059669', '🌿 โหมดเล่นอิสระ 3D (Sandbox)', 'หมุนกล้องด้วยคลิกขวาได้ • ลองป้อน 🐟 แมวเลีย หรือกด 🐉 บินโฉบ!');
  }

  function finishGameRound() {
    mode = 'ended'; draggedCat = null; feverActiveTimer = 0; setChuruMode(false);
    if (score > highScore) { highScore = score; localStorage.setItem(STORAGE_KEY, String(highScore)); }
    let rankText = 'C — นักฝึกหัดเวทมนตร์ 🌱', headline = 'ทำได้ดีมาก!';
    if (score >= 4000) { rankText = 'S — จอมเวทแมวระดับตำนาน 👑'; headline = 'สุดยอดจอมเวทแมว!!'; }
    else if (score >= 2200) { rankText = 'A — ผู้พิทักษ์ทุ่งหญ้า ✨'; headline = 'ยอดเยี่ยมมาก!'; }
    else if (score >= 1000) { rankText = 'B — เพื่อนรักน้องแมว 🐾'; headline = 'น่ารักมากเลย!'; }
    const mvp = [...cats].sort((a, b) => b.pointsEarned - a.pointsEarned)[0];
    endTitle.textContent = headline; endRank.textContent = rankText;
    endScore.textContent = score.toLocaleString(); endDefeated.textContent = String(defeatedCount);
    endCombo.textContent = `x${maxCombo}`;
    endMvp.textContent = `🌟 น้องแมว MVP ประจำรอบ: ${mvp.def.icon} ${mvp.def.name} (${mvp.pointsEarned.toLocaleString()} คะแนน)`;
    endHighScore.textContent = `🏆 สถิติสูงสุดตลอดกาล: ${highScore.toLocaleString()}`;
    highScoreLabel.textContent = `🏆 คะแนนสูงสุด: ${highScore.toLocaleString()}`;
    sound.playFanfare(6); endOverlay.classList.remove('hidden'); updateHud();
  }

  // --- RAYCAST POINTER INTERACTIONS ---
  function updatePointer(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerScreenX = e.clientX - rect.left;
    pointerScreenY = e.clientY - rect.top;
    mouseNormX = (pointerScreenX / rect.width) * 2 - 1;
    mouseNormY = -(pointerScreenY / rect.height) * 2 + 1;
    raycaster.setFromCamera({ x: mouseNormX, y: mouseNormY }, camera);
    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      churuWorldPos.set(
        THREE.MathUtils.clamp(hitPoint.x, -BOUNDS_X, BOUNDS_X),
        getTerrainHeight(hitPoint.x, hitPoint.z) + 0.65,
        THREE.MathUtils.clamp(hitPoint.z, BOUNDS_Z_MIN, BOUNDS_Z_MAX)
      );
    }
  }

  function pickCatFromRay() {
    const roots = cats.map(c => c.rig.root);
    const hits = raycaster.intersectObjects(roots, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && !obj.userData.catId) obj = obj.parent;
    if (!obj) return null;
    return cats.find(c => c.def.id === obj.userData.catId) || null;
  }

  renderer.domElement.addEventListener('contextmenu', e => { e.preventDefault(); if (churuMode) setChuruMode(false); });

  renderer.domElement.addEventListener('pointerdown', e => {
    if (mode === 'title' || mode === 'ended') return;
    updatePointer(e);

    if (e.button === 2 && !churuMode) {
      isOrbiting = true;
      lastDragX = e.clientX;
      return;
    }

    if (churuMode) {
      isSqueezingChuru = true;
      return;
    }

    // Check Shadow Slime hit
    const slimeHits = raycaster.intersectObjects(shadowSlimes.map(s => s.root), true);
    if (slimeHits.length > 0) {
      let obj = slimeHits[0].object;
      while (obj.parent && obj.parent !== scene) obj = obj.parent;
      const sl = shadowSlimes.find(s => s.root === obj);
      if (sl) {
        const casters = [...cats].filter(c => c.state !== 'picked')
          .sort((a, b) => Math.hypot(a.x - sl.x, a.z - sl.z) - Math.hypot(b.x - sl.x, b.z - sl.z)).slice(0, 2);
        casters.forEach((c, i) => setTimeout(() => startCatCast(c, false, { kind: 'slime', obj: sl }), i * 110));
        showToast('#7c3aed', '✨ สั่งน้องแมวยิงเวทมนตร์ใส่สไลม์!', '');
        return;
      }
    }

    // Check Mouse hit
    const mouseHits = raycaster.intersectObjects(mice.map(m => m.root), true);
    if (mouseHits.length > 0) {
      let obj = mouseHits[0].object;
      while (obj.parent && obj.parent !== scene) obj = obj.parent;
      const m = mice.find(item => item.root === obj);
      if (m) {
        const hunters = [...cats].filter(c => c.state !== 'picked')
          .sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)).slice(0, 2);
        hunters.forEach(c => startCatChaseMouse(c, m));
        sound.playSqueak();
        showToast('#f472b6', '🐭 น้องแมวกำลังวิ่งไล่จับหนู!', '');
        return;
      }
    }

    // Check Storm Cloud hit
    const cloudHits = raycaster.intersectObjects(stormClouds.map(c => c.root), true);
    if (cloudHits.length > 0) {
      let obj = cloudHits[0].object;
      while (obj.parent && obj.parent !== scene) obj = obj.parent;
      const cl = stormClouds.find(c => c.root === obj);
      if (cl) {
        const flyer = [...cats].filter(c => c.def.canFly && c.state !== 'picked')
          .sort((a, b) => Math.hypot(a.x - cl.x, a.z - cl.z) - Math.hypot(b.x - cl.x, b.z - cl.z))[0];
        if (flyer) { startDragonFlight(flyer, cl.x, cl.z); showToast(flyer.def.accentHex, `🐉 ${flyer.def.name} บินขึ้นไปปัดเมฆฝน!`, ''); }
        return;
      }
    }

    // Check Star Orb hit
    const orbHits = raycaster.intersectObjects(starOrbs.map(o => o.root), true);
    if (orbHits.length > 0) {
      let obj = orbHits[0].object;
      while (obj.parent && obj.parent !== scene) obj = obj.parent;
      const idx = starOrbs.findIndex(o => o.root === obj);
      if (idx !== -1) {
        const o = starOrbs[idx];
        burstSparkles3D(o.x, o.y, o.z, 0xfef08a, 14, 2.8);
        sound.playChime(o.golden ? 1046.5 : 880, 0.085);
        const near = [...cats].sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0];
        addScore(o.golden ? 100 : 50, new THREE.Vector3(o.x, o.y + 0.5, o.z), '#d97706', near, '⭐ ');
        scene.remove(o.root);
        starOrbs.splice(idx, 1);
        return;
      }
    }

    // Check Cat pick-up!
    const cat = pickCatFromRay();
    if (cat) {
      draggedCat = cat;
      dragStartScreen = { x: e.clientX, y: e.clientY };
      lastDragX = e.clientX;
      dragMoved = false;
      cat.state = 'picked';
      cat.actionTimer = 0;
      cat.vz = 0;
      cat.pendulumRoll = 0;
      cat.pendulumVel = 0;
      cat.altitude = Math.max(cat.altitude, 0.9);
      dragVerticalPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), new THREE.Vector3(cat.x, 1, cat.z));
      renderer.domElement.style.cursor = 'grabbing';
      sound.playMeow(cat.def.note);
      return;
    }

    // Clicked ground -> call nearest 2 cats over!
    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      const tx = THREE.MathUtils.clamp(hitPoint.x, -BOUNDS_X, BOUNDS_X);
      const tz = THREE.MathUtils.clamp(hitPoint.z, BOUNDS_Z_MIN, BOUNDS_Z_MAX);
      spawn3DParticle(tx, getTerrainHeight(tx, tz) + 0.06, tz, 0, 0.05, 0, 0xfef08a, 2.2, 0.55, true);
      const near = [...cats].filter(c => c.state !== 'picked')
        .sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz)).slice(0, 2);
      near.forEach((c, i) => {
        const ox = THREE.MathUtils.clamp(tx + (i - 0.5) * 1.1, -BOUNDS_X, BOUNDS_X);
        if (c.def.canFly && Math.random() < 0.45) startDragonFlight(c, ox, tz);
        else { c.targetX = ox; c.targetZ = tz; c.state = 'walk'; }
      });
      sound.playChime(783.99, 0.05);
    }
  });

  renderer.domElement.addEventListener('pointermove', e => {
    updatePointer(e);
    if (mode === 'title' || mode === 'ended') return;

    if (isOrbiting) {
      camYawOffset = THREE.MathUtils.clamp(camYawOffset - (e.clientX - lastDragX) * 0.004, -0.55, 0.55);
      lastDragX = e.clientX;
      return;
    }
    if (churuMode) return;

    if (draggedCat) {
      if (Math.hypot(e.clientX - dragStartScreen.x, e.clientY - dragStartScreen.y) > 6) dragMoved = true;
      const vx = e.clientX - lastDragX;
      lastDragX = e.clientX;
      if (raycaster.ray.intersectPlane(dragVerticalPlane, hitPoint)) {
        draggedCat.x = THREE.MathUtils.clamp(hitPoint.x, -BOUNDS_X, BOUNDS_X);
        draggedCat.z = THREE.MathUtils.clamp(hitPoint.z, BOUNDS_Z_MIN, BOUNDS_Z_MAX);
        const gy = getTerrainHeight(draggedCat.x, draggedCat.z);
        draggedCat.altitude = THREE.MathUtils.clamp(hitPoint.y - gy - 0.5, 0.5, 5.2);
      }
      draggedCat.pendulumVel += THREE.MathUtils.clamp(-vx * 0.04, -2.0, 2.0);
    } else {
      hoveredCat = pickCatFromRay();
      renderer.domElement.style.cursor = hoveredCat ? 'grab' : 'pointer';
    }
  });

  function onPointerUp() {
    isOrbiting = false;
    isSqueezingChuru = false;
    if (!draggedCat) return;
    const cat = draggedCat;
    draggedCat = null;
    renderer.domElement.style.cursor = hoveredCat ? 'grab' : 'pointer';
    if (!dragMoved) {
      cat.state = 'idle';
      startCatCast(cat, true, null);
    } else {
      if (mode === 'playing') {
        const rIdx = questRings.findIndex(q => q.catId === cat.def.id && Math.hypot(q.x - cat.x, q.z - cat.z) < 1.6);
        if (rIdx !== -1 && cat.altitude < 2.2) { completeQuestRing(rIdx, cat); return; }
      }
      cat.state = 'falling';
      cat.vz = 0;
    }
  }
  window.addEventListener('pointerup', onPointerUp);

  // --- RESIZE ---
  function handleResize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    overlayCanvas.width = w;
    overlayCanvas.height = h;
  }
  handleResize();
  window.addEventListener('resize', handleResize);

  // --- BUTTON BINDINGS ---
  startGameBtn.addEventListener('click', startGameRound);
  playAgainBtn.addEventListener('click', startGameRound);
  restartQuickBtn.addEventListener('click', startGameRound);
  startSandboxBtn.addEventListener('click', enterSandboxMode);
  goSandboxBtn.addEventListener('click', enterSandboxMode);
  modeSwitchBtn.addEventListener('click', () => { if (mode === 'sandbox') startGameRound(); else enterSandboxMode(); });
  feverBtn.addEventListener('click', activateFever);
  soundBtn.addEventListener('click', () => { soundBtn.textContent = sound.toggle() ? '🔊' : '🔇'; });
  playBtn.addEventListener('click', () => { isPlaying = !isPlaying; playBtn.textContent = isPlaying ? '⏸' : '▶'; });
  churuBtn.addEventListener('click', () => setChuruMode(!churuMode));
  closeChuruBtn.addEventListener('click', () => setChuruMode(false));

  flyAllBtn.addEventListener('click', () => {
    let idx = 0;
    cats.forEach(c => { if (c.def.canFly && c.state !== 'picked') { setTimeout(() => startDragonFlight(c), idx * 120); idx++; } });
    showToast('#38bdf8', '🐉 แมวมีปีกทั้ง 6 ตัวบินโฉบแบบมังกร 3D!', 'กระพือปีก 2 ข้อต่อ → ร่อนลม → หุบปีกลงจอด');
  });

  gatherBtn.addEventListener('click', () => {
    cats.forEach((c, i) => {
      if (c.state === 'picked') return;
      const a = (i / cats.length) * Math.PI * 2;
      const tx = Math.cos(a) * 3.1;
      const tz = 0.8 + Math.sin(a) * 2.2;
      if (c.def.canFly) startDragonFlight(c, tx, tz);
      else { c.targetX = tx; c.targetZ = tz; c.state = 'walk'; }
    });
    sound.playChime(659.25, 0.07, 0); sound.playChime(880, 0.08, 0.08);
  });

  allMagicBtn.addEventListener('click', () => {
    cats.forEach((c, i) => setTimeout(() => startCatCast(c, false, null), i * 70));
    showToast('#f59e0b', '✨ น้องแมวทั้ง 12 ตัวร่ายพลังเวทมนตร์!', '');
  });

  spawnWaveBtn.addEventListener('click', () => {
    spawnMouse(Math.random() < 0.4);
    spawnShadowSlime();
    showToast('#ec4899', '🐭 ปล่อยหนู 3D & 👾 สไลม์เงามืดแล้ว!', 'ดูน้องแมววิ่งไล่จับและยิงเวทใส่ได้เลย!');
  });

  fsBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) stage.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && churuMode) setChuruMode(false);
    else if (e.key.toLowerCase() === 'c' && mode !== 'title' && mode !== 'ended') setChuruMode(!churuMode);
    else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      if (mode === 'playing' && feverCharge >= 100 && feverActiveTimer <= 0) activateFever();
      else if (mode === 'sandbox') { isPlaying = !isPlaying; playBtn.textContent = isPlaying ? '⏸' : '▶'; }
    } else if (e.key.toLowerCase() === 'p') { isPlaying = !isPlaying; playBtn.textContent = isPlaying ? '⏸' : '▶'; }
    else if (e.key.toLowerCase() === 'f') fsBtn.click();
  });

  // --- MAIN ANIMATION LOOP ---
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (isPlaying) {
      elapsed += dt;
      updateWorld(dt);
      cats.forEach(c => updateCat(c, dt));

      // Soft-body separation between grounded cats so models never stack/clip into each other!
      for (let i = 0; i < cats.length; i++) {
        const a = cats[i];
        if (a.state === 'picked' || a.state === 'fly' || a.altitude > 0.6) continue;
        for (let j = i + 1; j < cats.length; j++) {
          const b = cats[j];
          if (b.state === 'picked' || b.state === 'fly' || b.altitude > 0.6) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          const minSep = 1.25;
          if (d < minSep && d > 0.001) {
            const push = (minSep - d) * 0.5 * Math.min(1, dt * 6.0);
            const nx = dx / d;
            const nz = dz / d;
            a.x = THREE.MathUtils.clamp(a.x - nx * push, -BOUNDS_X, BOUNDS_X);
            a.z = THREE.MathUtils.clamp(a.z - nz * push, BOUNDS_Z_MIN, BOUNDS_Z_MAX);
            b.x = THREE.MathUtils.clamp(b.x + nx * push, -BOUNDS_X, BOUNDS_X);
            b.z = THREE.MathUtils.clamp(b.z + nz * push, BOUNDS_Z_MIN, BOUNDS_Z_MAX);
            a.rig.root.position.set(a.x, getTerrainHeight(a.x, a.z), a.z);
            b.rig.root.position.set(b.x, getTerrainHeight(b.x, b.z), b.z);
          }
        }
      }
    } else if (draggedCat) {
      updateCat(draggedCat, dt);
    }

    // Gentle 3D parallax + right-drag orbit + screen shake
    const rCam = 14.3;
    const totalYaw = camYawOffset + mouseNormX * 0.08;
    const targetX = Math.sin(totalYaw) * rCam;
    const targetZ = Math.cos(totalYaw) * rCam;
    const targetY = 4.75 + mouseNormY * 0.35;
    camera.position.x += (targetX - camera.position.x) * Math.min(1, dt * 4);
    camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 4);
    camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 4);

    if (screenShake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * screenShake;
      camera.position.y += (Math.random() - 0.5) * screenShake;
      screenShake *= Math.max(0, 1 - dt * 10);
    }
    camera.lookAt(0, 1.35, -0.8);

    renderer.render(scene, camera);
    render2DOverlay(isPlaying ? dt : dt * 0.25);

    requestAnimationFrame(animate);
  }

  applyModeUI();
  requestAnimationFrame(animate);
}
