// Rival drivers: each brakes for the corner it can see, hunts for a lane,
// and stays close enough that the field is still fighting on the last lap.
import { pointAt, sampleAt, maxCurvatureAhead, wrapDelta } from './track-spline.js';
import { TOP_SPEED } from './car-physics.js';

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// The speed a corner of this severity allows: hairpins demand real braking.
export function cornerSpeed(curvature, skill) {
  return TOP_SPEED * skill * clamp(1.12 - curvature * 1.28, 0.34, 1);
}

export function driveAi(car, cars, raceTime, dt) {
  const speed = Math.abs(car.speed);
  const lookahead = 74 + speed * 0.52;

  // Choose a lane: drift to the racing line, then dive for a gap to overtake.
  let desiredLane = Math.sin(raceTime * 0.24 + car.aiWobble) * 13;
  let nearestAhead = null;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 6 && gap < 150 && (!nearestAhead || gap < nearestAhead.gap)) {
      nearestAhead = { other, gap };
    }
  }
  if (nearestAhead && nearestAhead.gap < 118) {
    const side = nearestAhead.other.lane > 0 ? -1 : 1;
    desiredLane = clamp(nearestAhead.other.lane + side * 27 * car.aggression, -27, 27);
  }
  car.aiLaneTarget = desiredLane;
  car.aiLane += (desiredLane - car.aiLane) * Math.min(1, dt * 1.6);

  const target = pointAt(car.s + lookahead, car.aiLane);
  const wanted = Math.atan2(target.y - car.y, target.x - car.x);
  const error = angleDelta(wanted, car.angle);
  car.input.steer = clamp(error * 2.4, -1, 1);

  // Rubber-banding is gentle and capped: the pack stays honest but close.
  const leaderProgress = Math.max(...cars.map((c) => c.progress));
  const deficit = clamp((leaderProgress - car.progress) / 2600, 0, 0.045);
  const pace = car.skill + deficit;

  const brakingDistance = 90 + speed * 0.85;
  const severity = maxCurvatureAhead(car.s + 30, brakingDistance);
  const allowed = cornerSpeed(severity, pace);
  const here = sampleAt(car.s).curvature;
  const allowedHere = cornerSpeed(here, pace);

  if (speed > allowed + 26) {
    car.input.gas = 0;
    car.input.brake = clamp((speed - allowed) / 90, 0.35, 1);
  } else if (speed > allowedHere + 44) {
    car.input.gas = 0.25;
    car.input.brake = 0.45;
  } else {
    car.input.gas = 1;
    car.input.brake = 0;
  }
  car.input.handbrake = severity > 0.52 && speed > allowedHere * 1.12 && Math.abs(error) > 0.35;
  car.input.nitro = severity < 0.08 && speed > TOP_SPEED * 0.62 && car.nitro > 0.4
    && wrapDelta(car.s) !== 0 && nearestAhead !== null && nearestAhead.gap < 190;
}
