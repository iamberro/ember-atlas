// Ember Atlas — the star system: what exists, where it is, and what the
// rules do to it. Pure simulation: no drawing here, no input here.
import { WORLD, PLANETS, SCAN, STATION, SPAWNS, UPGRADES } from './config.js';
import { makeRng, float, int } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1 << 0;
export const EVENT_MINED = 1 << 1;
export const EVENT_DOCKED = 1 << 2;
export const EVENT_ANOMALY = 1 << 3;
export const EVENT_FUEL = 1 << 4;
export const EVENT_HURT = 1 << 5;
export const EVENT_WON = 1 << 6;
export const EVENT_LOST = 1 << 7;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Which body (planet or station) a point landed on, if any — the point is
 * "on" a body when it is inside the body's edge margin (scan range for a
 * planet, dock range for the station). Used to decide whether a click means
 * "fly to that world and stay with it" instead of "fly to this fixed point".
 */
export function bodyAt(world, x, y) {
  for (const p of world.planets) {
    if (dist(x, y, p.x, p.y) < p.radius + 85) return p;
  }
  const s = world.station;
  if (dist(x, y, s.x, s.y) < s.radius + 60) return s;
  return null;
}

/**
 * Push a clicked point out of any body it landed inside: a course set to a
 * planet's centre would fly the ship straight into the planet (hull grazes
 * until it dies), so the waypoint lands on the body's edge instead — inside
 * scan range for a planet, inside dock range for the station. The edge point
 * sits on the side the ship approaches from (`fromX, fromY`, usually the
 * ship), so the flight path never crosses the body. A point clear of every
 * body passes through unchanged.
 */
export function edgePoint(world, x, y, fromX, fromY) {
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y);
    const edge = p.radius + 85;
    if (d < edge) {
      const a = Math.atan2(fromY - p.y, fromX - p.x);
      return { x: p.x + Math.cos(a) * edge, y: p.y + Math.sin(a) * edge };
    }
  }
  const s = world.station;
  const ds = dist(x, y, s.x, s.y);
  const sEdge = s.radius + 60;
  if (ds < sEdge) {
    const a = Math.atan2(fromY - s.y, fromX - s.x);
    return { x: s.x + Math.cos(a) * sEdge, y: s.y + Math.sin(a) * sEdge };
  }
  return { x, y };
}

/** Expedition rank by mission time, for the end-of-run summary. */
export function expeditionRank(seconds) {
  if (seconds < 180) return { rank: 'S', title: 'Legend of the Reach' };
  if (seconds < 300) return { rank: 'A', title: 'Master Cartographer' };
  if (seconds < 480) return { rank: 'B', title: 'Journeyman Surveyor' };
  return { rank: 'C', title: 'Apprentice of the Atlas' };
}

