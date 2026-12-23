// Track geometry: one closed island circuit sampled from control points.
// Karts race in (s, lat) coordinates: s = metres along the centre line,
// lat = -1..1 across the road. That keeps laps, positions and the AI honest.

const CONTROL_POINTS = [
  [0, -300], [170, -290], [300, -205], [345, -60], [285, 55], [330, 185],
  [225, 300], [60, 345], [-95, 320], [-205, 225], [-150, 95], [-265, -5],
  [-330, -130], [-235, -255], [-110, -320],
];

export const ROAD_HALF_WIDTH = 40;
export const TOTAL_LAPS = 3;
// The lava shortcut: a dirt chord on the outside of the east hairpin.
// Holding the outer lane through this window earns extra progress.
export const SHORTCUT = { from: 0.545, to: 0.645, lane: 0.62, gain: 1.55 };
export const BOOST_PADS = [
  { at: 0.155, lane: -0.45 }, { at: 0.415, lane: 0.4 },
  { at: 0.705, lane: -0.4 }, { at: 0.9, lane: 0.45 },
];
export const ITEM_ROWS = [0.07, 0.27, 0.47, 0.66, 0.84];
export const ITEM_LANES = [-0.62, 0, 0.62];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrackSamples() {
  const samples = [];
  const n = CONTROL_POINTS.length;
  const perSegment = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n], p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n], p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) samples.push(catmullRom(p0, p1, p2, p3, j / perSegment));
  }
  let length = 0;
  const cumulative = samples.map((point, i) => {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    length += Math.hypot(point[0] - prev[0], point[1] - prev[1]);
    return length;
  });
  return { samples, cumulative, length };
}

export const TRACK = buildTrackSamples();
// Start/finish sits on the east straight so the grid lines up readable.
export const START_S = TRACK.length * 0.07;

export function wrapS(s) {
  const L = TRACK.length;
  return ((s % L) + L) % L;
}

// Interpolated centre point, tangent, normal and curvature at distance s.
export function trackFrameAt(s) {
  const { samples, cumulative, length } = TRACK;
  const target = wrapS(s);
  let lo = 0, hi = cumulative.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cumulative[mid] < target) lo = mid + 1; else hi = mid; }
  const i = lo, prev = (i - 1 + samples.length) % samples.length;
  const segStart = i === 0 ? 0 : cumulative[i - 1];
  const segLen = Math.max(0.001, cumulative[i] - segStart);
  const t = Math.min(1, Math.max(0, (target - segStart) / segLen));
  const a = samples[prev], b = samples[i];
  const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
  const ahead = samples[(i + 6) % samples.length], behind = samples[(i - 6 + samples.length) % samples.length];
  let tx = ahead[0] - behind[0], tz = ahead[1] - behind[1];
  const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
  const farAhead = samples[(i + 26) % samples.length];
  let fx = farAhead[0] - x, fz = farAhead[1] - z;
  const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  const curvature = tx * fz - tz * fx; // signed: + bends left of travel
  return { x, z, tx, tz, nx: -tz, nz: tx, curvature, length };
}

export function kartWorldPosition(kart) {
  const frame = trackFrameAt(kart.s);
  const offset = kart.lat * ROAD_HALF_WIDTH;
  return {
    x: frame.x + frame.nx * offset,
    z: frame.z + frame.nz * offset,
    tx: frame.tx, tz: frame.tz, curvature: frame.curvature,
  };
}

export function inShortcutWindow(s) {
  const f = wrapS(s) / TRACK.length;
  return f >= SHORTCUT.from && f <= SHORTCUT.to;
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
