// High-Standard Anime 2.5D VFX & Hand-Cradle Module
// Matches the exact visual choreography of the user's two anime reference videos:
// 1. Two warm anime hands cradling under the cat's armpits on pick-up & gently opening on release
// 2. Continuous tapered silky magic & rainbow light ribbons behind bounding/flying/casting cats
// 3. Anime wind-swirl curls, white speed streaks, drifting watercolor feathers & casting helixes

export function drawAnimeHandsBack(ctx, x, y, drawW, drawH, ds, angle, openProg) {
  // Subtle palm shadow behind the cat's ribcage while held
  const spread = openProg * 48 * ds;
  const drop = openProg * 42 * ds;
  const alpha = Math.max(0, 1 - openProg * 1.15);
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.7);
  ctx.globalAlpha = alpha;

  const sideOffset = drawW * 0.31 + spread;
  const gripY = -drawH * 0.34 + drop;

  [-1, 1].forEach(side => {
    ctx.save();
    ctx.translate(side * sideOffset, gripY);
    ctx.rotate(side * (0.24 + openProg * 0.35));

    // Soft anime forearm fading smoothly downward
    const armGrad = ctx.createLinearGradient(0, 0, 0, 92 * ds);
    armGrad.addColorStop(0, '#f4cbb3');
    armGrad.addColorStop(0.62, '#fae0ce');
    armGrad.addColorStop(1, 'rgba(250, 224, 206, 0)');

    ctx.fillStyle = armGrad;
    ctx.beginPath();
    ctx.moveTo(-12 * ds, 0);
    ctx.quadraticCurveTo(-15 * ds, 46 * ds, -18 * ds, 92 * ds);
    ctx.lineTo(14 * ds, 92 * ds);
    ctx.quadraticCurveTo(13 * ds, 46 * ds, 12 * ds, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp warm anime ink side lines on forearm
    ctx.strokeStyle = `rgba(116, 80, 66, ${0.78 * alpha})`;
    ctx.lineWidth = Math.max(1.4, 2.0 * ds);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12 * ds, 0);
    ctx.quadraticCurveTo(-14 * ds, 36 * ds, -16 * ds, 66 * ds);
    ctx.moveTo(12 * ds, 0);
    ctx.quadraticCurveTo(12 * ds, 36 * ds, 13 * ds, 66 * ds);
    ctx.stroke();

    // Back fingers gently tucked behind cat's back
    ctx.fillStyle = '#f2c4aa';
    ctx.strokeStyle = '#745042';
    ctx.lineWidth = Math.max(1.3, 1.8 * ds);
    ctx.beginPath();
    ctx.ellipse(-side * 4 * ds, -10 * ds, 11 * ds, 14 * ds, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  });

  ctx.restore();
}

