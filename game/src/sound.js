// Every sound is synthesized with WebAudio — no audio files, no network. A quiet ambient pad
// runs under everything, thrust is filtered noise that follows the engine, and discoveries,
// scans and hits are short blips and thuds. Browsers need a gesture before audio starts, so
// unlock() is called on the first key or click.

export function createSound() {
  let ctx = null;
  let master = null;
  let thrustGain = null;
  let padStarted = false;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Thrust: looped noise through a low-pass filter, silent until the engine runs.
      const length = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      thrustGain = ctx.createGain();
      thrustGain.gain.value = 0;
      noise.connect(filter);
      filter.connect(thrustGain);
      thrustGain.connect(master);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function startPad() {
    if (padStarted || !ctx) return;
    padStarted = true;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.035;
    padGain.connect(master);
    for (const frequency of [110, 164.8, 220.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      osc.connect(padGain);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
  }

  function blip(frequency, seconds, type, volume, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function thud() {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const start = ctx.currentTime;
    osc.frequency.setValueAtTime(140, start);
    osc.frequency.exponentialRampToValueAtTime(38, start + 0.25);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.35);
  }

  return {
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      startPad();
    },
    setThrust(on) {
      if (!ctx || !thrustGain) return;
      const target = muted || !on ? 0 : 0.16;
      thrustGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    },
    scanTick() {
      blip(880, 0.07, 'square', 0.06);
    },
    discover() {
      blip(523.25, 0.18, 'sine', 0.22);
      blip(659.25, 0.18, 'sine', 0.22, 0.09);
      blip(783.99, 0.3, 'sine', 0.22, 0.18);
    },
    hit() {
      thud();
    },
    win() {
      blip(523.25, 0.22, 'triangle', 0.25);
      blip(659.25, 0.22, 'triangle', 0.25, 0.12);
      blip(783.99, 0.22, 'triangle', 0.25, 0.24);
      blip(1046.5, 0.4, 'triangle', 0.25, 0.36);
    },
    lose() {
      blip(392, 0.25, 'triangle', 0.22);
      blip(311.13, 0.25, 'triangle', 0.22, 0.18);
      blip(233.08, 0.45, 'triangle', 0.22, 0.36);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
  };
}
