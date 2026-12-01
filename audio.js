/**
 * Procedural Web Audio synthesizer for Isotope Commutator.
 * Requires zero external audio assets.
 */
(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastAlertTime = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    setMuted(muted) {
      this.muted = muted;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _canPlay() {
      return !this.muted && this.ctx && this.ctx.state === "running";
    }

    _tone(freqStart, freqEnd, duration, type = "sine", gainVal = 0.08, delay = 0) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playBrushSwitch(engaged) {
      this.init();
      if (!this._canPlay()) return;
      // Mechanical relay click + electrical arc chirp
      this._tone(engaged ? 320 : 240, engaged ? 680 : 140, 0.09, "triangle", 0.09);
      this._tone(engaged ? 1100 : 520, engaged ? 1650 : 280, 0.06, "sawtooth", 0.035, 0.02);
    }

    playGateToggle(isOpen) {
      if (!this._canPlay()) return;
      if (isOpen) {
        this._tone(180, 520, 0.18, "sine", 0.07);
      } else {
        this._tone(420, 140, 0.16, "triangle", 0.06);
      }
    }

    playIsotopePickup() {
      this.init();
      if (!this._canPlay()) return;
      this._tone(523.25, 659.25, 0.14, "sine", 0.1, 0);
      this._tone(783.99, 1046.5, 0.22, "triangle", 0.09, 0.07);
    }

    playAlertTick(intensity) {
      if (!this._canPlay()) return;
      const nowMs = performance.now();
      const interval = Math.max(120, 380 - intensity * 240);
      if (nowMs - this.lastAlertTime < interval) return;
      this.lastAlertTime = nowMs;
      const freq = 520 + intensity * 420;
      this._tone(freq, freq * 1.08, 0.08, "square", 0.035 + intensity * 0.03);
    }

    playWin() {
      if (!this._canPlay()) return;
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        this._tone(n, n, 0.22, "triangle", 0.09, idx * 0.08);
      });
    }

    playLose() {
      if (!this._canPlay()) return;
      this._tone(300, 110, 0.28, "sawtooth", 0.09, 0);
      this._tone(210, 75, 0.35, "sawtooth", 0.09, 0.16);
    }
  }

  global.IsotopeAudio = new SoundEngine();
})(window);
