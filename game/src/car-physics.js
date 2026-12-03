// Arcade car physics: velocity-vector grip model, so braking early, drifting
// the hairpins and feathering the throttle all read in the car's motion.
import { TRACK_HALF_WIDTH, nearestOnTrack, wrapDelta, BOOST_PADS, TIDE_POOLS, pointAt } from './track-spline.js';

export const TOP_SPEED = 392; // world units per second, shown as ~238 km/h
const ENGINE = 300;
const BRAKE_FORCE = 430;
const REVERSE_TOP = 92;

export function speedKmh(car) {
  return Math.round(Math.hypot(car.vx, car.vy) * 0.607);
}

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

export function stepCar(car, dt, events) {
  const input = car.input;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const rightX = -forwardY;
  const rightY = forwardX;
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = car.vx * rightX + car.vy * rightY;

  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const sDelta = wrapDelta(near.s - car.s);
  if (Math.abs(sDelta) < 220) car.progress += sDelta;
  car.s = near.s;
  car.lane = near.lane;
  car.offTrack = Math.abs(near.lane) > TRACK_HALF_WIDTH;

  const surfaceGrip = car.offTrack ? 4.6 : 8.8;
  const grip = input.handbrake ? 2.1 : surfaceGrip;
  lateralSpeed *= Math.exp(-grip * dt);
  car.drift = clamp(Math.abs(lateralSpeed) / 130, 0, 1);
  car.smoke = car.drift > 0.32 && Math.abs(forwardSpeed) > 120 ? Math.min(1, car.smoke + dt * 5) : Math.max(0, car.smoke - dt * 3);

  const speedRatio = clamp(Math.abs(forwardSpeed) / TOP_SPEED, 0, 1);
  const steerAuthority = 2.55 * (1 - speedRatio * 0.38) * (input.handbrake ? 1.35 : 1);
  const steerDirection = forwardSpeed < -4 ? -1 : 1;
  car.angle += input.steer * steerAuthority * steerDirection * dt * clamp(Math.abs(forwardSpeed) / 70, 0, 1);
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 12);

  const wantBoost = input.nitro && car.nitro > 0.01 && input.gas > 0;
  car.boosting = wantBoost ? Math.min(1, car.boosting + dt * 6) : Math.max(0, car.boosting - dt * 5);
  if (wantBoost) car.nitro = Math.max(0, car.nitro - dt * 0.34);
  else if (car.drift > 0.45) car.nitro = Math.min(1, car.nitro + dt * 0.11); // drifting refills nitro

  const topSpeed = TOP_SPEED * (car.offTrack ? 0.52 : 1) * (1 + car.boosting * 0.34);
  if (input.gas > 0) {
    const falloff = clamp(1 - forwardSpeed / (topSpeed * 1.12), 0.06, 1);
    forwardSpeed += ENGINE * input.gas * falloff * dt * (1 + car.boosting * 0.9);
  }
  if (input.brake > 0) {
    if (forwardSpeed > 12) forwardSpeed -= BRAKE_FORCE * input.brake * dt;
    else forwardSpeed = Math.max(-REVERSE_TOP, forwardSpeed - ENGINE * 0.55 * input.brake * dt);
  }
  if (input.handbrake) forwardSpeed *= Math.exp(-0.85 * dt);
  const drag = car.offTrack ? 0.62 : 0.16;
  forwardSpeed *= Math.exp(-drag * dt * (0.35 + speedRatio));

  // Soft harbour wall: the causeway edge pushes a car back onto the road.
  if (Math.abs(near.lane) > TRACK_HALF_WIDTH + 34) {
    const push = (Math.abs(near.lane) - (TRACK_HALF_WIDTH + 34)) * Math.sign(near.lane);
    car.x -= near.sample.nx * push;
    car.y -= near.sample.ny * push;
    forwardSpeed *= 0.82;
    if (events && Math.abs(forwardSpeed) > 90) events.push({ type: 'scrape', car });
  }

  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  car.vx = newForwardX * forwardSpeed - newForwardY * lateralSpeed;
  car.vy = newForwardY * forwardSpeed + newForwardX * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = forwardSpeed;

  car.padCooldown = Math.max(0, car.padCooldown - dt);
  car.poolCooldown = Math.max(0, car.poolCooldown - dt);
  if (car.padCooldown === 0) {
    for (const pad of BOOST_PADS) {
      if (Math.abs(wrapDelta(car.s - pad.s)) < 26 && Math.abs(car.lane - pad.lane) < 24) {
        car.nitro = Math.min(1, car.nitro + 0.45);
        car.boosting = 1;
        car.padCooldown = 4;
        if (events) events.push({ type: 'boost-pad', car });
        break;
      }
    }
  }
  if (car.poolCooldown === 0 && Math.abs(forwardSpeed) > 70) {
    for (const pool of TIDE_POOLS) {
      const centre = pointAt(pool.s, pool.lane);
      if (Math.hypot(car.x - centre.x, car.y - centre.y) < pool.r) {
        car.vx *= 0.9;
        car.vy *= 0.9;
        car.poolCooldown = 1.2;
        if (events) events.push({ type: 'splash', car, x: car.x, y: car.y });
        break;
      }
    }
  }
}

// Gentle car-to-car contact: cars trade paint and places, never explode.
export function resolveContacts(cars, events) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = 34;
      if (dist > 0.01 && dist < minDist) {
        const push = ((minDist - dist) / dist) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
        const closing = Math.abs((b.vx - a.vx) * (dx / dist) + (b.vy - a.vy) * (dy / dist));
        if (closing > 55 && events) events.push({ type: 'contact', car: a, other: b });
        a.vx *= 0.985; a.vy *= 0.985;
        b.vx *= 0.985; b.vy *= 0.985;
      }
    }
  }
}
