// Skeletal Parts Rig Engine (Approach A — Live2D / Spine-style 2.5D Cat Rig)
// Parts sheet cell order (4x2, unified scale):
//   0: headOpen, 1: headClosed (^ ^), 2: torso, 3: tail (base at RIGHT end),
//   4: frontLeg, 5: hindLeg, 6: nearWing (base at bottom-left), 7: farWing

const DEFAULT_ANCHORS = {
  neck: [0.84, 0.26],
  shoulderNear: [0.76, 0.66],
  shoulderFar: [0.83, 0.62],
  hipNear: [0.20, 0.62],
  hipFar: [0.29, 0.58],
  tailBase: [0.06, 0.32],
  wingBase: [0.54, 0.22]
};

const DEFAULT_PART_SCALES = {
  head: 1.0,
  torso: [1.14, 0.94],
  frontLeg: [0.64, 0.68],
  hindLeg: [0.60, 0.68],
  tail: 0.90,
  wing: 0.92
};

function featherTopEdge(canvas, frac = 0.16) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(frac * 0.55, 'rgba(0,0,0,0.72)');
  grad.addColorStop(frac, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

function featherBottomEdge(canvas, frac = 0.08) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1 - frac, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

function makeTintedCopy(canvas, tint = 'rgba(60,40,60,0.18)') {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = tint;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

export function buildRig(parts, def = {}) {
  const [headOpen, headClosed, torso, tail, frontLeg, hindLeg, nearWing, farWing] = parts;
  const anchors = {
    ...DEFAULT_ANCHORS,
    ...(def.rig && def.rig.anchors ? def.rig.anchors : {})
  };
  const partScales = {
    ...DEFAULT_PART_SCALES,
    ...(def.rig && def.rig.partScales ? def.rig.partScales : {})
  };

  const pivots = {
    head: [headOpen.w * 0.42, headOpen.h * 0.88],
    frontLeg: [frontLeg.w * 0.48, frontLeg.h * 0.14],
    hindLeg: [hindLeg.w * 0.50, hindLeg.h * 0.16],
    tail: [tail.w * 0.94, tail.h * 0.62],
    nearWing: [nearWing.w * 0.08, nearWing.h * 0.72],
    farWing: [farWing.w * 0.08, farWing.h * 0.72]
  };

  const headOpenSoft = featherBottomEdge(headOpen.canvas, 0.08);
  const headClosedSoft = featherBottomEdge(headClosed.canvas, 0.08);
  const frontLegFeathered = featherTopEdge(frontLeg.canvas, 0.16);
  const hindLegFeathered = featherTopEdge(hindLeg.canvas, 0.16);
  const frontLegFar = makeTintedCopy(frontLegFeathered);
  const hindLegFar = makeTintedCopy(hindLegFeathered);
  const farWingTinted = makeTintedCopy(farWing.canvas, 'rgba(60,40,60,0.10)');

  const rig = {
    def,
    parts: {
      headOpen: { ...headOpen, canvas: headOpenSoft },
      headClosed: { ...headClosed, canvas: headClosedSoft },
      torso,
      tail,
      frontLeg: { ...frontLeg, canvas: frontLegFeathered },
      hindLeg: { ...hindLeg, canvas: hindLegFeathered },
      nearWing,
      farWing,
      frontLegFar,
      hindLegFar,
      farWingTinted
    },
    pivots,
    anchors,
    partScales,
    scaleTune: (def.rig && def.rig.scaleTune) || 1.0,
    restH: 100,
    footOffsetY: 0,
    centerOffsetX: 0,
    hindLegYComp: 1.0
  };

  recomputeRigMetrics(rig);
  return rig;
}

export function recomputeRigMetrics(rig) {
  const { torso, headOpen, frontLeg, hindLeg } = rig.parts;
  const a = rig.anchors;
  const pv = rig.pivots;
  const ps = rig.partScales;

  const tW = torso.w * ps.torso[0];
  const tH = torso.h * ps.torso[1];

  // Auto-level hind paw to match front paw baseline at rest!
  const flDrop = (frontLeg.h - pv.frontLeg[1]) * ps.frontLeg[1];
  const flBotY = a.shoulderNear[1] * tH + flDrop;
  const rawHlDrop = (hindLeg.h - pv.hindLeg[1]) * ps.hindLeg[1];
  const neededHlDrop = flBotY - a.hipNear[1] * tH;
  rig.hindLegYComp = rawHlDrop > 10 ? Math.max(0.82, Math.min(1.18, neededHlDrop / rawHlDrop)) : 1.0;

  const hlBotY = a.hipNear[1] * tH + rawHlDrop * rig.hindLegYComp;
  const headTopY = a.neck[1] * tH - pv.head[1] * ps.head;
  const pawBotY = Math.max(flBotY, hlBotY);

  rig.restH = Math.max(40, pawBotY - headTopY);
  rig.footOffsetY = pawBotY;
  rig.centerOffsetX = tW * 0.52;
}

function drawPart(ctx, canvas, ax, ay, px, py, rot, sx = 1, sy = 1) {
  ctx.save();
  ctx.translate(ax, ay);
  if (rot) ctx.rotate(rot);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.drawImage(canvas, -px, -py);
  ctx.restore();
}

function drawBentTail(ctx, tailPart, ax, ay, px, py, baseRot, tailBend, scale = 1.0) {
  const img = tailPart.canvas;
  const w = img.width;
  const h = img.height;
  const segs = 6;
  const segW = w / segs;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(baseRot);
  if (scale !== 1) ctx.scale(scale, scale);

  let curX = 0;
  let curY = 0;
  let accRot = 0;

  for (let i = 0; i < segs; i++) {
    // Segment i=0 is closest to tail base (right side); i=segs-1 is the tip (left side)
    const srcRight = w - i * segW;
    const srcX = Math.max(0, srcRight - segW);
    const drawW = i < segs - 1 ? segW + 1.5 : srcRight;
    const stepRot = (tailBend * (i + 1)) / segs * 0.35;
    accRot += stepRot;

    ctx.save();
    ctx.translate(curX, curY);
    ctx.rotate(accRot);
    // Offset vertically so the base aligns with py
    ctx.drawImage(img, srcX, 0, Math.min(w - srcX, drawW), h, -drawW, -py, drawW, h);
    ctx.restore();

    curX -= Math.cos(accRot) * segW;
    curY -= Math.sin(accRot) * segW;
  }

  ctx.restore();
}

/**
 * Draw skeletal rig in local space (facing right; caller handles x, y, dir flip, turn).
 * Paws land at y = +6, total rest height matches targetH.
 */
export function drawRig(ctx, rig, pose, targetH, showAnchors = false) {
  const { parts, anchors, pivots, partScales: ps } = rig;
  const torso = parts.torso;
  const tW = torso.w * ps.torso[0];
  const tH = torso.h * ps.torso[1];
  const sc = (targetH / rig.restH) * rig.scaleTune;

  const anchorPt = key => [anchors[key][0] * tW, anchors[key][1] * tH];
  const [neckX, neckY] = anchorPt('neck');
  const [snX, snY] = anchorPt('shoulderNear');
  const [sfX, sfY] = anchorPt('shoulderFar');
  const [hnX, hnY] = anchorPt('hipNear');
  const [hfX, hfY] = anchorPt('hipFar');
  const [tbX, tbY] = anchorPt('tailBase');
  const [wbX, wbY] = anchorPt('wingBase');

  ctx.save();
  ctx.scale(sc, sc);
  // Anchor paws at y = +6 / sc and center horizontally
  ctx.translate(-rig.centerOffsetX, -rig.footOffsetY + 6 / sc + (pose.bodyY || 0));

  // Pivot bodyPitch around hip so rearing-up casts lift the chest naturally!
  const pitch = pose.bodyPitch || 0;
  if (pitch !== 0) {
    ctx.translate(hnX, hnY);
    ctx.rotate(pitch);
    ctx.translate(-hnX, -hnY);
  }

  const breathe = pose.breathe || 0;
  const wingRot = pose.wingRot || 0;
  const [flSX, flSY] = ps.frontLeg;
  const [hlSX, hlSYRaw] = ps.hindLeg;
  const hlSY = hlSYRaw * rig.hindLegYComp;
  const farMul = 0.94;

  // 1. Far wing (flipped horizontally sx=-1 so wings sweep gracefully UP & BACKWARD behind the back!)
  if (rig.def.canFly !== false) {
    drawPart(ctx, parts.farWingTinted, wbX + 10, wbY - 6, pivots.farWing[0], pivots.farWing[1], -wingRot * 0.85 + 0.12, -ps.wing, ps.wing);
  }
  // 2. Far hind leg (slightly smaller for 2.5D depth)
  drawPart(ctx, parts.hindLegFar, hfX, hfY, pivots.hindLeg[0], pivots.hindLeg[1], pose.legFH || 0, hlSX * farMul, hlSY * farMul);
  // 3. Far front leg
  drawPart(ctx, parts.frontLegFar, sfX, sfY, pivots.frontLeg[0], pivots.frontLeg[1], pose.legFF || 0, flSX * farMul, flSY * farMul);
  // 4. Tail (6-strip progressive bend)
  drawBentTail(ctx, parts.tail, tbX, tbY, pivots.tail[0], pivots.tail[1], pose.tailRot || 0, pose.tailBend || 0, ps.tail);
  // 5. Torso (sleek scaled kitten body with gentle breathing)
  ctx.save();
  ctx.translate(tW * 0.5, tH * 0.5);
  ctx.scale(ps.torso[0] * (1 - breathe * 0.4), ps.torso[1] * (1 + breathe));
  ctx.drawImage(torso.canvas, -torso.w * 0.5, -torso.h * 0.5);
  ctx.restore();
  // 6. Near hind leg
  drawPart(ctx, parts.hindLeg.canvas, hnX, hnY, pivots.hindLeg[0], pivots.hindLeg[1], pose.legNH || 0, hlSX, hlSY);
  // 7. Near front leg
  drawPart(ctx, parts.frontLeg.canvas, snX, snY, pivots.frontLeg[0], pivots.frontLeg[1], pose.legNF || 0, flSX, flSY);
  // 8. Near wing (sweeping gracefully backward behind the head/ears!)
  if (rig.def.canFly !== false) {
    drawPart(ctx, parts.nearWing.canvas, wbX, wbY, pivots.nearWing[0], pivots.nearWing[1], -wingRot, -ps.wing, ps.wing);
  }
  // 9. Head (open or closed happy blink — always cleanly in front of neck & wing base)
  const headCanvas = pose.blink ? parts.headClosed.canvas : parts.headOpen.canvas;
  drawPart(ctx, headCanvas, neckX, neckY + (pose.headY || 0), pivots.head[0], pivots.head[1], pose.headRot || 0, ps.head, ps.head);

  // Optional debug anchor dots for rig-lab.html
  if (showAnchors) {
    const colors = {
      neck: '#ef4444',
      shoulderNear: '#22c55e',
      shoulderFar: '#15803d',
      hipNear: '#3b82f6',
      hipFar: '#1d4ed8',
      tailBase: '#f59e0b',
      wingBase: '#a855f7'
    };
    Object.keys(colors).forEach(k => {
      const [ax, ay] = anchorPt(k);
      ctx.fillStyle = colors[k];
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ax, ay, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  ctx.restore();
}

/**
 * Compute procedural skeletal pose for a cat.
 * Returns null for 'picked' and 'falling' so game.js falls back to front-facing dangling sprites!
 */
export function computeRigPose(cat, elapsed, dt) {
  if (cat.state === 'picked' || cat.state === 'falling') return null;

  const idPhase = (cat.index || 0) * 1.37;
  const isBlinking = cat.blinkProg > 0.15 && cat.blinkProg < 0.85;

  const pose = {
    bodyY: 0,
    bodyPitch: 0,
    legNF: 0,
    legNH: 0,
    legFF: 0,
    legFH: 0,
    tailRot: 0,
    tailBend: 0,
    headRot: 0,
    headY: 0,
    blink: isBlinking,
    wingRot: 0.08 * Math.sin(elapsed * 3.0 + idPhase),
    breathe: 0.025 + 0.018 * Math.sin(cat.breathPhase || elapsed * 3)
  };

  if (cat.state === 'walk' || cat.state === 'run' || cat.state === 'chase') {
    const fast = cat.state === 'run' || cat.state === 'chase';
    const ph = cat.rigPhase || 0;
    const A = fast ? 0.58 : 0.36;

    // Diagonal gait pairs (near-front + far-hind together, near-hind + far-front opposite)
    pose.legNF = A * Math.sin(ph);
    pose.legFH = A * Math.sin(ph);
    pose.legNH = A * Math.sin(ph + Math.PI);
    pose.legFF = A * Math.sin(ph + Math.PI);

    pose.bodyY = -Math.abs(Math.sin(ph)) * (fast ? 9 : 4);
    pose.bodyPitch = fast ? 0.06 * Math.sin(2 * ph) : 0.02 * Math.sin(2 * ph);
    pose.tailRot = 0.25 * Math.sin(ph - 1.2);
    pose.tailBend = 0.32 * Math.sin(ph - 1.8);
    pose.headY = 0.5 * Math.abs(Math.sin(ph)) * 3;
    pose.headRot = -pose.bodyPitch * 0.6;
    pose.wingRot = (fast ? 0.26 : 0.12) * Math.sin(ph - 0.5);
    return pose;
  }

  if (cat.state === 'fly') {
    const stage = cat.flightStage || 'flap';
    if (stage === 'takeoff') {
      const u = Math.min(1, (cat.actionTimer || 0) / 0.42);
      pose.bodyPitch = u < 0.4 ? 0.12 : -0.25;
      pose.wingRot = u < 0.4 ? -0.55 : 0.45;
      pose.legNF = -0.45; pose.legFF = -0.45;
      pose.legNH = 0.45; pose.legFH = 0.45;
    } else if (stage === 'glide') {
      pose.bodyPitch = -0.06 + Math.sin(elapsed * 3 + idPhase) * 0.04;
      pose.wingRot = -0.18 + Math.sin(elapsed * 3.5 + idPhase) * 0.08;
      pose.legNF = -0.5; pose.legFF = -0.42;
      pose.legNH = 0.6; pose.legFH = 0.52;
      pose.tailRot = 0.18 * Math.sin(elapsed * 3.5 + idPhase - 1.0);
      pose.tailBend = 0.25 * Math.sin(elapsed * 3.5 + idPhase - 1.5);
    } else if (stage === 'flare') {
      pose.bodyPitch = -0.35;
      pose.wingRot = -0.42;
      pose.legNF = -0.25; pose.legFF = -0.20;
      pose.legNH = 0.25; pose.legFH = 0.20;
    } else {
      // Asymmetric dragon flap curve: 35% fast power downstroke / 65% recovery upstroke
      const p = (cat.flightCycle || 0) % 1;
      if (p < 0.35) {
        const u = p / 0.35;
        pose.wingRot = -0.65 + u * 1.15;
      } else {
        const u = (p - 0.35) / 0.65;
        pose.wingRot = 0.50 - u * 1.15;
      }
      pose.bodyPitch = -0.12 + Math.sin(p * Math.PI * 2) * 0.07;
      pose.legNF = -0.5; pose.legFF = -0.42;
      pose.legNH = 0.6; pose.legFH = 0.52;
      pose.tailRot = 0.26 * Math.sin(p * Math.PI * 2 - 1.1);
      pose.tailBend = 0.34 * Math.sin(p * Math.PI * 2 - 1.7);
    }
    return pose;
  }

  if (cat.state === 'cast') {
    const t = cat.actionTimer || 0;
    const u = t < 0.18 ? 0 : Math.sin(Math.min(1, (t - 0.18) / 1.05) * Math.PI);
    pose.bodyPitch = -0.55 * u;
    pose.bodyY = t < 0.18 ? 6 : -10 * u;
    pose.legNF = -1.0 * u + Math.sin(t * 14) * 0.12 * u;
    pose.legFF = -0.92 * u - Math.sin(t * 14) * 0.12 * u;
    pose.legNH = 0.35 * u;
    pose.legFH = 0.30 * u;
    pose.headRot = 0.22 * u;
    pose.blink = t >= 0.18;
    pose.wingRot = -0.35 * u + Math.sin(t * 12) * 0.18 * u;
    pose.tailRot = 0.28 * Math.sin(t * 7);
    pose.tailBend = 0.35 * Math.sin(t * 7 - 0.8);
    return pose;
  }

  if (cat.state === 'dance') {
    const t = cat.actionTimer || 0;
    const bounce = Math.abs(Math.sin(t * 10));
    pose.bodyPitch = -0.42;
    pose.bodyY = -bounce * 14;
    pose.legNF = -0.85 + Math.sin(t * 16) * 0.25;
    pose.legFF = -0.85 - Math.sin(t * 16) * 0.25;
    pose.legNH = 0.28; pose.legFH = 0.28;
    pose.blink = true;
    pose.wingRot = -0.3 + Math.sin(t * 14) * 0.25;
    pose.tailRot = 0.3 * Math.sin(t * 10);
    return pose;
  }

  if (cat.state === 'pounce') {
    const t = cat.actionTimer || 0;
    if (t < 0.24) {
      pose.bodyY = 8;
      pose.bodyPitch = 0.14;
      pose.legNF = -0.35; pose.legFF = -0.35;
      pose.legNH = 0.45; pose.legFH = 0.45;
    } else {
      pose.bodyPitch = -0.18;
      pose.legNF = -0.75; pose.legFF = -0.68;
      pose.legNH = 0.72; pose.legFH = 0.65;
    }
    pose.tailRot = 0.3 * Math.sin(t * 12);
    return pose;
  }

  if (cat.state === 'eat' || cat.state === 'lick') {
    const t = elapsed;
    pose.bodyPitch = 0.12;
    pose.headRot = 0.16 + Math.sin(t * 14) * 0.10;
    pose.headY = 4 + Math.sin(t * 14) * 2;
    pose.blink = cat.state === 'eat' || Math.sin(t * 6) > 0.3;
    pose.tailRot = 0.22 * Math.sin(t * 5 + idPhase);
    pose.tailBend = 0.28 * Math.sin(t * 5 + idPhase - 0.8);
    return pose;
  }

  // IDLE: breathing, slow S-curve tail sway, gentle head tilt, natural blinks
  pose.headRot = 0.06 * Math.sin(elapsed * 0.9 + idPhase);
  pose.headY = Math.sin(cat.breathPhase || elapsed * 3) * 1.5;
  pose.tailRot = 0.22 * Math.sin(elapsed * 1.8 + idPhase);
  pose.tailBend = 0.34 * Math.sin(elapsed * 1.8 + idPhase - 1.1);
  pose.wingRot = 0.10 * Math.sin(elapsed * 2.4 + idPhase);
  return pose;
}
