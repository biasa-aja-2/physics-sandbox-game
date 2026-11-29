// Everything the player sees: the yard, the bodies, the toolbar, the HUD and the
// title / pause / help screens. All drawing is plain canvas 2D, no images.
import { COLORS, TOOLBAR, TOOLS, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';

/** Toolbar button rectangles, in canvas pixels: input.js hit-tests these. */
export function toolbarButtons(canvasWidth) {
  const buttons = TOOLS.map((tool, i) => ({
    tool: tool.id,
    label: tool.label,
    key: tool.key,
    x: TOOLBAR.x0 + i * (TOOLBAR.buttonWidth + TOOLBAR.gap),
    y: TOOLBAR.y0,
    w: TOOLBAR.buttonWidth,
    h: TOOLBAR.buttonHeight,
  }));
  const actionW = 76;
  const actionDefs = [
    { id: 'pause', label: 'Pause', key: 'Space' },
    { id: 'clear', label: 'Clear', key: 'C' },
    { id: 'gravity', label: 'Gravity', key: 'G' },
    { id: 'help', label: 'Help', key: 'H' },
  ];
  const actions = actionDefs.map((a, i) => ({
    ...a,
    x: canvasWidth - TOOLBAR.x0 - (actionDefs.length - i) * (actionW + TOOLBAR.gap) + TOOLBAR.gap,
    y: TOOLBAR.y0,
    w: actionW,
    h: TOOLBAR.buttonHeight,
  }));
  return { buttons, actions };
}

export function draw(ctx, world, screen, view) {
  const { width, height } = view;
  drawSky(ctx, width, height);
  drawStatics(ctx, world);
  drawConstraints(ctx, world);
  drawBodies(ctx, world);
  drawToolbar(ctx, world, width);
  drawHud(ctx, world, width);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world, width, height);
  else if (screen === SCREEN_PAUSED) drawOverlay(ctx, width, height, 'PAUSED', 'Space to resume · R to reset the yard');
  else if (screen === SCREEN_HELP) drawHelp(ctx, width, height);
  drawHint(ctx, width, height, screen);
}

