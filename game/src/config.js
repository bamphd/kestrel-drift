// KESTREL DRIFT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical view; the world beyond it is larger,
// and the camera follows the ship. The renderer scales the view to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 3000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  thrust: 280,
  turnRate: 3.6,
  drag: 0.995,
  maxSpeed: 360,
  radius: 14,
  fuelPerSecond: 2.4,
  scanFuel: 1.2,
  scanRange: 340,
  dockRange: 110,
  brakeDrag: 0.94,
};

export const START = { fuel: 100, hull: 100, data: 0 };
export const GOAL = { beacons: 8 };

export const PLANET_KINDS = [
  { kind: 'garden', label: 'Garden World', fuel: 40, data: 120, hull: 0 },
  { kind: 'ice', label: 'Ice Shelf', fuel: 25, data: 160, hull: 0 },
  { kind: 'forge', label: 'Forge Rock', fuel: 10, data: 200, hull: 25 },
  { kind: 'ruin', label: 'Silent Ruin', fuel: 0, data: 320, hull: 0 },
  { kind: 'depot', label: 'Drift Depot', fuel: 60, data: 40, hull: 15 },
  { kind: 'storm', label: 'Storm Giant', fuel: 15, data: 260, hull: -10 },
];

export const PLANET_NAMES = [
  'Vesper', 'Ondine', 'Kargath', 'Lumen', 'Thessa', 'Orun',
  'Mirelle', 'Kestrel Prime', 'Vanta', 'Solace', 'Ithaca', 'Rook',
];

export const PALETTE = {
  void: '#05070f',
  deep: '#0a1024',
  nebulaA: 'rgba(64, 40, 140, 0.35)',
  nebulaB: 'rgba(16, 90, 120, 0.30)',
  star: '#dfe9ff',
  ship: '#ffd166',
  shipDark: '#b97e1e',
  flame: '#ff8c42',
  planet: ['#7bd88f', '#bfe9ff', '#ffb26b', '#c9b8ff', '#8fd0ff', '#ff9db0'],
  beacon: '#4fe3c1',
  gate: '#ff5d8f',
  panel: 'rgba(10, 16, 34, 0.85)',
  panelEdge: '#2c4a7c',
  text: '#eef4ff',
  muted: '#93a7c9',
  fuel: '#ffd166',
  hull: '#7bd88f',
  data: '#4fe3c1',
  warn: '#ff6b6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'kestrel-drift.best';
