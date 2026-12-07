// Starward Survey — unit tests for the world rules (scan, mine, dock,
// hazards, win/lose) and the juice hooks (floating number pops, minimap).
// Run: `node --test` from ~/workspace/makefun/space-game/
// Guards (scan/dock/sun/win/lose) should pass already; the floater and
// minimap tests are written first and fail until the features land (TDD).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, EVENT_SCANNED, EVENT_DOCKED, EVENT_WON, EVENT_LOST, EVENT_FUEL, EVENT_MINED, edgePoint, bodyAt, expeditionRank } from '../game/src/world.js';
import { Ship } from '../game/src/ship.js';
import { minimapPointToWorld } from '../game/src/render.js';
import { WORLD, SHIP } from '../game/src/config.js';

const STEP = 1 / 60;

function freshShipAt(x, y) {
  const ship = new Ship();
  ship.x = x; ship.y = y; ship.vx = 0; ship.vy = 0;
  return ship;
}

test('holding scan near an unsurveyed planet surveys it and pays data + minerals', () => {
  const world = new World(1);
  const p = world.planets[0]; // FERRUM
  const ship = freshShipAt(p.x + p.radius + 40, p.y);
  let events = 0;
  for (let i = 0; i < 6 * 60; i += 1) {
    events |= world.step(STEP, ship, { scan: true, dock: false });
    if (p.surveyed) break;
  }
  assert.equal(p.surveyed, true, 'planet should be surveyed after holding scan');
  assert.equal(world.surveyed, 1);
  assert.equal(ship.data, p.scanData);
  assert.equal(ship.minerals, p.minerals);
  assert.ok(events & EVENT_SCANNED, 'EVENT_SCANNED should fire');
  assert.ok(world.log.some((l) => l.text.includes('SURVEYED FERRUM')), 'log should record the survey');
});

test('scan progress decays when the player breaks off', () => {
  const world = new World(1);
  const p = world.planets[0];
  const ship = freshShipAt(p.x + p.radius + 40, p.y);
  for (let i = 0; i < 2 * 60; i += 1) world.step(STEP, ship, { scan: true, dock: false });
  const mid = p.scanProgress;
  assert.ok(mid > 0.3 && mid < 0.7, `progress after 2s should be ~0.5, got ${mid}`);
  for (let i = 0; i < 4 * 60; i += 1) world.step(STEP, ship, { scan: false, dock: false });
  assert.ok(p.scanProgress < mid, 'progress should decay when not scanning');
});

test('ship inside the sun corona loses hull over time', () => {
  const world = new World(1);
  const ship = freshShipAt(WORLD.sun.x, WORLD.sun.y);
  for (let i = 0; i < 5 * 60; i += 1) world.step(STEP, ship, { scan: false, dock: false });
  assert.ok(ship.hull < SHIP.hullMax - 30, `hull should drop well below max in the corona, got ${ship.hull}`);
  assert.ok(world.log.some((l) => l.kind === 'warn'), 'a warning should be logged in the corona');
});

test('hull reaching zero loses the mission', () => {
  const world = new World(1);
  const ship = freshShipAt(WORLD.sun.x, WORLD.sun.y);
  ship.hull = 5;
  let events = 0;
  for (let i = 0; i < 5 * 60; i += 1) {
    events |= world.step(STEP, ship, { scan: false, dock: false });
    if (events & EVENT_LOST) break;
  }
  assert.ok(events & EVENT_LOST, 'EVENT_LOST should fire when hull hits zero');
  assert.equal(ship.hull, 0);
});

