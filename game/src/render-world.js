// Rendering the drowned circuit: sea, causeway, bridge, harbour and lights.
// Everything is drawn from the same spline the physics drives on.
import {
  WORLD, TRACK_SAMPLES, TRACK_HALF_WIDTH, TRACK_LENGTH, START_S, BRIDGE_S,
  BOOST_PADS, TIDE_POOLS, BRAKE_BOARDS, sampleAt, pointAt, wrapDelta,
} from './track-spline.js';

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function distanceToTrack(x, y) {
  let best = Infinity;
  for (let i = 0; i < TRACK_SAMPLES.length; i += 6) {
    const p = TRACK_SAMPLES[i];
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best) best = d;
  }
  return best;
}

const rng = seededRandom(20261203);
const TREES = [];
const ROCKS = [];
const BUOYS = [];
const BOATS = [
  { x: 180, y: 150, angle: 0.5, hull: '#e63946' },
  { x: 1390, y: 128, angle: -0.4, hull: '#2ec4b6' },
  { x: 760, y: 905, angle: 0.15, hull: '#f4a261' },
  { x: 1470, y: 880, angle: 2.6, hull: '#e9c46a' },
];
for (let i = 0; i < 900 && TREES.length < 86; i += 1) {
  const x = 60 + rng() * (WORLD.width - 120);
  const y = 90 + rng() * (WORLD.height - 150);
  const d = distanceToTrack(x, y);
  if (d > TRACK_HALF_WIDTH + 26 && d < TRACK_HALF_WIDTH + 92) {
    TREES.push({ x, y, r: 11 + rng() * 13, tone: rng() });
  }
}
for (let i = 0; i < 500 && ROCKS.length < 42; i += 1) {
  const x = 40 + rng() * (WORLD.width - 80);
  const y = 70 + rng() * (WORLD.height - 110);
  const d = distanceToTrack(x, y);
  if (d > TRACK_HALF_WIDTH + 58 && d < TRACK_HALF_WIDTH + 130) ROCKS.push({ x, y, r: 6 + rng() * 12, a: rng() * 6.28 });
}
for (let i = 0; i < 26; i += 1) {
  const x = 50 + rng() * (WORLD.width - 100);
  const y = 60 + rng() * (WORLD.height - 100);
  if (distanceToTrack(x, y) > TRACK_HALF_WIDTH + 105) BUOYS.push({ x, y, phase: rng() * 6.28 });
}

