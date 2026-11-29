// Tumbleworks: a 2D physics sandbox. World and tuning constants, one place so the
// engine, the world and the renderer agree on the size of the yard.
export const WORLD = {
  width: 1280,
  height: 720,
  // The floor the yard stands on.
  groundY: 660,
  // Gravity, pixels per second squared.
  gravity: 1500,
  // Fixed physics step, seconds. The main loop feeds the world steps of this size.
  step: 1 / 60,
  // How many constraint / collision passes each step runs.
  iterations: 6,
  // Bodies faster than this are clamped, so a flung wheel cannot tunnel through a wall.
  maxSpeed: 2400,
  // A body resting below this speed is put to sleep by damping, not by a sleep flag.
  restSpeed: 8,
};

// The toolbar across the top of the yard. Buttons are laid out left to right in
// TOOL_ORDER; the renderer draws them and input.js hit-tests them.
export const TOOLBAR = {
  height: 56,
  buttonWidth: 78,
  buttonHeight: 40,
  gap: 6,
  x0: 10,
  y0: 8,
};

// One entry per tool. `key` is the keyboard shortcut, `label` the toolbar caption.
export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab' },
  { id: 'ball', key: '2', label: 'Ball' },
  { id: 'box', key: '3', label: 'Box' },
  { id: 'plank', key: '4', label: 'Plank' },
  { id: 'wheel', key: '5', label: 'Wheel' },
  { id: 'rope', key: '6', label: 'Rope' },
  { id: 'tower', key: '7', label: 'Tower' },
  { id: 'bridge', key: '8', label: 'Bridge' },
  { id: 'car', key: '9', label: 'Car' },
  { id: 'wrecker', key: '0', label: 'Wrecker' },
  { id: 'eraser', key: 'e', label: 'Eraser' },
];

export const TOOL_IDS = TOOLS.map((t) => t.id);

// Palette: a warm workshop yard, flat colours with a darker outline.
export const COLORS = {
  skyTop: '#7fb2e5',
  skyBottom: '#d9ecf7',
  sun: '#ffd76a',
  cloud: 'rgba(255,255,255,0.85)',
  ground: '#8a5a33',
  groundTop: '#a9713f',
  grass: '#7fae4c',
  platform: '#6b4a2f',
  platformTop: '#8a6238',
  ball: '#e4572e',
  box: '#f2a541',
  plank: '#c98f4e',
  wheel: '#3d405b',
  wheelHub: '#f4f1de',
  rope: '#7a5c2e',
  chain: '#5b6470',
  wrecker: '#2f333a',
  carBody: '#2e86ab',
  carTop: '#f6bd60',
  tower: ['#e4572e', '#f2a541', '#2e86ab', '#7fae4c', '#9b5de5'],
  ghost: 'rgba(255,255,255,0.35)',
};
