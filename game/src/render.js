// Ember Atlas — everything the eye sees, drawn on one canvas.
// The look is the point of the game: a rich starfield, glowing planets with
// names, a bright ship with a live exhaust trail, and a minimap. All art is
// procedural — no image files, no network.
import { WORLD, SHIP, SCAN, STATION, COLORS, UPGRADES } from './config.js';

const TAU = Math.PI * 2;

/** Camera: world point at the centre of the screen, plus zoom. */
export function makeCamera() {
  return { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 1 };
}

/**
 * The system map (minimap) geometry, shared by the drawing code, the
 * click-to-fly handler in main.js and the tests. The map is a square in the
 * bottom-left corner; one screen pixel stands for WORLD.width / size world
 * units on each axis (the world is square, so the mapping is uniform).
 */
export const MINIMAP = { size: 168, margin: 14 };

export function minimapRect(w, h) {
  return { x0: MINIMAP.margin, y0: h - MINIMAP.size - MINIMAP.margin, size: MINIMAP.size };
}

export function minimapContains(sx, sy, w, h) {
  const r = minimapRect(w, h);
  return sx >= r.x0 && sx <= r.x0 + r.size && sy >= r.y0 && sy <= r.y0 + r.size;
}

/** Convert a point clicked on the minimap to the world point it stands for. */
export function minimapPointToWorld(sx, sy, w, h) {
  const r = minimapRect(w, h);
  const k = WORLD.width / r.size;
  return { x: (sx - r.x0) * k, y: (sy - r.y0) * k };
}

/** Convert a world point to where it is drawn on the minimap. */
export function worldToMinimap(wx, wy, w, h) {
  const r = minimapRect(w, h);
  const k = r.size / WORLD.width;
  return { x: r.x0 + wx * k, y: r.y0 + wy * k };
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function radialGlow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  circle(ctx, x, y, r);
  ctx.fill();
}

function drawBackground(ctx, cam, world, time, w, h) {
  // Deep-space vertical gradient.
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COLORS.spaceTop);
  g.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Nebula blobs, fixed in world space, drawn through the camera.
  const nebulaColors = { ember: COLORS.nebulaEmber, teal: COLORS.nebulaTeal, orange: COLORS.nebulaOrange };
  for (const n of world.nebulae) {
    const sx = (n.x - cam.x) * cam.zoom + w / 2;
    const sy = (n.y - cam.y) * cam.zoom + h / 2;
    radialGlow(ctx, sx, sy, n.r * cam.zoom, nebulaColors[n.color]);
  }

  // Stars in three parallax layers.
  for (const s of world.stars) {
    const depth = [0.25, 0.5, 1][s.layer - 1];
    const sx = (((s.x - cam.x * depth) % WORLD.width) + WORLD.width) % WORLD.width;
    const sy = (((s.y - cam.y * depth) % WORLD.height) + WORLD.height) % WORLD.height;
    const px = (sx / WORLD.width) * w;
    const py = (sy / WORLD.height) * h;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = tw * (0.4 + s.layer * 0.2);
    ctx.fillStyle = s.layer === 3 ? '#ffffff' : '#bcd8ff';
    ctx.fillRect(px, py, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, cam, world, time, w, h) {
  const sx = (WORLD.sun.x - cam.x) * cam.zoom + w / 2;
  const sy = (WORLD.sun.y - cam.y) * cam.zoom + h / 2;
  const r = WORLD.sun.radius * cam.zoom;
  radialGlow(ctx, sx, sy, r * 2.6, 'rgba(255, 176, 32, 0.55)');
  radialGlow(ctx, sx, sy, r * 1.5, 'rgba(255, 120, 20, 0.75)');
  const g = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.25, r * 0.1, sx, sy, r);
  g.addColorStop(0, '#fff7cc');
  g.addColorStop(0.55, '#ffb020');
  g.addColorStop(1, '#ff5e00');
  ctx.fillStyle = g;
  circle(ctx, sx, sy, r);
  ctx.fill();
  // Corona flicker.
  ctx.strokeStyle = `rgba(255, 200, 90, ${0.25 + 0.1 * Math.sin(time * 3)})`;
  ctx.lineWidth = 2;
  circle(ctx, sx, sy, r * 1.12);
  ctx.stroke();
  label(ctx, 'SOL', sx, sy - r - 14, '#ffd23e');
}

