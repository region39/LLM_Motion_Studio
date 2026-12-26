// 100% procedural Web Audio API FM transition synthesizer.
const CHAPTER_FREQS = [146.83, 185.0, 220.0, 164.81, 196.0, 246.94, 293.66];

function triggerPattern(kind, local, hit, addVoice) {
  const arpeggio = (start, step, ratios, dur, gain) => {
    ratios.forEach((ratio, idx) => addVoice(start + idx * step, dur, ratio, ratio, gain * (1 - 0.09 * idx)));
  };

  if (local) {
    switch (kind % 8) {
      case 0: addVoice(0.02, hit, 1, 2, 0.72); addVoice(hit, 0.48, 2, 1.5, 0.6); break;
      case 1: arpeggio(0.05, 0.115, [3, 2.25, 2, 1.5], 0.32, 0.78); break;
      case 2: addVoice(0.05, 0.56, 1, 2, 0.65); addVoice(0.11, 0.53, 3, 1.5, 0.52); break;
      case 3: addVoice(0.01, 0.29, 1.5, 2.25, 0.68); arpeggio(hit, 0.15, [3, 1.5], 0.34, 0.55); break;
      case 4: arpeggio(0.03, 0.073, [1, 1.5, 1], 0.19, 0.85); addVoice(hit, 0.35, 2, 2, 0.62); break;
      case 5: addVoice(0.04, 0.32, 2.5, 1.25, 0.76); addVoice(hit, 0.42, 1, 1.5, 0.72); break;
      case 6: addVoice(0.05, 0.68, 1.49, 1.5, 0.63); addVoice(0.1, 0.65, 1.54, 1.5, 0.55); break;
      default: arpeggio(0.04, 0.105, [2, 1, 3, 1.5, 2], 0.21, 0.81); break;
    }
    return;
  }

  switch (kind % 8) {
    case 0: addVoice(0, 0.74, 0.52, 2, 0.67); arpeggio(0.055, 0.092, [1, 1.5, 2, 3], 0.25, 0.52); break;
    case 1: arpeggio(0.03, 0.19, [2, 1.5, 3], 0.35, 0.64); addVoice(hit, 0.52, 1.5, 0.75, 0.6); break;
    case 2: addVoice(0.01, hit, 0.75, 1.5, 0.72); addVoice(hit, 0.58, 1.5, 0.75, 0.74); arpeggio(hit, 0.11, [3, 2], 0.24, 0.31); break;
    case 3: addVoice(0, 0.78, 0.58, 1, 0.83); addVoice(0.18, 0.52, 1, 2, 0.54); addVoice(hit, 0.58, 2, 2, 0.33); break;
    case 4: arpeggio(0.04, 0.065, [1, 2, 1.5], 0.19, 0.64); addVoice(0.48, 0.3, 1.5, 0.64); break;
    case 5: arpeggio(0.02, 0.089, [3, 2.25, 2, 1.5, 1], 0.36, 0.67); addVoice(0.51, 1, 0.5, 0.59, 0.5); break;
    case 6: addVoice(0, 0.88, 1, 1.5, 0.7); addVoice(0.085, 0.77, 1.055, 1.5, 0.58); addVoice(hit, 0.28, 3, 2, 0.4); break;
    default: arpeggio(0.04, 0.098, [1, 2, 1.5, 3, 2], 0.31, 0.7); addVoice(0.23, 0.68, 0.67, 1, 0.5); break;
  }
}

export function createAudioSynth() {
  let ctx = null;
  let active = null;
  let enabled = false;
  let disposed = false;

  function silence() {
    active?.fade();
    active = null;
  }

  function disable() {
    enabled = false;
    const prev = ctx;
    if (!prev) return;
    const wasRunning = active && prev.state === 'running';
    silence();
    ctx = null;
    const close = () => prev.close().catch(() => {});
    if (wasRunning) setTimeout(close, 36);
    else close();
  }

  async function enable(resume = true) {
    if (disposed) return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = ctx ?? new AC();
      if (ctx.state !== 'running') {
        if (!resume) return false;
        await ctx.resume();
      }
      enabled = ctx.state === 'running';
      return enabled;
    } catch {
      disable();
      return false;
    }
  }

  function play({ kind = 0, chapter = 0, local = false, side = 1, duration = 1.05, hit = 0.39 } = {}) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    silence();
    try {
      const dur = Math.max(0.32, Math.min(duration, local ? 0.92 : 1.55));
      const masterLevel = local ? 0.041 : 0.055;
      const baseFreq = CHAPTER_FREQS[chapter % CHAPTER_FREQS.length] || CHAPTER_FREQS[0];
      const t0 = ctx.currentTime + 0.006;

      const master = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (panner) {
        const pAmt = side * (local ? 0.17 : 0.39);
        panner.pan.setValueAtTime(-pAmt, t0);
        panner.pan.linearRampToValueAtTime(pAmt, t0 + dur * hit);
        panner.pan.linearRampToValueAtTime(0, t0 + dur);
        master.connect(panner);
        panner.connect(ctx.destination);
      } else {
        master.connect(ctx.destination);
      }

      const nodes = [];
      const handle = {
        fade() {
          if (!ctx) return;
          const now = ctx.currentTime;
          master.gain.setValueAtTime(1, now);
          master.gain.linearRampToValueAtTime(0, now + 0.018);
          for (const osc of nodes) {
            try { osc.stop(now + 0.02); } catch {}
          }
        },
      };
      active = handle;

      const mod = ctx.createOscillator();
      mod.frequency.value = baseFreq * (kind % 2 ? 2 : 1.5);
      nodes.push(mod);
      mod.onended = () => {
        master.disconnect();
        panner?.disconnect();
        if (active === handle) active = null;
      };
      mod.start(t0);
      mod.stop(t0 + dur + 0.005);

      const addVoice = (startFrac, lenFrac, f0Ratio, f1Ratio, gainRatio) => {
        const s = t0 + dur * startFrac;
        const e = t0 + dur * Math.min(1, startFrac + lenFrac);
        const attack = s + Math.min((e - s) * 0.19, f0Ratio === f1Ratio ? 0.012 : 0.064);

        const osc = ctx.createOscillator();
        const modGain = ctx.createGain();
        modGain.gain.setValueAtTime(baseFreq * (f0Ratio === f1Ratio ? 0.65 : 0.37), s);
        modGain.gain.exponentialRampToValueAtTime(0.01, s + (e - s) * 0.68);
        mod.connect(modGain);
        modGain.connect(osc.frequency);

        osc.frequency.setValueAtTime(Math.max(40, baseFreq * f0Ratio), s);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * f1Ratio), s + (e - s) * 0.68);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, s);
        env.gain.linearRampToValueAtTime(Math.max(0.0001, gainRatio * masterLevel), attack);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainRatio * masterLevel * 0.23), s + (e - s) * 0.61);
        env.gain.exponentialRampToValueAtTime(0.00001, e);

        osc.connect(env);
        env.connect(master);
        osc.start(s);
        osc.stop(e);
        nodes.push(osc);
      };

      triggerPattern(kind, local, hit, addVoice);
    } catch {
      silence();
    }
  }

  return {
    enable,
    disable,
    play,
    silence,
    get isEnabled() { return enabled; },
    dispose() {
      disposed = true;
      disable();
    },
  };
}
