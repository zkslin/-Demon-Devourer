// Procedural Web Audio API synthesizer for weighty dark-fantasy melee, combo foley, Demon Ult & dungeon reverb

export type SoundForm = 'human' | 'pact' | 'wolf' | 'sacred' | 'demon' | 'half_demon';
export type HitMaterial = 'bone' | 'armor' | 'flesh';
export type DungeonAcousticTheme = 'abbey' | 'crypt';

interface NoiseOptions {
  duration: number;
  freqStart: number;
  freqEnd?: number;
  q?: number;
  gain: number;
  type?: BiquadFilterType;
  delay?: number;
  attack?: number;
  reverbSend?: number;
  pan?: number;
  dryDrive?: boolean;
}

interface ToneOptions {
  freqStart: number;
  freqEnd: number;
  duration: number;
  type: OscillatorType;
  gain: number;
  delay?: number;
  attack?: number;
  reverbSend?: number;
  pan?: number;
  dryDrive?: boolean;
}

interface AcousticProfile {
  duration: number;
  decay: number;
  damping: number;
  cutoff: number;
  returnGain: number;
}

const ACOUSTIC_PROFILES: Record<DungeonAcousticTheme, AcousticProfile> = {
  abbey: {
    duration: 1.32,
    decay: 2.8,
    damping: 0.62,
    cutoff: 2950,
    returnGain: 0.4,
  },
  crypt: {
    duration: 2.12,
    decay: 2.2,
    damping: 0.46,
    cutoff: 2150,
    returnGain: 0.52,
  },
};

function jitter(range = 0.035): number {
  return 1 + (Math.random() * 2 - 1) * range;
}

