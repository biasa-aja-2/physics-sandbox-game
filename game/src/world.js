// The world: the yard itself, everything in it, and the rules that move it.
// Bodies and constraints live here; physics.js only knows how to step them.
import { COLORS, WORLD } from './config.js';
import { makeBody, makeConstraint, stepWorld, containsPoint, localPoint } from './physics.js';
import { makeRng, range } from './random.js';

const MAX_BODIES = 220;

/** A fresh world: floor, walls and the two platforms the yard is built around. */
export function createWorld(seed = 1) {
  const world = {
    rng: makeRng(seed),
    seed,
    bodies: [],
    constraints: [],
    statics: [],
    time: 0,
    tool: 'grab',
    gravity: WORLD.gravity,
    gravityMode: 0, // 0 = normal, 1 = moon, 2 = upside down
    paused: false,
    driving: false, // cars roll while a direction key is held, or in a shot
    driveDir: 1,
    toppled: 0,
    spawned: 0,
    mouse: { x: 0, y: 0, down: false, grabbed: null, lx: 0, ly: 0 },
    wreckers: [],
  };
  addStatic(world, 'box', WORLD.width / 2, WORLD.groundY + 30, WORLD.width / 2 + 20, 30, COLORS.ground);
  addStatic(world, 'box', -20, WORLD.height / 2, 20, WORLD.height / 2, COLORS.platform);
  addStatic(world, 'box', WORLD.width + 20, WORLD.height / 2, 20, WORLD.height / 2, COLORS.platform);
  // A ledge on the left and a launch ramp on the right, with a post under the ramp.
  // The ramp's low end is buried below the floor, so a car rolls up it with no lip.
  addStatic(world, 'box', 150, 520, 110, 12, COLORS.platform);
  addStatic(world, 'box', 1080, 640, 130, 12, COLORS.platform, -0.35);
  addStatic(world, 'box', 1180, 640, 16, 20, COLORS.platform);
  return world;
}

function addStatic(world, kind, x, y, a, b, color, angle = 0) {
  const body = makeBody(kind, x, y, {
    isStatic: true,
    r: a,
    hw: a,
    hh: b,
    angle,
    color,
    rest: 0.1,
    fric: 0.7,
  });
  world.statics.push(body);
  world.bodies.push(body);
  return body;
}

export function addBody(world, body) {
  if (world.bodies.length - world.statics.length >= MAX_BODIES) {
    // The yard is full: drop the oldest loose body to make room.
    const loose = world.bodies.find((b) => !b.isStatic && !b.grabbed);
    if (loose) removeBody(world, loose);
  }
  world.bodies.push(body);
  world.spawned += 1;
  return body;
}

export function removeBody(world, body) {
  world.constraints = world.constraints.filter((c) => c.a !== body && c.b !== body);
  world.bodies = world.bodies.filter((b) => b !== body);
  if (world.mouse.grabbed === body) {
    world.mouse.grabbed = null;
    body.grabbed = false;
  }
}

function pickColor(world, palette) {
  return palette[Math.floor(world.rng() * palette.length)];
}

// ---- spawners: one per toolbar tool ----

export function spawnBall(world, x, y) {
  return addBody(world, makeBody('circle', x, y, {
    r: 22, density: 0.9, rest: 0.55, fric: 0.35, color: COLORS.ball, label: 'ball',
  }));
}

export function spawnBox(world, x, y) {
  return addBody(world, makeBody('box', x, y, {
    hw: 26, hh: 26, density: 1, rest: 0.15, fric: 0.6,
    color: pickColor(world, COLORS.tower), label: 'box',
  }));
}

export function spawnPlank(world, x, y) {
  return addBody(world, makeBody('box', x, y, {
    hw: 70, hh: 9, density: 0.8, rest: 0.2, fric: 0.5, color: COLORS.plank, label: 'plank',
  }));
}

export function spawnWheel(world, x, y) {
  return addBody(world, makeBody('circle', x, y, {
    r: 26, density: 1.1, rest: 0.3, fric: 0.9, color: COLORS.wheel, label: 'wheel',
  }));
}

export function spawnRope(world, x, y) {
  // A chain of small beads from a pin at (x, y), swinging free below it.
  const anchor = makeBody('box', x, y, { isStatic: true, hw: 4, hh: 4, color: COLORS.chain });
  addBody(world, anchor);
  let prev = anchor;
  let prevLocal = { x: 0, y: 0 };
  const links = 9;
  for (let i = 0; i < links; i += 1) {
    const bead = makeBody('circle', x + range(world.rng, -2, 2), y + 18 * (i + 1), {
      r: 7, density: 0.7, rest: 0.1, fric: 0.4, color: COLORS.rope, label: 'rope',
    });
    addBody(world, bead);
    // The first bead hangs 11 px below the pin's centre; the rest hang 18 apart.
    world.constraints.push(makeConstraint(prev, bead, prevLocal.x, prevLocal.y, 0, -7, i === 0 ? 11 : 18));
    prev = bead;
    prevLocal = { x: 0, y: -7 };
  }
  return prev;
}

