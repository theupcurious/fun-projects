// Synthesized mission-control audio: ambient hum, lock/decoy/expire cues, and a
// geiger-style proximity ticker. Everything is WebAudio primitives — no assets.

let context = null;
let master = null;
let enabled = true;
let ambientStarted = false;
let proximity = 0;
let tickTimer = null;

function ensureContext() {
  if (!context) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = enabled ? 0.55 : 0;
    master.connect(context.destination);
  }
  if (context.state === "suspended") context.resume();
  return context;
}

export function setEnabled(value) {
  enabled = value;
  if (master) master.gain.value = value ? 0.55 : 0;
}

export function startAmbient() {
  const ctx = ensureContext();
  if (!ctx || ambientStarted) return;
  ambientStarted = true;

  const gain = ctx.createGain();
  gain.gain.value = 0.045;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 240;
  [54, 57.3].forEach((frequency) => {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = frequency;
    osc.connect(filter);
    osc.start();
  });
  filter.connect(gain);
  gain.connect(master);

  const swell = ctx.createOscillator();
  swell.frequency.value = 0.05;
  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.018;
  swell.connect(swellGain);
  swellGain.connect(gain.gain);
  swell.start();

  if (!tickTimer) tickTimer = window.setInterval(maybeTick, 90);
}

function blip({ from, to, duration, type = "sine", volume = 0.2, when = 0 }) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function playLock() {
  blip({ from: 620, to: 930, duration: 0.16, volume: 0.22 });
  blip({ from: 930, to: 1240, duration: 0.22, volume: 0.16, when: 0.13 });
}

export function playDecoy() {
  blip({ from: 220, to: 92, duration: 0.22, type: "square", volume: 0.1 });
}

export function playExpire() {
  blip({ from: 340, to: 110, duration: 0.7, type: "sawtooth", volume: 0.09 });
}

export function setProximity(value) {
  proximity = Math.max(0, Math.min(1, value));
}

function maybeTick() {
  if (!enabled || !context || proximity < 0.18) return;
  if (Math.random() > proximity * 0.85) return;
  const t = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = "square";
  osc.frequency.value = 1750 + Math.random() * 600;
  gain.gain.setValueAtTime(0.012 + 0.05 * proximity, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.04);
}
