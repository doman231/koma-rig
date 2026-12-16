export type LipSyncSource = 'none' | 'mic' | 'file';

export interface LipSyncSample {
  active: boolean;
  source: LipSyncSource;
  /** Normalized mouth openness 0..1 */
  mouthOpenY: number;
  /** Raw smoothed speech level 0..1 for UI meter */
  level: number;
  /** Subtle head/body energy envelope 0..1 for natural PNGTuber+ speaking bounce */
  speakEnergy: number;
  /** Continuous phase while speaking (radians) */
  speakPhase: number;
}

/**
 * Pure Web Audio API real-time lip-sync analyzer.
 * Supports both live microphone input and local audio file playback.
 * Designed to be sampled directly inside Live2DStage's 60fps rAF loop with zero React overhead.
 */
export class AudioLipSyncEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioObjectUrl: string | null = null;
  private timeDomainBuf: Float32Array<ArrayBuffer> | null = null;
  private freqBuf: Uint8Array<ArrayBuffer> | null = null;

  private source: LipSyncSource = 'none';
  private fileName: string | null = null;
  private sensitivity = 1.45;
  private noiseGate = 0.018;

  private smoothMouth = 0;
  private smoothLevel = 0;
  private speakEnergy = 0;
  private speakPhase = 0;

  getSource(): LipSyncSource {
    return this.source;
  }

  getFileName(): string | null {
    return this.fileName;
  }

  isActive(): boolean {
    return this.source !== 'none' && this.analyser !== null;
  }

  setSensitivity(val: number): void {
    this.sensitivity = Math.max(0.4, Math.min(3.0, val));
  }

  getSensitivity(): number {
    return this.sensitivity;
  }

  private ensureContext(): AudioContext {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Current browser does not support Web Audio API.');
    }
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.45;

    this.ctx = ctx;
    this.analyser = analyser;
    this.timeDomainBuf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
    this.freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    return ctx;
  }

  async startMic(): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone API is unavailable in this browser/context (HTTPS required).');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    try {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const srcNode = ctx.createMediaStreamSource(stream);
      srcNode.connect(this.analyser!);
      this.micStream = stream;
      this.source = 'mic';
      this.fileName = null;
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop());
      this.stop();
      throw err;
    }
  }

  async startAudioFile(file: File, onEnded?: () => void): Promise<void> {
    this.stop();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';

    try {
      const srcNode = ctx.createMediaElementSource(audio);
      srcNode.connect(this.analyser!);
      // Route audio to speakers so the user hears playback while character lip-syncs
      this.analyser!.connect(ctx.destination);

      this.audioEl = audio;
      this.audioObjectUrl = url;
      this.source = 'file';
      this.fileName = file.name;

      audio.addEventListener(
        'ended',
        () => {
          this.stop();
          onEnded?.();
        },
        { once: true }
      );

      await audio.play();
    } catch (err) {
      URL.revokeObjectURL(url);
      this.stop();
      throw err;
    }
  }

  stop(): void {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.src = '';
      } catch {
        // ignore
      }
      this.audioEl = null;
    }
    if (this.audioObjectUrl) {
      URL.revokeObjectURL(this.audioObjectUrl);
      this.audioObjectUrl = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.timeDomainBuf = null;
    this.freqBuf = null;
    this.source = 'none';
    this.fileName = null;
    this.smoothMouth = 0;
    this.smoothLevel = 0;
    this.speakEnergy = 0;
  }

  /**
   * Sample current frame audio loudness & vocal-band energy.
   * Safe to call every animation frame (60-165fps).
   */
  sample(dt: number): LipSyncSample {
    if (!this.analyser || !this.timeDomainBuf || !this.freqBuf || !this.ctx || this.source === 'none') {
      return {
        active: false,
        source: 'none',
        mouthOpenY: 0,
        level: 0,
        speakEnergy: 0,
        speakPhase: this.speakPhase,
      };
    }

    // 1) Time-domain RMS
    this.analyser.getFloatTimeDomainData(this.timeDomainBuf);
    let sumSq = 0;
    for (let i = 0; i < this.timeDomainBuf.length; i++) {
      const v = this.timeDomainBuf[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeDomainBuf.length);

    // 2) Vocal speech band (approx 180Hz - 3200Hz) energy
    this.analyser.getByteFrequencyData(this.freqBuf);
    const binHz = this.ctx.sampleRate / this.analyser.fftSize;
    const startBin = Math.max(1, Math.floor(180 / binHz));
    const endBin = Math.min(this.freqBuf.length - 1, Math.ceil(3200 / binHz));
    let bandSum = 0;
    let bandCount = 0;
    for (let i = startBin; i <= endBin; i++) {
      bandSum += this.freqBuf[i] / 255;
      bandCount++;
    }
    const voiceBand = bandCount > 0 ? bandSum / bandCount : 0;

    // Blend RMS + speech band, subtract noise gate
    const combined = rms * 2.2 + voiceBand * 0.55;
    const gated = Math.max(0, combined - this.noiseGate);
    // Soft non-linear curve so normal speech reaches 0.45..0.95 naturally without clipping flat
    const targetMouth = Math.min(1, Math.pow(gated * this.sensitivity * 2.6, 0.82));

    const attack = 1 - Math.exp(-26 * dt);
    const release = 1 - Math.exp(-14 * dt);
    const alpha = targetMouth > this.smoothMouth ? attack : release;
    this.smoothMouth += (targetMouth - this.smoothMouth) * alpha;

    const levelAlpha = 1 - Math.exp(-16 * dt);
    this.smoothLevel += (Math.min(1, gated * this.sensitivity * 2.8) - this.smoothLevel) * levelAlpha;

    const speakingTarget = this.smoothMouth > 0.08 ? Math.min(1, this.smoothMouth * 1.15) : 0;
    const energyRate = speakingTarget > this.speakEnergy ? 7 : 3.5;
    this.speakEnergy += (speakingTarget - this.speakEnergy) * (1 - Math.exp(-energyRate * dt));
    if (this.speakEnergy > 0.02) {
      this.speakPhase += dt * (5.2 + this.speakEnergy * 3.8);
    }

    return {
      active: true,
      source: this.source,
      mouthOpenY: this.smoothMouth < 0.015 ? 0 : this.smoothMouth,
      level: this.smoothLevel,
      speakEnergy: this.speakEnergy,
      speakPhase: this.speakPhase,
    };
  }
}
