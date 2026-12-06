import type { SurfaceType } from './nature-scene';

type AudioCtxCtor = typeof AudioContext;

function getAudioContextCtor(): AudioCtxCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioCtxCtor; webkitAudioContext?: AudioCtxCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export class SoundEngine {
  enabled = true;
  ambienceEnabled = false;
  volume = 0.55;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private lastStepTime = 0;
  private ambienceChirpTimer = 2.5;
  private isNight = false;

  unlock(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.volume;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      this.noiseBuffer = this.buildNoiseBuffer(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0; let b1 = 0; let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
    return buffer;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
    }
    if (!enabled) this.stopAmbienceNode();
    else if (this.ambienceEnabled) this.startAmbienceNode();
  }

  setAmbience(enabled: boolean, isNight: boolean): void {
    this.ambienceEnabled = enabled;
    this.isNight = isNight;
    if (!enabled || !this.enabled) {
      this.stopAmbienceNode();
      return;
    }
    this.startAmbienceNode();
    if (this.ambienceFilter && this.ctx) {
      this.ambienceFilter.frequency.setTargetAtTime(isNight ? 320 : 540, this.ctx.currentTime, 0.4);
    }
  }

  private startAmbienceNode(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || this.ambienceSource) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = this.isNight ? 320 : 540;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.value = 0.055;
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
    this.ambienceSource = src;
    this.ambienceFilter = filter;
    this.ambienceGain = gain;
  }

  private stopAmbienceNode(): void {
    if (this.ambienceSource) {
      try { this.ambienceSource.stop(); } catch { /* ignore */ }
      this.ambienceSource.disconnect();
      this.ambienceSource = null;
    }
    this.ambienceFilter?.disconnect();
    this.ambienceFilter = null;
    this.ambienceGain?.disconnect();
    this.ambienceGain = null;
  }

  updateAmbience(delta: number, isNight: boolean, windStrength: number): void {
    this.isNight = isNight;
    if (!this.enabled || !this.ambienceEnabled || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.ambienceSource) this.startAmbienceNode();
    if (this.ambienceGain) {
      const target = 0.035 + Math.min(0.11, windStrength * 0.045);
      this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
    }
    this.ambienceChirpTimer -= delta;
    if (this.ambienceChirpTimer <= 0) {
      this.ambienceChirpTimer = isNight ? 2.2 + Math.random() * 2.8 : 4.0 + Math.random() * 5.0;
      if (isNight) this.playCricketChirp();
      else this.playBirdChirp();
    }
  }

  private playBirdChirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 2400 + Math.random() * 900;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.14);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.035, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  private playCricketChirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i += 1) {
      const start = t + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4150 + Math.random() * 240, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.02, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);
      osc.connect(gain).connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.055);
    }
  }

  playFootstep(surface: SurfaceType, intensity = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - this.lastStepTime < 0.075) return;
    this.lastStepTime = t;
    const vol = Math.max(0.15, Math.min(1, intensity)) * 0.34;
    const jitter = 0.9 + Math.random() * 0.22;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (surface === 'water') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950 * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(2600 * jitter, t + 0.11);
      filter.Q.value = 1.4;
      gain.gain.setValueAtTime(vol * 1.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(t, Math.random() * 0.7, 0.2);
      this.tone(420 * jitter, 760 * jitter, 0.09, vol * 0.35, 'sine');
      return;
    }

    if (surface === 'wood') {
      this.tone(195 * jitter, 118 * jitter, 0.08, vol * 0.95, 'triangle');
      filter.type = 'bandpass';
      filter.frequency.value = 780 * jitter;
      filter.Q.value = 2.0;
      gain.gain.setValueAtTime(vol * 0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(t, Math.random() * 0.7, 0.09);
      return;
    }

    if (surface === 'stone') {
      this.tone(290 * jitter, 140 * jitter, 0.045, vol * 0.55, 'triangle');
      filter.type = 'bandpass';
      filter.frequency.value = 1850 * jitter;
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(vol * 0.85, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(t, Math.random() * 0.7, 0.07);
      return;
    }

    if (surface === 'track') {
      this.tone(155 * jitter, 75 * jitter, 0.07, vol * 0.8, 'sine');
      filter.type = 'bandpass';
      filter.frequency.value = 980 * jitter;
      filter.Q.value = 1.6;
      gain.gain.setValueAtTime(vol * 0.55, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(t, Math.random() * 0.7, 0.08);
      return;
    }

    // grass or sand
    filter.type = 'bandpass';
    filter.frequency.value = (surface === 'sand' ? 1650 : 1180) * jitter;
    filter.Q.value = surface === 'sand' ? 1.5 : 1.0;
    gain.gain.setValueAtTime(vol * 0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t, Math.random() * 0.7, 0.11);
    this.tone(115 * jitter, 65, 0.055, vol * 0.3, 'sine');
  }

  playJump(): void { this.tone(240, 490, 0.12, 0.16, 'sine'); }
  playLand(impact = 1): void { this.tone(135, 58, 0.1, Math.min(0.32, 0.12 * impact), 'triangle'); }
  playKick(): void { this.tone(185, 62, 0.11, 0.28, 'sine'); }
  playTrampoline(): void {
    this.tone(180, 620, 0.24, 0.26, 'sine');
    this.tone(260, 840, 0.18, 0.12, 'triangle');
  }
  playHeadpat(): void {
    this.tone(587, 880, 0.14, 0.14, 'sine');
    setTimeout(() => this.tone(880, 1174, 0.15, 0.11, 'sine'), 65);
  }
  playPoke(): void { this.tone(520, 310, 0.11, 0.16, 'triangle'); }
  playBuildPlace(): void { this.tone(320, 460, 0.08, 0.16, 'triangle'); }
  playStarCollect(): void {
    this.tone(660, 880, 0.1, 0.16, 'sine');
    setTimeout(() => this.tone(880, 1320, 0.18, 0.16, 'sine'), 75);
  }
  playWhistle(): void { this.tone(1750, 1820, 0.28, 0.18, 'sine'); }
  playSpeechBlip(pitchBias = 1): void {
    const f = (380 + Math.random() * 140) * pitchBias;
    this.tone(f, f * 1.12, 0.055, 0.075, 'sine');
  }

  private tone(freqStart: number, freqEnd: number, duration: number, peakGain: number, type: OscillatorType): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peakGain, t + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  dispose(): void {
    this.stopAmbienceNode();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

export class AudioMouthDriver {
  micActive = false;
  musicActive = false;
  musicPaused = false;
  musicFileName: string | null = null;
  beatDanceEnabled = true;
  mouthWeight = 0;
  mouthVowelIndex = 0;
  beatEnergy = 0;
  danceRateMultiplier = 1;

  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioUrl: string | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private bassHistory = 0.08;
  private beatPulse = 0;

  private ensureAnalyser(): AudioContext {
    if (this.ctx && this.analyser) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const Ctor = getAudioContextCtor();
    if (!Ctor) throw new Error('当前浏览器不支持 Web Audio');
    const ctx = new Ctor();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.72;
    this.ctx = ctx;
    this.analyser = analyser;
    this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    this.timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    return ctx;
  }

  async startMic(): Promise<void> {
    if (this.micActive) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('浏览器未开放麦克风权限');
    this.stopMusic();
    const ctx = this.ensureAnalyser();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    const src = ctx.createMediaStreamSource(stream);
    src.connect(this.analyser!);
    this.micStream = stream;
    this.micSource = src;
    this.micActive = true;
  }

  stopMic(): void {
    this.micSource?.disconnect();
    this.micSource = null;
    this.micStream?.getTracks().forEach(t => t.stop());
    this.micStream = null;
    this.micActive = false;
    this.mouthWeight = 0;
  }

  async loadMusicFile(file: File): Promise<void> {
    this.stopMic();
    this.stopMusic();
    const ctx = this.ensureAnalyser();
    const url = URL.createObjectURL(file);
    const el = new Audio(url);
    el.loop = true;
    el.crossOrigin = 'anonymous';
    const src = ctx.createMediaElementSource(el);
    src.connect(this.analyser!);
    this.analyser!.connect(ctx.destination);
    await el.play();
    this.audioEl = el;
    this.audioUrl = url;
    this.musicSource = src;
    this.musicFileName = file.name;
    this.musicActive = true;
    this.musicPaused = false;
  }

  toggleMusicPause(): void {
    if (!this.audioEl || !this.musicActive) return;
    if (this.audioEl.paused) {
      this.audioEl.play().catch(() => {});
      this.musicPaused = false;
    } else {
      this.audioEl.pause();
      this.musicPaused = true;
    }
  }

  stopMusic(): void {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    this.musicSource?.disconnect();
    this.musicSource = null;
    if (this.analyser && this.ctx) {
      try { this.analyser.disconnect(this.ctx.destination); } catch { /* ignore */ }
    }
    if (this.audioUrl) {
      URL.revokeObjectURL(this.audioUrl);
      this.audioUrl = null;
    }
    this.musicActive = false;
    this.musicPaused = false;
    this.musicFileName = null;
    this.mouthWeight = 0;
    this.beatEnergy = 0;
    this.danceRateMultiplier = 1;
  }

  get active(): boolean {
    return this.micActive || (this.musicActive && !this.musicPaused);
  }

  update(delta: number): void {
    if (!this.active || !this.analyser || !this.freqData || !this.timeData) {
      this.mouthWeight = Math.max(0, this.mouthWeight - delta * 6);
      this.beatEnergy = Math.max(0, this.beatEnergy - delta * 4);
      return;
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);

    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i += 1) {
      const v = (this.timeData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    const targetMouth = Math.min(1, Math.max(0, (rms - 0.015) * 7.5));
    this.mouthWeight += (targetMouth - this.mouthWeight) * Math.min(1, delta * 22);

    // Spectral centroid selects varied natural vowel shapes
    let weightedSum = 0;
    let totalMag = 0;
    let bassSum = 0;
    for (let i = 1; i < this.freqData.length; i += 1) {
      const m = this.freqData[i] / 255;
      if (i <= 10) bassSum += m;
      weightedSum += i * m;
      totalMag += m;
    }
    const centroid = totalMag > 0.01 ? weightedSum / totalMag : 15;
    this.mouthVowelIndex = centroid < 14 ? 2 : centroid < 24 ? 0 : centroid < 38 ? 4 : centroid < 56 ? 3 : 1;

    const bass = bassSum / 10;
    this.bassHistory += (bass - this.bassHistory) * Math.min(1, delta * 2.5);
    if (bass > this.bassHistory * 1.28 && bass > 0.22) {
      this.beatPulse = 1;
    } else {
      this.beatPulse = Math.max(0, this.beatPulse - delta * 4.5);
    }
    this.beatEnergy = Math.min(1, bass * 1.4 + this.beatPulse * 0.4);
    this.danceRateMultiplier = 0.75 + Math.min(0.9, this.beatEnergy * 0.85);
  }

  dispose(): void {
    this.stopMic();
    this.stopMusic();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
