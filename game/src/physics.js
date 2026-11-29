// A small rigid-body engine written for this game: circles and oriented boxes,
// gravity, restitution and friction, and distance constraints (ropes, chains and
// axles). Bodies are plain objects; the world owns the arrays and steps them at a
// fixed rate. Nothing here is copied from an engine library.

let nextId = 1;

/** A dynamic body. `opts` sets size, density, restitution, friction and colour. */
export function makeBody(kind, x, y, opts = {}) {
  const density = opts.density ?? 1;
  const body = {
    id: nextId,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: opts.angle ?? 0,
    av: 0,
    // Circle radius, or box half-extents.
    r: opts.r ?? 0,
    hw: opts.hw ?? 0,
    hh: opts.hh ?? 0,
    isStatic: !!opts.isStatic,
    rest: opts.rest ?? 0.25,
    fric: opts.fric ?? 0.45,
    color: opts.color ?? '#f2a541',
    label: opts.label ?? '',
    // Where the body was spawned: the world counts a body as "toppled" once it has
    // moved far from here, which is the visible result of a collapse.
    homeX: x,
    homeY: y,
    toppled: false,
    // Wheels flagged `motor` spin when the car drives.
    motor: !!opts.motor,
    motorSpeed: opts.motorSpeed ?? 0,
    // A body the player is dragging right now.
    grabbed: false,
  };
  nextId += 1;
  const mass = body.isStatic ? 0 : density * area(body);
  body.invMass = mass === 0 ? 0 : 1 / mass;
  const inertia = body.isStatic ? 0 : mass * inertiaFactor(body);
  body.invInertia = inertia === 0 ? 0 : 1 / inertia;
  return body;
}

function area(b) {
  if (b.kind === 'circle') return Math.PI * b.r * b.r;
  return 4 * b.hw * b.hh;
}

function inertiaFactor(b) {
  if (b.kind === 'circle') return 0.5 * b.r * b.r;
  return (4 * b.hw * b.hw + 4 * b.hh * b.hh) / 12;
}

/** A distance constraint between two anchor points on two bodies. */
export function makeConstraint(a, b, ax, ay, bx, by, restLength) {
  return { a, b, ax, ay, bx, by, restLength };
}

function worldPoint(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function applyImpulse(b, jx, jy, px, py) {
  if (b.isStatic) return;
  b.vx += jx * b.invMass;
  b.vy += jy * b.invMass;
  const rx = px - b.x;
  const ry = py - b.y;
  b.av += b.invInertia * (rx * jy - ry * jx);
}

function bodyCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const pts = [];
  for (const [lx, ly] of [[-b.hw, -b.hh], [b.hw, -b.hh], [b.hw, b.hh], [-b.hw, b.hh]]) {
    pts.push({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c });
  }
  return pts;
}

function projectOnto(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function pointInBox(px, py, b) {
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh;
}

/**
 * Find a contact between two bodies, or null. Returns {nx, ny, depth, px, py}:
 * the separating normal from A to B, the penetration, and one contact point.
 */
export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return circleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') return circleBox(a, b, false);
  if (a.kind === 'box' && b.kind === 'circle') {
    const hit = circleBox(b, a, true);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py };
  }
  return boxBox(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const sum = a.r + b.r;
  if (distSq >= sum * sum || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return { nx: dx / dist, ny: dy / dist, depth: sum - dist, px: a.x + (dx / dist) * a.r, py: a.y + (dy / dist) * a.r };
}

function circleBox(circle, box, circleIsB) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // The centre is inside the box: push out along the smallest axis.
    const pushX = box.hw - Math.abs(lx);
    const pushY = box.hh - Math.abs(ly);
    if (pushX < pushY) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      depth = pushX + circle.r;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      depth = pushY + circle.r;
    }
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    const rx = nx * wc - ny * ws;
    const ry = nx * ws + ny * wc;
    nx = rx;
    ny = ry;
    px = circle.x;
    py = circle.y;
  } else {
    const wx = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
    const wy = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
    let ddx = circle.x - wx;
    let ddy = circle.y - wy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return null;
    if (dist === 0) {
      ddx = 0;
      ddy = -1;
    } else {
      ddx /= dist;
      ddy /= dist;
    }
    nx = ddx;
    ny = ddy;
    depth = circle.r - dist;
    px = wx;
    py = wy;
  }
  // Normal must point from A to B; when the circle is B, flip it.
  if (circleIsB) {
    nx = -nx;
    ny = -ny;
  }
  return { nx, ny, depth, px, py };
}

function boxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const cornersA = bodyCorners(a);
  const cornersB = bodyCorners(b);
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectOnto(cornersA, axis.x, axis.y);
    const pb = projectOnto(cornersB, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Normal from A to B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: the average of the corners of each box inside the other.
  let px = 0;
  let py = 0;
  let count = 0;
  for (const p of cornersA) {
    if (pointInBox(p.x, p.y, b)) {
      px += p.x;
      py += p.y;
      count += 1;
    }
  }
  for (const p of cornersB) {
    if (pointInBox(p.x, p.y, a)) {
      px += p.x;
      py += p.y;
      count += 1;
    }
  }
  if (count === 0) {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  } else {
    px /= count;
    py /= count;
  }
  return { nx, ny, depth: bestOverlap, px, py };
}

