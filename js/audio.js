/* G0841 Isotope Commutator — Synthesized Web Audio Laboratory Foley */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});

  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(opts) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + (opts.delay || 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(opts.freq || 440, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + (opts.duration || 0.1));
    }

    const vol = opts.volume != null ? opts.volume : 0.06;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.duration || 0.12));

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + (opts.duration || 0.12) + 0.02);
  }

  G0841.audio = {
    isEnabled: function () {
      return enabled;
    },
    setEnabled: function (val) {
      enabled = Boolean(val);
    },
    toggle: function () {
      enabled = !enabled;
      if (enabled) this.playClick();
      return enabled;
    },
    playClick: function () {
      playTone({ type: "triangle", freq: 620, endFreq: 420, duration: 0.055, volume: 0.045 });
    },
    playRotate: function () {
      playTone({ type: "sine", freq: 240, endFreq: 380, duration: 0.12, volume: 0.055 });
      playTone({ type: "triangle", freq: 480, endFreq: 520, duration: 0.07, delay: 0.04, volume: 0.025 });
    },
    playSwap: function () {
      playTone({ type: "triangle", freq: 340, endFreq: 510, duration: 0.09, volume: 0.05 });
      playTone({ type: "sine", freq: 680, endFreq: 610, duration: 0.08, delay: 0.045, volume: 0.03 });
    },
    playLock: function () {
      playTone({ type: "sine", freq: 587.33, duration: 0.11, volume: 0.05 });
      playTone({ type: "sine", freq: 880, duration: 0.14, delay: 0.05, volume: 0.04 });
    },
    playHint: function () {
      playTone({ type: "sine", freq: 740, endFreq: 880, duration: 0.14, volume: 0.045 });
    },
    playBrushHigh: function () {
      playTone({ type: "sawtooth", freq: 190, endFreq: 120, duration: 0.11, volume: 0.04 });
      playTone({ type: "triangle", freq: 320, endFreq: 210, duration: 0.07, delay: 0.03, volume: 0.03 });
    },
    playBrushZero: function () {
      playTone({ type: "sine", freq: 310, endFreq: 660, duration: 0.16, volume: 0.05 });
      playTone({ type: "triangle", freq: 620, endFreq: 990, duration: 0.14, delay: 0.04, volume: 0.028 });
    },
    playDecayAlert: function () {
      playTone({ type: "square", freq: 440, endFreq: 330, duration: 0.07, volume: 0.025 });
    },
    playDcTrip: function () {
      playTone({ type: "sawtooth", freq: 260, endFreq: 95, duration: 0.13, volume: 0.045 });
    },
    playDcRestore: function () {
      playTone({ type: "sine", freq: 380, endFreq: 570, duration: 0.11, volume: 0.045 });
    },
    playUndo: function () {
      playTone({ type: "triangle", freq: 410, endFreq: 280, duration: 0.08, volume: 0.04 });
    },
    playComplete: function () {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (freq, idx) {
        playTone({
          type: "sine",
          freq: freq,
          duration: 0.38,
          delay: idx * 0.075,
          volume: 0.06,
        });
      });
    },
  };
})(window);