/** One drifting rock. `shape` is a fixed polygon so it draws the same every frame. */
function makeAsteroid(rng, id) {
  const angle = rng() * TAU;
  const radius = float(rng, 900, 1950);
  const points = [];
  const n = int(rng, 7, 11);
  for (let i = 0; i < n; i += 1) {
    points.push({ a: (i / n) * TAU, r: float(rng, 0.7, 1.25) });
  }
  return {
    id, kind: 'asteroid',
    x: WORLD.sun.x + Math.cos(angle) * radius,
    y: WORLD.sun.y + Math.sin(angle) * radius,
    radius: float(rng, 16, 34),
    minerals: int(rng, 8, 16),
    depleted: false,
    points,
    spin: float(rng, -0.4, 0.4),
    rotation: rng() * TAU,
    vx: float(rng, -6, 6),
    vy: float(rng, -6, 6),
  };
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    const rng = makeRng(this.seed);
    this.time = 0;
    this.events = EVENT_NONE;
    this.lastEvent = '';
    this.log = [];
    this.surveyed = 0;
    this.planets = PLANETS.map((def) => ({
      ...def,
      angle: def.angle,
      x: WORLD.sun.x + Math.cos(def.angle) * def.orbit,
      y: WORLD.sun.y + Math.sin(def.angle) * def.orbit,
      surveyed: false,
      scanProgress: 0,
      craters: Array.from({ length: 9 }, () => ({
        a: rng() * TAU, d: rng() * 0.62, r: float(rng, 0.06, 0.16),
      })),
    }));
    this.asteroids = Array.from({ length: SPAWNS.asteroids }, (_, i) => makeAsteroid(rng, i));
    this.fuelCells = Array.from({ length: SPAWNS.fuelCells }, (_, i) => ({
      id: `fuel-${i}`, kind: 'fuel',
      x: float(rng, 300, WORLD.width - 300),
      y: float(rng, 300, WORLD.height - 300),
      radius: 12, taken: false, bob: rng() * TAU,
    }));
    this.anomalies = [
      { id: 'anomaly-1', kind: 'anomaly', name: 'DERELICT PROBE', x: 700, y: 900, radius: 16, found: false, data: 50, blurb: 'Derelict probe from an unknown expedition. Its core still hums.' },
      { id: 'anomaly-2', kind: 'anomaly', name: 'SIGNAL SOURCE', x: 3500, y: 1300, radius: 16, found: false, data: 60, blurb: 'A repeating signal in prime numbers. Somebody counted here.' },
      { id: 'anomaly-3', kind: 'anomaly', name: 'ANCIENT RELIC', x: 1200, y: 3400, radius: 16, found: false, data: 80, blurb: 'A relic older than the star. It is warm to the touch.' },
    ];
    this.station = {
      id: 'station', kind: 'station', name: 'HELIOS STATION',
      angle: STATION.angle, radius: STATION.radius,
      x: WORLD.sun.x + Math.cos(STATION.angle) * STATION.orbitRadius,
      y: WORLD.sun.y + Math.sin(STATION.angle) * STATION.orbitRadius,
    };
    this.stars = Array.from({ length: 320 }, () => ({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: float(rng, 0.5, 1.9), tw: rng() * TAU, layer: int(rng, 1, 4),
    }));
    this.nebulae = [
      { x: 900, y: 800, r: 900, color: 'ember' },
      { x: 3300, y: 3000, r: 1000, color: 'teal' },
      { x: 3400, y: 700, r: 750, color: 'orange' },
      { x: 800, y: 3300, r: 800, color: 'ember' },
    ];
    this.particles = [];
    this.floaters = []; // floating number pops ("+40 DATA") — juice that reads in a still
    this.flash = 0;     // full-screen flash tint, 0..1, decays every step
    this.flashColor = '#4ade80';
    this.reduceFx = false; // accessibility: halves particles, skips flash/shake
    this.scanSeconds = SCAN.seconds; // FAST SCANNER upgrade shortens this to 2.5
    this.upgrades = { fuelTank: false, hullPlate: false, fastScan: false };
    this.mineralsRecovered = 0; // mined asteroids + survey bonuses, for the end summary
    this.anomaliesFound = 0;    // precursor relics woken, out of 3
    this.scanTarget = null;   // planet currently being scanned
    this.mineTarget = null;   // asteroid currently being mined
    this.dockCooldown = 0;
    this.hurtCooldown = 0;
    this.sunWarned = false;
  }

  /** A floating number pop above a world point (rises, fades over ~1.6s). */
  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 1.6 });
  }

  /** A short full-screen flash tint (skipped when reduced FX is on). */
  doFlash(color, amount) {
    if (this.reduceFx) return;
    this.flashColor = color;
    this.flash = Math.max(this.flash, amount);
  }
  /** Buy a station upgrade (keys 1/2/3 while docked at Helios). Credits are
   *  the only currency; each upgrade is one-time. Returns { ok, reason }. */
  buyUpgrade(ship, id) {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return { ok: false, reason: 'unknown upgrade' };
    if (this.upgrades[id]) return { ok: false, reason: 'already installed' };
    const d = dist(ship.x, ship.y, this.station.x, this.station.y);
    if (d >= STATION.dockRange + this.station.radius) return { ok: false, reason: 'dock at Helios Station first' };
    if (ship.credits < def.cost) return { ok: false, reason: 'not enough credits' };
    ship.credits -= def.cost;
    this.upgrades[id] = true;
    if (id === 'fuelTank') { ship.fuelMax += 25; ship.fuel = ship.fuelMax; }
    if (id === 'hullPlate') { ship.hullMax += 25; ship.hull = ship.hullMax; }
    if (id === 'fastScan') { this.scanSeconds = 2.5; }
    this.addLog(`UPGRADE — ${def.name} installed (${def.desc})`, 'dock');
    this.lastEvent = `upgrade: ${def.name}`;
    return { ok: true };
  }

  /** Append a line to the discovery log (newest first, capped). */
  addLog(text, kind = 'info') {
    this.log.unshift({ t: this.time, text, kind });
    if (this.log.length > 40) this.log.length = 40;
  }

  nearestPlanet(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.planets) {
      const d = dist(x, y, p.x, p.y) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return { planet: best, gap: bestD };
  }

  nearestAsteroid(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const a of this.asteroids) {
      if (a.depleted) continue;
      const d = dist(x, y, a.x, a.y) - a.radius;
      if (d < bestD) { bestD = d; best = a; }
    }
    return { asteroid: best, gap: bestD };
  }

  /** One fixed step of the simulation. `ship` is the Ship object; `input` is
   *  { thrust, boost, scan, dock, target } from input.js. Returns an event mask. */
  step(dt, ship, input) {
    this.time += dt;
    if (this.dockCooldown > 0) this.dockCooldown -= dt;
    if (this.hurtCooldown > 0) this.hurtCooldown -= dt;
    let events = EVENT_NONE;

    // Planets and the station drift along their orbits.
    for (const p of this.planets) {
      p.angle += p.speed * dt;
      p.x = WORLD.sun.x + Math.cos(p.angle) * p.orbit;
      p.y = WORLD.sun.y + Math.sin(p.angle) * p.orbit;
    }
    this.station.angle += 0.004 * dt;
    this.station.x = WORLD.sun.x + Math.cos(this.station.angle) * STATION.orbitRadius;
    this.station.y = WORLD.sun.y + Math.sin(this.station.angle) * STATION.orbitRadius;

    // Asteroids drift and spin.
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rotation += a.spin * dt;
      if (a.x < 150 || a.x > WORLD.width - 150) a.vx *= -1;
      if (a.y < 150 || a.y > WORLD.height - 150) a.vy *= -1;
    }

    // --- Scanning: hold SCAN near an unsurveyed planet. ---
    const near = this.nearestPlanet(ship.x, ship.y);
    const inScanRange = near.planet && !near.planet.surveyed && near.gap < SCAN.range;
    if (input.scan && inScanRange) {
      this.scanTarget = near.planet;
      near.planet.scanProgress += dt / this.scanSeconds;
      if (near.planet.scanProgress >= 1) {
        near.planet.scanProgress = 1;
        near.planet.surveyed = true;
        this.surveyed += 1;
        ship.data += near.planet.scanData;
        ship.minerals += near.planet.minerals;
        this.mineralsRecovered += near.planet.minerals;
        this.addLog(`SURVEYED ${near.planet.name} — ${near.planet.blurb} (+${near.planet.scanData} data, +${near.planet.minerals} minerals)`, 'survey');
        this.lastEvent = `surveyed ${near.planet.name}`;
        events |= EVENT_SCANNED;
        this.burst(near.planet.x, near.planet.y, near.planet.color, 26);
        this.addFloater(near.planet.x, near.planet.y - near.planet.radius - 40, `+${near.planet.scanData} DATA`, '#4ade80');
        this.doFlash('#4ade80', 0.6);
        if (this.surveyed >= this.planets.length) {
          const timeBonus = Math.max(0, 300 - Math.floor(this.time));
          ship.credits += this.planets.length * 120 + timeBonus;
          events |= EVENT_WON;
        }
      }
    } else {
      this.scanTarget = null;
      // Scan progress decays slowly when you break off.
      for (const p of this.planets) {
        if (!p.surveyed && p.scanProgress > 0) p.scanProgress = Math.max(0, p.scanProgress - dt * 0.15);
      }
    }

    // --- Mining: hold SCAN near a live asteroid. ---
    const nearRock = this.nearestAsteroid(ship.x, ship.y);
    const inMineRange = nearRock.asteroid && nearRock.gap < SCAN.mineRange;
    if (input.scan && inMineRange && !inScanRange) {
      const rock = nearRock.asteroid;
      this.mineTarget = rock;
      rock.mineProgress = (rock.mineProgress ?? 0) + dt / SCAN.mineSeconds;
      if (rock.mineProgress >= 1) {
        rock.depleted = true;
        ship.minerals += rock.minerals;
        this.mineralsRecovered += rock.minerals;
        this.addLog(`MINED ASTEROID — +${rock.minerals} minerals (cargo ${ship.minerals})`, 'mine');
        this.lastEvent = `mined +${rock.minerals} minerals`;
        events |= EVENT_MINED;
        this.burst(rock.x, rock.y, '#fbbf24', 18);
        this.addFloater(rock.x, rock.y - rock.radius - 24, `+${rock.minerals} MIN`, '#fbbf24');
      }
    } else {
      this.mineTarget = null;
      for (const a of this.asteroids) if (a.mineProgress) a.mineProgress = 0;
    }

    // --- Docking: press DOCK near Helios Station: refuel + sell minerals. ---
    const dStation = dist(ship.x, ship.y, this.station.x, this.station.y);
    if (input.dock && dStation < STATION.dockRange + this.station.radius && this.dockCooldown <= 0) {
      this.dockCooldown = 1.5;
      const sold = ship.minerals;
      const earned = sold * 2;
      ship.credits += earned;
      ship.minerals = 0;
      ship.fuel = ship.fuelMax;
      this.addLog(`DOCKED HELIOS STATION — refuelled to 100, sold ${sold} minerals for ${earned} credits`, 'dock');
      this.lastEvent = `docked: +${earned} credits, fuel 100`;
      events |= EVENT_DOCKED;
      this.addFloater(this.station.x, this.station.y - this.station.radius - 30, `+${earned} CR`, '#67e8f9');
      this.doFlash('#67e8f9', 0.5);
    }

    // --- Pickups: fuel cells and anomalies, on touch. ---
    for (const cell of this.fuelCells) {
      if (cell.taken) continue;
      if (dist(ship.x, ship.y, cell.x, cell.y) < ship.radius + cell.radius + 6) {
        cell.taken = true;
        ship.fuel = Math.min(ship.fuelMax, ship.fuel + 20);
        this.addLog('FUEL CELL collected (+20 fuel)', 'fuel');
        this.lastEvent = 'fuel cell +20';
        events |= EVENT_FUEL;
        this.burst(cell.x, cell.y, '#4ade80', 12);
        this.addFloater(cell.x, cell.y - 28, '+20 FUEL', '#4ade80');
      }
    }
    for (const an of this.anomalies) {
      if (an.found) continue;
      if (dist(ship.x, ship.y, an.x, an.y) < ship.radius + an.radius + 10) {
        an.found = true;
        this.anomaliesFound += 1;
        ship.data += an.data;
        this.addLog(`ANOMALY — ${an.name}: ${an.blurb} (+${an.data} data)`, 'anomaly');
        this.lastEvent = `anomaly: ${an.name}`;
        events |= EVENT_ANOMALY;
        this.burst(an.x, an.y, '#c084fc', 22);
        this.addFloater(an.x, an.y - 30, `+${an.data} DATA`, '#c084fc');
      }
    }

    // --- Hazards: sun heat, asteroid and planet bumps. ---
    const dSun = dist(ship.x, ship.y, WORLD.sun.x, WORLD.sun.y);
    if (dSun < WORLD.sun.radius + 130) {
      if (!this.sunWarned) {
        this.sunWarned = true;
        this.addLog('WARNING — solar corona! Hull taking heat damage. Pull away!', 'warn');
      }
      ship.hull -= 12 * dt;
      if (this.hurtCooldown <= 0) { events |= EVENT_HURT; this.hurtCooldown = 0.5; }
    } else {
      this.sunWarned = false;
    }
    if (this.hurtCooldown <= 0) {
      for (const a of this.asteroids) {
        const d = dist(ship.x, ship.y, a.x, a.y);
        if (d < ship.radius + a.radius - 2) {
          ship.hull -= 8;
          this.hurtCooldown = 1;
          this.addLog('HULL HIT — asteroid collision (−8 hull)', 'warn');
          events |= EVENT_HURT;
          this.burst(ship.x, ship.y, '#f87171', 14);
          // Bounce the ship off the rock.
          const nx = (ship.x - a.x) / (d || 1);
          const ny = (ship.y - a.y) / (d || 1);
          ship.vx = nx * 180;
          ship.vy = ny * 180;
          break;
        }
      }
      if (!(events & EVENT_HURT)) {
        for (const p of this.planets) {
          const d = dist(ship.x, ship.y, p.x, p.y);
          if (d < ship.radius + p.radius - 4) {
            ship.hull -= 6;
            this.hurtCooldown = 1;
            this.addLog(`HULL GRAZE — clipped ${p.name} (−6 hull)`, 'warn');
            events |= EVENT_HURT;
            const nx = (ship.x - p.x) / (d || 1);
            const ny = (ship.y - p.y) / (d || 1);
            ship.vx = nx * 200;
            ship.vy = ny * 200;
            break;
          }
        }
      }
    }

    // --- Losing: hull gone, or fuel gone and adrift. ---
    if (ship.hull <= 0) {
      ship.hull = 0;
      events |= EVENT_LOST;
      this.lastEvent = 'hull destroyed';
    } else if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12 && dStation > STATION.dockRange + this.station.radius) {
      events |= EVENT_LOST;
      this.lastEvent = 'stranded without fuel';
    }

    // Particles age out.
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Floating number pops rise and fade out.
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }

    // The flash tint decays.
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.8);

    this.events = events;
    return events;
  }

  burst(x, y, color, count) {
    if (this.reduceFx) count = Math.ceil(count / 2);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 160;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.7, color, size: 2 + Math.random() * 3 });
    }
  }

  /** Exhaust puff behind the ship, called from the ship step. */
  exhaust(x, y, vx, vy, color) {
    this.particles.push({ x, y, vx: vx * 0.3, vy: vy * 0.3, life: 0.4, color, size: 2.5 });
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }
}
