/**
 * Procedural Web Audio API Sound Engine
 * Zero external audio assets needed (0 KB download) with clean iOS Safari / Android Chrome unlock.
 */
(function (global) {
  "use strict";

  class PadelAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(flag) {
      this.muted = !!flag;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    _ready() {
      if (this.muted) return false;
      if (!this.ctx) this.unlock();
      return !!(this.ctx && this.ctx.state !== "closed");
    }

    /** Crisp perforated carbon-paddle drive / volley hit */
    playPaddleHit(intensity = 0.7, shotType = "drive") {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(1, Math.max(0.2, intensity)) * 0.34;

      // Body thwack oscillator
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = shotType === "smash" ? "triangle" : "sine";

      const startFreq = shotType === "lob" ? 310 : shotType === "smash" ? 240 : 210;
      const endFreq = shotType === "lob" ? 135 : shotType === "smash" ? 68 : 88;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.085);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);

      // Short crisp noise transient (perforated paddle pop)
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = shotType === "smash" ? 1850 : shotType === "lob" ? 1400 : 1200;
        filter.Q.value = 1.6;

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(vol * 0.7, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.06);
      }
    }

    /** Soft artificial turf bounce */
    playTurfBounce(speed = 6) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(0.24, Math.max(0.05, speed * 0.018));

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.065);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    /** Distinct tempered glass wall rebound: low panel thud + glossy crystalline resonance */
    playGlassHit(speed = 10) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(0.32, Math.max(0.08, speed * 0.022));

      // Low tempered-glass panel thump
      const thump = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(175, now);
      thump.frequency.exponentialRampToValueAtTime(82, now + 0.11);
      tGain.gain.setValueAtTime(vol, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      thump.connect(tGain);
      tGain.connect(this.ctx.destination);
      thump.start(now);
      thump.stop(now + 0.13);

      // Subtle glass ring overtone
      const ping = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      ping.type = "triangle";
      ping.frequency.setValueAtTime(980, now);
      ping.frequency.exponentialRampToValueAtTime(760, now + 0.14);
      pGain.gain.setValueAtTime(vol * 0.28, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      ping.connect(pGain);
      pGain.connect(this.ctx.destination);
      ping.start(now);
      ping.stop(now + 0.16);
    }

    /** Distinct wire mesh fence hit: metallic rattle & deadened clink */
    playMeshHit(speed = 8) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(0.28, Math.max(0.08, speed * 0.022));

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 3100;
        filter.Q.value = 4.2;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.16);
      }

      // Metallic clang harmonics
      [1420, 2190].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + 0.11);
        g.gain.setValueAtTime(vol * (idx === 0 ? 0.14 : 0.08), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      });
    }

    /** Net tape clip */
    playNetClip() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    /** Pleasant upward chime when player scores */
    playPointWin() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        const t = now + i * 0.065;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    /** Subtle soft descending cue on point lost / fault */
    playPointLose() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const notes = [330, 247];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        const t = now + i * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.22);
      });
    }

    /** Game / Match won celebration chord */
    playMatchWin() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        const t = now + i * 0.08;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.44);
      });
    }
  }

  global.PadelAudio = PadelAudio;
})(window);