export function spawnTower(world, x, y) {
  // A pyramid stack of blocks: satisfying to build, satisfying to knock down.
  const rows = 5;
  const size = 46;
  const baseY = y;
  let top = null;
  for (let row = 0; row < rows; row += 1) {
    const count = rows - row;
    const rowY = baseY - row * (size + 1) - size / 2;
    for (let i = 0; i < count; i += 1) {
      const bx = x + (i - (count - 1) / 2) * (size + 1) + range(world.rng, -1.5, 1.5);
      const block = makeBody('box', bx, rowY, {
        hw: size / 2, hh: size / 2, density: 1, rest: 0.1, fric: 0.65,
        color: COLORS.tower[(row + i) % COLORS.tower.length], label: 'tower',
      });
      addBody(world, block);
      top = block;
    }
  }
  return top;
}

export function spawnBridge(world, x, y) {
  // Seven planks chained together, pinned at both ends: a bridge that sags,
  // bounces, and collapses when something heavy crosses it. Each joint is two
  // constraints (top and bottom edge), so the planks hold a beam instead of
  // folding like a rope.
  const planks = 6;
  const plankW = 52;
  const half = plankW / 2 - 1;
  let prev = null;
  for (let i = 0; i < planks; i += 1) {
    const px = x - ((planks - 1) / 2) * plankW + i * plankW;
    const plank = makeBody('box', px, y, {
      hw: half, hh: 8, density: 0.9, rest: 0.1, fric: 0.6,
      color: COLORS.plank, label: 'bridge',
    });
    addBody(world, plank);
    if (i === 0) {
      const pin = makeBody('box', px - half - 1, y, { isStatic: true, hw: 4, hh: 4, color: COLORS.chain });
      addBody(world, pin);
      world.constraints.push(makeConstraint(pin, plank, 0, 0, -half, -6, 6));
      world.constraints.push(makeConstraint(pin, plank, 0, 0, -half, 6, 6));
    }
    if (prev) {
      world.constraints.push(makeConstraint(prev, plank, half, -6, -half, -6, 2));
      world.constraints.push(makeConstraint(prev, plank, half, 6, -half, 6, 2));
    }
    if (i === planks - 1) {
      const pin = makeBody('box', px + half + 1, y, { isStatic: true, hw: 4, hh: 4, color: COLORS.chain });
      addBody(world, pin);
      world.constraints.push(makeConstraint(plank, pin, half, -6, 0, 0, 6));
      world.constraints.push(makeConstraint(plank, pin, half, 6, 0, 0, 6));
    }
    prev = plank;
  }
  return prev;
}

export function spawnCar(world, x, y) {
  // A little buggy: a chassis on two driven wheels, held by axle constraints.
  // Hold A / D (or Left / Right) to drive it; it can roll, jump the ramp, and fly.
  const chassis = makeBody('box', x, y, {
    hw: 52, hh: 16, density: 0.5, rest: 0.2, fric: 0.4, color: COLORS.carBody, label: 'car',
  });
  addBody(world, chassis);
  const cabin = makeBody('box', x - 6, y - 24, {
    hw: 26, hh: 12, density: 0.4, rest: 0.2, fric: 0.4, color: COLORS.carTop, label: 'car',
  });
  addBody(world, cabin);
  // Three short constraints, so the cabin stays put instead of sliding off.
  world.constraints.push(makeConstraint(chassis, cabin, -20, -16, -14, 12, 4));
  world.constraints.push(makeConstraint(chassis, cabin, 8, -16, 14, 12, 4));
  world.constraints.push(makeConstraint(chassis, cabin, -6, -16, 0, 12, 4));
  const wheels = [];
  for (const dx of [-34, 34]) {
    const wheel = makeBody('circle', x + dx, y + 22, {
      r: 20, density: 1.2, rest: 0.2, fric: 1.0, color: COLORS.wheel,
      motor: true, motorSpeed: 0, label: 'wheel',
    });
    addBody(world, wheel);
    // Axle: the anchor on the chassis is 12 px above the wheel centre, so the
    // rest length is 12 — a longer one would shove the wheel into the floor.
    world.constraints.push(makeConstraint(chassis, wheel, dx, 10, 0, 0, 12));
    wheels.push(wheel);
  }
  return { chassis, cabin, wheels };
}