test('docking at Helios Station sells minerals for credits and refuels', () => {
  const world = new World(1);
  const ship = freshShipAt(world.station.x, world.station.y);
  ship.minerals = 25;
  ship.fuel = 40;
  const events = world.step(STEP, ship, { scan: false, dock: true });
  assert.ok(events & EVENT_DOCKED, 'EVENT_DOCKED should fire');
  assert.equal(ship.minerals, 0, 'minerals should be sold');
  assert.equal(ship.credits, 50, '25 minerals x 2 credits = 50');
  assert.equal(ship.fuel, SHIP.fuelMax, 'fuel should be full after docking');
  assert.ok(world.log.some((l) => l.text.includes('DOCKED HELIOS')), 'log should record the docking');
});

test('docking does nothing when the ship is far from the station', () => {
  const world = new World(1);
  const ship = freshShipAt(WORLD.sun.x, WORLD.sun.y);
  ship.minerals = 25;
  const events = world.step(STEP, ship, { scan: false, dock: true });
  assert.equal(events & EVENT_DOCKED, 0, 'no dock event far from the station');
  assert.equal(ship.minerals, 25, 'minerals should stay');
});

test('surveying all six planets wins the mission and pays the bonus', () => {
  const world = new World(1);
  const ship = freshShipAt(0, 0);
  let events = 0;
  for (const p of world.planets) {
    ship.x = p.x + p.radius + 40;
    ship.y = p.y;
    ship.vx = 0; ship.vy = 0;
    for (let i = 0; i < 6 * 60; i += 1) {
      events |= world.step(STEP, ship, { scan: true, dock: false });
      if (p.surveyed) break;
    }
    assert.equal(p.surveyed, true, `${p.name} should be surveyed`);
  }
  assert.equal(world.surveyed, 6);
  assert.ok(events & EVENT_WON, 'EVENT_WON should fire on the sixth survey');
  assert.ok(ship.credits >= 6 * 120, 'win bonus should be at least 6 x 120 credits');
});

test('anomaly pickup on touch adds data and logs it', () => {
  const world = new World(1);
  const an = world.anomalies[0];
  const ship = freshShipAt(an.x, an.y);
  const before = ship.data;
  const events = world.step(STEP, ship, { scan: false, dock: false });
  assert.ok(events & 8, 'EVENT_ANOMALY should fire');
  assert.equal(an.found, true);
  assert.equal(ship.data, before + an.data);
  assert.ok(world.log.some((l) => l.text.includes('ANOMALY')), 'log should record the anomaly');
});

test('asteroid collision costs hull and bounces the ship away', () => {
  const world = new World(1);
  const rock = world.asteroids[0];
  const ship = freshShipAt(rock.x, rock.y);
  ship.hull = 100;
  const events = world.step(STEP, ship, { scan: false, dock: false });
  assert.ok(events & 32, 'EVENT_HURT should fire on collision');
  assert.ok(ship.hull < 100, 'hull should drop after an asteroid hit');
  assert.ok(Math.hypot(ship.vx, ship.vy) > 100, 'the ship should bounce off the rock');
});

test('fuel cell pickup adds fuel, capped at max', () => {
  const world = new World(1);
  const cell = world.fuelCells[0];
  const ship = freshShipAt(cell.x, cell.y);
  ship.fuel = 95;
  const events = world.step(STEP, ship, { scan: false, dock: false });
  assert.ok(events & EVENT_FUEL, 'EVENT_FUEL should fire');
  assert.equal(ship.fuel, SHIP.fuelMax, 'fuel should cap at max');
  assert.equal(cell.taken, true);
});

test('mining a live asteroid depletes it and adds minerals', () => {
  const world = new World(1);
  const rock = world.asteroids.find((a) => !a.depleted);
  const ship = freshShipAt(rock.x + rock.radius + 30, rock.y);
  let events = 0;
  for (let i = 0; i < 4 * 60; i += 1) {
    events |= world.step(STEP, ship, { scan: true, dock: false });
    if (rock.depleted) break;
  }
  assert.equal(rock.depleted, true, 'asteroid should be depleted after mining');
  assert.ok(ship.minerals >= rock.minerals);
  assert.ok(events & EVENT_MINED, 'EVENT_MINED should fire');
});

