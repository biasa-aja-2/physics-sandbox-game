// Mouse and keyboard: toolbar clicks, spawning, grabbing, driving, shortcuts.
// The canvas is scaled to the window; every position is converted back to the
// 1280×720 yard before the world sees it.
import { TOOLBAR, TOOLS } from './config.js';
import { toolbarButtons } from './render.js';
import { bodyAt, clearLoose, cycleGravity, eraseAt, grabAt, releaseGrab, useTool } from './world.js';

/** Convert a pointer event to yard coordinates. */
export function toYard(event, canvas, view) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = view.width / rect.width;
  const scaleY = view.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

/** Which toolbar button, if any, sits under yard point (x, y). */
function toolbarHit(x, y, width) {
  const { buttons, actions } = toolbarButtons(width);
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { kind: 'tool', id: b.tool };
  }
  for (const b of actions) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { kind: 'action', id: b.id };
  }
  return null;
}

function inToolbar(y) {
  return y < TOOLBAR.height;
}

/**
 * Wire the canvas and keyboard to the game. `game` is the object main.js owns:
 * { world, screen, setScreen, onSpawn, onErase, onPause, onHelp, onReset }.
 */
export function bindInput(canvas, view, game) {
  const world = game.world;

  function yardPoint(event) {
    return toYard(event, canvas, view);
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const { x, y } = yardPoint(event);
    world.mouse.x = x;
    world.mouse.y = y;
    world.mouse.down = true;
    if (game.screen === 'title') {
      game.setScreen('play');
      return;
    }
    if (game.screen === 'help') {
      game.setScreen('play');
      return;
    }
    if (game.screen === 'paused') return;
    if (inToolbar(y)) {
      const hit = toolbarHit(x, y, view.width);
      if (hit && hit.kind === 'tool') {
        world.tool = hit.id;
        game.onTool?.(hit.id);
      } else if (hit && hit.kind === 'action') {
        game.onAction?.(hit.id);
      }
      return;
    }
    if (world.tool === 'grab') {
      grabAt(world, x, y);
    } else if (world.tool === 'eraser') {
      if (eraseAt(world, x, y)) game.onErase?.();
    } else {
      useTool(world, x, y);
      game.onSpawn?.();
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = yardPoint(event);
    world.mouse.x = x;
    world.mouse.y = y;
    if (world.tool === 'eraser' && world.mouse.down && game.screen === 'play') {
      eraseAt(world, x, y);
    }
  });

  function endPointer() {
    world.mouse.down = false;
    releaseGrab(world);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', endPointer);

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      if (game.screen === 'play' || game.screen === 'paused') game.onPause?.();
      return;
    }
    if (game.screen === 'title' && (key === 'enter' || key === ' ')) {
      game.setScreen('play');
      return;
    }
    if (key === 'escape') {
      if (game.screen === 'help' || game.screen === 'paused') game.setScreen('play');
      else if (game.screen === 'play') game.setScreen('title');
      return;
    }
    if (key === 'h') {
      if (game.screen === 'play') game.setScreen('help');
      else if (game.screen === 'help') game.setScreen('play');
      return;
    }
    if (game.screen !== 'play') return;
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) {
      world.tool = tool.id;
      game.onTool?.(tool.id);
      return;
    }
    if (key === 'c') {
      clearLoose(world);
      game.onClear?.();
    } else if (key === 'g') {
      cycleGravity(world);
    } else if (key === 'r') {
      game.onReset?.();
    } else if (key === 'a' || key === 'arrowleft') {
      world.driving = true;
      world.driveDir = -1;
    } else if (key === 'd' || key === 'arrowright') {
      world.driving = true;
      world.driveDir = 1;
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'd' || key === 'arrowleft' || key === 'arrowright') {
      world.driving = false;
    }
  });
}

/** The body under the cursor, for the ghost preview. Kept tiny on purpose. */
export function hoverBody(world, x, y) {
  return bodyAt(world, x, y);
}
