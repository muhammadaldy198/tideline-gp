// HUD and screens. Panels live in the sea margins so the interface stays
// off the road; lap, position and speed read at contact-sheet size.
import { TOTAL_LAPS } from './track-spline.js';
import { formatTime, gapToLeader, updatePositions } from './race-state.js';
import { speedKmh } from './car-physics.js';

const VIEW = { width: 1280, height: 720 };

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(7,26,44,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour = '#ffffff', align = 'left', weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, race) {
  const player = race.player;
  // Title block, top-left over open water.
  panel(ctx, 16, 14, 318, 74);
  text(ctx, 'TIDELINE GP', 34, 40, 31, '#ffd23f', 'left', 900);
  text(ctx, '3 LAPS · 8 RACERS · ONE DROWNED CIRCUIT', 34, 68, 12.5, '#bfe3ff', 'left', 700);
  // Lap and position, top-centre.
  panel(ctx, 472, 14, 336, 74);
  text(ctx, `LAP ${player.lap}/${TOTAL_LAPS}`, 556, 52, 34, '#ffffff', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(638, 28, 2, 46);
  text(ctx, `POS ${player.position}/8`, 724, 52, 34, player.position <= 3 ? '#7bf1a8' : '#ffffff', 'center', 900);
  // Race clock, top-right.
  panel(ctx, 1006, 14, 258, 74);
  text(ctx, formatTime(race.time), 1135, 40, 30, '#ffffff', 'center', 900);
  text(ctx, `BEST ${formatTime(player.bestLap)}   LAST ${formatTime(player.lastLap)}`, 1135, 68, 12.5, '#bfe3ff', 'center', 700);

  drawLeaderboard(ctx, race);
  drawSpeedometer(ctx, race);
  drawControlsHint(ctx, race);

  if (race.message && race.time < race.messageUntil && race.mode !== 'finished') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    text(ctx, race.message, VIEW.width / 2, 150, 58, '#ffd23f', 'center', 900);
    ctx.restore();
  }
  if (race.mode === 'countdown') drawCountdown(ctx, race);
  if (race.mode === 'menu') drawMenu(ctx, race);
  if (race.mode === 'finished') drawFinish(ctx, race);
}

function drawLeaderboard(ctx, race) {
  const sorted = updatePositions(race);
  const x = 16;
  const y = 452;
  panel(ctx, x, y, 186, 252, 0.78);
  text(ctx, 'STANDINGS', x + 16, y + 22, 13, '#ffd23f', 'left', 900);
  sorted.forEach((car, i) => {
    const rowY = y + 48 + i * 25;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.20)';
      ctx.beginPath();
      ctx.roundRect(x + 8, rowY - 11, 170, 22, 6);
      ctx.fill();
    }
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.roundRect(x + 14, rowY - 6, 18, 12, 3);
    ctx.fill();
    text(ctx, `${i + 1}`, x + 44, rowY, 14, '#ffffff', 'center', 900);
    text(ctx, car.name, x + 58, rowY, 14, car.isPlayer ? '#ffd23f' : '#ffffff', 'left', 800);
    const gap = i === 0 ? 'LEADER' : `+${Math.round(gapToLeader(race, car) / 9)}m`;
    text(ctx, car.finished ? formatTime(car.finishTime) : gap, x + 174, rowY, 12, '#bfe3ff', 'right', 700);
  });
}

function drawSpeedometer(ctx, race) {
  const player = race.player;
  const kmh = speedKmh(player);
  const x = 1046;
  const y = 552;
  panel(ctx, x, y, 218, 154, 0.82);
  // Arc gauge.
  const cx = x + 109;
  const cy = y + 86;
  const radius = 66;
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI * 0.82, Math.PI * 2.18);
  ctx.stroke();
  const ratio = Math.min(1, kmh / 300);
  ctx.strokeStyle = player.boosting > 0.2 ? '#40e0ff' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI * 0.82, Math.PI * (0.82 + 1.36 * ratio));
  ctx.stroke();
  text(ctx, String(kmh), cx, cy - 8, 52, '#ffffff', 'center', 900);
  text(ctx, 'km/h', cx, cy + 26, 14, '#bfe3ff', 'center', 700);
  // Nitro bar.
  text(ctx, 'NITRO', x + 18, y + 138, 11, '#40e0ff', 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 66, y + 132, 136, 11, 5);
  ctx.fill();
  ctx.fillStyle = '#40e0ff';
  ctx.beginPath();
  ctx.roundRect(x + 66, y + 132, 136 * player.nitro, 11, 5);
  ctx.fill();
  if (player.drift > 0.45) text(ctx, 'DRIFT!', x + 182, y + 24, 16, '#ffd23f', 'center', 900);
}