test('bodyAt finds the planet or station a point landed on, or nothing', () => {
  const world = new World(1);
  const p = world.planets[0];
  assert.equal(bodyAt(world, p.x, p.y), p, 'a click on a planet centre should find that planet');
  assert.equal(bodyAt(world, world.station.x, world.station.y), world.station, 'a click on the station should find it');
  assert.equal(bodyAt(world, 100, 100), null, 'empty space should find no body');
});

test('a point inside a planet is pushed out to its scannable edge', () => {
  const world = new World(1);
  const p = world.planets[0]; // FERRUM, radius 62
  // A click on the planet's centre must not send the ship into the planet
  // (flying into it grazes the hull until the ship dies); the waypoint has
  // to land on the edge, inside scan range, on the side the ship comes from
  // (so the flight path never crosses the planet).
  const from = { x: p.x, y: p.y - 500 }; // ship 500px north of the planet
  const pt = edgePoint(world, p.x, p.y, from.x, from.y);
  const d = Math.hypot(pt.x - p.x, pt.y - p.y);
  assert.ok(Math.abs(d - (p.radius + 85)) < 1, `edge point should sit radius+85 from the centre, got ${d}`);
  assert.ok(d - p.radius < 120, 'the edge point must stay inside scan range');
  assert.ok(pt.y < p.y, 'the edge point should be on the approach side (north of the centre)');
  // A point far from every body passes through unchanged.
  const far = edgePoint(world, 100, 100, 200, 200);
  assert.deepEqual(far, { x: 100, y: 100 });
});

test('a point inside the station is pushed out to its dockable edge', () => {
  const world = new World(1);
  const s = world.station;
  const pt = edgePoint(world, s.x, s.y, s.x - 500, s.y);
  const d = Math.hypot(pt.x - s.x, pt.y - s.y);
  assert.ok(Math.abs(d - (s.radius + 60)) < 1, `edge point should sit radius+60 from the station, got ${d}`);
  assert.ok(d < 130 + s.radius, 'the edge point must stay inside dock range');
});

test('scan completion spawns a floating "+N DATA" number pop (juice)', () => {
  const world = new World(1);
  const p = world.planets[0];
  const ship = freshShipAt(p.x + p.radius + 40, p.y);
  for (let i = 0; i < 6 * 60 && !p.surveyed; i += 1) {
    world.step(STEP, ship, { scan: true, dock: false });
  }
  assert.equal(p.surveyed, true);
  assert.ok(Array.isArray(world.floaters), 'world should have a floaters list');
  const pop = world.floaters.find((f) => f.text.includes('DATA'));
  assert.ok(pop, 'a "+N DATA" floater should exist right after a survey completes');
  assert.ok(pop.text.includes(String(p.scanData)), `floater should name the data amount, got "${pop.text}"`);
});

test('upgrades: buying FUEL TANK at the station spends credits and raises max fuel', () => {
  const world = new World(1);
  const ship = freshShipAt(world.station.x, world.station.y);
  ship.credits = 200;
  const res = world.buyUpgrade(ship, 'fuelTank');
  assert.equal(res.ok, true, 'purchase should succeed');
  assert.equal(ship.credits, 50, '150 credits should be deducted');
  assert.equal(ship.fuelMax, 125, 'max fuel should rise by 25');
  assert.equal(ship.fuel, 125, 'the new tank should be full');
  assert.equal(world.upgrades.fuelTank, true);
  assert.ok(world.log.some((l) => l.text.includes('FUEL TANK')), 'log should record the upgrade');
});