function drawPlanet(ctx, cam, p, time, w, h) {
  const sx = (p.x - cam.x) * cam.zoom + w / 2;
  const sy = (p.y - cam.y) * cam.zoom + h / 2;
  const r = p.radius * cam.zoom;
  // Atmosphere glow.
  radialGlow(ctx, sx, sy, r * 1.7, p.color + '44');
  // Body.
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  g.addColorStop(0, p.accent);
  g.addColorStop(0.45, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  circle(ctx, sx, sy, r);
  ctx.fill();
  // Surface marks.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const c of p.craters) {
    const cx = sx + Math.cos(c.a) * c.d * r;
    const cy = sy + Math.sin(c.a) * c.d * r;
    circle(ctx, cx, cy, Math.max(2, c.r * r));
    ctx.fill();
  }
  if (p.rings) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.75)';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.65, r * 0.42, -0.35, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.85, r * 0.5, -0.35, 0, TAU);
    ctx.stroke();
  }
  // Surveyed checkmark ring.
  if (p.surveyed) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    circle(ctx, sx, sy, r + 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  label(ctx, p.name, sx, sy - r - 14, p.surveyed ? '#4ade80' : '#ffffff');
  if (!p.surveyed) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.resource.toUpperCase(), sx, sy + r + 18);
  } else {
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ SURVEYED', sx, sy + r + 18);
  }
}

