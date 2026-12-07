// Ember Atlas — boot, game loop and screens.
// Owns the canvas, the camera, the fixed-step loop and the four screens
// (title, playing, paused, won/lost). The rules live in world.js, the ship in
// ship.js, the drawing in render.js — this file only wires them together.
import { World, EVENT_SCANNED, EVENT_MINED, EVENT_DOCKED, EVENT_ANOMALY, EVENT_FUEL, EVENT_HURT, EVENT_WON, EVENT_LOST, edgePoint, bodyAt, expeditionRank } from './world.js';
import { Ship } from './ship.js';
import { Input } from './input.js';
import { render, makeCamera, minimapRect, minimapContains, minimapPointToWorld, worldToMinimap } from './render.js';
import { Hud } from './hud.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';
import { WORLD, UPGRADES } from './config.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') ?? 1) || 1;
const SHOT = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = new World(SEED);
const ship = new Ship();
const input = new Input(canvas);
const hud = new Hud(world);
const sfx = new Sfx();
const cam = makeCamera();

let screen = 'title'; // 'title' | 'play' | 'paused' | 'won' | 'lost'
let loseReason = '';
let accumulator = 0;
let lastTime = performance.now();
let shotStaged = false;

// --- Game feel (trauma shake + hit-stop + reduced FX). The simulation never
// sees these: trauma only offsets the camera at render time, and hit-stop
// only pauses the fixed-step accumulator for a few real milliseconds.
let trauma = 0; // 0..1, decays in real time, squared so light hits barely move
let hitStopUntil = 0;
let reduceFx = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
world.reduceFx = reduceFx;

function addTrauma(amount) {
  if (reduceFx) return;
  trauma = Math.min(1, trauma + amount);
}

function hitStop(seconds) {
  if (reduceFx) return;
  const until = performance.now() + seconds * 1000;
  if (until > hitStopUntil) hitStopUntil = until;
}

const overlays = {
  title: document.getElementById('overlay-title'),
  won: document.getElementById('overlay-won'),
  lost: document.getElementById('overlay-lost'),
  paused: document.getElementById('overlay-paused'),
};

function showOverlay(name) {
  for (const [key, el] of Object.entries(overlays)) {
    el.classList.toggle('hidden', key !== name);
  }
}

const MISSION_BRIEF = "CAPTAIN'S LOG — the Kestrel enters the Halcyon Reach. Chart 6 worlds, wake 3 relics, bring the atlas home.";

function startGame() {
  world.reset();
  ship.reset();
  world.addLog(MISSION_BRIEF, 'info');
  screen = 'play';
  showOverlay(null);
  sfx.ensure();
}

/** The expedition summary shown on the win/lose cards: worlds charted,
// discoveries, resources, time and rank. */
function summaryText(won) {
  const base = `Charted ${world.surveyed} / 6 worlds in ${fmtTime(world.time)} — ${ship.data} data, ${ship.credits} credits. Relics ${world.anomaliesFound}/3 · minerals ${world.mineralsRecovered}.`;
  if (!won) return `${base} The atlas stays unfinished.`;
  const r = expeditionRank(world.time);
  return `${base} Rank ${r.rank} — ${r.title}.`;
}

function endGame(won, reason) {
  screen = won ? 'won' : 'lost';
  if (won) {
    document.getElementById('win-stats').textContent = summaryText(true);
    sfx.win();
  } else {
    loseReason = reason;
    document.getElementById('lose-reason').textContent = reason;
    document.getElementById('lose-stats').textContent = summaryText(false);
    sfx.lose();
  }
  showOverlay(screen);
}

