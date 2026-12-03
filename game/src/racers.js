// The eight-racer field: distinct silhouettes, liveries and temperaments,
// so every car can be told apart at a glance in a screenshot.
export const RACER_ROSTER = [
  { name: 'YOU', number: 7, body: '#ffd23f', accent: '#14213d', wing: 1.0, nose: 1.0, skill: 1.0, aggression: 0.5, isPlayer: true },
  { name: 'VESK', number: 1, body: '#e63946', accent: '#ffffff', wing: 1.25, nose: 0.92, skill: 0.985, aggression: 0.85 },
  { name: 'MARA', number: 4, body: '#2ec4b6', accent: '#073b4c', wing: 0.8, nose: 1.12, skill: 0.972, aggression: 0.55 },
  { name: 'ORIN', number: 9, body: '#7b2ff7', accent: '#ffd6ff', wing: 1.1, nose: 1.0, skill: 0.961, aggression: 0.7 },
  { name: 'TALO', number: 12, body: '#f4842c', accent: '#3d1d02', wing: 0.65, nose: 1.18, skill: 0.95, aggression: 0.4 },
  { name: 'JUNE', number: 18, body: '#4cc9f0', accent: '#0b2a4a', wing: 1.35, nose: 0.88, skill: 0.939, aggression: 0.62 },
  { name: 'PIKE', number: 23, body: '#8ac926', accent: '#1d3305', wing: 0.9, nose: 1.05, skill: 0.928, aggression: 0.78 },
  { name: 'SABLE', number: 31, body: '#f1fa8c', accent: '#5c164e', wing: 1.15, nose: 0.96, skill: 0.916, aggression: 0.48 },
];

export function makeRacer(spec, gridSlot) {
  return {
    ...spec,
    gridSlot,
    x: 0, y: 0, vx: 0, vy: 0, angle: 0,
    speed: 0, steerVis: 0, drift: 0, smoke: 0,
    trackIndex: 0, s: 0, lane: 0, offTrack: false,
    progress: 0, lap: 1, lapStart: 0, lastLap: null, bestLap: null,
    finished: false, finishTime: null, position: gridSlot + 1,
    nitro: 0.55, boosting: 0, padCooldown: 0, poolCooldown: 0,
    aiLane: 0, aiLaneTarget: 0, aiWobble: gridSlot * 1.7,
    input: { gas: 0, brake: 0, steer: 0, handbrake: false, nitro: false },
  };
}
