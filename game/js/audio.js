// Tiny WebAudio synth: footsteps, pickups, doors and the exit chime.
// No audio files, no network — every sound is two oscillators and an envelope.

let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === "suspended") context.resume();
  return context;
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

export const sounds = {
  step() { tone(180, 120, 0.07, "triangle", 0.05); },
  bump() { tone(90, 60, 0.12, "square", 0.06); },
  shard() { tone(880, 1320, 0.22, "sine", 0.16); tone(1760, 1760, 0.3, "sine", 0.08, 0.08); },
  key() { tone(660, 990, 0.16, "triangle", 0.14); tone(1320, 1320, 0.2, "triangle", 0.1, 0.09); },
  door() { tone(140, 70, 0.45, "sawtooth", 0.1); tone(520, 780, 0.2, "sine", 0.1, 0.3); },
  locked() { tone(220, 196, 0.18, "square", 0.08); tone(220, 196, 0.18, "square", 0.08, 0.22); },
  campfire() { tone(330, 495, 0.3, "sine", 0.12); tone(495, 660, 0.35, "sine", 0.1, 0.12); },
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.35, "sine", 0.14, i * 0.11)); },
  levelClear() { [392, 523, 659, 784].forEach((f, i) => tone(f, f * 1.01, 0.4, "triangle", 0.15, i * 0.13)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.55, "sine", 0.16, i * 0.16)); },
  lanternOut() { tone(440, 110, 0.8, "sine", 0.14); },
};
