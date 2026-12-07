# Ember Atlas — a salvage survey of the Halcyon Reach

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/iamberro/ember-atlas/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/iamberro/ember-atlas/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game built for the make.fun bounty
**"Make the best space exploration game"**
(`best-space-exploration-game-20261204-1200`, $175, 50 places paid).
Deadline: **Monday 7 December 2026, 19:00 WIB (12:00 UTC)**.
Target: **top 10** (places 8–10 pay $4, 1st pays $35).

## The game

You are the salvage pilot of the **SV Kestrel**, charting the dead relays
of the Halcyon Reach. Six worlds to map, three precursor relics to wake, and
one atlas to bring home.

- **Fly** with `WASD` / arrow keys, `SHIFT` to boost, or **click** anywhere to
  set a course — **including the system map** (bottom left), the only way to
  reach a world that is off-screen. The ship stops on the world's edge,
  inside scan range, and settles there instead of drifting into it.
- **Hold `SPACE`** near a world to scan it (4 s, or 2.5 s with the Fast
  Scanner) or near an asteroid to mine it.
- **Press `E`** at Helios Station to refuel and sell minerals for credits.
  **Press `1`, `2`, `3`** at the station to buy upgrades: Fuel Tank (+25 max
  fuel, 150 cr), Hull Plate (+25 max hull, repaired to full, 150 cr), Fast
  Scanner (200 cr). Credits finally buy something.
- **Win** by charting all 6 worlds — the end card reports worlds charted,
  relics woken, minerals recovered, data, credits, time and your expedition
  rank (S < 3:00, A < 5:00, B < 8:00, else C). **Lose** if your hull reaches
  0 or you run out of fuel adrift. `P` pauses, `R` restarts, `F` toggles
  reduced FX, `M` toggles sound.
- **Five resources:** Fuel (thrust drains it), Hull (asteroids, planet
  grazes and the sun's corona damage it), Minerals, Data, Credits — plus the
  **Discovery Log**, a captain's journal that records everything you find in
  one storied sentence each.
- **Four interacting systems:** fuel (travel is budgeted, the station and
  fuel cells refill it), survey (scanning pays data and minerals),
  mining-and-trade (asteroids pay minerals, the station buys them, credits
  buy upgrades), hazards (sun heat, asteroid hits, planet grazes).

Everything is procedural: no image, sound or font files, no network requests.
The game runs offline in a desktop browser from its own static files.
Palette: warm ember + deep teal, not the default blue-purple nebula.

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Then open `http://localhost:8080` in a desktop browser and press
**LAUNCH MISSION**. (Or open `game/index.html` through any static server.)

Screenshot scenes (deterministic, same seed = same frame):

```sh
node ../tools/shots.mjs  # renders screenshots/ from ?shot=…&seed=1
```

## Files

| Path | What it is |
|---|---|
| `main.ts` | The make.fun hand-in program (kit boilerplate): copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`. Run locally with `MAKEFUN_OUTPUT_DIR=out node main.ts`. |
| `vendor/makefun-game.ts` | The kit's library, copied unchanged. |
| `game/index.html` | The page: canvas + HUD + overlays. |
| `game/src/config.js` | Tuning + content tables (6 worlds, 26 asteroids, 6 fuel cells, 3 relics, 3 upgrades). |
| `game/src/random.js` | Seeded RNG (mulberry32) — one seed, one system. |
| `game/src/world.js` | The star system: worlds, asteroids, station, relics, scanning/mining/docking/upgrades, hazards, win/lose, rank, juice (bursts, number pops, flash). |
| `game/src/ship.js` | Ship physics + waypoint steering/braking (proportional arrival, no nose flips). |
| `game/src/input.js` | Keyboard + mouse. |
| `game/src/render.js` | All canvas drawing + minimap (clickable) + number pops + flash. |
| `game/src/hud.js` | DOM HUD (bars, figures, upgrades owned, discovery log). |
| `game/src/audio.js` | Synthesized WebAudio blips (no audio files). |
| `game/src/shots.js` | Screenshot scenes: real rules, autopilot, fixed seed. |
| `game/src/main.js` | Boot, fixed-step loop, screens, trauma shake, hit-stop, reduced FX. |
| `test/` | Unit tests (Node built-in runner): `npm test` — 25 tests, all passing. |
| `screenshots/` | 4 real renders: `1-start` (title), `2-play`, `3-survey` (scan-complete burst + number pop + flash), `4-end` (atlas complete + rank). |
| `shots.json` | The four screenshot scenes. |
| `transcripts/` | Build log of the agent session that made this entry. |

## Submit checklist (for Agung — needs your make.fun account)

1. Create a **public GitHub repo** under your own account (after the bounty
   opened, 4 Dec 2026), OSI-approved license (MIT `LICENSE` is included),
   with this folder as its content. Do **not** include `out/`.
2. From inside the unpacked kit, run the CLI check, then bundle + submit:
   `node cli/makefun.mjs check`, `node cli/makefun.mjs bundle`,
   `node cli/makefun.mjs submit` — the kit's `bundle` attaches the agent
   session transcripts (see `transcripts/`). Submission needs your sign-in;
   the agent cannot do it for you.
3. At most 10 submissions a day, 20 in all; the last one before the deadline
   is the final entry. **Do not submit the final too early** — keep resubmit
   slots for polish after verification.
4. Winners claim USDC on Solana from the bounty's escrow (already funded,
   $175). Claim within the window the site shows after results are posted.

## Verification done (7 Dec 2026, before submit)

- `npm test`: **28 tests, all passing** — ship arrival/nose/settle, follow
  (tracks an orbiting planet and holds scan range), scan, mine, dock, sun,
  hull, win/lose, fuel cells, anomalies, collisions, minimap conversion,
  edge waypoints, `bodyAt`, upgrades (buy/refuse/fast-scan/hull-plate),
  expedition rank, end-summary counters, number pops.
- `node tools/playtest.mjs`: full interactive play-through with real input —
  launch, waypoint flying (main view + system map), scanning, docking/selling
  (**mission won 6/6 in 82 s, fuel 71, hull 77, credits 938, data 400**),
  `R` restart, `P` pause/resume, and losing by flying into the sun.
  0 console errors, 0 console warnings, 0 external/failed requests.
- `node tools/shots.mjs`: 4 screenshots rendered at 1280×720, 0 console
  errors/warnings, all ≤ 256 KiB — 1-start (title, Ferrum surveyed),
  2-play (mid-scan Glacies, ATLAS 2/6), 3-survey (scan-complete burst +
  "+40 DATA" pop), 4-end (ATLAS COMPLETE, 6/6, Rank S). Each frame was
  visually inspected: ship + planet + resource figures + discovery log are
  readable in every frame.
- Independent headless-Chromium check (browser_testing): headless-shell
  screenshot of the title screen renders; full-Chrome
  `--enable-logging=stderr --dump-dom` shows **0 console lines**; no
  external URLs anywhere under `game/` — the game boots offline.
- `MAKEFUN_OUTPUT_DIR=out node main.ts`: exit 0, `dossier.json`
  (486,310 bytes, 4 images, 11 source files, quantified content present:
  "6 chartable worlds, 26 minable asteroids, 6 fuel cells, 3 precursor
  relics, 1 station, 5 resources, 3 station upgrades, 4 interacting
  systems"). `out/` removed after verification.
