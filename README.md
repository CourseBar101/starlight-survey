# Starlight Survey — chart the Vireo Reach

[![make.fun competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/CourseBar101/starlight-survey/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/CourseBar101/starlight-survey/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/)

You are the pilot of the survey ship *SS Kestrel*. Seven worlds wait in the
Vireo Reach, each hiding a discovery — and the clock gives you three minutes.

## The loop

Fly with thrust and drift, hold position beside a world and scan it. Every
scan logs a discovery in the ship's log and pays credits and science. Fuel is
the route: thrust burns it, Halcyon the gas giant refuels you, and running dry
leaves you drifting. Asteroids drift through the sector — three hull hits and
the Kestrel is gone.

## The twist

Scan The Archive and it answers back: it reveals an eighth world, **The Long
Dark**, hidden off the chart, worth far more than any other discovery. Finding
it changes the route — but the clock keeps running.

## How a mission plays

- 7 charted worlds (8 if you find the hidden one), 3 minutes, 3 hull.
- Scan: fly within range and hold **SPACE** for about 1.6 seconds.
- Score: credits + science × 10, plus time and fuel left when the survey is
  complete. Ranks S / A / B / C / D.
- Lose the hull or the clock and the mission ends with what you logged.

## Controls

- **WASD / Arrow keys** — thrust (Newtonian drift: coast when you can).
- **SPACE (hold)** — scan the world in range.
- **Click a world** — set it as your nav course (click again to clear).
- **P** pauses, **M** mutes, **R** restarts, **SPACE** launches / flies again.

## Play it

Serve `game/` with any static server and open `index.html` — no install, no
network. Locally: `node serve.ts`, then open http://localhost:8080.

## Layout

- `game/` — the game: `index.html`, `style.css`, `src/` (one job per file:
  `config.js` tuning and worlds, `random.js` seeded random, `world.js` rules
  and physics, `render.js` painting, `input.js` keyboard and mouse,
  `sound.js` synthesized audio, `shots.js` screenshot scenes and autopilot,
  `main.js` boot and loop).
- `screenshots/` — 4 screenshots of the real game: title, mid-flight, a scan
  landing, mission end. Staged with `?shot=start|play|scan|end&seed=1`
  (see `shots.json`).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored library
  (`vendor/makefun-game.ts`, unchanged from the kit).
- `serve.ts` — tiny static server for local play.

## Entry

Built for the make.fun bounty "Make the best space exploration game"
(`best-space-exploration-game-20261204-1200`).
