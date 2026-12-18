import { CAT_CATALOG } from './catCatalog.js';
import { loadProcessedCatSheet } from './spriteProcessor.js';
import { extractVideoSpriteSet } from './videoSpriteLoader.js';

const canvas = document.getElementById('previewCanvas');
const ctx = canvas.getContext('2d');
const statusBox = document.getElementById('statusBox');
const stripWrap = document.getElementById('stripWrap');

const chibiVideoSelect = document.getElementById('chibiVideoSelect');
const demoRainbowBtn = document.getElementById('demoRainbowBtn');
const demoWhiteBtn = document.getElementById('demoWhiteBtn');
const reExtractBtn = document.getElementById('reExtractBtn');
const toggleMoveBtn = document.getElementById('toggleMoveBtn');
const fpsSelect = document.getElementById('fpsSelect');
const keyModeSelect = document.getElementById('keyModeSelect');
const tolSlider = document.getElementById('tolSlider');
const stepSlider = document.getElementById('stepSlider');
const tolVal = document.getElementById('tolVal');
const stepVal = document.getElementById('stepVal');
const exportPngBtn = document.getElementById('exportPngBtn');
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

const chibiSelect = document.getElementById('chibiSelect');
const chibiRefCanvas = document.getElementById('chibiRefCanvas');
const chibiRefCtx = chibiRefCanvas.getContext('2d');
const chibiNameLabel = document.getElementById('chibiNameLabel');
const downloadRefBtn = document.getElementById('downloadRefBtn');
const copyPromptBtn = document.getElementById('copyPromptBtn');
const promptBox = document.getElementById('promptBox');

const meadowImg = new Image();
meadowImg.src = './assets/meadow_clean.jpg';

const DEFAULT_CLIPS = {
  picked: [0.05, 0.90],
  walk: [1.05, 1.95],
  run: [2.05, 2.95],
  cast: [3.05, 3.92]
};

let currentSrc = './assets/demo_rainbow_cat.mp4';
let currentLabel = 'คลิปแมวสายรุ้ง (Ref 2)';
let currentClips = DEFAULT_CLIPS;
let spriteSet = null;
let activeClip = 'all';
let autoMove = false;
let catX = 480;
let catDir = 1;
let playTime = 0;
let lastTs = performance.now();
let stripThumbs = [];
let extracting = false;

async function runExtraction() {
  if (extracting) return;
  extracting = true;
  const fps = Number(fpsSelect.value) || 16;
  const tol = Number(tolSlider.value) || 34;
  const stepTol = Number(stepSlider.value) || 13;
  const keyMode = keyModeSelect.value;

  statusBox.textContent = `กำลังสกัดเฟรมจาก ${currentLabel} ที่ ${fps} fps...`;
  try {
    spriteSet = await extractVideoSpriteSet(
      currentSrc,
      { fps, targetW: 480, tol, stepTol, keyMode, clips: currentClips },
      (pct, done, total) => {
        statusBox.textContent = `กำลังตัดพื้นหลัง & สกัดเฟรม ${currentLabel}... ${done}/${total} (${Math.round(pct * 100)}%)`;
      }
    );
    playTime = 0;
    rebuildStrip();
    statusBox.textContent = `✅ พร้อมเล่น! ${currentLabel} — ${spriteSet.frames.length} เฟรม @ ${fps} fps (ความยาว ${spriteSet.duration.toFixed(2)}s)`;
  } catch (err) {
    statusBox.textContent = `❌ โหลดคลิปไม่สำเร็จ: ${err.message}`;
  } finally {
    extracting = false;
  }
}

function getActiveFrames() {
  if (!spriteSet) return [];
  return spriteSet.clips[activeClip] || spriteSet.frames;
}

function rebuildStrip() {
  stripWrap.innerHTML = '';
  stripThumbs = [];
  const list = getActiveFrames();
  list.forEach((fr, i) => {
    const tc = document.createElement('canvas');
    tc.width = fr.w;
    tc.height = fr.h;
    tc.title = `Frame ${i} (${fr.time.toFixed(2)}s)`;
    tc.getContext('2d').drawImage(fr.canvas, 0, 0);
    stripWrap.appendChild(tc);
    stripThumbs.push(tc);
  });
}

