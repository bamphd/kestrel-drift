// Tiny WebAudio synth for KESTREL DRIFT: thrust hum, scan ping, dock chime,
// beacon chord and the gate swell. No audio files, no network. Created lazily on
// the first user gesture so browsers never block it; silent when unavailable.

export function createAudio() {
  let ctx = null;
  let thrustOsc = null;
  let thrustGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function setThrust(on) {
    if (!ensure()) return;
    if (on && !thrustOsc) {
      thrustOsc = ctx.createOscillator();
      thrustGain = ctx.createGain();
      thrustOsc.type = 'sawtooth';
      thrustOsc.frequency.value = 55;
      thrustGain.gain.value = 0.03;
      thrustOsc.connect(thrustGain);
      thrustGain.connect(ctx.destination);
      thrustOsc.start();
    } else if (!on && thrustOsc) {
      try { thrustOsc.stop(); } catch { /* already stopped */ }
      thrustOsc = null;
      thrustGain = null;
    }
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    setThrust,
    scan() { tone(880, 0.35, 'sine', 0.07, 1320); },
    dock() { tone(523, 0.18, 'triangle', 0.09); tone(784, 0.28, 'triangle', 0.07); },
    beacon() { tone(659, 0.3, 'sine', 0.08); tone(988, 0.45, 'sine', 0.06); },
    hazard() { tone(160, 0.3, 'square', 0.05, 90); },
    win() { tone(523, 0.4, 'sine', 0.08); tone(659, 0.4, 'sine', 0.08); tone(1046, 0.8, 'sine', 0.08); },
    over() { tone(392, 0.6, 'sine', 0.07, 196); },
  };
}