function label(ctx, text, x, y, color) {
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(2, 6, 20, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawStation(ctx, cam, world, w, h) {
  const s = world.station;
  const sx = (s.x - cam.x) * cam.zoom + w / 2;
  const sy = (s.y - cam.y) * cam.zoom + h / 2;
  radialGlow(ctx, sx, sy, 70, 'rgba(103, 232, 249, 0.25)');
  ctx.fillStyle = '#0e7490';
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2;
  // Ring + hub.
  circle(ctx, sx, sy, s.radius);
  ctx.fill();
  ctx.stroke();
  circle(ctx, sx, sy, 10);
  ctx.fillStyle = '#a5f3fc';
  ctx.fill();
  ctx.strokeStyle = '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(sx - s.radius - 14, sy);
  ctx.lineTo(sx + s.radius + 14, sy);
  ctx.moveTo(sx, sy - s.radius - 14);
  ctx.lineTo(sx, sy + s.radius + 14);
  ctx.stroke();
  label(ctx, 'HELIOS STATION', sx, sy - s.radius - 14, '#67e8f9');
}

function drawAsteroid(ctx, cam, a, w, h) {
  const sx = (a.x - cam.x) * cam.zoom + w / 2;
  const sy = (a.y - cam.y) * cam.zoom + h / 2;
  const r = a.radius * cam.zoom;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.rotation);
  ctx.beginPath();
  for (let i = 0; i < a.points.length; i += 1) {
    const pt = a.points[i];
    const px = Math.cos(pt.a) * pt.r * r;
    const py = Math.sin(pt.a) * pt.r * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = a.depleted ? '#3f3f46' : '#78716c';
  ctx.fill();
  ctx.strokeStyle = a.depleted ? '#52525b' : '#a8a29e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  if (!a.depleted) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`◆ ${a.minerals}`, sx, sy - r - 6);
  }
}

function drawShip(ctx, cam, ship, world, w, h) {
  const sx = (ship.x - cam.x) * cam.zoom + w / 2;
  const sy = (ship.y - cam.y) * cam.zoom + h / 2;
  radialGlow(ctx, sx, sy, 46, 'rgba(103, 232, 249, 0.18)');
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.thrusting) {
    const fl = 16 + Math.random() * 10 + (ship.boosting ? 10 : 0);
    ctx.fillStyle = ship.boosting ? '#67e8f9' : '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 2, -6);
    ctx.lineTo(-SHIP.radius - fl, 0);
    ctx.lineTo(-SHIP.radius + 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with swept wings.
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 6, 0);
  ctx.lineTo(-SHIP.radius + 2, -11);
  ctx.lineTo(-SHIP.radius + 8, 0);
  ctx.lineTo(-SHIP.radius + 2, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#22d3ee';
  circle(ctx, 4, 0, 4.5);
  ctx.fill();
  ctx.restore();

  // Waypoint marker.
  if (ship.waypoint) {
    const wx = (ship.waypoint.x - cam.x) * cam.zoom + w / 2;
    const wy = (ship.waypoint.y - cam.y) * cam.zoom + h / 2;
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 16, wy);
    ctx.lineTo(wx - 6, wy);
    ctx.moveTo(wx + 6, wy);
    ctx.lineTo(wx + 16, wy);
    ctx.moveTo(wx, wy - 16);
    ctx.lineTo(wx, wy - 6);
    ctx.moveTo(wx, wy + 6);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();
  }
}

function drawParticles(ctx, cam, world, w, h) {
  for (const p of world.particles) {
    const sx = (p.x - cam.x) * cam.zoom + w / 2;
    const sy = (p.y - cam.y) * cam.zoom + h / 2;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawScanRing(ctx, cam, world, w, h) {
  const p = world.scanTarget;
  if (p) {
    const sx = (p.x - cam.x) * cam.zoom + w / 2;
    const sy = (p.y - cam.y) * cam.zoom + h / 2;
    const r = (p.radius + 26) * cam.zoom;
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
    ctx.lineWidth = 5;
    circle(ctx, sx, sy, r);
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + p.scanProgress * TAU);
    ctx.stroke();
    label(ctx, `SCANNING ${p.name} ${Math.floor(p.scanProgress * 100)}%`, sx, sy - r - 16, '#4ade80');
  }
  const rock = world.mineTarget;
  if (rock) {
    const sx = (rock.x - cam.x) * cam.zoom + w / 2;
    const sy = (rock.y - cam.y) * cam.zoom + h / 2;
    const r = (rock.radius + 18) * cam.zoom;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + (rock.mineProgress ?? 0) * TAU);
    ctx.stroke();
    label(ctx, `MINING ${Math.floor((rock.mineProgress ?? 0) * 100)}%`, sx, sy - r - 12, '#fbbf24');
  }
}

function drawPrompts(ctx, cam, ship, world, w, h) {
  const near = world.nearestPlanet(ship.x, ship.y);
  const dStation = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  let text = null;
  let sub = null;
  if (near.planet && !near.planet.surveyed && near.gap < SCAN.range + 40) {
    text = `HOLD  SPACE  TO SCAN ${near.planet.name}`;
  } else if (dStation < STATION.dockRange + world.station.radius + 40) {
    text = 'PRESS  E  TO DOCK — REFUEL & SELL';
    const offers = UPGRADES.filter((u) => !world.upgrades[u.id])
      .map((u) => `${u.key} ${u.name} ${u.cost}cr`).join('  ·  ');
    if (offers) sub = offers;
  }
  if (text) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(text).width;
    const x = w / 2;
    const y = h - 64;
    ctx.fillStyle = 'rgba(6, 14, 34, 0.8)';
    ctx.fillRect(x - tw / 2 - 14, y - 22, tw + 28, 32);
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.strokeRect(x - tw / 2 - 14, y - 22, tw + 28, 32);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(text, x, y);
    if (sub) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      const sw = ctx.measureText(sub).width;
      ctx.fillStyle = 'rgba(6, 14, 34, 0.8)';
      ctx.fillRect(x - sw / 2 - 12, y + 14, sw + 24, 28);
      ctx.strokeStyle = COLORS.hudBorder;
      ctx.strokeRect(x - sw / 2 - 12, y + 14, sw + 24, 28);
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(sub, x, y + 34);
    }
  }
}