function makeSoftClipCurve(amount = 2.6): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryPresenceFilter: BiquadFilterNode | null = null;
  private impactShaper: WaveShaperNode | null = null;
  private impactBusGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbSendBus: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbFilter: BiquadFilterNode | null = null;
  private reverbReturnGain: GainNode | null = null;
  private irCache: Partial<Record<DungeonAcousticTheme, AudioBuffer>> = {};
  private currentTheme: DungeonAcousticTheme = 'abbey';
  private noiseBuffer: AudioBuffer | null = null;
  private activeChargeStop: (() => void) | null = null;

  public muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.cancelHeavyCharge();
      if (this.masterGain && this.ctx) {
        try {
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setValueAtTime(0, now);
        } catch {
          // ignore
        }
      }
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.masterGain && this.ctx) {
        try {
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setValueAtTime(0.94, now);
        } catch {
          // ignore
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.initAudioGraph(this.ctx);
        }
      }
      if (!this.ctx) return null;
      if (this.ctx.state !== 'running') {
        // Trigger async unlock on gesture without piling pre-unlock voices at t=0
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return null;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private initAudioGraph(ctx: AudioContext) {
    // Master soft-limiting bus so layered heavy cleaves, crits & reverb never clip
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.94;

    // Gentle high-shelf presence lift on dry combat signals so strikes cut clearly through reverb
    this.dryPresenceFilter = ctx.createBiquadFilter();
    this.dryPresenceFilter.type = 'highshelf';
    this.dryPresenceFilter.frequency.value = 3100;
    this.dryPresenceFilter.gain.value = 2.6;

    // Subtle analog saturation bus for sub/crunch melee punch (audible weight even on small speakers)
    this.impactBusGain = ctx.createGain();
    this.impactBusGain.gain.value = 0.9;
    this.impactShaper = ctx.createWaveShaper();
    this.impactShaper.curve = makeSoftClipCurve(2.2);
    this.impactShaper.oversample = '2x';
    this.impactBusGain.connect(this.impactShaper);
    this.impactShaper.connect(this.dryPresenceFilter);

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -13;
    this.compressor.knee.value = 16;
    this.compressor.ratio.value = 6.5;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.14;

    this.dryPresenceFilter.connect(this.masterGain);
    this.masterGain.connect(this.compressor);
    this.compressor.connect(ctx.destination);

    // Stereo dungeon convolution reverb bus
    this.reverbSendBus = ctx.createGain();
    this.reverbSendBus.gain.value = 1;

    this.convolver = ctx.createConvolver();
    this.reverbFilter = ctx.createBiquadFilter();
    this.reverbFilter.type = 'lowpass';
    this.reverbReturnGain = ctx.createGain();

    this.reverbSendBus.connect(this.convolver);
    this.convolver.connect(this.reverbFilter);
    this.reverbFilter.connect(this.reverbReturnGain);
    this.reverbReturnGain.connect(this.masterGain);

    // Shared 2.4s white noise buffer to avoid allocating per-impact
    const noiseLen = Math.floor(ctx.sampleRate * 2.4);
    this.noiseBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }

    this.applyAcousticTheme(ctx, this.currentTheme);
  }

  private buildImpulseResponse(ctx: AudioContext, profile: AcousticProfile): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * profile.duration));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    // Deterministic stone early reflections (vaulted walls / floor bounce)
    const taps = [
      { ms: 13, gain: 0.42, pan: -0.65 },
      { ms: 22, gain: 0.36, pan: 0.6 },
      { ms: 35, gain: 0.28, pan: -0.4 },
      { ms: 49, gain: 0.23, pan: 0.5 },
      { ms: 67, gain: 0.18, pan: -0.25 },
      { ms: 86, gain: 0.14, pan: 0.3 },
    ];
    for (let idx = 0; idx < taps.length; idx++) {
      const tap = taps[idx];
      const pos = Math.floor((tap.ms / 1000) * ctx.sampleRate);
      if (pos < length) {
        const sign = idx % 2 === 0 ? 1 : -1;
        const lGain = tap.gain * (0.5 - tap.pan * 0.45);
        const rGain = tap.gain * (0.5 + tap.pan * 0.45);
        left[pos] += sign * lGain;
        right[pos] += sign * rGain;
        if (pos + 2 < length) {
          left[pos + 2] += sign * lGain * 0.45;
          right[pos + 2] += -sign * rGain * 0.45;
        }
      }
    }

    // Late diffuse stereo tail with progressive high-frequency damping
    let lpL = 0;
    let lpR = 0;
    const preDelay = Math.floor(ctx.sampleRate * 0.011);
    for (let i = preDelay; i < length; i++) {
      const norm = (i - preDelay) / Math.max(1, length - preDelay);
      const env = Math.pow(1 - norm, profile.decay);
      const damp = Math.min(0.95, 0.2 + norm * (1 - profile.damping));
      const rawL = Math.random() * 2 - 1;
      const rawR = Math.random() * 2 - 1;
      lpL = lpL * damp + rawL * (1 - damp);
      lpR = lpR * damp + rawR * (1 - damp);
      left[i] += lpL * env * 0.56;
      right[i] += lpR * env * 0.56;
    }

    return buffer;
  }

  private applyAcousticTheme(ctx: AudioContext, theme: DungeonAcousticTheme) {
    if (!this.convolver || !this.reverbFilter || !this.reverbReturnGain) return;
    const profile = ACOUSTIC_PROFILES[theme];
    if (!this.irCache[theme]) {
      this.irCache[theme] = this.buildImpulseResponse(ctx, profile);
    }
    this.convolver.buffer = this.irCache[theme] ?? null;
    const now = ctx.currentTime;
    this.reverbFilter.frequency.setTargetAtTime(profile.cutoff, now, 0.08);
    this.reverbReturnGain.gain.setTargetAtTime(profile.returnGain, now, 0.08);
  }

  public setEnvironment(theme: DungeonAcousticTheme) {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    if (this.ctx) {
      this.applyAcousticTheme(this.ctx, theme);
    }
  }

  private connectOutput(
    node: AudioNode,
    ctx: AudioContext,
    reverbSend = 0,
    pan = 0,
    dryDrive = false
  ): () => void {
    const owned: AudioNode[] = [node];
    let out: AudioNode = node;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      out = panner;
      owned.push(panner);
    }
    if (dryDrive && this.impactBusGain) {
      out.connect(this.impactBusGain);
    } else if (this.dryPresenceFilter) {
      out.connect(this.dryPresenceFilter);
    } else if (this.masterGain) {
      out.connect(this.masterGain);
    } else {
      out.connect(ctx.destination);
    }
    if (reverbSend > 0.001 && this.reverbSendBus) {
      const send = ctx.createGain();
      send.gain.value = reverbSend;
      out.connect(send);
      send.connect(this.reverbSendBus);
      owned.push(send);
    }
    return () => {
      for (const n of owned) {
        try {
          n.disconnect();
        } catch {
          // already disconnected
        }
      }
    };
  }

  private emitNoise(opts: NoiseOptions) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    try {
      const t = ctx.currentTime + (opts.delay ?? 0);
      const attack = Math.min(opts.attack ?? 0.003, opts.duration * 0.45);

      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const maxOffset = Math.max(0, this.noiseBuffer.duration - opts.duration - 0.05);
      const offset = Math.random() * maxOffset;

      const filter = ctx.createBiquadFilter();
      filter.type = opts.type ?? 'bandpass';
      filter.Q.setValueAtTime(opts.q ?? 1.2, t);
      filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), t);
      if (opts.freqEnd !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), t + opts.duration);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + opts.duration);

      source.connect(filter);
      filter.connect(gain);
      const disposeOutput = this.connectOutput(
        gain,
        ctx,
        opts.reverbSend ?? 0,
        opts.pan ?? 0,
        opts.dryDrive ?? false
      );
      source.onended = () => {
        try {
          source.disconnect();
          filter.disconnect();
        } catch {
          // ignore
        }
        disposeOutput();
      };

      source.start(t, offset, opts.duration + 0.02);
      source.stop(t + opts.duration + 0.03);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  private emitTone(opts: ToneOptions) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime + (opts.delay ?? 0);
      const attack = Math.min(opts.attack ?? 0.004, opts.duration * 0.4);

      const osc = ctx.createOscillator();
      osc.type = opts.type;
      osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t + opts.duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + opts.duration);

      osc.connect(gain);
      const disposeOutput = this.connectOutput(
        gain,
        ctx,
        opts.reverbSend ?? 0,
        opts.pan ?? 0,
        opts.dryDrive ?? false
      );
      osc.onended = () => {
        try {
          osc.disconnect();
        } catch {
          // ignore
        }
        disposeOutput();
      };

      osc.start(t);
      osc.stop(t + opts.duration + 0.02);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  public cancelHeavyCharge() {
    if (this.activeChargeStop) {
      const stop = this.activeChargeStop;
      this.activeChargeStop = null;
      stop();
    }
  }

  public playHeavyCharge(duration: number, form: SoundForm, demonUltActive = false) {
    this.cancelHeavyCharge();
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    try {
      const safeDur = Math.max(0.12, duration);
      const t = ctx.currentTime;
      const j = jitter(0.025);

      const effectiveForm: SoundForm = demonUltActive ? 'demon' : form;
      const formCharge = {
        human: { base: 72, peak: 225, osc: 'sawtooth' as OscillatorType, noiseStart: 280, noiseEnd: 1550, glint: 820 },
        pact: { base: 64, peak: 205, osc: 'sawtooth' as OscillatorType, noiseStart: 250, noiseEnd: 1380, glint: 740 },
        wolf: { base: 92, peak: 280, osc: 'sawtooth' as OscillatorType, noiseStart: 420, noiseEnd: 2200, glint: 960 },
        sacred: { base: 146.83, peak: 440, osc: 'triangle' as OscillatorType, noiseStart: 620, noiseEnd: 2650, glint: 1318.5 },
        demon: { base: 44, peak: 148, osc: 'sawtooth' as OscillatorType, noiseStart: 180, noiseEnd: 1080, glint: 560 },
        half_demon: { base: 38, peak: 132, osc: 'sawtooth' as OscillatorType, noiseStart: 160, noiseEnd: 960, glint: 500 },
      }[effectiveForm];

      const chargeMaster = ctx.createGain();
      chargeMaster.gain.setValueAtTime(0.001, t);
      chargeMaster.gain.exponentialRampToValueAtTime(demonUltActive ? 1.1 : 0.95, t + safeDur * 0.88);
      chargeMaster.gain.exponentialRampToValueAtTime(0.001, t + safeDur + 0.06);
      const disposeOutput = this.connectOutput(chargeMaster, ctx, demonUltActive ? 0.44 : 0.34, 0);

      // 1. Rising tension oscillator with sweeping lowpass filter
      const osc = ctx.createOscillator();
      osc.type = formCharge.osc;
      osc.frequency.setValueAtTime(formCharge.base * j, t);
      osc.frequency.exponentialRampToValueAtTime(formCharge.peak * j, t + safeDur);

      const oscFilter = ctx.createBiquadFilter();
      oscFilter.type = 'lowpass';
      oscFilter.frequency.setValueAtTime(formCharge.base * 3.2, t);
      oscFilter.frequency.exponentialRampToValueAtTime(formCharge.peak * 5.2, t + safeDur);
      oscFilter.Q.value = 3.2;

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.001, t);
      oscGain.gain.linearRampToValueAtTime(effectiveForm === 'sacred' ? 0.088 : 0.08, t + safeDur * 0.78);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + safeDur + 0.04);

      osc.connect(oscFilter);
      oscFilter.connect(oscGain);
      oscGain.connect(chargeMaster);

      // 2. Subharmonic weight riser
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(Math.max(30, formCharge.base * 0.55) * j, t);
      subOsc.frequency.exponentialRampToValueAtTime(Math.max(55, formCharge.peak * 0.46) * j, t + safeDur);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, t);
      subGain.gain.linearRampToValueAtTime(demonUltActive ? 0.14 : 0.11, t + safeDur * 0.85);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + safeDur + 0.04);

      subOsc.connect(subGain);
      subGain.connect(chargeMaster);

      // 3. Air suction noise sweep
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.Q.value = 2.6;
      noiseFilter.frequency.setValueAtTime(formCharge.noiseStart * j, t);
      noiseFilter.frequency.exponentialRampToValueAtTime(formCharge.noiseEnd * j, t + safeDur);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, t);
      noiseGain.gain.linearRampToValueAtTime(0.13, t + safeDur * 0.82);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + safeDur + 0.04);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(chargeMaster);

      // 4. Peak-charge metallic glint cue
      const glintTime = t + safeDur * 0.76;
      const glint = ctx.createOscillator();
      glint.type = 'triangle';
      glint.frequency.setValueAtTime(formCharge.glint * j, glintTime);
      glint.frequency.exponentialRampToValueAtTime(formCharge.glint * 1.32 * j, glintTime + 0.12);

      const glintGain = ctx.createGain();
      glintGain.gain.setValueAtTime(0.0008, glintTime);
      glintGain.gain.linearRampToValueAtTime(effectiveForm === 'sacred' ? 0.08 : 0.06, glintTime + 0.014);
      glintGain.gain.exponentialRampToValueAtTime(0.0008, glintTime + 0.16);

      glint.connect(glintGain);
      glintGain.connect(chargeMaster);

      const noiseDur = Math.min(this.noiseBuffer.duration, safeDur + 0.08);
      const maxNoiseOffset = Math.max(0, this.noiseBuffer.duration - noiseDur - 0.04);

      osc.start(t);
      subOsc.start(t);
      noise.start(t, Math.random() * maxNoiseOffset, noiseDur);
      glint.start(glintTime);

      osc.stop(t + safeDur + 0.08);
      subOsc.stop(t + safeDur + 0.08);
      noise.stop(t + safeDur + 0.08);
      glint.stop(glintTime + 0.18);

      let disposed = false;
      const disposeGraph = () => {
        if (disposed) return;
        disposed = true;
        for (const n of [osc, oscFilter, oscGain, subOsc, subGain, noise, noiseFilter, noiseGain, glint, glintGain]) {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        }
        disposeOutput();
      };

      let stopped = false;
      const stopFn = () => {
        if (stopped) return;
        stopped = true;
        if (this.activeChargeStop === stopFn) {
          this.activeChargeStop = null;
        }
        const now = ctx.currentTime;
        try {
          chargeMaster.gain.cancelScheduledValues(now);
          chargeMaster.gain.setValueAtTime(Math.max(0.0008, chargeMaster.gain.value), now);
          chargeMaster.gain.exponentialRampToValueAtTime(0.0008, now + 0.025);
        } catch {
          // ignore
        }
        for (const src of [osc, subOsc, noise, glint]) {
          try {
            src.stop(now + 0.03);
          } catch {
            // already stopped
          }
        }
      };

      glint.onended = () => {
        if (this.activeChargeStop === stopFn) {
          this.activeChargeStop = null;
        }
        disposeGraph();
      };

      this.activeChargeStop = stopFn;
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  playSwing(
    isHeavy: boolean,
    form: SoundForm,
    step: string = isHeavy ? 'HEAVY' : 'L1',
    demonUltActive = false,
    weapon?: 'dagger' | 'claws' | 'scythe'
  ) {
    const j = jitter(0.035);
    const timbre = {
      human: { baseFreq: 1, toneType: 'triangle' as OscillatorType, q: 1.5, edgeFreq: 540, gainScale: 1.0 },
      pact: { baseFreq: 0.9, toneType: 'sawtooth' as OscillatorType, q: 1.4, edgeFreq: 450, gainScale: 1.04 },
      wolf: { baseFreq: 1.28, toneType: 'sawtooth' as OscillatorType, q: 1.9, edgeFreq: 680, gainScale: 1.04 },
      sacred: { baseFreq: 1.15, toneType: 'triangle' as OscillatorType, q: 1.35, edgeFreq: 1040, gainScale: 0.96 },
      demon: { baseFreq: 0.68, toneType: 'sawtooth' as OscillatorType, q: 1.25, edgeFreq: 310, gainScale: 1.14 },
      half_demon: { baseFreq: 0.62, toneType: 'sawtooth' as OscillatorType, q: 1.2, edgeFreq: 275, gainScale: 1.18 },
    }[form];

    // Extra fiery orange abyssal flame-tear whoosh on every swing during Demon Transformation Ultimate
    if (demonUltActive) {
      this.emitNoise({
        duration: step === 'HEAVY' ? 0.26 : 0.16,
        freqStart: 1350 * j,
        freqEnd: 210 * j,
        q: 1.15,
        gain: step === 'HEAVY' ? 0.2 : 0.145,
        type: 'bandpass',
        attack: 0.003,
        reverbSend: 0.5,
        dryDrive: true,
      });
      this.emitTone({
        freqStart: 220 * j,
        freqEnd: 68 * j,
        duration: step === 'HEAVY' ? 0.2 : 0.12,
        type: 'sawtooth',
        gain: 0.055,
        reverbSend: 0.4,
      });
    }

    // Differentiated weapon swing layer (dagger / claws / scythe)
    if (weapon === 'claws' && step !== 'HEAVY' && step !== 'SKILL_E') {
      // Rapid sharp high-frequency double-tear transient
      this.emitNoise({
        duration: 0.055,
        freqStart: 4200 * j,
        freqEnd: 1550 * j,
        q: 2.8,
        gain: 0.17,
        type: 'highpass',
        attack: 0.001,
        reverbSend: 0.18,
        pan: -0.18,
      });
      this.emitNoise({
        duration: 0.06,
        freqStart: 4700 * j,
        freqEnd: 1720 * j,
        q: 2.9,
        gain: 0.15,
        type: 'highpass',
        attack: 0.001,
        delay: 0.032,
        reverbSend: 0.2,
        pan: 0.18,
      });
      this.emitTone({
        freqStart: 780 * j,
        freqEnd: 240 * j,
        duration: 0.08,
        type: 'sawtooth',
        gain: 0.055,
        reverbSend: 0.16,
      });
      return;
    }

    if (weapon === 'scythe' && step !== 'SKILL_E') {
      // Heavy low-frequency sweeping wind roar
      this.emitNoise({
        duration: step === 'HEAVY' ? 0.36 : 0.28,
        freqStart: 760 * j,
        freqEnd: 115 * j,
        q: 0.85,
        gain: step === 'HEAVY' ? 0.34 : 0.28,
        type: 'lowpass',
        attack: 0.016,
        reverbSend: 0.62,
        dryDrive: true,
      });
      this.emitNoise({
        duration: 0.22,
        freqStart: 1450 * j,
        freqEnd: 260 * j,
        q: 1.4,
        gain: 0.15,
        type: 'bandpass',
        delay: 0.02,
        reverbSend: 0.48,
      });
      this.emitTone({
        freqStart: 128 * timbre.baseFreq * j,
        freqEnd: 34 * j,
        duration: 0.27,
        type: 'triangle',
        gain: 0.19,
        reverbSend: 0.52,
        dryDrive: true,
      });
      return;
    }

    if (weapon === 'dagger' && step !== 'HEAVY' && step !== 'SKILL_E' && step !== 'L3') {
      // Crisp short high-frequency white-noise slice
      this.emitNoise({
        duration: 0.085,
        freqStart: 3600 * j,
        freqEnd: 1150 * j,
        q: 2.2,
        gain: 0.145,
        type: 'highpass',
        attack: 0.002,
        reverbSend: 0.14,
        pan: step === 'L2' ? 0.14 : -0.14,
      });
      this.emitTone({
        freqStart: 310 * timbre.baseFreq * j,
        freqEnd: 125 * j,
        duration: 0.075,
        type: 'triangle',
        gain: 0.055,
        reverbSend: 0.12,
      });
      return;
    }

    if (step === 'HEAVY') {
      this.emitNoise({
        duration: 0.29,
        freqStart: 1480 * timbre.baseFreq * j,
        freqEnd: 220 * timbre.baseFreq * j,
        q: timbre.q * 0.85,
        gain: 0.31 * timbre.gainScale,
        type: 'bandpass',
        attack: 0.01,
        reverbSend: 0.6,
        dryDrive: true,
      });
      this.emitNoise({
        duration: 0.19,
        freqStart: 3100 * j,
        freqEnd: 620 * j,
        q: 2.1,
        gain: 0.16,
        type: 'bandpass',
        delay: 0.012,
        reverbSend: 0.46,
      });
      this.emitTone({
        freqStart: 152 * timbre.baseFreq * j,
        freqEnd: 36 * j,
        duration: 0.29,
        type: 'sine',
        gain: 0.24 * timbre.gainScale,
        reverbSend: 0.56,
        dryDrive: true,
      });
      this.emitTone({
        freqStart: timbre.edgeFreq * 0.92 * j,
        freqEnd: timbre.edgeFreq * 0.36 * j,
        duration: 0.22,
        type: timbre.toneType,
        gain: 0.08,
        delay: 0.01,
        reverbSend: 0.52,
      });
      return;
    }

    if (step === 'SKILL_E') {
      this.emitNoise({
        duration: 0.16,
        freqStart: 3400 * j,
        freqEnd: 740 * timbre.baseFreq * j,
        q: 2.35,
        gain: 0.22,
        type: 'bandpass',
        attack: 0.004,
        reverbSend: 0.36,
      });
      this.emitTone({
        freqStart: 440 * timbre.baseFreq * j,
        freqEnd: 105 * j,
        duration: 0.14,
        type: 'sawtooth',
        gain: 0.09,
        reverbSend: 0.32,
        dryDrive: true,
      });
      return;
    }

    if (step === 'L3') {
      this.emitNoise({
        duration: 0.21,
        freqStart: 2050 * timbre.baseFreq * j,
        freqEnd: 340 * timbre.baseFreq * j,
        q: timbre.q * 0.95,
        gain: 0.25 * timbre.gainScale,
        type: 'bandpass',
        attack: 0.007,
        reverbSend: 0.44,
        dryDrive: true,
      });
      this.emitNoise({
        duration: 0.09,
        freqStart: 3600 * j,
        freqEnd: 1300 * j,
        q: 2.5,
        gain: 0.135,
        type: 'highpass',
        delay: 0.022,
        reverbSend: 0.38,
      });
      this.emitTone({
        freqStart: 230 * timbre.baseFreq * j,
        freqEnd: 48 * j,
        duration: 0.19,
        type: timbre.toneType,
        gain: 0.12 * timbre.gainScale,
        reverbSend: 0.4,
        dryDrive: true,
      });
      return;
    }

    if (step === 'L2') {
      this.emitNoise({
        duration: 0.11,
        freqStart: 1320 * timbre.baseFreq * j,
        freqEnd: 2950 * timbre.baseFreq * j,
        q: timbre.q * 1.15,
        gain: 0.16 * timbre.gainScale,
        type: 'bandpass',
        attack: 0.004,
        reverbSend: 0.22,
        pan: 0.18,
      });
      this.emitTone({
        freqStart: 275 * timbre.baseFreq * j,
        freqEnd: 108 * timbre.baseFreq * j,
        duration: 0.1,
        type: timbre.toneType,
        gain: 0.075,
        reverbSend: 0.18,
        pan: 0.18,
      });
      return;
    }

    // L1 crisp horizontal slice
    this.emitNoise({
      duration: isHeavy ? 0.18 : 0.115,
      freqStart: (isHeavy ? 1180 : 1920) * timbre.baseFreq * j,
      freqEnd: (isHeavy ? 340 : 620) * timbre.baseFreq * j,
      q: timbre.q,
      gain: (isHeavy ? 0.22 : 0.14) * timbre.gainScale,
      type: 'bandpass',
      attack: 0.005,
      reverbSend: isHeavy ? 0.36 : 0.16,
      pan: -0.14,
    });
    this.emitTone({
      freqStart: (isHeavy ? 180 : 235) * timbre.baseFreq * j,
      freqEnd: (isHeavy ? 60 : 80) * timbre.baseFreq * j,
      duration: isHeavy ? 0.16 : 0.095,
      type: timbre.toneType,
      gain: isHeavy ? 0.095 : 0.062,
      reverbSend: isHeavy ? 0.3 : 0.14,
      pan: -0.14,
    });
  }

  playHit(
    isHeavy: boolean,
    isCrit = false,
    step: string = isHeavy ? 'HEAVY' : 'L1',
    form: SoundForm = 'human',
    material: HitMaterial = 'flesh',
    demonUltActive = false
  ) {
    const j = jitter(0.035);
    const isFinisher = step === 'L3' || step === 'HEAVY' || isHeavy || demonUltActive;
    const stepTier =
      step === 'HEAVY' ? 3 : step === 'L3' ? 2 : step === 'L2' ? 1 : step === 'SKILL_E' ? 1.5 : 0;

    const reverbSend =
      step === 'HEAVY' ? 0.54 : step === 'L3' ? 0.4 : step === 'L2' ? 0.22 : 0.17;
    const ringBase = (540 + stepTier * 118) * j;

    // 1. Frame-0 razor-instant contact snap transient (makes strikes feel immediate & lethal)
    this.emitNoise({
      duration: 0.02,
      freqStart: material === 'armor' ? 4200 * j : material === 'bone' ? 2600 * j : 1900 * j,
      freqEnd: 950 * j,
      q: 2.0,
      gain: isFinisher ? 0.24 : 0.18,
      type: 'highpass',
      attack: 0.001,
      reverbSend: reverbSend * 0.45,
      dryDrive: true,
    });

    // 2. Saturated sub-bass body thump (heavier on demon / L3 / HEAVY / Demon Ult)
    const isDemonicForm = form === 'demon' || form === 'half_demon';
    const subStart = (demonUltActive ? 112 : isDemonicForm ? 118 : isFinisher ? 136 : 172) * j;
    const subEnd = demonUltActive || isDemonicForm ? 26 : isFinisher ? 30 : 42;
    this.emitTone({
      freqStart: subStart,
      freqEnd: subEnd,
      duration: isFinisher ? 0.21 : 0.125,
      type: 'sine',
      gain: (demonUltActive ? 0.3 : isFinisher ? 0.27 : 0.2) * (form === 'sacred' ? 0.92 : 1),
      attack: 0.0015,
      reverbSend: reverbSend * 0.68,
      dryDrive: true,
    });

    // 3. Target-material impact body (bone clack / steel armor clang / meaty flesh thud)
    if (material === 'bone') {
      this.emitNoise({
        duration: 0.075,
        freqStart: 1850 * j,
        freqEnd: 580 * j,
        q: 2.4,
        gain: isFinisher ? 0.26 : 0.19,
        type: 'bandpass',
        attack: 0.0015,
        reverbSend,
        dryDrive: true,
      });
      this.emitTone({
        freqStart: 420 * j,
        freqEnd: 165 * j,
        duration: 0.055,
        type: 'triangle',
        gain: 0.095,
        attack: 0.001,
        reverbSend: reverbSend * 0.7,
      });
    } else if (material === 'armor') {
      this.emitNoise({
        duration: isFinisher ? 0.14 : 0.085,
        freqStart: 1380 * j,
        freqEnd: 380 * j,
        q: 1.5,
        gain: isFinisher ? 0.26 : 0.2,
        type: 'bandpass',
        attack: 0.0015,
        reverbSend: reverbSend + 0.06,
        dryDrive: true,
      });
      // Detuned metallic plate partials
      this.emitTone({
        freqStart: ringBase * 1.18,
        freqEnd: ringBase * 0.96,
        duration: isFinisher ? 0.19 : 0.13,
        type: 'triangle',
        gain: isFinisher ? 0.095 : 0.072,
        delay: 0.002,
        reverbSend: reverbSend + 0.12,
      });
      this.emitTone({
        freqStart: ringBase * 1.67,
        freqEnd: ringBase * 1.38,
        duration: isFinisher ? 0.16 : 0.1,
        type: 'sine',
        gain: isFinisher ? 0.068 : 0.05,
        delay: 0.004,
        reverbSend: reverbSend + 0.14,
      });
    } else {
      // Flesh / leather visceral tear
      this.emitNoise({
        duration: isFinisher ? 0.15 : 0.09,
        freqStart: (isFinisher ? 860 : 1260) * j,
        freqEnd: (isFinisher ? 220 : 380) * j,
        q: 0.9,
        gain: isFinisher ? 0.29 : 0.21,
        type: 'lowpass',
        attack: 0.002,
        reverbSend,
        dryDrive: true,
      });
    }

    // Extra crisp metallic shatter high chime on critical hits
    if (isCrit) {
      this.emitTone({
        freqStart: 2280 * j,
        freqEnd: 1620 * j,
        duration: 0.16,
        type: 'triangle',
        gain: 0.085,
        attack: 0.001,
        reverbSend: reverbSend + 0.14,
      });
      this.emitTone({
        freqStart: 3420 * j,
        freqEnd: 2980 * j,
        duration: 0.11,
        type: 'sine',
        gain: 0.06,
        delay: 0.004,
        reverbSend: reverbSend + 0.18,
      });
    }

    // 4. Form-specific blade/claw/hallowed edge layer
    if (form === 'wolf') {
      this.emitNoise({
        duration: 0.065,
        freqStart: 3600 * j,
        freqEnd: 1200 * j,
        q: 1.8,
        gain: isFinisher ? 0.17 : 0.125,
        type: 'bandpass',
        attack: 0.001,
        reverbSend: reverbSend * 0.7,
      });
    } else if (form === 'sacred') {
      this.emitTone({
        freqStart: 987.77 * j,
        freqEnd: 987.77 * j,
        duration: isFinisher ? 0.22 : 0.14,
        type: 'sine',
        gain: isFinisher ? 0.068 : 0.048,
        delay: 0.003,
        reverbSend: reverbSend + 0.16,
      });
      this.emitTone({
        freqStart: 1479.98 * j,
        freqEnd: 1479.98 * j,
        duration: 0.12,
        type: 'sine',
        gain: 0.036,
        delay: 0.005,
        reverbSend: reverbSend + 0.16,
      });
    } else if (form === 'demon' || form === 'half_demon' || form === 'pact' || demonUltActive) {
      this.emitTone({
        freqStart: 185 * j,
        freqEnd: 52 * j,
        duration: isFinisher ? 0.17 : 0.11,
        type: 'sawtooth',
        gain: demonUltActive ? 0.11 : 0.08,
        delay: 0.002,
        reverbSend: reverbSend + 0.08,
        dryDrive: true,
      });
    }

    // 5. Rising dual-oscillator steel edge ping across L1 → L2 → L3
    this.emitTone({
      freqStart: ringBase,
      freqEnd: ringBase * 0.8,
      duration: isFinisher ? 0.13 : 0.09,
      type: 'triangle',
      gain: isFinisher ? 0.072 : 0.052,
      delay: 0.003,
      reverbSend: reverbSend + 0.06,
    });
    this.emitTone({
      freqStart: ringBase * 1.49,
      freqEnd: ringBase * 1.2,
      duration: isFinisher ? 0.105 : 0.07,
      type: 'sine',
      gain: isFinisher ? 0.046 : 0.034,
      delay: 0.005,
      reverbSend: reverbSend + 0.08,
    });

    // 6. Hellfire crackle when striking under Demon Transformation Ultimate
    if (demonUltActive) {
      this.emitNoise({
        duration: 0.09,
        freqStart: 2200 * j,
        freqEnd: 680 * j,
        q: 1.4,
        gain: 0.14,
        type: 'bandpass',
        delay: 0.008,
        reverbSend: 0.56,
        dryDrive: true,
      });
    }

    // 7. Critical shimmer sting
    if (isCrit) {
      this.emitTone({
        freqStart: 820 * j,
        freqEnd: 1240 * j,
        duration: 0.14,
        type: 'triangle',
        gain: 0.095,
        delay: 0.007,
        reverbSend: Math.min(0.68, reverbSend + 0.16),
      });
    }
  }

  playCritImpact(isBreak: boolean) {
    const j = jitter(0.03);
    const rev = isBreak ? 0.72 : 0.58;

    this.emitTone({
      freqStart: (isBreak ? 124 : 142) * j,
      freqEnd: 26,
      duration: isBreak ? 0.34 : 0.25,
      type: 'sine',
      gain: isBreak ? 0.32 : 0.26,
      attack: 0.0015,
      reverbSend: rev * 0.85,
      dryDrive: true,
    });
    this.emitNoise({
      duration: 0.025,
      freqStart: 3800 * j,
      freqEnd: 1200 * j,
      q: 1.8,
      gain: 0.24,
      type: 'highpass',
      attack: 0.001,
      reverbSend: rev * 0.55,
      dryDrive: true,
    });
    this.emitNoise({
      duration: isBreak ? 0.23 : 0.16,
      freqStart: (isBreak ? 860 : 1120) * j,
      freqEnd: 185,
      q: 1.0,
      gain: isBreak ? 0.32 : 0.25,
      type: 'lowpass',
      attack: 0.002,
      reverbSend: rev,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: (isBreak ? 920 : 760) * j,
      freqEnd: (isBreak ? 1380 : 1080) * j,
      duration: 0.19,
      type: 'triangle',
      gain: 0.12,
      delay: 0.006,
      reverbSend: rev + 0.06,
    });
    if (isBreak) {
      this.emitTone({
        freqStart: 1318 * j,
        freqEnd: 659 * j,
        duration: 0.29,
        type: 'sawtooth',
        gain: 0.065,
        delay: 0.016,
        reverbSend: 0.74,
      });
      this.emitNoise({
        duration: 0.18,
        freqStart: 3800 * j,
        freqEnd: 1400 * j,
        q: 2.2,
        gain: 0.13,
        type: 'highpass',
        delay: 0.014,
        reverbSend: 0.7,
      });
    }
  }

  playDemonUltReady() {
    this.emitTone({ freqStart: 146.83, freqEnd: 146.83, duration: 0.42, type: 'triangle', gain: 0.11, reverbSend: 0.56 });
    this.emitTone({ freqStart: 220, freqEnd: 293.66, duration: 0.34, type: 'sine', gain: 0.08, delay: 0.06, reverbSend: 0.58 });
  }

  playDemonUltCast() {
    // Cataclysmic transformation eruption: sub blast + abyssal horn + seal shatter + fiery roar
    this.emitTone({
      freqStart: 135,
      freqEnd: 26,
      duration: 0.58,
      type: 'sine',
      gain: 0.34,
      attack: 0.004,
      reverbSend: 0.76,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 110,
      freqEnd: 36,
      duration: 0.68,
      type: 'sawtooth',
      gain: 0.16,
      attack: 0.025,
      reverbSend: 0.78,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 164.81,
      freqEnd: 55,
      duration: 0.62,
      type: 'sawtooth',
      gain: 0.095,
      delay: 0.02,
      attack: 0.03,
      reverbSend: 0.76,
    });
    this.emitNoise({
      duration: 0.55,
      freqStart: 1850,
      freqEnd: 190,
      q: 0.9,
      gain: 0.3,
      type: 'lowpass',
      attack: 0.005,
      reverbSend: 0.78,
      dryDrive: true,
    });
    this.emitNoise({
      duration: 0.28,
      freqStart: 4200,
      freqEnd: 980,
      q: 2.0,
      gain: 0.15,
      type: 'highpass',
      delay: 0.015,
      reverbSend: 0.72,
    });
    // Filtered guttural demon growl noise burst
    this.emitNoise({
      duration: 0.62,
      freqStart: 320,
      freqEnd: 120,
      q: 3.4,
      gain: 0.26,
      type: 'bandpass',
      attack: 0.015,
      reverbSend: 0.8,
      dryDrive: true,
    });
    // Dark cathedral tritone bell burst
    this.emitTone({ freqStart: 440, freqEnd: 415, duration: 0.52, type: 'triangle', gain: 0.09, delay: 0.03, reverbSend: 0.76 });
    this.emitTone({ freqStart: 622.25, freqEnd: 587.33, duration: 0.48, type: 'sine', gain: 0.065, delay: 0.045, reverbSend: 0.78 });
  }

  playDemonUltEnd() {
    this.emitNoise({
      duration: 0.36,
      freqStart: 920,
      freqEnd: 180,
      q: 1.2,
      gain: 0.14,
      type: 'lowpass',
      reverbSend: 0.48,
    });
    this.emitTone({
      freqStart: 146.83,
      freqEnd: 52,
      duration: 0.34,
      type: 'triangle',
      gain: 0.08,
      reverbSend: 0.45,
    });
  }

  playPlayerHurt() {
    this.emitNoise({
      duration: 0.18,
      freqStart: 580,
      freqEnd: 200,
      q: 1.0,
      gain: 0.26,
      type: 'lowpass',
      reverbSend: 0.25,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 132,
      freqEnd: 46,
      duration: 0.22,
      type: 'sawtooth',
      gain: 0.14,
      reverbSend: 0.22,
      dryDrive: true,
    });
  }

  playDodge() {
    this.emitNoise({
      duration: 0.12,
      freqStart: 1950,
      freqEnd: 920,
      q: 2.1,
      gain: 0.125,
      type: 'bandpass',
      reverbSend: 0.16,
    });
    this.emitTone({
      freqStart: 260,
      freqEnd: 120,
      duration: 0.1,
      type: 'sine',
      gain: 0.04,
      reverbSend: 0.1,
    });
  }

  playDodgeCancel() {
    this.emitNoise({
      duration: 0.09,
      freqStart: 2700,
      freqEnd: 1350,
      q: 2.6,
      gain: 0.14,
      type: 'bandpass',
      reverbSend: 0.2,
    });
    this.emitTone({
      freqStart: 350,
      freqEnd: 195,
      duration: 0.08,
      type: 'triangle',
      gain: 0.055,
      reverbSend: 0.18,
    });
  }

  playFormSwitch(form: SoundForm) {
    if (form === 'wolf') {
      this.emitTone({ freqStart: 150, freqEnd: 260, duration: 0.15, type: 'sawtooth', gain: 0.075, reverbSend: 0.28 });
      this.emitNoise({ duration: 0.11, freqStart: 1400, freqEnd: 880, q: 1.8, gain: 0.11, type: 'bandpass', reverbSend: 0.24 });
    } else if (form === 'sacred') {
      this.emitTone({ freqStart: 587.33, freqEnd: 880, duration: 0.18, type: 'triangle', gain: 0.08, reverbSend: 0.42 });
    } else if (form === 'demon' || form === 'half_demon') {
      this.emitTone({ freqStart: form === 'half_demon' ? 110 : 130, freqEnd: 50, duration: 0.22, type: 'sawtooth', gain: 0.1, reverbSend: 0.42 });
      this.emitNoise({ duration: 0.16, freqStart: 700, freqEnd: 220, q: 1.2, gain: 0.125, type: 'lowpass', reverbSend: 0.36 });
    } else if (form === 'pact') {
      this.emitTone({ freqStart: 220, freqEnd: 118, duration: 0.15, type: 'sawtooth', gain: 0.08, reverbSend: 0.32 });
    } else {
      this.emitTone({ freqStart: 320, freqEnd: 480, duration: 0.12, type: 'triangle', gain: 0.07, reverbSend: 0.26 });
    }
  }

  playOathFulfilled() {
    this.emitTone({ freqStart: 523.25, freqEnd: 523.25, duration: 0.2, type: 'triangle', gain: 0.1, delay: 0, reverbSend: 0.44 });
    this.emitTone({ freqStart: 783.99, freqEnd: 783.99, duration: 0.26, type: 'sine', gain: 0.1, delay: 0.05, reverbSend: 0.48 });
    this.emitTone({ freqStart: 1046.5, freqEnd: 1046.5, duration: 0.34, type: 'sine', gain: 0.08, delay: 0.1, reverbSend: 0.54 });
  }

  playWolfInstinctMax() {
    this.emitTone({ freqStart: 160, freqEnd: 240, duration: 0.18, type: 'sawtooth', gain: 0.09, delay: 0, reverbSend: 0.32 });
    this.emitTone({ freqStart: 240, freqEnd: 320, duration: 0.22, type: 'triangle', gain: 0.08, delay: 0.06, reverbSend: 0.36 });
  }

  playEnemyTelegraph() {
    this.emitTone({ freqStart: 460, freqEnd: 620, duration: 0.11, type: 'sine', gain: 0.045, reverbSend: 0.18 });
  }

  playBossRoar() {
    this.emitNoise({
      duration: 0.48,
      freqStart: 420,
      freqEnd: 150,
      q: 0.85,
      gain: 0.26,
      type: 'lowpass',
      reverbSend: 0.72,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 98,
      freqEnd: 36,
      duration: 0.54,
      type: 'sawtooth',
      gain: 0.14,
      reverbSend: 0.68,
      dryDrive: true,
    });
  }

  playReaction() {
    this.emitTone({ freqStart: 340, freqEnd: 680, duration: 0.16, type: 'triangle', gain: 0.09, reverbSend: 0.32 });
    this.emitTone({ freqStart: 510, freqEnd: 255, duration: 0.22, type: 'sawtooth', gain: 0.06, delay: 0.05, reverbSend: 0.3 });
  }

  playEnemyDeath() {
    this.emitNoise({ duration: 0.18, freqStart: 620, freqEnd: 220, q: 1.1, gain: 0.16, type: 'lowpass', reverbSend: 0.36 });
    this.emitTone({ freqStart: 180, freqEnd: 52, duration: 0.22, type: 'triangle', gain: 0.08, reverbSend: 0.32 });
  }

  playLootDrop(rarity: 'common' | 'rare' | 'epic' | 'cursed') {
    if (rarity === 'cursed') {
      this.emitTone({ freqStart: 220, freqEnd: 140, duration: 0.22, type: 'sawtooth', gain: 0.09, delay: 0, reverbSend: 0.46 });
      this.emitTone({ freqStart: 440, freqEnd: 660, duration: 0.28, type: 'triangle', gain: 0.08, delay: 0.06, reverbSend: 0.5 });
    } else if (rarity === 'epic') {
      this.emitTone({ freqStart: 587.33, freqEnd: 587.33, duration: 0.18, type: 'triangle', gain: 0.09, delay: 0, reverbSend: 0.44 });
      this.emitTone({ freqStart: 880, freqEnd: 880, duration: 0.26, type: 'sine', gain: 0.09, delay: 0.05, reverbSend: 0.48 });
      this.emitTone({ freqStart: 1174.66, freqEnd: 1174.66, duration: 0.34, type: 'sine', gain: 0.07, delay: 0.11, reverbSend: 0.54 });
    } else if (rarity === 'rare') {
      this.emitTone({ freqStart: 523.25, freqEnd: 659.25, duration: 0.16, type: 'triangle', gain: 0.08, reverbSend: 0.36 });
      this.emitTone({ freqStart: 783.99, freqEnd: 783.99, duration: 0.2, type: 'sine', gain: 0.07, delay: 0.06, reverbSend: 0.4 });
    } else {
      this.emitTone({ freqStart: 420, freqEnd: 540, duration: 0.09, type: 'sine', gain: 0.05, reverbSend: 0.22 });
    }
  }

  playLootPickup(kind: 'soul' | 'heal' | 'gear', rarity: 'common' | 'rare' | 'epic' | 'cursed' = 'common') {
    if (kind === 'soul') {
      this.emitTone({ freqStart: 740, freqEnd: 980, duration: 0.075, type: 'sine', gain: 0.055, reverbSend: 0.24 });
      return;
    }
    if (kind === 'heal') {
      this.emitTone({ freqStart: 440, freqEnd: 660, duration: 0.12, type: 'triangle', gain: 0.07, delay: 0, reverbSend: 0.3 });
      this.emitTone({ freqStart: 660, freqEnd: 880, duration: 0.16, type: 'sine', gain: 0.06, delay: 0.05, reverbSend: 0.36 });
      return;
    }
    this.playLootDrop(rarity);
  }

  playReroll() {
    this.emitTone({ freqStart: 360, freqEnd: 540, duration: 0.08, type: 'triangle', gain: 0.07, delay: 0, reverbSend: 0.2 });
    this.emitTone({ freqStart: 540, freqEnd: 420, duration: 0.1, type: 'triangle', gain: 0.06, delay: 0.06, reverbSend: 0.2 });
  }

  playGroundSlam() {
    const j = jitter(0.03);
    this.emitNoise({
      duration: 0.29,
      freqStart: 400 * j,
      freqEnd: 90,
      q: 0.9,
      gain: 0.3,
      type: 'lowpass',
      attack: 0.002,
      reverbSend: 0.68,
      dryDrive: true,
    });
    this.emitNoise({
      duration: 0.18,
      freqStart: 1520 * j,
      freqEnd: 520 * j,
      q: 1.4,
      gain: 0.16,
      type: 'bandpass',
      delay: 0.024,
      reverbSend: 0.62,
    });
    this.emitTone({
      freqStart: 115 * j,
      freqEnd: 28,
      duration: 0.27,
      type: 'triangle',
      gain: 0.23,
      attack: 0.002,
      reverbSend: 0.64,
      dryDrive: true,
    });
  }

  playWallSlam() {
    const j = jitter(0.03);
    this.emitNoise({
      duration: 0.23,
      freqStart: 660 * j,
      freqEnd: 175 * j,
      q: 1.15,
      gain: 0.27,
      type: 'bandpass',
      attack: 0.002,
      reverbSend: 0.62,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 140 * j,
      freqEnd: 36,
      duration: 0.2,
      type: 'sawtooth',
      gain: 0.15,
      reverbSend: 0.58,
      dryDrive: true,
    });
  }

  /** High-frequency anvil/iron shield block clang for Iron Shield Knight frontal blocks */
  playShieldClang() {
    const j = jitter(0.03);
    this.emitTone({
      freqStart: 1920 * j,
      freqEnd: 1580 * j,
      duration: 0.18,
      type: 'triangle',
      gain: 0.14,
      attack: 0.001,
      reverbSend: 0.42,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 2880 * j,
      freqEnd: 2410 * j,
      duration: 0.14,
      type: 'sine',
      gain: 0.09,
      delay: 0.002,
      reverbSend: 0.48,
    });
    this.emitNoise({
      duration: 0.055,
      freqStart: 4200 * j,
      freqEnd: 1600 * j,
      q: 2.2,
      gain: 0.14,
      type: 'bandpass',
      attack: 0.001,
      reverbSend: 0.35,
    });
  }

  /** Crisp parchment flip / wooden tap for UI buttons and tab switches */
  playUiClick() {
    const j = jitter(0.04);
    this.emitNoise({
      duration: 0.042,
      freqStart: 1650 * j,
      freqEnd: 780 * j,
      q: 1.8,
      gain: 0.07,
      type: 'bandpass',
      attack: 0.001,
      reverbSend: 0.08,
    });
    this.emitTone({
      freqStart: 280 * j,
      freqEnd: 145 * j,
      duration: 0.035,
      type: 'triangle',
      gain: 0.045,
      attack: 0.001,
      reverbSend: 0.06,
    });
  }

  /** Crisp hammer-on-anvil metallic clang for Blacksmith reforge & temper */
  playAnvilStrike() {
    const j = jitter(0.025);
    this.emitTone({
      freqStart: 1480 * j,
      freqEnd: 1320 * j,
      duration: 0.32,
      type: 'triangle',
      gain: 0.13,
      attack: 0.001,
      reverbSend: 0.56,
      dryDrive: true,
    });
    this.emitTone({
      freqStart: 2960 * j,
      freqEnd: 2740 * j,
      duration: 0.24,
      type: 'sine',
      gain: 0.075,
      delay: 0.002,
      reverbSend: 0.62,
    });
    this.emitTone({
      freqStart: 210 * j,
      freqEnd: 72 * j,
      duration: 0.14,
      type: 'sine',
      gain: 0.18,
      attack: 0.001,
      reverbSend: 0.34,
      dryDrive: true,
    });
  }
}

export const soundEngine = new SoundEngine();
export const SoundManager = soundEngine;

