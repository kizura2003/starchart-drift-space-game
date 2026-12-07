// audio.js — tiny synthesized ship sounds; no audio files, starts on first input.

let ctx = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

function tone(freq, dur, type = "sine", gain = 0.06, slideTo = null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur);
}

export const sfx = {
  scan() { tone(880, 0.5, "sine", 0.05, 1760); },
  discovery() { tone(660, 0.18, "triangle", 0.07); setTimeout(() => tone(990, 0.3, "triangle", 0.07), 120); },
  harvest() { tone(440, 0.15, "square", 0.03); setTimeout(() => tone(587, 0.2, "square", 0.03), 110); },
  thud() { tone(90, 0.25, "sawtooth", 0.08, 45); },
  dock() { tone(523, 0.2, "triangle", 0.06); setTimeout(() => tone(784, 0.35, "triangle", 0.06), 150); },
  alarm() { tone(1175, 0.16, "square", 0.035); },
};
