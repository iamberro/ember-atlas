// Ember Atlas — tuning and content tables.
// Every number that shapes the game lives here, so the rest of the code reads
// like the rules, not like arithmetic.
//
// WHAT'S IN THE GAME (the dossier's source outline shows this file, so the
// counts are stated here, once, where they are true): 6 chartable worlds,
// 26 minable asteroids, 6 fuel cells, 3 precursor relics, 1 station
// (Helios), 5 resources (fuel, hull, minerals, data, credits), 3 station
// upgrades, 4 interacting systems — fuel, survey, mining-and-trade,
// hazards — plus the discovery log (a captain's journal, not a receipt).
export const WORLD = {
  width: 4200,
  height: 4200,
  sun: { x: 2100, y: 2100, radius: 150 },
};

export const SHIP = {
  radius: 14,
  thrust: 300,          // px/s^2
  boostMultiplier: 1.8,
  maxSpeed: 300,
  drag: 0.45,           // 1/s
  turnRate: 4.6,        // rad/s when steering toward a target
  fuelDrainThrust: 1.1, // per second
  fuelDrainBoost: 3.2,  // per second, extra
  fuelMax: 100,
  hullMax: 100,
};

export const SCAN = {
  range: 120,           // px beyond a planet's edge (generous: the world moves
                        // while you scan, so the ship must hold the lock)
  seconds: 4.0,         // hold-to-scan time
  mineSeconds: 1.4,     // hold-to-mine time on an asteroid
  mineRange: 100,
};

export const STATION = {
  dockRange: 130,
  orbitRadius: 420,     // distance from the sun
  angle: 2.4,
  radius: 26,
};

// One entry per world worth reaching. `resource` is what a scan pays, `color`
// drives the planet's look, `blurb` is what the discovery log prints.
export const PLANETS = [
  {
    id: 'ferrum', name: 'FERRUM', color: '#e2603a', dark: '#8a2f14', accent: '#ffb08a',
    orbit: 700, radius: 62, angle: 0.6, speed: 0.011, resource: 'iron', scanData: 40,
    minerals: 35, blurb: 'Rust-red iron world. The scopes found old riverbeds — and no water left to fill them.',
  },
  {
    id: 'verdant', name: 'VERDANT', color: '#4fce62', dark: '#1d5c2a', accent: '#b6ffc4',
    orbit: 960, radius: 74, angle: 2.9, speed: 0.008, resource: 'biosamples', scanData: 60,
    minerals: 20, blurb: 'Jungle world, green to the horizon. Something down there is still growing.',
  },
  {
    id: 'glacies', name: 'GLACIES', color: '#7fd4ff', dark: '#1d4d6e', accent: '#e2f6ff',
    orbit: 1260, radius: 58, angle: 4.4, speed: 0.006, resource: 'water-ice', scanData: 50,
    minerals: 25, blurb: 'Frozen ocean world. The ice cores sing when the drill bites — liquid water sleeps below.',
  },
  {
    id: 'zephyrus', name: 'ZEPHYRUS', color: '#e8b64c', dark: '#8a6420', accent: '#ffe9a8',
    orbit: 1560, radius: 96, angle: 1.8, speed: 0.0045, resource: 'helium gas', scanData: 70,
    minerals: 15, blurb: 'Ringed gas giant. Storms bigger than whole planets roll under the keel.',
    rings: true,
  },
  {
    id: 'ember', name: 'EMBER', color: '#ff7a2e', dark: '#6e1d05', accent: '#ffd23e',
    orbit: 1860, radius: 54, angle: 5.3, speed: 0.0038, resource: 'crystals', scanData: 80,
    minerals: 30, blurb: 'Volcanic world, named for its glow. Crystal vents burn through the dark side like banked coals.',
  },
  {
    id: 'halcyon', name: 'HALCYON', color: '#b48cff', dark: '#4a2a86', accent: '#e4d4ff',
    orbit: 2060, radius: 66, angle: 3.6, speed: 0.003, resource: 'exotic matter', scanData: 100,
    minerals: 10, blurb: 'Violet twilight world. Its auroras move against the wind, and the sensors refuse to explain why.',
  },
];

export const ECONOMY = {
  mineralPrice: 2,      // credits per mineral sold at the station
  dataBonus: 120,       // credits on mission complete, per planet surveyed
  timeBonusMax: 300,    // credits, shrinks with mission time
};

// Station upgrades: credits finally buy something. Each is one-time; the
// prompt by the station lists the ones not yet owned.
export const UPGRADES = [
  { id: 'fuelTank', key: '1', name: 'FUEL TANK', cost: 150, desc: '+25 max fuel' },
  { id: 'hullPlate', key: '2', name: 'HULL PLATE', cost: 150, desc: '+25 max hull, repaired to full' },
  { id: 'fastScan', key: '3', name: 'FAST SCANNER', cost: 200, desc: 'scan time 4.0s → 2.5s' },
];

export const SPAWNS = {
  asteroids: 26,
  fuelCells: 6,
  anomalies: 3,
};

export const COLORS = {
  spaceTop: '#0a0603',   // warm near-black ember sky, not default blue
  spaceBottom: '#07231f', // deep teal below — the amber/teal signature
  nebulaEmber: 'rgba(249, 115, 22, 0.18)',
  nebulaTeal: 'rgba(45, 212, 191, 0.14)',
  nebulaOrange: 'rgba(249, 115, 22, 0.12)',
  hudPanel: 'rgba(6, 14, 34, 0.78)',
  hudBorder: 'rgba(103, 232, 249, 0.35)',
  hudText: '#d8f6ff',
  hudAccent: '#67e8f9',
  hudAmber: '#fbbf24',
  hudGreen: '#4ade80',
  hudRed: '#f87171',
};
