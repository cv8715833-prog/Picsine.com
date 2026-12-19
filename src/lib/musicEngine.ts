// src/lib/musicEngine.ts
// Plays ONLY the music explicitly uploaded or selected for the album,
// plus pre-buffered 3D page-turn paper foley and realistic dual-stage Sky-Shot Launch & Aerial Burst+Crackle SFX
// routed through a dynamic compressor bus so phone speakers sound rich and never clip.

class PicsineMusicEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private isPlaying = false;
  private customAudioEl: HTMLAudioElement | null = null;
  private lastCustomDataUrl: string | null = null;
  private globalUnlockAttached = false;

  // Pre-computed reusable AudioBuffers so rapid 10x+ Sky-Shot taps allocate ZERO audio buffers
  private cachedPageFlipBuffer: AudioBuffer | null = null;
  private cachedPropellantBuffer: AudioBuffer | null = null;
  private cachedBurstBuffer: AudioBuffer | null = null;
  private cachedCrackleBuffer: AudioBuffer | null = null;
  private lastLaunchSoundMs = 0;
  private lastBurstSoundMs = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      this.attachGlobalAudioUnlock();
    }
  }

  private attachGlobalAudioUnlock() {
    if (this.globalUnlockAttached) return;
    this.globalUnlockAttached = true;

    const unlock = () => {
      this.ensureContext();
      if (this.customAudioEl && this.isPlaying && this.customAudioEl.paused) {
        this.customAudioEl.play().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public ensureContext() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master SFX compressor prevents distortion on phone speakers during multi-rocket finales
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(0.95, this.ctx.currentTime);
      masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.sfxBus = masterGain;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureCachedBuffers();
  }

  private ensureCachedBuffers() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;

    if (!this.cachedPageFlipBuffer) {
      const len = Math.floor(sr * 0.14);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      this.cachedPageFlipBuffer = buf;
    }

    // Textured rocket propellant hiss/roar with rapid burning spark flutter (1.15s)
    if (!this.cachedPropellantBuffer) {
      const len = Math.floor(sr * 1.15);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        // Pink-warmth filter + flutter simulating ignited tail sparks
        prev = prev * 0.48 + white * 0.52;
        const flutter = 0.72 + 0.28 * Math.sin(i * 0.018);
        const env =
          t < 0.06
            ? t / 0.06
            : t > 0.72
            ? Math.max(0, (1 - t) / 0.28)
            : 1 - (t - 0.06) * 0.25;
        data[i] = prev * env * flutter;
      }
      this.cachedPropellantBuffer = buf;
    }

    // Realistic outdoor aerial firework shell blast: sharp non-tonal pressure crack + airy open-sky echo (1.25s)
    if (!this.cachedBurstBuffer) {
      const len = Math.floor(sr * 1.25);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let lowState = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        // Sharp crisp air-snap in first ~22ms followed by turbulent rolling sky echo
        lowState = lowState * 0.72 + white * 0.28;
        const crackSnap = t < 0.018 ? Math.sin((t / 0.018) * Math.PI) * white * 1.65 : 0;
        const echoRipple = 0.78 + 0.22 * Math.sin(i * 0.0045) * Math.cos(i * 0.0019);
        const skyBody = lowState * Math.pow(1 - t, 1.95) * echoRipple;
        data[i] = Math.max(-1, Math.min(1, crackSnap + skyBody));
      }
      this.cachedBurstBuffer = buf;
    }

    // Multi-layered sparkling firework glitter crackle & micro-pops (1.35s)
    if (!this.cachedCrackleBuffer) {
      const len = Math.floor(sr * 1.35);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const fade = t < 0.08 ? t / 0.08 : Math.pow(1 - (t - 0.08) / 0.92, 1.15);
        // Cascading crisp star-pops ("tik-tik-krr-pop") without harsh hiss
        const roll = Math.random();
        if (roll > 0.962) {
          data[i] = (Math.random() * 2 - 1) * fade * 1.35;
        } else if (roll > 0.91) {
          data[i] = (Math.random() * 2 - 1) * fade * 0.55;
        } else {
          data[i] = (Math.random() * 2 - 1) * fade * 0.08;
        }
      }
      this.cachedCrackleBuffer = buf;
    }
  }

  public startAlbumMusic(_trackId: string, customDataUrl?: string | null) {
    this.stop();
    this.lastCustomDataUrl = customDataUrl || null;

    if (customDataUrl) {
      try {
        this.customAudioEl = new Audio(customDataUrl);
        this.customAudioEl.loop = true;
        this.customAudioEl.volume = 0.76;
        this.isPlaying = true;
        this.customAudioEl.play().catch((err) => {
          console.warn('Autoplay waiting for user gesture:', err);
        });
      } catch {
        this.isPlaying = false;
      }
    } else {
      this.isPlaying = false;
    }
  }

  public playPageFlipSound() {
    try {
      this.ensureContext();
      if (!this.ctx || !this.sfxBus || !this.cachedPageFlipBuffer) return;

      const now = this.ctx.currentTime;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.cachedPageFlipBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, now);
      filter.Q.setValueAtTime(1.8, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);

      noise.start(now);
    } catch {
      // Ignore if audio context is blocked
    }
  }

  /**
   * Realistic Sky-Shot Rocket Ascending Propellant Roar + Doppler Air-Whir
   * Sounds crisp and atmospheric as the rocket climbs and slows near the top.
   */
  public playSkyShotLaunchSound() {
    const perfNow = performance.now();
    if (perfNow - this.lastLaunchSoundMs < 115) return;
    this.lastLaunchSoundMs = perfNow;

    try {
      this.ensureContext();
      if (!this.ctx || !this.sfxBus || !this.cachedPropellantBuffer) return;
      const now = this.ctx.currentTime;

      // 1. Crisp Dry Powder Fuse Ignition Puff ("Phhhft!") — no synthetic drum tone
      const puffSrc = this.ctx.createBufferSource();
      puffSrc.buffer = this.cachedPageFlipBuffer || this.cachedPropellantBuffer;
      const puffFilter = this.ctx.createBiquadFilter();
      puffFilter.type = 'bandpass';
      puffFilter.frequency.setValueAtTime(920, now);
      puffFilter.Q.setValueAtTime(1.1, now);
      const puffGain = this.ctx.createGain();
      puffGain.gain.setValueAtTime(0.16, now);
      puffGain.gain.exponentialRampToValueAtTime(0.002, now + 0.085);
      puffSrc.connect(puffFilter);
      puffFilter.connect(puffGain);
      puffGain.connect(this.sfxBus);
      puffSrc.start(now);

      // 2. Ascending Rocket Spark-Tail Fizzle & Air Whoosh ("Shhhhh-fweeee")
      const propNoise = this.ctx.createBufferSource();
      propNoise.buffer = this.cachedPropellantBuffer;
      propNoise.playbackRate.setValueAtTime(0.92 + Math.random() * 0.18, now);

      const propBand = this.ctx.createBiquadFilter();
      propBand.type = 'bandpass';
      propBand.frequency.setValueAtTime(620, now);
      propBand.frequency.exponentialRampToValueAtTime(2450, now + 0.55);
      propBand.frequency.exponentialRampToValueAtTime(860, now + 1.15);
      propBand.Q.setValueAtTime(1.65, now);

      const propGain = this.ctx.createGain();
      propGain.gain.setValueAtTime(0.002, now);
      propGain.gain.linearRampToValueAtTime(0.16, now + 0.08);
      propGain.gain.exponentialRampToValueAtTime(0.002, now + 1.14);

      propNoise.connect(propBand);
      propBand.connect(propGain);
      propGain.connect(this.sfxBus);
      propNoise.start(now);

      // 3. Delicate Airy Bottle-Rocket Whistle (subtle harmonic shimmer that tapers at peak)
      const whirOsc = this.ctx.createOscillator();
      const whirFilter = this.ctx.createBiquadFilter();
      const whirGain = this.ctx.createGain();
      whirOsc.type = 'sine';
      const baseF = 540 + Math.random() * 140;
      whirOsc.frequency.setValueAtTime(baseF, now);
      whirOsc.frequency.exponentialRampToValueAtTime(baseF * 2.25, now + 0.48);
      whirOsc.frequency.exponentialRampToValueAtTime(baseF * 1.4, now + 0.98);

      whirFilter.type = 'bandpass';
      whirFilter.frequency.setValueAtTime(1400, now);
      whirFilter.Q.setValueAtTime(1.2, now);

      whirGain.gain.setValueAtTime(0.001, now);
      whirGain.gain.linearRampToValueAtTime(0.024, now + 0.1);
      whirGain.gain.exponentialRampToValueAtTime(0.001, now + 0.96);

      whirOsc.connect(whirFilter);
      whirFilter.connect(whirGain);
      whirGain.connect(this.sfxBus);
      whirOsc.start(now);
      whirOsc.stop(now + 1.0);
    } catch {
      // ignore if audio context is blocked
    }
  }

  /**
   * Realistic Outdoor Aerial Sky-Shot Burst ("KRAAKKK-WHOOOOSH + Shimmering Starlight Crackle")
   * Pure broadband acoustic crack + atmospheric sky echo + sparkling pop tail (no electronic drum sweep!)
   */
  public playSkyShotBurstSound() {
    const perfNow = performance.now();
    if (perfNow - this.lastBurstSoundMs < 110) return;
    this.lastBurstSoundMs = perfNow;

    try {
      this.ensureContext();
      if (!this.ctx || !this.sfxBus || !this.cachedBurstBuffer || !this.cachedCrackleBuffer) return;
      const now = this.ctx.currentTime;

      // 1. Crisp High-Altitude Shell Crack ("KRAAKK!") — shaped broadband transient, zero drum pitch
      const crackNoise = this.ctx.createBufferSource();
      crackNoise.buffer = this.cachedBurstBuffer;
      crackNoise.playbackRate.setValueAtTime(1.15 + Math.random() * 0.25, now);

      const crackFilter = this.ctx.createBiquadFilter();
      crackFilter.type = 'bandpass';
      crackFilter.frequency.setValueAtTime(980 + Math.random() * 240, now);
      crackFilter.Q.setValueAtTime(0.65, now);

      const crackGain = this.ctx.createGain();
      crackGain.gain.setValueAtTime(0.38, now);
      crackGain.gain.exponentialRampToValueAtTime(0.004, now + 0.24);

      crackNoise.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(this.sfxBus);
      crackNoise.start(now);

      // 2. Wide Open-Night-Sky Rolling Echo Tail (distant thunderous air bloom)
      const skyEcho = this.ctx.createBufferSource();
      skyEcho.buffer = this.cachedBurstBuffer;
      skyEcho.playbackRate.setValueAtTime(0.74 + Math.random() * 0.14, now);

      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.setValueAtTime(680, now);
      echoFilter.frequency.exponentialRampToValueAtTime(160, now + 1.15);

      const echoGain = this.ctx.createGain();
      echoGain.gain.setValueAtTime(0.005, now);
      echoGain.gain.linearRampToValueAtTime(0.28, now + 0.035);
      echoGain.gain.exponentialRampToValueAtTime(0.002, now + 1.25);

      skyEcho.connect(echoFilter);
      echoFilter.connect(echoGain);
      echoGain.connect(this.sfxBus);
      skyEcho.start(now);

      // 3. Cascading Sparkling Starlight Crackle & Popping Embers ("krr-tik-tik-pop-chhhh")
      const crackleSrc = this.ctx.createBufferSource();
      crackleSrc.buffer = this.cachedCrackleBuffer;
      crackleSrc.playbackRate.setValueAtTime(0.92 + Math.random() * 0.22, now);

      const crackleBand = this.ctx.createBiquadFilter();
      crackleBand.type = 'bandpass';
      crackleBand.frequency.setValueAtTime(3400 + Math.random() * 900, now + 0.08);
      crackleBand.frequency.exponentialRampToValueAtTime(2100, now + 1.3);
      crackleBand.Q.setValueAtTime(0.85, now + 0.08);

      const crackleGain = this.ctx.createGain();
      crackleGain.gain.setValueAtTime(0.001, now);
      crackleGain.gain.linearRampToValueAtTime(0.24, now + 0.14);
      crackleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

      crackleSrc.connect(crackleBand);
      crackleBand.connect(crackleGain);
      crackleGain.connect(this.sfxBus);
      crackleSrc.start(now + 0.07);
    } catch {
      // ignore if audio context is blocked
    }
  }

  public playFireworkCelebrationSound() {
    this.playSkyShotLaunchSound();
  }

  /**
   * Authentic Diwali Ground Chakri (Zameen Chakri) Spinning Sound:
   * Smooth, unhurried centrifugal propellant fizz + sparkling crackle spiral for ~4.2s.
   */
  public playChakriSpinSound() {
    try {
      this.ensureContext();
      if (!this.ctx || !this.sfxBus || !this.cachedPropellantBuffer || !this.cachedCrackleBuffer) {
        return;
      }
      const now = this.ctx.currentTime;

      // 1. Smooth spinning propellant jet ("shh-vrr-shhh-vrrr") modulated by rotation LFO
      const spinNoise = this.ctx.createBufferSource();
      spinNoise.buffer = this.cachedPropellantBuffer;
      spinNoise.loop = true;
      spinNoise.playbackRate.setValueAtTime(1.15, now);

      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(950, now);
      band.frequency.exponentialRampToValueAtTime(2400, now + 0.9);
      band.frequency.setValueAtTime(2200, now + 2.8);
      band.frequency.exponentialRampToValueAtTime(1100, now + 4.15);
      band.Q.setValueAtTime(1.3, now);

      // Rotational swirl LFO modulates filter like a visible spinning wheel
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5, now);
      lfo.frequency.exponentialRampToValueAtTime(14, now + 0.9);
      lfo.frequency.exponentialRampToValueAtTime(7, now + 4.15);

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(420, now);
      lfo.connect(lfoGain);
      lfoGain.connect(band.frequency);

      const spinGain = this.ctx.createGain();
      spinGain.gain.setValueAtTime(0.005, now);
      spinGain.gain.linearRampToValueAtTime(0.18, now + 0.28);
      spinGain.gain.setValueAtTime(0.16, now + 3.0);
      spinGain.gain.exponentialRampToValueAtTime(0.002, now + 4.2);

      spinNoise.connect(band);
      band.connect(spinGain);
      spinGain.connect(this.sfxBus);

      lfo.start(now);
      spinNoise.start(now);
      lfo.stop(now + 4.25);
      spinNoise.stop(now + 4.25);

      // 2. Crisp sparkling Diwali chakri crackle overlay
      const crackle = this.ctx.createBufferSource();
      crackle.buffer = this.cachedCrackleBuffer;
      crackle.loop = true;
      crackle.playbackRate.setValueAtTime(1.25, now);

      const crackleFilter = this.ctx.createBiquadFilter();
      crackleFilter.type = 'highpass';
      crackleFilter.frequency.setValueAtTime(2300, now);

      const crackleGain = this.ctx.createGain();
      crackleGain.gain.setValueAtTime(0.01, now);
      crackleGain.gain.linearRampToValueAtTime(0.15, now + 0.35);
      crackleGain.gain.setValueAtTime(0.14, now + 2.9);
      crackleGain.gain.exponentialRampToValueAtTime(0.002, now + 4.2);

      crackle.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(this.sfxBus);
      crackle.start(now);
      crackle.stop(now + 4.25);
    } catch {
      // Ignore if audio context is blocked
    }
  }

  public pauseMusic() {
    this.isPlaying = false;
    if (this.customAudioEl && !this.customAudioEl.paused) {
      this.customAudioEl.pause();
    }
  }

  public resumeMusic() {
    if (!this.lastCustomDataUrl) return;
    if (!this.customAudioEl) {
      this.startAlbumMusic('custom_upload', this.lastCustomDataUrl);
      return;
    }
    this.isPlaying = true;
    this.customAudioEl.play().catch((err) => {
      console.warn('Resume waiting for user gesture:', err);
    });
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public stop() {
    this.isPlaying = false;
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl.currentTime = 0;
      this.customAudioEl = null;
    }
  }

  public hasAlbumMusic(): boolean {
    return Boolean(this.lastCustomDataUrl);
  }
}

export const musicEngine = new PicsineMusicEngine();
