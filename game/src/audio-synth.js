// Synthesised sound: engine, skid, countdown beeps and the finish fanfare.
// No audio files, no network — every note is made in the browser.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let skidSource = null;
let skidGain = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = muted ? 0 : 0.05;
  return muted;
}

export function isMuted() {
  return muted;
}

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 62;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 720;
  engineGain = ctx.createGain();
  engineGain.gain.value = muted ? 0 : 0.045;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  const noiseLength = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1;
  skidSource = ctx.createBufferSource();
  skidSource.buffer = buffer;
  skidSource.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1400;
  skidGain = ctx.createGain();
  skidGain.gain.value = 0;
  skidSource.connect(band).connect(skidGain).connect(ctx.destination);
  skidSource.start();
}

export function updateEngine(speedRatio, drift, boosting) {
  if (!ctx || !engineOsc) return;
  const now = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(58 + speedRatio * 235 + boosting * 42, now, 0.05);
  skidGain.gain.setTargetAtTime(muted ? 0 : drift * 0.055, now, 0.06);
}

export function beep(final = false) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = final ? 880 : 440;
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.55 : 0.22));
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.6);
}

export function fanfare() {
  if (!ctx) return;
  [523, 659, 784, 1047].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + i * 0.14;
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.14, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.55);
  });
}
