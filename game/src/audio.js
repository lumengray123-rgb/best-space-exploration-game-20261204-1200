// Sound, synthesized live with WebAudio: no audio files, no network.
// Short blips for the interface, a two-note chime when a scan completes,
// a low thud for impacts and a soft tone when docking. M mutes everything.

export function createAudio() {
  return { ctx: null, muted: false, thrustOsc: null, thrustGain: null };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  return audio.ctx;
}

// Unlock the context from a user gesture (browsers block audio before one).
export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playScanTick(audio) {
  blip(audio, 1180, 0.07, 'sine', 0.05);
}

export function playScanComplete(audio) {
  // Two-note chime: the discovery landing.
  blip(audio, 660, 0.16, 'sine', 0.12);
  blip(audio, 990, 0.28, 'sine', 0.12, 0.14);
}

export function playCrystal(audio) {
  blip(audio, 880, 0.1, 'triangle', 0.08);
  blip(audio, 1320, 0.18, 'triangle', 0.07, 0.07);
}

export function playImpact(audio) {
  blip(audio, 110, 0.22, 'sawtooth', 0.14);
}

export function playDock(audio) {
  blip(audio, 440, 0.12, 'sine', 0.07);
  blip(audio, 554, 0.2, 'sine', 0.07, 0.1);
}

export function playWin(audio) {
  blip(audio, 523, 0.18, 'sine', 0.11);
  blip(audio, 659, 0.18, 'sine', 0.11, 0.16);
  blip(audio, 784, 0.34, 'sine', 0.11, 0.32);
}

export function playLose(audio) {
  blip(audio, 330, 0.25, 'sawtooth', 0.08);
  blip(audio, 220, 0.45, 'sawtooth', 0.08, 0.2);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}

// A soft looping thrust hum while the engine burns, silent otherwise.
export function setThrustHum(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (on && !audio.thrustOsc) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    audio.thrustOsc = osc;
    audio.thrustGain = gain;
  } else if (!on && audio.thrustOsc) {
    const osc = audio.thrustOsc;
    const gain = audio.thrustGain;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    osc.stop(ctx.currentTime + 0.12);
    audio.thrustOsc = null;
    audio.thrustGain = null;
  }
}
