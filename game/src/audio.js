// Synthesised sound, no audio files: a short thump when something hits hard, a
// pop when a part spawns, a click for the toolbar. Everything is guarded, so a
// browser without audio (or a headless screenshot run) just stays silent.
let ctx = null;
let enabled = true;
let lastThump = 0;

export function setSoundEnabled(value) {
  enabled = value;
}

export function isSoundEnabled() {
  return enabled;
}

function audio() {
  if (!enabled) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** A thump whose pitch and volume follow the impact speed. Throttled. */
export function thump(impact) {
  const now = performance.now();
  if (now - lastThump < 70) return;
  lastThump = now;
  const ac = audio();
  if (!ac) return;
  const strength = Math.min(1, impact / 900);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + strength * 60, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.12);
  gain.gain.setValueAtTime(0.12 * strength, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + 0.15);
}

/** A short pop for spawning a part. */
export function pop() {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(620, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(340, ac.currentTime + 0.08);
  gain.gain.setValueAtTime(0.08, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.09);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + 0.1);
}

/** A click for toolbar and UI actions. */
export function click() {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(880, ac.currentTime);
  gain.gain.setValueAtTime(0.04, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.05);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + 0.06);
}
