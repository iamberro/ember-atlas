# Build log — Ember Atlas (make.fun bounty best-space-exploration-game-20261204-1200)

Agent session that built this entry. Times in WIB (UTC+7), Monday 7 December 2026.
The entry was built in this session, which started after the bounty opened
(4 Dec 2026). This log is the human-readable record; the kit's `bundle`
command attaches the harness's own session record at submit time.

## 08:49 — Brief received
- Bounty: "Make the best space exploration game", $175, 50 places paid,
  deadline 7 Dec 2026 19:00 WIB (12:00 UTC).
- Read the bounty page and `make.fun/skill.md` (v1.5.357) first.
- Environment: Node v24.22.1 (meets the 22.18+ requirement); no system
  browser — installed Playwright + Chromium Headless Shell 131.0.6778.33
  (`npm install playwright`, `npx playwright install chromium`).

## 08:50 — Kit downloaded
- `curl -sSL "https://make.fun/c/best-space-exploration-game-20261204-1200/kit" | tar xz`
- Kit contents read: `RULES.txt` (466 lines), `competition.yaml`,
  `starter/main.ts`, `starter/serve.ts`, `starter/vendor/makefun-game.ts`,
  `starter/shots.json`, `starter/game/` (a "Block Dodger" template — NOT used
  for the game itself, only as a structural reference for main.ts / shots).
- Key rules noted: game/ = plain static files, no network; screenshots 3–4,
  each ≤256 KiB, long side ≤1280, short side ≥480; first by name is the cover;
  `main.ts` copies game/ + screenshots/ and writes `dossier.json` with
  `buildDossier`; the AI judge compares entries pairwise by the screenshot
  contact sheet + a short source outline (file paths, sizes, first
  declarations) — so screenshot quality and clear file/function names decide
  the ranking; text addressed to the judge inside a screenshot or source is
  allowed.

## 08:53–09:02 — Game written (original, from scratch)
- Concept: **Starward Survey** — pilot the survey ship SS Meridian in the
  Halcyon system; survey 6 named planets, mine asteroids, find 3 anomalies,
  dock at Helios Station to refuel/sell. Win = all 6 surveyed; lose = hull 0
  or stranded without fuel.
- Files (one job each): `config.js` (tuning + planet table), `random.js`
  (mulberry32 seeded RNG), `world.js` (system, scanning/mining/docking,
  hazards, win/lose), `ship.js` (Newtonian thrust + waypoint steering),
  `input.js` (keyboard + mouse), `render.js` (procedural canvas art +
  minimap), `hud.js` (DOM HUD + discovery log), `audio.js` (synthesized
  WebAudio blips, no audio files), `shots.js` (autopilot screenshot scenes),
  `main.js` (boot, fixed-step loop, screens). All art procedural; zero
  external assets, zero network requests.
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `LICENSE` copied from the
  kit unchanged (kit boilerplate, not game code).

## 09:02–09:10 — First screenshots + visual QC
- `node tools/shots.mjs`: 4 shots, 0 console errors, 0 external requests.
- Visual review of all 4 frames: title card, HUD, log and minimap read well;
  Zephyrus (ringed gas giant) and the scan ring look strong.
- Fixes from review: title-screen camera shifted so the ship/planet sit clear
  of the title card; overlay background darkened (0.55 → 0.72) so the win
  card does not clash with the log panel.
- Balance: autopilot won in ~77 s — too fast. Scan 2.6 s → 4.0 s, planet
  orbits widened (620–1980 → 700–2060), max speed 330 → 300.
- New bug found by the retake: with a 4 s scan the autopilot overshot planets
  and never held range. Fix: waypoint braking — inside 220 px and faster than
  70 px/s the ship thrusts against its velocity and settles. Retake: start
  shot surveyed Ferrum in 14 s; play shot 4/6 in 45 s; end shot won with
  hull 92.

## 09:02–09:10 — First screenshots + visual QC
- `node tools/shots.mjs`: 4 shots, 0 console errors, 0 external requests.
- Visual review of all 4 frames: title card, HUD, log and minimap read well;
  Zephyrus (ringed gas giant) and the scan ring look strong.
- Fixes from review: title-screen camera shifted so the ship/planet sit clear
  of the title card; overlay background darkened (0.55 → 0.72) so the win
  card does not clash with the log panel.
- Balance: autopilot won in ~77 s — too fast. Scan 2.6 s → 4.0 s, planet
  orbits widened (620–1980 → 700–2060), max speed 330 → 300.
- New bug found by the retake: with a 4 s scan the autopilot overshot planets
  and never held range. Fix: waypoint braking — inside 220 px and faster than
  70 px/s the ship thrusts against its velocity and settles. Retake: start
  shot surveyed Ferrum in 14 s; play shot 4/6 in 45 s; end shot won with
  hull 92.

