// The Tideline circuit: a figure-eight causeway over a drowned harbour.
// One pass crosses the other on a bridge at the centre of the bay, so the
// whole lap is recognisable from a single screenshot.
export const WORLD = { width: 1600, height: 1000 };
export const TRACK_HALF_WIDTH = 40;
export const TOTAL_LAPS = 3;

const CONTROL_COUNT = 28;
const SAMPLE_COUNT = 840;

function controlPoint(i) {
  const t = (i / CONTROL_COUNT) * Math.PI * 2;
  const wave = Math.sin(t) * Math.cos(t);
  return {
    x: 800 + 648 * Math.cos(t) + 54 * Math.sin(2 * t) - 26 * Math.cos(3 * t),
    y: 508 + 402 * wave + 46 * Math.sin(t) + 18 * Math.sin(3 * t),
  };
}

function catmullRom(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
  };
}

function buildSamples() {
  const controls = Array.from({ length: CONTROL_COUNT }, (_, i) => controlPoint(i));
  const raw = [];
  const perSegment = SAMPLE_COUNT / CONTROL_COUNT;
  for (let i = 0; i < CONTROL_COUNT; i += 1) {
    const p0 = controls[(i + CONTROL_COUNT - 1) % CONTROL_COUNT];
    const p1 = controls[i];
    const p2 = controls[(i + 1) % CONTROL_COUNT];
    const p3 = controls[(i + 2) % CONTROL_COUNT];
    for (let j = 0; j < perSegment; j += 1) raw.push(catmullRom(p0, p1, p2, p3, j / perSegment));
  }
  let length = 0;
  const samples = raw.map((point, i) => {
    const next = raw[(i + 1) % raw.length];
    const prev = raw[(i + raw.length - 1) % raw.length];
    const segLen = Math.hypot(next.x - point.x, next.y - point.y);
    const sample = { ...point, s: length, segLen };
    length += segLen;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const mag = Math.hypot(tx, ty) || 1;
    sample.tx = tx / mag;
    sample.ty = ty / mag;
    sample.nx = -sample.ty;
    sample.ny = sample.tx;
    sample.angle = Math.atan2(sample.ty, sample.tx);
    return sample;
  });
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i + samples.length - 14) % samples.length];
    const b = samples[(i + 14) % samples.length];
    let turn = b.angle - a.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    samples[i].curvature = Math.abs(turn);
    samples[i].turn = turn;
  }
  return { samples, length };
}

const built = buildSamples();
export const TRACK_SAMPLES = built.samples;
export const TRACK_LENGTH = built.length;
// The start/finish line sits on the fast run into the eastern loop.
export const START_S = TRACK_LENGTH * 0.2;
// The bridge pass is the centre crossing on the second half of the lap.
export const BRIDGE_S = TRACK_LENGTH * 0.75;

export function sampleAt(s) {
  const wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let lo = 0;
  let hi = TRACK_SAMPLES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (TRACK_SAMPLES[mid].s <= wrapped) lo = mid;
    else hi = mid - 1;
  }
  const a = TRACK_SAMPLES[lo];
  const b = TRACK_SAMPLES[(lo + 1) % TRACK_SAMPLES.length];
  const span = a.segLen || 1;
  const u = Math.min(1, Math.max(0, (wrapped - a.s) / span));
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    angle: a.angle, curvature: a.curvature, turn: a.turn, index: lo, s: wrapped,
  };
}

export function pointAt(s, lane = 0) {
  const c = sampleAt(s);
  return { x: c.x + c.nx * lane, y: c.y + c.ny * lane, angle: c.angle, centre: c };
}

// Nearest centreline point, searched in a window around the last known index
// so the bridge crossing never teleports a car to the other pass.
export function nearestOnTrack(x, y, hintIndex = 0, window = 90) {
  let best = null;
  for (let k = -window; k <= window; k += 1) {
    const i = ((hintIndex + k) % TRACK_SAMPLES.length + TRACK_SAMPLES.length) % TRACK_SAMPLES.length;
    const p = TRACK_SAMPLES[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (!best || d2 < best.d2) best = { index: i, d2, sample: p, dx, dy };
  }
  const p = best.sample;
  const along = best.dx * p.tx + best.dy * p.ty;
  const lane = best.dx * p.nx + best.dy * p.ny;
  return {
    index: best.index,
    s: p.s + along,
    lane,
    distance: Math.sqrt(best.d2),
    sample: p,
  };
}

export function wrapDelta(delta) {
  let d = delta % TRACK_LENGTH;
  if (d > TRACK_LENGTH / 2) d -= TRACK_LENGTH;
  if (d < -TRACK_LENGTH / 2) d += TRACK_LENGTH;
  return d;
}

// Corner severity ahead, used by AI braking and the player's brake boards.
export function maxCurvatureAhead(s, distance) {
  let worst = 0;
  const steps = Math.max(4, Math.floor(distance / 26));
  for (let i = 0; i <= steps; i += 1) {
    const c = sampleAt(s + (distance * i) / steps).curvature;
    if (c > worst) worst = c;
  }
  return worst;
}

export const BOOST_PADS = [0.16, 0.38, 0.63, 0.86].map((f) => ({ s: TRACK_LENGTH * f, lane: 0 }));
export const TIDE_POOLS = [
  { s: TRACK_LENGTH * 0.27, lane: -17, r: 30 },
  { s: TRACK_LENGTH * 0.52, lane: 18, r: 27 },
  { s: TRACK_LENGTH * 0.74, lane: -15, r: 32 },
  { s: TRACK_LENGTH * 0.95, lane: 16, r: 26 },
];
export const BRAKE_BOARDS = [0.2, 0.45, 0.7, 0.92].map((f) => TRACK_LENGTH * f);
