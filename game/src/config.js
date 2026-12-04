// Every tuning number, colour and world definition in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the mission clock; scan every revealed world before it runs out to win. */
export const CLOCK_SECONDS = 180;

export const SHIP = {
  radius: 13,
  accel: 430,
  maxSpeed: 340,
  /** Velocity kept each second without thrust (1 = no drag, 0 = dead stop). */
  drag: 0.45,
  fuelBurnPerSecond: 5,
  scanRange: 132,
  scanSeconds: 1.6,
};

export const FUEL_START = 100;
export const HULL_MAX = 3;

/** How many drifting rocks share the sector. */
export const ASTEROID_COUNT = 9;

/**
 * The worlds of the Vireo Reach. Each one hides a discovery: scan it to log it and take its
 * reward. The Archive's discovery reveals a hidden eighth world, The Long Dark, which pays
 * far more than any other — finding it changes the route.
 */
export const SITES = [
  {
    id: 'nadir', name: 'Nadir Station', kind: 'station', x: 460, y: 110, radius: 30,
    tag: 'DERELICT STATION', discovery: 'Crew logs, all hopeful',
    credits: 100, science: 8, fuel: 0,
  },
  {
    id: 'vireo', name: 'Vireo Prime', kind: 'ocean', x: 280, y: 260, radius: 46,
    tag: 'OCEAN WORLD', discovery: 'Tidepool cities, still lit',
    credits: 120, science: 12, fuel: 0,
  },
  {
    id: 'cinder', name: 'Cinder', kind: 'volcanic', x: 900, y: 170, radius: 38,
    tag: 'VOLCANIC WORLD', discovery: 'Obsidian vent fields',
    credits: 90, science: 8, fuel: 0,
  },
  {
    id: 'ember', name: 'Ember', kind: 'desert', x: 700, y: 330, radius: 36,
    tag: 'DESERT WORLD', discovery: 'Glass dunes, old impacts',
    credits: 80, science: 6, fuel: 0,
  },
  {
    id: 'halcyon', name: 'Halcyon', kind: 'gas', x: 580, y: 520, radius: 64,
    tag: 'GAS GIANT', discovery: 'Helium-3 scoop — fuel +45',
    credits: 60, science: 0, fuel: 45,
  },
  {
    id: 'frostfall', name: 'Frostfall', kind: 'ice', x: 940, y: 560, radius: 40,
    tag: 'ICE WORLD', discovery: 'Subglacial ocean, warm',
    credits: 150, science: 15, fuel: 0,
  },
  {
    id: 'archive', name: 'The Archive', kind: 'ruins', x: 170, y: 540, radius: 34,
    tag: 'RUINS', discovery: 'A library that answers back',
    credits: 100, science: 10, fuel: 0, reveals: 'longdark',
  },
  {
    id: 'longdark', name: 'The Long Dark', kind: 'anomaly', x: 980, y: 130, radius: 28,
    tag: 'ANOMALY — HIDDEN', discovery: 'Something that was waiting',
    credits: 300, science: 25, fuel: 0, hidden: true,
  },
];

/** Score: credits + science x10, plus time and fuel left when the survey is complete. */
export const SCORE = { scienceValue: 10, timeValue: 5, fuelValue: 2 };
export const RANKS = [
  { min: 2000, letter: 'S' },
  { min: 1500, letter: 'A' },
  { min: 1000, letter: 'B' },
  { min: 500, letter: 'C' },
  { min: 0, letter: 'D' },
];

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2c3a5e',
  text: '#e8eefc',
  muted: '#8b98b8',
  gold: '#f2c94c',
  green: '#5fd68a',
  red: '#e5534b',
  cyan: '#4fc3f7',
  fuel: '#7ddc8f',
  hull: '#ff7a6e',
  scanRing: '#ffd76a',
  navLine: '#7fb2ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