export function spawnWrecker(world, x, y) {
  // A wrecking ball on a chain from a crane pin above (x, y): swing it into
  // anything standing. The pin sits high; the ball hangs below the click.
  const pinY = Math.max(90, y - 260);
  const pin = makeBody('box', x, pinY, { isStatic: true, hw: 6, hh: 6, color: COLORS.chain });
  addBody(world, pin);
  let prev = pin;
  let prevLocal = { x: 0, y: 0 };
  const links = 7;
  for (let i = 0; i < links; i += 1) {
    const link = makeBody('circle', x, pinY + 30 * (i + 1), {
      r: 5, density: 0.6, rest: 0.1, fric: 0.4, color: COLORS.chain, label: 'chain',
    });
    addBody(world, link);
    // The first link hangs 25 px below the pin's centre; the rest hang 30 apart.
    world.constraints.push(makeConstraint(prev, link, prevLocal.x, prevLocal.y, 0, -5, i === 0 ? 25 : 30));
    prev = link;
    prevLocal = { x: 0, y: -5 };
  }
  const ball = makeBody('circle', x, pinY + 30 * (links + 1), {
    r: 34, density: 3.0, rest: 0.25, fric: 0.5, color: COLORS.wrecker, label: 'wrecker',
  });
  addBody(world, ball);
  world.constraints.push(makeConstraint(prev, ball, 0, -5, 0, -30, 5));
  ball.vx = 650; // a starting swing, so the shot is already in motion
  const wrecker = { pin, ball };
  world.wreckers.push(wrecker);
  return wrecker;
}

/** Build the yard's opening scene: tower, bridge, car, rope and a few loose balls. */
export function buildDemo(world) {
  spawnTower(world, 420, WORLD.groundY);
  spawnBridge(world, 760, 470);
  spawnCar(world, 820, WORLD.groundY - 40);
  spawnRope(world, 150, 300);
  spawnBall(world, 620, 300);
  spawnBall(world, 660, 220);
  spawnPlank(world, 560, 420);
}

/** Drop whatever the current tool spawns at (x, y). Returns the bodies made. */
export function useTool(world, x, y) {
  switch (world.tool) {
    case 'ball': return [spawnBall(world, x, y)];
    case 'box': return [spawnBox(world, x, y)];
    case 'plank': return [spawnPlank(world, x, y)];
    case 'wheel': return [spawnWheel(world, x, y)];
    case 'rope': return [spawnRope(world, x, y)];
    case 'tower': spawnTower(world, x, WORLD.groundY); return [];
    case 'bridge': spawnBridge(world, x, y); return [];
    case 'car': spawnCar(world, x, y); return [];
    case 'wrecker': spawnWrecker(world, x, y); return [];
    default: return [];
  }
}

/** The body under (x, y), topmost last spawned first. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (!b.isStatic && containsPoint(b, x, y)) return b;
  }
  return null;
}

/** Erase the body under (x, y), and anything chained to it that is now loose. */
export function eraseAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (body) removeBody(world, body);
  return body !== null;
}

export function clearLoose(world) {
  for (const b of [...world.bodies]) {
    if (!b.isStatic) removeBody(world, b);
  }
  world.wreckers = [];
  world.toppled = 0;
}

export function cycleGravity(world) {
  world.gravityMode = (world.gravityMode + 1) % 3;
  world.gravity = [WORLD.gravity, WORLD.gravity * 0.35, -WORLD.gravity][world.gravityMode];
}

/** One step: drive motors, run the engine, count what has toppled. */
export function step(world, dt, onImpact) {
  if (world.paused) return;
  const driving = world.driving;
  for (const b of world.bodies) {
    if (b.motor) b.motorSpeed = driving ? 22 * world.driveDir : 0;
  }
  const mouse = world.mouse.grabbed
    ? { x: world.mouse.x, y: world.mouse.y, lx: world.mouse.lx, ly: world.mouse.ly }
    : null;
  stepWorld(world.bodies, world.constraints, dt, {
    gravity: world.gravity,
    driving,
    mouse,
    onImpact,
  });
  world.time += dt;
  let toppled = 0;
  // Only built structures count as toppled: loose balls and wheels roll around
  // by design, and counting them would make the number meaningless.
  const TOPPLE_LABELS = new Set(['tower', 'bridge', 'box', 'plank', 'car']);
  for (const b of world.bodies) {
    if (b.isStatic || !TOPPLE_LABELS.has(b.label)) continue;
    const moved = Math.hypot(b.x - b.homeX, b.y - b.homeY);
    const tipped = Math.abs(b.angle) > 1.1;
    if ((moved > 110 || tipped) && !b.toppled) b.toppled = true;
    if (b.toppled) toppled += 1;
  }
  world.toppled = toppled;
}

/** Grab the body under the cursor, for the Grab tool. */
export function grabAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body) return null;
  const local = localPoint(body, x, y);
  body.grabbed = true;
  world.mouse.grabbed = body;
  world.mouse.lx = local.x;
  world.mouse.ly = local.y;
  return body;
}

export function releaseGrab(world) {
  if (world.mouse.grabbed) world.mouse.grabbed.grabbed = false;
  world.mouse.grabbed = null;
}
