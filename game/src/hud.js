// Ember Atlas — the heads-up display: resource bars, figures, mission
// objective and the discovery log, all as DOM so the text stays crisp in
// screenshots. One update() call per frame; cheap DOM writes only when values
// actually change.
import { UPGRADES } from './config.js';

const UPGRADE_MARKS = { fuelTank: '⛽', hullPlate: '🛡', fastScan: '⚡' };

function barFill(el, frac, good, warn) {
  const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
  el.style.width = `${pct}%`;
  el.style.background = pct <= warn ? '#f87171' : pct <= good ? '#fbbf24' : '#4ade80';
}

export class Hud {
  constructor(world) {
    this.world = world;
    this.el = {
      fuel: document.getElementById('hud-fuel'),
      fuelNum: document.getElementById('hud-fuel-num'),
      hull: document.getElementById('hud-hull'),
      hullNum: document.getElementById('hud-hull-num'),
      minerals: document.getElementById('hud-minerals'),
      data: document.getElementById('hud-data'),
      credits: document.getElementById('hud-credits'),
      upgrades: document.getElementById('hud-upgrades'),
      time: document.getElementById('hud-time'),
      objective: document.getElementById('hud-objective'),
      log: document.getElementById('log-list'),
      toast: document.getElementById('toast'),
    };
    this.cache = {};
    this.logCount = -1;
    this.toastTimer = null;
  }

  set(id, value) {
    if (this.cache[id] !== value) {
      this.cache[id] = value;
      this.el[id].textContent = value;
    }
  }

  update(ship) {
    barFill(this.el.fuel, ship.fuel / ship.fuelMax, 50, 20);
    barFill(this.el.hull, ship.hull / ship.hullMax, 50, 25);
    this.set('fuelNum', `${Math.ceil(ship.fuel)}`);
    this.set('hullNum', `${Math.ceil(ship.hull)}`);
    this.set('minerals', `${ship.minerals}`);
    this.set('data', `${ship.data}`);
    this.set('credits', `${ship.credits}`);
    const owned = UPGRADES.filter((u) => this.world.upgrades[u.id]).map((u) => UPGRADE_MARKS[u.id]);
    this.set('upgrades', owned.length ? owned.join(' ') : '—');
    const t = Math.floor(this.world.time);
    this.set('time', `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    this.set('objective', `ATLAS ${this.world.surveyed} / ${this.world.planets.length} WORLDS`);
    if (this.world.log.length !== this.logCount) {
      this.logCount = this.world.log.length;
      this.el.log.innerHTML = this.world.log.slice(0, 8).map((entry) => {
        const mm = String(Math.floor(entry.t / 60)).padStart(2, '0');
        const ss = String(Math.floor(entry.t % 60)).padStart(2, '0');
        return `<li class="log-${entry.kind}"><span class="log-time">${mm}:${ss}</span> ${entry.text}</li>`;
      }).join('');
    }
  }

  /** Big centre toast, e.g. "SURVEYED FERRUM +40 DATA". Fades on its own. */
  toast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 2600);
  }
}
