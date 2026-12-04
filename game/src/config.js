// Kestrel Survey — configuration and tuning constants.
// Sector Kepler-442. Every number here is a design decision of this game;
// the world builder, ship, scan and render modules all read from here.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const RNG_SEED = 7;

// Ship tuning.
export const SHIP_RADIUS = 14;
export const SHIP_ACCEL = 260;
export const SHIP_DRAG = 0.35;
export const SHIP_MAX_SPEED = 300;
export const SHIP_FUEL_START = 100;
export const SHIP_FUEL_MAX = 100;
export const SHIP_THRUST_BURN = 1.6; // fuel per second of thrust
export const SHIP_HULL_MAX = 100;

// Scan tuning.
export const SCAN_HOLD_SECONDS = 1.2;
export const SCAN_RING = 70; // extra radius around a body inside which scanning works
export const SCAN_FUEL_COST = 2;

// Station tuning.
export const STATION_REFUEL_RATE = 40; // fuel per second while docked
export const STATION_REPAIR_RATE = 12; // hull per second while docked

// Asteroid tuning.
export const ASTEROID_HIT_DAMAGE = 12;
export const ASTEROID_INVULN_SECONDS = 1.0;
export const CRYSTAL_FUEL = 15;

// Star tuning.
export const STAR_DANGER_EXTRA = 150; // danger ring extends this far past the star's edge
export const STAR_DRAIN_PER_SECOND = 6; // hull lost per second inside the danger ring

// Scoring.
export const SCORE_PER_CHART = 50;
export const SCORE_PER_RESOURCE = 2;
export const TIME_BONUS_CAP = 900; // seconds; bonus is max(0, 900 - seconds) on win

// The survey goal: chart every planet and bring home 60 Helium-3.
export const GOAL_HELIUM3 = 60;

// Waypoint readout: world units per kilometre on the nav display.
export const UNITS_PER_KM = 10;

export const PLANETS = [
  { id: 'ferrum', name: 'Ferrum', x: 420, y: 980, r: 46, resource: 'Titanium', amount: 18, color: '#b5502a', dark: '#7a3018', land: 'rust-red deserts' },
  { id: 'thalassa', name: 'Thalassa', x: 920, y: 320, r: 54, resource: 'Water Ice', amount: 14, color: '#2f7fc9', dark: '#174a7d', land: 'blue ocean' },
  { id: 'cinder', name: 'Cinder', x: 1250, y: 1120, r: 50, resource: 'Helium-3', amount: 30, color: '#e8701f', dark: '#8f3a08', land: 'volcanic orange' },
  { id: 'verdant', name: 'Verdant', x: 1920, y: 520, r: 58, resource: 'Organics', amount: 12, color: '#3da33d', dark: '#1e5c22', land: 'green jungle' },
  { id: 'nyx', name: 'Nyx', x: 2260, y: 1420, r: 62, resource: 'Helium-3', amount: 20, color: '#2c4a8f', dark: '#16294f', land: 'dark blue ice giant' },
];

export const STATION = { id: 'aurora', name: 'Aurora Gate', x: 300, y: 300, r: 40, dockRange: 130 };

export const DERELICT = {
  id: 'meridian',
  name: 'SS Meridian',
  x: 1660,
  y: 1300,
  r: 30,
  resource: 'Helium-3',
  amount: 10,
  story: 'Her log ends mid-sentence. Her tanks did not.',
};

export const STAR = { id: 'kepler442', name: 'Kepler-442', x: 1300, y: 900, r: 90 };

export const BELT = { x: 1780, y: 950, r: 280, rocks: 26, crystals: 6 };