test('upgrades: insufficient credits, already owned, and far from the station all refuse', () => {
  const world = new World(1);
  const ship = freshShipAt(world.station.x, world.station.y);
  ship.credits = 100;
  assert.equal(world.buyUpgrade(ship, 'fuelTank').ok, false, '100 credits cannot buy a 150-credit tank');
  assert.equal(ship.credits, 100, 'credits must not move on a refused purchase');
  ship.credits = 500;
  assert.equal(world.buyUpgrade(ship, 'fuelTank').ok, true);
  assert.equal(world.buyUpgrade(ship, 'fuelTank').ok, false, 'a one-time upgrade cannot be bought twice');
  assert.equal(ship.credits, 350, 'the refused second purchase must not charge');
  const far = freshShipAt(WORLD.sun.x, WORLD.sun.y);
  far.credits = 500;
  assert.equal(world.buyUpgrade(far, 'hullPlate').ok, false, 'upgrades need the station');
});

test('upgrades: FAST SCANNER shortens scan time from 4.0s to 2.5s', () => {
  const world = new World(1);
  const ship = freshShipAt(world.station.x, world.station.y);
  ship.credits = 500;
  assert.equal(world.scanSeconds, 4.0);
  assert.equal(world.buyUpgrade(ship, 'fastScan').ok, true);
  assert.equal(world.scanSeconds, 2.5);
  const p = world.planets[0];
  ship.x = p.x + p.radius + 40;
  ship.y = p.y;
  for (let i = 0; i < 3 * 60 && !p.surveyed; i += 1) world.step(STEP, ship, { scan: true, dock: false });
  assert.equal(p.surveyed, true, 'a planet should survey inside 3s with the fast scanner');
});

test('upgrades: HULL PLATE raises max hull and repairs to full', () => {
  const world = new World(1);
  const ship = freshShipAt(world.station.x, world.station.y);
  ship.credits = 500;
  ship.hull = 40;
  assert.equal(world.buyUpgrade(ship, 'hullPlate').ok, true);
  assert.equal(ship.hullMax, 125);
  assert.equal(ship.hull, 125);
});

test('expedition rank follows mission time: S < 3:00, A < 5:00, B < 8:00, else C', () => {
  assert.equal(expeditionRank(179).rank, 'S');
  assert.equal(expeditionRank(180).rank, 'A');
  assert.equal(expeditionRank(299).rank, 'A');
  assert.equal(expeditionRank(300).rank, 'B');
  assert.equal(expeditionRank(479).rank, 'B');
  assert.equal(expeditionRank(480).rank, 'C');
  assert.equal(expeditionRank(120).title, 'Legend of the Reach');
});

test('end-summary counters: surveys add minerals recovered, anomalies count as found', () => {
  const world = new World(1);
  const p = world.planets[0];
  const ship = freshShipAt(p.x + p.radius + 40, p.y);
  for (let i = 0; i < 6 * 60 && !p.surveyed; i += 1) world.step(STEP, ship, { scan: true, dock: false });
  assert.equal(world.mineralsRecovered, p.minerals);
  const an = world.anomalies[0];
  ship.x = an.x; ship.y = an.y;
  world.step(STEP, ship, { scan: false, dock: false });
  assert.equal(world.anomaliesFound, 1);
});

test('minimap point converts back to the world point it was drawn from', () => {
  // The sun sits at world (2100, 2100); on a 1280x720 screen the minimap is
  // 168px at (14, 720-168-14) with scale 168/4200.
  const w = 1280;
  const h = 720;
  const sunScreenX = 14 + WORLD.sun.x * (168 / WORLD.width);
  const sunScreenY = (h - 168 - 14) + WORLD.sun.y * (168 / WORLD.height);
  const pt = minimapPointToWorld(sunScreenX, sunScreenY, w, h);
  assert.ok(Math.abs(pt.x - WORLD.sun.x) < 1, `x should be ~2100, got ${pt.x}`);
  assert.ok(Math.abs(pt.y - WORLD.sun.y) < 1, `y should be ~2100, got ${pt.y}`);
  const corner = minimapPointToWorld(14, h - 14, w, h);
  assert.ok(Math.abs(corner.x - 0) < 1 && Math.abs(corner.y - WORLD.height) < 1, 'bottom-left corner should map to world (0, 4200)');
});
