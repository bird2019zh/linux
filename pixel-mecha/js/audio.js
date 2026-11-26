/* =========================================================
   MECHA DUEL — tiny WebAudio synth (no audio assets)
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  class Sfx {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.lastUi = 0;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer();
      } catch (err) {
        this.ctx = null;
      }
    }

    createNoiseBuffer() {
      const length = Math.floor(this.ctx.sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      return buffer;
    }

    setEnabled(enabled) {
      this.enabled = enabled;
      if (this.master) {
        this.master.gain.setTargetAtTime(enabled ? 0.42 : 0, this.ctx.currentTime, 0.02);
      }
    }

    tone(freq, duration, opts = {}) {
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime + (opts.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opts.type || "square";
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (opts.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), now + duration);
      }
      const volume = opts.volume === undefined ? 0.06 : opts.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    noise(duration, opts = {}) {
      if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
      const ctx = this.ctx;
      const now = ctx.currentTime + (opts.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || "bandpass";
      filter.frequency.setValueAtTime(opts.frequency || 1200, now);
      if (opts.slideTo) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.slideTo), now + duration);
      }
      filter.Q.value = opts.q || 0.8;
      const gain = ctx.createGain();
      const volume = opts.volume === undefined ? 0.08 : opts.volume;
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + duration + 0.03);
    }

    ui() {
      const now = performance.now();
      if (now - this.lastUi < 45) return;
      this.lastUi = now;
      this.tone(660, 0.06, { type: "square", volume: 0.035, slideTo: 880 });
    }

    ready() {
      this.tone(220, 0.12, { type: "square", volume: 0.05 });
      this.tone(330, 0.1, { type: "square", volume: 0.04, delay: 0.12 });
    }

    fight() {
      this.tone(440, 0.09, { type: "square", volume: 0.06 });
      this.tone(660, 0.11, { type: "square", volume: 0.055, delay: 0.1 });
      this.tone(880, 0.18, { type: "square", volume: 0.05, delay: 0.2 });
    }

    jump() {
      this.tone(180, 0.11, { type: "square", volume: 0.035, slideTo: 420 });
    }

    swing() {
      this.noise(0.12, { frequency: 2400, slideTo: 500, q: 0.7, volume: 0.07 });
      this.tone(130, 0.09, { type: "sawtooth", volume: 0.025, slideTo: 70 });
    }

    bladeHit() {
      this.noise(0.09, { frequency: 900, q: 0.5, volume: 0.12 });
      this.tone(110, 0.13, { type: "square", volume: 0.09, slideTo: 45 });
      this.tone(520, 0.06, { type: "sawtooth", volume: 0.035, slideTo: 160 });
    }

    cannon() {
      this.tone(240, 0.2, { type: "sawtooth", volume: 0.06, slideTo: 55 });
      this.noise(0.18, { frequency: 500, slideTo: 160, q: 1.2, volume: 0.1 });
    }

    cannonHit() {
      this.noise(0.18, { frequency: 320, q: 0.5, volume: 0.12 });
      this.tone(70, 0.2, { type: "square", volume: 0.1, slideTo: 35 });
    }

    block() {
      this.tone(1200, 0.06, { type: "square", volume: 0.03, slideTo: 700 });
      this.noise(0.1, { frequency: 3200, q: 2.4, volume: 0.05 });
    }

    guardBreak() {
      this.noise(0.25, { frequency: 1800, slideTo: 220, q: 0.9, volume: 0.12 });
      this.tone(300, 0.25, { type: "sawtooth", volume: 0.06, slideTo: 55 });
    }

    ko() {
      this.tone(180, 0.36, { type: "sawtooth", volume: 0.08, slideTo: 35 });
      this.noise(0.45, { frequency: 220, slideTo: 80, q: 0.5, volume: 0.14 });
      this.tone(90, 0.4, { type: "square", volume: 0.08, delay: 0.05, slideTo: 28 });
    }

    win() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        this.tone(freq, 0.16, { type: "square", volume: 0.04, delay: i * 0.11 });
      });
    }
  }

  MD.Sfx = Sfx;
})();
