// Rich Multi-Voice WebAudio SFX + Chinese Pentatonic Cultivation Ambient BGM
class CultivationAudio {
  enabled = true;
  bgmEnabled = true;
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private bgmStep = 0;
  private glitchBgmActive = false;
  private glitchBgmEl: HTMLAudioElement | null = null;
  private ss2BgmActive = false;
  private ss2BgmEl: HTMLAudioElement | null = null;
  private backroomsAmbActive = false;
  private brHumOsc1: OscillatorNode | null = null;
  private brHumOsc2: OscillatorNode | null = null;
  private brHumGain: GainNode | null = null;
  private brTimer: number | null = null;
  private lastBrStepAt = 0;
  private sampleCache = new Map<string, AudioBuffer>();
  private sampleLoading = new Set<string>();
  private lastSampleAt = new Map<string, number>();

  private preloadSample(url: string) {
    if (typeof window === 'undefined' || this.sampleCache.has(url) || this.sampleLoading.has(url)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.sampleLoading.add(url);
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((decoded) => {
        if (decoded) this.sampleCache.set(url, decoded);
      })
      .catch(() => {})
      .finally(() => this.sampleLoading.delete(url));
  }

  private playCorruptedSample(url: string, vol = 0.55, jitterRate = true, minGapMs = 70) {
    if (!this.enabled || typeof window === 'undefined') return;
    const now = Date.now();
    if (now - (this.lastSampleAt.get(url) || 0) < minGapMs) return;
    this.lastSampleAt.set(url, now);
    const ctx = this.ensureCtx();
    const cached = this.sampleCache.get(url);
    if (ctx && cached) {
      const src = ctx.createBufferSource();
      src.buffer = cached;
      src.playbackRate.value = jitterRate ? 0.84 + Math.random() * 0.36 : 1.0;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(ctx.currentTime);
      return;
    }
    this.preloadSample(url);
    try {
      const a = new Audio(url);
      a.volume = Math.max(0, Math.min(1, vol));
      if (jitterRate) a.playbackRate = 0.86 + Math.random() * 0.3;
      a.play().catch(() => {});
    } catch {
      // ignore autoplay block
    }
  }

  preloadGlitchAudio() {
    this.preloadSample('/assets/audio/glitch_dialogue_open.mp3');
    this.preloadSample('/assets/audio/glitch_dialogue_char.mp3');
    this.preloadSample('/assets/audio/unknown_attack.mp3');
    this.preloadSample('/assets/audio/unknown_cmd.mp3');
    this.preloadSample('/assets/audio/unknown_flee.mp3');
  }

  setGlitchBgmMode(active: boolean) {
    if (this.glitchBgmActive === active) {
      if (active && this.enabled && this.bgmEnabled && this.glitchBgmEl && this.glitchBgmEl.paused) {
        this.glitchBgmEl.play().catch(() => {});
      }
      return;
    }
    this.glitchBgmActive = active;
    if (active) {
      this.preloadGlitchAudio();
      if (this.bgmTimer !== null) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (typeof window !== 'undefined') {
        if (!this.glitchBgmEl) {
          const el = new Audio('/assets/audio/glitch_bgm.mp3');
          el.loop = true;
          el.volume = 0.42;
          this.glitchBgmEl = el;
        }
        if (this.enabled && this.bgmEnabled) {
          this.glitchBgmEl.currentTime = 0;
          this.glitchBgmEl.play().catch(() => {});
        }
      }
    } else {
      if (this.glitchBgmEl) {
        this.glitchBgmEl.pause();
      }
      if (this.enabled && this.bgmEnabled) {
        this.unlockAndStartBgm();
      }
    }
  }

  preloadSs2Audio() {
    this.preloadSample('/assets/audio/tam_nguyet_roar.mp3');
    this.preloadSample('/assets/audio/tam_nguyet_phase.mp3');
    this.preloadSample('/assets/audio/tam_nguyet_terminal.mp3');
  }

  setSs2BgmMode(active: boolean) {
    if (this.ss2BgmActive === active) {
      if (active && this.enabled && this.bgmEnabled && this.ss2BgmEl && this.ss2BgmEl.paused) {
        this.ss2BgmEl.play().catch(() => {});
      }
      return;
    }
    this.ss2BgmActive = active;
    if (active) {
      this.preloadSs2Audio();
      if (this.bgmTimer !== null) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (this.glitchBgmEl) this.glitchBgmEl.pause();
      if (typeof window !== 'undefined') {
        if (!this.ss2BgmEl) {
          const el = new Audio('/assets/audio/tam_nguyet_bgm.mp3');
          el.loop = true;
          el.volume = 0.5;
          this.ss2BgmEl = el;
        }
        if (this.enabled && this.bgmEnabled) {
          this.ss2BgmEl.currentTime = 0;
          this.ss2BgmEl.play().catch(() => {});
        }
      }
    } else {
      if (this.ss2BgmEl) this.ss2BgmEl.pause();
      if (this.enabled && this.bgmEnabled && !this.glitchBgmActive && !this.backroomsAmbActive) {
        this.unlockAndStartBgm();
      }
    }
  }

  /** Continuous 60Hz/120Hz fluorescent hum-buzz + eerie occasional distant clicks for Backrooms Level 0 */
  setBackroomsAmbience(active: boolean) {
    if (this.backroomsAmbActive === active) {
      if (active && this.brHumGain && this.ctx) {
        this.brHumGain.gain.setTargetAtTime(this.enabled && this.bgmEnabled ? 0.055 : 0.0001, this.ctx.currentTime, 0.12);
      }
      return;
    }
    this.backroomsAmbActive = active;
    if (active) {
      if (this.bgmTimer !== null) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (this.glitchBgmEl) this.glitchBgmEl.pause();
      if (this.ss2BgmEl) this.ss2BgmEl.pause();
      const ctx = this.ensureCtx();
      if (ctx) {
        try {
          const master = ctx.createGain();
          master.gain.setValueAtTime(0.0001, ctx.currentTime);
          master.gain.linearRampToValueAtTime(this.enabled && this.bgmEnabled ? 0.055 : 0.0001, ctx.currentTime + 0.6);

          // Low-pass filter so the 60Hz/120Hz fluorescent hum sounds warm, droning, and genuinely oppressive (not harsh beep)
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(340, ctx.currentTime);

          const osc1 = ctx.createOscillator();
          osc1.type = 'sawtooth';
          osc1.frequency.setValueAtTime(60, ctx.currentTime);
          const g1 = ctx.createGain();
          g1.gain.value = 0.55;

          const osc2 = ctx.createOscillator();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(120.4, ctx.currentTime);
          const g2 = ctx.createGain();
          g2.gain.value = 0.45;

          osc1.connect(g1);
          g1.connect(lp);
          osc2.connect(g2);
          g2.connect(lp);
          lp.connect(master);
          master.connect(ctx.destination);

          osc1.start();
          osc2.start();
          this.brHumOsc1 = osc1;
          this.brHumOsc2 = osc2;
          this.brHumGain = master;
        } catch {
          // ignore WebAudio state errors
        }
      }
      if (typeof window !== 'undefined' && this.brTimer === null) {
        this.brTimer = window.setInterval(() => {
          if (!this.backroomsAmbActive || !this.enabled || !this.bgmEnabled) return;
          // Occasional distant fluorescent ballast crackle or hollow far-off tap
          const r = Math.random();
          if (r < 0.28) {
            this.noise(0.06, 2800, 3.2, 0.032, 0);
          } else if (r < 0.42) {
            this.tone(92, 64, 0.16, 'sine', 0.024, 0);
          }
        }, 4200);
      }
    } else {
      if (this.brTimer !== null) {
        window.clearInterval(this.brTimer);
        this.brTimer = null;
      }
      try {
        this.brHumOsc1?.stop();
        this.brHumOsc2?.stop();
        this.brHumGain?.disconnect();
      } catch {
        // ignore
      }
      this.brHumOsc1 = null;
      this.brHumOsc2 = null;
      this.brHumGain = null;
      if (this.enabled && this.bgmEnabled && !this.glitchBgmActive && !this.ss2BgmActive) {
        this.unlockAndStartBgm();
      }
    }
  }

  /** Damp carpet wet footstep sound inside Backrooms Level 0 */
  backroomsStep() {
    if (!this.enabled) return;
    const now = Date.now();
    if (now - this.lastBrStepAt < 285) return;
    this.lastBrStepAt = now;
    this.noise(0.055, 620 + Math.random() * 240, 1.4, 0.042, 0);
    this.tone(110 + Math.random() * 24, 65, 0.045, 'sine', 0.025, 0);
  }

  /** Reality tear & noclip fall SFX */
  backroomsNoclip(stage: 'charge' | 'fall' | 'land' | 'exit') {
    if (!this.enabled) return;
    if (stage === 'charge') {
      this.tone(60, 120, 0.14, 'sawtooth', 0.07, 0);
      this.noise(0.11, 1800, 2.2, 0.08, 0.02);
    } else if (stage === 'fall') {
      // Reality snap + deep void drop rush + glitch burst
      this.noise(0.45, 420, 0.7, 0.16, 0);
      this.tone(240, 38, 0.75, 'sawtooth', 0.11, 0);
      this.glitchDialogueOpen();
    } else if (stage === 'land') {
      // Heavy soggy carpet thud + wet splash + fluorescent startup ping
      this.tone(95, 36, 0.22, 'sine', 0.16, 0);
      this.noise(0.14, 900, 0.9, 0.12, 0.02);
      this.tone(120, 120, 0.18, 'square', 0.03, 0.24);
    } else {
      // Warm real-world chime + glitch snap back to Sect
      this.glitchDialogueChar();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.tone(f, f * 1.01, 0.28, 'triangle', 0.09, 0.06 + idx * 0.06);
      });
    }
  }

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.45);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  unlockAndStartBgm() {
    const ctx = this.ensureCtx();
    if (this.ss2BgmActive) {
      if (this.enabled && this.bgmEnabled && this.ss2BgmEl && this.ss2BgmEl.paused) {
        this.ss2BgmEl.play().catch(() => {});
      }
      return;
    }
    if (this.glitchBgmActive) {
      if (this.enabled && this.bgmEnabled && this.glitchBgmEl && this.glitchBgmEl.paused) {
        this.glitchBgmEl.play().catch(() => {});
      }
      return;
    }
    if (this.backroomsAmbActive) {
      if (this.brHumGain && this.ctx) {
        this.brHumGain.gain.setTargetAtTime(this.enabled && this.bgmEnabled ? 0.055 : 0.0001, this.ctx.currentTime, 0.12);
      }
      return;
    }
    if (!ctx || !this.bgmEnabled || this.bgmTimer !== null) return;
    // Peaceful Chinese Pentatonic (C4 D4 E4 G4 A4 C5 D5 E5) guqin-like plucked notes
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const motif = [2, 3, 5, 4, 3, 2, 1, 3, 5, 7, 5, 4, 2, 1, 0, 2];

    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const note = scale[motif[this.bgmStep % motif.length]];
      this.bgmStep++;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.022, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.88);
    }, 680);
  }

  setBgmEnabled(on: boolean) {
    this.bgmEnabled = on;
    if (!on) {
      if (this.bgmTimer !== null) {
        window.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (this.glitchBgmEl) this.glitchBgmEl.pause();
      if (this.ss2BgmEl) this.ss2BgmEl.pause();
      if (this.brHumGain && this.ctx) {
        this.brHumGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
      }
    } else {
      if (this.ss2BgmActive && this.ss2BgmEl && this.enabled) {
        this.ss2BgmEl.play().catch(() => {});
      } else if (this.glitchBgmActive && this.glitchBgmEl && this.enabled) {
        this.glitchBgmEl.play().catch(() => {});
      } else if (this.backroomsAmbActive) {
        if (this.brHumGain && this.ctx && this.enabled) {
          this.brHumGain.gain.setTargetAtTime(0.055, this.ctx.currentTime, 0.12);
        }
      } else {
        this.unlockAndStartBgm();
      }
    }
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, filterFreq: number, q: number, vol: number, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.setValueAtTime(q, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  click() {
    this.unlockAndStartBgm();
    this.tone(720, 540, 0.045, 'square', 0.035);
  }

  lowMp() {
    this.unlockAndStartBgm();
    this.tone(240, 150, 0.09, 'sawtooth', 0.055, 0);
    this.tone(180, 130, 0.09, 'sawtooth', 0.045, 0.06);
  }

  hitConfirm(isCrit = false) {
    if (!this.enabled) return;
    if (isCrit) {
      this.tone(1180, 580, 0.09, 'triangle', 0.06, 0);
      this.noise(0.08, 2800, 1.4, 0.065, 0);
    } else {
      this.tone(190, 95, 0.06, 'sine', 0.05, 0);
    }
  }

  basicSlash(weaponId = 'kiem') {
    this.unlockAndStartBgm();
    if (weaponId === 'dao') {
      this.noise(0.16, 1200, 0.9, 0.13, 0);
      this.tone(420, 140, 0.15, 'sawtooth', 0.08, 0);
    } else if (weaponId === 'thuong') {
      this.noise(0.09, 3200, 2.2, 0.1, 0);
      this.tone(1180, 440, 0.1, 'triangle', 0.075, 0);
    } else if (weaponId === 'phap') {
      this.tone(680, 1240, 0.14, 'sine', 0.07, 0);
      this.noise(0.14, 1500, 1.1, 0.07, 0.03);
    } else if (weaponId === 'hoa') {
      this.noise(0.12, 1800, 1.6, 0.06, 0);
      this.tone(880, 1320, 0.12, 'triangle', 0.055, 0);
    } else if (weaponId === 'cung') {
      this.tone(520, 1450, 0.07, 'triangle', 0.075, 0);
      this.noise(0.08, 3600, 2.5, 0.08, 0.02);
    } else if (weaponId === 'quat') {
      this.noise(0.15, 2100, 1.2, 0.08, 0);
      this.tone(660, 880, 0.13, 'sine', 0.05, 0);
    } else if (weaponId === 'guitar') {
      this.yuiGuitar('basic_guitar');
    } else if (weaponId === 'ngoclong') {
      this.thanhHuyen('basic_ngoclong');
    } else if (weaponId === 'spacium') {
      this.ultramanBeam('basic_spacium');
    } else if (weaponId === 'bass') {
      this.mioBass('basic_bass');
    } else if (weaponId === 'huyet_bai') {
      this.huyetNhan('basic_huyet_bai');
    } else {
      this.noise(0.11, 2400, 1.4, 0.09, 0);
      this.tone(920, 320, 0.1, 'sawtooth', 0.055, 0);
    }
  }

  inkBrush() {
    this.unlockAndStartBgm();
    this.noise(0.14, 1600, 1.5, 0.07, 0);
    [587.33, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, f * 1.04, 0.16, 'triangle', 0.05, idx * 0.045);
    });
  }

  loiphap() {
    this.unlockAndStartBgm();
    // Thunder crack + electric snap
    this.noise(0.36, 950, 0.6, 0.16, 0);
    this.tone(1320, 140, 0.24, 'sawtooth', 0.08, 0);
    this.tone(980, 110, 0.26, 'square', 0.06, 0.04);
  }

  vankiem() {
    this.unlockAndStartBgm();
    // Rapid crystalline sword rain volley
    for (let i = 0; i < 4; i++) {
      this.tone(1100 + i * 180, 520, 0.11, 'triangle', 0.065, i * 0.055);
      this.noise(0.09, 3200, 2.0, 0.06, i * 0.055);
    }
  }

  hothe() {
    this.unlockAndStartBgm();
    // Deep jade barrier gong + shimmer
    this.tone(240, 220, 0.38, 'sine', 0.11, 0);
    this.tone(480, 960, 0.28, 'triangle', 0.06, 0.02);
  }

  danhoi() {
    this.unlockAndStartBgm();
    // Ascending pentatonic heal chime
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, f, 0.22, 'triangle', 0.065, idx * 0.06);
    });
  }

  ngukiem() {
    this.unlockAndStartBgm();
    // Sword unsheathe ring + wind whoosh
    this.tone(1480, 2180, 0.18, 'triangle', 0.075, 0);
    this.noise(0.22, 1600, 1.2, 0.07, 0.03);
  }

  skill(id?: string, weaponId = 'kiem') {
    if (weaponId === 'guitar') {
      this.yuiGuitar(id === 's4' || id === 'vankiem' ? 'fuwa_fuwa_encore' : id === 's3' || id === 'danhoi' ? 'tra_chieu_anh_dao' : id);
      return;
    }
    if (weaponId === 'ngoclong') {
      this.thanhHuyen(id === 's4' || id === 'vankiem' ? 'cuu_thien_thanh_long' : id === 's3' || id === 'danhoi' ? 'ngoc_lo_lien_hoa' : id);
      return;
    }
    if (weaponId === 'spacium') {
      this.ultramanBeam(id === 's4' || id === 'vankiem' ? 'spacium_beam' : id === 's3' || id === 'danhoi' ? 'color_timer_surge' : id);
      return;
    }
    if (weaponId === 'bass') {
      this.mioBass(id === 's4' || id === 'vankiem' ? 'mio_bass_solo' : id === 's3' || id === 'danhoi' ? 'mio_lullaby' : id);
      return;
    }
    if (weaponId === 'huyet_bai') {
      this.huyetNhan(
        id === 's4' || id === 'vankiem'
          ? 'than_long_huyet_anh'
          : id === 's3' || id === 'danhoi'
            ? 'bai_huyet_vuc'
            : id === 's2' || id === 'loiphap'
              ? 'huyet_an_nhan_gioi'
              : id
      );
      return;
    }
    if (id === 'hothe' || id === 's1') {
      this.hothe();
      if (weaponId === 'phap' || weaponId === 'cung' || weaponId === 'kiem') this.noise(0.14, 2200, 1.4, 0.07, 0.04);
      return;
    }
    if (id === 'loiphap' || id === 's2') {
      if (weaponId === 'dao') {
        this.noise(0.25, 750, 0.7, 0.16, 0);
        this.tone(360, 95, 0.24, 'sawtooth', 0.1, 0);
      } else if (weaponId === 'thuong') {
        this.noise(0.18, 2800, 1.8, 0.12, 0);
        this.tone(1320, 380, 0.22, 'sawtooth', 0.08, 0);
      } else if (weaponId === 'cung') {
        for (let i = 0; i < 3; i++) this.tone(860 + i * 220, 1480, 0.09, 'triangle', 0.065, i * 0.05);
      } else if (weaponId === 'hoa') {
        this.inkBrush();
      } else if (weaponId === 'quat') {
        this.noise(0.32, 1500, 0.9, 0.12, 0);
        this.tone(520, 920, 0.25, 'sine', 0.07, 0);
      } else {
        this.loiphap();
      }
      return;
    }
    if (id === 'danhoi' || id === 's3') return this.danhoi();
    if (id === 'vankiem' || id === 's4') {
      if (weaponId === 'dao') {
        for (let i = 0; i < 4; i++) this.noise(0.12, 950, 0.8, 0.12, i * 0.06);
      } else if (weaponId === 'phap') {
        this.noise(0.42, 650, 0.5, 0.18, 0);
        this.tone(420, 75, 0.38, 'sawtooth', 0.1, 0);
      } else {
        this.vankiem();
      }
      return;
    }
    this.tone(480, 820, 0.12, 'square', 0.05);
  }

  error() {
    this.unlockAndStartBgm();
    this.tone(190, 120, 0.16, 'sawtooth', 0.075, 0);
  }

  pickup() {
    this.unlockAndStartBgm();
    this.tone(740, 740, 0.07, 'triangle', 0.055, 0);
    this.tone(1046, 1046, 0.11, 'triangle', 0.06, 0.055);
  }

  breakthrough() {
    this.unlockAndStartBgm();
    this.noise(0.35, 700, 0.7, 0.14, 0);
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
      this.tone(f, f, 0.26, 'triangle', 0.08, idx * 0.08);
    });
  }

  thienKiep(isMajor = false) {
    this.unlockAndStartBgm();
    // Rumbling sky thunder + crackling lightning strikes
    this.noise(isMajor ? 0.65 : 0.45, 220, 0.45, 0.22, 0);
    this.tone(110, 42, 0.55, 'sawtooth', 0.14, 0.02);
    const strikes = isMajor ? 4 : 2;
    for (let i = 0; i < strikes; i++) {
      const delay = i * 0.14;
      this.noise(0.18, 2400 - i * 250, 1.4, 0.16, delay);
      this.tone(1280 + i * 160, 260, 0.16, 'square', 0.085, delay);
    }
  }

  yuiGuitar(skillId?: string) {
    this.unlockAndStartBgm();
    if (!skillId || skillId.startsWith('basic_')) {
      // Crisp bright Les Paul power-chord strum (E5)
      [329.63, 493.88, 659.25].forEach((f, idx) => {
        this.tone(f, f * 0.995, 0.22, 'sawtooth', 0.048, idx * 0.018);
      });
      return;
    }
    if (
      skillId.includes('danhoi') ||
      skillId.includes('tam') ||
      skillId.includes('xuan') ||
      skillId.includes('cam_lo') ||
      skillId.includes('tu_nguyen') ||
      skillId.includes('huyet') ||
      skillId.includes('chien_hon') ||
      skillId.includes('tra_chieu')
    ) {
      // Gentle acoustic sakura melody arpeggio
      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, idx) => {
        this.tone(f, f, 0.25, 'triangle', 0.06, idx * 0.055);
      });
      return;
    }
    if (
      skillId.includes('van_kiem') ||
      skillId.includes('loan_vu') ||
      skillId.includes('trieu_phuong') ||
      skillId.includes('luu_tinh') ||
      skillId.includes('giang_son') ||
      skillId.includes('tien_vu') ||
      skillId.includes('cuong_phien') ||
      skillId.includes('fuwa') ||
      skillId === 'guitar_encore'
    ) {
      // Full K-ON! Fuwa Fuwa concert overdrive finale chord + shimmer
      [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, idx) => {
        this.tone(f, f * 1.01, 0.48, idx < 3 ? 'sawtooth' : 'triangle', 0.05, idx * 0.032);
      });
      this.noise(0.28, 3200, 1.4, 0.07, 0.05);
      return;
    }
    // Melodic riff burst
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      this.tone(f, f, 0.2, 'sawtooth', 0.045, idx * 0.045);
    });
  }

  thanhHuyen(skillId?: string) {
    this.unlockAndStartBgm();
    if (!skillId || skillId.startsWith('basic_')) {
      // Crisp jade blade chime + wind shimmer
      this.tone(987.77, 1479.98, 0.16, 'triangle', 0.065, 0);
      this.noise(0.12, 2900, 2.0, 0.055, 0.02);
      return;
    }
    if (
      skillId.includes('van_kiem') ||
      skillId.includes('loan_vu') ||
      skillId.includes('trieu_phuong') ||
      skillId.includes('luu_tinh') ||
      skillId.includes('giang_son') ||
      skillId.includes('tien_vu') ||
      skillId.includes('cuong_phien') ||
      skillId.includes('cuu_thien') ||
      skillId === 'ngoclong_ulti'
    ) {
      // Thanh Long Jade Dragon roar + celestial guzheng sweep
      this.noise(0.45, 900, 0.8, 0.14, 0);
      this.tone(164.81, 82.41, 0.42, 'sawtooth', 0.09, 0.02);
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
        this.tone(f, f * 1.01, 0.36, 'triangle', 0.058, idx * 0.045);
      });
      return;
    }
    // Ethereal jade lotus chime cascade
    [587.33, 783.99, 1174.66].forEach((f, idx) => {
      this.tone(f, f, 0.24, 'sine', 0.06, idx * 0.05);
    });
  }

  ultramanBeam(skillId?: string) {
    this.unlockAndStartBgm();
    if (skillId === 'spacium_beam' || skillId === 'ultraman_beam' || skillId === 'basic_spacium_beam') {
      // Iconic Spacium Beam sci-fi harmonic sweep + plasma roar
      this.tone(420, 1480, 0.14, 'sine', 0.09, 0);
      this.tone(880, 1320, 0.45, 'sawtooth', 0.08, 0.08);
      this.tone(220, 440, 0.45, 'triangle', 0.08, 0.08);
      this.noise(0.42, 2600, 1.4, 0.11, 0.1);
      return;
    }
    if (skillId === 'color_timer_surge') {
      [587.33, 880, 1174.66].forEach((f, idx) => this.tone(f, f * 1.03, 0.18, 'sine', 0.075, idx * 0.09));
      return;
    }
    // Crisp Ultraman energy crescent slash
    this.tone(1120, 480, 0.14, 'triangle', 0.075, 0);
    this.noise(0.11, 3100, 2.2, 0.07, 0.01);
  }

  mioBass(skillId?: string) {
    this.unlockAndStartBgm();
    if (skillId === 'mio_bass_solo' || skillId === 'mio_amp_drop' || skillId === 'mio_amp_shock' || skillId === 'basic_bass_amp3') {
      // Deep punchy slap-bass riff + warm Marshall amp sub-drop
      [82.41, 110.0, 123.47, 164.81].forEach((f, idx) => {
        this.tone(f, f * 0.98, 0.22, 'sawtooth', 0.095, idx * 0.065);
        this.tone(f * 0.5, f * 0.49, 0.24, 'sine', 0.11, idx * 0.065);
      });
      return;
    }
    if (skillId === 'mio_lullaby') {
      [164.81, 220.0, 246.94, 329.63].forEach((f, idx) => this.tone(f, f, 0.26, 'triangle', 0.075, idx * 0.07));
      return;
    }
    // Crisp Elizabass pluck
    this.tone(98.0, 92.5, 0.15, 'sawtooth', 0.085, 0);
    this.tone(196.0, 185.0, 0.12, 'triangle', 0.06, 0.01);
  }

  huyetNhan(skillId?: string) {
    this.unlockAndStartBgm();
    if (skillId === 'than_long_huyet_anh' || skillId === 'than_long') {
      // Deep Crimson Blood Dragon Roar + Resonant Bronze Coins & Mahjong Clack
      this.noise(0.55, 620, 0.55, 0.18, 0);
      this.tone(130.81, 55.0, 0.52, 'sawtooth', 0.11, 0.02);
      this.tone(261.63, 110.0, 0.45, 'triangle', 0.085, 0.05);
      [659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
        this.tone(f, f * 0.96, 0.24, 'square', 0.04, 0.08 + idx * 0.045);
      });
      return;
    }
    if (skillId === 'huyet_an_nhan_gioi' || skillId === 'huyet_an') {
      // Blood Eye Domain expansion: deep ominous hum + crisp tile snap
      this.tone(196.0, 98.0, 0.34, 'sawtooth', 0.085, 0);
      this.noise(0.18, 2200, 1.8, 0.09, 0.03);
      [440, 587.33, 880].forEach((f, idx) => this.tone(f, f * 1.02, 0.18, 'triangle', 0.06, idx * 0.055));
      return;
    }
    if (skillId === 'bai_huyet_vuc' || skillId === 'vuc_huyet') {
      // Swirling Blood Vortex + Mahjong tile clatter + mystic chime
      [392.0, 493.88, 659.25, 987.77].forEach((f, idx) => this.tone(f, f * 1.03, 0.2, 'sine', 0.065, idx * 0.05));
      this.noise(0.22, 1600, 1.3, 0.075, 0.04);
      return;
    }
    // Crisp Blood Claw slash + ivory tile snap
    this.noise(0.12, 2600, 1.6, 0.095, 0);
    this.tone(740, 240, 0.13, 'sawtooth', 0.065, 0);
    this.tone(1480, 980, 0.06, 'triangle', 0.05, 0.02);
  }

  glitchDialogueOpen() {
    this.playCorruptedSample('/assets/audio/glitch_dialogue_open.mp3', 0.68, true, 120);
  }

  glitchDialogueChar() {
    this.playCorruptedSample('/assets/audio/glitch_dialogue_char.mp3', 0.44, true, 90);
  }

  unknownAttack() {
    this.playCorruptedSample('/assets/audio/unknown_attack.mp3', 0.56, true, 140);
  }

  unknownCmd() {
    this.playCorruptedSample('/assets/audio/unknown_cmd.mp3', 0.65, true, 180);
  }

  unknownFlee() {
    this.playCorruptedSample('/assets/audio/unknown_flee.mp3', 0.72, false, 200);
  }

  tamNguyetRoar() {
    this.playCorruptedSample('/assets/audio/tam_nguyet_roar.mp3', 0.72, true, 180);
  }

  tamNguyetPhase() {
    this.playCorruptedSample('/assets/audio/tam_nguyet_phase.mp3', 0.78, false, 220);
  }

  tamNguyetTerminal() {
    this.playCorruptedSample('/assets/audio/tam_nguyet_terminal.mp3', 0.7, true, 160);
  }

  glitch(heavy = false) {
    if (heavy) {
      this.glitchDialogueOpen();
    } else {
      this.glitchDialogueChar();
    }
  }

  healPotion() {
    this.unlockAndStartBgm();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, f * 1.02, 0.14, 'sine', 0.08, idx * 0.045);
    });
  }

  pvpCutsceneSlam(
    theme:
      | 'vuonglam'
      | 'huyetnhan'
      | 'thanhhuyen'
      | 'ultraman'
      | 'yui'
      | 'mio'
      | 'dao'
      | 'thuong'
      | 'phap'
      | 'hoa'
      | 'cung'
      | 'quat'
      | 'xianxia'
  ) {
    if (!this.enabled) return;
    // Sharp anime slash-in riser + punchy sub drop
    this.tone(180, 720, 0.12, 'sawtooth', 0.075, 0);
    this.tone(105, 36, 0.5, 'sine', 0.2, 0.1);
    this.noise(0.24, 1800, 1.0, 0.13, 0.07);
    if (theme === 'vuonglam' || theme === 'huyetnhan') {
      this.tone(138, 48, 0.62, 'sawtooth', 0.11, 0.14);
      this.noise(0.5, 620, 0.55, 0.15, 0.14);
      [330, 311.13, 246.94, 164.81].forEach((f, idx) => this.tone(f, f * 0.94, 0.32, 'triangle', 0.055, 0.18 + idx * 0.06));
      return;
    }
    if (theme === 'ultraman') {
      this.tone(420, 1680, 0.24, 'sine', 0.11, 0.12);
      this.tone(880, 1320, 0.62, 'sawtooth', 0.085, 0.22);
      this.noise(0.45, 2900, 1.5, 0.11, 0.22);
      return;
    }
    if (theme === 'yui') {
      // Bright pop-rock major guitar chord strum + sakura sparkle
      [329.63, 415.3, 493.88, 659.25, 830.61].forEach((f, idx) => {
        this.tone(f, f * 1.015, 0.5, 'sawtooth', 0.055, 0.1 + idx * 0.035);
      });
      return;
    }
    if (theme === 'mio') {
      // Deep midnight sub-bass drop & punchy octave groove
      [82.41, 110, 164.81, 146.83].forEach((f, idx) => {
        this.tone(f, f * 0.97, 0.45, 'square', 0.075, 0.11 + idx * 0.08);
      });
      this.noise(0.32, 950, 0.8, 0.12, 0.12);
      return;
    }
    if (theme === 'thanhhuyen') {
      this.tone(174.61, 87.31, 0.55, 'sawtooth', 0.085, 0.14);
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => this.tone(f, f * 1.01, 0.44, 'triangle', 0.06, 0.14 + idx * 0.055));
      return;
    }
    if (theme === 'dao' || theme === 'thuong') {
      this.noise(0.42, 2200, 0.9, 0.16, 0.12);
      this.tone(240, 72, 0.48, 'sawtooth', 0.1, 0.12);
      return;
    }
    [440, 587.33, 659.25, 880, 1174.66].forEach((f, idx) => this.tone(f, f * 1.015, 0.46, 'triangle', 0.06, 0.12 + idx * 0.05));
    this.noise(0.4, 1200, 0.8, 0.12, 0.14);
  }

  backroomsHollow(cue: 'lure_cry' | 'rip' | 'screech' | 'lunge' | 'tendril' | 'blackout' | 'maul' | 'shred_death' | 'hollow_die') {
    if (!this.enabled) return;
    if (cue === 'lure_cry') {
      // Uncanny echoing human-mimicry formant cry ("Cứu...") down a damp hallway
      this.tone(415, 360, 0.42, 'triangle', 0.06, 0);
      this.tone(830, 710, 0.38, 'sine', 0.032, 0.04);
      this.tone(365, 310, 0.55, 'triangle', 0.045, 0.44);
      return;
    }
    if (cue === 'rip') {
      // Visceral wet flesh-tearing + bone crack + squelching slime
      this.noise(0.55, 680, 0.9, 0.24, 0);
      this.noise(0.38, 1950, 1.4, 0.18, 0.08);
      this.tone(160, 42, 0.52, 'sawtooth', 0.16, 0.04);
      this.noise(0.32, 420, 1.8, 0.16, 0.34);
      return;
    }
    if (cue === 'screech') {
      // Distorted inhuman wet-metallic shriek
      this.tone(1280, 420, 0.72, 'sawtooth', 0.12, 0);
      this.tone(1345, 390, 0.72, 'square', 0.075, 0.03);
      this.noise(0.65, 2400, 1.6, 0.15, 0.04);
      return;
    }
    if (cue === 'lunge') {
      // Coiled wet hiss -> sudden whip pounce
      this.noise(0.28, 1500, 1.2, 0.14, 0);
      this.tone(320, 88, 0.32, 'sawtooth', 0.11, 0.24);
      return;
    }
    if (cue === 'tendril') {
      // Wet whip snap
      this.noise(0.18, 2200, 1.5, 0.15, 0);
      this.tone(580, 140, 0.16, 'triangle', 0.09, 0.02);
      return;
    }
    if (cue === 'blackout') {
      // Heavy electrical breaker slam + ballast power-down groan
      this.tone(120, 38, 0.45, 'sawtooth', 0.16, 0);
      this.noise(0.12, 3200, 2.2, 0.14, 0);
      return;
    }
    if (cue === 'maul') {
      // Heavy wet claw tear impact
      this.noise(0.22, 920, 0.8, 0.22, 0);
      this.tone(145, 38, 0.24, 'sawtooth', 0.18, 0);
      return;
    }
    if (cue === 'shred_death') {
      // Horrific multi-rip tearing barrage -> eerie single drip into blackout!
      this.noise(0.65, 760, 0.7, 0.26, 0);
      this.noise(0.45, 2100, 1.2, 0.2, 0.15);
      this.tone(130, 28, 0.75, 'sawtooth', 0.22, 0);
      this.noise(0.35, 1100, 1.1, 0.2, 0.45);
      // Hollow water drip in pitch silence
      this.tone(720, 1180, 0.06, 'sine', 0.06, 1.35);
      this.tone(680, 1120, 0.06, 'sine', 0.05, 1.95);
      return;
    }
    // hollow_die: boiling black slime dissolving
    this.tone(240, 52, 0.85, 'sawtooth', 0.14, 0);
    this.noise(0.9, 640, 1.2, 0.16, 0.05);
  }
}

export const sfx = new CultivationAudio();
