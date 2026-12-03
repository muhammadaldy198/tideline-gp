// Tideline GP entry point: game loop, cameras, screens and screenshot staging.
import { WORLD, TRACK_LENGTH, START_S, BRIDGE_S, pointAt, sampleAt } from './track-spline.js';
import { createRace, startCountdown, stepRace, updatePositions } from './race-state.js';
import { drawWorld, drawBridgeDeck, isOnBridge } from './render-world.js';
import { drawCar, drawNamePlate, spawnParticles, stepAndDrawParticles } from './render-cars.js';
import { drawHud } from './render-hud.js';
import { installInput, readPlayerInput, clearHeldKeys } from './input-controls.js';
import { unlockAudio, updateEngine, beep, fanfare, toggleMute } from './audio-synth.js';
import { TOP_SPEED } from './car-physics.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const race = createRace('menu');
let lastTimestamp = performance.now();
let lastCountdownStage = 4;
let paused = false;
const shotMode = new URLSearchParams(window.location.search).get('shot');

function placeCar(car, progress, lane, speed) {
  car.progress = progress;
  car.s = START_S + progress;
  const point = pointAt(car.s, lane);
  car.x = point.x;
  car.y = point.y;
  car.angle = point.angle;
  car.lane = lane;
  car.trackIndex = point.centre.index;
  car.vx = Math.cos(point.angle) * speed;
  car.vy = Math.sin(point.angle) * speed;
  car.speed = speed;
  car.lap = Math.min(3, Math.floor(progress / TRACK_LENGTH) + 1);
}

function stageCoverShot() {
  race.mode = 'racing';
  race.time = 24.6;
  const base = TRACK_LENGTH + (BRIDGE_S - START_S);
  const offsets = [0, 118, 56, -92, -210, -348, -520, -700];
  const lanes = [-6, 10, -16, 14, -10, 16, -14, 8];
  race.cars.forEach((car, i) => {
    placeCar(car, base + offsets[i], lanes[i], 318 - i * 9);
    car.lapStart = race.time - 10.4;
  });
  race.player.nitro = 0.72;
  race.player.boosting = 0.9;
  race.player.bestLap = 14.1;
  race.player.lastLap = 14.1;
  updatePositions(race);
}

function stageStartShot() {
  race.mode = 'countdown';
  race.countdown = 2.35;
  race.time = 0;
  updatePositions(race);
}

function stageDriftShot() {
  race.mode = 'racing';
  race.cameraMode = 'chase';
  race.time = 36.8;
  const base = TRACK_LENGTH * 2 + (TRACK_LENGTH * 0.485 - START_S);
  const offsets = [0, 168, -138, -286, -470, -680, -920, -1180];
  const lanes = [8, -14, 16, -8, 12, -16, 6, -10];
  race.cars.forEach((car, i) => {
    placeCar(car, base + offsets[i], lanes[i], 238 - i * 7);
    car.lapStart = race.time - 8.6;
  });
  const player = race.player;
  player.angle += 0.4; // mid-drift yaw through the western hairpin
  player.drift = 0.92;
  player.smoke = 1;
  player.steerVis = -0.9;
  player.nitro = 0.46;
  player.bestLap = 13.9;
  player.lastLap = 14.2;
  const velMag = Math.hypot(player.vx, player.vy) || 1;
  for (let i = 0; i < 26; i += 1) {
    race.particles.push({
      x: player.x - (player.vx / velMag) * (16 + i * 3.2) + Math.sin(i * 2.7) * 7,
      y: player.y - (player.vy / velMag) * (16 + i * 3.2) + Math.cos(i * 2.3) * 7,
      vx: 0, vy: 0, life: 0.62, maxLife: 0.8, size: 6 + i * 0.45, colour: '235,240,245',
    });
  }
  race.message = 'FINAL LAP';
  race.messageUntil = race.time + 9;
  updatePositions(race);
}

function stageFinishShot() {
  race.mode = 'finished';
  race.time = 43.8;
  const offsets = [26, -34, -96, -210, -380, -590, -840, -1120];
  const lanes = [-4, 14, -16, 8, -12, 16, -8, 10];
  race.cars.forEach((car, i) => {
    placeCar(car, TRACK_LENGTH * 3 + offsets[i], lanes[i], 286 - i * 12);
    car.lap = 3;
    car.lapStart = race.time - 14.0;
    if (i < 3) {
      car.finished = i === 0;
      car.finishTime = i === 0 ? 43.8 : null;
    }
  });
  race.player.bestLap = 13.8;
  race.player.lastLap = 14.0;
  race.message = 'FINISH';
  race.messageUntil = race.time + 99;
  updatePositions(race);
}

