// Synthesised sounds, made with WebAudio and nothing else: a pop for planting,
// a splash for watering, a chime for harvest, a ding for coins, a squish for pests.
// No audio files, no network — and nothing starts until the player first clicks.
export function createAudio() {
  return { ctx: null, muted: false };
}

function context(audio) {
  if (audio.muted) return null;
  try {
    if (!audio.ctx) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      audio.ctx = new Ctor();
    }
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return audio.ctx;
  } catch {
    return null;
  }
}

function tone(audio, freq, duration, type, gainValue, slideTo) {
  const ctx = context(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // A browser that refuses audio must never break the game.
  }
}

function noise(audio, duration, gainValue, lowFreq) {
  const ctx = context(audio);
  if (!ctx) return;
  try {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // Audio is decoration; the game plays on without it.
  }
}

/** Play the named effect: plant, water, harvest, coin, pest, click, win, lose. */
export function playSound(audio, name) {
  if (name === 'plant') tone(audio, 320, 0.12, 'sine', 0.18, 180);
  else if (name === 'water') noise(audio, 0.35, 0.22, 900);
  else if (name === 'harvest') {
    tone(audio, 523, 0.12, 'triangle', 0.2);
    setTimeout(() => tone(audio, 784, 0.18, 'triangle', 0.2), 90);
  } else if (name === 'coin') tone(audio, 988, 0.22, 'sine', 0.2, 1319);
  else if (name === 'pest') noise(audio, 0.12, 0.25, 500);
  else if (name === 'click') tone(audio, 660, 0.05, 'square', 0.08);
  else if (name === 'win') {
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => tone(audio, freq, 0.3, 'triangle', 0.22), i * 140);
    });
  } else if (name === 'lose') {
    tone(audio, 392, 0.4, 'sine', 0.18, 262);
  }
}
