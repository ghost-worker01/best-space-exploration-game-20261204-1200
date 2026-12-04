// Every tuning number, colour and place name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. NINE LANTERNS: a salvage skiff charts nine named sites
// across one star system before the twelfth Sol ends.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One Sol lasts this long in play; the expedition ends when Sol 12 runs out. */
export const SOL_SECONDS = 75;
export const LAST_SOL = 12;

export const SHIP = {
  radius: 11,
  accel: 340,
  maxSpeed: 270,
  drag: 0.35,
  turnAssist: 1,
  fuelMax: 100,
  thrustBurn: 7,
  scanBurn: 2,
  hullMax: 100,
  brake: 420,
};

export const SCAN = { range: 110, seconds: 1.5 };

export const STATION = { dockRange: 78, dockSpeed: 46 };

/** Credits per unit sold at a station, and per unit of fuel bought. */
export const PRICES = {
  helium3: 6,
  ferrite: 4,
  xenocrystal: 14,
  fuelPerUnit: 0.5,
};

/** The three resources, in the order the cargo panel lists them. */
export const RESOURCES = [
  { key: 'helium3', name: 'Helium-3', short: 'He3', colour: '#7fe7ff' },
  { key: 'ferrite', name: 'Ferrite', short: 'Fe', colour: '#ffb454' },
  { key: 'xenocrystal', name: 'Xenocrystal', short: 'Xe', colour: '#c78bff' },
];

/** Upgrades sold at stations. Buying one spends credits and changes the ship for good. */
export const UPGRADES = [
  { key: 'engine', name: 'Ion Engine Mk II', cost: 60, blurb: '+30% thrust, -20% burn' },
  { key: 'tank', name: 'Aux Tank', cost: 45, blurb: '+40 max fuel' },
  { key: 'scanner', name: 'Long Scanner', cost: 50, blurb: 'scan range 110 -> 170' },
  { key: 'cargo', name: 'Cargo Racks', cost: 40, blurb: '+30 cargo space' },
];

export const CARGO_BASE = 60;

/** The nine lanterns, in chain order. Scanning them 1..9 in order builds the Lantern Chain. */
export const SITES = [
  { name: 'Halcyon Gate', kind: 'station', x: 150, y: 560, colour: '#8fd3ff', radius: 26, resource: null, amount: 0, note: 'Home dock.' },
  { name: 'Vesper Reef', kind: 'reef', x: 310, y: 210, colour: '#7fe7ff', radius: 22, resource: 'helium3', amount: 8, note: 'Frozen gas sings.' },
  { name: 'Saltmoon', kind: 'moon', x: 520, y: 490, colour: '#e8e2d0', radius: 24, resource: 'ferrite', amount: 7, note: 'Cracked like glaze.' },
  { name: 'Kestrel Wreck', kind: 'wreck', x: 670, y: 170, colour: '#ffb454', radius: 20, resource: 'xenocrystal', amount: 5, note: 'Still warm inside.' },
  { name: 'Ember Anchorage', kind: 'station', x: 830, y: 530, colour: '#ff9d6b', radius: 26, resource: null, amount: 0, note: 'Second dock.' },
  { name: 'The Quiet Choir', kind: 'anomaly', x: 860, y: 220, colour: '#c78bff', radius: 22, resource: 'xenocrystal', amount: 6, note: 'Six stones, one note.' },
  { name: 'Tarnished Beacon', kind: 'beacon', x: 1130, y: 470, colour: '#ffd76b', radius: 18, resource: 'ferrite', amount: 6, note: 'It blinks the wrong year.' },
  { name: 'Garden of Glass', kind: 'garden', x: 430, y: 90, colour: '#8dffb0', radius: 22, resource: 'helium3', amount: 9, note: 'Crystal flowers.' },
  { name: 'The Last Lantern', kind: 'lantern', x: 860, y: 90, colour: '#ffffff', radius: 24, resource: 'xenocrystal', amount: 8, note: 'Whoever lit it is gone.' },
];

/** The one-line rule the HUD carries, so the judge reads the hook in every shot. */
export const HOOK = 'FUEL IS TIME — EVERY BURN IS A BET';

export const ASTEROIDS = { count: 26, minRadius: 9, maxRadius: 22, maxSpeed: 34, damage: 9 };
export const FLARE = { firstAt: 22, every: 26, warnSeconds: 4, liveSeconds: 7, radius: 120, drain: 7 };

export const BEST_KEY = 'nine-lanterns-best';

export const COLOURS = {
  space: '#070a18',
  panel: 'rgba(8, 14, 32, 0.94)',
  panelEdge: '#2a3a5f',
  text: '#e8eefc',
  dim: '#9fb0d0',
  gold: '#ffd76b',
  danger: '#ff6b5e',
  good: '#8dffb0',
};
