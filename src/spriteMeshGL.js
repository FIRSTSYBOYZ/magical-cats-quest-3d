// Live2D-style Continuous 2D WebGL1 Mesh Deformation & Fur-Sampled Eyelid Blink Renderer
// Keeps 100% of the exact original hand-drawn chibi Ref sprite pixels (zero disjoint parts,
// zero proportion mismatch, zero hairline seams) while animating:
//  - Independent 2.5D dragon/butterfly wing flapping with perspective foreshortening & tip lag
//  - Traveling S-curve tail wave anchored cleanly at the hip
//  - Aspect-corrected head tilt, nod & 2.5D turn parallax
//  - Crisp independent feline ear twitches
//  - Spine arch/suspension gallop & organic ribcage breathing
//  - Subtle continuous front/hind leg stride arcs (and tucked paws in flight)
//  - Real dangling pendulum kick & symmetric wing flutter when picked up
//  - Fur-sampled upper-eyelid anime blinking locked strictly in UV space
// Falls back cleanly to the provided Canvas 2D renderer if WebGL is unavailable.

const COLS = 18;
const ROWS = 14;
const PAD = 0.28; // Generous 28% padding on every edge so flapping wings & whipping tails never clip!
const CANVAS_SIZE = 384;

const VERT_SRC = `
attribute vec2 aUv;
varying vec2 vUv;

uniform float uMode;         // 0 = side, 1 = upright (cast), 2 = front (picked)
uniform float uAspect;       // dw / dh
uniform float uCanFly;       // 0 or 1
uniform vec4 uTail;          // x=amp, y=wavePhase, z=canFlyTighten, w=sway
uniform vec4 uWing;          // x=flap(-1..1), y=tipLag(-1..1), z=spread, w=flyTuck
uniform vec4 uHead;          // x=tiltRad, y=nod, z=turnParallax, w=pivY
uniform vec4 uEar;           // x=twitch(0..1), y=side(-1/0/+1), z=topV, w=0
uniform vec4 uBody;          // x=spineBend, y=breathe, z=stridePhase, w=strideAmp

vec2 rotAspect(vec2 p, vec2 piv, float ang) {
  float c = cos(ang);
  float s = sin(ang);
  vec2 d = p - piv;
  d.x *= uAspect;
  vec2 r = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
  r.x /= uAspect;
  return piv + r;
}

void main() {
  vUv = aUv;
  float u = aUv.x;
  float v = aUv.y;
  vec2 pos = aUv;

  if (uMode < 0.5) {
    // --- SIDE / 3/4 PROFILE ---
    // 1. Traveling S-curve tail wave (anchored at hip, excludes hind paws & wings)
    float tailEdge = mix(0.32, 0.24, uCanFly);
    float tailMask = smoothstep(tailEdge, 0.10, u) * smoothstep(0.84, 0.50, v);
    float tDist = clamp((tailEdge - u) / max(0.05, tailEdge), 0.0, 1.0);
    float tW = tDist * tDist * tailMask;
    float tAmp = 0.42 + 0.58 * abs(uTail.x);
    pos.y += (uTail.x * 0.052 + sin(uTail.y + tDist * 3.8) * 0.032 * tAmp) * tW;
    pos.x += sin(uTail.y - 1.25 + tDist * 3.2) * 0.056 * tAmp * tW;

    // 2. Independent 2.5D wing flap (upper-left-center quadrant, zero belly/head distortion)
    if (uCanFly > 0.5) {
      float wingMask = smoothstep(0.59, 0.44, u) * smoothstep(0.08, 0.22, u) * smoothstep(0.58, 0.35, v);
      vec2 wPiv = vec2(0.49, 0.44);
      vec2 wp = pos;
      float wDist = length((wp - wPiv) * vec2(uAspect, 1.0));
      // Perspective vertical foreshortening on downstroke / tall reach on upstroke
      wp.y = wPiv.y + (wp.y - wPiv.y) * (1.0 + uWing.x * (uWing.x > 0.0 ? 0.24 : 0.30));
      // Sweep rotation + delayed wingtip curl follow-through
      float wAng = -uWing.x * 0.42 + uWing.y * 0.24 * clamp(wDist * 1.6, 0.0, 1.4);
      wp = rotAspect(wp, wPiv, wAng);
      // Slight backward sweep during high-speed flap/glide
      wp.x -= uWing.z * 0.045 * clamp(wDist * 1.8, 0.0, 1.2);
      pos = mix(pos, wp, wingMask);
    }

    // 3. Spine arch, suspension gallop & ribcage breathing (paws stay grounded)
    float midU = sin(clamp((u - 0.14) / 0.74, 0.0, 1.0) * 3.1415926);
    float bodyLiftMask = smoothstep(0.96, 0.48, v);
    pos.y += uBody.x * 0.044 * midU * bodyLiftMask;
    pos.x += (u - 0.50) * (-uBody.x * 0.055) * smoothstep(0.95, 0.32, v);
    pos.y -= uBody.y * 0.24 * midU * smoothstep(0.86, 0.36, v);

    // 4. Independent head tilt, nod & subtle 2.5D turn parallax
    float headMask = smoothstep(0.53, 0.68, u) * smoothstep(0.78, 0.50, v);
    vec2 hPiv = vec2(0.66, uHead.w);
    vec2 hp = rotAspect(pos, hPiv, uHead.x * headMask);
    hp.y += uHead.y * 0.032 * headMask;
    hp.x += uHead.z * 0.042 * headMask;
    pos = hp;

    // 5. Crisp feline ear twitch (flicks tip near ear top)
    if (abs(uEar.x) > 0.002) {
      float earBand = smoothstep(0.58, 0.70, u) * smoothstep(uEar.z + 0.18, uEar.z, v);
      float sideW = (uEar.y < -0.2) ? smoothstep(0.85, 0.70, u)
                  : (uEar.y > 0.2)  ? smoothstep(0.73, 0.89, u) : 1.0;
      float eW = earBand * sideW;
      vec2 ePiv = vec2(uEar.y > 0.2 ? 0.84 : 0.73, uEar.z + 0.14);
      float eDir = uEar.y > 0.2 ? 1.0 : -1.0;
      pos = mix(pos, rotAspect(pos, ePiv, 0.30 * uEar.x * eDir), eW);
    }

    // 6. Continuous micro leg-stride arc (bridges discrete frames smoothly, no rubber stretching)
    float legMask = smoothstep(0.64, 0.88, v);
    if (uBody.w > 0.001 || uWing.w > 0.001) {
      float hindW = smoothstep(0.56, 0.36, u) * smoothstep(0.12, 0.26, u);
      float frontW = smoothstep(0.48, 0.66, u) * smoothstep(0.95, 0.80, u);
      float hs = sin(uBody.z);
      float fs = sin(uBody.z + 2.65);
      float hl = max(0.0, -cos(uBody.z));
      float fl = max(0.0, -cos(uBody.z + 2.65));
      pos.x += (hs * hindW + fs * frontW) * 0.044 * uBody.w * legMask;
      pos.y -= (hl * hindW + fl * frontW) * 0.032 * uBody.w * legMask;
      // Sleek tucked paws while soaring/gliding
      pos.x -= uWing.w * 0.055 * (hindW * 1.15 - frontW * 0.45) * legMask;
      pos.y -= uWing.w * 0.042 * (hindW + frontW * 0.8) * legMask;
    }
  } else if (uMode < 1.5) {
    // --- UPRIGHT (REARING MAGIC CAST / DANCE) ---
    float upW = pow(clamp(1.0 - v, 0.0, 1.0), 1.35);
    pos.x += uTail.w * 0.072 * upW;
    pos.x = 0.5 + (pos.x - 0.5) * (1.0 + uBody.y * 0.55 * sin(v * 3.1415926));
    // Cheerful alternating front-paw bounce
    float pawW = smoothstep(0.52, 0.72, u) * sin(clamp((v - 0.34) / 0.38, 0.0, 1.0) * 3.1415926);
    pos.y -= abs(sin(uTail.y * 1.45)) * 0.034 * pawW;
    // Lower tail swish
    float tW = smoothstep(0.36, 0.12, u) * smoothstep(0.52, 0.82, v);
    pos.x += sin(uTail.y * 1.3) * 0.055 * tW;
    // Wings spread & flutter behind
    if (uCanFly > 0.5) {
      float wl = smoothstep(0.46, 0.24, u) * smoothstep(0.68, 0.28, v);
      pos = mix(pos, rotAspect(pos, vec2(0.44, 0.46), -uWing.x * 0.32), wl);
      float wr = smoothstep(0.66, 0.84, u) * smoothstep(0.54, 0.22, v);
      pos = mix(pos, rotAspect(pos, vec2(0.66, 0.44), uWing.x * 0.28), wr);
    }
    // Gentle happy head bob
    float hW = smoothstep(0.52, 0.28, v) * smoothstep(0.34, 0.52, u) * smoothstep(0.88, 0.72, u);
    pos = rotAspect(pos, vec2(0.60, 0.42), uHead.x * 0.8 * hW);
  } else {
    // --- FRONT (PICKED UP & DANGLING!) ---
    // Delayed pendulum swing on dangling hind legs & tail
    float dangleW = smoothstep(0.46, 0.94, v);
    pos.x += uTail.w * 0.16 * dangleW;
    // Cute tiny alternating hind-paw kick
    float kick = sin(uTail.y * 1.65) * 0.024;
    float lp = smoothstep(0.50, 0.36, u) * smoothstep(0.68, 0.95, v);
    float rp = smoothstep(0.50, 0.64, u) * smoothstep(0.68, 0.95, v);
    pos.y -= kick * lp - kick * rp;
    // Soft tummy breathing
    pos.x = 0.5 + (pos.x - 0.5) * (1.0 + uBody.y * 0.50 * sin(v * 3.1415926));
    // Symmetric cute wing flutter on both sides
    if (uCanFly > 0.5) {
      float wl = smoothstep(0.38, 0.20, u) * smoothstep(0.74, 0.44, v) * smoothstep(0.10, 0.28, v);
      float wr = smoothstep(0.62, 0.80, u) * smoothstep(0.74, 0.44, v) * smoothstep(0.10, 0.28, v);
      pos = mix(pos, rotAspect(pos, vec2(0.38, 0.44), uWing.x * 0.30), wl);
      pos = mix(pos, rotAspect(pos, vec2(0.62, 0.44), -uWing.x * 0.30), wr);
    }
    // Gentle head tilt & ear twitch
    float hW = smoothstep(0.48, 0.28, v) * smoothstep(0.24, 0.38, u) * smoothstep(0.76, 0.62, u);
    pos = rotAspect(pos, vec2(0.50, 0.42), uHead.x * 0.7 * hW);
    if (abs(uEar.x) > 0.002) {
      float eW = smoothstep(0.30, 0.14, v) * smoothstep(0.48, 0.32, u);
      pos = mix(pos, rotAspect(pos, vec2(0.38, 0.24), -0.22 * uEar.x), eW);
    }
  }

  float invScale = 1.0 / (1.0 + 2.0 * ${PAD.toFixed(2)});
  vec2 ndc = vec2((pos.x - 0.5) * 2.0 * invScale, (0.5 - pos.y) * 2.0 * invScale);
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 vUv;

uniform sampler2D uTex;
uniform vec4 uEye0;   // cx, cy, rx, ry (rx <= 0 disables)
uniform vec4 uEye1;   // cx, cy, rx, ry (rx <= 0 disables)
uniform vec4 uBlink;  // x=amount(0..1), y=happy(0..1), z=darkCat(0..1), w=0

vec3 sampleFur(vec2 p, vec2 c, vec2 r, float darkCat) {
  vec4 s0 = texture2D(uTex, clamp(vec2(p.x, c.y - r.y * 1.48), 0.004, 0.996));
  vec4 s1 = texture2D(uTex, clamp(vec2(p.x, c.y + r.y * 1.40), 0.004, 0.996));
  vec4 s2 = texture2D(uTex, clamp(vec2(c.x - r.x * 1.45, c.y), 0.004, 0.996));
  vec4 s3 = texture2D(uTex, clamp(vec2(c.x + r.x * 1.38, c.y), 0.004, 0.996));
  vec3 sum = vec3(0.0);
  float wtSum = 0.0;

  if (s0.a > 0.6) {
    vec3 c0 = s0.rgb / s0.a;
    float l = dot(c0, vec3(0.3, 0.59, 0.11));
    float w = darkCat > 0.5 ? 1.0 : (l < 0.48 ? 0.12 : 1.0);
    sum += c0 * w; wtSum += w;
  }
  if (s1.a > 0.6) {
    vec3 c1 = s1.rgb / s1.a;
    float l = dot(c1, vec3(0.3, 0.59, 0.11));
    float w = darkCat > 0.5 ? 1.0 : (l < 0.48 ? 0.12 : 1.0);
    sum += c1 * w; wtSum += w;
  }
  if (s2.a > 0.6) {
    vec3 c2 = s2.rgb / s2.a;
    float l = dot(c2, vec3(0.3, 0.59, 0.11));
    float w = darkCat > 0.5 ? 1.0 : (l < 0.48 ? 0.12 : 1.0);
    sum += c2 * w; wtSum += w;
  }
  if (s3.a > 0.6) {
    vec3 c3 = s3.rgb / s3.a;
    float l = dot(c3, vec3(0.3, 0.59, 0.11));
    float w = darkCat > 0.5 ? 1.0 : (l < 0.48 ? 0.12 : 1.0);
    sum += c3 * w; wtSum += w;
  }
  return wtSum > 0.0 ? sum / wtSum : vec3(0.95);
}

vec3 applyEyelid(vec3 col, vec2 uv, vec4 eye, float blinkAmt, float happy, float darkCat) {
  if (eye.z <= 0.001 || blinkAmt <= 0.01) return col;
  vec2 d = (uv - eye.xy) / eye.zw;
  float dist = length(d);
  if (dist > 1.12) return col;

  // Upper & lower eyelids meet smoothly at seamY (100% covers eye at blinkAmt = 1 for both calm ◡ and happy ^ blinks!)
  float arch = mix(0.24 - 0.34 * d.x * d.x, -0.14 + 0.38 * d.x * d.x, happy);
  float seamY = mix(-0.18, arch, blinkAmt);
  float upperEdge = mix(-1.12, seamY, blinkAmt);
  float lowerEdge = mix(1.12, seamY, blinkAmt);

  float inEllipse = 1.0 - smoothstep(0.76, 1.08, dist);
  float coverTop = 1.0 - smoothstep(upperEdge - 0.08, upperEdge + 0.12, d.y);
  float coverBot = smoothstep(lowerEdge - 0.12, lowerEdge + 0.08, d.y);
  float lidMask = inEllipse * max(coverTop, coverBot);

  if (lidMask <= 0.002) return col;

  vec3 fur = sampleFur(uv, eye.xy, eye.zw, darkCat);
  vec3 outCol = mix(col, fur, lidMask);

  // Crisp warm dark-brown anime eyelash arc along upperEdge (fades out cleanly at outer corners & open eye)
  float lashVis = smoothstep(0.18, 0.45, blinkAmt) * (1.0 - smoothstep(0.70, 0.96, abs(d.x)));
  float lashLine = (1.0 - smoothstep(0.08, 0.25, abs(d.y - upperEdge))) * lashVis * inEllipse;
  vec3 lashCol = darkCat > 0.5 ? vec3(0.08, 0.055, 0.13) : vec3(0.32, 0.195, 0.225);
  return mix(outCol, lashCol, lashLine);
}

void main() {
  vec4 tex = texture2D(uTex, vUv);
  if (tex.a < 0.008) discard;

  if (uBlink.x > 0.01 && tex.a > 0.52 && (uEye0.z > 0.001 || uEye1.z > 0.001)) {
    vec3 col = tex.rgb / tex.a;
    col = applyEyelid(col, vUv, uEye0, uBlink.x, uBlink.y, uBlink.z);
    col = applyEyelid(col, vUv, uEye1, uBlink.x, uBlink.y, uBlink.z);
    gl_FragColor = vec4(col * tex.a, tex.a);
  } else {
    gl_FragColor = tex;
  }
}
`;

