import { CAT_CATALOG, CHURU_FLAVORS } from './catCatalog.js';
import { CAT_ANATOMY } from './catAnatomy.js';
import { loadAllGameAssets } from './spriteProcessor.js';
import { drawWarpedSprite } from './spriteWarp.js';
import { initSpriteMeshGL, drawLive2DMesh } from './spriteMeshGL.js';
import { buildRig, drawRig, computeRigPose } from './rigCat.js';
import { extractVideoSpriteSet } from './videoSpriteLoader.js';
import { SoundEngine } from './audio.js';
import {
  drawAnimeHandsBack,
  drawAnimeHandsFront,
  drawMagicRibbonTrail,
  drawCastingMagicVfx,
  drawSwirlWindGust,
  drawSpeedStreak,
  drawFeatherParticle,
  drawPawprint
} from './animeVfx.js';

const STORAGE_KEY = 'magical_cats_25d_quest_highscore';
const ROUND_TIME = 90.0;
const W = 1280;
const H = 720;
const GROUND_TOP = 358;
const GROUND_BOT = 656;
const MARGIN_X = 76;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }

// Perspective 2.5D depth scaling: smaller near distant hill crest, larger in lush foreground!
function getDepthT(y) {
  return clamp((y - GROUND_TOP) / (GROUND_BOT - GROUND_TOP), 0, 1);
}
function getDepthScale(y) {
  return 0.68 + getDepthT(y) * 0.42;
}