function fmtTime(t) {
  const s = Math.floor(t);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function handleEvents(events) {
  if (events & EVENT_SCANNED) {
    hud.toast(world.lastEvent.toUpperCase());
    sfx.surveyed();
    addTrauma(0.15);
    hitStop(0.05);
  }
  if (events & EVENT_MINED) { hud.toast(world.lastEvent.toUpperCase()); sfx.mine(); addTrauma(0.15); }
  if (events & EVENT_DOCKED) { hud.toast(world.lastEvent.toUpperCase()); sfx.dock(); }
  if (events & EVENT_ANOMALY) { hud.toast(world.lastEvent.toUpperCase()); sfx.surveyed(); addTrauma(0.15); }
  if (events & EVENT_FUEL) { hud.toast(world.lastEvent.toUpperCase()); sfx.scan(); }
  if (events & EVENT_HURT) { sfx.hurt(); addTrauma(0.35); }
  if (events & EVENT_WON) {
    world.burst(ship.x, ship.y, '#fde68a', 60);
    world.doFlash('#fde68a', 0.7);
    addTrauma(0.5);
    endGame(true);
  } else if (events & EVENT_LOST) {
    world.burst(ship.x, ship.y, '#f87171', 40);
    addTrauma(1.0);
    endGame(false, world.lastEvent === 'hull destroyed' ? 'Hull destroyed.' : 'Stranded without fuel.');
  }
}

function stepGame() {
  // Mouse click becomes a world-space waypoint. A click on the system map
  // flies to the world point the map shows (the only way to reach a planet
  // that is off-screen); a click anywhere else flies to the clicked point
  // under the camera.
  if (input.click) {
    const rect = canvas.getBoundingClientRect();
    const sx = input.click.x - rect.left;
    const sy = input.click.y - rect.top;
    let target;
    if (minimapContains(sx, sy, window.innerWidth, window.innerHeight)) {
      target = minimapPointToWorld(sx, sy, window.innerWidth, window.innerHeight);
    } else {
      target = {
        x: cam.x + (sx - rect.width / 2) / cam.zoom,
        y: cam.y + (sy - rect.height / 2) / cam.zoom,
      };
    }
    // Clicking a world (or the station) means "fly there and stay with it":
    // the ship tracks the body's orbit, so a scan holds while the world
    // moves. Clicking empty space is a plain fixed waypoint.
    ship.follow = bodyAt(world, target.x, target.y);
    ship.waypoint = ship.follow
      ? edgePoint(world, target.x, target.y, ship.x, ship.y)
      : target;
    input.click = null;
    sfx.ensure();
  }
  const actions = input.actions();
  ship.step(STEP, input.keys, world);
  const events = world.step(STEP, ship, actions);
  handleEvents(events);
  // Camera follows the ship.
  cam.x = ship.x;
  cam.y = ship.y;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

input.onKey = (code) => {
  sfx.ensure();
  if (code === 'enter' && screen === 'title') { startGame(); return; }
  if (code === 'r' && (screen === 'play' || screen === 'paused' || screen === 'won' || screen === 'lost')) { startGame(); return; }
  if (screen === 'play' && ['1', '2', '3'].includes(code)) {
    const def = UPGRADES.find((u) => u.key === code);
    if (def) {
      const res = world.buyUpgrade(ship, def.id);
      if (res.ok) { hud.toast(`UPGRADE: ${def.name}`); sfx.dock(); }
      else hud.toast(res.reason.toUpperCase());
    }
    return;
  }
  if (code === 'f') {
    reduceFx = !reduceFx;
    world.reduceFx = reduceFx;
    if (reduceFx) { trauma = 0; world.flash = 0; }
    hud.toast(reduceFx ? 'REDUCED FX ON' : 'REDUCED FX OFF');
    return;
  }
  if (code === 'p' || code === 'escape') {
    if (screen === 'play') { screen = 'paused'; showOverlay('paused'); }
    else if (screen === 'paused') { screen = 'play'; showOverlay(null); }
    return;
  }
  if (code === 'm') { sfx.muted = !sfx.muted; return; }
};

// Title-screen buttons.
document.getElementById('btn-launch').addEventListener('click', () => startGame());
document.getElementById('btn-again').addEventListener('click', () => startGame());
document.getElementById('btn-retry').addEventListener('click', () => startGame());
document.getElementById('btn-resume').addEventListener('click', () => { screen = 'play'; showOverlay(null); });

// Screenshot mode: stage a real scene, then freeze on it (no loop input).
if (SHOT) {
  const staged = stageShot(SHOT, world, ship);
  // The mission brief is the log's first line (t = 0), whatever the scene.
  world.log.push({ t: 0, text: MISSION_BRIEF, kind: 'info' });
  screen = staged.screen === 'title' ? 'title' : staged.screen;
  if (screen === 'title') showOverlay('title');
  else if (screen === 'won') {
    document.getElementById('win-stats').textContent = summaryText(true);
    showOverlay('won');
  } else {
    showOverlay(null);
  }
  cam.x = ship.x;
  cam.y = ship.y;
  // Title card covers the centre: shift the camera so the ship and its planet
  // sit clear of it, on the right side of the frame.
  if (screen === 'title') cam.x = ship.x - 500;
  hud.update(ship);
  render(ctx, cam, world, ship, world.time, window.innerWidth, window.innerHeight);
  shotStaged = true;
  document.title = `Ember Atlas — shot ${SHOT}`;
} else {
  world.addLog(MISSION_BRIEF, 'info');
  showOverlay('title');
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (shotStaged) return; // frozen screenshot frame
  if (screen === 'play' && now >= hitStopUntil) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepGame();
      if (screen !== 'play') break;
    }
  }
  cam.x = ship.x;
  cam.y = ship.y;
  // Trauma shake: decays in real time (never freezes off-centre during a
  // hit-stop), squared so light hits barely move, snapped back to exactly
  // zero when it reaches zero. Summed sines at unrelated rates, camera
  // offset only — the simulation never sees it.
  if (trauma > 0) trauma = Math.max(0, trauma - dt * 1.6);
  const shake = trauma * trauma;
  const renderCam = {
    x: cam.x + shake * 11 * (Math.sin(now * 0.091) + Math.sin(now * 0.053) * 0.6),
    y: cam.y + shake * 11 * (Math.cos(now * 0.083) + Math.sin(now * 0.061) * 0.6),
    zoom: cam.zoom,
  };
  hud.update(ship);
  render(ctx, shake > 0 ? renderCam : cam, world, ship, world.time, window.innerWidth, window.innerHeight);
}
requestAnimationFrame(frame);

// Test hook: the play-test script drives and inspects the live game through
// this handle (not part of the game itself).
window.__starward = {
  world, ship,
  get screen() { return screen; },
  get trauma() { return trauma; },
  get reduceFx() { return reduceFx; },
  startGame, cam,
  minimapRect: () => minimapRect(window.innerWidth, window.innerHeight),
  minimapPointToWorld: (sx, sy) => minimapPointToWorld(sx, sy, window.innerWidth, window.innerHeight),
  worldToMinimap: (wx, wy) => worldToMinimap(wx, wy, window.innerWidth, window.innerHeight),
};