function stageShot(mode) {
  if (mode === 'cover') stageCoverShot();
  else if (mode === 'start') stageStartShot();
  else if (mode === 'drift') stageDriftShot();
  else if (mode === 'finish') stageFinishShot();
}

function cameraTransform() {
  if (race.cameraMode === 'chase') {
    const scale = 1.5;
    const cx = Math.min(WORLD.width - 330, Math.max(330, race.player.x));
    const cy = Math.min(WORLD.height - 200, Math.max(200, race.player.y));
    return { scale, offsetX: canvas.width / 2 - cx * scale, offsetY: canvas.height / 2 - cy * scale };
  }
  const scale = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
  return {
    scale,
    offsetX: (canvas.width - WORLD.width * scale) / 2,
    offsetY: (canvas.height - WORLD.height * scale) / 2,
  };
}

function render(time, dt) {
  const cam = cameraTransform();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07182b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const shakeX = race.shake > 0 ? (Math.random() - 0.5) * race.shake : 0;
  const shakeY = race.shake > 0 ? (Math.random() - 0.5) * race.shake : 0;
  race.shake = Math.max(0, race.shake - dt * 16);
  ctx.setTransform(cam.scale, 0, 0, cam.scale, cam.offsetX + shakeX, cam.offsetY + shakeY);
  drawWorld(ctx, time);
  const showPlates = race.cameraMode === 'chase';
  for (const car of race.cars) {
    if (!isOnBridge(car)) drawCar(ctx, car, time, false);
  }
  drawBridgeDeck(ctx);
  for (const car of race.cars) {
    if (isOnBridge(car)) drawCar(ctx, car, time, false);
  }
  for (const car of race.cars) {
    if (showPlates || car.isPlayer) drawNamePlate(ctx, car);
  }
  stepAndDrawParticles(ctx, race, shotMode ? 0 : dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawHud(ctx, race);
  return cam;
}

function handleEvents() {
  for (const event of race.events) {
    spawnParticles(race, event);
    if (event.type === 'go') beep(true);
    if (event.type === 'boost-pad' && event.car.isPlayer) {
      race.message = 'BOOST PAD +NITRO';
      race.messageUntil = race.time + 1.4;
    }
  }
  if (race.mode === 'finished' && !race.fanfarePlayed) {
    race.fanfarePlayed = true;
    fanfare();
  }
}

function frame(timestamp) {
  const dt = Math.min(0.033, Math.max(0.001, (timestamp - lastTimestamp) / 1000));
  lastTimestamp = timestamp;
  if (!shotMode && !paused) {
    const cam = cameraTransform();
    const playerScreen = {
      x: race.player.x * cam.scale + cam.offsetX,
      y: race.player.y * cam.scale + cam.offsetY,
    };
    const input = readPlayerInput(playerScreen, race.player.angle);
    const subSteps = 2;
    for (let i = 0; i < subSteps; i += 1) stepRace(race, dt / subSteps, input);
    handleEvents();
    if (race.mode === 'countdown') {
      const stage = Math.ceil(race.countdown);
      if (stage !== lastCountdownStage && stage >= 1 && stage <= 3) beep(false);
      lastCountdownStage = stage;
    }
    updateEngine(Math.abs(race.player.speed) / TOP_SPEED, race.player.drift, race.player.boosting);
  }
  render(shotMode ? 12.35 : timestamp / 1000, dt);
  requestAnimationFrame(frame);
}

function startRace() {
  unlockAudio();
  race.fanfarePlayed = false;
  lastCountdownStage = 4;
  clearHeldKeys();
  startCountdown(race);
}

installInput(canvas, (action) => {
  unlockAudio();
  if (shotMode) return;
  if (action === 'enter' || (action === 'pointer' && (race.mode === 'menu' || race.mode === 'finished'))) {
    if (race.mode === 'menu' || race.mode === 'finished' || race.mode === 'racing') startRace();
  }
  if (action === 'c') race.cameraMode = race.cameraMode === 'circuit' ? 'chase' : 'circuit';
  if (action === 'r') startRace();
  if (action === 'm') toggleMute();
  if (action === 'p') paused = !paused;
});

if (shotMode) stageShot(shotMode);
window.__tideline = { race, sampleAt, startRace };
requestAnimationFrame(frame);
