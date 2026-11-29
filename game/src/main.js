// Tumbleworks: a 2D physics sandbox. Entry point: sizes the canvas to the yard,
// runs the fixed-step loop, stages ?shot= scenes for screenshots, and owns the
// screen state (title / play / paused / help).
import { WORLD } from './config.js';
import { bindInput } from './input.js';
import { clearLoose, createWorld, cycleGravity, buildDemo, step } from './world.js';
import { draw, SCREEN_HELP, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { click, pop, setSoundEnabled, thump } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const view = { width: WORLD.width, height: WORLD.height };
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const world = createWorld(seed);
const game = {
  world,
  screen: SCREEN_TITLE,
  setScreen(next) {
    game.screen = next;
    world.paused = next === SCREEN_PAUSED;
    updateStatus();
  },
  onSpawn() {
    pop();
    updateStatus();
  },
  onErase() {
    click();
    updateStatus();
  },
  onTool() {
    click();
  },
  onAction(id) {
    if (id === 'pause') game.onPause();
    else if (id === 'clear') game.onClear();
    else if (id === 'gravity') cycleGravity(world);
    else if (id === 'help') game.setScreen(SCREEN_HELP);
  },
  onPause() {
    if (game.screen === SCREEN_PLAY) game.setScreen(SCREEN_PAUSED);
    else if (game.screen === SCREEN_PAUSED) game.setScreen(SCREEN_PLAY);
  },
  onClear() {
    clearLoose(world);
    updateStatus();
  },
  onReset() {
    clearLoose(world);
    buildDemo(world);
    updateStatus();
  },
};

function updateStatus() {
  const parts = world.bodies.length - world.statics.length;
  statusEl.textContent =
    game.screen === SCREEN_TITLE
      ? 'Tumbleworks, a physics sandbox. Click to play.'
      : `${parts} parts in the yard, ${world.toppled} toppled, tool ${world.tool}, ${game.screen}.`;
}

bindInput(canvas, view, game);

if (shotName) {
  // A screenshot scene: stage it deterministically, then hold the frame.
  const staged = stageShot(shotName, world);
  game.screen = staged.screen;
  world.paused = true; // hold the staged frame: the screenshot is the staged state
  updateStatus();
} else {
  buildDemo(world);
  updateStatus();
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (game.screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= WORLD.step) {
      step(world, WORLD.step, (impact, x, y) => thump(impact));
      accumulator -= WORLD.step;
    }
  }
  draw(ctx, world, game.screen, view);
  requestAnimationFrame(frame);
}

// Expose a little of the game for the playtest harness and the console.
window.__tumbleworks = {
  world,
  game,
  version: '1.0.0',
};

requestAnimationFrame(frame);
