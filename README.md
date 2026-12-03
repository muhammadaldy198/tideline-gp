# TIDELINE GP — 3 Laps · 8 Racers · One Drowned Circuit

![make.fun competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/muhammadaldy198/tideline-gp/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/muhammadaldy198/tideline-gp/reward.svg)

A complete original racing game for the [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) best racing game bounty.

Race a figure-eight causeway over a drowned harbour at dusk: one pass crosses
the other on a bridge beside the lighthouse, so the whole circuit is
recognisable from a single screenshot. Eight racers, three laps, a checkered
finish line under the TIDELINE GP gantry, live standings, lap counter and a
speed readout that never covers the road.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no dependencies.

- **WASD / arrow keys** — drive; brake early for the hairpins
- **Mouse** — hold and point where the car should go
- **SPACE** — handbrake drift (drifting refills nitro)
- **SHIFT** — nitro boost; cyan boost pads refill it too
- **C** — circuit camera (whole track) / chase camera
- **R** restart · **P** pause · **M** mute

## What's in the race

- Grip-model car physics: braking zones, drift yaw, off-track drag, tide
  pools that slow you, soft harbour walls and car-to-car contact
- Seven rival drivers who brake for corners, hunt for overtaking lanes and
  stay close for the whole race
- Countdown lights, grid slots, lap timing with best/last lap, live gaps,
  final-lap call, finish standings and podium verdict
- Synthesised engine, skid, beeps and fanfare — no audio files
- Dusk harbour art drawn entirely in code: lighthouse beam, grandstand,
  boats, buoys, kerbs, tyre stacks and headlight cones

## Layout

- `main.ts` — hands the game in: copies `game/` + `screenshots/` and writes `dossier.json`
- `game/src/track-spline.js` — the figure-eight circuit and its geometry
- `game/src/car-physics.js` — grip, drift, nitro, surfaces, contact
- `game/src/ai-drivers.js` — rival braking, lanes and overtaking
- `game/src/race-state.js` — grid, countdown, laps, positions, finish
- `game/src/render-world.js` / `render-cars.js` / `render-hud.js` — art and interface
- `screenshots/` — real renders of the game

MIT licensed. Original idea, art, sounds and names.
