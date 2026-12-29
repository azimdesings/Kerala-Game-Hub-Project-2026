/**
 * Kerala Bus Simulator — Procedural Web Audio Engine
 * Zero external audio assets required; runs offline in browser & APK.
 * Synthesizes:
 * - Multi-harmonic turbo-diesel bus engine scaled by RPM & load
 * - 3 classic Kerala air horns (Dual Highway, Musical Tourist, KSRTC Deep)
 * - Pneumatic air-brake release hiss & door hiss
 * - Turn indicator relay tick-tock & wiper swoosh
 * - Monsoon rain ambience, ticket boarding bell, collision thud
 */

export class KeralaAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.initialized = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.turboOsc = null;
    this.turboGain = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.hornNodes = [];
    this.hornTimer = null;
    this.hornMode = 0; // 0: Dual Air, 1: Musical Tourist, 2: KSRTC Deep
    this.noiseBuffer = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);

      // Shared white/pink noise buffer for hiss, rain, wipers, thud
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
      }

      // Turbo-diesel engine chain
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineFilter.Q.value = 2.6;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 42;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 84;

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'square';
      this.engineSub.frequency.value = 21;
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.25;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineSub.connect(subGain);
      subGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      // Subtle turbo spool whine
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 720;
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0.0;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);

      // Rain ambience loop
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.value = 1400;
      this.rainFilter.Q.value = 0.55;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.0;
      rainSrc.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineSub.start();
      this.turboOsc.start();
      rainSrc.start();

      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.05);
    }
  }

  setHornMode(mode) {
    this.hornMode = mode % 3;
  }

  updateEngine(rpmNorm, throttle, speedKmh, active) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.turboGain.gain.setTargetAtTime(0, t, 0.08);
      return;
    }
    const baseFreq = 34 + rpmNorm * 68;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.06);

    const cutoff = 160 + rpmNorm * 320 + throttle * 190;
    this.engineFilter.frequency.setTargetAtTime(cutoff, t, 0.08);

    const vol = 0.055 + rpmNorm * 0.06 + throttle * 0.045;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.06);

    // Turbo spool above mid-RPM
    const turboVol = Math.max(0, (rpmNorm - 0.35) * throttle * 0.018 * Math.min(1, speedKmh / 28));
    this.turboOsc.frequency.setTargetAtTime(750 + rpmNorm * 1350, t, 0.12);
    this.turboGain.gain.setTargetAtTime(turboVol, t, 0.12);
  }

  updateRain(intensity) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(intensity * 0.18, t, 0.35);
    this.rainFilter.frequency.setTargetAtTime(950 + intensity * 1200, t, 0.35);
  }

  startHorn() {
    this.init();
    if (!this.initialized || !this.ctx || this.hornNodes.length) return;
    const t = this.ctx.currentTime;

    if (this.hornMode === 0) {
      // Classic Kerala Dual Highway Air Horn (loud twin brass blast)
      this._playAirChord([311.13, 392.0, 622.25], 0.24, 0);
    } else if (this.hornMode === 2) {
      // KSRTC Deep Authoritative Horn
      this._playAirChord([220.0, 277.18, 440.0], 0.27, 0);
    } else {
      // Iconic Kerala Private Tourist Musical Horn (rhythmic multi-tone!)
      const pattern = [
        [392.0, 0.0, 0.13],
        [493.88, 0.14, 0.13],
        [587.33, 0.28, 0.14],
        [659.25, 0.44, 0.22],
        [587.33, 0.68, 0.14],
        [659.25, 0.84, 0.30]
      ];
      const loopLen = 1180;
      const playPhrase = () => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        pattern.forEach(([freq, delay, dur]) => {
          const osc = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const filt = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc2.type = 'sawtooth';
          osc.frequency.value = freq;
          osc2.frequency.value = freq * 1.006;
          filt.type = 'bandpass';
          filt.frequency.value = freq * 2.1;
          filt.Q.value = 1.6;
          g.gain.setValueAtTime(0.001, now + delay);
          g.gain.linearRampToValueAtTime(0.22, now + delay + 0.015);
          g.gain.setValueAtTime(0.22, now + delay + dur - 0.025);
          g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
          osc.connect(filt);
          osc2.connect(filt);
          filt.connect(g);
          g.connect(this.masterGain);
          osc.start(now + delay);
          osc2.start(now + delay);
          osc.stop(now + delay + dur + 0.03);
          osc2.stop(now + delay + dur + 0.03);
        });
      };
      this.hornNodes.push({ stop: () => {} });
      playPhrase();
      this.hornTimer = setInterval(playPhrase, loopLen);
    }
    void t;
  }

  _playAirChord(freqs, volume) {
    const t = this.ctx.currentTime;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 820;
    filt.Q.value = 0.85;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.03);
    filt.connect(g);
    g.connect(this.masterGain);

    const oscs = freqs.map((f, idx) => {
      const o = this.ctx.createOscillator();
      o.type = idx === 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (idx - 1) * 5;
      o.connect(filt);
      o.start(t);
      return o;
    });

    this.hornNodes.push({
      stop: () => {
        const now = this.ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0.001, now, 0.04);
        setTimeout(() => {
          oscs.forEach((o) => { try { o.stop(); o.disconnect(); } catch {} });
          try { filt.disconnect(); g.disconnect(); } catch {}
        }, 180);
      }
    });
  }

  stopHorn() {
    if (this.hornTimer) {
      clearInterval(this.hornTimer);
      this.hornTimer = null;
    }
    if (this.hornNodes.length) {
      this.hornNodes.forEach((n) => n.stop());
      this.hornNodes = [];
    }
  }

  playAirBrake(strength = 0.7) {
    if (!this.initialized || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 2600;
    const g = this.ctx.createGain();
    const dur = 0.28 + strength * 0.22;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11 * strength, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 0.6, dur + 0.05);
  }

  playDoorHiss() {
    if (!this.initialized || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 3400;
    filt.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 0.4, 0.6);
  }

  playIndicatorTick(high = true) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = high ? 1150 : 880;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.035, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  playWiper() {
    if (!this.initialized || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(420, t);
    filt.frequency.linearRampToValueAtTime(780, t + 0.14);
    filt.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.04, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 0.5, 0.25);
  }

  playTicketBell() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    [1318.5, 1975.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t + i * 0.07);
      g.gain.linearRampToValueAtTime(0.11, t + i * 0.07 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.36);
    });
  }

  playGearShift() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.08);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playCollision(severity = 0.5) {
    if (!this.initialized || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.24);
    g.gain.setValueAtTime(0.28 * severity, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.3);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 650;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.18 * severity, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.masterGain);
    src.start(t, 0, 0.24);
  }
}
