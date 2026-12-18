// High-Precision Flood-Fill Magenta (#FF00FF) Chroma-Key + Border Despill + Slicers
// Supports:
// - loadProcessedCatSheet(src): 4x2 main pose sheet or 8-frame walk sheet
// - loadPartsSheet(src): 4x2 skeletal body-parts sheet at unified scale (ratio = 1)

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function isMagentaBg(r, g, b) {
  const rbMin = r < b ? r : b;
  const rbDiff = Math.abs(r - b);
  return (rbMin - g) > 58 && rbDiff < 85 && g < 165;
}

function isMagentaFringe(r, g, b) {
  const rbMin = r < b ? r : b;
  const rbDiff = Math.abs(r - b);
  return (rbMin - g) > 22 && rbDiff < 95 && g < 205;
}

async function chromaKeySheetToWorkCanvas(src) {
  const img = await loadImage(src);
  const fullW = img.naturalWidth;
  const fullH = img.naturalHeight;

  const work = document.createElement('canvas');
  work.width = fullW;
  work.height = fullH;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(img, 0, 0);

  const imgData = wctx.getImageData(0, 0, fullW, fullH);
  const d = imgData.data;

  // 1. Flood-fill from outer borders & cell grid lines to mark true background pixels
  const totalPx = fullW * fullH;
  const bgMask = new Uint8Array(totalPx);
  const queue = new Int32Array(totalPx);
  let qHead = 0, qTail = 0;

  const trySeed = (x, y) => {
    const idx = y * fullW + x;
    if (bgMask[idx]) return;
    const o = idx * 4;
    if (isMagentaBg(d[o], d[o + 1], d[o + 2])) {
      bgMask[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < fullW; x++) {
    trySeed(x, 0);
    trySeed(x, fullH - 1);
    trySeed(x, Math.floor(fullH * 0.5));
  }
  for (let y = 0; y < fullH; y++) {
    trySeed(0, y);
    trySeed(fullW - 1, y);
    trySeed(Math.floor(fullW * 0.25), y);
    trySeed(Math.floor(fullW * 0.50), y);
    trySeed(Math.floor(fullW * 0.75), y);
  }
  for (let i = 0; i < totalPx; i++) {
    if (bgMask[i]) continue;
    const o = i * 4;
    const r = d[o], g = d[o + 1], b = d[o + 2];
    if ((r < b ? r : b) - g > 108 && Math.abs(r - b) < 62 && g < 112) {
      bgMask[i] = 1;
      queue[qTail++] = i;
    }
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % fullW;
    const y = (idx - x) / fullW;

    if (x > 0) {
      const n = idx - 1;
      if (!bgMask[n]) {
        const o = n * 4;
        if (isMagentaBg(d[o], d[o + 1], d[o + 2])) { bgMask[n] = 1; queue[qTail++] = n; }
      }
    }
    if (x + 1 < fullW) {
      const n = idx + 1;
      if (!bgMask[n]) {
        const o = n * 4;
        if (isMagentaBg(d[o], d[o + 1], d[o + 2])) { bgMask[n] = 1; queue[qTail++] = n; }
      }
    }
    if (y > 0) {
      const n = idx - fullW;
      if (!bgMask[n]) {
        const o = n * 4;
        if (isMagentaBg(d[o], d[o + 1], d[o + 2])) { bgMask[n] = 1; queue[qTail++] = n; }
      }
    }
    if (y + 1 < fullH) {
      const n = idx + fullW;
      if (!bgMask[n]) {
        const o = n * 4;
        if (isMagentaBg(d[o], d[o + 1], d[o + 2])) { bgMask[n] = 1; queue[qTail++] = n; }
      }
    }
  }

  for (let i = 0; i < totalPx; i++) {
    if (bgMask[i]) d[i * 4 + 3] = 0;
  }

  // 2. Smooth 2-pixel outer edge anti-alias + magenta despill
  for (let pass = 0; pass < 2; pass++) {
    const newlyCleared = [];
    for (let y = 1; y < fullH - 1; y++) {
      for (let x = 1; x < fullW - 1; x++) {
        const idx = y * fullW + x;
        if (bgMask[idx]) continue;
        if (
          bgMask[idx - 1] || bgMask[idx + 1] ||
          bgMask[idx - fullW] || bgMask[idx + fullW]
        ) {
          const o = idx * 4;
          const r = d[o], g = d[o + 1], b = d[o + 2];
          if (isMagentaFringe(r, g, b)) {
            const rbMin = r < b ? r : b;
            const excess = rbMin - g;
            const t = Math.min(1, Math.max(0, (excess - 22) / 48));
            const newA = Math.round(d[o + 3] * (1 - t * (pass === 0 ? 0.88 : 0.55)));
            d[o + 3] = newA;
            if (newA < 28) newlyCleared.push(idx);
            const cap = g + 16;
            const s = Math.min(1, t * 1.1);
            d[o] = Math.round(r * (1 - s) + Math.min(r, cap) * s);
            d[o + 2] = Math.round(b * (1 - s) + Math.min(b, cap) * s);
          }
        }
      }
    }
    for (let k = 0; k < newlyCleared.length; k++) bgMask[newlyCleared[k]] = 1;
  }

  wctx.putImageData(imgData, 0, 0);
  return { work, wctx, fullW, fullH };
}

function sliceGridCells(work, wctx, fullW, fullH, maxDim) {
  const cols = 4;
  const rows = 2;
  const cellW = Math.floor(fullW / cols);
  const cellH = Math.floor(fullH / rows);
  const frames = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const sx = col * cellW;
      const sy = row * cellH;
      const cellData = wctx.getImageData(sx, sy, cellW, cellH).data;

      let minX = cellW, minY = cellH, maxX = 0, maxY = 0;
      let found = false;
      for (let y = 2; y < cellH - 2; y++) {
        const rowOff = y * cellW * 4;
        for (let x = 2; x < cellW - 2; x++) {
          if (cellData[rowOff + x * 4 + 3] > 32) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }

      if (!found) {
        minX = 0; minY = 0; maxX = cellW - 1; maxY = cellH - 1;
      } else {
        minX = Math.max(0, minX - 3);
        minY = Math.max(0, minY - 3);
        maxX = Math.min(cellW - 1, maxX + 3);
        maxY = Math.min(cellH - 1, maxY + 3);
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;

      const ratio = maxDim > 0 ? Math.min(1, maxDim / Math.max(bw, bh)) : 1;
      const tw = Math.max(1, Math.round(bw * ratio));
      const th = Math.max(1, Math.round(bh * ratio));

      const fCanvas = document.createElement('canvas');
      fCanvas.width = tw;
      fCanvas.height = th;
      const fctx = fCanvas.getContext('2d');
      fctx.imageSmoothingEnabled = true;
      fctx.imageSmoothingQuality = 'high';
      fctx.drawImage(work, sx + minX, sy + minY, bw, bh, 0, 0, tw, th);

      frames.push({
        canvas: fCanvas,
        w: tw,
        h: th,
        rawH: bh,
        rawW: bw
      });
    }
  }
  return frames;
}

// Extract 8 clean transparent frames (4 cols x 2 rows) from a magenta chroma-key JPEG
export async function loadProcessedCatSheet(src, heightClamp = [0.75, 1.42]) {
  const { work, wctx, fullW, fullH } = await chromaKeySheetToWorkCanvas(src);
  const frames = sliceGridCells(work, wctx, fullW, fullH, 276);

  const refHeight = frames[0].rawH || 220;
  frames.forEach(f => {
    f.heightRatio = Math.max(heightClamp[0], Math.min(heightClamp[1], f.rawH / refHeight));
    f.aspect = f.w / Math.max(1, f.h);
  });

  return frames;
}

// Extract 8 body-part frames at unified scale (ratio = 1, no per-cell downscale!)
// Cell order: 0=headOpen, 1=headClosed, 2=torso, 3=tail, 4=frontLeg, 5=hindLeg, 6=nearWing, 7=farWing
export async function loadPartsSheet(src) {
  const { work, wctx, fullW, fullH } = await chromaKeySheetToWorkCanvas(src);
  return sliceGridCells(work, wctx, fullW, fullH, 0);
}

export async function loadAllGameAssets(catalog, onProgress) {
  let done = 0;
  let total = 1 + catalog.length;
  for (const def of catalog) {
    if (def.walkSheet) total++;
    if (def.partsSheet) total++;
  }
  const report = () => {
    done++;
    if (onProgress) onProgress(done / total, done, total);
  };

  const meadowImg = await loadImage('./assets/meadow_clean.jpg');
  report();

  const sheets = {};
  const walkSheets = {};
  const partsSheets = {};

  await Promise.all(
    catalog.map(async def => {
      sheets[def.id] = await loadProcessedCatSheet(def.sheet);
      report();

      if (def.walkSheet) {
        walkSheets[def.id] = await loadProcessedCatSheet(def.walkSheet, [0.85, 1.15]);
        report();
      }
      if (def.partsSheet) {
        partsSheets[def.id] = await loadPartsSheet(def.partsSheet);
        report();
      }
    })
  );

  return { meadowImg, sheets, walkSheets, partsSheets };
}
