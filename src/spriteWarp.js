// Mesh / Strip Deformation Renderer (B) for 2.5D Anime Sprites
// Deforms sprites into smooth overlapping strips so tails wag, spines flex,
// chests breathe, and upright/front poses sway organically — with zero seams.

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Draw a sprite canvas with smooth strip deformation in local space.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLCanvasElement} img
 * @param {number} dx
 * @param {number} dy
 * @param {number} dw
 * @param {number} dh
 * @param {'side'|'upright'|'front'} mode
 * @param {{
 *   tailLift?: number,
 *   tailShear?: number,
 *   spineBend?: number,
 *   headBob?: number,
 *   breathe?: number,
 *   sway?: number,
 *   isRun?: boolean
 * }} p
 */
export function drawWarpedSprite(ctx, img, dx, dy, dw, dh, mode = 'side', p = {}) {
  const iw = img.width;
  const ih = img.height;
  if (iw < 4 || ih < 4 || dw < 2 || dh < 2) return;

  const tailLift = p.tailLift || 0;
  const tailShear = p.tailShear || 0;
  const spineBend = clamp((p.spineBend || 0) * 0.04, -0.045, 0.045);
  const headBob = p.headBob || 0;
  const breathe = p.breathe || 0;
  const sway = clamp(p.sway || 0, -0.08, 0.08);
  const isRun = Boolean(p.isRun);

  if (mode === 'side') {
    const N = 14;
    const stepSrcW = iw / N;
    const stepDstW = dw / N;
    const pivotYRatio = 0.62;

    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N; // 0 = left (tail end), 1 = right (head end)
      const wt = u < 0.34 ? Math.pow((0.34 - u) / 0.34, 1.6) : 0;
      const wh = u > 0.62 ? (u - 0.62) / 0.38 : 0;
      const wm = Math.sin(u * Math.PI);

      let offY = tailLift * wt * dh + spineBend * wm * dh + headBob * wh * dh;
      if (isRun && u > 0.15 && u < 0.85) {
        offY *= 0.35;
      }

      const scaleY = 1 + breathe * wm;
      const stripH = dh * scaleY;
      const stripX = dx + i * stepDstW;
      const stripY = dy + dh - stripH + offY;

      const srcX = i * stepSrcW;
      const srcW = i < N - 1 ? Math.min(iw - srcX, stepSrcW + 1.15) : iw - srcX;
      const dstW = i < N - 1 ? stepDstW + 1.15 * (dw / iw) + 0.8 : stepDstW;

      const shear = tailShear * wt;
      if (shear > 0.004 || shear < -0.004) {
        const pivotY = stripH * pivotYRatio;
        ctx.save();
        ctx.translate(stripX, stripY + pivotY);
        ctx.transform(1, 0, shear, 1, 0, 0);
        ctx.drawImage(img, srcX, 0, srcW, ih, 0, -pivotY, dstW, stripH);
        ctx.restore();
      } else {
        ctx.drawImage(img, srcX, 0, srcW, ih, stripX, stripY, dstW, stripH);
      }
    }
    // Canvas 2D fallback blink line (soft anime arc when WebGL mesh is unavailable)
    if (p.blink > 0.35 && p.eyes && p.eyes.length > 0) {
      ctx.save();
      ctx.strokeStyle = p.darkCat ? '#140e22' : '#52323a';
      ctx.lineCap = 'round';
      for (const [cx, cy, rx, ry] of p.eyes) {
        const ex = dx + cx * dw;
        const ey = dy + cy * dh + headBob * dh * 0.5;
        const rpx = rx * dw * 0.85;
        const rpy = ry * dh * 0.45;
        ctx.lineWidth = Math.max(1.5, rpy * 0.42);
        ctx.beginPath();
        if (p.happyBlink) {
          ctx.moveTo(ex - rpx, ey + rpy * 0.3);
          ctx.quadraticCurveTo(ex, ey - rpy * 1.1, ex + rpx, ey + rpy * 0.3);
        } else {
          ctx.moveTo(ex - rpx, ey - rpy * 0.2);
          ctx.quadraticCurveTo(ex, ey + rpy * 0.9, ex + rpx, ey - rpy * 0.2);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    return;
  }

  // 'upright' or 'front': 12 horizontal strips (v = 0 top/head, v = 1 bottom/paws)
  const N = 12;
  const stepSrcH = ih / N;
  const stepDstH = dh / N;

  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N;
    const offX = sway * Math.pow(1 - v, 1.4) * dw;
    const scaleX = 1 + breathe * Math.sin(v * Math.PI) * 0.6;
    const rowW = dw * scaleX;
    const rowX = dx + (dw - rowW) * 0.5 + offX;
    const rowY = dy + i * stepDstH;

    const srcY = i * stepSrcH;
    const srcH = i < N - 1 ? Math.min(ih - srcY, stepSrcH + 1.15) : ih - srcY;
    const dstH = i < N - 1 ? stepDstH + 1.15 * (dh / ih) + 0.75 : stepDstH;

    ctx.drawImage(img, 0, srcY, iw, srcH, rowX, rowY, rowW, dstH);
  }
}
