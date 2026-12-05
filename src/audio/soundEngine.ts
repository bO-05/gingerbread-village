import type { LandmarkId, SoundAPI } from '../types/village';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const SEMITONE_RATIO = Math.pow(2, 1 / 12);

function transposeHz(baseHz: number, semitones: number): number {
  return baseHz * Math.pow(SEMITONE_RATIO, semitones);
}

/**
 * Generates a warm, mellow stereo parlor impulse response for the procedural ConvolverNode
 * so celesta notes, music-box tines, and chapel bells shimmer naturally.
 */
function createWarmReverbImpulse(ctx: AudioContext, durationSec = 1.35): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * durationSec));
  const buffer = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const decay = Math.pow(1 - t, 2.7);
      const white = Math.random() * 2 - 1;
      // Gentle single-pole lowpass to keep reflections cozy and wooden, never metallic/harsh
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * decay * 0.42;
    }
  }
  return buffer;
}

function createWhiteNoiseBuffer(ctx: AudioContext, durationSec = 1.6): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Zero-asset procedural Web Audio API soundscape for Alpenglow Gingerbread Village.
 * Warm acoustic holiday synthesis (celesta, music box, bronze bell, icing pop, snow thud,
 * sleigh-bell shimmer, and whisper-soft optional hearth ambience).
 */
