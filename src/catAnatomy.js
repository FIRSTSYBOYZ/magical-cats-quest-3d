// Visually-verified per-cat UV anatomy & eye-blink profiles for all 17 chibi cats.
// UV coordinates are normalized [0..1] on tightly-cropped sprite frames:
//   u: 0 = left (tail), 1 = right (head)
//   v: 0 = top (ears/wings), 1 = bottom (paws)
// Each eye entry is [cx, cy, rx, ry].

export const CAT_ANATOMY = {
  rainbowCrown: {
    eyes: {
      0: [[0.76, 0.36, 0.062, 0.064], [0.92, 0.36, 0.048, 0.058]],
      4: [[0.755, 0.59, 0.062, 0.062], [0.93, 0.585, 0.048, 0.058]]
    },
    headPivY: { 0: 0.44, 4: 0.62 },
    earTopV: { 0: 0.14, 4: 0.34 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3],
    walkSheetHalfStride: true
  },
  sprout: {
    eyes: {
      0: [[0.86, 0.44, 0.065, 0.076]],
      4: [[0.720, 0.585, 0.078, 0.074], [0.915, 0.57, 0.056, 0.066]]
    },
    headPivY: { 0: 0.48, 4: 0.62 },
    earTopV: { 0: 0.18, 4: 0.36 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3],
    walkSheetHalfStride: true
  },
  constellation: {
    dark: true,
    eyes: {
      0: [[0.90, 0.275, 0.048, 0.058]],
      4: [[0.75, 0.23, 0.060, 0.050], [0.93, 0.22, 0.044, 0.046]]
    },
    headPivY: { 0: 0.36, 4: 0.32 },
    earTopV: { 0: 0.08, 4: 0.06 },
    // Skip frame 3 & 7 on calm walk (they turn 3/4 with raised tail — used for run/hop instead!)
    walkFrames: [0, 1, 2, 1],
    walkSheetSeq: [0, 1, 2, 4, 5, 6],
    runFrames: [0, 1, 2, 3]
  },
  sakuraDeer: {
    eyes: {
      0: [[0.78, 0.390, 0.056, 0.072], [0.92, 0.380, 0.046, 0.066]],
      4: [[0.76, 0.61, 0.054, 0.056], [0.90, 0.60, 0.044, 0.052]]
    },
    headPivY: { 0: 0.44, 4: 0.64 },
    earTopV: { 0: 0.24, 4: 0.42 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3],
    walkSheetHalfStride: true
  },
  starShadow: {
    dark: true,
    eyes: {
      0: [[0.875, 0.385, 0.056, 0.064]],
      4: [[0.735, 0.65, 0.066, 0.068], [0.895, 0.645, 0.050, 0.060]]
    },
    headPivY: { 0: 0.46, 4: 0.66 },
    earTopV: { 0: 0.14, 4: 0.38 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  roseButterfly: {
    eyes: {
      0: [[0.86, 0.39, 0.056, 0.064]],
      4: [[0.74, 0.585, 0.066, 0.068], [0.92, 0.565, 0.054, 0.062]]
    },
    headPivY: { 0: 0.45, 4: 0.60 },
    earTopV: { 0: 0.16, 4: 0.32 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  mintFairy: {
    eyes: {
      0: [[0.81, 0.40, 0.056, 0.060], [0.955, 0.39, 0.038, 0.052]],
      4: [[0.74, 0.635, 0.062, 0.066], [0.915, 0.635, 0.050, 0.062]]
    },
    headPivY: { 0: 0.46, 4: 0.64 },
    earTopV: { 0: 0.16, 4: 0.38 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  angel: {
    eyes: {
      0: [[0.76, 0.305, 0.066, 0.082], [0.92, 0.300, 0.050, 0.076]],
      4: [[0.76, 0.39, 0.062, 0.064], [0.92, 0.38, 0.048, 0.058]]
    },
    headPivY: { 0: 0.40, 4: 0.46 },
    earTopV: { 0: 0.08, 4: 0.14 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  dragon: {
    eyes: {
      0: [[0.75, 0.40, 0.058, 0.064], [0.91, 0.40, 0.048, 0.060]],
      4: [[0.765, 0.550, 0.062, 0.076], [0.925, 0.545, 0.052, 0.064]]
    },
    headPivY: { 0: 0.46, 4: 0.60 },
    earTopV: { 0: 0.18, 4: 0.34 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  galaxy: {
    dark: true,
    eyes: {
      0: [[0.75, 0.33, 0.056, 0.056], [0.91, 0.33, 0.046, 0.052]],
      4: [[0.68, 0.30, 0.072, 0.056], [0.89, 0.28, 0.056, 0.052]]
    },
    headPivY: { 0: 0.42, 4: 0.38 },
    earTopV: { 0: 0.14, 4: 0.12 },
    walkFrames: [0, 1, 2, 3],
    runFrames: [0, 1, 2, 3]
  },
  butterfly: {
    eyes: {
      0: [[0.77, 0.435, 0.056, 0.060], [0.92, 0.425, 0.046, 0.056]],
      4: [[0.74, 0.44, 0.056, 0.056], [0.90, 0.44, 0.046, 0.052]]
    },
    headPivY: { 0: 0.48, 4: 0.50 },
    earTopV: { 0: 0.22, 4: 0.24 },
    walkFrames: [0, 1, 2, 3],
    runFrames: [0, 1, 2, 3]
  },
  deer: {
    eyes: {
      0: [[0.795, 0.300, 0.058, 0.068], [0.93, 0.285, 0.048, 0.064]],
      4: [[0.77, 0.355, 0.058, 0.062], [0.92, 0.33, 0.050, 0.058]]
    },
    headPivY: { 0: 0.38, 4: 0.42 },
    earTopV: { 0: 0.14, 4: 0.18 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  fairy: {
    eyes: {
      0: [[0.77, 0.36, 0.054, 0.056], [0.91, 0.35, 0.044, 0.052]],
      4: [[0.745, 0.455, 0.058, 0.062], [0.91, 0.435, 0.048, 0.058]]
    },
    headPivY: { 0: 0.42, 4: 0.50 },
    earTopV: { 0: 0.18, 4: 0.26 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  },
  moon: {
    // Moon cat already has peaceful closed smiling eyes in frames 0-4!
    eyes: {},
    headPivY: { 0: 0.42, 4: 0.62 },
    earTopV: { 0: 0.10, 4: 0.28 },
    walkFrames: [0, 1, 2, 3],
    runFrames: [0, 1, 2, 3]
  },
  vine: {
    eyes: {
      0: [[0.745, 0.300, 0.062, 0.078], [0.91, 0.300, 0.050, 0.074]],
      4: [[0.745, 0.465, 0.062, 0.068], [0.905, 0.465, 0.050, 0.064]]
    },
    headPivY: { 0: 0.40, 4: 0.52 },
    earTopV: { 0: 0.08, 4: 0.24 },
    walkFrames: [0, 1, 2, 3],
    runFrames: [0, 1, 2, 3]
  },
  cloud: {
    eyes: {
      0: [[0.875, 0.34, 0.064, 0.076]],
      4: [[0.715, 0.415, 0.068, 0.086], [0.905, 0.405, 0.060, 0.082]]
    },
    headPivY: { 0: 0.42, 4: 0.50 },
    earTopV: { 0: 0.08, 4: 0.14 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3],
    walkSheetHalfStride: true
  },
  water: {
    eyes: {
      0: [[0.905, 0.32, 0.048, 0.062]],
      4: [[0.68, 0.37, 0.064, 0.074], [0.835, 0.320, 0.052, 0.076]]
    },
    headPivY: { 0: 0.40, 4: 0.44 },
    earTopV: { 0: 0.08, 4: 0.14 },
    walkFrames: [0, 1, 2, 1],
    runFrames: [0, 1, 2, 3]
  }
};