// Export currently selected clip as a compact uniform-grid transparent PNG sprite sheet!
exportPngBtn.addEventListener('click', () => {
  const list = getActiveFrames();
  if (!list.length) return;
  let maxW = 0, maxH = 0;
  list.forEach(f => { if (f.w > maxW) maxW = f.w; if (f.h > maxH) maxH = f.h; });
  const cols = Math.min(8, list.length);
  const rows = Math.ceil(list.length / cols);
  const out = document.createElement('canvas');
  out.width = cols * maxW;
  out.height = rows * maxH;
  const octx = out.getContext('2d');
  list.forEach((f, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const dx = c * maxW + Math.round((maxW - f.w) * 0.5);
    const dy = r * maxH + (maxH - f.h); // Foot-aligned!
    octx.drawImage(f.canvas, dx, dy);
  });
  const a = document.createElement('a');
  a.download = `sprite_${activeClip}_${list.length}f_${cols}x${rows}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
});

function selectChibiVideo(catId) {
  const def = CAT_CATALOG.find(c => c.id === catId && c.videoSprite);
  if (!def) return false;
  demoRainbowBtn.classList.remove('active');
  demoWhiteBtn.classList.remove('active');
  chibiVideoSelect.value = def.id;
  currentSrc = def.videoSprite.src;
  currentLabel = `${def.icon} ${def.name} (จิบิ 24fps)`;
  currentClips = def.videoSprite.clips || DEFAULT_CLIPS;
  if (def.videoSprite.keyMode) keyModeSelect.value = def.videoSprite.keyMode;
  runExtraction();
  return true;
}

CAT_CATALOG.filter(c => c.videoSprite).forEach(def => {
  const opt = document.createElement('option');
  opt.value = def.id;
  opt.textContent = `${def.icon} ${def.name} (${def.id})`;
  chibiVideoSelect.appendChild(opt);
});
chibiVideoSelect.addEventListener('change', () => {
  if (chibiVideoSelect.value) selectChibiVideo(chibiVideoSelect.value);
});

demoRainbowBtn.addEventListener('click', () => {
  chibiVideoSelect.value = '';
  demoRainbowBtn.classList.add('active');
  demoWhiteBtn.classList.remove('active');
  currentSrc = './assets/demo_rainbow_cat.mp4';
  currentLabel = 'คลิปแมวสายรุ้ง (Ref 2)';
  currentClips = DEFAULT_CLIPS;
  keyModeSelect.value = 'auto';
  runExtraction();
});
demoWhiteBtn.addEventListener('click', () => {
  chibiVideoSelect.value = '';
  demoWhiteBtn.classList.add('active');
  demoRainbowBtn.classList.remove('active');
  currentSrc = './assets/demo_white_cat.mp4';
  currentLabel = 'คลิปแมวขาวมีปีก (Ref 1)';
  currentClips = DEFAULT_CLIPS;
  keyModeSelect.value = 'auto';
  runExtraction();
});
reExtractBtn.addEventListener('click', runExtraction);
tolSlider.addEventListener('input', () => { tolVal.textContent = tolSlider.value; });
stepSlider.addEventListener('input', () => { stepVal.textContent = stepSlider.value; });

document.querySelectorAll('.clip-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.clip-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeClip = btn.dataset.clip;
    playTime = 0;
    rebuildStrip();
  });
});

toggleMoveBtn.addEventListener('click', () => {
  autoMove = !autoMove;
  toggleMoveBtn.classList.toggle('active', autoMove);
  toggleMoveBtn.textContent = `🏃 เดินข้ามฉาก (${autoMove ? 'ON' : 'OFF'})`;
  if (!autoMove) { catX = 480; catDir = 1; }
});

function handleFile(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  demoRainbowBtn.classList.remove('active');
  demoWhiteBtn.classList.remove('active');
  currentSrc = url;
  currentLabel = file.name;
  runExtraction();
}
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', e => handleFile(e.target.files[0]));
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  handleFile(e.dataTransfer.files[0]);
});

// --- CHIBI REF HELPER (All 17 Chibi Cats) ---
CAT_CATALOG.forEach(def => {
  const opt = document.createElement('option');
  opt.value = def.id;
  opt.textContent = `${def.icon} ${def.name} (${def.id})`;
  chibiSelect.appendChild(opt);
});

async function updateChibiHelper() {
  const def = CAT_CATALOG.find(c => c.id === chibiSelect.value) || CAT_CATALOG[0];
  chibiNameLabel.textContent = `${def.icon} ${def.name}`;
  promptBox.value =
`Use the attached image as the EXACT character reference (keep the exact cute chibi round kitten proportions, face, markings, colors, and hand-drawn pastel Studio Ghibli watercolor anime lineart).
2D anime game character animation reel on a SOLID FLAT BRIGHT GREEN (#00FF00) chroma-key background with zero gradients, zero shadows, and locked stationary camera. Smooth 24fps anime motion, 4 seconds total:
- 0.0s–1.0s: Two gentle anime hands holding the chibi kitten softly under its armpits facing forward, paws dangling, cute blinking eyes turning into happy (^ ^) smile.
- 1.0s–2.0s: Hands gently lower away; the chibi kitten walks smoothly in side profile facing RIGHT with graceful bending paws and swaying tail.
- 2.0s–3.0s: Joyful bounding gallop facing RIGHT with expressive knees bending and sparkling pastel wind trail.
- 3.0s–4.0s: Happy closed-eye (^ ^) magic-casting prance rearing up slightly on hind paws, front paws curled cheerfully.`;

  const frames = await loadProcessedCatSheet(def.sheet);
  const fr = frames[0];
  chibiRefCtx.fillStyle = '#00ff00';
  chibiRefCtx.fillRect(0, 0, 512, 512);
  const sc = Math.min(410 / fr.w, 410 / fr.h);
  const dw = fr.w * sc;
  const dh = fr.h * sc;
  chibiRefCtx.drawImage(fr.canvas, (512 - dw) * 0.5, (512 - dh) * 0.5, dw, dh);
}

chibiSelect.addEventListener('change', updateChibiHelper);
downloadRefBtn.addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = `chibi_ref_${chibiSelect.value}_greenscreen.png`;
  a.href = chibiRefCanvas.toDataURL('image/png');
  a.click();
});
copyPromptBtn.addEventListener('click', async () => {
  await navigator.clipboard?.writeText(promptBox.value);
  copyPromptBtn.textContent = '✅ คัดลอก Prompt แล้ว!';
  setTimeout(() => { copyPromptBtn.textContent = '📋 คัดลอก Prompt สร้างคลิป 24fps'; }, 1600);
});

// --- LIVE PREVIEW LOOP ---
let prevHighlight = -1;
function loop(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  playTime += dt;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (meadowImg.complete && meadowImg.naturalWidth > 0) {
    ctx.drawImage(meadowImg, 0, 0, canvas.width, canvas.height);
  }

  const list = getActiveFrames();
  if (list.length > 0 && spriteSet) {
    const idx = Math.floor(playTime * spriteSet.fps) % list.length;
    const fr = list[idx];

    if (autoMove && (activeClip === 'walk' || activeClip === 'run' || activeClip === 'all')) {
      const spd = activeClip === 'run' ? 210 : 120;
      catX += catDir * spd * dt;
      if (catX > 820) catDir = -1;
      if (catX < 140) catDir = 1;
    }

    const groundY = activeClip === 'picked' ? 405 : 458;
    // Soft ground shadow
    ctx.fillStyle = 'rgba(58, 76, 36, 0.25)';
    ctx.beginPath(); ctx.ellipse(catX, groundY + 4, 82, 20, 0, 0, Math.PI * 2); ctx.fill();

    const baseH = activeClip === 'picked' ? 250 : 210;
    const ratio = fr.clipHeightRatio || fr.heightRatio || 1;
    const dh = baseH * Math.max(0.75, Math.min(1.35, ratio));
    const dw = dh * fr.aspect;

    ctx.save();
    ctx.translate(catX, groundY);
    ctx.scale(catDir, 1);
    ctx.drawImage(fr.canvas, -dw * 0.5, -dh + 10, dw, dh);
    ctx.restore();

    // Frame indicator HUD
    ctx.fillStyle = 'rgba(255,252,245,0.88)';
    ctx.beginPath(); ctx.roundRect(14, 14, 210, 28, 14); ctx.fill();
    ctx.fillStyle = '#3f2e24';
    ctx.font = '800 12.5px "Segoe UI", sans-serif';
    ctx.fillText(`Frame ${idx + 1}/${list.length} • ${spriteSet.fps} fps • ${activeClip}`, 26, 32);

    if (idx !== prevHighlight) {
      if (stripThumbs[prevHighlight]) stripThumbs[prevHighlight].classList.remove('cur');
      if (stripThumbs[idx]) stripThumbs[idx].classList.add('cur');
      prevHighlight = idx;
    }
  }

  requestAnimationFrame(loop);
}

updateChibiHelper();
const initParams = new URLSearchParams(window.location.search);
const initCat = initParams.get('cat');
const firstChibi = CAT_CATALOG.find(c => c.videoSprite);
if (initCat && selectChibiVideo(initCat)) {
  // loaded requested chibi video
} else if (firstChibi) {
  selectChibiVideo(firstChibi.id);
} else {
  runExtraction();
}
requestAnimationFrame(loop);