function drawMinimap(ctx, world, ship, w, h) {
  const { x0, y0, size } = minimapRect(w, h);
  const kx = size / WORLD.width;
  const ky = size / WORLD.height;
  ctx.fillStyle = 'rgba(6, 14, 34, 0.8)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0, y0, size, size);
  // Sun.
  ctx.fillStyle = '#ffb020';
  circle(ctx, x0 + WORLD.sun.x * kx, y0 + WORLD.sun.y * ky, 5);
  ctx.fill();
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? '#4ade80' : p.color;
    circle(ctx, x0 + p.x * kx, y0 + p.y * ky, p.surveyed ? 4 : 3.5);
    ctx.fill();
  }
  ctx.fillStyle = '#67e8f9';
  ctx.fillRect(x0 + world.station.x * kx - 3, y0 + world.station.y * ky - 3, 6, 6);
  // Active waypoint, so a click on the map reads back on the map.
  if (ship.waypoint) {
    const wx = x0 + ship.waypoint.x * kx;
    const wy = y0 + ship.waypoint.y * ky;
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 5, wy - 5); ctx.lineTo(wx + 5, wy + 5);
    ctx.moveTo(wx + 5, wy - 5); ctx.lineTo(wx - 5, wy + 5);
    ctx.stroke();
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x0 + ship.x * kx, y0 + ship.y * ky);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d8f6ff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x0 + 6, y0 + 13);
  ctx.fillStyle = '#7fb8c9';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('CLICK MAP TO FLY', x0 + 6, y0 + size - 6);
}

/** Floating number pops (scan/mining/dock payouts) — the juice that reads in
 *  a still screenshot. Drawn in world space, rising and fading. */
function drawFloaters(ctx, cam, world, w, h) {
  for (const f of world.floaters) {
    const sx = (f.x - cam.x) * cam.zoom + w / 2;
    const sy = (f.y - cam.y) * cam.zoom + h / 2;
    const a = Math.max(0, Math.min(1, f.life / 0.5));
    ctx.globalAlpha = a;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 6, 20, 0.9)';
    ctx.strokeText(f.text, sx, sy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1;
}

/** Draw one frame of the live game. */
export function render(ctx, cam, world, ship, time, w, h) {
  ctx.clearRect(0, 0, w, h);
  drawBackground(ctx, cam, world, time, w, h);
  drawSun(ctx, cam, world, time, w, h);
  for (const p of world.planets) drawPlanet(ctx, cam, p, time, w, h);
  drawStation(ctx, cam, world, w, h);
  for (const a of world.asteroids) drawAsteroid(ctx, cam, a, w, h);
  for (const cell of world.fuelCells) {
    if (cell.taken) continue;
    const sx = (cell.x - cam.x) * cam.zoom + w / 2;
    const sy = (cell.y - cam.y) * cam.zoom + h / 2 + Math.sin(time * 2 + cell.bob) * 3;
    radialGlow(ctx, sx, sy, 22, 'rgba(74, 222, 128, 0.35)');
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(sx - 7, sy - 7, 14, 14);
    ctx.fillStyle = '#052e16';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F', sx, sy + 4);
  }
  for (const an of world.anomalies) {
    if (an.found) continue;
    const sx = (an.x - cam.x) * cam.zoom + w / 2;
    const sy = (an.y - cam.y) * cam.zoom + h / 2;
    const pulse = 1 + 0.15 * Math.sin(time * 2.5);
    radialGlow(ctx, sx, sy, 30 * pulse, 'rgba(192, 132, 252, 0.4)');
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 12 * pulse, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#e9d5ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', sx, sy + 4);
  }
  drawParticles(ctx, cam, world, w, h);
  drawFloaters(ctx, cam, world, w, h);
  drawShip(ctx, cam, ship, world, w, h);
  drawScanRing(ctx, cam, world, w, h);
  drawPrompts(ctx, cam, ship, world, w, h);
  drawMinimap(ctx, world, ship, w, h);
  // Full-screen flash tint (scan-complete / dock / win): a short, bright
  // pulse that reads in a still frame taken at the right moment.
  if (world.flash > 0) {
    ctx.fillStyle = world.flashColor;
    ctx.globalAlpha = Math.min(0.28, world.flash * 0.28);
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}