let glCanvas = null;
let gl = null;
let prog = null;
let indexCount = 0;
let loc = null;
let glReady = false;
let glDisabled = false;
const texCache = new WeakMap();

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('spriteMeshGL shader error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function initSpriteMeshGL(forceDisable = false) {
  if (forceDisable) {
    glDisabled = true;
    return false;
  }
  if (glReady) return true;
  if (glDisabled) return false;
  try {
    glCanvas = document.createElement('canvas');
    glCanvas.width = CANVAS_SIZE;
    glCanvas.height = CANVAS_SIZE;
    gl = glCanvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true
    });
    if (!gl) { glDisabled = true; return false; }

    glCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glReady = false;
      glDisabled = true;
    });

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) { glDisabled = true; return false; }

    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('spriteMeshGL link error:', gl.getProgramInfoLog(prog));
      glDisabled = true;
      return false;
    }

    // Build static (COLS+1) x (ROWS+1) UV grid + triangle index buffer
    const verts = new Float32Array((COLS + 1) * (ROWS + 1) * 2);
    let vi = 0;
    for (let r = 0; r <= ROWS; r++) {
      const v = r / ROWS;
      for (let c = 0; c <= COLS; c++) {
        verts[vi++] = c / COLS;
        verts[vi++] = v;
      }
    }
    const indices = new Uint16Array(COLS * ROWS * 6);
    let ii = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = r * (COLS + 1) + c;
        const b = a + 1;
        const d = a + (COLS + 1);
        const e = d + 1;
        indices[ii++] = a; indices[ii++] = d; indices[ii++] = b;
        indices[ii++] = b; indices[ii++] = d; indices[ii++] = e;
      }
    }
    indexCount = indices.length;

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    gl.useProgram(prog);
    const aUv = gl.getAttribLocation(prog, 'aUv');
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    loc = {
      uMode: gl.getUniformLocation(prog, 'uMode'),
      uAspect: gl.getUniformLocation(prog, 'uAspect'),
      uCanFly: gl.getUniformLocation(prog, 'uCanFly'),
      uTail: gl.getUniformLocation(prog, 'uTail'),
      uWing: gl.getUniformLocation(prog, 'uWing'),
      uHead: gl.getUniformLocation(prog, 'uHead'),
      uEar: gl.getUniformLocation(prog, 'uEar'),
      uBody: gl.getUniformLocation(prog, 'uBody'),
      uTex: gl.getUniformLocation(prog, 'uTex'),
      uEye0: gl.getUniformLocation(prog, 'uEye0'),
      uEye1: gl.getUniformLocation(prog, 'uEye1'),
      uBlink: gl.getUniformLocation(prog, 'uBlink')
    };
    gl.uniform1i(loc.uTex, 0);
    gl.viewport(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    gl.clearColor(0, 0, 0, 0);
    gl.disable(gl.BLEND);
    glReady = true;
    return true;
  } catch (err) {
    console.warn('spriteMeshGL init failed, using Canvas 2D fallback:', err);
    glDisabled = true;
    return false;
  }
}

