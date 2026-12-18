import { CAT_CATALOG } from './catCatalog.js';
import { loadPartsSheet, loadProcessedCatSheet } from './spriteProcessor.js';
import { buildRig, drawRig, computeRigPose, recomputeRigMetrics } from './rigCat.js';

const canvas = document.getElementById('labCanvas');
const ctx = canvas.getContext('2d');
const stateLabel = document.getElementById('stateLabel');
const toggleDotsBtn = document.getElementById('toggleDotsBtn');
const toggleAutoBtn = document.getElementById('toggleAutoBtn');

const STATES = ['idle', 'walk', 'run', 'fly', 'cast'];
let showDots = true;
let autoCycle = true;
let stateIdx = 0;
let stateTimer = 0;
let elapsed = 0;
let lastTs = performance.now();

const params = new URLSearchParams(window.location.search);
const overrideCat = params.get('cat');
const ANCHOR_KEYS = ['neck', 'shoulderNear', 'shoulderFar', 'hipNear', 'hipFar', 'tailBase', 'wingBase'];

function parseAnchorOverrides(def) {
  const anchors = { ...(def.rig?.anchors || {}) };
  if (!overrideCat || overrideCat === def.id) {
    ANCHOR_KEYS.forEach(k => {
      const val = params.get(k);
      if (val) {
        const [x, y] = val.split(',').map(Number);
        if (Number.isFinite(x) && Number.isFinite(y)) anchors[k] = [x, y];
      }
    });
  }
  return anchors;
}

const pilotIds = ['rainbowCrown', 'cloud'];
const rigs = [];

async function init() {
  for (let i = 0; i < pilotIds.length; i++) {
    const def = CAT_CATALOG.find(c => c.id === pilotIds[i]);
    if (!def) continue;
    if (!def.partsSheet) {
      rigs.push({ def, rig: null, error: 'partsSheet not generated yet (waiting image quota)' });
      continue;
    }
    try {
      const [parts, refFrames] = await Promise.all([
        loadPartsSheet(def.partsSheet),
        loadProcessedCatSheet(def.sheet)
      ]);
      const customDef = { ...def, rig: { ...(def.rig || {}), anchors: parseAnchorOverrides(def) } };
      const rig = buildRig(parts, customDef);
      recomputeRigMetrics(rig);
      rigs.push({
        def: customDef,
        rig,
        refFrame: refFrames[0],
        cat: {
          index: i,
          state: 'idle',
          rigPhase: 0,
          breathPhase: i * 1.4,
          actionTimer: 0,
          flightStage: 'flap',
          flightCycle: 0,
          blinkTimer: 2.0,
          blinkProg: 0
        }
      });
    } catch (err) {
      rigs.push({ def, rig: null, error: err.message });
    }
  }
  requestAnimationFrame(loop);
}

function setState(st) {
  const idx = STATES.indexOf(st);
  if (idx !== -1) stateIdx = idx;
  stateTimer = 0;
  stateLabel.textContent = STATES[stateIdx];
  rigs.forEach(item => {
    if (!item.cat) return;
    item.cat.state = STATES[stateIdx];
    item.cat.actionTimer = 0;
    item.cat.flightStage = 'flap';
    item.cat.flightCycle = 0;
  });
}

toggleDotsBtn.addEventListener('click', () => {
  showDots = !showDots;
  toggleDotsBtn.classList.toggle('active', showDots);
  toggleDotsBtn.textContent = `กด D: แสดงจุด Anchor (${showDots ? 'ON' : 'OFF'})`;
});
toggleAutoBtn.addEventListener('click', () => {
  autoCycle = !autoCycle;
  toggleAutoBtn.classList.toggle('active', autoCycle);
  toggleAutoBtn.textContent = `Auto Cycle 3s (${autoCycle ? 'ON' : 'OFF'})`;
});
document.querySelectorAll('button[data-state]').forEach(btn => {
  btn.addEventListener('click', () => {
    autoCycle = false;
    toggleAutoBtn.classList.remove('active');
    toggleAutoBtn.textContent = 'Auto Cycle 3s (OFF)';
    setState(btn.dataset.state);
  });
});
window.addEventListener('keydown', e => {
  if (e.key.toLowerCase() === 'd') toggleDotsBtn.click();
});

function loop(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  elapsed += dt;

  if (autoCycle) {
    stateTimer += dt;
    if (stateTimer >= 3.0) {
      setState(STATES[(stateIdx + 1) % STATES.length]);
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Soft grass floor line
  ctx.fillStyle = '#c5e696';
  ctx.fillRect(0, 460, canvas.width, canvas.height - 460);
  ctx.strokeStyle = '#97c466';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 460); ctx.lineTo(canvas.width, 460); ctx.stroke();

  rigs.forEach((item, idx) => {
    const cx = idx === 0 ? 310 : 810;
    const cy = 468;

    ctx.fillStyle = '#3f2e24';
    ctx.font = '800 18px "Segoe UI", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${item.def.icon} ${item.def.name} (${item.def.id})`, cx, 64);

    if (!item.rig) {
      ctx.fillStyle = '#9a3412';
      ctx.font = '600 14px "Segoe UI", sans-serif';
      ctx.fillText(item.error || 'No rig loaded', cx, 300);
      return;
    }

    const cat = item.cat;
    cat.breathPhase += dt * 3.1;
    cat.actionTimer += dt;
    cat.blinkTimer -= dt;
    if (cat.blinkTimer <= 0) {
      cat.blinkProg += dt * 7.5;
      if (cat.blinkProg >= 1) { cat.blinkProg = 0; cat.blinkTimer = 2.4 + Math.random() * 2.5; }
    }
    if (cat.state === 'walk') cat.rigPhase += dt * 6.5;
    if (cat.state === 'run') cat.rigPhase += dt * 10.5;
    if (cat.state === 'fly') cat.flightCycle += dt * 2.2;

    // Ground shadow
    ctx.fillStyle = 'rgba(58, 76, 36, 0.24)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 95, 22, 0, 0, Math.PI * 2); ctx.fill();

    // Small reference comparison sprite to the upper-left of each rig for exact proportion check!
    if (item.refFrame) {
      const rf = item.refFrame;
      const rh = 115;
      const rw = rh * rf.aspect;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(rf.canvas, cx - 220, 96, rw, rh);
      ctx.fillStyle = '#7c5f48';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText('Ref', cx - 220 + rw * 0.5, 90);
      ctx.restore();
    }

    const pose = computeRigPose(cat, elapsed, dt);
    ctx.save();
    ctx.translate(cx, cy - (cat.state === 'fly' ? 90 : 0));
    drawRig(ctx, item.rig, pose, 230, showDots);
    ctx.restore();
  });

  requestAnimationFrame(loop);
}

init();