function traceCentreline(ctx, offset = 0, step = 3) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES.length; i += step) {
    const p = TRACK_SAMPLES[i % TRACK_SAMPLES.length];
    const x = p.x + p.nx * offset;
    const y = p.y + p.ny * offset;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function fillRibbon(ctx, halfWidth, fill) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES.length; i += 3) {
    const p = TRACK_SAMPLES[i % TRACK_SAMPLES.length];
    const x = p.x + p.nx * halfWidth;
    const y = p.y + p.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = TRACK_SAMPLES.length; i >= 0; i -= 3) {
    const p = TRACK_SAMPLES[i % TRACK_SAMPLES.length];
    ctx.lineTo(p.x - p.nx * halfWidth, p.y - p.ny * halfWidth);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSea(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, '#1d6f8e');
  gradient.addColorStop(0.45, '#155e7d');
  gradient.addColorStop(1, '#0b3d5c');
  ctx.fillStyle = gradient;
  ctx.fillRect(-500, -500, WORLD.width + 1000, WORLD.height + 1000);
  // Dusk light path on the water.
  const glow = ctx.createRadialGradient(1240, 90, 40, 1240, 90, 760);
  glow.addColorStop(0, 'rgba(255,183,94,0.42)');
  glow.addColorStop(1, 'rgba(255,183,94,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-500, -500, WORLD.width + 1000, WORLD.height + 1000);
  ctx.strokeStyle = 'rgba(190,235,255,0.20)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 17; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const x = 40 + col * 138 + ((row * 53) % 70) + Math.sin(time * 0.7 + row + col) * 7;
      const y = 52 + row * 58;
      if (distanceToTrack(x, y) < TRACK_HALF_WIDTH + 66) continue;
      ctx.beginPath();
      ctx.arc(x, y, 17, Math.PI * 1.12, Math.PI * 1.72);
      ctx.stroke();
    }
  }
  for (const buoy of BUOYS) {
    const bob = Math.sin(time * 1.7 + buoy.phase) * 2.4;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(buoy.x + 3, buoy.y + 5 + bob, 9, 4, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff5964';
    ctx.beginPath(); ctx.arc(buoy.x, buoy.y + bob, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(buoy.x - 6, buoy.y + bob - 2, 12, 4);
  }
  for (const boat of BOATS) drawBoat(ctx, boat, time);
}

function drawBoat(ctx, boat, time) {
  ctx.save();
  ctx.translate(boat.x, boat.y + Math.sin(time + boat.x) * 2);
  ctx.rotate(boat.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(4, 7, 42, 13, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = boat.hull;
  ctx.beginPath();
  ctx.moveTo(-42, 0); ctx.lineTo(-24, -13); ctx.lineTo(30, -11); ctx.lineTo(46, 0); ctx.lineTo(30, 12); ctx.lineTo(-24, 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8f4e8';
  ctx.fillRect(-16, -8, 30, 16);
  ctx.strokeStyle = '#5b3a29'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -38); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.moveTo(4, -37); ctx.lineTo(4, -4); ctx.lineTo(30, -4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCauseway(ctx) {
  // Sand, grass verge, then asphalt: the island is the track's own ribbon.
  ctx.lineJoin = 'round';
  traceCentreline(ctx);
  ctx.strokeStyle = '#e8d29a';
  ctx.lineWidth = (TRACK_HALF_WIDTH + 42) * 2;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = '#3f9e57';
  ctx.lineWidth = (TRACK_HALF_WIDTH + 24) * 2;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = '#2f8a4b';
  ctx.lineWidth = (TRACK_HALF_WIDTH + 13) * 2;
  ctx.stroke();
  // Lighthouse island inside the eastern loop.
  ctx.fillStyle = '#e8d29a';
  ctx.beginPath(); ctx.ellipse(1150, 472, 92, 66, -0.35, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#46a35e';
  ctx.beginPath(); ctx.ellipse(1150, 472, 78, 54, -0.35, 0, 6.29); ctx.fill();
}

function drawAsphalt(ctx) {
  fillRibbon(ctx, TRACK_HALF_WIDTH, '#333a45');
  fillRibbon(ctx, TRACK_HALF_WIDTH - 5, '#3b434f');
  // Kerbs: alternating red and white dashes on both edges.
  for (const side of [-1, 1]) {
    for (const [colour, dashOffset] of [['#e63946', 0], ['#f8f9fa', 26]]) {
      traceCentreline(ctx, side * (TRACK_HALF_WIDTH - 2));
      ctx.strokeStyle = colour;
      ctx.lineWidth = 7;
      ctx.setLineDash([26, 26]);
      ctx.lineDashOffset = dashOffset;
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // Centre dashes.
  traceCentreline(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([30, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Worn racing line through the corners.
  traceCentreline(ctx, 4);
  ctx.strokeStyle = 'rgba(18,22,28,0.20)';
  ctx.lineWidth = 26;
  ctx.stroke();
}

function drawStartFinish(ctx) {
  const c = sampleAt(START_S);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  // Checkered finish band across the full road.
  const rows = 3;
  const cols = 10;
  const cellW = 9;
  const cellH = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let col = 0; col < cols; col += 1) {
      ctx.fillStyle = (r + col) % 2 ? '#11151c' : '#ffffff';
      ctx.fillRect(-(rows * cellW) / 2 + r * cellW, -TRACK_HALF_WIDTH + col * cellH, cellW, cellH);
    }
  }
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.5;
  for (let row = 0; row < 4; row += 1) {
    for (const lane of [-17, 17]) {
      ctx.strokeRect(-54 - row * 58 - 24, lane - 13, 48, 26);
    }
  }
  ctx.restore();
  drawGantry(ctx);
}

function drawGantry(ctx) {
  // Offset past the line so the checkered finish band stays visible.
  const c = sampleAt(START_S + 54);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-8, -TRACK_HALF_WIDTH - 34, 22, (TRACK_HALF_WIDTH + 34) * 2);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1b2a3a';
    ctx.fillRect(-5, side * (TRACK_HALF_WIDTH + 18) - 6, 10, 12);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-5, side * (TRACK_HALF_WIDTH + 18) - 6, 10, 3);
  }
  ctx.fillStyle = '#10243a';
  ctx.fillRect(-13, -TRACK_HALF_WIDTH - 16, 26, (TRACK_HALF_WIDTH + 16) * 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(-13, -TRACK_HALF_WIDTH - 16, 4, (TRACK_HALF_WIDTH + 16) * 2);
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIDELINE GP', 0, 2);
  ctx.restore();
  ctx.restore();
}

function drawPadsAndPools(ctx, time) {
  for (const pad of BOOST_PADS) {
    const c = sampleAt(pad.s);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    for (let i = 0; i < 3; i += 1) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 6 - i * 0.9);
      ctx.fillStyle = `rgba(64,224,255,${0.35 + pulse * 0.5})`;
      ctx.beginPath();
      ctx.moveTo(-26 + i * 22, -24);
      ctx.lineTo(-6 + i * 22, 0);
      ctx.lineTo(-26 + i * 22, 24);
      ctx.lineTo(-18 + i * 22, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  for (const pool of TIDE_POOLS) {
    const p = pointAt(pool.s, pool.lane);
    ctx.fillStyle = 'rgba(84,190,230,0.72)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, pool.r, pool.r * 0.55, p.angle, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, pool.r * 0.62, pool.r * 0.32, p.angle, 0.4, 2.6); ctx.stroke();
  }
  for (const s of BRAKE_BOARDS) {
    const p = pointAt(s, TRACK_HALF_WIDTH + 17);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(-13, -10, 26, 20);
    ctx.fillStyle = '#e63946';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 1);
    ctx.restore();
  }
}

function drawScenery(ctx, time) {
  for (const rock of ROCKS) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.a);
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(3, 5, rock.r, rock.r * 0.55, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7d8791';
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.4); ctx.lineTo(-rock.r * 0.3, -rock.r * 0.8);
    ctx.lineTo(rock.r * 0.7, -rock.r * 0.5); ctx.lineTo(rock.r, rock.r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9aa5ae';
    ctx.beginPath();
    ctx.moveTo(-rock.r * 0.3, -rock.r * 0.8); ctx.lineTo(rock.r * 0.7, -rock.r * 0.5); ctx.lineTo(0, rock.r * 0.1);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const tree of TREES) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(tree.x + 5, tree.y + 7, tree.r, tree.r * 0.6, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = tree.tone > 0.5 ? '#1f7a44' : '#2b8a4e';
    ctx.beginPath(); ctx.arc(tree.x, tree.y, tree.r, 0, 6.29); ctx.fill();
    ctx.fillStyle = tree.tone > 0.5 ? '#35a35c' : '#43b968';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.3, tree.r * 0.62, 0, 6.29); ctx.fill();
  }
  drawLighthouse(ctx, time);
  drawGrandstand(ctx);
  drawTyreStacks(ctx);
}

function drawLighthouse(ctx, time) {
  const x = 1150;
  const y = 472;
  const beamAngle = time * 0.45;
  const beam = ctx.createRadialGradient(x, y - 34, 4, x, y - 34, 330);
  beam.addColorStop(0, 'rgba(255,240,170,0.34)');
  beam.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x, y - 34);
  ctx.arc(x, y - 34, 330, beamAngle - 0.16, beamAngle + 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 16, 30, 12, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 ? '#f8f9fa' : '#e63946';
    const w = 30 - i * 3.4;
    ctx.fillRect(x - w / 2, y + 12 - (i + 1) * 15, w, 15);
  }
  ctx.fillStyle = '#14213d';
  ctx.fillRect(x - 11, y - 62, 22, 16);
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath(); ctx.arc(x, y - 54, 6.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#14213d';
  ctx.beginPath(); ctx.moveTo(x - 14, y - 62); ctx.lineTo(x, y - 76); ctx.lineTo(x + 14, y - 62); ctx.closePath(); ctx.fill();
}

function drawGrandstand(ctx) {
  const p = pointAt(START_S + 40, -(TRACK_HALF_WIDTH + 78));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle + (Math.cos(p.angle) < 0 ? Math.PI : 0));
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-104, -24, 220, 62);
  ctx.fillStyle = '#24425f';
  ctx.fillRect(-110, -32, 220, 58);
  const crowd = seededRandom(99);
  const colours = ['#ffd23f', '#e63946', '#2ec4b6', '#f8f9fa', '#f4842c', '#4cc9f0'];
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 34; i += 1) {
      ctx.fillStyle = colours[Math.floor(crowd() * colours.length)];
      ctx.beginPath();
      ctx.arc(-100 + i * 6.1 + crowd() * 2, -22 + row * 12, 2.5, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#10243a';
  ctx.fillRect(-116, -42, 232, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIDELINE HARBOUR', 0, -33);
  ctx.restore();
}

function drawTyreStacks(ctx) {
  const spots = [0.005, 0.495, 0.9, 0.45];
  for (const f of spots) {
    for (const side of [-1, 1]) {
      const p = pointAt(f * TRACK_LENGTH, side * (TRACK_HALF_WIDTH + 16));
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = i % 2 ? '#f8f9fa' : '#e63946';
        ctx.beginPath(); ctx.arc(p.x + i * 13 - 13, p.y, 8, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#22262e';
        ctx.beginPath(); ctx.arc(p.x + i * 13 - 13, p.y, 3.6, 0, 6.29); ctx.fill();
      }
    }
  }
}

// The bridge deck, drawn after the cars passing underneath it.
export function drawBridgeDeck(ctx) {
  const half = 185;
  const steps = 26;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [offsetY, colour, width] of [[16, 'rgba(4,24,40,0.42)', TRACK_HALF_WIDTH * 2 + 22], [0, '#2e3742', TRACK_HALF_WIDTH * 2 + 14]]) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const c = sampleAt(BRIDGE_S - half + (2 * half * i) / steps);
      if (i === 0) ctx.moveTo(c.x, c.y + offsetY);
      else ctx.lineTo(c.x, c.y + offsetY);
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const c = sampleAt(BRIDGE_S - half + (2 * half * i) / steps);
    if (i === 0) ctx.moveTo(c.x, c.y);
    else ctx.lineTo(c.x, c.y);
  }
  ctx.strokeStyle = '#414b58';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 4;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const c = sampleAt(BRIDGE_S - half + (2 * half * i) / steps);
      const x = c.x + c.nx * side * (TRACK_HALF_WIDTH + 4);
      const y = c.y + c.ny * side * (TRACK_HALF_WIDTH + 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(16,36,58,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 18]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function isOnBridge(car) {
  return Math.abs(wrapDelta(car.s - BRIDGE_S)) < 185;
}

export function drawWorld(ctx, time) {
  drawSea(ctx, time);
  drawCauseway(ctx);
  drawAsphalt(ctx);
  drawPadsAndPools(ctx, time);
  drawStartFinish(ctx);
  drawScenery(ctx, time);
}