function drawControlsHint(ctx, race) {
  if (race.mode === 'menu' || race.mode === 'finished') return;
  panel(ctx, 420, 668, 440, 38, 0.66);
  text(ctx, 'WASD / ARROWS drive · SPACE drift · SHIFT nitro · C camera · R restart', 640, 688, 13, '#e8f4ff', 'center', 700);
}

function drawCountdown(ctx, race) {
  const stage = Math.ceil(race.countdown);
  const lit = 4 - Math.min(3, stage);
  panel(ctx, 520, 112, 240, 86, 0.85);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < lit ? '#ff2e3e' : 'rgba(255,255,255,0.18)';
    ctx.shadowColor = i < lit ? '#ff2e3e' : 'transparent';
    ctx.shadowBlur = i < lit ? 16 : 0;
    ctx.beginPath();
    ctx.arc(585 + i * 55, 140, 19, 0, 6.29);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  text(ctx, stage > 0 ? String(stage) : 'GO!', 640, 182, 30, '#ffffff', 'center', 900);
}

function drawMenu(ctx, race) {
  panel(ctx, 356, 520, 568, 178, 0.88);
  text(ctx, 'Race the figure-eight causeway before the tide takes it back.', 640, 552, 17, '#ffffff', 'center', 700);
  text(ctx, 'Brake for the hairpins, drift to fill nitro, cross the bridge flat out.', 640, 578, 15, '#bfe3ff', 'center', 600);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.roundRect(520, 600, 240, 52, 14);
  ctx.fill();
  text(ctx, '▶  START RACE', 640, 627, 22, '#14213d', 'center', 900);
  text(ctx, 'ENTER or click · WASD drive · SPACE drift · SHIFT nitro', 640, 676, 13, '#bfe3ff', 'center', 700);
  void race;
}

function drawFinish(ctx, race) {
  const sorted = updatePositions(race);
  const player = race.player;
  panel(ctx, 390, 128, 500, 464, 0.92);
  text(ctx, '🏁 FINISH', 640, 172, 44, '#ffd23f', 'center', 900);
  const verdict = player.position === 1
    ? 'You beat the tide and the whole field.'
    : player.position <= 3
      ? 'On the podium at Tideline Harbour.'
      : 'The causeway keeps its secrets — race again.';
  text(ctx, `YOU FINISHED P${player.position} OF 8`, 640, 214, 24, '#ffffff', 'center', 900);
  text(ctx, verdict, 640, 244, 15, '#bfe3ff', 'center', 600);
  sorted.forEach((car, i) => {
    const rowY = 282 + i * 30;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.20)';
      ctx.beginPath();
      ctx.roundRect(430, rowY - 13, 420, 26, 7);
      ctx.fill();
    }
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.roundRect(446, rowY - 7, 22, 14, 3);
    ctx.fill();
    text(ctx, `${i + 1}.  ${car.name}`, 480, rowY, 17, car.isPlayer ? '#ffd23f' : '#ffffff', 'left', 800);
    text(ctx, car.finished ? formatTime(car.finishTime) : `LAP ${car.lap}/${TOTAL_LAPS}`, 834, rowY, 15, '#bfe3ff', 'right', 700);
  });
  text(ctx, `BEST LAP ${formatTime(player.bestLap)} · PRESS ENTER TO RACE AGAIN`, 640, 548, 14, '#ffd23f', 'center', 800);
}