export function drawAnimeHandsFront(ctx, x, y, drawW, drawH, ds, angle, openProg) {
  // Warm anime thumbs & front palms hugging under the cat's front armpits (just like 00:00 in both videos!)
  const spread = openProg * 52 * ds;
  const drop = openProg * 44 * ds;
  const alpha = Math.max(0, 1 - openProg * 1.15);
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.7);
  ctx.globalAlpha = alpha;

  const sideOffset = drawW * 0.30 + spread;
  const gripY = -drawH * 0.34 + drop;

  [-1, 1].forEach(side => {
    ctx.save();
    ctx.translate(side * sideOffset, gripY);
    ctx.rotate(side * (0.22 + openProg * 0.36));

    // Curved thumb resting softly on the cat's fluffy chest/ribcage
    ctx.fillStyle = '#fce3d2';
    ctx.strokeStyle = '#745042';
    ctx.lineWidth = Math.max(1.4, 1.9 * ds);
    ctx.beginPath();
    ctx.moveTo(-side * 8 * ds, -2 * ds);
    ctx.quadraticCurveTo(-side * 16 * ds, -16 * ds, -side * 7 * ds, -24 * ds);
    ctx.quadraticCurveTo(side * 2 * ds, -26 * ds, side * 5 * ds, -12 * ds);
    ctx.quadraticCurveTo(side * 8 * ds, 4 * ds, 0, 12 * ds);
    ctx.quadraticCurveTo(-side * 8 * ds, 10 * ds, -side * 8 * ds, -2 * ds);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft knuckle/palm shading highlight
    ctx.fillStyle = 'rgba(255, 250, 245, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-side * 5 * ds, -15 * ds, 3.2 * ds, 5.2 * ds, side * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });

  ctx.restore();
}

// Continuous tapered silky anime magic/speed ribbon (like 00:02-00:03 in both reference videos!)
export function drawMagicRibbonTrail(ctx, trail, accentColor, isRainbow, elapsed) {
  if (!trail || trail.length < 3) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw tapered translucent outer aura + glowing inner core segment by segment
  for (let i = 1; i < trail.length; i++) {
    const prev = trail[i - 1];
    const curr = trail[i];
    const t = i / (trail.length - 1); // 0 = tail end, 1 = cat end
    const lifeAlpha = Math.min(1, curr.life / 0.28);
    const a = t * t * lifeAlpha;
    if (a < 0.02) continue;

    const width = (3.5 + t * 14) * (curr.widthScale || 1);

    if (isRainbow) {
      // Soft pastel rainbow multi-band ribbon like Video 2!
      const bands = [
        { off: -width * 0.42, col: `rgba(244, 114, 182, ${0.42 * a})` },
        { off: -width * 0.14, col: `rgba(253, 224, 71, ${0.44 * a})` },
        { off:  width * 0.14, col: `rgba(110, 231, 183, ${0.42 * a})` },
        { off:  width * 0.42, col: `rgba(147, 197, 253, ${0.42 * a})` }
      ];
      bands.forEach(b => {
        ctx.strokeStyle = b.col;
        ctx.lineWidth = Math.max(2, width * 0.42);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y + b.off);
        ctx.lineTo(curr.x, curr.y + b.off);
        ctx.stroke();
      });
    } else {
      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = 0.34 * a;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }

    // Crisp glowing white silk filament core (signature anime magic stream!)
    ctx.globalAlpha = 0.78 * a;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, width * 0.24);
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }

  // Tiny twinkling stars dancing along the ribbon
  ctx.globalAlpha = 1;
  for (let i = 2; i < trail.length - 1; i += 3) {
    const pt = trail[i];
    const t = i / (trail.length - 1);
    const a = t * Math.min(1, pt.life / 0.28);
    if (a < 0.15) continue;
    const wave = Math.sin(elapsed * 8 + i * 1.3) * 10;
    const sr = (3.5 + t * 3.5);
    ctx.save();
    ctx.translate(pt.x, pt.y + wave);
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = isRainbow ? ['#fbcfe8', '#fef08a', '#a7f3d0', '#bae6fd'][i % 4] : '#ffffff';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const rad = k % 2 === 0 ? sr : sr * 0.36;
      if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// Orbiting Double-Helix Magic Ribbons & Ground Aura during Magic Cast (00:03 of both videos!)
export function drawCastingMagicVfx(ctx, x, y, ds, accentColor, isRainbow, prog, elapsed) {
  const fade = Math.sin(Math.min(1, prog) * Math.PI);
  if (fade <= 0.02) return;

  ctx.save();
  ctx.translate(x, y);

  // Soft glowing ground magic circle
  ctx.globalAlpha = 0.55 * fade;
  ctx.strokeStyle = isRainbow ? '#f472b6' : accentColor;
  ctx.lineWidth = 2.6 * ds;
  ctx.beginPath();
  ctx.ellipse(0, 0, (44 + prog * 26) * ds, (14 + prog * 8) * ds, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rising twin swirling light ribbons around the rearing cat!
  for (let strand = 0; strand < 2; strand++) {
    const phaseOff = strand * Math.PI;
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const u = s / 18;
      const ang = u * Math.PI * 2.2 + elapsed * 7.5 + phaseOff;
      const rad = (48 - u * 16) * ds;
      const rx = Math.cos(ang) * rad;
      const ry = -u * 105 * ds + Math.sin(ang) * 10 * ds - 12 * ds;
      if (s === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.strokeStyle = isRainbow
      ? (strand === 0 ? 'rgba(244, 114, 182, 0.72)' : 'rgba(56, 189, 248, 0.72)')
      : accentColor;
    ctx.globalAlpha = 0.65 * fade;
    ctx.lineWidth = 5.5 * ds;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.85 * fade;
    ctx.lineWidth = 2.0 * ds;
    ctx.stroke();
  }

  ctx.restore();
}

// Cute anime spiral wind curl (like 00:02 of Video 2!)
export function drawSwirlWindGust(ctx, p) {
  const prog = p.life / p.maxLife;
  const alpha = Math.sin(prog * Math.PI) * 0.82;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.dir || 1, 1);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(1.5, 2.6 * (1 - prog * 0.4));
  ctx.lineCap = 'round';

  const r = p.size * (0.75 + prog * 0.55);
  ctx.beginPath();
  ctx.moveTo(-r * 1.4, 2);
  ctx.quadraticCurveTo(-r * 0.2, 4, r * 0.2, -r * 0.2);
  ctx.arc(r * 0.1, -r * 0.55, r * 0.45, Math.PI * 0.45, Math.PI * 2.25);
  ctx.stroke();
  ctx.restore();
}

// Sleek translucent white anime speed streak (like 00:02 of Video 1!)
export function drawSpeedStreak(ctx, p) {
  const prog = p.life / p.maxLife;
  const alpha = Math.sin(prog * Math.PI) * 0.78;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = alpha;
  const len = p.size * (1.2 + prog * 0.7);
  const g = ctx.createLinearGradient(-len, 0, len * 0.3, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.92)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.lineTo(len * 0.3, 0);
  ctx.stroke();
  ctx.restore();
}

// Delicate fluttering anime wing feather (like 00:01-00:02 of Video 1!)
export function drawFeatherParticle(ctx, p) {
  const prog = p.life / p.maxLife;
  const alpha = Math.sin(prog * Math.PI) * 0.92;
  ctx.save();
  ctx.translate(p.x + Math.sin(prog * 7 + p.rot) * 9, p.y);
  ctx.rotate(p.rot + Math.sin(prog * 6) * 0.45);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  ctx.strokeStyle = 'rgba(130, 100, 90, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Quill center line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-p.size * 1.1, 0);
  ctx.lineTo(p.size * 1.1, 0);
  ctx.stroke();
  ctx.restore();
}

// Soft fading magic pawprint on the grass
export function drawPawprint(ctx, p) {
  const prog = p.life / p.maxLife;
  const alpha = (1 - prog) * 0.32;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.52);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(0, 2, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-4.5, -3.5, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -5.2, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.5, -3.5, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
