// Browser-Native Video-to-Sprite (16-24fps) Extractor & Watertight Edge-Barrier Keyer
// Supports:
//  - Green screen (#00FF00) & Magenta screen (#FF00FF): crisp global chroma-key + despill
//  - Flat / gradient studio cream/beige: Dilated Sobel edge-barrier + border-only BFS
//    so 100% of interior white/cream fur inside anime ink outlines stays SOLID OPAQUE!

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11);
}

export function keyOutVideoFrame(imageData, w, h, opts = {}) {
  const d = imageData.data;
  const tol = opts.tol ?? 38;        // max distance from background color (for studio/chroma)
  const edgeThresh = opts.stepTol ?? 18; // Sobel gradient barrier threshold (lower = tighter wall!)
  const mode = opts.keyMode || 'auto';

  // Sample per-side border average to detect background type & row-by-row studio vertical gradient
  const rowBgR = new Float32Array(h);
  const rowBgG = new Float32Array(h);
  const rowBgB = new Float32Array(h);
  let sumR = 0, sumG = 0, sumB = 0, cnt = 0;

  for (let y = 0; y < h; y++) {
    let rr = 0, rg = 0, rb = 0, rc = 0;
    for (let x = 0; x < 6; x++) {
      const oL = (y * w + x) * 4;
      const oR = (y * w + (w - 1 - x)) * 4;
      rr += d[oL] + d[oR]; rg += d[oL + 1] + d[oR + 1]; rb += d[oL + 2] + d[oR + 2]; rc += 2;
    }
    rowBgR[y] = rr / rc;
    rowBgG[y] = rg / rc;
    rowBgB[y] = rb / rc;
    if (y < h * 0.65) {
      sumR += rowBgR[y]; sumG += rowBgG[y]; sumB += rowBgB[y]; cnt++;
    }
  }
  const bgR = sumR / Math.max(1, cnt);
  const bgG = sumG / Math.max(1, cnt);
  const bgB = sumB / Math.max(1, cnt);

  let detected = mode;
  if (mode === 'auto') {
    if (bgG - Math.max(bgR, bgB) > 48) detected = 'green';
    else if (Math.min(bgR, bgB) - bgG > 55) detected = 'magenta';
    else detected = 'studio';
  }

  const totalPx = w * h;
  const bgMask = new Uint8Array(totalPx);

  // 1. CHROMA GREEN / MAGENTA SCREEN (Best & cleanest for new chibi videos!)
  if (detected === 'green' || detected === 'magenta') {
    const isKey = (r, g, b) => detected === 'green'
      ? (g - Math.max(r, b)) > Math.max(20, 58 - tol * 0.55) && g > 75
      : (Math.min(r, b) - g) > Math.max(24, 72 - tol * 0.6) && Math.abs(r - b) < 92;

    for (let i = 0; i < totalPx; i++) {
      const o = i * 4;
      if (isKey(d[o], d[o + 1], d[o + 2])) {
        bgMask[i] = 1;
        d[o + 3] = 0;
      }
    }
    // 2-pass smooth anti-alias & spill removal on border pixels + 1 extra gentle despill pass
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (bgMask[idx]) continue;
          if (bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - w] || bgMask[idx + w]) {
            const o = idx * 4;
            const r = d[o], g = d[o + 1], b = d[o + 2];
            if (detected === 'green') {
              const cap = Math.max(r, b);
              if (g > cap + (pass === 2 ? 2 : 8)) {
                d[o + 1] = cap;
                if (pass < 2) d[o + 3] = Math.round(d[o + 3] * (pass === 0 ? 0.42 : 0.78));
              }
            } else {
              const cap = g + (pass === 2 ? 6 : 14);
              if (Math.min(r, b) > cap) {
                d[o] = Math.min(r, cap);
                d[o + 2] = Math.min(b, cap);
                if (pass < 2) d[o + 3] = Math.round(d[o + 3] * (pass === 0 ? 0.42 : 0.78));
              }
            }
          }
        }
      }
    }
    return { bgR, bgG, bgB, detected };
  }

  // 2. STUDIO FLAT/GRADIENT CREAM/BEIGE MODE:
  // Step A: Build watertight edge-barrier mask from color gradient (blocks flood-fill from EVER entering cat fur!)
  const lum = new Float32Array(totalPx);
  for (let i = 0; i < totalPx; i++) {
    const o = i * 4;
    lum[i] = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
  }

  const rawEdge = new Uint8Array(totalPx);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      // Sobel magnitude on luminance (normalized by 4)
      const gx =
        -lum[idx - w - 1] + lum[idx - w + 1] +
        -2 * lum[idx - 1] + 2 * lum[idx + 1] +
        -lum[idx + w - 1] + lum[idx + w + 1];
      const gy =
        -lum[idx - w - 1] - 2 * lum[idx - w] - lum[idx - w + 1] +
         lum[idx + w - 1] + 2 * lum[idx + w] + lum[idx + w + 1];
      const mag = Math.sqrt(gx * gx + gy * gy) * 0.25;

      // Also mark dark anime ink pixels directly as solid walls (except studio floor horizon line!)
      const o = idx * 4;
      const isInk = lum[idx] < 158;
      // Also mark noticeably saturated pixels (eyes, rainbow fur, pink blush, crown, hands!)
      const sat = Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]);
      const bgSat = Math.max(rowBgR[y], rowBgG[y], rowBgB[y]) - Math.min(rowBgR[y], rowBgG[y], rowBgB[y]);
      const isColorful = (sat - bgSat) > 22;

      // Guard horizontal studio floor line (only outside center cat silhouette so bottom-touching bodies stay watertight!)
      const inOuterSide = x < w * 0.18 || x > w * 0.82;
      const isFlatFloorLine = inOuterSide && y > h * 0.72 && Math.abs(gx) < 10 && Math.abs(gy) < 85 && !isInk && !isColorful;
      if (!isFlatFloorLine && (mag >= edgeThresh || isInk || isColorful)) {
        rawEdge[idx] = 1;
      }
    }
  }

  // Dilate edge mask by 1px horizontally/vertically (cross kernel) to seal any 1px anti-aliasing pinholes!
  const edgeMask = new Uint8Array(totalPx);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (rawEdge[idx] || rawEdge[idx - 1] || rawEdge[idx + 1] || rawEdge[idx - w] || rawEdge[idx + w]) {
        edgeMask[idx] = 1;
      }
    }
  }

  // Step B: Strictly BORDER-CONNECTED BFS flood-fill (never starts inside the cat!)
  const queue = new Int32Array(totalPx);
  let qHead = 0, qTail = 0;

  const isBgPixel = (x, y, idx) => {
    if (bgMask[idx] || edgeMask[idx]) return false;
    const o = idx * 4;
    const r = d[o], g = d[o + 1], b = d[o + 2];
    const distRow = colorDist(r, g, b, rowBgR[y], rowBgG[y], rowBgB[y]);
    const distAvg = colorDist(r, g, b, bgR, bgG, bgB);
    return distRow <= tol || distAvg <= tol * 0.92;
  };

  const seed = (x, y) => {
    const idx = y * w + x;
    if (isBgPixel(x, y, idx)) {
      bgMask[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  // Seed strictly from TOP, LEFT, and RIGHT borders (NEVER bottom edge, where held cats & hands touch!)
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(1, y);
    seed(w - 1, y);
    seed(w - 2, y);
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && isBgPixel(x - 1, y, idx - 1)) { bgMask[idx - 1] = 1; queue[qTail++] = idx - 1; }
    if (x + 1 < w && isBgPixel(x + 1, y, idx + 1)) { bgMask[idx + 1] = 1; queue[qTail++] = idx + 1; }
    if (y > 0 && isBgPixel(x, y - 1, idx - w)) { bgMask[idx - w] = 1; queue[qTail++] = idx - w; }
    if (y + 1 < h && isBgPixel(x, y + 1, idx + w)) { bgMask[idx + w] = 1; queue[qTail++] = idx + w; }
  }

  // Step C: Erode 1 outer layer of pure-beige pixels that got held by the 1px dilation wall (restores crisp outline!)
  const trimList = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (bgMask[idx] || rawEdge[idx]) continue;
      if (bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - w] || bgMask[idx + w]) {
        const o = idx * 4;
        if (colorDist(d[o], d[o + 1], d[o + 2], rowBgR[y], rowBgG[y], rowBgB[y]) <= tol * 0.9) {
          trimList.push(idx);
        }
      }
    }
  }
  for (let i = 0; i < trimList.length; i++) bgMask[trimList[i]] = 1;

  // Apply alpha mask
  for (let i = 0; i < totalPx; i++) {
    if (bgMask[i]) d[i * 4 + 3] = 0;
  }

  // Soft 1-pixel anti-aliased feather on boundary pixels touching bgMask
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (bgMask[idx] || rawEdge[idx]) continue;
      if (bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - w] || bgMask[idx + w]) {
        const o = idx * 4;
        const dist = colorDist(d[o], d[o + 1], d[o + 2], rowBgR[y], rowBgG[y], rowBgB[y]);
        if (dist < tol * 1.15) {
          d[o + 3] = Math.round(d[o + 3] * 0.45);
        }
      }
    }
  }

  return { bgR, bgG, bgB, detected };
}

