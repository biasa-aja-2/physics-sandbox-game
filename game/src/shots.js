// The screenshot scenes behind ?shot=start|build|collapse|vehicle. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, so the
// frame is what a short game really looks like and the same seed always gives the
// same frame. No autopilot is needed: the scenes are staged by spawning and
// stepping, the way a player would.
import { WORLD } from './config.js';
import { buildDemo, clearLoose, spawnBall, spawnBox, spawnBridge, spawnCar, spawnPlank, spawnRope, spawnTower, spawnWrecker, step } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = WORLD.step;

/** Step the world `seconds` forward at the fixed rate, with the car driving. */
function run(world, seconds, driving = false, dir = 1) {
  world.driving = driving;
  world.driveDir = dir;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) step(world, STEP, null);
  world.driving = false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names are the start scene.
 */
export function stageShot(name, world) {
  clearLoose(world);
  if (name === 'build') {
    // The yard mid-build: tower, bridge, rope, car and loose parts, toolbar on.
    buildDemo(world);
    spawnPlank(world, 480, 380);
    spawnBox(world, 300, 260);
    spawnBall(world, 240, 200);
    world.tool = 'box';
    run(world, 2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'collapse') {
    // A wrecking ball swings into a tower: caught just after impact, blocks flying.
    spawnTower(world, 560, WORLD.groundY);
    spawnWrecker(world, 380, 520);
    spawnBox(world, 920, 300);
    spawnBall(world, 960, 200);
    run(world, 1.4);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'vehicle') {
    // A car, launched off the ground and caught mid-flight over the ramp.
    // `t` tunes the capture moment (default 0.35 s after the launch).
    const secs = Number(new URLSearchParams(window.location.search).get('t') ?? '0.35') || 0.35;
    const car = spawnCar(world, 950, 480);
    // A running start: the whole car leaves the ground with forward speed.
    for (const b of [car.chassis, car.cabin, ...car.wheels]) {
      b.vx = 420;
      b.vy = -60;
    }
    spawnPlank(world, 620, 420);
    spawnBall(world, 300, 300);
    spawnRope(world, 200, 260);
    run(world, secs, true, 1);
    return { screen: SCREEN_PLAY };
  }
  // start: the title over a settled demo yard.
  buildDemo(world);
  run(world, 3);
  return { screen: SCREEN_TITLE };
}

/** The shots the repo's shots.json lists, in screenshot order. */
export const SHOT_NAMES = ['start', 'build', 'collapse', 'vehicle'];