export function createSoundEngine(): SoundAPI {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let dryBus: GainNode | null = null;
  let reverbSend: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let hearthSource: AudioBufferSourceNode | null = null;
  let hearthGain: GainNode | null = null;
  let muted = false;
  let disposed = false;

  const getAudioContextCtor = (): typeof AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const win = window as WindowWithWebkitAudio;
    return window.AudioContext || win.webkitAudioContext || null;
  };

  const ensureContext = (): AudioContext | null => {
    if (disposed) return null;
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    try {
      const audioCtx = new Ctor();
      ctx = audioCtx;

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.16;

      const masterFilter = audioCtx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.value = 7200;
      masterFilter.Q.value = 0.45;

      const mGain = audioCtx.createGain();
      mGain.gain.value = muted ? 0 : 0.78;

      const dry = audioCtx.createGain();
      dry.gain.value = 1.0;

      const revSend = audioCtx.createGain();
      revSend.gain.value = 0.28;

      const convolver = audioCtx.createConvolver();
      convolver.buffer = createWarmReverbImpulse(audioCtx, 1.35);

      dry.connect(masterFilter);
      revSend.connect(convolver);
      convolver.connect(masterFilter);
      masterFilter.connect(mGain);
      mGain.connect(compressor);
      compressor.connect(audioCtx.destination);

      masterGain = mGain;
      dryBus = dry;
      reverbSend = revSend;
      noiseBuffer = createWhiteNoiseBuffer(audioCtx, 1.8);

      // Whisper-quiet warm winter hearth / alpine room ambience
      startHearthAmbience(audioCtx, dry);

      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  };

  const startHearthAmbience = (audioCtx: AudioContext, destination: AudioNode): void => {
    if (!noiseBuffer) return;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 240;
      lp.Q.value = 0.7;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 65;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.016, audioCtx.currentTime + 1.8);

      src.connect(lp);
      lp.connect(hp);
      hp.connect(gain);
      gain.connect(destination);
      src.start();

      hearthSource = src;
      hearthGain = gain;
    } catch {
      // Optional ambience failure is non-fatal
    }
  };

  const ready = (): AudioContext | null => {
    if (muted || disposed) return null;
    const audioCtx = ensureContext();
    if (!audioCtx || !dryBus || !reverbSend) return null;
    return audioCtx;
  };

  /**
   * Warm celesta / glockenspiel note: pure sine fundamental + gentle triangle 2nd harmonic
   * + sparkling bell 4th harmonic with crisp mallet attack and smooth acoustic decay.
   */
  const playCelestaNote = (
    audioCtx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    velocity = 0.22,
    reverbMix = 0.85
  ): void => {
    if (!dryBus || !reverbSend) return;

    const noteGain = audioCtx.createGain();
    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(velocity, startTime + 0.006);
    noteGain.gain.exponentialRampToValueAtTime(velocity * 0.32, startTime + duration * 0.28);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    const osc2 = audioCtx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.18, startTime);
    g2.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.45);

    const osc3 = audioCtx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 4, startTime);
    const g3 = audioCtx.createGain();
    g3.gain.setValueAtTime(0.065, startTime);
    g3.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.min(0.18, duration * 0.22));

    osc1.connect(noteGain);
    osc2.connect(g2);
    g2.connect(noteGain);
    osc3.connect(g3);
    g3.connect(noteGain);

    noteGain.connect(dryBus);
    if (reverbMix > 0) {
      const send = audioCtx.createGain();
      send.gain.value = reverbMix;
      noteGain.connect(send);
      send.connect(reverbSend);
    }

    const stopAt = startTime + duration + 0.04;
    osc1.start(startTime);
    osc2.start(startTime);
    osc3.start(startTime);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  };

  /**
   * Delicate Swiss music-box tine pluck (crisp bell-like upper partial + warm fundamental).
   */
  const playMusicBoxTine = (
    audioCtx: AudioContext,
    freq: number,
    startTime: number,
    duration = 0.55,
    velocity = 0.17
  ): void => {
    if (!dryBus || !reverbSend) return;

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const f1 = audioCtx.createOscillator();
    f1.type = 'sine';
    f1.frequency.setValueAtTime(freq, startTime);

    const f2 = audioCtx.createOscillator();
    f2.type = 'sine';
    f2.frequency.setValueAtTime(freq * 2.99, startTime);
    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.14, startTime);
    g2.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.14);

    f1.connect(env);
    f2.connect(g2);
    g2.connect(env);
    env.connect(dryBus);
    env.connect(reverbSend);

    const stopAt = startTime + duration + 0.03;
    f1.start(startTime);
    f2.start(startTime);
    f1.stop(stopAt);
    f2.stop(stopAt);
  };

  /**
   * Shimmering sleigh-bell jingle burst using tightly bandpass-filtered noise clusters.
   */
  const playJingleCluster = (
    audioCtx: AudioContext,
    startTime: number,
    centerHz: number,
    duration = 0.14,
    gainLevel = 0.09
  ): void => {
    if (!noiseBuffer || !dryBus || !reverbSend) return;

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(centerHz, startTime);
    bp.Q.value = 12;

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(bp);
    bp.connect(env);
    env.connect(dryBus);
    env.connect(reverbSend);

    src.start(startTime, Math.random() * 0.8, duration + 0.04);
  };

  const unlock = (): void => {
    ensureContext();
  };

  const isMuted = (): boolean => muted;

  const setMuted = (nextMuted: boolean): void => {
    muted = nextMuted;
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, now, 0.025);
    }
    if (ctx && hearthGain) {
      const now = ctx.currentTime;
      hearthGain.gain.cancelScheduledValues(now);
      hearthGain.gain.setTargetAtTime(muted ? 0.0001 : 0.016, now, 0.04);
    }
  };

  /**
   * Sparkling celesta / glockenspiel major-9th arpeggio transposing up a semitone per combo level.
   */
  const playDeliveryChime = (combo: number): void => {
    const audioCtx = ready();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const semitoneShift = Math.max(0, Math.min(7, Math.floor(combo) - 1));
    const rootHz = transposeHz(523.25, semitoneShift); // C5 upward
    const intervals = [0, 4, 7, 11, 14]; // Major 9th arpeggio

    for (let i = 0; i < intervals.length; i++) {
      const t = now + i * 0.056;
      const hz = transposeHz(rootHz, intervals[i]);
      const vel = 0.17 + i * 0.015;
      playCelestaNote(audioCtx, hz, t, 0.78 + i * 0.09, vel, 0.95);
    }

    // Extra festive octave sparkle & soft sleigh jingle on streak combos
    if (combo >= 2) {
      playCelestaNote(audioCtx, rootHz * 2, now + 0.31, 0.95, 0.16, 1.1);
      playJingleCluster(audioCtx, now + 0.06, 4600 + semitoneShift * 220, 0.16, 0.065);
    }
  };

  /**
   * Crisp soft wooden/icing "bloop-pop" + delicate sugar-crystal ping.
   */
  const playDecorPop = (): void => {
    const audioCtx = ready();
    if (!audioCtx || !dryBus || !reverbSend) return;

    const now = audioCtx.currentTime;

    // Soft icing/wooden bloop-pop pitch rise
    const popOsc = audioCtx.createOscillator();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(235, now);
    popOsc.frequency.exponentialRampToValueAtTime(560, now + 0.065);

    const popFilter = audioCtx.createBiquadFilter();
    popFilter.type = 'lowpass';
    popFilter.frequency.value = 1400;

    const popEnv = audioCtx.createGain();
    popEnv.gain.setValueAtTime(0.0001, now);
    popEnv.gain.linearRampToValueAtTime(0.24, now + 0.008);
    popEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    popOsc.connect(popFilter);
    popFilter.connect(popEnv);
    popEnv.connect(dryBus);
    popOsc.start(now);
    popOsc.stop(now + 0.11);

    // Delicate sugar-crystal sparkle ping right after pop
    playMusicBoxTine(audioCtx, 1567.98, now + 0.032, 0.28, 0.11); // G6
    playMusicBoxTine(audioCtx, 2093.0, now + 0.068, 0.24, 0.075); // C7
  };

  /**
   * Warm resonant bronze/caramel church bell with realistic inharmonic partials and mellow decay.
   */
  const playChapelBell = (): void => {
    const audioCtx = ready();
    if (!audioCtx || !dryBus || !reverbSend) return;

    const now = audioCtx.currentTime;
    const baseHz = 349.23; // F4 warm alpine chapel bell

    // Classic European bronze bell partial ratios (hum, prime, minor-3rd tierce, quint, nominal, superquint)
    const partials: Array<{ ratio: number; gain: number; decay: number }> = [
      { ratio: 0.5, gain: 0.14, decay: 2.7 },
      { ratio: 1.0, gain: 0.22, decay: 2.2 },
      { ratio: 1.189, gain: 0.12, decay: 1.65 },
      { ratio: 1.5, gain: 0.095, decay: 1.35 },
      { ratio: 2.0, gain: 0.11, decay: 1.15 },
      { ratio: 2.756, gain: 0.048, decay: 0.72 }
    ];

    const bellBus = audioCtx.createGain();
    bellBus.gain.value = 0.85;
    bellBus.connect(dryBus);

    const bellRev = audioCtx.createGain();
    bellRev.gain.value = 1.25;
    bellBus.connect(bellRev);
    bellRev.connect(reverbSend);

    for (const p of partials) {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * p.ratio, now);

      const env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(p.gain, now + 0.007);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(env);
      env.connect(bellBus);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    }

    // Soft mellow wooden clapper strike
    if (noiseBuffer) {
      const hit = audioCtx.createBufferSource();
      hit.buffer = noiseBuffer;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920;
      bp.Q.value = 2.4;
      const hEnv = audioCtx.createGain();
      hEnv.gain.setValueAtTime(0.0001, now);
      hEnv.gain.linearRampToValueAtTime(0.08, now + 0.004);
      hEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      hit.connect(bp);
      bp.connect(hEnv);
      hEnv.connect(dryBus);
      hit.start(now, 0.1, 0.06);
    }
  };

  /**
   * Tailored playful miniature sound cue for each village landmark.
   */
  const playLandmarkChime = (id: LandmarkId): void => {
    const audioCtx = ready();
    const dry = dryBus;
    const rev = reverbSend;
    if (!audioCtx || !dry || !rev) return;

    const now = audioCtx.currentTime;

    switch (id) {
      case 'chapel':
        playChapelBell();
        return;

      case 'windmill': {
        // Airy alpine wind-chime whoosh + shimmering pentatonic tubular pings
        if (noiseBuffer) {
          const src = audioCtx.createBufferSource();
          src.buffer = noiseBuffer;
          const bp = audioCtx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 2.2;
          bp.frequency.setValueAtTime(380, now);
          bp.frequency.exponentialRampToValueAtTime(1280, now + 0.24);
          bp.frequency.exponentialRampToValueAtTime(520, now + 0.62);

          const env = audioCtx.createGain();
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.075, now + 0.14);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

          src.connect(bp);
          bp.connect(env);
          env.connect(dry);
          env.connect(rev);
          src.start(now, 0.2, 0.7);
        }
        const chimes = [880, 1108.73, 1318.51, 1760]; // A5, C#6, E6, A6
        chimes.forEach((hz, idx) => {
          playCelestaNote(audioCtx, hz, now + 0.06 + idx * 0.075, 0.72, 0.13, 1.0);
        });
        return;
      }

      case 'bakery': {
        // Warm cozy hearth-chime Fmaj9 chord strum + gentle oven crackle
        const chord = [349.23, 440.0, 523.25, 659.25, 783.99]; // F4, A4, C5, E5, G5
        chord.forEach((hz, idx) => {
          playCelestaNote(audioCtx, hz, now + idx * 0.048, 0.95, 0.15, 0.9);
        });
        return;
      }

      case 'apothecary': {
        // Playful bubbling crystal triad (3 rising water-drop chirps + glass-harp triad)
        const bubbleBase = [420, 560, 710];
        bubbleBase.forEach((bHz, idx) => {
          const t = now + idx * 0.085;
          const osc = audioCtx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(bHz, t);
          osc.frequency.exponentialRampToValueAtTime(bHz * 1.72, t + 0.07);

          const env = audioCtx.createGain();
          env.gain.setValueAtTime(0.0001, t);
          env.gain.linearRampToValueAtTime(0.14, t + 0.01);
          env.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

          osc.connect(env);
          env.connect(dry);
          env.connect(rev);
          osc.start(t);
          osc.stop(t + 0.11);
        });
        // Shimmering D major crystal triad
        [587.33, 739.99, 880.0, 1318.51].forEach((hz, idx) => {
          playMusicBoxTine(audioCtx, hz, now + 0.16 + idx * 0.045, 0.65, 0.12);
        });
        return;
      }

      case 'toyshop': {
        // Charming Swiss music-box waltz motif
        const motif: Array<[number, number]> = [
          [783.99, 0.0], // G5
          [987.77, 0.095], // B5
          [1174.66, 0.19], // D6
          [1046.5, 0.285], // C6
          [1567.98, 0.39] // G6
        ];
        for (const [hz, offset] of motif) {
          playMusicBoxTine(audioCtx, hz, now + offset, 0.62, 0.16);
        }
        return;
      }

      case 'pond': {
        // Sparkling icy sugar-glass Lydian glissando
        const gliss = [1046.5, 1174.66, 1318.51, 1479.98, 1567.98, 1975.53]; // C6..B6
        gliss.forEach((hz, idx) => {
          playCelestaNote(audioCtx, hz, now + idx * 0.042, 0.68, 0.12, 1.15);
        });
        return;
      }
    }
  };

  /**
   * Bright ascending sleigh-bell shimmer cascade for peppermint speed boost pickup.
   */
  const playBoostShimmer = (): void => {
    const audioCtx = ready();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const notes = [783.99, 987.77, 1174.66, 1567.98, 1975.53]; // G5 -> B6
    notes.forEach((hz, i) => {
      const t = now + i * 0.044;
      playCelestaNote(audioCtx, hz, t, 0.45, 0.14, 0.95);
      playJingleCluster(audioCtx, t, 3400 + i * 720, 0.15, 0.085);
    });
  };

  /**
   * Soft muffled pillowy snow-thump on firm collision bump.
   */
  const playBumpThud = (): void => {
    const audioCtx = ready();
    if (!audioCtx || !dryBus) return;

    const now = audioCtx.currentTime;

    // Soft low sine pillowy drop
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.125);

    const oscEnv = audioCtx.createGain();
    oscEnv.gain.setValueAtTime(0.0001, now);
    oscEnv.gain.linearRampToValueAtTime(0.24, now + 0.008);
    oscEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(oscEnv);
    oscEnv.connect(dryBus);
    osc.start(now);
    osc.stop(now + 0.16);

    // Muffled powdery snow whoosh
    if (noiseBuffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;

      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.exponentialRampToValueAtTime(95, now + 0.11);

      const nEnv = audioCtx.createGain();
      nEnv.gain.setValueAtTime(0.0001, now);
      nEnv.gain.linearRampToValueAtTime(0.18, now + 0.01);
      nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

      src.connect(lp);
      lp.connect(nEnv);
      nEnv.connect(dryBus);
      src.start(now, Math.random() * 0.7, 0.15);
    }
  };

  /**
   * Ultra-subtle warm parchment/wood tap for UI interactions.
   */
  const playUiClick = (): void => {
    const audioCtx = ready();
    if (!audioCtx || !dryBus) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.024);

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.085, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(env);
    env.connect(dryBus);
    osc.start(now);
    osc.stop(now + 0.04);
  };

  /**
   * Cheerful cozy 4-note music-box start cue with light sleigh jingle.
   */
  const playGameStart = (): void => {
    const audioCtx = ready();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const cue: Array<[number, number, number]> = [
      [523.25, 0.0, 0.45], // C5
      [659.25, 0.095, 0.45], // E5
      [783.99, 0.19, 0.5], // G5
      [1046.5, 0.29, 0.95] // C6
    ];

    for (const [hz, offset, dur] of cue) {
      playCelestaNote(audioCtx, hz, now + offset, dur, 0.18, 0.95);
    }
    // Warm supporting C4 bass chime on final beat + brisk sleigh-bell flourish
    playCelestaNote(audioCtx, 261.63, now + 0.29, 0.95, 0.14, 0.8);
    playJingleCluster(audioCtx, now + 0.27, 4500, 0.2, 0.08);
    playJingleCluster(audioCtx, now + 0.34, 5800, 0.18, 0.065);
  };

  /**
   * Warm celebratory resolution cadence when the 60-second Cocoa Delivery run finishes.
   */
  const playGameFinish = (): void => {
    const audioCtx = ready();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const melody: Array<[number, number]> = [
      [783.99, 0.0], // G5
      [880.0, 0.1], // A5
      [987.77, 0.2], // B5
      [1046.5, 0.32] // C6
    ];
    for (const [hz, offset] of melody) {
      playCelestaNote(audioCtx, hz, now + offset, 0.85, 0.18, 1.0);
    }

    // Lush C major 9 resolution chord blooming gently on the final note
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33]; // C4, E4, G4, B4, D5
    chord.forEach((hz, idx) => {
      playCelestaNote(audioCtx, hz, now + 0.32 + idx * 0.022, 1.55, 0.12, 1.15);
    });
    playJingleCluster(audioCtx, now + 0.34, 4900, 0.24, 0.075);
  };

  const dispose = (): void => {
    disposed = true;
    if (hearthSource) {
      try {
        hearthSource.stop();
        hearthSource.disconnect();
      } catch {
        // Already stopped
      }
      hearthSource = null;
    }
    hearthGain = null;
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    masterGain = null;
    dryBus = null;
    reverbSend = null;
    noiseBuffer = null;
  };

  return {
    isMuted,
    setMuted,
    unlock,
    playDeliveryChime,
    playDecorPop,
    playChapelBell,
    playLandmarkChime,
    playBoostShimmer,
    playBumpThud,
    playUiClick,
    playGameStart,
    playGameFinish,
    dispose
  };
}
