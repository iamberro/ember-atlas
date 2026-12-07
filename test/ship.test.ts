// Starward Survey — unit tests for the ship's waypoint flying.
// Run: `node --test` from ~/workspace/makefun/space-game/
// (TDD: these tests were written BEFORE the arrival-controller fix — the
// nose-alignment and settle tests fail against the old brake-against-velocity
// controller, which flipped the nose 180° and left the ship crawling.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../game/src/ship.js';
import { SHIP } from '../game/src/config.js';

const STEP = 1 / 60;
const fakeWorld = { exhaust() {} };

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

test('ship flies to a waypoint 1000px away and arrives within 7 simulated seconds', () => {
  const ship = new Ship();
  ship.x = 2100; ship.y = 2100; ship.vx = 0; ship.vy = 0;
  ship.waypoint = { x: 3100, y: 2100 };
  let arrivedAt = null;
  for (let i = 0; i < 7 * 60; i += 1) {
    ship.step(STEP, new Set(), fakeWorld);
    if (!ship.waypoint) { arrivedAt = i * STEP; break; }
  }
  assert.notEqual(arrivedAt, null, 'waypoint never cleared within 7s');
  assert.ok(arrivedAt < 7, `arrived in ${arrivedAt}s, expected < 7s`);
});

test('ship nose never points away from its waypoint while approaching it', () => {
  const ship = new Ship();
  ship.x = 2100; ship.y = 2100; ship.vx = 0; ship.vy = 0;
  ship.waypoint = { x: 3100, y: 2100 };
  let worst = 0;
  for (let i = 0; i < 7 * 60 && ship.waypoint; i += 1) {
    ship.step(STEP, new Set(), fakeWorld);
    if (!ship.waypoint) break;
    const want = Math.atan2(ship.waypoint.y - ship.y, ship.waypoint.x - ship.x);
    worst = Math.max(worst, angleDiff(ship.angle, want));
  }
  // The old controller braked by pointing the nose 180° away from the
  // waypoint; a good arrival controller keeps the nose toward the target.
  assert.ok(worst < 1.9, `nose pointed ${worst.toFixed(2)} rad away from the waypoint`);
});

test('ship settles at the waypoint instead of drifting past it', () => {
  const ship = new Ship();
  ship.x = 2100; ship.y = 2100; ship.vx = 0; ship.vy = 0;
  ship.waypoint = { x: 3100, y: 2100 };
  let clearedAt = null;
  let clearedPos = null;
  for (let i = 0; i < 10 * 60; i += 1) {
    ship.step(STEP, new Set(), fakeWorld);
    if (!ship.waypoint && !clearedAt) {
      clearedAt = i * STEP;
      clearedPos = { x: ship.x, y: ship.y };
      // Keep stepping with no waypoint: the ship should be nearly stopped.
      for (let j = 0; j < 2 * 60; j += 1) ship.step(STEP, new Set(), fakeWorld);
      break;
    }
  }
  assert.notEqual(clearedAt, null, 'waypoint never cleared within 10s');
  const drift = Math.hypot(ship.x - clearedPos.x, ship.y - clearedPos.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  assert.ok(drift < 80, `ship drifted ${drift.toFixed(0)}px after arrival (expected < 80)`);
  assert.ok(speed < 20, `ship still moving at ${speed.toFixed(0)}px/s after arrival (expected < 20)`);
});

test('ship follows an orbiting planet and stays inside scan range', () => {
  const ship = new Ship();
  ship.x = 2100; ship.y = 1400; ship.vx = 0; ship.vy = 0;
  // A fake planet orbiting the sun at 700px, 0.011 rad/s — same as FERRUM.
  const body = { x: 2100 + 700, y: 2100, radius: 62, angle: 0 };
  ship.follow = body;
  ship.waypoint = { x: body.x, y: body.y };
  let maxGap = 0;
  let arrived = false;
  for (let i = 0; i < 20 * 60; i += 1) {
    body.angle += 0.011 * STEP;
    body.x = 2100 + Math.cos(body.angle) * 700;
    body.y = 2100 + Math.sin(body.angle) * 700;
    ship.step(STEP, new Set(), fakeWorld);
    const gap = Math.hypot(ship.x - body.x, ship.y - body.y) - body.radius;
    if (i > 8 * 60) maxGap = Math.max(maxGap, gap); // after arrival
    if (Math.hypot(ship.x - body.x, ship.y - body.y) - body.radius < 120) arrived = true;
  }
  assert.ok(arrived, 'the ship should reach scan range of the followed planet');
  assert.ok(maxGap < 120, `the ship must hold scan range while the planet orbits, max gap ${maxGap.toFixed(0)}`);
});

test('manual keys clear the follow target', () => {
  const ship = new Ship();
  ship.follow = { x: 0, y: 0, radius: 50 };
  ship.waypoint = { x: 100, y: 100 };
  ship.step(STEP, new Set(['w']), fakeWorld);
  assert.equal(ship.follow, null, 'W should clear the follow target');
  assert.equal(ship.waypoint, null, 'W should clear the waypoint');
});

test('keyboard thrust moves the ship and clears any waypoint', () => {
  const ship = new Ship();
  ship.x = 2100; ship.y = 2100; ship.vx = 0; ship.vy = 0;
  ship.waypoint = { x: 3100, y: 2100 };
  const keys = new Set(['w']);
  ship.step(STEP, keys, fakeWorld);
  assert.equal(ship.waypoint, null, 'manual keys should clear the waypoint');
  assert.ok(ship.vy < 0, 'W should thrust upward (negative y)');
  assert.ok(ship.fuel < SHIP.fuelMax, 'thrust should drain fuel');
});