function drawSky(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Sun and slow clouds, painted from the yard's clock so shots stay identical.
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(width - 140, 110, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.cloud;
  for (const [cx, cy, s] of [[180, 110, 1], [520, 80, 0.7], [900, 140, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40 * s, cy + 8, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStatics(ctx, world) {
  for (const b of world.statics) {
    if (b.y > WORLD.groundY) {
      // The floor: a wooden slab with a grassy top edge.
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(0, WORLD.groundY, WORLD.width, 10);
      ctx.fillStyle = COLORS.groundTop;
      ctx.fillRect(0, WORLD.groundY + 10, WORLD.width, 4);
      continue;
    }
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = b.color;
    ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
    ctx.fillStyle = COLORS.platformTop;
    ctx.fillRect(-b.hw, -b.hh, b.hw * 2, 5);
    ctx.restore();
  }
}

function drawConstraints(ctx, world) {
  ctx.lineCap = 'round';
  for (const c of world.constraints) {
    const a = anchorPoint(c.a, c.ax, c.ay);
    const b = anchorPoint(c.b, c.bx, c.by);
    const isChain = c.b.label === 'chain' || c.b.label === 'wrecker' || c.a.label === 'chain';
    ctx.strokeStyle = isChain ? COLORS.chain : COLORS.rope;
    ctx.lineWidth = isChain ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function anchorPoint(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function drawBodies(ctx, world) {
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.kind === 'circle') drawCircleBody(ctx, b);
    else drawBoxBody(ctx, b);
    ctx.restore();
  }
}

function drawCircleBody(ctx, b) {
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  if (b.label === 'wheel' || b.label === 'wrecker') {
    // Spokes, so a rolling wheel reads as rolling.
    ctx.strokeStyle = COLORS.wheelHub;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(-Math.cos(a) * (b.r - 4), -Math.sin(a) * (b.r - 4));
      ctx.lineTo(Math.cos(a) * (b.r - 4), Math.sin(a) * (b.r - 4));
    }
    ctx.stroke();
    ctx.fillStyle = COLORS.wheelHub;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.label === 'rope') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A shine, so balls read as balls at a glance.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoxBody(ctx, b) {
  const w = b.hw * 2;
  const h = b.hh * 2;
  const r = Math.min(6, b.hh);
  ctx.fillStyle = b.color;
  roundRect(ctx, -b.hw, -b.hh, w, h, r);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, -b.hw + 3, -b.hh + 3, w - 6, Math.max(4, h * 0.28), r);
  ctx.fill();
  if (b.label === 'tower' || b.label === 'box') {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-b.hw + 6, -b.hh + 6, w - 12, h - 12);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawToolbar(ctx, world, width) {
  ctx.fillStyle = 'rgba(20,28,44,0.82)';
  ctx.fillRect(0, 0, width, TOOLBAR.height);
  const { buttons, actions } = toolbarButtons(width);
  for (const btn of buttons) {
    const active = world.tool === btn.tool;
    ctx.fillStyle = active ? '#ffd76a' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#1c2436' : '#f4f1de';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 - 6);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = active ? '#5b6470' : 'rgba(244,241,222,0.65)';
    ctx.fillText(`[${btn.key}]`, btn.x + btn.w / 2, btn.y + btn.h / 2 + 10);
  }
  for (const btn of actions) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.fillStyle = '#f4f1de';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 - 5);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244,241,222,0.6)';
    ctx.fillText(`[${btn.key}]`, btn.x + btn.w / 2, btn.y + btn.h / 2 + 10);
  }
}

function drawHud(ctx, world, width) {
  const y = TOOLBAR.height + 22;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,28,44,0.75)';
  const gravityName = ['Gravity 1.0×', 'Moon 0.35×', 'Upside down'][world.gravityMode];
  const text = `Tool: ${world.tool}   ·   Parts: ${world.bodies.length - world.statics.length}   ·   Toppled: ${world.toppled}   ·   ${gravityName}`;
  const w = ctx.measureText(text).width + 24;
  roundRect(ctx, 10, y - 14, w, 28, 8);
  ctx.fillStyle = 'rgba(20,28,44,0.75)';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 22, y);
  ctx.textAlign = 'right';
  const right = `Tumbleworks  ·  ${Math.round(world.time)}s`;
  ctx.fillStyle = 'rgba(20,28,44,0.75)';
  const rw = ctx.measureText(right).width + 24;
  roundRect(ctx, width - 10 - rw, y - 14, rw, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(right, width - 22, y);
}

function drawTitle(ctx, world, width, height) {
  ctx.fillStyle = 'rgba(16,22,38,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('TUMBLEWORKS', width / 2, height / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('a physics sandbox — build it, break it, drive it', width / 2, height / 2 - 40);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('Click a tool, then click the yard to spawn it. Grab and fling anything.', width / 2, height / 2 + 8);
  ctx.fillText('A / D drive the car · Space pauses · G changes gravity · C clears the yard', width / 2, height / 2 + 38);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Click anywhere to play', width / 2, height / 2 + 92);
}

function drawOverlay(ctx, width, height, title, sub) {
  ctx.fillStyle = 'rgba(16,22,38,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(title, width / 2, height / 2 - 10);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(sub, width / 2, height / 2 + 34);
}

function drawHelp(ctx, width, height) {
  ctx.fillStyle = 'rgba(16,22,38,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('How to play', width / 2, 130);
  const lines = [
    '1–0 / E — pick a tool from the toolbar (or click it)',
    'Click the yard — spawn balls, boxes, planks, wheels, ropes, towers, bridges, cars',
    'Grab — drag any part around and fling it; the wrecker swings a wrecking ball',
    'A / D or ← / → — drive the car (it can jump the ramp and fly)',
    'Space — pause · G — gravity: normal / moon / upside down · C — clear the yard',
    'R — reset the demo yard · H — this help · Esc — back to the title',
    'Toppled counts every part knocked far from where it was built.',
  ];
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, width / 2, 190 + i * 40));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('H or Esc to close', width / 2, 190 + lines.length * 40 + 20);
}

function drawHint(ctx, width, height, screen) {
  if (screen !== SCREEN_PLAY) return;
  ctx.textAlign = 'center';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Click to spawn · drag to fling · A/D to drive · H for help', width / 2, height - 14);
}
