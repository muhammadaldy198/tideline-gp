// Race state: grid, countdown, laps, positions, gaps and the finish.
// The finish line means something: crossing it on lap three ends your race.
import { START_S, TOTAL_LAPS, TRACK_LENGTH, pointAt } from './track-spline.js';
import { RACER_ROSTER, makeRacer } from './racers.js';
import { stepCar, resolveContacts } from './car-physics.js';
import { driveAi } from './ai-drivers.js';

export function gridSlotPosition(slot) {
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  const s = START_S - 54 - row * 58;
  const lane = column === 0 ? -17 : 17;
  const point = pointAt(s, lane);
  return { ...point, s, lane };
}

export function createRace(mode = 'menu') {
  const cars = RACER_ROSTER.map((spec, slot) => {
    const car = makeRacer(spec, slot);
    const grid = gridSlotPosition(slot);
    car.x = grid.x;
    car.y = grid.y;
    car.angle = grid.angle;
    car.s = grid.s;
    car.lane = grid.lane;
    car.trackIndex = grid.centre.index;
    car.progress = grid.s - START_S;
    car.aiLane = grid.lane;
    return car;
  });
  return {
    mode, // menu | countdown | racing | finished
    cars,
    player: cars[0],
    time: 0,
    countdown: 3.6,
    cameraMode: 'circuit', // circuit shows the whole figure-eight; chase zooms in
    message: '',
    messageUntil: 0,
    events: [],
    particles: [],
    shake: 0,
    seed: 7,
  };
}

export function startCountdown(race) {
  const fresh = createRace('countdown');
  race.cars = fresh.cars;
  race.player = fresh.player;
  race.time = 0;
  race.countdown = 3.6;
  race.mode = 'countdown';
  race.message = '';
  race.particles = [];
}

function updateLaps(race, car) {
  const lapsDone = Math.floor(car.progress / TRACK_LENGTH);
  const lap = Math.min(TOTAL_LAPS, lapsDone + 1);
  if (lap > car.lap && !car.finished) {
    const lapTime = race.time - car.lapStart;
    car.lastLap = lapTime;
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = race.time;
    car.lap = lap;
    if (car.isPlayer) {
      race.message = lap === TOTAL_LAPS ? 'FINAL LAP' : `LAP ${lap} / ${TOTAL_LAPS}`;
      race.messageUntil = race.time + 2.2;
    }
  }
  if (!car.finished && car.progress >= TOTAL_LAPS * TRACK_LENGTH) {
    car.finished = true;
    car.finishTime = race.time;
    car.lap = TOTAL_LAPS;
    if (car.isPlayer) {
      race.mode = 'finished';
      race.message = 'FINISH';
      race.messageUntil = race.time + 99;
    }
  }
}

export function updatePositions(race) {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((car, i) => { car.position = i + 1; });
  return sorted;
}

export function gapToLeader(race, car) {
  const leader = race.cars.reduce((best, c) => (c.progress > best.progress ? c : best), race.cars[0]);
  return Math.max(0, leader.progress - car.progress);
}

export function stepRace(race, dt, playerInput) {
  race.events = [];
  if (race.mode === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.mode = 'racing';
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
      race.message = 'GO!';
      race.messageUntil = 1.1;
      race.events.push({ type: 'go' });
    }
    return;
  }
  if (race.mode === 'menu') {
    // Attract mode: the whole field races itself behind the title.
    race.time += dt;
    for (const car of race.cars) {
      driveAi(car, race.cars, race.time, dt);
      stepCar(car, dt, race.events);
    }
    resolveContacts(race.cars, race.events);
    updatePositions(race);
    return;
  }
  if (race.mode !== 'racing' && race.mode !== 'finished') return;
  race.time += dt;
  for (const car of race.cars) {
    if (car.isPlayer && race.mode === 'racing') car.input = playerInput;
    else driveAi(car, race.cars, race.time, dt);
    stepCar(car, dt, race.events);
    updateLaps(race, car);
  }
  resolveContacts(race.cars, race.events);
  updatePositions(race);
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}
