// Ember Atlas — the survey ship: thrust physics and steering.
// The ship flies with Newtonian drift: thrust accelerates, drag slows, and the
// nose turns toward where it is going (or toward a clicked waypoint).
import { WORLD, SHIP } from './config.js';

const TAU = Math.PI * 2;

function clampSpeed(vx, vy, max) {
  const sp = Math.hypot(vx, vy);
  if (sp <= max) return [vx, vy];
  const k = max / sp;
  return [vx * k, vy * k];
}

export class Ship {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = WORLD.sun.x + 560;
    this.y = WORLD.sun.y + 120;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = SHIP.radius; // world.js collision/pickup checks read ship.radius
    this.fuelMax = SHIP.fuelMax; // FUEL TANK upgrade raises this
    this.hullMax = SHIP.hullMax; // HULL PLATE upgrade raises this
    this.fuel = SHIP.fuelMax;
    this.hull = SHIP.hullMax;
    this.minerals = 0;
    this.data = 0;
    this.credits = 0;
    this.thrusting = false;
    this.boosting = false;
    this.waypoint = null; // {x, y} set by a mouse click, cleared by keys
    this.follow = null; // body (planet/station) the waypoint tracks, or null
  }

  /** Steer the nose toward a point, up to the turn rate. */
  steerToward(tx, ty, dt) {
    const want = Math.atan2(ty - this.y, tx - this.x);
    let diff = want - this.angle;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    this.angle += turn;
    return Math.abs(diff);
  }

  /** One fixed step. `keys` is the live key set; `world` is needed for exhaust. */
  step(dt, keys, world) {
    const up = keys.has('arrowup') || keys.has('w');
    const down = keys.has('arrowdown') || keys.has('s');
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    const boost = keys.has('shift');
    const manual = up || down || left || right;
    if (manual) { this.waypoint = null; this.follow = null; }

    // A followed body (planet/station) moves: recompute the edge point from
    // its live position every step, on the side facing the ship, so the ship
    // tracks the orbit and holds station at the edge instead of watching the
    // world drift away mid-scan.
    if (this.follow) {
      const body = this.follow;
      const edge = body.radius + (body.kind === 'station' ? 60 : 85);
      const a = Math.atan2(this.y - body.y, this.x - body.x);
      this.waypoint = { x: body.x + Math.cos(a) * edge, y: body.y + Math.sin(a) * edge };
    }

    let ax = 0;
    let ay = 0;
    if (manual) {
      // Keyboard thrust is directional: the ship flies where the keys point,
      // nose following the velocity.
      if (up) ay -= 1;
      if (down) ay += 1;
      if (left) ax -= 1;
      if (right) ax += 1;
      const len = Math.hypot(ax, ay) || 1;
      ax /= len;
      ay /= len;
      this.angle = Math.atan2(ay, ax);
    } else if (this.waypoint) {
      // Autopilot arrival: the nose always points at the target, and thrust
      // follows a speed budget that shrinks with distance, so the ship slows
      // into the waypoint and settles there. The old controller braked by
      // flipping the nose 180° against the velocity, which made the ship turn
      // back and forth and crawl the last stretch; this one never flips.
      const dx = this.waypoint.x - this.x;
      const dy = this.waypoint.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 26 && !this.follow) {
        // Arrived at a fixed waypoint: clear it and coast to a stop.
        // A followed body keeps its waypoint — the ship hovers on the edge
        // and tracks the orbit instead of watching the world drift away.
        this.waypoint = null;
      } else {
        const tx = dx / d;
        const ty = dy / d;
        const speedToward = this.vx * tx + this.vy * ty;
        const budget = Math.min(SHIP.maxSpeed, d * 0.9);
        const off = this.steerToward(this.waypoint.x, this.waypoint.y, dt);
        if (off < 0.6 && speedToward < budget) {
          ax = Math.cos(this.angle);
          ay = Math.sin(this.angle);
        }
      }
    }

    const thrusting = (ax !== 0 || ay !== 0) && this.fuel > 0;
    this.thrusting = thrusting;
    this.boosting = thrusting && boost;
    if (thrusting) {
      const power = SHIP.thrust * (this.boosting ? SHIP.boostMultiplier : 1);
      this.vx += ax * power * dt;
      this.vy += ay * power * dt;
      this.fuel -= (SHIP.fuelDrainThrust + (this.boosting ? SHIP.fuelDrainBoost : 0)) * dt;
      if (this.fuel < 0) this.fuel = 0;
      // Exhaust puff from the tail.
      const tx = this.x - Math.cos(this.angle) * (SHIP.radius + 4);
      const ty = this.y - Math.sin(this.angle) * (SHIP.radius + 4);
      world.exhaust(tx, ty, -Math.cos(this.angle) * 90, -Math.sin(this.angle) * 90, this.boosting ? '#67e8f9' : '#fb923c');
    }

    // Drag, then clamp speed. Near a waypoint the autopilot adds retro drag
    // so the ship sheds its last speed and settles on the point instead of
    // coasting past it (the old flip-and-brake did this by turning around).
    // The drag is strong only inside 150px — farther out the speed budget
    // does the slowing, so the cruise stays fast. With no waypoint and no
    // keys the ship also brakes itself to a stop, so it never coasts into
    // a planet it just stopped beside.
    const dWp = this.waypoint ? Math.hypot(this.waypoint.x - this.x, this.waypoint.y - this.y) : Infinity;
    const idle = !this.waypoint && !manual;
    const dragRate = SHIP.drag + (dWp < 150 ? 2.6 : dWp < 400 ? 0.8 : 0) + (idle ? 1.8 : 0);
    const drag = Math.max(0, 1 - dragRate * dt);
    this.vx *= drag;
    this.vy *= drag;
    [this.vx, this.vy] = clampSpeed(this.vx, this.vy, SHIP.maxSpeed * (this.boosting ? 1.35 : 1));

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Soft world edge: bounce back in.
    if (this.x < 60) { this.x = 60; this.vx = Math.abs(this.vx) * 0.5; }
    if (this.x > WORLD.width - 60) { this.x = WORLD.width - 60; this.vx = -Math.abs(this.vx) * 0.5; }
    if (this.y < 60) { this.y = 60; this.vy = Math.abs(this.vy) * 0.5; }
    if (this.y > WORLD.height - 60) { this.y = WORLD.height - 60; this.vy = -Math.abs(this.vy) * 0.5; }
  }
}
