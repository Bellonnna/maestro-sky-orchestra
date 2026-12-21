// Each voice is a single pitched note. Rhythms, harmony and orchestration come from the conductor.
(() => {
  'use strict';
  const clamp = x => Math.max(0, Math.min(1, x));
  // Gain, pan, attack, release, centre of register, fallback harmonic spectrum.
  const parts = {
    violin:   [0.92, -0.46, 0.077, 0.20, 72, [1, .78, .51, .29, .31, .22, .15, .10]],
    viola:    [0.87, -0.13, 0.086, 0.20, 62, [1, .95, .48, .40, .20, .11, .09]],
    cello:    [1.02,  0.34, 0.072, 0.24, 50, [1, .93, .77, .55, .32, .28, .17]],
    bass:     [1.12,  0.19, 0.067, 0.19, 36, [1, .84, .62, .37, .29, .23, .13]],
    flute:    [0.73, -0.20, 0.029, 0.12, 76, [1, .26, .13, .04]],
    clarinet: [0.78,  0.14, 0.041, 0.14, 65, [1, .14, .5, .02, .09]],
    horn:     [0.85,  0.45, 0.080, 0.21, 57, [1, .81, .5, .26, .13, .06]],
    harp:     [1.16, -0.30, 0.002, 0.75, 69, [1, .43, .29, .12, .09, .06]],
    timpani:  [1.17, -0.06, 0.002, 0.55, 41, [1, .3, .15, .32, .16]],
    glock:    [0.65,  0.19, 0.002, 0.52, 84],
    sleigh:   [0.75, -0.13, 0.001, 0.12, 60],
  };
  const strings = new Set(['violin', 'viola', 'cello', 'bass']);
  const bell = name => name === 'glock' || name === 'sleigh';
  const struck = name => name === 'harp' || name === 'timpani' || bell(name);

  // Synthesize the metal resonances once per register. Each strike then uses
  // one ordinary voice, sharing the hall, expression pedal and release gate.
  function bellTone(ctx, name, pitch) {
    const sr = 24000;
    const bar = name === 'glock';
    const buffer = ctx.createBuffer(1, sr * (bar ? 1.6 : .36), sr);
    const wave = buffer.getChannelData(0);
    function ring(at, hz, amplitude, decay) {
      if (hz > 9000) return;
      const phase = 2 * Math.PI * hz / sr;
      const fall = Math.exp(-1 / (decay * sr));
      const first = Math.round(at * sr);
      const end = Math.min(wave.length, first + Math.ceil(7 * decay * sr));
      for (let i = first; i < end; i++) {
        wave[i] += amplitude * Math.min(1, (i - first) / 12) * Math.sin(phase * (i - first));
        amplitude *= fall;
      }
    }
    if (bar) {
      // A free bar has inharmonic upper modes that die before the fundamental.
      const hz = 440 * 2 ** ((pitch - 69) / 12);
      ring(0, hz, .30, .28);
      ring(0, hz * 2.756, .082, .087);
      ring(0, hz * 5.404, .044, .033);
      ring(0, hz * 8.933, .028, .012);
    } else {
      // One shake excites a cluster of different shells in two loose bursts.
      for (const f of [1920, 2520, 3150, 3640, 4510, 5010]) {
        for (const time of [0, .024, .077]) {
          const at = time + .018 * Math.random();
          const gain = (.036 + .032 * Math.random()) * (time ? .69 : 1);
          ring(at, f, gain, .031);
          ring(at, f * 1.57, gain * .56, .017);
        }
      }
    }
    return buffer;
  }

  // Cross-fade back into the middle of the recorded tone for long held notes.
  // Do this after MP3 decoding, so both sides of the loop join sample exactly.
  function sustain(buffer) {
    const data = buffer.getChannelData(0);
    const n = Math.round(.36 * buffer.sampleRate);
    const start = Math.round(1.07 * buffer.sampleRate);
    const end = data.length - Math.round(.13 * buffer.sampleRate);
    for (let i = 0; i < n; i++) {
      const mix = .5 - .5 * Math.cos(Math.PI * i / n);
      data[end - n + i] = data[end - n + i] * (1 - mix) + data[start - n + i] * mix;
    }
    return [start / buffer.sampleRate, end / buffer.sampleRate];
  }

  function hall(ctx) {
    const sr = ctx.sampleRate;
    const impulse = ctx.createBuffer(2, Math.round(sr * 2.45), sr);
    for (let ch = 0; ch < 2; ch++) {
      const x = impulse.getChannelData(ch);
      let low = 0;
      for (let i = Math.round(.029 * sr); i < x.length; i++) {
        const t = i / sr;
        low += (.41 - .125 * t) * (Math.random() * 2 - 1 - low);
        x[i] = low * Math.exp(-3.1 * t) * Math.min(1, (t - .029) * 29);
      }
      [.017, .023, .038, .054, .071].forEach((sec, i) => {
        x[Math.round((sec + .0021 * ch * (i % 2 ? -1 : 1)) * sr)] += 4.8 / (i + 1);
      });
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  class Orchestra {
    constructor(ctx) {
      this.ctx = ctx;
      this.samples = new Map();
      this.bells = new Map();
      this.shake = 0;
      this.voices = new Set();
      this.waves = new Map();
      this.channels = {};
      this.tone = ctx.createBiquadFilter();
      this.tone.type = 'lowpass';
      this.tone.Q.value = -.5;
      this.dynamics = ctx.createGain();
      this.master = ctx.createGain();
      this.master.gain.value = .85;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      const room = hall(ctx);
      const wet = ctx.createGain();
      wet.gain.value = .46;
      const glue = ctx.createDynamicsCompressor();
      glue.threshold.value = -14;
      glue.knee.value = 13;
      glue.ratio.value = 5;
      glue.attack.value = .005;
      glue.release.value = .21;
      const limiter = ctx.createWaveShaper();
      limiter.curve = Float32Array.from({length: 4097}, (_, i) => {
        const x = i / 2048 - 1;
        return Math.abs(x) < .62 ? x : Math.sign(x) * (.62 + .34 * Math.tanh((Math.abs(x) - .62) / .34));
      });
      this.tone.connect(this.dynamics);
      this.dynamics.connect(glue);
      this.dynamics.connect(room).connect(wet).connect(glue);
      glue.connect(limiter).connect(this.master).connect(this.analyser).connect(ctx.destination);
      this.setExpression(.54);
      for (const [name, [gain, pan]] of Object.entries(parts)) {
        const channel = this.channels[name] = ctx.createGain();
        channel.gain.value = gain;
        const seat = ctx.createStereoPanner();
        seat.pan.value = pan;
        channel.connect(seat).connect(this.tone);
      }
      // Separate the answering violins slightly in the stereo field.
      this.desks=[this.channels.violin,...[-.24,-.04].map(pan=>{
        const seat=ctx.createStereoPanner(),channel=ctx.createGain();
        seat.pan.value=pan;channel.gain.value=parts.violin[0];
        channel.connect(seat).connect(this.tone);
        return channel;
      })];
    }

    load() {
      if (this.loading) return this.loading;
      const priority = ([name, pitch]) => Math.abs(parts[name.replace('Short', '')][4] - pitch)
        + (name.endsWith('Short') ? 3 : 0);
      const queue = (window.batonSamples || []).slice().sort((a, b) => priority(a) - priority(b));
      const decode = async () => {
        while (queue.length) {
          const [name, pitch, encoded] = queue.shift();
          try {
            const raw = atob(encoded);
            const bytes = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
            const buffer = await this.ctx.decodeAudioData(bytes.buffer);
            const loop = (struck(name) || name.endsWith('Short')) ? null : sustain(buffer);
            if (!this.samples.has(name)) this.samples.set(name, []);
            this.samples.get(name).push({pitch, buffer, loop});
          } catch {
            // A missing sample falls back to another pitch, or to the additive voice.
          }
        }
      };
      return this.loading = Promise.all(Array.from({length: 5}, decode));
    }

    setExpression(value) {
      const level = clamp(value);
      this.dynamics.gain.setTargetAtTime(.53 + .71 * level, this.ctx.currentTime, .055);
      this.tone.frequency.setTargetAtTime(2550 + 9000 * level, this.ctx.currentTime, .075);
    }

    setVolume(value) {
      this.master.gain.setTargetAtTime(clamp(value), this.ctx.currentTime, .018);
    }

    _oscillator(name, midi, t) {
      if (!this.waves.has(name)) {
        const coeff = new Float32Array([0, ...parts[name][5]]);
        this.waves.set(name, this.ctx.createPeriodicWave(new Float32Array(coeff.length), coeff));
      }
      const osc = this.ctx.createOscillator();
      const hz = 440 * 2 ** ((midi - 69) / 12);
      osc.setPeriodicWave(this.waves.get(name));
      osc.frequency.setValueAtTime(name === 'timpani' ? hz * 1.42 : hz, t);
      if (name === 'timpani') osc.frequency.exponentialRampToValueAtTime(hz, t + .07);
      return osc;
    }

    note(name, midi, startTime, duration, velocity, meta={}) {
      if (!Object.hasOwn(parts, name) || !Number.isFinite(midi + startTime + duration + velocity)
          || duration <= 0 || velocity <= 0) return;
      const ctx = this.ctx;
      const t = Math.max(startTime, ctx.currentTime);
      const d = Math.max(.04, duration);
      const short = d < .34 && strings.has(name);
      const bank = this.samples.get(short ? name + 'Short' : name);
      const sample = bank?.reduce((best, cur) =>
        Math.abs(midi - cur.pitch) < Math.abs(midi - best.pitch) ? cur : best);
      let src;
      if (bell(name)) {
        const pitch = name === 'glock' ? Math.round(midi / 6) * 6 : 60;
        const key = name === 'glock' ? pitch : 'shake' + (this.shake++ % 4);
        if (!this.bells.has(key)) this.bells.set(key, bellTone(ctx, name, pitch));
        src = ctx.createBufferSource();
        src.buffer = this.bells.get(key);
        src.playbackRate.value = 2 ** ((midi - pitch) / 12);
      } else if (sample && Math.abs(sample.pitch - midi) < 13) {
        src = ctx.createBufferSource();
        src.buffer = sample.buffer;
        src.playbackRate.value = 2 ** ((midi - sample.pitch) / 12);
        if (sample.loop) {
          src.loop = true;
          [src.loopStart, src.loopEnd] = sample.loop;
        }
      } else {
        src = this._oscillator(name, midi, t);
      }
      const synth = !src.buffer;
      const attack = Math.min(d * .32, short ? .005 : parts[name][2]);
      const release = meta.damped ? .09 : short ? .13 : parts[name][3];
      const level = clamp(velocity) * (synth ? .31 : 1);
      const end = t + (struck(name) && !meta.damped ? Math.min(1.1, d + .15) : d);
      const env = ctx.createGain();
      const gain = env.gain;
      gain.setValueAtTime(0, t);
      gain.linearRampToValueAtTime(level, t + attack);
      if (synth && (short || struck(name))) {
        gain.exponentialRampToValueAtTime(level * .06, end);
      } else {
        gain.linearRampToValueAtTime(level * .89, end);
      }
      gain.exponentialRampToValueAtTime(.00001, end + release);
      const gate = ctx.createGain();
      const channel=name==='violin'&&meta.desk!=null?this.desks[meta.desk]:this.channels[name];
      src.connect(env).connect(gate).connect(channel);
      const voice = {src, gate, at: t};
      src.onended = () => {
        this.voices.delete(voice);
        gate.disconnect();
        env.disconnect();
        src.disconnect();
      };
      if (this.voices.size >= 36) this._release(this.voices.values().next().value);
      this.voices.add(voice);
      src.start(t);
      this.onNote?.({name,midi,at:t,duration:d,velocity,...meta});
      src.stop(end + release + .01);
      return voice;
    }

    // End a held note early, when the conductor moves on.
    fade(voice, seconds = .24) {
      if (!this.voices.has(voice)) return;
      const now = this.ctx.currentTime;
      voice.gate.gain.setTargetAtTime(0, now, seconds / 3);
      voice.src.stop(voice.at > now ? now : now + seconds * 1.7);
      this.voices.delete(voice);
    }

    _release(voice) {
      const now = this.ctx.currentTime;
      voice.gate.gain.setTargetAtTime(0, now, .012);
      voice.src.stop(voice.at > now ? now : now + .072);
      this.voices.delete(voice);
    }

    stop() {
      for (const voice of this.voices) this._release(voice);
    }
  }
  window.Orchestra = Orchestra;
})();