function seekVideo(video, time) {
  return new Promise(resolve => {
    const target = Math.max(0, Math.min((video.duration || 4) - 0.02, time));
    const done = () => {
      if (typeof video.requestVideoFrameCallback === 'function') {
        // Wait briefly for compositor frame commit (with 80ms fallback if paused)
        let settled = false;
        const timer = setTimeout(() => { if (!settled) { settled = true; resolve(); } }, 60);
        video.requestVideoFrameCallback(() => {
          if (!settled) { settled = true; clearTimeout(timer); resolve(); }
        });
      } else {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }
    };
    if (Math.abs(video.currentTime - target) < 0.002) {
      done();
      return;
    }
    video.addEventListener('seeked', done, { once: true });
    video.currentTime = target;
  });
}

export async function extractVideoSpriteSet(src, opts = {}, onProgress = null) {
  const fps = opts.fps ?? 16;
  const targetW = opts.targetW ?? 480;

  // Pre-fetch remote/local MP4 into a memory Blob so paused seeks are instant with zero range-request aborts!
  let ownedBlobUrl = null;
  let videoSrc = src;
  if (!src.startsWith('blob:')) {
    const resp = await fetch(src);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${src}`);
    const blob = await resp.blob();
    ownedBlobUrl = URL.createObjectURL(blob);
    videoSrc = ownedBlobUrl;
  }

  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = videoSrc;

  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve;
    video.onerror = () => reject(new Error(`Cannot load video: ${src}`));
  });
  await new Promise(resolve => {
    if (video.readyState >= 2) resolve();
    else video.onloadeddata = resolve;
  });
  // Prime Chromium's H.264 decoder once so paused seeks flush fresh video frames into drawImage()
  try {
    await video.play();
    video.pause();
  } catch (_) {}

  const duration = video.duration || 4.0;
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 360;
  const scale = targetW / vw;
  const cw = Math.max(32, Math.round(vw * scale));
  const ch = Math.max(32, Math.round(vh * scale));

  const work = document.createElement('canvas');
  work.width = cw;
  work.height = ch;
  const wctx = work.getContext('2d', { willReadFrequently: true });

  const startT = opts.startTime ?? 0;
  const endT = Math.min(duration - 0.03, opts.endTime ?? duration);
  const step = 1 / fps;
  const times = [];
  if (opts.onlyClipRanges && opts.clips) {
    const ranges = Object.values(opts.clips)
      .map(([a, b]) => [Math.max(startT, a), Math.min(endT, b)])
      .filter(([a, b]) => b >= a)
      .sort((a, b) => a[0] - b[0]);
    for (const [ra, rb] of ranges) {
      for (let t = ra; t <= rb + 0.0005; t += step) {
        if (!times.length || t - times[times.length - 1] > step * 0.45) times.push(t);
      }
    }
  } else {
    for (let t = startT; t <= endT; t += step) times.push(t);
  }

  const frames = [];
  let refBodyH = ch * 0.55;
  let keyDetected = opts.keyMode || 'auto';

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    await seekVideo(video, t);
    wctx.clearRect(0, 0, cw, ch);
    wctx.drawImage(video, 0, 0, cw, ch);

    const imgData = wctx.getImageData(0, 0, cw, ch);
    const keyRes = keyOutVideoFrame(imgData, cw, ch, opts);
    if (i === 0 && keyRes) keyDetected = keyRes.detected;
    wctx.putImageData(imgData, 0, 0);

    const d = imgData.data;
    let minX = cw, minY = ch, maxX = 0, maxY = 0, found = false;
    for (let y = 1; y < ch - 1; y++) {
      const row = y * cw * 4;
      for (let x = 1; x < cw - 1; x++) {
        if (d[row + x * 4 + 3] > 90) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }
    if (!found) {
      minX = 0; minY = 0; maxX = cw - 1; maxY = ch - 1;
    } else {
      minX = Math.max(0, minX - 2);
      minY = Math.max(0, minY - 2);
      maxX = Math.min(cw - 1, maxX + 2);
      maxY = Math.min(ch - 1, maxY + 2);
    }

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (i === 0) refBodyH = bh;

    const fCanvas = document.createElement('canvas');
    fCanvas.width = bw;
    fCanvas.height = bh;
    fCanvas.getContext('2d').drawImage(work, minX, minY, bw, bh, 0, 0, bw, bh);

    frames.push({
      canvas: fCanvas,
      time: t,
      w: bw,
      h: bh,
      rawH: bh,
      rawW: bw,
      aspect: bw / Math.max(1, bh),
      heightRatio: Math.max(0.65, Math.min(1.45, bh / Math.max(30, refBodyH)))
    });

    if (onProgress) onProgress((i + 1) / times.length, i + 1, times.length);
  }

  const clips = { all: frames };
  if (opts.clips) {
    Object.entries(opts.clips).forEach(([name, [t0, t1]]) => {
      const slice = frames.filter(f => f.time >= t0 - 0.002 && f.time <= t1 + 0.002);
      if (slice.length > 0) {
        const sortedH = slice.map(f => f.rawH || refBodyH).sort((a, b) => a - b);
        const cRefH = sortedH[Math.floor(sortedH.length / 2)] || refBodyH;
        slice.forEach(f => { f.clipHeightRatio = Math.max(0.76, Math.min(1.32, f.rawH / cRefH)); });
        clips[name] = slice;
      }
    });
  }

  video.src = '';
  if (ownedBlobUrl) URL.revokeObjectURL(ownedBlobUrl);
  return {
    frames,
    clips,
    fps,
    duration,
    nativeW: cw,
    nativeH: ch,
    keyDetected,
    hasOwnHands: opts.hasOwnHands ?? true,
    baseH: opts.baseH || null
  };
}
