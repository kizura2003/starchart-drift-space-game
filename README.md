# Starchart Drift

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kizura2003/starchart-drift-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kizura2003/starchart-drift-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that plays offline in a desktop
browser from static files. You pilot the survey skiff *Mothlight* out of
Lantern Station into a seeded star system of 12 uncharted worlds.

**Mission:** chart 6 worlds, gather 5 singing starshards, and come home —
before fuel, hull, or the asteroid belts end the expedition.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step.

- **WASD / arrows** — thrust (the ship drifts; momentum is real)
- **Shift** — boost · **Space** — brake
- **E** — scan pulse: reveals what nearby planets yield and marks derelicts
- **F** — chart & harvest inside a planet's dashed orbit ring, or salvage a derelict
- **Click** — set a waypoint · **T** — autopilot to it
- **R** — at Lantern Station: refuel & repair for 4 alloy (or dock to win)

Fuel, hull, scan energy, alloy and starshards are tracked on the console;
every discovery is written into the expedition log, and the starchart
minimap fills in as you explore. Farther worlds are richer, gravity wells
bend close orbits, and asteroid impacts cost hull. Running dry far from
home, or losing the hull, ends the run; a new expedition generates a new
star system.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/` modules:
  galaxy generation, expedition state, input, audio, rendering, main loop)
- `screenshots/` — real renders of the game
- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

## License

MIT — see `LICENSE`.
