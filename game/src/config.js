// Lumen Drift — tuning constants and the content tables for the Veyra Reach.
// Everything the game balances on lives here: ship handling, fuel and time
// budgets, and the named planets, sites and resources the survey can find.

export const VIEW = { width: 1280, height: 800 };

export const WORLD = {
  size: 5600, // the Reach is a square of space, star at its centre
  starRadius: 170,
  missionSeconds: 480, // one survey shift: 8 minutes on the clock
  surveyTarget: 5000, // survey value that completes the mission
  cargoCap: 40, // ore units the skiff can carry before it must sell
};

// Ship handling: Newtonian thrust with a little drag so the skiff is
// steerable without ever feeling glued to the rails.
export const SHIP = {
  radius: 14,
  turnRate: 3.4, // radians per second
  thrust: 260, // acceleration while the main engine burns
  brake: 200, // retro thrust
  drag: 0.12, // velocity lost per second, keeps drift bounded
  maxSpeed: 420,
  fuelMax: 100,
  fuelBurn: 2.6, // fuel per second of full thrust
  fuelScoop: 9, // fuel per second scooped at the gas giant
  fuelDock: 22, // fuel per second refuelled at Harborlight
  hullMax: 100,
  repairCost: 6, // credits per hull point repaired at the station
};

export const SCAN = {
  range: 260, // how close the skiff must be to scan a body
  seconds: 2.2, // scan takes this long, holding still helps
  mineRange: 150, // how close to mine a scanned deposit
  mineRate: 3.2, // ore units per second of mining
};

// What a survey finds. Each planet carries one resource; scanning reveals
// it, mining fills the hold, selling at Harborlight turns it into credits.
export const RESOURCES = {
  helium3: { label: 'Helium-3', unit: 46, color: '#7fe7ff' },
  cryoIce: { label: 'Cryo Ice', unit: 30, color: '#bfe9ff' },
  ferricOre: { label: 'Ferric Ore', unit: 22, color: '#ff9d6b' },
  xenoCrystal: { label: 'Xenocrystals', unit: 74, color: '#c99aff' },
  biofilm: { label: 'Glow Biofilm', unit: 58, color: '#8dff9e' },
  silicate: { label: 'Silicate Glass', unit: 18, color: '#e8e2d0' },
  plasmaVent: { label: 'Plasma Vent Gas', unit: 64, color: '#ffb84d' },
  darkMatter: { label: 'Dark Matter Trace', unit: 120, color: '#ff7fd4' },
  relicAlloy: { label: 'Relic Alloy', unit: 95, color: '#ffd94d' },
};

// The nine worlds of the Veyra Reach, in orbit order from the star.
// orbit: distance from the star. size: drawn radius. tint: base colour.
// bands: true draws gas-giant stripes; rings: true draws a ring system.
export const PLANETS = [
  { name: 'Ember', kind: 'rock', orbit: 420, size: 34, tint: '#c65b3c', resource: 'ferricOre', yield: 26, bands: false, rings: false },
  { name: 'Thessaly', kind: 'gas', orbit: 640, size: 74, tint: '#e8b06a', resource: 'helium3', yield: 60, bands: true, rings: false, scoop: true },
  { name: 'Vireo', kind: 'ocean', orbit: 880, size: 52, tint: '#3f8fd2', resource: 'biofilm', yield: 34, bands: false, rings: false },
  { name: 'Kethra', kind: 'rock', orbit: 1120, size: 44, tint: '#8a6f9e', resource: 'xenoCrystal', yield: 22, bands: false, rings: true },
  { name: 'Halcyon', kind: 'ice', orbit: 1380, size: 48, tint: '#bfe9ff', resource: 'cryoIce', yield: 40, bands: false, rings: false },
  { name: 'Pell', kind: 'rock', orbit: 1640, size: 30, tint: '#9c8a76', resource: 'silicate', yield: 30, bands: false, rings: false },
  { name: 'Marrow', kind: 'volcanic', orbit: 1920, size: 40, tint: '#d94f2b', resource: 'plasmaVent', yield: 24, bands: false, rings: false },
  { name: 'Sable', kind: 'gas', orbit: 2220, size: 66, tint: '#5a6f8f', resource: 'darkMatter', yield: 16, bands: true, rings: true },
  { name: 'Ilyra', kind: 'ice', orbit: 2540, size: 36, tint: '#d9f4ff', resource: 'cryoIce', yield: 28, bands: false, rings: false },
];

// Fixed sites worth reaching: the home station, a derelict, a comet and
// the anomaly that changes the rest of the run once it is found.
export const SITES = {
  station: { name: 'Harborlight Station', orbit: 300, angle: 0.6, size: 26 },
  derelict: { name: 'Derelict SS Meridian', orbit: 980, angle: 2.4, size: 22, value: 420 },
  comet: { name: "Ilyra's Comet", orbit: 2050, angle: 4.4, size: 18, value: 260 },
  anomaly: { name: 'The Quiet Signal', orbit: 1450, angle: 5.3, size: 20, value: 900 },
};

export const ASTEROIDS = { count: 60, beltInner: 1180, beltOuter: 1560, minSize: 6, maxSize: 22 };

export const KEYS = {
  thrust: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  scan: ['KeyE'],
  mine: ['Space'],
  pause: ['KeyP'],
  restart: ['KeyR'],
  map: ['KeyM'],
};