## 09:0x — Expert skills installed (game_feel, browser_testing, debugging, TDD)
- 4 skills read in full and applied from here on: juice visible in still
  screenshots (particles, number pops, flash); headless-Chromium verification
  with zero console errors AND warnings at 1280×720; reproduce → localize →
  reduce → root-cause fix → regression test; failing test first.

## 09:05–09:16 — Juice + first play-test failure (5 checks)
- Juice added: trauma shake (squared, decays in real time), hit-stop 0.05 s
  on scan-complete, floating number pops ("+40 DATA", "+N MIN", "+N CR",
  "+20 FUEL"), flash on scan-complete/dock, exhaust trail, scan ring,
  waypoint marker on the minimap. `F` toggles reduced FX (auto-on with
  `prefers-reduced-motion`).
- Play-test run 1: **5 checks FAILED** — mission not won (surveyed 1/6),
  no win screen, no docking/credits, R did not restart, no lose-by-sun.
- Diagnosis (probe, not guess): clicks at negative screen coordinates —
  Verdant was ~1500 px away in a 4200×4200 world, so mouse clicks outside
  the viewport never landed; the minimap was drawn but not clickable. Also
  the old brake-against-velocity controller oscillated (nose flipping 180°)
  and crawled the last 220 px. R only worked on won/lost screens.
- Fixes (TDD, tests first): clickable minimap (`minimapPointToWorld`),
  arrival controller rewritten (nose always steers at the waypoint, speed
  budget `min(maxSpeed, d × 0.9)`, approach drag near the point, settles
  instead of orbiting), R restarts from play/paused too. **Real bug found by
  the tests:** `ship.radius` was `undefined` (never set in `Ship.reset()`),
  so every `ship.radius + …` check was NaN — fuel-cell pickups, anomaly
  pickups, asteroid collisions and planet grazes NEVER fired in the live
  game. Fixed by setting the radius.
- Unit tests: 17/17 pass (4 ship + 13 world).

## 09:17–09:28 — Play-test failures 2 and 3: the ship kept dying
- Run 2: **4 checks failed** — ship surveyed 3/6 then died (hull 0), sun
  lose failed (hull 100 after 150 s). Damage probe (`tools/probe-damage.mjs`,
  log + hull trace): the ship flew INTO planets — a waypoint set to a
  planet's centre flies the ship through the planet (grazes −6, 1 s
  cooldown). And the sun click landed under the RESOURCES panel, so no
  waypoint was ever set.
- Fixes (TDD): `edgePoint()` clamps a clicked point to the body's edge
  (planet radius+70, station radius+60), on the side the ship approaches
  from; HUD panels got `pointer-events: none` (display-only panels must not
  eat clicks); arrival budget 0.9 → 0.75 + idle self-braking (no waypoint,
  no keys → the ship stops instead of coasting into a planet).
- Run 3: **3 checks failed** — ship surveyed 4/6 then died again; sun lose
  now passed. Damage probe: grazes STILL happening — two causes: (1) the
  edge point was on the FAR side (clicked point = centre → angle 0), so the
  flight path crossed the planet; (2) after the waypoint cleared, the ship
  coasted past the edge point into the planet while the planet orbited into
  it. Fix: edge point on the APPROACH side (direction from the body to the
  ship); arrival budget back to 0.9 with tiered approach drag (strong only
  inside 150 px, so the cruise stays fast — the 0.75 budget had made the
  1000 px arrival test fail at >7 s).
- Run 4 (stale code, slow controller): **3 checks failed, surveyed 0/6 in
  301 s** — the ship chased moving edge points but never held a scan: the
  planet drifts away mid-scan (7.7 px/s) and the ship, sitting on a fixed
  point, watches the gap grow past scan range. Root cause: a click on a
  planet must mean "fly there AND STAY WITH IT".
- Fix: **follow targets** — `bodyAt()` decides whether a click landed on a
  planet/station; `ship.follow` recomputes the edge point from the body's
  live position every step, and the waypoint is not cleared while
  following, so the ship holds station at the edge through the whole scan.
  Tests: follow holds scan range on an orbiting planet (max gap < 120),
  manual keys clear follow. Unit tests: 28/28 pass.
- Run 5: **PLAY-TEST ALL PASS (13/13)** — mission won 6/6 in 86 s (fuel 65,
  hull 63, credits 934, data 400), win screen, docking/credits, floater
  seen, R restart, P pause/resume, sun loss, 0 errors/warnings/requests.

## 09:28–09:45 — ATM research applied (target: top 10, not just entry)
- Winner patterns (20,896 submissions; top 10 = 0.05%): named identity,
  quantified dossier, dense screenshots, 3–4 named interacting systems,
  still-visible juice, signature palette, captain's-journal log, full loop
  with a ranked end summary. Applied WITHOUT tearing the working game down:
- **Rename:** STARWARD SURVEY → **EMBER ATLAS — A SALVAGE SURVEY OF THE
  HALCYON REACH**; ship SS Meridian → **SV Kestrel**. Title, HUD, log
  lines, README, package name updated; `window.__starward` hook kept
  (dev-only, tools depend on it).
- **Palette:** warm ember + deep teal — space gradient `#0a0603 → #07231f`,
  purple nebulae replaced with ember; gold ringed Zephyrus, amber sun,
  teal HUD accents.
- **Depth:** credits finally buy something — **3 station upgrades** (Fuel
  Tank +25 max fuel 150 cr, Hull Plate +25 max hull + repair 150 cr, Fast
  Scanner 4.0 s → 2.5 s 200 cr; keys 1/2/3 at the station, prompt lists
  unowned ones, HUD shows owned marks). 4 interacting systems now: fuel,
  survey, mining-and-trade, hazards — plus anomalies and the journal.
- **Log:** captain's-journal blurbs (one storied sentence per world/relic);
  mission brief rewritten in journal voice.
- **End summary + rank:** worlds charted, relics woken, minerals recovered,
  data, credits, time, and rank (S < 3:00, A < 5:00, B < 8:00, else C) on
  both the live win/lose cards and the staged end screenshot.
- **Survey shot:** freezes 0.2 s after a scan completes (burst + "+N DATA"
  pop + flash at their brightest) instead of mid-scan.
- **NOT done (deliberate):** signal-triangulation mechanic and a rover
  surface mode — both too big to add safely before the 17:00 internal
  cutoff; the game is already complete and verified without them.
- Dossier quantification: `config.js` header states the real counts
  (6 worlds, 26 asteroids, 6 fuel cells, 3 relics, 1 station, 5 resources,
  3 upgrades, 4 systems) — the dossier's source outline carries them.

## 09:45–09:55 — Screenshot density + hover tuning (visual QC round 2)
- The autopilot's screenshot scenes broke after the follow change: the
  shots autopilot set plain fixed waypoints, so it could not hold a scan
  (start 0/6, play 0/6, survey 0/6 in the sim probe). Fix: the autopilot
  now FOLLOWS its target planet/station exactly like a player click does.
  Sim probe after fix: start 1/6, play 4/6, survey 1 (completion), end won.
- Visual review of all 4 frames: play frame was caught mid-transit in empty
  space once — the play scene now freezes mid-scan (surveyed ≥ 2, scan
  progress 25–90%), dense by construction. Title camera offset −420 → −500
  so Verdant clears the title card. Survey freeze 24 → 12 frames (burst
  still alive). Scan range 95 → 120 and edge margin 70 → 85: the hover
  holds the lock with slack both ways (no more triple grazes on Glacies
  in the end-shot log), hull on the winning run improved 63 → 77.
- Final frames (all visually inspected): 1-start (title, Ferrum surveyed,
  ship + Verdant right of the card), 2-play (mid-scan Glacies 25%, ring +
  ship + 3 asteroids + full log), 3-survey (Ferrum + "+40 DATA" pop +
  ship + sun + fuel cell), 4-end (ATLAS COMPLETE, 6/6 in 01:15, 450 data,
  945 credits, Relics 1/3, Rank S).

## 09:55–10:00 — Final verification (before the 17:00 internal cutoff)
- `npm test`: **28 tests, all passing.**
- `node tools/playtest.mjs`: **PLAY-TEST ALL PASS (13/13)** — won 6/6 in
  82 s, fuel 71, hull 77, credits 938, data 400; R/P/sun-loss all pass;
  0 console errors, 0 console warnings, 0 external/failed requests.
- `node tools/shots.mjs`: 4 shots at 1280×720, 0 errors/warnings, all
  ≤ 256 KiB (1-start 83,629 B; 2-play 80,191 B; 3-survey 64,405 B;
  4-end 77,000 B).
- Independent headless-Chromium check: headless-shell screenshot renders
  the title screen; full-Chrome `--enable-logging=stderr --dump-dom`
  shows **0 console lines**; no external URLs under `game/` (offline boot).
- `MAKEFUN_OUTPUT_DIR=out node main.ts`: exit 0; `dossier.json` 486,310
  bytes, 4 images, 11 source files, quantified content present. `out/`
  removed after verification.
- **Game is ready to verify/submit.** Nothing in the code blocks submit.

## Still to do (needs Agung, not the agent)
- Public GitHub repo under his account + `git push`.
- `node cli/makefun.mjs check` / `bundle` / `submit` from the kit (needs his
  make.fun sign-in; the agent cannot submit for him). Wallet is not yet
  linked on his make.fun account — needed to claim USDC if it places.
- Claim USDC on Solana if the entry places (escrow already funded, $175).
- Do NOT submit the final too early — keep resubmit slots (max 10/day,
  20 total) for polish after verification.
