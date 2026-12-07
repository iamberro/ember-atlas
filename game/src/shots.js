// Ember Atlas — screenshot scenes behind ?shot=start|play|survey|end.
// Each scene plays the real rules forward from a fresh world with a fixed
// seed, steered by a simple autopilot (fly to the nearest unsurveyed planet,
// scan it, dock when fuel runs low), so every frame is what a short game
// really looks like and the same seed always gives the same frame.
import { SCAN, STATION } from './config.js';
import { EVENT_LOST, EVENT_SCANNED, EVENT_WON } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 14;
const PLAY_SECONDS = 45;
const SURVEY_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 1200;

/** One autopilot step: pick a waypoint and whether to scan or dock. The
 *  autopilot plays the way a click does: it FOLLOWS the planet (or the
 *  station), so the ship tracks the orbit and holds station at the edge
 *  while it scans — a plain fixed waypoint cannot do that, because the
 *  world drifts away mid-scan. */
function autoInput(world, ship) {
  const dStation = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  if (ship.fuel < 25) {
    if (dStation < STATION.dockRange + world.station.radius) return { scan: false, dock: true };
    ship.follow = world.station;
    return { scan: false, dock: false };
  }
  const near = world.nearestPlanet(ship.x, ship.y);
  const target = world.planets.find((p) => !p.surveyed);
  if (!target) { ship.follow = null; return { scan: false, dock: false }; }
  ship.follow = target;
  const scan = near.planet === target && near.gap < SCAN.range;
  return { scan, dock: false };
}

function simStep(world, ship) {
  const act = autoInput(world, ship);
  ship.step(STEP, new Set(), world);
  return world.step(STEP, ship, act);
}

/**
 * Set `world` + `ship` to the named scene and return the screen to show.
 * Screens: 'title' | 'play' | 'won' | 'lost'.
 */
export function stageShot(name, world, ship) {
  world.reset();
  ship.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) simStep(world, ship);
    return { screen: 'title' };
  }
  if (name === 'play') {
    // Fly until the ship is mid-scan on a planet with at least 2 worlds
    // already charted, so the frame is dense by construction: ship + planet
    // + scan ring + HUD + log. A fixed-time freeze can catch the ship
    // mid-transit in empty space (the 45s freeze did exactly that once).
    for (let i = 0; i < 120 / STEP; i += 1) {
      const ev = simStep(world, ship);
      if (ev & (EVENT_WON | EVENT_LOST)) break;
      const t = world.scanTarget;
      if (world.surveyed >= 2 && t && t.scanProgress > 0.25 && t.scanProgress < 0.9) break;
    }
    return { screen: world.surveyed >= world.planets.length ? 'won' : 'play' };
  }
  if (name === 'survey') {
    // Fly until a scan completes, then step a few frames more and freeze on
    // the completion moment: particle burst + "+N DATA" number pop + green
    // flash + the SURVEYED log line, all at their brightest. That is the
    // densest single frame the game produces.
    for (let i = 0; i < SURVEY_LIMIT_SECONDS / STEP; i += 1) {
      const ev = simStep(world, ship);
      if (ev & (EVENT_WON | EVENT_LOST)) break;
      if (ev & EVENT_SCANNED) { // a scan just completed — freeze on the juice
        for (let j = 0; j < 12; j += 1) simStep(world, ship);
        break;
      }
    }
    return { screen: 'play' };
  }
  // 'end': fly until the mission is won. If the autopilot stalls, finish the
  // remaining surveys through the same scan path a player uses (ship placed
  // at each planet's edge, scan held until it completes).
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const ev = simStep(world, ship);
    if (ev & (EVENT_WON | EVENT_LOST)) break;
  }
  if (world.surveyed < world.planets.length) {
    for (const p of world.planets) {
      if (p.surveyed) continue;
      ship.x = p.x + p.radius + 40;
      ship.y = p.y;
      ship.vx = 0;
      ship.vy = 0;
      ship.fuel = 100;
      for (let i = 0; i < 600; i += 1) {
        const ev = world.step(STEP, ship, { scan: true, dock: false });
        if (p.surveyed || (ev & EVENT_WON)) break;
      }
    }
  }
  return { screen: world.surveyed >= world.planets.length ? 'won' : 'play' };
}