function getTexture(imgCanvas) {
  let tex = texCache.get(imgCanvas);
  if (tex) return tex;
  tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgCanvas);
  texCache.set(imgCanvas, tex);
  return tex;
}

export function isSpriteMeshGLActive() {
  return glReady && !glDisabled;
}

/**
 * Draw a sprite canvas onto a 2D context using Live2D-style continuous 2D mesh deformation.
 * Returns true if rendered via WebGL, or false if caller should invoke Canvas 2D fallback.
 */
export function drawLive2DMesh(ctx, img, dx, dy, dw, dh, mode = 'side', p = {}) {
  if (!glReady || glDisabled || dw < 2 || dh < 2) return false;

  const modeNum = mode === 'front' ? 2.0 : mode === 'upright' ? 1.0 : 0.0;
  const tex = getTexture(img);

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1f(loc.uMode, modeNum);
  gl.uniform1f(loc.uAspect, Math.max(0.4, Math.min(2.5, dw / Math.max(1, dh))));
  gl.uniform1f(loc.uCanFly, p.canFly ? 1.0 : 0.0);

  gl.uniform4f(
    loc.uTail,
    p.tailAmp || 0,
    p.tailWave || 0,
    0,
    p.sway || 0
  );
  gl.uniform4f(
    loc.uWing,
    p.wingFlap || 0,
    p.wingTipLag || 0,
    p.wingSpread || 0,
    p.flyTuck || 0
  );
  gl.uniform4f(
    loc.uHead,
    p.headTilt || 0,
    p.headNod || 0,
    p.turnParallax || 0,
    p.headPivY != null ? p.headPivY : 0.44
  );
  gl.uniform4f(
    loc.uEar,
    p.earTwitch || 0,
    p.earSide || 0,
    p.earTopV != null ? p.earTopV : 0.14,
    0
  );
  gl.uniform4f(
    loc.uBody,
    p.spineBend || 0,
    p.breathe || 0,
    p.stridePhase || 0,
    p.strideAmp || 0
  );

  const blinkAmt = p.blink || 0;
  const eyes = p.eyes;
  if (blinkAmt > 0.01 && eyes && eyes.length > 0) {
    const e0 = eyes[0];
    const e1 = eyes[1];
    gl.uniform4f(loc.uEye0, e0[0], e0[1], e0[2], e0[3]);
    if (e1) gl.uniform4f(loc.uEye1, e1[0], e1[1], e1[2], e1[3]);
    else gl.uniform4f(loc.uEye1, 0, 0, 0, 0);
    gl.uniform4f(loc.uBlink, blinkAmt, p.happyBlink ? 1.0 : 0.0, p.darkCat ? 1.0 : 0.0, 0);
  } else {
    gl.uniform4f(loc.uBlink, 0, 0, 0, 0);
  }

  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);

  const padScale = 1 + PAD * 2;
  ctx.drawImage(glCanvas, dx - dw * PAD, dy - dh * PAD, dw * padScale, dh * padScale);
  return true;
}