function resolveContact(a, b, hit, onImpact) {
  const { nx, ny, depth, px, py } = hit;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Positional correction, split by inverse mass, with a small slop.
  const slop = 0.5;
  const correction = Math.max(depth - slop, 0) / totalInv;
  const percent = 0.8;
  a.x -= nx * correction * percent * a.invMass;
  a.y -= ny * correction * percent * a.invMass;
  b.x += nx * correction * percent * b.invMass;
  b.y += ny * correction * percent * b.invMass;

  // Relative velocity at the contact point, with rotation.
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const vax = a.vx - a.av * ray;
  const vay = a.vy + a.av * rax;
  const vbx = b.vx - b.av * rby;
  const vby = b.vy + b.av * rbx;
  const rvx = vbx - vax;
  const rvy = vby - vay;
  const vn = rvx * nx + rvy * ny;
  const impact = -vn;
  if (impact > 240 && onImpact) onImpact(impact, px, py);
  if (vn >= 0) return;

  const e = Math.min(a.rest, b.rest);
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const denom = totalInv + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  let jn = (-(1 + e) * vn) / denom;
  // Restitution only kicks in above a gentle tap, so stacks settle instead of jittering.
  if (impact < 60) jn = -vn / denom;
  applyImpulse(a, -jn * nx, -jn * ny, px, py);
  applyImpulse(b, jn * nx, jn * ny, px, py);

  // Friction, Coulomb-style, capped by the normal impulse.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.fric * b.fric);
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const denomT = totalInv + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  let jt = -vt / denomT;
  jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
}

/**
 * Solve one distance constraint the PBD way: move the two anchor points together
 * (or apart) along their axis, splitting the correction by inverse mass — and
 * rotate each body by the torque of the correction, so a joint made of two
 * constraints (a bridge, a car cabin) holds its angle instead of folding.
 */
function solveConstraint(c) {
  const pa = worldPoint(c.a, c.ax, c.ay);
  const pb = worldPoint(c.b, c.bx, c.by);
  let dx = pb.x - pa.x;
  let dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  dx /= dist;
  dy /= dist;
  const error = dist - c.restLength;
  if (error === 0) return;
  const rax = pa.x - c.a.x;
  const ray = pa.y - c.a.y;
  const rbx = pb.x - c.b.x;
  const rby = pb.y - c.b.y;
  const rnA = rax * dy - ray * dx;
  const rnB = rbx * dy - rby * dx;
  const denom = c.a.invMass + c.b.invMass + c.a.invInertia * rnA * rnA + c.b.invInertia * rnB * rnB;
  if (denom === 0) return;
  const lambda = error / denom;
  applyPosition(c.a, dx * lambda, dy * lambda, pa.x, pa.y);
  applyPosition(c.b, -dx * lambda, -dy * lambda, pb.x, pb.y);
}

/** Move a body by (cx, cy) applied at point (px, py): translation plus torque. */
function applyPosition(b, cx, cy, px, py) {
  if (b.isStatic) return;
  b.x += cx * b.invMass;
  b.y += cy * b.invMass;
  const rx = px - b.x;
  const ry = py - b.y;
  b.angle += b.invInertia * (rx * cy - ry * cx);
}

/**
 * One fixed step of the world. `opts` carries gravity, the mouse spring, the
 * driving flag for cars, and an impact callback for sound.
 */
export function stepWorld(bodies, constraints, dt, opts) {
  const gravity = opts.gravity ?? 1500;
  // Bodies joined by a constraint never collide with each other: the joint is
  // what positions them, and a contact between them would only fight it (the
  // bridge planks, the car's wheels and chassis, a rope's beads).
  const linked = new Set();
  for (const c of constraints) {
    const lo = Math.min(c.a.id, c.b.id);
    const hi = Math.max(c.a.id, c.b.id);
    linked.add(`${lo}:${hi}`);
  }
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s += 1) {
    for (const b of bodies) {
      if (b.isStatic) continue;
      b.vy += gravity * h;
      if (b.motor && opts.driving) {
        // A driven wheel chases its target spin.
        const target = b.motorSpeed;
        b.av += (target - b.av) * Math.min(1, 6 * h);
      }
      if (opts.mouse && b.grabbed) {
        // A spring from the grabbed point to the cursor.
        const p = worldPoint(b, opts.mouse.lx, opts.mouse.ly);
        const fx = (opts.mouse.x - p.x) * 40 - b.vx * 2.2;
        const fy = (opts.mouse.y - p.y) * 40 - b.vy * 2.2;
        b.vx += fx * h * b.invMass * 60;
        b.vy += fy * h * b.invMass * 60;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
      // Gentle damping so the yard settles; hard clamp so nothing tunnels.
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.av *= 0.995;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 2400) {
        b.vx *= 2400 / speed;
        b.vy *= 2400 / speed;
      }
    }
    for (let i = 0; i < 12; i += 1) {
      for (const c of constraints) solveConstraint(c);
    }
    for (let i = 0; i < 3; i += 1) {
      for (let a = 0; a < bodies.length; a += 1) {
        for (let b = a + 1; b < bodies.length; b += 1) {
          const bodyA = bodies[a];
          const bodyB = bodies[b];
          if (bodyA.isStatic && bodyB.isStatic) continue;
          const lo = Math.min(bodyA.id, bodyB.id);
          const hi = Math.max(bodyA.id, bodyB.id);
          if (linked.has(`${lo}:${hi}`)) continue;
          const hit = collide(bodyA, bodyB);
          if (hit) resolveContact(bodyA, bodyB, hit, opts.onImpact);
        }
      }
    }
  }
}

/** The point on `b` nearest to (x, y), in the body's local frame: for grabbing. */
export function localPoint(b, x, y) {
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = x - b.x;
  const dy = y - b.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

/** True when (x, y) is inside the body (with a little slack for picking). */
export function containsPoint(b, x, y) {
  if (b.kind === 'circle') return Math.hypot(x - b.x, y - b.y) <= b.r + 4;
  return pointInBox(x, y, b);
}