export async function bootGame() {
  const stage = document.getElementById('stageWrapper');
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI DOM
  const loadingOverlay = document.getElementById('loadingOverlay');
  const loadingBarFill = document.getElementById('loadingBarFill');
  const loadingText = document.getElementById('loadingText');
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
  const urlParams = new URLSearchParams(window.location.search);
  const showFps = urlParams.get('fps') === '1';
  const enableVideoDemo = urlParams.get('videodemo') === '1';
  const disableMesh = urlParams.get('mesh') === '0';
  const forceBlink = urlParams.get('blink') === '1';
  const meshActive = initSpriteMeshGL(disableMesh);
  document.body.dataset.meshMode = meshActive ? 'webgl' : 'canvas2d';
  let fpsFrames = 0, fpsAccum = 0, fpsDisplay = null;

  // --- LOAD & CHROMA-KEY ALL 17 ANIME SPRITE SHEETS + WATERCOLOR MEADOW (INSTANT START!) ---
  const { meadowImg, sheets, walkSheets, partsSheets } = await loadAllGameAssets(CAT_CATALOG, (pct, done, total) => {
    if (loadingBarFill) loadingBarFill.style.width = `${Math.round(pct * 100)}%`;
    if (loadingText) loadingText.textContent = `กำลังปลุกน้องแมว 2.5D ทั้ง 17 ตัว... (${done}/${total})`;
  });

  if (loadingOverlay) {
    loadingOverlay.classList.add('hidden');
    loadingOverlay.style.display = 'none';
  }
  startOverlay.classList.remove('hidden');

  // --- AMBIENT 2.5D PARALLAX PROPS ---
  const skyClouds = Array.from({ length: 6 }, (_, i) => ({
    x: i * 245 + Math.random() * 60,
    y: 54 + (i % 3) * 44 + Math.random() * 16,
    scale: 0.72 + Math.random() * 0.55,
    speed: 9 + Math.random() * 10,
    alpha: 0.42 + Math.random() * 0.25
  }));

  const pollenMotes = Array.from({ length: 34 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 1.8 + Math.random() * 3.0,
    vx: 10 + Math.random() * 16,
    phase: Math.random() * Math.PI * 2,
    depth: 0.6 + Math.random() * 0.9
  }));

  const fgFlowers = Array.from({ length: 18 }, (_, i) => ({
    x: (i / 18) * W + (Math.random() - 0.5) * 45,
    y: H - 14 - Math.random() * 26,
    h: 24 + Math.random() * 24,
    color: ['#ffffff', '#fef08a', '#fbcfe8', '#ddd6fe', '#bae6fd'][i % 5],
    phase: Math.random() * Math.PI * 2
  }));

  // --- PARTICLES & FLOATING POPUPS ---
  const particles = [];
  const groundMarks = []; // Fading magic pawprints on the grass
  const floatingTexts = [];

  function spawnParticle(opts) {
    if (particles.length > 320) particles.shift();
    particles.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      size: opts.size || 6,
      color: opts.color || '#fde047',
      kind: opts.kind || 'sparkle', // sparkle | petal | leaf | bubble | ring | smoke | heart | star | feather | swirl | streak
      dir: opts.dir || 1,
      life: 0,
      maxLife: opts.maxLife || 0.9,
      rot: opts.rot ?? Math.random() * Math.PI * 2,
      vrot: opts.vrot ?? (Math.random() - 0.5) * 4,
      gravity: opts.gravity ?? 0
    });
  }

  function spawnPawprint(x, y, color) {
    if (groundMarks.length > 60) groundMarks.shift();
    groundMarks.push({ x, y, color, life: 0, maxLife: 1.25 });
  }

  function burstSparkles(x, y, color, count = 12, kind = 'sparkle', speed = 130) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.75) * speed;
      spawnParticle({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        size: 5 + Math.random() * 5,
        color,
        kind,
        maxLife: 0.65 + Math.random() * 0.45,
        gravity: kind === 'petal' || kind === 'leaf' || kind === 'feather' ? 42 : 68
      });
    }
  }

  function addFloatingText(x, y, text, color = '#d97706', scale = 1.0) {
    if (floatingTexts.length >= 9) floatingTexts.shift();
    floatingTexts.push({
      x: x + (Math.random() - 0.5) * 34,
      y: Math.max(76, y - (floatingTexts.length % 3) * 18),
      vy: -56,
      text,
      color,
      life: 0,
      maxLife: 1.05,
      scale
    });
  }

  // --- CREATE ALL 17 MAGICAL 2.5D ANIME CATS ---
  const cats = CAT_CATALOG.map((def, idx) => ({
    def,
    index: idx,
    frames: sheets[def.id],
    walkFrames: (walkSheets && walkSheets[def.id]) || null,
    videoSet: null,
    videoTime: Math.random() * 2,
    lastWasVideo: false,
    fadeFromWasVideo: false,
    lastDrawH: 104,
    fadeFromDrawH: 104,
    rig: (partsSheets && partsSheets[def.id]) ? buildRig(partsSheets[def.id], def) : null,
    rigPhase: Math.random() * Math.PI * 2,
    lastWasRig: false,
    fadeFromRig: false,
    fadeFromPose: null,
    x: def.home[0] * W,
    y: def.home[1] * H,
    altitude: 0,
    vz: 0,
    curSpeed: 0,
    swayLag: 0,
    lastFrameObj: null,
    lastMode: 'side',
    lastState: 'idle',
    fadeFromFrame: null,
    fadeFromMode: 'side',
    fadeT: 0,
    dir: idx % 2 === 0 ? 1 : -1, // 1 = facing right, -1 = facing left
    targetDir: idx % 2 === 0 ? 1 : -1,
    turnTimer: 0,
    turnHalfFlipped: false,
    targetX: def.home[0] * W,
    targetY: def.home[1] * H,
    targetAlt: 0,
    state: 'idle', // idle | walk | run | chase | fly | pounce | cast | eat | lick | dance | picked | falling
    stateTimer: 1.0 + (idx % 6) * 0.42,
    idleTime: Math.random() * 5,
    actionTimer: 0,
    actionFired: false,
    walkPhase: Math.random() * Math.PI * 2,
    prevStepIdx: 0,
    breathPhase: Math.random() * Math.PI * 2,
    // Blink (with double-blink), ear twitch & elastic landing squash
    blinkTimer: 1.2 + Math.random() * 2.8,
    blinkProg: 0,
    doubleBlinkPending: false,
    earTwitchTimer: 1.8 + Math.random() * 4.2,
    earTwitchProg: 0,
    earTwitchSide: idx % 2 === 0 ? -1 : 1,
    landBounceTimer: 0,
    // Anime pick-up hands open/release animation (0 = cradling, 0->1 = gracefully opening away!)
    handsVisible: false,
    handsOpenProg: 1,
    handsAnchorX: def.home[0] * W,
    handsAnchorY: def.home[1] * H,
    // Silky anime ribbon trail (for running/bounding, flying, casting, dancing!)
    trail: [],
    trailSampleTimer: 0,
    // 4-phase Dragon Flight
    flightStage: 'takeoff',
    flightCycle: 0,
    flapCount: 0,
    glideTimer: 0,
    // Picked-up pendulum physics
    pendulumAngle: 0,
    pendulumVel: 0,
    // Targets & buffs
    chaseTargetId: null,
    spellTarget: null,
    buffType: null,
    buffTimer: 0,
    lickCooldown: 0,
    pointsEarned: 0,
    hearts: 1
  }));

  // --- BACKGROUND LAZY-LOADER FOR 24FPS VIDEO-TO-SPRITE CLIPS (ZERO STARTUP BLOCKING!) ---
  const videoLoadBadge = document.getElementById('videoLoadBadge');
  const videoQueue = cats
    .map(cat => ({
      cat,
      vcfg: enableVideoDemo ? (cat.def.videoDemo || cat.def.videoSprite) : cat.def.videoSprite
    }))
    .filter(item => Boolean(item.vcfg));

  document.body.dataset.videosLoaded = `0/${videoQueue.length}`;
  if (videoQueue.length > 0) {
    let vDone = 0;
    let vOk = 0;
    let qCursor = 0;
    const totalV = videoQueue.length;
    const updateBadge = (finished = false) => {
      document.body.dataset.videosLoaded = `${vOk}/${totalV}`;
      if (!videoLoadBadge) return;
      if (finished) {
        if (vOk > 0) {
          videoLoadBadge.textContent = `✨ อัปเกรดแอนิเมชันลื่นพิเศษครบ ${vOk}/${totalV} ตัวแล้ว!`;
          videoLoadBadge.classList.add('show', 'done');
          setTimeout(() => videoLoadBadge.classList.remove('show'), 2800);
        } else {
          videoLoadBadge.classList.remove('show');
        }
      } else {
        videoLoadBadge.textContent = `🎬 กำลังปลุกแอนิเมชัน 24fps (${vDone}/${totalV})...`;
        videoLoadBadge.classList.remove('done');
        videoLoadBadge.classList.add('show');
      }
    };
    updateBadge(false);

    const runWorker = async () => {
      while (qCursor < totalV) {
        const { cat, vcfg } = videoQueue[qCursor++];
        try {
          const set = await extractVideoSpriteSet(vcfg.src, { onlyClipRanges: true, ...vcfg });
          cat.videoSet = set;
          cat.videoTime = Math.random() * 1.5;
          vOk++;
        } catch (err) {
          console.warn('Video sprite skipped:', cat.def.id, err);
        } finally {
          vDone++;
          updateBadge(vDone >= totalV);
        }
        await new Promise(r => requestAnimationFrame(r));
      }
    };
    const concurrency = Math.min(2, totalV);
    for (let w = 0; w < concurrency; w++) runWorker();
  }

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
  let pointerX = W / 2, pointerY = H / 2;
  let panX = 0, panY = 0;
  let hoveredCat = null;
  let draggedCat = null;
  let dragStart = { x: 0, y: 0 };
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

  let questSpawnTimer = 1.6, orbSpawnTimer = 2.0, mouseSpawnTimer = 2.4, slimeSpawnTimer = 5.5, cloudSpawnTimer = 11.0;

  highScoreLabel.textContent = `🏆 คะแนนสูงสุด: ${highScore.toLocaleString()}`;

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
  function addScore(basePoints, x, y, color, cat, prefix = '') {
    if (cat) {
      cat.pointsEarned += basePoints;
      if (cat.pointsEarned >= cat.hearts * 320 && cat.hearts < 5) {
        cat.hearts++;
        addFloatingText(cat.x, cat.y - cat.altitude - 98, `❤️ Lv.${cat.hearts}!`, '#ec4899', 1.1);
        burstSparkles(cat.x, cat.y - cat.altitude - 50, '#f472b6', 10, 'heart', 110);
      }
    }
    if (mode !== 'playing') {
      if (prefix) addFloatingText(x, y, prefix.trim(), color, 0.95);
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
    addFloatingText(x, y, `${prefix}+${pts}`, color, basePoints >= 150 ? 1.12 : 0.98);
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
    questRings.length = 0;
    starOrbs.length = 0;
    mice.length = 0;
    shadowSlimes.length = 0;
    stormClouds.length = 0;
    magicBolts.length = 0;
  }

  function spawnQuestRing() {
    if (questRings.length >= 2) return;
    const activeIds = new Set(questRings.map(q => q.catId));
    const pool = cats.filter(c => !activeIds.has(c.def.id));
    if (!pool.length) return;
    const targetCat = pool[Math.floor(Math.random() * pool.length)];
    const x = 180 + Math.random() * (W - 360);
    const y = GROUND_TOP + 55 + Math.random() * (GROUND_BOT - GROUND_TOP - 110);
    questRings.push({ id: nextId++, catId: targetCat.def.id, catDef: targetCat.def, x, y, life: 0, maxLife: 20.0 });
    burstSparkles(x, y, targetCat.def.accent, 10, 'sparkle', 95);
  }

  function spawnStarOrb(golden = false) {
    if (starOrbs.length >= 7) return;
    const x = 140 + Math.random() * (W - 280);
    const targetY = GROUND_TOP + 40 + Math.random() * (GROUND_BOT - GROUND_TOP - 80);
    const isGold = golden || Math.random() < 0.3;
    starOrbs.push({ id: nextId++, x, y: -40, targetY, landed: false, golden: isGold, life: 0, maxLife: 14.0 });
  }

  function spawnMouse(golden = false) {
    if (mice.length >= 3) return;
    const fromLeft = Math.random() > 0.5;
    const x = fromLeft ? 40 : W - 40;
    const y = GROUND_TOP + 65 + Math.random() * (GROUND_BOT - GROUND_TOP - 110);
    const isGold = golden || Math.random() < 0.28;
    mice.push({
      id: nextId++,
      x, y,
      tx: 160 + Math.random() * (W - 320),
      ty: GROUND_TOP + 65 + Math.random() * (GROUND_BOT - GROUND_TOP - 110),
      dir: fromLeft ? 1 : -1,
      golden: isGold,
      speed: isGold ? 215 : 160,
      phase: Math.random() * 6,
      life: 0,
      maxLife: 19.0
    });
    sound.playSqueak();
  }

  function spawnShadowSlime() {
    if (shadowSlimes.length >= 2) return;
    const fromLeft = Math.random() > 0.5;
    const x = fromLeft ? 50 : W - 50;
    const y = GROUND_TOP + 75 + Math.random() * (GROUND_BOT - GROUND_TOP - 130);
    shadowSlimes.push({
      id: nextId++,
      x, y,
      tx: 190 + Math.random() * (W - 380),
      ty: GROUND_TOP + 75 + Math.random() * (GROUND_BOT - GROUND_TOP - 130),
      hp: 2, maxHp: 2, hitFlash: 0, hopPhase: Math.random() * 6,
      life: 0, maxLife: 24.0
    });
    showToast('#7c3aed', '👾 สไลม์เงามืดบุกทุ่งหญ้า!', 'คลิกที่สไลม์ให้น้องแมวยิงเวทมนตร์ใส่!');
  }

  function spawnStormCloud() {
    if (stormClouds.length >= 2) return;
    const fromLeft = Math.random() > 0.5;
    stormClouds.push({
      id: nextId++,
      x: fromLeft ? -70 : W + 70,
      y: 120 + Math.random() * 110,
      vx: (fromLeft ? 1 : -1) * 72,
      life: 0,
      maxLife: 20.0
    });
    showToast('#6d28d9', '⛈️ เมฆฝนป่วนลอยมาบนฟ้า!', 'กด 🐉 บินโฉบ หรืออุ้มน้องแมวขึ้นไปชนได้เลย!');
  }

  // --- CAT ACTIONS ---
  function setCatTargetDir(cat, newDir) {
    if (newDir !== 0 && newDir !== cat.targetDir) {
      cat.targetDir = newDir;
      if (cat.turnTimer <= 0 && cat.dir !== newDir) {
        cat.turnTimer = 0.16;
        cat.turnHalfFlipped = false;
      }
    }
  }

  function startCatBoundRun(cat, destX, destY) {
    // Energetic anime bounding gallop (like 00:02 in both reference videos!)
    cat.state = 'run';
    cat.targetX = clamp(destX, MARGIN_X, W - MARGIN_X);
    cat.targetY = clamp(destY, GROUND_TOP + 18, GROUND_BOT);
    setCatTargetDir(cat, cat.targetX >= cat.x ? 1 : -1);
    // Initial swirl wind gust behind paws!
    spawnParticle({
      x: cat.x - cat.dir * 26, y: cat.y - 10,
      vx: -cat.dir * 55, vy: -8, size: 15,
      color: cat.def.rainbowRibbon ? '#c4b5fd' : '#e0f2fe',
      kind: 'swirl', dir: cat.dir, maxLife: 0.65
    });
  }

  function startDragonFlight(cat, destX = null, destY = null) {
    if (!cat.def.canFly) return;
    cat.state = 'fly';
    cat.flightStage = 'takeoff';
    cat.actionTimer = 0;
    cat.flightCycle = 0;
    cat.flapCount = 0;
    cat.glideTimer = 0;
    cat.vz = 0;
    cat.targetX = destX ?? (150 + Math.random() * (W - 300));
    cat.targetY = destY ?? (GROUND_TOP + 50 + Math.random() * (GROUND_BOT - GROUND_TOP - 110));
    cat.targetAlt = 150 + Math.random() * 120;
    setCatTargetDir(cat, cat.targetX >= cat.x ? 1 : -1);
  }

  function startCatCast(cat, manual = false, targetInfo = null) {
    cat.state = 'cast';
    cat.curSpeed = 0;
    cat.actionTimer = 0;
    cat.actionFired = false;
    cat.spellTarget = targetInfo;
    if (targetInfo && targetInfo.obj) {
      setCatTargetDir(cat, targetInfo.obj.x >= cat.x ? 1 : -1);
    }
    if (manual) {
      sound.playMeow(cat.def.note);
      showToast(cat.def.accent, `${cat.def.icon} ${cat.def.name}`, `ใช้พลัง: ${cat.def.power}`);
    }
  }

  function startCatChaseMouse(cat, mouse) {
    cat.state = 'chase';
    cat.chaseTargetId = mouse.id;
    setCatTargetDir(cat, mouse.x >= cat.x ? 1 : -1);
  }

  function startCatPounce(cat, mouse) {
    cat.state = 'pounce';
    cat.curSpeed = 0;
    cat.actionTimer = 0;
    cat.actionFired = false;
    cat.chaseTargetId = mouse.id;
    setCatTargetDir(cat, mouse.x >= cat.x ? 1 : -1);
    sound.playMeow(cat.def.note * 1.15);
  }

  function startCatEat(cat, isGold) {
    cat.state = 'eat';
    cat.actionTimer = 0;
    sound.playPurrPop(cat.def.note);
    burstSparkles(cat.x, cat.y - 46, isGold ? '#facc15' : '#f472b6', 14, 'heart', 120);
  }

  function startCatDance(cat) {
    cat.state = 'dance';
    cat.actionTimer = 0;
    burstSparkles(cat.x, cat.y - 54, cat.def.accent, 10, 'star', 110);
  }

  function fireMagicBolt(cat, targetObj, targetKind) {
    const dmg = cat.buffType === 'magic' ? 2 : 1;
    magicBolts.push({
      x: cat.x + cat.dir * 26,
      y: cat.y - cat.altitude - 58,
      targetKind,
      targetId: targetObj.id,
      cat,
      dmg,
      color: cat.def.accent,
      speed: 520,
      life: 0,
      maxLife: 2.2
    });
  }

  function completeQuestRing(idx, cat) {
    const q = questRings[idx];
    questRings.splice(idx, 1);
    defeatedCount++;
    screenShake = 6;
    burstSparkles(q.x, q.y - 24, q.catDef.accent, 22, 'star', 175);
    sound.playFanfare(combo + 1);
    addScore(180, q.x, q.y - 80, '#d97706', cat, '✨ ภารกิจสำเร็จ! ');
    showToast(q.catDef.accent, `${q.catDef.icon} ${q.catDef.name} ถึงวงเวทแล้ว!`, 'รับโบนัสคอมโบ!');
    startCatCast(cat, false, null);
    if (mode === 'playing') spawnStarOrb(true);
  }

  function clearStormCloud(idx, cat) {
    const cl = stormClouds[idx];
    stormClouds.splice(idx, 1);
    defeatedCount++;
    screenShake = 7;
    ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7'].forEach(col => {
      burstSparkles(cl.x, cl.y, col, 6, 'star', 165);
    });
    sound.playFanfare(combo + 2);
    addScore(200, cl.x, cl.y - 25, '#8b5cf6', cat, '🌈 ปัดเมฆ! ');
    showToast('#a855f7', '🌈 เปลี่ยนเมฆฝนเป็นสายรุ้งสำเร็จ!', '+200 คะแนนและดาวโบนัส!');
    if (mode === 'playing') spawnStarOrb(true);
  }

  function activateFever() {
    if (feverCharge < 100 || feverActiveTimer > 0) return;
    feverCharge = 0;
    feverActiveTimer = 10.0;
    screenShake = 8;
    sound.playFanfare(5);
    showToast('#ec4899', '🌈 RAINBOW FEVER 2X!', 'น้องแมวทั้ง 17 ตัวปล่อยริบบิ้นสายรุ้งและคะแนนคูณสอง!');
    cats.forEach((c, i) => {
      setTimeout(() => {
        if (c.state !== 'picked') {
          if (c.def.canFly) startDragonFlight(c);
          else startCatCast(c, false, null);
        }
      }, i * 50);
    });
    for (let i = 0; i < 4; i++) spawnStarOrb(true);
    updateHud();
  }

  // --- ANIME RIBBON TRAIL SAMPLER ---
  function updateCatTrail(cat, dt) {
    // Age existing ribbon points
    for (let i = cat.trail.length - 1; i >= 0; i--) {
      cat.trail[i].life -= dt;
      cat.trail[i].y -= 6 * dt; // Gentle ethereal upward drift
      if (cat.trail[i].life <= 0) cat.trail.splice(i, 1);
    }

    const emitTrail =
      cat.state === 'run' ||
      cat.state === 'chase' ||
      cat.state === 'fly' ||
      cat.state === 'pounce' ||
      cat.state === 'dance' ||
      (cat.state === 'cast' && cat.actionTimer > 0.18) ||
      feverActiveTimer > 0;

    if (emitTrail) {
      cat.trailSampleTimer -= dt;
      if (cat.trailSampleTimer <= 0) {
        cat.trailSampleTimer = 0.028;
        const ds = getDepthScale(cat.y) * cat.def.baseScale;
        const tx = cat.x - cat.dir * 26 * ds;
        const ty = cat.y - cat.altitude - 42 * ds + Math.sin(elapsed * 9 + cat.breathPhase) * 6;
        cat.trail.push({
          x: tx,
          y: ty,
          life: cat.state === 'fly' || cat.state === 'cast' ? 0.62 : 0.48,
          widthScale: ds * (cat.state === 'cast' || cat.state === 'fly' ? 1.15 : 0.92)
        });
        if (cat.trail.length > 22) cat.trail.shift();
      }
    }
  }

  // --- UPDATE CAT AI, BOUNDING, HANDS, FLIGHT & 17 UNIQUE IDLES ---
  function updateCat(cat, dt) {
    const buffSpd = cat.buffType === 'speed' ? 1.35 : 1.0;
    const feverSpd = feverActiveTimer > 0 ? 1.28 : 1.0;
    const spdMul = buffSpd * feverSpd;

    cat.breathPhase += dt * 3.1;
    if (cat.videoSet) cat.videoTime += dt;
    if (cat.buffTimer > 0) { cat.buffTimer -= dt; if (cat.buffTimer <= 0) cat.buffType = null; }
    if (cat.lickCooldown > 0) cat.lickCooldown = Math.max(0, cat.lickCooldown - dt);
    if (cat.landBounceTimer > 0) cat.landBounceTimer = Math.max(0, cat.landBounceTimer - dt);
    if (cat.fadeT > 0) cat.fadeT = Math.max(0, cat.fadeT - dt);

    // Lagged sway for organic picked-up follow-through
    const targetSway = cat.state === 'picked' ? clamp(cat.pendulumAngle * 0.14, -0.06, 0.06) : 0;
    cat.swayLag += (targetSway - cat.swayLag) * Math.min(1, dt * 8);

    // Anime release-hands graceful opening animation (00:01 of Video 2!)
    if (cat.state === 'picked') {
      cat.handsVisible = true;
      cat.handsOpenProg = Math.max(0, cat.handsOpenProg - dt * 7.5);
      cat.handsAnchorX = cat.x;
      cat.handsAnchorY = cat.y - cat.altitude;
    } else if (cat.handsVisible) {
      cat.handsOpenProg += dt * 2.8;
      if (cat.handsOpenProg >= 1) {
        cat.handsVisible = false;
        cat.handsOpenProg = 1;
      }
    }

    // Snappy natural anime eye-blink cycle (with occasional cute double-blink!)
    cat.blinkTimer -= dt;
    if (cat.blinkTimer <= 0) {
      cat.blinkProg += dt * 5.2; // ~0.19s full close-hold-open envelope
      if (cat.blinkProg >= 1) {
        cat.blinkProg = 0;
        if (cat.doubleBlinkPending) {
          cat.doubleBlinkPending = false;
          cat.blinkTimer = 0.08;
        } else {
          cat.doubleBlinkPending = Math.random() < 0.22;
          cat.blinkTimer = 2.0 + Math.random() * 3.4;
        }
      }
    }

    // Crisp feline ear-twitch cycle
    cat.earTwitchTimer -= dt;
    if (cat.earTwitchTimer <= 0) {
      cat.earTwitchProg += dt * 7.8; // quick ~0.13s flick!
      if (cat.earTwitchProg >= 1) {
        cat.earTwitchProg = 0;
        cat.earTwitchSide = Math.random() < 0.45 ? -1 : Math.random() < 0.85 ? 1 : 0;
        cat.earTwitchTimer = 2.4 + Math.random() * 4.8;
      }
    }

    // Smooth 2.5D non-paper-fold turn-around arc!
    if (cat.turnTimer > 0) {
      cat.turnTimer = Math.max(0, cat.turnTimer - dt);
      if (!cat.turnHalfFlipped && cat.turnTimer <= 0.08) {
        cat.dir = cat.targetDir;
        cat.turnHalfFlipped = true;
      }
    } else if (cat.dir !== cat.targetDir) {
      cat.dir = cat.targetDir;
    }

    updateCatTrail(cat, dt);

    // CHURU MAGNET & LICKING
    if (churuMode && cat.state !== 'picked' && cat.state !== 'fly' && cat.state !== 'falling') {
      const dist = Math.hypot(pointerX - cat.x, pointerY - cat.y);
      if (dist < 138 && isSqueezingChuru) {
        cat.state = 'lick';
        cat.curSpeed = 0;
        setCatTargetDir(cat, pointerX >= cat.x ? 1 : -1);
        if (cat.lickCooldown <= 0) {
          cat.lickCooldown = 0.92;
          const fl = CHURU_FLAVORS[churuFlavor];
          cat.buffType = fl.buff;
          cat.buffTimer = 14.0;
          burstSparkles(cat.x + cat.dir * 32, cat.y - 54, '#f472b6', 5, 'heart', 85);
          sound.playPurrPop(cat.def.note);
          addScore(fl.buff === 'hearts' ? 75 : 50, cat.x, cat.y - 95, '#ec4899', cat, '🐟 แผล็บๆ! ');
        }
        return;
      } else if (dist < 420 && dist >= 102 && (cat.state === 'idle' || cat.state === 'walk' || cat.state === 'run' || cat.state === 'lick')) {
        const idx = CAT_CATALOG.findIndex(d => d.id === cat.def.id);
        const angle = (idx / CAT_CATALOG.length) * Math.PI * 2;
        cat.targetX = clamp(pointerX + Math.cos(angle) * 116, MARGIN_X, W - MARGIN_X);
        cat.targetY = clamp(pointerY + Math.sin(angle) * 70, GROUND_TOP + 20, GROUND_BOT);
        cat.state = dist > 230 ? 'run' : 'walk';
      } else if (cat.state === 'lick' && (!isSqueezingChuru || dist >= 158)) {
        cat.state = 'idle'; cat.stateTimer = 0.9;
      }
    } else if (cat.state === 'lick') {
      cat.state = 'idle'; cat.stateTimer = 0.9;
    }

    // Auto-collect Star Orbs
    if (mode === 'playing' && cat.state !== 'picked') {
      for (let i = starOrbs.length - 1; i >= 0; i--) {
        const o = starOrbs[i];
        if (Math.hypot(o.x - cat.x, o.y - (cat.y - cat.altitude - 38)) < 68) {
          burstSparkles(o.x, o.y, '#fde047', 12, 'star', 130);
          sound.playChime(cat.def.note * 1.25, 0.08);
          addScore(o.golden ? 100 : 50, o.x, o.y - 20, '#d97706', cat, '⭐ ');
          starOrbs.splice(i, 1);
        }
      }
    }

    // STATE MACHINE
    if (cat.state === 'picked') {
      cat.actionTimer += dt;
      cat.pendulumVel += (-30 * cat.pendulumAngle - 5.2 * cat.pendulumVel) * dt;
      cat.pendulumAngle = clamp(cat.pendulumAngle + cat.pendulumVel * dt, -0.45, 0.45);
      // Soft feather shed while held (like 00:00 of Video 1!)
      if (cat.def.shedsFeathers && Math.random() < dt * 1.8) {
        spawnParticle({ x: cat.x + (Math.random() - 0.5) * 60, y: cat.y - cat.altitude - 60, vx: (Math.random() - 0.5) * 20, vy: 22, size: 7, color: '#ffffff', kind: 'feather', maxLife: 1.5, gravity: 12 });
      }
      for (let i = stormClouds.length - 1; i >= 0; i--) {
        const cl = stormClouds[i];
        if (Math.hypot(cl.x - cat.x, cl.y - (cat.y - cat.altitude - 50)) < 95) {
          clearStormCloud(i, cat);
        }
      }
    } else if (cat.state === 'falling') {
      cat.vz -= (cat.def.canFly ? 420 : 980) * dt;
      cat.altitude += cat.vz * dt;
      if (cat.altitude <= 0) {
        cat.altitude = 0; cat.vz = 0;
        cat.curSpeed = 0;
        cat.landBounceTimer = 0.28; // Cushioned elastic landing squash!
        spawnParticle({ x: cat.x, y: cat.y, size: 18, color: '#ffffff', kind: 'ring', maxLife: 0.42 });
        if (mode === 'playing') {
          const rIdx = questRings.findIndex(q => q.catId === cat.def.id && Math.hypot(q.x - cat.x, q.y - cat.y) < 96);
          if (rIdx !== -1) { completeQuestRing(rIdx, cat); return; }
        }
        const nearMouse = mice.find(m => Math.hypot(m.x - cat.x, m.y - cat.y) < 135);
        if (nearMouse) { startCatPounce(cat, nearMouse); return; }
        const nearSlime = shadowSlimes.find(s => Math.hypot(s.x - cat.x, s.y - cat.y) < 220);
        if (nearSlime) { startCatCast(cat, false, { kind: 'slime', obj: nearSlime }); return; }
        sound.playChime(cat.def.note * 0.78, 0.05);
        cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 1.6 + Math.random() * 2.0;
      }
    } else if (cat.state === 'cast') {
      cat.actionTimer += dt;
      if (cat.actionTimer >= 0.28 && !cat.actionFired) {
        cat.actionFired = true;
        burstSparkles(cat.x + cat.dir * 16, cat.y - 68, cat.def.accent, 16, 'star', 155);
        if (cat.def.rainbowRibbon || feverActiveTimer > 0) {
          ['#f472b6', '#fde047', '#6ee7b7', '#93c5fd'].forEach(col => {
            spawnParticle({ x: cat.x + (Math.random() - 0.5) * 44, y: cat.y - 54, vx: (Math.random() - 0.5) * 90, vy: -50 - Math.random() * 60, size: 6.5, color: col, kind: 'star', maxLife: 1.0 });
          });
        }
        sound.playChime(cat.def.note, 0.08, 0);
        sound.playChime(cat.def.note * 1.25, 0.06, 0.08);
        let tgt = cat.spellTarget;
        if (!tgt && shadowSlimes.length > 0) {
          const sl = [...shadowSlimes].sort((a, b) => Math.hypot(a.x - cat.x, a.y - cat.y) - Math.hypot(b.x - cat.x, b.y - cat.y))[0];
          if (Math.hypot(sl.x - cat.x, sl.y - cat.y) < 480) tgt = { kind: 'slime', obj: sl };
        }
        if (!tgt && stormClouds.length > 0 && Math.hypot(stormClouds[0].x - cat.x, stormClouds[0].y - cat.y) < 420) {
          tgt = { kind: 'cloud', obj: stormClouds[0] };
        }
        if (tgt) {
          setCatTargetDir(cat, tgt.obj.x >= cat.x ? 1 : -1);
          fireMagicBolt(cat, tgt.obj, tgt.kind);
        }
      }
      if (cat.actionTimer >= 1.38) {
        cat.spellTarget = null;
        cat.landBounceTimer = 0.22;
        cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 1.8 + Math.random() * 2.4;
      }
    } else if (cat.state === 'pounce') {
      cat.actionTimer += dt;
      const m = mice.find(item => item.id === cat.chaseTargetId);
      if (cat.actionTimer >= 0.24) {
        if (!cat.actionFired) {
          cat.actionFired = true; cat.vz = 340;
          spawnParticle({ x: cat.x - cat.dir * 20, y: cat.y - 8, vx: -cat.dir * 45, vy: -6, size: 16, color: '#e0f2fe', kind: 'swirl', dir: cat.dir, maxLife: 0.55 });
        }
        if (m) {
          const dx = m.x - cat.x, dy = m.y - cat.y, d = Math.hypot(dx, dy);
          if (d > 10) { cat.x += (dx / d) * Math.min(d, 385 * dt); cat.y += (dy / d) * Math.min(d, 265 * dt); }
        }
        cat.vz -= 1050 * dt;
        cat.altitude += cat.vz * dt;
        if (cat.altitude <= 0) {
          cat.altitude = 0; cat.vz = 0; cat.landBounceTimer = 0.25;
          const hitIdx = mice.findIndex(item => Math.hypot(item.x - cat.x, item.y - cat.y) < 78);
          if (hitIdx !== -1) {
            const caught = mice[hitIdx];
            mice.splice(hitIdx, 1);
            defeatedCount++;
            addScore(caught.golden ? 180 : 120, cat.x, cat.y - 95, '#ec4899', cat, caught.golden ? '🐭✨ ง่ำๆ หนูทอง! ' : '🐭 ง่ำๆ! ');
            showToast(cat.def.accent, `${cat.def.icon} ${cat.def.name} จับหนูได้แล้ว!`, 'ง่ำๆ อร่อยจังเลย ♥');
            startCatEat(cat, caught.golden);
          } else { cat.state = 'idle'; cat.stateTimer = 1.0; }
        }
      }
    } else if (cat.state === 'eat') {
      cat.actionTimer += dt;
      if (cat.actionTimer >= 1.15) startCatDance(cat);
    } else if (cat.state === 'dance') {
      cat.actionTimer += dt;
      if (cat.actionTimer >= 1.08) { cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 1.8 + Math.random() * 2.2; }
    } else if (cat.state === 'chase') {
      const m = mice.find(item => item.id === cat.chaseTargetId);
      if (!m) { cat.curSpeed = 0; cat.state = 'idle'; cat.stateTimer = 0.6; }
      else {
        const dx = m.x - cat.x, dy = m.y - cat.y, d = Math.hypot(dx, dy);
        if (d < 110) startCatPounce(cat, m);
        else {
          let targetSpd = cat.def.speed * 1.75 * spdMul;
          if (d < 140) targetSpd *= Math.max(0.5, d / 140);
          cat.curSpeed += (targetSpd - cat.curSpeed) * Math.min(1, dt * 5);
          const prevX = cat.x, prevY = cat.y;
          const stepDist = Math.min(d, cat.curSpeed * dt);
          cat.x += (dx / d) * stepDist;
          cat.y += (dy / d) * stepDist * 0.72;
          const moved = Math.hypot(cat.x - prevX, cat.y - prevY);
          setCatTargetDir(cat, dx >= 0 ? 1 : -1);
          const ds = getDepthScale(cat.y) * cat.def.baseScale;
          const anat = CAT_ANATOMY[cat.def.id] || {};
          const strideDiv = (cat.walkFrames && !anat.walkSheetHalfStride && !anat.walkSheetSeq) ? 2 : 1;
          const pxPerFrame = (30 * ds) / strideDiv;
          cat.walkPhase += moved / Math.max(4, pxPerFrame);
          cat.rigPhase += (moved / Math.max(20, 95 * ds)) * Math.PI * 2;
          if (Math.random() < dt * 7.5) {
            spawnParticle({ x: cat.x - cat.dir * 32, y: cat.y - 26 - Math.random() * 26, vx: -cat.dir * 120, vy: 0, size: 28, color: '#ffffff', kind: 'streak', maxLife: 0.34 });
          }
          if (Math.random() < dt * 4.5) {
            spawnParticle({ x: cat.x - cat.dir * 24, y: cat.y - 8, vx: -cat.dir * 45, vy: -8, size: 13, color: cat.def.rainbowRibbon ? '#c4b5fd' : '#e0f2fe', kind: 'swirl', dir: cat.dir, maxLife: 0.55 });
          }
        }
      }
    } else if (cat.state === 'fly') {
      // 4-PHASE 2.5D DRAGON FLIGHT BIOMECHANICS
      cat.actionTimer += dt;
      if (stormClouds.length > 0) {
        const cl = stormClouds[0];
        cat.targetX = cl.x;
        cat.targetY = clamp(cl.y + 240, GROUND_TOP + 40, GROUND_BOT - 40);
        cat.targetAlt = clamp(cat.targetY - cl.y, 140, 290);
        if (Math.hypot(cl.x - cat.x, cl.y - (cat.y - cat.altitude - 44)) < 82) {
          clearStormCloud(0, cat);
          cat.flightStage = 'flare'; cat.actionTimer = 0;
        }
      }
      const dx = cat.targetX - cat.x, dy = cat.targetY - cat.y, d = Math.hypot(dx, dy);
      if (cat.flightStage === 'takeoff') {
        if (cat.actionTimer >= 0.16) {
          if (cat.vz === 0) {
            cat.vz = 320;
            sound.playWingWhoosh();
            spawnParticle({ x: cat.x, y: cat.y - 6, size: 22, color: '#ffffff', kind: 'ring', maxLife: 0.55 });
            if (cat.def.shedsFeathers) {
              for (let f = 0; f < 3; f++) spawnParticle({ x: cat.x + (Math.random() - 0.5) * 40, y: cat.y - 36, vx: (Math.random() - 0.5) * 40, vy: -20, size: 7, color: '#ffffff', kind: 'feather', maxLife: 1.4, gravity: 20 });
            }
          }
          cat.altitude += cat.vz * dt;
          cat.vz -= 250 * dt;
          if (cat.actionTimer >= 0.42) { cat.flightStage = 'flap'; cat.flightCycle = 0; cat.flapCount = 0; }
        }
      } else if (cat.flightStage === 'flare') {
        cat.curSpeed *= Math.max(0, 1 - dt * 5);
        cat.altitude -= 175 * dt;
        if (cat.altitude <= 0) {
          cat.altitude = 0; cat.vz = 0; cat.curSpeed = 0; cat.landBounceTimer = 0.25;
          spawnParticle({ x: cat.x, y: cat.y - 4, size: 18, color: '#ffffff', kind: 'ring', maxLife: 0.48 });
          cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 2.0 + Math.random() * 2.2;
        }
      } else if (d < 55) {
        cat.flightStage = 'flare'; cat.actionTimer = 0;
      } else {
        let targetSpd = cat.def.speed * (cat.flightStage === 'glide' ? 1.88 : 1.50) * spdMul;
        if (d < 70) targetSpd *= Math.max(0.25, d / 70);
        cat.curSpeed += (targetSpd - cat.curSpeed) * Math.min(1, dt * 5);
        const stepDist = Math.min(d, cat.curSpeed * dt);
        cat.x += (dx / d) * stepDist;
        cat.y += (dy / d) * stepDist * 0.65;
        setCatTargetDir(cat, dx >= 0 ? 1 : -1);

        if (cat.flightStage === 'flap') {
          const prev = cat.flightCycle % 1;
          cat.flightCycle += dt * 2.25;
          const cur = cat.flightCycle % 1;
          if (prev < 0.18 && cur >= 0.18) {
            cat.vz = Math.min(220, (cat.targetAlt - cat.altitude) * 1.45 + 115);
            sound.playWingWhoosh();
            spawnParticle({ x: cat.x, y: cat.y - cat.altitude - 18, size: 18, color: cat.def.wingColor || '#ffffff', kind: 'ring', maxLife: 0.42 });
            if (cat.def.shedsFeathers) {
              spawnParticle({ x: cat.x - cat.dir * 20, y: cat.y - cat.altitude - 55, vx: -cat.dir * 30, vy: 18, size: 7, color: '#ffffff', kind: 'feather', maxLife: 1.5, gravity: 15 });
            }
          }
          cat.vz -= 280 * dt;
          cat.altitude = Math.max(60, cat.altitude + cat.vz * dt);
          if (Math.floor(cat.flightCycle) > cat.flapCount) {
            cat.flapCount = Math.floor(cat.flightCycle);
            if (cat.flapCount >= 2 && cat.altitude >= cat.targetAlt * 0.78 && d > 140) {
              cat.flightStage = 'glide';
              cat.glideTimer = 1.15 + Math.random() * 0.55;
            }
          }
        } else if (cat.flightStage === 'glide') {
          cat.glideTimer -= dt;
          cat.altitude = Math.max(68, cat.altitude - 22 * dt);
          if (Math.random() < 0.55) {
            const wy = cat.y - cat.altitude - 60;
            spawnParticle({ x: cat.x - cat.dir * 32, y: wy - 8, vx: -cat.dir * 35, vy: 6, size: 4.5, color: cat.def.wingColor || '#ffffff', kind: 'sparkle', maxLife: 0.45 });
          }
          if (cat.glideTimer <= 0 || cat.altitude < cat.targetAlt * 0.65) {
            cat.flightStage = 'flap'; cat.flightCycle = 0; cat.flapCount = 0;
          }
        }
      }
    } else if (cat.state === 'walk' || cat.state === 'run') {
      const isRun = cat.state === 'run';
      const dx = cat.targetX - cat.x, dy = cat.targetY - cat.y, d = Math.hypot(dx, dy);
      if (d < 16) {
        cat.curSpeed = 0;
        if (mode === 'playing') {
          const rIdx = questRings.findIndex(q => q.catId === cat.def.id && Math.hypot(q.x - cat.x, q.y - cat.y) < 90);
          if (rIdx !== -1) { completeQuestRing(rIdx, cat); return; }
        }
        // Just like Video 1 & 2: sometimes finish a joyful bounding run with a happy magic cast prance!
        if (isRun && Math.random() < 0.45) {
          startCatCast(cat, false, null);
        } else {
          cat.landBounceTimer = isRun ? 0.22 : 0;
          cat.state = 'idle'; cat.idleTime = 0; cat.stateTimer = 2.4 + Math.random() * 2.6;
        }
      } else {
        let targetSpd = cat.def.speed * (isRun ? 1.65 : 1.0) * spdMul;
        if (d < 70) targetSpd *= Math.max(0.25, d / 70);
        cat.curSpeed += (targetSpd - cat.curSpeed) * Math.min(1, dt * 5);
        const prevX = cat.x, prevY = cat.y;
        const stepDist = Math.min(d, cat.curSpeed * dt);
        cat.x += (dx / d) * stepDist;
        cat.y += (dy / d) * stepDist * 0.68;
        const moved = Math.hypot(cat.x - prevX, cat.y - prevY);
        setCatTargetDir(cat, dx >= 0 ? 1 : -1);
        const ds = getDepthScale(cat.y) * cat.def.baseScale;
        const anat = CAT_ANATOMY[cat.def.id] || {};
        const strideDiv = (cat.walkFrames && !anat.walkSheetHalfStride && !anat.walkSheetSeq) ? 2 : 1;
        const pxPerFrame = ((isRun ? 30 : 20) * ds) / strideDiv;
        cat.walkPhase += moved / Math.max(4, pxPerFrame);
        cat.rigPhase += (moved / Math.max(20, (isRun ? 95 : 70) * ds)) * Math.PI * 2;

        // Footstep pawprints & anime shedding feathers / speed streaks / wind swirls!
        const stepIdx = Math.floor(cat.walkPhase);
        if (stepIdx !== cat.prevStepIdx) {
          cat.prevStepIdx = stepIdx;
          if (stepIdx % 2 === 0) spawnPawprint(cat.x - cat.dir * 8, cat.y + 2, cat.def.accent);
          if (cat.def.shedsFeathers && Math.random() < (isRun ? 0.55 : 0.22)) {
            spawnParticle({ x: cat.x - cat.dir * 16, y: cat.y - 60, vx: -cat.dir * 26, vy: 12, size: 6.5, color: '#ffffff', kind: 'feather', maxLife: 1.4, gravity: 14 });
          }
        }
        if (isRun) {
          if (Math.random() < dt * 7.5) {
            spawnParticle({ x: cat.x - cat.dir * 34, y: cat.y - 24 - Math.random() * 32, vx: -cat.dir * 125, vy: 0, size: 30, color: '#ffffff', kind: 'streak', maxLife: 0.34 });
          }
          if (Math.random() < dt * 4.5) {
            spawnParticle({ x: cat.x - cat.dir * 26, y: cat.y - 8, vx: -cat.dir * 48, vy: -6, size: 13.5, color: cat.def.rainbowRibbon ? '#c4b5fd' : '#e0f2fe', kind: 'swirl', dir: cat.dir, maxLife: 0.55 });
          }
        }
      }
    } else {
      // 17 UNIQUE SIGNATURE IDLE ANIMATIONS + CUSTOM AMBIENT PARTICLES!
      cat.idleTime += dt;
      const topY = cat.y - 76 * getDepthScale(cat.y);
      switch (cat.def.idleKind) {
        case 'rainbowPrance':
          if (Math.random() < dt * 2.8) spawnParticle({ x: cat.x + (Math.random() - 0.5) * 52, y: topY + 12, vx: (Math.random() - 0.5) * 32, vy: -24, size: 5.5, color: ['#f472b6', '#fde047', '#6ee7b7', '#93c5fd'][Math.floor(Math.random() * 4)], kind: 'star', maxLife: 1.1 });
          break;
        case 'flowerBloom':
          if (Math.random() < dt * 2.2) spawnParticle({ x: cat.x + cat.dir * 8, y: topY - 12, vx: (Math.random() - 0.5) * 28, vy: -22, size: 4.5, color: '#fde047', kind: 'sparkle', maxLife: 1.1 });
          break;
        case 'constellationGlow':
          if (Math.random() < dt * 2.0) spawnParticle({ x: cat.x + (Math.random() - 0.5) * 46, y: topY + 26 + (Math.random() - 0.5) * 28, vx: 0, vy: -14, size: 4.2, color: '#e0e7ff', kind: 'star', maxLife: 1.0 });
          break;
        case 'sakuraShower':
          if (Math.random() < dt * 2.6) spawnParticle({ x: cat.x + (Math.random() - 0.5) * 44, y: topY - 8, vx: 22 + Math.random() * 16, vy: 18, size: 6.0, color: '#fbcfe8', kind: 'petal', maxLife: 1.5, gravity: 18 });
          break;
        case 'starTailSwish':
          if (Math.random() < dt * 2.4) spawnParticle({ x: cat.x - cat.dir * 38, y: topY + 12, vx: -cat.dir * 16, vy: -18, size: 5.5, color: '#fef08a', kind: 'star', maxLife: 0.9 });
          break;
        case 'leafWhirlwind':
          if (Math.random() < dt * 2.5) spawnParticle({ x: cat.x + Math.cos(elapsed * 4) * 38, y: topY + 24, vx: -Math.sin(elapsed * 4) * 35, vy: -26, size: 6.0, color: '#6ee7b7', kind: 'leaf', maxLife: 1.2 });
          break;
        case 'dandelionBat':
          if (Math.random() < dt * 1.9) spawnParticle({ x: cat.x + cat.dir * 26, y: topY + 6, vx: 24 + Math.random() * 14, vy: -24, size: 4.5, color: '#ffffff', kind: 'sparkle', maxLife: 1.7 });
          break;
        case 'dragonSmoke':
          if (Math.random() < dt * 0.95) spawnParticle({ x: cat.x + cat.dir * 34, y: topY + 18, vx: cat.dir * 26, vy: -34, size: 8, color: '#c084fc', kind: 'smoke', maxLife: 1.3 });
          break;
        case 'galaxyOrbit':
          if (Math.random() < dt * 2.2) spawnParticle({ x: cat.x + Math.cos(elapsed * 2.8) * 32, y: topY - 6, vx: 0, vy: -10, size: 4.5, color: '#c7d2fe', kind: 'star', maxLife: 0.9 });
          break;
        case 'rainbowDust':
          if (Math.random() < dt * 2.4) spawnParticle({ x: cat.x - cat.dir * 14, y: topY + 8, vx: (Math.random() - 0.5) * 26, vy: -16, size: 4.8, color: ['#fde68a', '#fbcfe8', '#bae6fd'][Math.floor(Math.random() * 3)], kind: 'sparkle', maxLife: 1.1 });
          break;
        case 'sunAntlerGlow':
          if (Math.random() < dt * 2.0) spawnParticle({ x: cat.x + cat.dir * 10, y: topY - 10, vx: (Math.random() - 0.5) * 20, vy: -20, size: 5.0, color: '#fef08a', kind: 'sparkle', maxLife: 1.0 });
          break;
        case 'fairySparkle':
          if (Math.random() < dt * 2.4) spawnParticle({ x: cat.x - cat.dir * 12, y: topY + 14, vx: (Math.random() - 0.5) * 30, vy: -22, size: 4.6, color: '#fed7aa', kind: 'star', maxLife: 1.0 });
          break;
        case 'moonNap':
          if (Math.random() < dt * 1.1) spawnParticle({ x: cat.x + cat.dir * 18, y: topY + 24, vx: 10, vy: -24, size: 5.0, color: '#fef9c3', kind: 'star', maxLife: 1.4 });
          break;
        case 'daisyVine':
          if (Math.random() < dt * 2.0) spawnParticle({ x: cat.x + (Math.random() - 0.5) * 36, y: topY + 12, vx: (Math.random() - 0.5) * 18, vy: -18, size: 5.2, color: '#bbf7d0', kind: 'petal', maxLife: 1.2 });
          break;
        case 'cloudBounce':
          if (Math.random() < dt * 1.8) spawnParticle({ x: cat.x + (Math.random() - 0.5) * 44, y: topY + 16, vx: (Math.random() - 0.5) * 16, vy: 12, size: 6.5, color: '#ffffff', kind: 'feather', maxLife: 1.3, gravity: 10 });
          break;
        case 'bubbleJuggle':
          if (Math.random() < dt * 2.2) spawnParticle({ x: cat.x + cat.dir * 26, y: topY + 10, vx: (Math.random() - 0.5) * 14, vy: -32, size: 7.5, color: '#a5f3fc', kind: 'bubble', maxLife: 1.35 });
          break;
      }

      cat.stateTimer -= dt;
      if (cat.stateTimer <= 0) {
        const closeMouse = mice.find(m => Math.hypot(m.x - cat.x, m.y - cat.y) < 320);
        if (closeMouse && Math.random() < 0.72) startCatChaseMouse(cat, closeMouse);
        else {
          const closeSlime = shadowSlimes.find(s => Math.hypot(s.x - cat.x, s.y - cat.y) < 380);
          if (closeSlime && Math.random() < 0.65) startCatCast(cat, false, { kind: 'slime', obj: closeSlime });
          else if (cat.def.canFly && stormClouds.length > 0 && Math.random() < 0.55) startDragonFlight(cat, stormClouds[0].x, clamp(stormClouds[0].y + 240, GROUND_TOP + 40, GROUND_BOT - 40));
          else {
            const r = Math.random();
            if (cat.def.canFly && r < 0.30) startDragonFlight(cat);
            else if (r < 0.62) {
              // Joyful anime bounding run with ribbon trail (00:02 of both videos!)
              startCatBoundRun(cat, MARGIN_X + 40 + Math.random() * (W - (MARGIN_X + 40) * 2), GROUND_TOP + 22 + Math.random() * (GROUND_BOT - GROUND_TOP - 32));
            } else if (r < 0.84) {
              cat.targetX = MARGIN_X + 30 + Math.random() * (W - (MARGIN_X + 30) * 2);
              cat.targetY = GROUND_TOP + 22 + Math.random() * (GROUND_BOT - GROUND_TOP - 32);
              cat.state = 'walk';
            } else if (r < 0.94) startCatCast(cat, false, null);
            else startCatDance(cat);
          }
        }
      }
    }

    cat.x = clamp(cat.x, MARGIN_X, W - MARGIN_X);
    cat.y = clamp(cat.y, GROUND_TOP, GROUND_BOT);
  }

  // --- UPDATE WORLD ---
  function updateWorld(dt) {
    skyClouds.forEach(c => {
      c.x += c.speed * dt;
      if (c.x > W + 180) c.x = -180;
    });
    pollenMotes.forEach(p => {
      p.x += p.vx * dt;
      p.y += Math.sin(elapsed * 1.4 + p.phase) * 10 * dt;
      if (p.x > W + 20) p.x = -20;
    });

    // Soft-body separation between grounded cats so all 17 stay crisp & readable
    for (let i = 0; i < cats.length; i++) {
      const a = cats[i];
      if (a.state === 'picked' || a.state === 'fly' || a.altitude > 24) continue;
      for (let j = i + 1; j < cats.length; j++) {
        const b = cats[j];
        if (b.state === 'picked' || b.state === 'fly' || b.altitude > 24) continue;
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * 1.55;
        const d = Math.hypot(dx, dy);
        const minSep = 86;
        if (d < minSep && d > 0.1) {
          const push = (minSep - d) * 0.5 * Math.min(1, dt * 5.2);
          const nx = dx / d;
          const ny = dy / d;
          a.x = clamp(a.x - nx * push, MARGIN_X, W - MARGIN_X);
          a.y = clamp(a.y - (ny / 1.55) * push, GROUND_TOP, GROUND_BOT);
          b.x = clamp(b.x + nx * push, MARGIN_X, W - MARGIN_X);
          b.y = clamp(b.y + (ny / 1.55) * push, GROUND_TOP, GROUND_BOT);
        }
      }
    }

    // Ground pawprints
    for (let i = groundMarks.length - 1; i >= 0; i--) {
      groundMarks[i].life += dt;
      if (groundMarks[i].life >= groundMarks[i].maxLife) groundMarks.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    // Mice
    for (let i = mice.length - 1; i >= 0; i--) {
      const m = mice[i];
      m.life += dt; m.phase += dt * 18;
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
      if (d < 22) {
        m.tx = 140 + Math.random() * (W - 280);
        m.ty = GROUND_TOP + 55 + Math.random() * (GROUND_BOT - GROUND_TOP - 100);
      } else {
        m.x += (dx / d) * Math.min(d, m.speed * dt);
        m.y += (dy / d) * Math.min(d, m.speed * 0.65 * dt);
        m.dir = dx >= 0 ? 1 : -1;
      }
      if (m.life >= m.maxLife) mice.splice(i, 1);
    }

    // Shadow Slimes
    for (let i = shadowSlimes.length - 1; i >= 0; i--) {
      const s = shadowSlimes[i];
      s.life += dt; s.hopPhase += dt * 5.2;
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
      const bounce = Math.max(0, Math.sin(s.hopPhase));
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
      if (d < 26) {
        s.tx = 180 + Math.random() * (W - 360);
        s.ty = GROUND_TOP + 70 + Math.random() * (GROUND_BOT - GROUND_TOP - 120);
      } else {
        const move = bounce * 95;
        s.x += (dx / d) * Math.min(d, move * dt);
        s.y += (dy / d) * Math.min(d, move * 0.65 * dt);
      }
      if (s.life >= s.maxLife) shadowSlimes.splice(i, 1);
    }

    // Homing Magic Bolts
    for (let i = magicBolts.length - 1; i >= 0; i--) {
      const b = magicBolts[i]; b.life += dt;
      const target = b.targetKind === 'slime' ? shadowSlimes.find(s => s.id === b.targetId) : stormClouds.find(c => c.id === b.targetId);
      if (!target || b.life >= b.maxLife) { magicBolts.splice(i, 1); continue; }
      const tx = target.x, ty = b.targetKind === 'slime' ? target.y - 28 : target.y;
      const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
      if (d < 34) {
        burstSparkles(tx, ty, b.color, 16, 'star', 165);
        if (b.targetKind === 'slime') {
          target.hp -= b.dmg; target.hitFlash = 1.0;
          sound.playChime(b.cat.def.note * 1.4, 0.08);
          if (target.hp <= 0) {
            const idx = shadowSlimes.findIndex(s => s.id === target.id);
            if (idx !== -1) shadowSlimes.splice(idx, 1);
            defeatedCount++; screenShake = 6;
            burstSparkles(tx, ty, '#fde047', 20, 'star', 190);
            sound.playFanfare(combo + 1);
            addScore(160, tx, ty - 34, '#7c3aed', b.cat, '✨ กำจัดสไลม์! ');
            if (mode === 'playing') spawnStarOrb(true);
            startCatDance(b.cat);
          } else addFloatingText(tx, ty - 32, 'ZAP! ✨', b.color, 0.95);
        } else {
          const idx = stormClouds.findIndex(c => c.id === target.id);
          if (idx !== -1) clearStormCloud(idx, b.cat);
        }
        magicBolts.splice(i, 1);
        continue;
      }
      b.x += (dx / d) * b.speed * dt;
      b.y += (dy / d) * b.speed * dt;
      if (Math.random() < 0.7) spawnParticle({ x: b.x, y: b.y, size: 5, color: b.color, kind: 'sparkle', maxLife: 0.32 });
    }

    // Storm Clouds
    for (let i = stormClouds.length - 1; i >= 0; i--) {
      const cl = stormClouds[i]; cl.life += dt;
      cl.x += cl.vx * dt;
      if (cl.life >= cl.maxLife || cl.x < -120 || cl.x > W + 120) stormClouds.splice(i, 1);
    }

    // Quest Rings & Star Orbs
    for (let i = questRings.length - 1; i >= 0; i--) {
      questRings[i].life += dt;
      if (questRings[i].life >= questRings[i].maxLife) questRings.splice(i, 1);
    }
    for (let i = starOrbs.length - 1; i >= 0; i--) {
      const o = starOrbs[i]; o.life += dt;
      if (!o.landed) {
        o.y += 175 * dt;
        if (o.y >= o.targetY) { o.y = o.targetY; o.landed = true; }
      }
      if (o.life >= o.maxLife) starOrbs.splice(i, 1);
    }

    if (mode !== 'playing') {
      mouseSpawnTimer -= dt;
      if (mouseSpawnTimer <= 0 && mice.length < 1 && mode === 'sandbox') { spawnMouse(false); mouseSpawnTimer = 11.0; }
      return;
    }

    // Timed Round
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

  // --- DRAWING HELPERS ---
  function drawCloud(x, y, s, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    const puffs = [[0, 0, 30], [-28, 7, 22], [28, 6, 24], [10, -10, 22], [-10, -7, 19]];
    for (const [px, py, r] of puffs) {
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawQuestRing(q) {
    const ds = getDepthScale(q.y);
    const rx = 56 * ds, ry = 22 * ds;
    const matched = draggedCat && draggedCat.def.id === q.catId;
    const pulse = 1 + Math.sin(elapsed * 5) * 0.06;

    ctx.save();
    ctx.translate(q.x, q.y);
    const grad = ctx.createLinearGradient(0, -110 * ds, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, matched ? 'rgba(250,204,21,0.34)' : 'rgba(255,250,235,0.28)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
    ctx.rect(-rx * 0.9, -110 * ds, rx * 1.8, 110 * ds);
    ctx.fill();

    ctx.strokeStyle = matched ? '#facc15' : q.catDef.accent;
    ctx.lineWidth = matched ? 4 : 3;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * pulse, ry * pulse, 0, 0, Math.PI * 2); ctx.stroke();

    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -elapsed * 26;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '800 13px "Segoe UI", "Noto Sans Thai", sans-serif';
    const txt = matched ? 'ปล่อยลงตรงนี้! ✨' : `วาง ${q.catDef.icon} ${q.catDef.name.replace('น้องแมว', '')}`;
    const tw = ctx.measureText(txt).width;
    const ly = -54 * ds;
    ctx.fillStyle = matched ? '#fef08a' : 'rgba(255,252,244,0.94)';
    ctx.strokeStyle = q.catDef.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-tw / 2 - 11, ly - 13, tw + 22, 26, 13); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b2f2f';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, 0, ly);
    ctx.restore();
  }

  function drawStarOrb(o) {
    const ds = getDepthScale(o.targetY);
    const bob = o.landed ? Math.sin(elapsed * 4.5 + o.id) * 6 : 0;
    const y = o.y + bob;
    ctx.save();
    ctx.fillStyle = 'rgba(80,100,50,0.18)';
    ctx.beginPath(); ctx.ellipse(o.x, o.targetY + 12, 16 * ds, 6 * ds, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(o.x, y);
    const r = (o.golden ? 17 : 13) * ds;
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
    g.addColorStop(0, o.golden ? 'rgba(254,240,138,0.85)' : 'rgba(249,168,212,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(elapsed * 1.8);
    ctx.fillStyle = o.golden ? '#fde047' : '#f9a8d4';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.42;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawMouse(m) {
    const ds = getDepthScale(m.y);
    const hop = Math.abs(Math.sin(m.phase)) * 6 * ds;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.fillStyle = 'rgba(65,85,42,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 2, 20 * ds, 7 * ds, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(0, -10 * ds - hop);
    ctx.scale(m.dir * ds, ds);

    ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 2); ctx.quadraticCurveTo(-30, -4 + Math.sin(m.phase) * 8, -36, -8); ctx.stroke();

    ctx.fillStyle = m.golden ? '#fef08a' : '#e2e8f0';
    ctx.strokeStyle = '#5c4338'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = m.golden ? '#fde047' : '#cbd5e1';
    ctx.beginPath(); ctx.arc(8, -11, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath(); ctx.arc(8.5, -11, 4, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#291d1a';
    ctx.beginPath(); ctx.arc(11, -2, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.arc(19, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawShadowSlime(s) {
    const ds = getDepthScale(s.y);
    const bounce = Math.max(0, Math.sin(s.hopPhase));
    const sx = 1 + (0.35 - bounce) * 0.22;
    const sy = 1 - (0.35 - bounce) * 0.22;

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(45,20,70,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 3, 30 * ds * (1 - bounce * 0.2), 10 * ds, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(0, -bounce * 34 * ds);
    ctx.scale(ds * sx, ds * sy);

    const g = ctx.createRadialGradient(-8, -28, 6, 0, -18, 36);
    g.addColorStop(0, s.hitFlash > 0.2 ? '#f472b6' : '#8b5cf6');
    g.addColorStop(1, s.hitFlash > 0.2 ? '#db2777' : '#4c1d95');
    ctx.fillStyle = g; ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-28, 0); ctx.quadraticCurveTo(-30, -38, 0, -40);
    ctx.quadraticCurveTo(30, -38, 28, 0); ctx.quadraticCurveTo(0, 6, -28, 0);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.ellipse(-9, -20, 4.5, 5.5, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -20, 4.5, 5.5, 0.15, 0, Math.PI * 2); ctx.fill();

    for (let i = 0; i < s.maxHp; i++) {
      ctx.fillStyle = i < s.hp ? '#f43f5e' : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc((i - 0.5) * 12, -50, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawStormCloud(cl) {
    const bob = Math.sin(elapsed * 2.5 + cl.id) * 8;
    const puffs = [[0, 0, 30], [-28, 8, 22], [28, 8, 23], [10, -10, 22], [-10, -7, 19]];
    ctx.save();
    ctx.translate(cl.x, cl.y + bob);
    ctx.fillStyle = '#334155';
    for (const [px, py, r] of puffs) { ctx.beginPath(); ctx.arc(px, py, r + 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#64748b';
    for (const [px, py, r] of puffs) { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.beginPath(); ctx.arc(-6, -12, 13, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#a16207'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, 16); ctx.lineTo(-8, 34); ctx.lineTo(0, 34); ctx.lineTo(-4, 48); ctx.lineTo(10, 28); ctx.lineTo(2, 28);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // --- DRAW A 2.5D ANIME CAT WITH STRIP-WARP, EASING, FOOT-SYNC, CROSSFADE & HANDS ---
  function drawCat25D(cat) {
    const ds = getDepthScale(cat.y) * cat.def.baseScale;
    const frames = cat.frames;
    const isRainbow = Boolean(cat.def.rainbowRibbon || feverActiveTimer > 0);
    const idPhase = cat.index * 1.37;

    // 0. Draw continuous silky anime magic/speed ribbon trail BEHIND the cat!
    if (cat.trail.length >= 3) {
      drawMagicRibbonTrail(ctx, cat.trail, cat.def.accent, isRainbow, elapsed);
    }

    // 1. Choose exact sprite frame (walk8 when moving if available, else 8-pose sheet) + warp params
    let frameIdx = 0;
    let activeFrames = frames;
    let rot = 0;
    let extraY = 0;
    let sx = 1;
    let sy = 1;
    let skewY = 0;
    const breath = Math.sin(cat.breathPhase);

    const anat = CAT_ANATOMY[cat.def.id] || {};
    const wp = {
      tailLift: 0,
      tailShear: 0,
      tailAmp: 0,
      tailWave: elapsed * 3.0 + idPhase,
      wingFlap: 0,
      wingTipLag: 0,
      wingSpread: 0,
      flyTuck: 0,
      headTilt: 0,
      headNod: 0,
      turnParallax: 0,
      headPivY: 0.44,
      earTwitch: cat.earTwitchProg > 0 ? Math.sin(cat.earTwitchProg * Math.PI) : 0,
      earSide: cat.earTwitchSide,
      earTopV: 0.14,
      spineBend: 0,
      headBob: 0,
      breathe: 0.018,
      stridePhase: 0,
      strideAmp: 0,
      sway: 0,
      canFly: Boolean(cat.def.canFly),
      blink: 0,
      happyBlink: false,
      darkCat: Boolean(anat.dark),
      eyes: null,
      isRun: false
    };

    if (cat.state === 'picked') {
      // Wide-eyed on initial grab -> adorable happy (^ ^) smile with occasional soft peek if held long
      const heldT = cat.actionTimer;
      const peek = heldT > 3.2 && ((heldT - 3.2) % 4.4) < 0.55;
      frameIdx = (heldT > 0.65 && !peek) ? 7 : 6;
      rot = cat.pendulumAngle;
      sx = 0.98 + breath * 0.02;
      sy = 1.02 - breath * 0.02;
      wp.sway = cat.swayLag * 2.2 * cat.dir;
      wp.breathe = 0.032 + 0.014 * breath;
      wp.tailWave = elapsed * 5.2 + idPhase;
      wp.headTilt = Math.sin(elapsed * 2.4 + idPhase) * 0.09 - cat.pendulumAngle * 0.35;
      if (cat.def.canFly) wp.wingFlap = Math.sin(elapsed * 9.5 + idPhase) * 0.48;
    } else if (cat.state === 'falling') {
      frameIdx = cat.def.canFly ? 3 : 6;
      rot = cat.dir * 0.08;
      wp.tailLift = 0.032 * Math.sin(elapsed * 7 + idPhase);
      wp.tailAmp = 0.9;
      wp.tailWave = elapsed * 7.5 + idPhase;
      wp.sway = 0.06 * Math.sin(elapsed * 8 + idPhase);
      if (cat.def.canFly) {
        wp.wingFlap = Math.sin(elapsed * 14 + idPhase) * 0.78;
        wp.wingTipLag = -Math.cos(elapsed * 14 + idPhase) * 0.65;
      }
    } else if (cat.state === 'fly') {
      // 4-PHASE DRAGON / ANIME WINGBEAT BIOMECHANICS
      if (cat.flightStage === 'takeoff') {
        const u = clamp(cat.actionTimer / 0.42, 0, 1);
        frameIdx = u < 0.38 ? 4 : 5;
        sy = u < 0.38 ? 0.88 : 1.09;
        sx = u < 0.38 ? 1.10 : 0.94;
        wp.sway = 0.04 * Math.sin(cat.actionTimer * 12);
        wp.wingFlap = u < 0.38 ? 0.88 : (0.88 - (u - 0.38) * 2.8);
        wp.wingTipLag = u < 0.38 ? -0.4 : 0.75;
        wp.tailWave = elapsed * 6.5 + idPhase;
        wp.tailAmp = 0.9;
      } else if (cat.flightStage === 'flare') {
        frameIdx = 5;
        rot = -cat.dir * 0.14;
        wp.sway = -0.05 * cat.dir;
        wp.wingFlap = 0.76 + Math.sin(elapsed * 14) * 0.22;
        wp.wingSpread = -0.35;
        wp.wingTipLag = -0.3;
        wp.headTilt = 0.08;
      } else if (cat.flightStage === 'glide') {
        frameIdx = 3;
        const gWave = Math.sin(elapsed * 3.0 + idPhase);
        rot = gWave * 0.08 - cat.dir * 0.05;
        extraY = Math.sin(elapsed * 3.8 + idPhase) * 5;
        wp.spineBend = 0.28 * Math.sin(elapsed * 3.2 + idPhase);
        wp.tailLift = 0.042 * gWave;
        wp.tailShear = 0.18 * Math.sin(elapsed * 2.6 + idPhase - 1.0);
        wp.tailAmp = 0.65;
        wp.tailWave = elapsed * 4.2 + idPhase;
        wp.wingFlap = 0.20 + Math.sin(elapsed * 2.9 + idPhase) * 0.12;
        wp.wingTipLag = Math.sin(elapsed * 4.2 + idPhase - 1.2) * 0.26;
        wp.wingSpread = 0.82;
        wp.flyTuck = 1.0;
        wp.headTilt = -0.04 + Math.sin(elapsed * 2.0 + idPhase) * 0.05;
        wp.headNod = -0.01 * gWave;
      } else {
        // Asymmetric dragon wingbeat: fast powerful downstroke (0..0.38), graceful feathered recovery (0.38..1.0)
        const p = cat.flightCycle % 1;
        const flapCurve = p < 0.38
          ? Math.cos((p / 0.38) * Math.PI)                 // +1 (high) -> -1 (low) power stroke!
          : -Math.cos(((p - 0.38) / 0.62) * Math.PI);      // -1 (low) -> +1 (high) slow recovery
        const tipCurve = p < 0.38
          ? Math.sin((p / 0.38) * Math.PI) * 0.95          // tips trail upward during fast downstroke
          : -Math.sin(((p - 0.38) / 0.62) * Math.PI) * 0.7; // tips feather downward during upstroke
        frameIdx = p < 0.18 ? 1 : p < 0.42 ? 2 : p < 0.72 ? 3 : 0;
        rot = -cat.dir * (0.14 - flapCurve * 0.055);
        sy = 1.0 - flapCurve * 0.045;
        extraY = -flapCurve * 4.5 * ds;
        wp.wingFlap = flapCurve * 0.96;
        wp.wingTipLag = tipCurve;
        wp.wingSpread = 0.45 + Math.max(0, -flapCurve) * 0.35;
        wp.flyTuck = 0.88;
        wp.spineBend = flapCurve * 0.55;
        wp.tailLift = -0.045 * flapCurve;
        wp.tailShear = 0.22 * tipCurve;
        wp.tailAmp = 0.85;
        wp.tailWave = elapsed * 6.8 + idPhase;
        wp.headNod = flapCurve * 0.35;
        wp.headTilt = -flapCurve * 0.06;
        wp.headBob = -0.015 * flapCurve;
      }
    } else if (cat.state === 'walk' || cat.state === 'run' || cat.state === 'chase') {
      const isFast = cat.state === 'run' || cat.state === 'chase';
      if (!isFast && cat.walkFrames) {
        activeFrames = cat.walkFrames;
        const seq = anat.walkSheetSeq || [0, 1, 2, 3, 4, 5, 6, 7];
        frameIdx = seq[Math.floor(cat.walkPhase) % seq.length];
      } else if (isFast && cat.walkFrames && !anat.walkSheetSeq) {
        // Use joyful bounding main-sheet frames on full run when walkSheet lacks big leaps
        activeFrames = frames;
        const rSeq = anat.runFrames || [0, 1, 2, 3];
        frameIdx = rSeq[Math.floor(cat.walkPhase) % rSeq.length];
      } else {
        const seq = isFast ? (anat.runFrames || [0, 1, 2, 3]) : (anat.walkFrames || [0, 1, 2, 1]);
        frameIdx = seq[Math.floor(cat.walkPhase) % seq.length];
      }
      const strideRad = (cat.walkPhase * Math.PI * 0.5); // full 2-step cycle every 4 frames
      const strideBounce = Math.abs(Math.sin(strideRad));

      extraY = -strideBounce * (isFast ? 12 : 4.2) * ds;
      rot = Math.sin(strideRad) * (isFast ? 0.072 : 0.026) - (isFast ? cat.dir * 0.042 : 0);
      if (isFast) {
        sx = 1.04 + strideBounce * 0.045;
        sy = 0.96 - strideBounce * 0.035;
      }

      wp.isRun = isFast;
      wp.stridePhase = strideRad;
      wp.strideAmp = isFast ? 1.05 : 0.72;
      wp.spineBend = (isFast ? 0.72 : 0.28) * Math.sin(strideRad);
      wp.tailLift = 0.034 * Math.sin(strideRad - 1.5);
      wp.tailShear = (isFast ? 0.16 : 0.12) * Math.sin(strideRad - 2.1);
      wp.tailAmp = isFast ? 1.15 : 0.72;
      wp.tailWave = elapsed * (isFast ? 7.2 : 4.2) + idPhase;
      wp.headNod = -(isFast ? 0.55 : 0.28) * Math.sin(strideRad);
      wp.headTilt = Math.sin(strideRad - 0.6) * (isFast ? 0.07 : 0.04);
      wp.headBob = -0.014 * Math.sin(strideRad);
      wp.breathe = 0.025 + 0.016 * Math.cos(strideRad);
      if (cat.def.canFly) {
        wp.wingFlap = Math.sin(strideRad * (isFast ? 1.0 : 0.5) - 0.5) * (isFast ? 0.56 : 0.24);
        wp.wingTipLag = -Math.cos(strideRad * (isFast ? 1.0 : 0.5) - 0.5) * (isFast ? 0.38 : 0.16);
      }
    } else if (cat.state === 'pounce') {
      const crouch = cat.actionTimer < 0.24;
      frameIdx = crouch ? 4 : 3;
      sx = crouch ? 1.12 : 0.94;
      sy = crouch ? 0.86 : 1.08;
      rot = crouch ? 0 : -cat.dir * 0.16;
      wp.spineBend = crouch ? 0.55 : -0.48;
      wp.tailAmp = crouch ? 1.25 : 0.8;
      wp.tailWave = elapsed * 10 + idPhase;
      wp.tailLift = 0.035 * Math.sin(cat.actionTimer * 10);
      wp.headTilt = crouch ? -0.10 : 0.08;
      if (cat.def.canFly) wp.wingFlap = crouch ? 0.65 : -0.75;
    } else if (cat.state === 'cast') {
      const windup = cat.actionTimer < 0.18;
      frameIdx = windup ? 4 : 5;
      if (!windup) {
        const u = Math.min(1, (cat.actionTimer - 0.18) / 0.95);
        extraY = -Math.sin(u * Math.PI) * 18 * ds;
        rot = Math.sin(u * Math.PI * 2) * 0.06;
        sx = 1 + Math.sin(cat.actionTimer * 12) * 0.03;
        sy = 1 - Math.sin(cat.actionTimer * 12) * 0.03;
      } else {
        sx = 1.08; sy = 0.90;
      }
      wp.sway = 0.08 * Math.sin(cat.actionTimer * 8.5);
      wp.breathe = 0.04;
      wp.tailWave = cat.actionTimer * 9.5 + idPhase;
      wp.tailAmp = 1.0;
      wp.headTilt = Math.sin(cat.actionTimer * 9) * 0.11;
      if (cat.def.canFly) wp.wingFlap = Math.sin(cat.actionTimer * 13) * 0.72;
    } else if (cat.state === 'eat') {
      frameIdx = 4;
      const chew = Math.abs(Math.sin(cat.actionTimer * 16));
      sy = 0.95 + chew * 0.08;
      sx = 1.04 - chew * 0.05;
      wp.headNod = 0.45 * Math.sin(cat.actionTimer * 16);
      wp.headBob = 0.018 * Math.sin(cat.actionTimer * 16);
      wp.tailAmp = 0.95;
      wp.tailWave = cat.actionTimer * 6 + idPhase;
      wp.tailShear = 0.14 * Math.sin(cat.actionTimer * 5);
      wp.happyBlink = true;
    } else if (cat.state === 'lick') {
      frameIdx = Math.floor(elapsed * 4.5) % 2 === 0 ? 4 : 0;
      const lickBob = Math.sin(elapsed * 14);
      rot = cat.dir * (0.035 + lickBob * 0.035);
      sy = 0.97 + Math.abs(lickBob) * 0.045;
      wp.headNod = 0.52 * lickBob;
      wp.headTilt = 0.08 * lickBob;
      wp.headBob = 0.018 * lickBob;
      wp.tailAmp = 1.1;
      wp.tailWave = elapsed * 6.5 + idPhase;
      wp.tailLift = 0.03 * Math.sin(elapsed * 6 + idPhase);
      wp.tailShear = 0.16 * Math.sin(elapsed * 5 + idPhase);
      wp.happyBlink = true;
      if (cat.def.canFly) wp.wingFlap = Math.sin(elapsed * 10 + idPhase) * 0.42;
    } else if (cat.state === 'dance') {
      frameIdx = 5;
      extraY = -Math.abs(Math.sin(cat.actionTimer * 10)) * 22;
      rot = Math.sin(cat.actionTimer * 10) * 0.12;
      wp.sway = 0.10 * Math.sin(cat.actionTimer * 9);
      wp.breathe = 0.04;
      wp.tailWave = cat.actionTimer * 10 + idPhase;
      wp.headTilt = Math.sin(cat.actionTimer * 10) * 0.14;
      if (cat.def.canFly) wp.wingFlap = Math.sin(cat.actionTimer * 15) * 0.80;
    } else {
      // IDLE — 17 Distinct Live2D Personality Motions (head tilt, wing stretch, tail whip, breathing, happy blinks!)
      const t = cat.idleTime;
      sx = 1 - breath * 0.010;
      sy = 1 + breath * 0.014;
      wp.breathe = 0.034 + 0.024 * breath;
      wp.tailAmp = 0.72;
      wp.tailWave = elapsed * 2.5 + idPhase;
      wp.headTilt = Math.sin(t * 1.1 + idPhase) * 0.075;
      wp.headNod = Math.sin(t * 1.8 + idPhase) * 0.16;

      switch (cat.def.idleKind) {
        case 'rainbowPrance':
          frameIdx = Math.sin(t * 1.4) > 0.65 ? 5 : Math.sin(t * 1.4) < -0.55 ? 3 : 0;
          extraY = -Math.abs(Math.sin(t * 3.6)) * 6.5;
          wp.wingFlap = Math.sin(t * 6.8) * 0.52;
          wp.wingTipLag = -Math.cos(t * 6.8) * 0.34;
          wp.headTilt = Math.sin(t * 2.6) * 0.12;
          wp.happyBlink = true;
          break;
        case 'moonNap':
          frameIdx = 4;
          sy = 0.98 + Math.sin(t * 1.6) * 0.032;
          wp.breathe = 0.078 + 0.048 * Math.sin(t * 1.6);
          wp.tailAmp = 0.35;
          wp.tailWave = elapsed * 1.4 + idPhase;
          wp.headTilt = Math.sin(t * 0.8) * 0.035;
          break;
        case 'bubbleJuggle':
          frameIdx = Math.sin(t * 1.1) > 0.25 ? 4 : 0;
          rot = Math.sin(t * 2.4) * 0.028;
          wp.tailAmp = 1.05;
          wp.tailWave = elapsed * 3.6 + idPhase;
          wp.headTilt = Math.sin(t * 2.2) * 0.11;
          wp.headNod = Math.sin(t * 3.2) * 0.28;
          break;
        case 'flowerBloom':
          frameIdx = Math.sin(t * 1.0) > 0.62 ? 3 : 0;
          extraY = -Math.max(0, Math.sin(t * 2.8)) * 4.5;
          wp.headTilt = Math.sin(t * 1.5) * 0.11;
          wp.happyBlink = true;
          break;
        case 'constellationGlow':
          frameIdx = 4;
          wp.headTilt = -0.05 + Math.sin(t * 0.9) * 0.095;
          wp.tailAmp = 0.95;
          wp.tailWave = elapsed * 2.1 + idPhase;
          break;
        case 'sakuraShower':
          frameIdx = Math.sin(t * 1.3) > 0.6 ? 3 : 0;
          extraY = -Math.abs(Math.sin(t * 3.2)) * 5.0;
          wp.headTilt = Math.sin(t * 1.7) * 0.10;
          wp.headNod = Math.sin(t * 2.5) * 0.24;
          break;
        case 'starTailSwish':
          frameIdx = Math.sin(t * 1.6) > -0.35 ? 4 : 0;
          wp.tailAmp = 1.55;
          wp.tailWave = elapsed * 4.4 + idPhase;
          wp.headTilt = -0.06 + Math.sin(t * 2.1) * 0.07;
          wp.spineBend = 0.18 * Math.sin(t * 2.2);
          break;
        case 'noseButterfly':
          frameIdx = Math.sin(t * 1.2) > 0.6 ? 5 : 4;
          wp.wingFlap = Math.sin(t * 5.2) * 0.42 + Math.sin(t * 10.4) * 0.12;
          wp.headTilt = Math.sin(t * 2.3) * 0.14;
          wp.happyBlink = true;
          break;
        case 'leafWhirlwind':
          frameIdx = Math.sin(t * 1.5) > 0.55 ? 3 : 4;
          extraY = -Math.abs(Math.sin(t * 3.8)) * 7.5;
          wp.wingFlap = Math.sin(t * 8.2) * 0.55;
          wp.wingTipLag = -Math.cos(t * 8.2) * 0.35;
          break;
        case 'dandelionBat':
          frameIdx = Math.sin(t * 1.3) > 0.55 ? 5 : 0;
          wp.wingFlap = Math.sin(t * 2.8) * 0.38;
          wp.headTilt = Math.sin(t * 2.0) * 0.12;
          break;
        case 'dragonSmoke':
          // Proud dragon chest puff + big slow wing stretch & fold!
          frameIdx = Math.sin(t * 0.9) > -0.5 ? 4 : 0;
          const stretch = Math.max(0, Math.sin(t * 1.15));
          sy = 1 + stretch * 0.05;
          wp.breathe = 0.062 + stretch * 0.055;
          wp.wingFlap = -0.22 + Math.sin(t * 1.15) * 0.72;
          wp.wingTipLag = -Math.cos(t * 1.15) * 0.38;
          wp.tailAmp = 0.92;
          wp.headTilt = -0.05 + stretch * 0.08;
          break;
        case 'galaxyOrbit':
          frameIdx = 4;
          wp.headTilt = Math.sin(t * 0.85 + 1.0) * 0.10;
          wp.tailAmp = 0.88;
          wp.tailWave = elapsed * 2.0 + idPhase;
          break;
        case 'rainbowDust':
          frameIdx = Math.sin(t * 1.2) > 0.4 ? 4 : 0;
          // Double-beat butterfly wing flutter
          wp.wingFlap = Math.sin(t * 6.0) * 0.44 * (0.55 + 0.45 * Math.sin(t * 1.8));
          wp.wingTipLag = -Math.cos(t * 6.0) * 0.25;
          break;
        case 'sunAntlerGlow':
          frameIdx = 0;
          wp.headTilt = -0.08 + Math.sin(t * 1.1) * 0.06;
          wp.breathe = 0.048 + 0.028 * breath;
          wp.happyBlink = true;
          break;
        case 'fairySparkle':
          frameIdx = Math.sin(t * 1.4) > 0.65 ? 3 : 0;
          extraY = -Math.max(0, Math.sin(t * 3.4)) * 5.0;
          wp.wingFlap = Math.sin(t * 10.5) * 0.48;
          wp.wingTipLag = -Math.cos(t * 10.5) * 0.32;
          break;
        case 'cloudBounce':
          frameIdx = Math.sin(t * 1.6) > 0.5 ? 3 : 4;
          extraY = -Math.abs(Math.sin(t * 2.8)) * 9.5;
          wp.wingFlap = Math.sin(t * 5.6) * 0.48;
          wp.headTilt = Math.sin(t * 1.9) * 0.08;
          break;
        default: // daisyVine
          frameIdx = Math.sin(t * 1.0) > 0.35 ? 4 : 0;
          wp.headTilt = Math.sin(t * 1.2) * 0.085;
          wp.tailAmp = 0.65;
          break;
      }

      wp.tailLift = 0.032 * Math.sin(elapsed * 2.2 + cat.breathPhase);
      wp.tailShear = 0.16 * Math.sin(elapsed * 1.7 + idPhase);
      wp.headBob = 0.012 * Math.sin(elapsed * 1.3 + idPhase);
      wp.sway = 0.045 * Math.sin(elapsed * 2.0 + idPhase);
    }

    // Bind exact verified UV eye positions & head/ear pivots (strictly on open-eye frames 0 & 4 of main sheet!)
    if (activeFrames === frames && anat.eyes && anat.eyes[frameIdx]) {
      wp.eyes = anat.eyes[frameIdx];
      wp.headPivY = (anat.headPivY && anat.headPivY[frameIdx]) || 0.44;
      wp.earTopV = (anat.earTopV && anat.earTopV[frameIdx]) || 0.14;
      if (forceBlink) {
        wp.blink = 1.0;
      } else if (cat.blinkProg > 0 && cat.state !== 'picked') {
        // Snappy anime blink envelope: fast close (0..0.30), hold shut (0.30..0.52), smooth open (0.52..1.0)
        const bp = cat.blinkProg;
        wp.blink = bp < 0.30 ? (bp / 0.30) : bp < 0.52 ? 1.0 : (1 - (bp - 0.52) / 0.48);
      }
    } else if (anat.headPivY) {
      wp.headPivY = anat.headPivY[0] || 0.44;
      wp.earTopV = (anat.earTopV && anat.earTopV[0]) || 0.14;
    }

    const drawMode = (activeFrames === frames && frameIdx === 5)
      ? 'upright'
      : (activeFrames === frames && (frameIdx === 6 || frameIdx === 7))
        ? 'front'
        : 'side';

    // Cushioned elastic landing squash-and-stretch!
    if (cat.landBounceTimer > 0) {
      const lu = cat.landBounceTimer / 0.28;
      const sq = Math.sin(lu * Math.PI) * 0.14;
      sx *= 1 + sq;
      sy *= 1 - sq;
    }

    // 2. Non-paper-fold 2.5D Turn-Around Arc-Hop + Head Depth Parallax (scaleX NEVER drops below 0.62!)
    let turnScaleX = 1;
    let turnHopY = 0;
    if (cat.turnTimer > 0) {
      const u = 1 - cat.turnTimer / 0.16;
      const dip = Math.sin(u * Math.PI);
      turnScaleX = 1 - dip * 0.38;
      turnHopY = -dip * 9 * ds;
      skewY = (u < 0.5 ? 1 : -1) * dip * 0.075 * cat.dir;
      wp.turnParallax = (u < 0.5 ? -dip : dip) * 0.85;
    }

    // Subtle natural blink micro-squash (only tiny accent since eyes now physically blink!)
    if (cat.blinkProg > 0 && cat.state !== 'picked') {
      const b = Math.sin(cat.blinkProg * Math.PI);
      sy *= 1 - b * 0.012;
      sx *= 1 + b * 0.010;
    }

    // 3. Soft 2.5D Ground Shadow & Quest/Buff Ring
    const altRatio = clamp(1 - cat.altitude / 320, 0.28, 1);
    ctx.save();
    ctx.translate(cat.x, cat.y);

    const isWanted = mode === 'playing' && questRings.some(q => q.catId === cat.def.id);
    if (isWanted || cat.buffType || hoveredCat === cat) {
      ctx.strokeStyle = isWanted ? '#facc15' : cat.buffType ? (cat.buffType === 'speed' ? '#38bdf8' : cat.buffType === 'magic' ? '#fbbf24' : '#f472b6') : cat.def.accent;
      ctx.lineWidth = isWanted ? 3.5 : 2.5;
      ctx.globalAlpha = isWanted ? 0.65 + Math.sin(elapsed * 7) * 0.3 : 0.72;
      ctx.beginPath(); ctx.ellipse(0, 2, 48 * ds, 16 * ds, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = `rgba(58, 76, 36, ${0.26 * altRatio})`;
    ctx.beginPath();
    ctx.ellipse(cat.altitude * 0.08, 3, 42 * ds * altRatio, 13 * ds * altRatio, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Compute Sprite Dimensions, Optional 24fps Video Sprite, Rig Pose & Crossfade
    let fr = activeFrames[frameIdx] || frames[0];
    let usingVideoClip = false;
    let videoHasOwnHands = false;
    let activeVideoClipName = null;
    if (cat.videoSet) {
      const vc = cat.videoSet.clips;
      let clipName = null;
      if (cat.state === 'picked' || cat.state === 'falling') clipName = 'picked';
      else if (cat.state === 'run' || cat.state === 'chase' || cat.state === 'fly' || cat.state === 'pounce') clipName = 'run';
      else if (cat.state === 'cast' || cat.state === 'dance') clipName = 'cast';
      else if (cat.state === 'walk') clipName = 'walk';
      else if (cat.state === 'idle' && vc.idle) clipName = 'idle';
      // Keep crisp chibi sheet frames for 'eat' / 'lick' so Churu tongue alignment stays exact!
      const vlist = clipName ? vc[clipName] : null;
      if (vlist && vlist.length > 0) {
        const speedMul = (cat.state === 'fly' || cat.state === 'chase') ? 1.18 : 1.0;
        const vIdx = Math.floor(cat.videoTime * cat.videoSet.fps * speedMul) % vlist.length;
        fr = vlist[vIdx];
        usingVideoClip = true;
        activeVideoClipName = clipName;
        if (clipName === 'picked') videoHasOwnHands = Boolean(cat.videoSet.hasOwnHands);
      }
    }

    const rigPose = (!usingVideoClip && cat.rig) ? computeRigPose(cat, elapsed, 0.016) : null;
    const useRigNow = Boolean(cat.rig && rigPose);

    const isWalkCycle = s => s === 'walk' || s === 'run' || s === 'chase';
    const isCalmPoseSwap = cat.state === 'picked' && cat.lastFrameObj && cat.lastFrameObj !== fr;
    if (cat.state !== cat.lastState || useRigNow !== cat.lastWasRig || usingVideoClip !== cat.lastWasVideo || isCalmPoseSwap) {
      const switchedRenderer = useRigNow !== cat.lastWasRig || usingVideoClip !== cat.lastWasVideo;
      if (switchedRenderer || isCalmPoseSwap || (cat.lastFrameObj && cat.lastFrameObj !== fr && !(isWalkCycle(cat.state) && isWalkCycle(cat.lastState)))) {
        cat.fadeFromRig = cat.lastWasRig;
        cat.fadeFromPose = cat.lastRigPose || null;
        cat.fadeFromFrame = cat.lastFrameObj;
        cat.fadeFromMode = cat.lastMode || 'side';
        cat.fadeFromWasVideo = cat.lastWasVideo;
        cat.fadeFromDrawH = cat.lastDrawH || 104 * ds;
        cat.fadeT = isCalmPoseSwap && cat.state === cat.lastState ? 0.09 : 0.14;
      }
      if (cat.state !== cat.lastState) cat.videoTime = 0;
      cat.lastState = cat.state;
    }
    cat.lastWasRig = useRigNow;
    cat.lastWasVideo = usingVideoClip;
    cat.lastRigPose = rigPose;
    cat.lastFrameObj = fr;
    cat.lastMode = drawMode;

    const customBase = (usingVideoClip && cat.videoSet.baseH) ? cat.videoSet.baseH : null;
    const vBase = usingVideoClip
      ? (customBase && customBase[activeVideoClipName] != null
          ? customBase[activeVideoClipName]
          : (activeVideoClipName === 'picked' ? 142 : activeVideoClipName === 'cast' ? 124 : 114))
      : 104;
    const hRatio = usingVideoClip ? (fr.clipHeightRatio || fr.heightRatio || 1) : fr.heightRatio;
    const drawH = useRigNow ? 104 * ds : vBase * ds * hRatio;
    const drawW = useRigNow ? drawH * 1.15 : drawH * fr.aspect;
    cat.lastDrawH = drawH;
    const drawX = cat.x;
    const drawY = cat.y - cat.altitude + (useRigNow || usingVideoClip ? 0 : extraY) + turnHopY;

    if (cat.handsVisible && !videoHasOwnHands) {
      const hx = cat.state === 'picked' ? drawX : cat.handsAnchorX;
      const hy = cat.state === 'picked' ? drawY : cat.handsAnchorY;
      drawAnimeHandsBack(ctx, hx, hy, drawW, drawH, ds, cat.pendulumAngle, cat.handsOpenProg);
    }

    // 5. Draw 24fps Video Sprite OR Skeletal Rig OR Strip-Warped Chibi Sprite (+ Crossfade!)
    ctx.save();
    ctx.translate(drawX, drawY);
    if (!useRigNow && !usingVideoClip) ctx.rotate(rot);
    ctx.transform((usingVideoClip && (cat.state === 'picked' || cat.state === 'falling') ? 1 : cat.dir) * sx * turnScaleX, skewY, 0, sy, 0, 0);

    const drawDeformed = (canvasEl, x, y, w, h, mMode, params) => {
      if (!drawLive2DMesh(ctx, canvasEl, x, y, w, h, mMode, params)) {
        drawWarpedSprite(ctx, canvasEl, x, y, w, h, mMode, params);
      }
    };

    const renderCurrent = () => {
      if (usingVideoClip) {
        ctx.drawImage(fr.canvas, -drawW * 0.5, -drawH + 8, drawW, drawH);
      } else if (useRigNow) {
        drawRig(ctx, cat.rig, rigPose, 104 * ds, false);
      } else {
        drawDeformed(fr.canvas, -drawW * 0.5, -drawH + 6, drawW, drawH, drawMode, wp);
      }
    };

    if (cat.fadeT > 0 && (cat.fadeFromRig || cat.fadeFromFrame)) {
      const fadeRatio = clamp(cat.fadeT / 0.14, 0, 1);
      // Draw incoming frame at full opacity first so the cat NEVER looks faintly see-through!
      renderCurrent();
      ctx.globalAlpha = fadeRatio * 0.72;
      if (cat.fadeFromRig && cat.rig && cat.fadeFromPose) {
        drawRig(ctx, cat.rig, cat.fadeFromPose, 104 * ds, false);
      } else if (cat.fadeFromFrame) {
        const oldFr = cat.fadeFromFrame;
        const oldH = cat.fadeFromWasVideo ? cat.fadeFromDrawH : 104 * ds * oldFr.heightRatio;
        const oldW = oldH * oldFr.aspect;
        if (cat.fadeFromWasVideo) {
          ctx.drawImage(oldFr.canvas, -oldW * 0.5, -oldH + 8, oldW, oldH);
        } else {
          const oldWp = wp.blink > 0 ? { ...wp, blink: 0, eyes: null } : wp;
          drawDeformed(oldFr.canvas, -oldW * 0.5, -oldH + 6, oldW, oldH, cat.fadeFromMode, oldWp);
        }
      }
      ctx.globalAlpha = 1;
    } else {
      renderCurrent();
    }

    // Animated cute pink licking tongue when licking Churu!
    if (cat.state === 'lick') {
      const lick = 0.5 + 0.5 * Math.sin(elapsed * 18);
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#9f1239';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(drawW * 0.32 + lick * 5, -drawH * 0.44 + lick * 3, 5.5 + lick * 3.5, 4.0, 0.35, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // 6. Front Anime Hands hugging under armpits on Pick-Up & opening gently on Release!
    if (cat.handsVisible && !videoHasOwnHands) {
      const hx = cat.state === 'picked' ? drawX : cat.handsAnchorX;
      const hy = cat.state === 'picked' ? drawY : cat.handsAnchorY;
      drawAnimeHandsFront(ctx, hx, hy, drawW, drawH, ds, cat.pendulumAngle, cat.handsOpenProg);
    }

    // 7. Double-Helix Magic Casting Ribbons (exact 00:03 anime standard!)
    if (cat.state === 'cast' && cat.actionTimer > 0.14) {
      const castProg = clamp((cat.actionTimer - 0.14) / 1.15, 0, 1);
      drawCastingMagicVfx(ctx, cat.x, cat.y - cat.altitude, ds, cat.def.accent, isRainbow, castProg, elapsed);
    }

    // 8. Companion Pink Butterfly hovering near Rose Butterfly Cat's nose during idle!
    if (cat.def.idleKind === 'noseButterfly' && cat.state === 'idle') {
      const bx = cat.x + cat.dir * (48 * ds) + Math.cos(elapsed * 3.8) * 10;
      const by = cat.y - cat.altitude - drawH * 0.72 + Math.sin(elapsed * 5.2) * 7;
      const flap = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 16));
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = '#f472b6'; ctx.strokeStyle = '#831843'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(-5 * flap, -2, 6 * flap, 4.5, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(5 * flap, -2, 6 * flap, 4.5, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 9. Floating Label Pill (Quest beacon or Hover) clamped cleanly below top HUD
    if ((isWanted && cat.state !== 'picked') || (hoveredCat === cat && !draggedCat && !churuMode && mode !== 'title' && mode !== 'ended')) {
      const labelY = Math.max(70, cat.y - cat.altitude - drawH - 12);
      ctx.save();
      ctx.font = '700 12.5px "Segoe UI", "Noto Sans Thai", sans-serif';
      const txt = isWanted ? `${cat.def.icon} อุ้มลงวงเวท!` : `${cat.def.icon} ${cat.def.name} (♥${cat.hearts})`;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = isWanted ? '#fef08a' : 'rgba(255,252,244,0.92)';
      ctx.strokeStyle = isWanted ? '#d97706' : 'rgba(168,139,108,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(cat.x - tw / 2 - 10, labelY - 12, tw + 20, 24, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3b2f2f';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, cat.x, labelY);
      ctx.restore();
    }
  }

  function drawParticle(p) {
    if (p.kind === 'swirl') { drawSwirlWindGust(ctx, p); return; }
    if (p.kind === 'streak') { drawSpeedStreak(ctx, p); return; }
    if (p.kind === 'feather') { drawFeatherParticle(ctx, p); return; }

    const prog = p.life / p.maxLife;
    const alpha = Math.sin(prog * Math.PI);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = clamp(alpha, 0, 1);

    if (p.kind === 'ring') {
      const r = p.size * (0.6 + prog * 1.6);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3 * (1 - prog * 0.6);
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'smoke') {
      const r = p.size * (0.7 + prog * 1.4);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.2 * (1 - prog * 0.5);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'bubble') {
      ctx.fillStyle = 'rgba(224,242,254,0.45)'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.25, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'heart') {
      const s = p.size * 0.14;
      ctx.scale(s, s);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.bezierCurveTo(-12, -5, -8, -15, 0, -6);
      ctx.bezierCurveTo(8, -15, 12, -5, 0, 5);
      ctx.fill();
    } else if (p.kind === 'petal' || p.kind === 'leaf') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      const r = p.size * (1 - prog * 0.35);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.38;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // --- MAIN 2.5D RENDER ---
  function renderFrame(dt) {
    ctx.save();
    if (screenShake > 0.1) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      screenShake *= Math.max(0, 1 - dt * 11);
    }

    // 1. Hand-drawn Ghibli Watercolor Meadow Background with gentle 2.5D parallax
    const padX = 24, padY = 14;
    ctx.drawImage(meadowImg, -padX - panX * 0.6, -padY - panY * 0.45, W + padX * 2, H + padY * 2);

    // 2. Soft diagonal sunbeams
    const beamGrad = ctx.createLinearGradient(120, 0, 540, 440);
    beamGrad.addColorStop(0, 'rgba(255, 250, 214, 0.24)');
    beamGrad.addColorStop(1, 'rgba(255, 250, 214, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(420, 0); ctx.lineTo(780, 460); ctx.lineTo(180, 460);
    ctx.closePath(); ctx.fill();

    // 3. Drifting translucent watercolor sky clouds
    skyClouds.forEach(c => drawCloud(c.x - panX * 0.35, c.y - panY * 0.25, c.scale, c.alpha));

    // 4. Rainbow Fever soft sky tint
    if (feverActiveTimer > 0) {
      const rg = ctx.createLinearGradient(0, 0, W, 0);
      rg.addColorStop(0, 'rgba(244,114,182,0.12)');
      rg.addColorStop(0.5, 'rgba(250,204,21,0.12)');
      rg.addColorStop(1, 'rgba(56,189,248,0.12)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    // 5. Fading magic pawprints & Quest Magic Circles on ground
    groundMarks.forEach(p => drawPawprint(ctx, p));
    questRings.forEach(drawQuestRing);

    // 6. Y-Sorted 2.5D Entities (Cats, Mice, Shadow Slimes, Star Orbs)
    const drawList = [];
    mice.forEach(m => drawList.push({ y: m.y, draw: () => drawMouse(m) }));
    shadowSlimes.forEach(s => drawList.push({ y: s.y, draw: () => drawShadowSlime(s) }));
    starOrbs.forEach(o => drawList.push({ y: o.targetY, draw: () => drawStarOrb(o) }));
    cats.forEach(c => drawList.push({ y: c.state === 'picked' ? H + 100 : c.y + (c.state === 'fly' ? 10 : 0), draw: () => drawCat25D(c) }));
    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach(item => item.draw());

    // 7. Storm Clouds & Homing Magic Bolts
    stormClouds.forEach(drawStormCloud);
    magicBolts.forEach(b => {
      ctx.save();
      const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 18);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, b.color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 8. Particles (feathers, wind-swirls, speed streaks, stars, bubbles, petals)
    particles.forEach(drawParticle);

    // 9. Foreground 2.5D Parallax Swaying Wildflowers & Pollen Motes
    fgFlowers.forEach(f => {
      const fx = f.x - panX * 1.35;
      const sway = Math.sin(elapsed * 2.2 + f.phase) * 5;
      ctx.save();
      ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(fx, f.y + 18);
      ctx.quadraticCurveTo(fx + sway * 0.5, f.y, fx + sway, f.y - f.h);
      ctx.stroke();
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(fx + sway, f.y - f.h, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(fx + sway, f.y - f.h, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    pollenMotes.forEach(p => {
      ctx.save();
      ctx.fillStyle = 'rgba(255,252,220,0.62)';
      ctx.beginPath(); ctx.arc(p.x - panX * p.depth, p.y - panY * p.depth * 0.6, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 10. Floating Score Popups
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) { floatingTexts.splice(i, 1); continue; }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      const prog = ft.life / ft.maxLife;
      ctx.save();
      ctx.globalAlpha = prog < 0.65 ? 1 : (1 - prog) / 0.35;
      ctx.font = `800 ${Math.round(16 * ft.scale)}px "Segoe UI", "Noto Sans Thai", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255,255,255,0.96)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, Math.max(66, ft.y));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, Math.max(66, ft.y));
      ctx.restore();
    }

    // 11. Interactive Churu Squeeze Tube Cursor
    if (churuMode) {
      const fl = CHURU_FLAVORS[churuFlavor];
      const sq = isSqueezingChuru ? 0.88 : 1.0;
      ctx.save();
      ctx.translate(pointerX, pointerY);
      ctx.rotate(-0.42);
      ctx.fillStyle = fl.cream; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(-20, 0, isSqueezingChuru ? 8 + Math.sin(elapsed * 20) * 2 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.scale(1, sq);
      ctx.fillStyle = fl.tube; ctx.strokeStyle = fl.accent; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(-14, -13, 66, 26, [4, 8, 8, 4]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(0, -9, 36, 18, 5); ctx.fill();
      ctx.fillStyle = fl.accent; ctx.font = '800 10px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('CHURU', 18, 0);
      ctx.fillStyle = fl.accent; ctx.fillRect(48, -13, 6, 26);
      ctx.restore();
    }

    if (showFps && fpsDisplay !== null) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,252,244,0.88)';
      ctx.strokeStyle = 'rgba(168,139,108,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(W - 108, H - 42, 92, 26, 13); ctx.fill(); ctx.stroke();
      ctx.fillStyle = fpsDisplay >= 50 ? '#15803d' : '#dc2626';
      ctx.font = '800 13px "Segoe UI", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`FPS: ${fpsDisplay}`, W - 62, H - 29);
      ctx.restore();
    }

    ctx.restore();
  }

  // --- POINTER INTERACTIONS ---
  function getStagePoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  function pickCatAt(px, py) {
    const sorted = [...cats].sort((a, b) => b.y - a.y);
    for (const c of sorted) {
      const ds = getDepthScale(c.y) * c.def.baseScale;
      const cx = c.x;
      const cy = c.y - c.altitude - 46 * ds;
      if (Math.abs(px - cx) < 52 * ds && Math.abs(py - cy) < 56 * ds) return c;
    }
    return null;
  }

  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (churuMode) setChuruMode(false); });

  canvas.addEventListener('pointerdown', e => {
    if (mode === 'title' || mode === 'ended') return;
    const pt = getStagePoint(e);
    pointerX = pt.x; pointerY = pt.y;

    if (churuMode) {
      isSqueezingChuru = true;
      return;
    }

    const sl = shadowSlimes.find(s => Math.hypot(s.x - pt.x, (s.y - 24) - pt.y) < 48);
    if (sl) {
      const casters = [...cats].filter(c => c.state !== 'picked')
        .sort((a, b) => Math.hypot(a.x - sl.x, a.y - sl.y) - Math.hypot(b.x - sl.x, b.y - sl.y)).slice(0, 2);
      casters.forEach((c, i) => setTimeout(() => startCatCast(c, false, { kind: 'slime', obj: sl }), i * 100));
      showToast('#7c3aed', '✨ สั่งน้องแมวยิงเวทมนตร์ใส่สไลม์!', '');
      return;
    }

    const m = mice.find(item => Math.hypot(item.x - pt.x, (item.y - 12) - pt.y) < 42);
    if (m) {
      const hunters = [...cats].filter(c => c.state !== 'picked')
        .sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y)).slice(0, 2);
      hunters.forEach(c => startCatChaseMouse(c, m));
      sound.playSqueak();
      showToast('#f472b6', '🐭 น้องแมวกำลังวิ่งไล่จับหนู!', '');
      return;
    }

    const cl = stormClouds.find(c => Math.hypot(c.x - pt.x, c.y - pt.y) < 62);
    if (cl) {
      const flyer = [...cats].filter(c => c.def.canFly && c.state !== 'picked')
        .sort((a, b) => Math.hypot(a.x - cl.x, a.y - cl.y) - Math.hypot(b.x - cl.x, b.y - cl.y))[0];
      if (flyer) {
        startDragonFlight(flyer, cl.x, clamp(cl.y + 240, GROUND_TOP + 40, GROUND_BOT - 40));
        showToast(flyer.def.accent, `🐉 ${flyer.def.name} บินขึ้นไปปัดเมฆฝน!`, '');
      }
      return;
    }

    const oIdx = starOrbs.findIndex(o => Math.hypot(o.x - pt.x, o.y - pt.y) < 38);
    if (oIdx !== -1) {
      const o = starOrbs[oIdx];
      burstSparkles(o.x, o.y, '#fde047', 14, 'star', 140);
      sound.playChime(o.golden ? 1046.5 : 880, 0.085);
      const near = [...cats].sort((a, b) => Math.hypot(a.x - o.x, a.y - o.targetY) - Math.hypot(b.x - o.x, b.y - o.targetY))[0];
      addScore(o.golden ? 100 : 50, o.x, o.y - 20, '#d97706', near, '⭐ ');
      starOrbs.splice(oIdx, 1);
      return;
    }

    // Pick up a Cat -> Two Anime Hands smoothly cradle under its armpits!
    const cat = pickCatAt(pt.x, pt.y);
    if (cat) {
      draggedCat = cat;
      dragStart = { x: pt.x, y: pt.y };
      lastDragX = pt.x;
      dragMoved = false;
      cat.state = 'picked';
      cat.curSpeed = 0;
      cat.actionTimer = 0;
      cat.vz = 0;
      cat.pendulumAngle = 0;
      cat.pendulumVel = 0;
      cat.altitude = Math.max(cat.altitude, 46);
      cat.handsVisible = true;
      cat.handsOpenProg = 0.5;
      cat.handsAnchorX = cat.x;
      cat.handsAnchorY = cat.y - cat.altitude;
      canvas.style.cursor = 'grabbing';
      sound.playMeow(cat.def.note);
      return;
    }

    // Click meadow -> call nearest 2 cats bounding joyfully over with ribbon trails!
    const tx = clamp(pt.x, MARGIN_X, W - MARGIN_X);
    const ty = clamp(pt.y, GROUND_TOP + 16, GROUND_BOT);
    spawnParticle({ x: tx, y: ty, size: 18, color: '#fef08a', kind: 'ring', maxLife: 0.5 });
    const near = [...cats].filter(c => c.state !== 'picked')
      .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty)).slice(0, 2);
    near.forEach((c, i) => {
      const ox = clamp(tx + (i - 0.5) * 90, MARGIN_X, W - MARGIN_X);
      if (c.def.canFly && Math.random() < 0.4) startDragonFlight(c, ox, ty);
      else startCatBoundRun(c, ox, ty);
    });
    sound.playChime(783.99, 0.05);
  });

  canvas.addEventListener('pointermove', e => {
    const pt = getStagePoint(e);
    pointerX = pt.x; pointerY = pt.y;
    const targetPanX = ((pt.x / W) - 0.5) * 28;
    const targetPanY = ((pt.y / H) - 0.5) * 14;
    panX = lerp(panX, targetPanX, 0.16);
    panY = lerp(panY, targetPanY, 0.16);

    if (mode === 'title' || mode === 'ended' || churuMode) return;

    if (draggedCat) {
      if (Math.hypot(pt.x - dragStart.x, pt.y - dragStart.y) > 8) dragMoved = true;
      const vx = pt.x - lastDragX;
      lastDragX = pt.x;
      draggedCat.x = clamp(pt.x, MARGIN_X, W - MARGIN_X);
      if (pt.y < GROUND_TOP) {
        draggedCat.y = GROUND_TOP;
        draggedCat.altitude = clamp(GROUND_TOP - pt.y + 46, 46, 300);
      } else {
        draggedCat.y = clamp(pt.y + 46, GROUND_TOP, GROUND_BOT);
        draggedCat.altitude = 46;
      }
      draggedCat.pendulumVel += clamp(-vx * 0.032, -1.8, 1.8);
    } else {
      hoveredCat = pickCatAt(pt.x, pt.y);
      canvas.style.cursor = hoveredCat ? 'grab' : 'pointer';
    }
  });

  function onPointerUp() {
    isSqueezingChuru = false;
    if (!draggedCat) return;
    const cat = draggedCat;
    draggedCat = null;
    canvas.style.cursor = hoveredCat ? 'grab' : 'pointer';
    cat.handsAnchorX = cat.x;
    cat.handsAnchorY = cat.y - cat.altitude;
    if (!dragMoved) {
      cat.altitude = 0;
      cat.state = 'idle';
      startCatCast(cat, true, null);
    } else {
      if (mode === 'playing') {
        const rIdx = questRings.findIndex(q => q.catId === cat.def.id && Math.hypot(q.x - cat.x, q.y - cat.y) < 105);
        if (rIdx !== -1 && cat.altitude < 120) { cat.altitude = 0; completeQuestRing(rIdx, cat); return; }
      }
      cat.state = 'falling';
      cat.vz = 0;
    }
  }
  window.addEventListener('pointerup', onPointerUp);

  // --- START / END / SANDBOX ---
  function startGameRound() {
    mode = 'playing'; isPlaying = true; playBtn.textContent = '⏸'; setChuruMode(false);
    score = 0; timeLeft = ROUND_TIME; combo = 0; maxCombo = 1; comboTimer = 0;
    defeatedCount = 0; feverCharge = 0; feverActiveTimer = 0;
    clearDynamicEntities();
    cats.forEach(c => { c.pointsEarned = 0; c.hearts = 1; c.state = 'idle'; c.altitude = 0; c.buffType = null; c.trail.length = 0; });
    startOverlay.classList.add('hidden'); endOverlay.classList.add('hidden');
    spawnQuestRing(); spawnStarOrb(true); spawnMouse(false); spawnShadowSlime();
    questSpawnTimer = 4.5; orbSpawnTimer = 2.8; mouseSpawnTimer = 5.0; slimeSpawnTimer = 8.5; cloudSpawnTimer = 11.0;
    applyModeUI(); sound.playFanfare(1);
    showToast('#f59e0b', '🎮 เริ่มเกม 2.5D ทุ่งหญ้าแมวเวทมนตร์!', 'ลองอุ้มน้องแมว (มีมืออุ้ม!), วิ่งริบบิ้นสายรุ้ง, ป้อนแมวเลีย และบินโฉบ!');
  }

  function enterSandboxMode() {
    mode = 'sandbox'; isPlaying = true; playBtn.textContent = '⏸';
    clearDynamicEntities(); feverActiveTimer = 0;
    startOverlay.classList.add('hidden'); endOverlay.classList.add('hidden');
    spawnMouse(false);
    applyModeUI();
    showToast('#059669', '🌿 โหมดเล่นอิสระ 2.5D (Sandbox)', 'อุ้มน้องแมว, กด ✨ ร่ายเวท, 🐉 บินโฉบ หรือป้อน 🐟 แมวเลียได้เลย!');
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

  // --- CANVAS HI-DPI RESIZE ---
  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    cats.forEach(c => { if (c.def.canFly && c.state !== 'picked') { setTimeout(() => startDragonFlight(c), idx * 105); idx++; } });
    showToast('#38bdf8', '🐉 แมวมีปีกทั้ง 8 ตัวบินโฉบแบบมังกร 2.5D!', 'กระพือปีกโปรยขนนก → ร่อนลมริบบิ้น → เบรกเชิดหัวลงจอด');
  });

  gatherBtn.addEventListener('click', () => {
    cats.forEach((c, i) => {
      if (c.state === 'picked') return;
      const a = (i / cats.length) * Math.PI * 2;
      const tx = W * 0.5 + Math.cos(a) * 270;
      const ty = 515 + Math.sin(a) * 108;
      if (c.def.canFly && i % 2 === 0) startDragonFlight(c, tx, ty);
      else startCatBoundRun(c, tx, ty);
    });
    sound.playChime(659.25, 0.07, 0); sound.playChime(880, 0.08, 0.08);
  });

  allMagicBtn.addEventListener('click', () => {
    cats.forEach((c, i) => setTimeout(() => startCatCast(c, false, null), i * 55));
    showToast('#f59e0b', '✨ น้องแมวทั้ง 17 ตัวร่ายพลังริบบิ้นเวทมนตร์!', '');
  });

  spawnWaveBtn.addEventListener('click', () => {
    spawnMouse(Math.random() < 0.4);
    spawnShadowSlime();
    showToast('#ec4899', '🐭 ปล่อยหนู & 👾 สไลม์เงามืดแล้ว!', 'ดูน้องแมววิ่งไล่จับและยิงเวทใส่ได้เลย!');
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
    const rawDt = Math.max(0.001, (now - lastTs) / 1000);
    const dt = Math.min(0.05, rawDt);
    lastTs = now;

    if (showFps) {
      fpsFrames++;
      fpsAccum += rawDt;
      if (fpsAccum >= 1.0) {
        fpsDisplay = Math.round(fpsFrames / fpsAccum);
        fpsFrames = 0;
        fpsAccum = 0;
      }
    }

    if (isPlaying) {
      elapsed += dt;
      updateWorld(dt);
      cats.forEach(c => updateCat(c, dt));
    } else if (draggedCat) {
      updateCat(draggedCat, dt);
    }

    renderFrame(isPlaying ? dt : dt * 0.25);
    requestAnimationFrame(animate);
  }

  applyModeUI();
  requestAnimationFrame(animate);
}
