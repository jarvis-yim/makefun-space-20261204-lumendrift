// Synthesised sound: every effect is built from oscillators and noise in
// WebAudio, so the game ships no audio files. The context is created on
// the first real gesture; with no gesture (or no audio hardware) the game
// simply stays silent and nothing throws.

export function createAudio() {
  return { ctx: null, master: null, thrustNodes: null, muted: false };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audio.ctx = new Ctor();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

/** Call from any user gesture so later sounds are allowed to play. */
export function unlockAudio(audio) {
  const ctx = ensureContext(audio);
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

function blip(audio, frequency, duration, type, volume, slideTo) {
  if (audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx || !audio.master) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** The scan ping: a soft two-note chirp that answers when a scan lands. */
export function playScan(audio) {
  blip(audio, 880, 0.18, 'sine', 0.25, 1320);
  window.setTimeout(() => blip(audio, 1320, 0.22, 'sine', 0.2, 1760), 90);
}

/** The discovery chime: a rising major arpeggio when something is found. */
export function playDiscovery(audio) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((note, i) => {
    window.setTimeout(() => blip(audio, note, 0.32, 'triangle', 0.22), i * 85);
  });
}

/** A dull thud for a rock strike. */
export function playThud(audio) {
  blip(audio, 140, 0.16, 'square', 0.2, 55);
}

/** A short coin-like tick when ore is sold. */
export function playSell(audio) {
  blip(audio, 1180, 0.1, 'sine', 0.18, 1560);
}

/** A low warning tone when fuel or hull runs critical. */
export function playWarning(audio) {
  blip(audio, 220, 0.3, 'sawtooth', 0.12, 180);
}

/**
 * The engine hum: a looped, filtered noise node that follows the throttle.
 * Call every frame with 0 when the engine is off and 1 at full thrust.
 */
export function setThrustSound(audio, level) {
  if (audio.muted) level = 0;
  const ctx = ensureContext(audio);
  if (!ctx || !audio.master) return;
  if (level <= 0) {
    if (audio.thrustNodes) {
      try { audio.thrustNodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } catch { /* already stopped */ }
      const nodes = audio.thrustNodes;
      window.setTimeout(() => {
        try { nodes.source.stop(); } catch { /* already stopped */ }
      }, 400);
      audio.thrustNodes = null;
    }
    return;
  }
  if (!audio.thrustNodes) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start();
    audio.thrustNodes = { source, gain, filter };
  }
  const nodes = audio.thrustNodes;
  nodes.gain.gain.setTargetAtTime(0.05 + level * 0.09, ctx.currentTime, 0.08);
  nodes.filter.frequency.setTargetAtTime(280 + level * 420, ctx.currentTime, 0.1);
}
