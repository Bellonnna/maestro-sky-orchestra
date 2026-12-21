// Real-time chamber orchestra. All pitches are sounding MIDI notes.
(function () {
  'use strict';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mod = (v, n) => ((v % n) + n) % n;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const chance = p => Math.random() < p;
  const range = (a, b) => a + (b - a) * Math.random();
  const major = [0, 2, 4, 5, 7, 9, 11];
  const minor = [0, 2, 3, 5, 7, 8, 10];
  const CANON=5;
  const tempi = [84, 116, 68, 120, 52, 64];
  const isCarol = style => style===3 || style===4;
  // Public-domain themes, in scale degrees. Only the tune is fixed.
  // [degree, duration] uses eighths in 4/4 and sixteenths in 6/8.
  function tune(bars) {
    return bars.map(bar => {
      const attacks = [];
      let tick = 0;
      for (const [degree, length] of bar) {
        const step = degree - 1;
        attacks[tick] = {interval: major[step % 7] + Math.floor(step / 7) * 12, length};
        tick += length;
      }
      return attacks;
    });
  }
  // J. L. Pierpont, Jingle Bells. The refrain has two different cadences.
  const refrain = [
    [[3,2],[3,2],[3,4]], [[3,2],[3,2],[3,4]],
    [[3,2],[5,2],[1,3],[2,1]], [[3,8]],
    [[4,2],[4,2],[4,3],[4,1]], [[4,2],[3,2],[3,2],[3,1],[3,1]]
  ];
  const jingle = tune([
    ...refrain, [[3,2],[2,2],[2,2],[3,2]], [[2,4],[5,4]],
    ...refrain, [[5,2],[5,2],[4,2],[2,2]], [[1,8]]
  ]);
  // F. X. Gruber, Silent Night. Count two dotted quarters to the bar.
  const cradle = [[5,3],[6,1],[5,2],[3,6]];
  const rise = [[6,4],[6,2],[8,3],[7,1],[6,2]];
  const silent = tune([
    cradle, cradle, [[9,4],[9,2],[7,6]], [[8,4],[8,2],[5,6]],
    rise, cradle, rise, cradle,
    [[9,4],[9,2],[11,3],[9,1],[7,2]], [[8,6],[10,6]],
    [[8,3],[5,1],[3,2],[5,3],[4,1],[2,2]], [[1,12]]
  ]);
  const divisions = style => style===CANON ? 8 : style === 4 ? 6 : 2;
  const letter = 'CDEFGAB';
  const pitchName = (pc, index) => {
    const l = mod(index, 7);
    const difference = mod(pc - major[l] + 6, 12) - 6;
    return letter[l] + (difference < 0 ? '♭' : difference > 0 ? '♯' : '');
  };

  function tonality(fifths, dark) {
    const pc = mod(fifths * 7 + (dark ? 9 : 0), 12);
    const index = mod(fifths * 4 + (dark ? 5 : 0), 7);
    return {fifths, dark, pc, index, name: pitchName(pc, index) + (dark ? ' 小调' : ' 大调')};
  }

  function harmony(key, degree, seventh) {
    const intervals = key.dark ? minor.slice() : major;
    if (key.dark && degree === 4) intervals[6] = 11;
    const scale = intervals.map(v => mod(v + key.pc, 12));
    const triad = [0, 2, 4].map(i => scale[(degree + i) % 7]);
    const tones = seventh ? triad.concat(scale[(degree + 6) % 7]) : triad;
    const root = triad[0];
    const suffix = mod(triad[2] - root, 12) === 6 ? '°' :
      mod(triad[1] - root, 12) === 3 ? 'm' : '';
    const name = pitchName(root, key.index + degree) + suffix + (seventh ? '7' : '');
    return {degree, root, scale, triad, tones, name};
  }

  // Choose an octave and inversion with the least travel toward a moving target.
  function nearest(pcs, target, lo, hi, avoid = -1) {
    let best = lo, score = Infinity;
    for (let n = lo; n <= hi; n++) {
      if (!pcs.includes(n % 12)) continue;
      const cost = Math.abs(target - n) + (n === avoid ? 3.25 : 0);
      if (cost < score) { best = n; score = cost; }
    }
    return best;
  }

  // Each half-bar cell holds attacks and diatonic intervals, never fixed pitches.
  function cell(direction, activity) {
    const attacks = [0];
    const split = 0.1 + activity * 0.47;
    if (chance(split * 0.65)) attacks.push(1);
    if (attacks.length > 1 || chance(0.77)) attacks.push(2);
    if (chance(split + 0.18)) attacks.push(3);
    if (attacks.length === 1) attacks.push(3);
    let step = direction;
    return attacks.map((tick, i) => {
      if (i > 1 && chance(0.58)) step *= -1;
      const delta = step * (i === 1 && chance(0.58) ? 2 : 1);
      return {tick, delta: i ? delta : 0};
    });
  }

  // Accumulate the conductor's gestures over a bar, independently of the
  // number of pointer events or subdivisions in the current metre.
  class Movement {
    constructor(){
      this.section='opening';
      this.bars=0;this.drive=0;this.strokes=0;this.strongest=0;
      this.motion=0;this.samples=0;
    }
    stroke(strength){
      this.strokes++;
      this.strongest=Math.max(this.strongest,strength);
    }
    pulse(down,state){
      if(down&&this.samples){
        const motion=this.motion/this.samples;
        const playing=motion>.27||this.strokes>0;
        const broad=motion>.48||this.strongest>.64;
        const push=.65*motion+.25*this.strongest+.1*Math.min(1,this.strokes/2);
        this.drive=clamp(this.drive*.54+push*.76,0,1);
        this.bars++;
        let next=this.section;
        switch(this.section){
          case 'opening':
            if(this.bars>=2||broad)next='develop';
            break;
          case 'develop':
            if(this.bars>=2&&broad&&this.drive>.51)next='tension';
            else if(this.bars>=5&&!playing)next='release';
            break;
          case 'tension':
            // A fresh downstroke resolves the buildup. Withdrawing the
            // hand instead takes the same music into a chamber interlude.
            if(this.strongest>=.66)next='tutti';
            else if(!playing||this.bars>=4)next='release';
            break;
          case 'tutti':
            if(!playing||this.bars>=4||this.bars>=2&&!broad)next='release';
            break;
          case 'release':
            if(playing||this.bars>=3)next=playing?'develop':'opening';
            break;
        }
        if(next!==this.section){this.section=next;this.bars=0}
        this.motion=this.samples=this.strokes=this.strongest=0;
      }
      this.motion+=clamp((state.energy-.23)*.86+(state.span-.18)*.58,0,1);
      this.samples++;
    }
  }

  class Composer {
    constructor(orchestra, audioContext, onBeat) {
      this.orchestra = orchestra;
      this.ctx = audioContext;
      this.onBeat = onBeat || (() => {});
      // crisp runs from 0 for a flowing hand to 1 for a detached one.
      this.target = {x: 0.38, y: 0.52, energy: 0.44, span: 0.52, tempo: 84, crisp: 0.35};
      this.timers = new Set();
      this.running = false;
      // The refined edition adds articulation, the fermata and the opening downbeat.
      this.refined = false;
      this.held = null;
      this.lookahead = .17;
      this.style=this.nextStyle=0;
      this.canonFifths=2;
      this.requested = false;
    }

    update(values = {}) {
      for (const k of Object.keys(this.target)) {
        if (!Number.isFinite(values[k])) continue;
        this.target[k] = k === 'tempo' ? clamp(values[k], 46, 168) : clamp(values[k], 0, 1);
      }
    }

    start(lead = 0.08) {
      if (this.running) return;
      this.closing=false;this.finale=null;
      this.running = true;
      this.held = null;
      this.style=this.nextStyle;
      this.movement=new Movement();
      this.tuneStart=0;
      this.chordAt=-1;
      this.key=tonality(this.style===CANON?this.canonFifths:2,this.style===2);
      this.inBar=this.measure=0;
      this.solo=null;
      this.lastTouch=-1;
      this.lastSweep=-10;
      this.pendingSweep=0;
      this.lastHarpRound=-2;
      this.pivot = null;
      this.ch = harmony(this.key, 0, false);
      this.state = {...this.target, tempo: this.target.tempo};
      this.voice = {cello: 49, viola: 60, upper: 66, horn: 57, lead: 72};
      this.lead = 'violin';
      this.live = null;
      this.excitement = 0;
      this.lastCue = -10;
      this.lean = 1;
      this.accent = 0;
      this.tick = 0;
      this.phrase = 0;
      this.next = this.ctx.currentTime + lead;
      this.interval = setInterval(() => this._pump(), 24);
      this._pump();
    }

    stop() {
      this.running = false;
      this.closing=false;this.finale=null;
      this.requested = false;
      this.pivot = null;
      this.held = null;
      clearInterval(this.interval);
      for (const t of this.timers) clearTimeout(t);
      this.timers.clear();
    }

    get beats(){return this.style===4?2:this.style===1?3:4}
    get division(){return divisions(this.style)}
    _chordAt(time){return time >= this.chordAt ? this.ch : this.live || this.ch}
    _register(name){
      return ({bass:[33,52],cello:[45,64],viola:[52,73],clarinet:[55,77],horn:[49,69],flute:[62,84]})[name]||[60,84];
    }
    // Direct notes stay within the chord that is audible right now.
    touch(name,pos=.5,desk=0) {
      if(!this.running)return;
      const now=this.ctx.currentTime;
      if(now-this.lastTouch<(name==='harp'?.045:name==='timpani'?.115:.19))return;
      this.lastTouch=now;
      const chord=this._chordAt(now+.022);
      const beat=60/this.state.tempo;
      if(name==='timpani'){
        const midi=nearest([chord.root,chord.triad[2]],38+desk*3,34,50);
        this.orchestra.note(name,midi,now+.078,beat*.82,.61,{desk});
      }else if(name==='harp'){
        const midi=nearest(chord.tones,43+pos*46,43,89);
        this.orchestra.note(name,midi,now+.022,beat*.94,.63);
      }else{
        this.solo={name,until:this.tick+this.beats*this.division*2};
        const [lo,hi]=this._register(name);
        this.orchestra.note(name,nearest(chord.triad,(lo+hi)/2,lo,hi),now+.021,beat*.54,.63,{part:0});
      }
    }
    sweep(direction){
      const now=this.ctx.currentTime;
      if(!this.running || this.closing || now-this.lastSweep<1.6)return false;
      this.lastSweep=now;
      this.pendingSweep=direction<0?-1:1;
      // If the next harmony has already been scheduled, align with it.
      // Otherwise play now, provided the full run fits before the change.
      if(this.style!==CANON && !this.held){
        const at=Math.max(now+.022,this.chordAt);
        const unit=60/this.state.tempo/this.division;
        const group=this.style===4?6:4;
        const ticks=Math.min(mod(-this.inBar,group),this.beats*this.division-this.inBar);
        const room=this.next+ticks*unit-at;
        if(room>=.32)this._harpRun(at,room);
      }
      return true;
    }
    _harpRun(time,room,step=clamp(6/this.state.tempo,.055,.095),gain=.41){
      const direction=this.pendingSweep;
      this.pendingSweep=0;
      const run=[];
      for(let n=56;n<80&&run.length<(direction?4:3);n++)if(this.ch.triad.includes(n%12))run.push(n);
      if(direction<0)run.reverse();
      step=Math.min(step,room/4);
      run.forEach((midi,i)=>{
        const duration=Math.min(.29,room-i*step);
        this.orchestra.note('harp',midi,time+i*step,duration,gain*(1-i*.085),{damped:true});
      });
    }
    modulate() {
      if (!this.pivot) this.requested = true;
    }

    // Fermata. A still hand suspends the bar while the current chord sustains.
    // Preserve the exact next subdivision. Rounding to a half bar dropped
    // melody notes and entire beats, especially in triple meter.
    hold(on) {
      if (!this.running || on === !!this.held) return;
      const now = this.ctx.currentTime;
      if (!on) {
        for (const voice of this.held) this.orchestra.fade(voice);
        this.held = null;
        this.state.crisp = this.target.crisp;
        this.next = Math.max(this.next, now + 0.03);
        return;
      }
      const ch = this.ch, v = this.voice, soft = 0.3 + this.state.energy * 0.2;
      // Crossfade the old voices into the held chord instead of doubling them.
      for (const voice of this.orchestra.voices || []) this.orchestra.fade(voice, .16);
      const at = now + 0.018;
      const [low, top] = this._register(this.lead);
      v.lead = nearest(ch.triad, v.lead, low, top);
      this.held = [
        ['bass', nearest([ch.root], 36, 28, 47), soft],
        ['cello', v.cello, soft],
        ['viola', v.viola, soft * 0.92],
        ['violin', v.upper, soft * 0.8],
        [this.lead, v.lead, soft + 0.16, true]
      ].filter(([name, , , melody]) => melody || name !== this.lead || name === 'violin')
        .map(([name, midi, gain, melody]) => this.orchestra.note(name, midi, at, 10, gain,
        {melody: !!melody, part: melody ? 0 : 1, held: true})).filter(Boolean);
    }

    // The gesture is heard immediately. It borrows only currently sounding chord
    // tones. Phase correction remains small so jitter cannot restart the meter.
    cue(strength = 0.7, direction = 1) {
      if (!this.running) return;
      const now = this.ctx.currentTime;
      const beat = 60 / this.state.tempo;
      if (now - this.lastCue < Math.max(0.27, 0.57 * beat)) return;
      const f = Number.isFinite(strength) ? clamp(strength, 0, 1) : 0.7;
      this.lastCue = now;
      this.movement.stroke(f);
      this.lean = direction < 0 ? -1 : 1;
      this.accent = Math.max(this.accent, f);
      this.excitement = Math.min(12, this.excitement + f * f);
      const ch = this._chordAt(now + .012);
      const time = Math.max(now + 0.012, this.tick === 1 ? this.next - beat / this.division : 0);
      if (f > 0.7) {
        const root = nearest([ch.root], 42, 34, 50);
        this.orchestra.note('timpani', root, time + 0.074, beat * 0.78, 0.21 + f * 0.29);
      }
      const nextBeat = this.next + mod(-this.inBar, this.division) * beat / this.division;
      const error = mod(nextBeat - now + beat * 0.5, beat) - beat * 0.5;
      this.next = Math.max(now + 0.02, this.next - clamp(error * 0.21, -0.033, 0.033));
    }

    finish(){
      if(!this.running||this.closing)return;
      this.hold(false);
      this.closing=true;
      this.nextStyle=this.style;
      this.requested=false;
      this.excitement=0;
      this.target.tempo=this.state.tempo;
    }

    _finishBeat(){
      if(!this.finale){
        // A dominant already heard before the cutoff must resolve in its new key.
        const moved=!!this.pivot;
        if(moved){this.key=this.pivot;this.pivot=null}
        const score=scoreFinale(this.orchestra,{
          at:this.next,key:this.key,style:this.style,beats:this.beats,
          canonOffset:(this.measure-this.tuneStart)%2,
          tempo:this.state.tempo,energy:this.state.energy,lead:this.lead,voice:this.voice,ch:this.ch
        });
        this.finale={...score,at:this.next,index:0,moved};
      }
      const f=this.finale, event=f.beats[f.index++];
      event.play();
      const {at,bar,beat,bpm,chord,lead}=event;
      this._notify(at,this.ch,{at,bar:this.measure+bar,beat,bpm:Math.round(bpm),chord,lead,
        style:this.style,key:this.key.name,modulated:f.moved&&f.index===1,ending:true});
      this.next=f.beats[f.index]?.at??Infinity;
    }

    _pump() {
      const now = this.ctx.currentTime;
      if (!this.running || this.held || this.ctx.state === 'suspended') return;
      // If the tab was throttled, resume the phrase with no burst of late events.
      if (this.next < now) this.next = now + 0.018;
      while (this.next < now + this.lookahead && this.running) {
        if(this.closing&&!this.inBar){
          this._finishBeat();
          continue;
        }
        if (!this.inBar && this.style !== this.nextStyle) {
          this.state.tempo = this.target.tempo = tempi[this.nextStyle];
        }
        const grid = divisions(this.inBar ? this.style : this.nextStyle);
        // Keep gesture smoothing independent of the score's subdivision.
        const rate = 2 / grid;
        for (const k of ['x', 'y', 'energy', 'span', 'crisp']) {
          this.state[k] += (this.target[k] - this.state[k]) * (1 - (k === 'energy' ? .45 : .61) ** rate);
        }
        this.state.tempo += clamp((this.target.tempo - this.state.tempo) * (1 - .71 ** rate), -4*rate, 4*rate);
        const duration = 60 / (this.state.tempo * grid);
        this._play(this.next, duration);
        this.next += duration;
        this.tick++;
      }
    }

    _notify(time, ch, info) {
      const fire = () => {
        if (!this.running) return;
        const remaining = time - this.ctx.currentTime;
        if (remaining > 0.007) {
          const timer = setTimeout(() => {
            this.timers.delete(timer);
            fire();
          }, Math.ceil(remaining * 1000));
          this.timers.add(timer);
        } else if (remaining > -0.26) {
          this.live = ch;
          this.onBeat(info);
        }
      };
      fire();
    }

    _destination() {
      const {fifths, dark} = this.key;
      if (this.style < 3 && (dark || chance(0.34))) return tonality(fifths, !dark);
      let dir = this.lean;
      const [lo,hi]=this.style===CANON?[-5,6]:[-4,4];
      if(fifths>=hi)dir=-1;
      if(fifths<=lo)dir=1;
      return tonality(fifths + dir, false);
    }

    // Progression is generated from functional neighbors. Cadences and the
    // dominant of a new key take priority over local harmonic motion.
    _harmonize(first, phase, intensity) {
      const d = this.ch.degree;
      if (first) {
        if (phase === 0 || phase === 7) return harmony(this.key, 0, false);
        const options = [
          [5, 5, 3, 4, 2], [4, 4, 3], [5, 3, 1], [1, 4, 0, 5],
          [0, 0, 5, 2], [3, 3, 1, 4], [0, 2]
        ];
        let degree = pick(options[d]);
        if (phase === 2 || phase === 6) degree = d === 4 ? 0 : pick([1, 3, 3]);
        if (phase === 3) degree = d === 4 ? pick([0, 0, 5]) : 4;
        if (this.key.dark && degree === 1) degree = 3;
        return harmony(this.key, degree, degree === 4 && chance(0.54));
      }
      if (!this.closing && (this.requested || ((phase === 3 || phase === 7) && this.excitement > 5))) {
        this.pivot = this._destination();
        this.requested = false;
        return harmony(this.pivot, 4, true);
      }
      if (phase === 2 || phase === 6) return harmony(this.key, 4, true);
      if (phase === 7 || d === 4 || !chance(0.09 + intensity * 0.44)) return this.ch;
      const move = [4, 4, 5, 4, 0, 3, 0][d];
      return harmony(this.key, move, move === 4 && chance(0.5));
    }

    _phraseCell(phase, first, intensity) {
      if (first && phase % 4 === 0) {
        const dir = this.voice.lead >= 76 ? -1 : 1;
        this.motif = [cell(dir, intensity), cell(-dir, intensity)];
      }
      const cadence = phase % 4 === 3;
      const raw = this.motif[first ? 0 : 1];
      let active = raw.map(({tick, delta}) => ({tick, delta: phase === 5 ? -delta : delta}));
      if (cadence) {
        active = first ? [{tick: 0, delta: 0}, {tick: 2, delta: -1}] : [{tick: 0, delta: 0}];
      } else if ((phase % 4 === 2 || this.accent > 0.7) && chance(0.66)) {
        active = cell(first ? this.lean : -this.lean, intensity + 0.1);
      } else if (intensity < 0.31 && active.length > 2) active.splice(1, 1);
      const end = (!first && cadence) ? (intensity > 0.55 ? 3 : 2.7) : 4;
      this.pattern = active.map(({tick, delta}, i) =>
        ({tick, delta, length: (active[i + 1]?.tick ?? end) - tick}));
    }

    _play(time, unit) {
      const tick = this.inBar, within=tick%4;
      const bar=this.measure, down=tick===0;
      if(down&&this.style!==this.nextStyle){
        this.style=this.nextStyle;
        this.movement=new Movement();
        this.pendingSweep=0;
        this.lastHarpRound=-2;
        const dark=this.style===2;
        // A simultaneous change of movement must not silently eat a queued
        // modulation. A change of mode already fulfils that request.
        this.requested=dark===this.key.dark && (this.requested || !!this.pivot);
        this.pivot=this.key.dark!==dark ? tonality(this.key.fifths,dark) : null;
        this.phrase=this.tuneStart=bar;
        this.solo=null;
        this.excitement=0;
      }
      const waltz=this.style===1,night=this.style===2,carol=isCarol(this.style),canon=this.style===CANON;
      const grid=this.division, size=this.beats*grid;
      const tuneBar=bar-this.tuneStart;
      // All desks transpose together at the return of the eight-note bass.
      if(canon && down && tuneBar%2===0 && !this.pivot && !this.closing &&
        (this.requested || (tuneBar && tuneBar%8===0 && this.excitement>5))){
        this.pivot=this._destination();
        this.requested=false;
      }
      if (carol && down && !this.pivot && (this.requested ||
        (tuneBar && tuneBar % (this.style === 4 ? silent.length : jingle.length) === 0 && this.excitement > 5))) {
        // Transpose the entire arrangement together. Do not restart the tune.
        this.pivot=this._destination();
        this.requested=false;
      }
      if(this.solo&&this.solo.until<=this.tick)this.solo=null;
      const changed = !!(down && this.pivot);
      if (changed) {
        this.key = this.pivot;
        this.pivot = null;
        this.phrase = bar;
        this.excitement = 0;
      }
      const phase = (bar - this.phrase) % 8;
      const {x, y, span, energy, tempo} = this.state;
      const movement=this.movement;
      if(!(tick%grid))movement.pulse(down,this.state);
      const section=movement.section;
      const opening=section==='opening',tension=section==='tension';
      const tutti=section==='tutti',release=section==='release';
      const arch = Math.sin(Math.PI * ((phase % 4) + tick / size) / 4);
      const activity=energy*.66+span*.18+arch*.16+this.accent*.21;
      const intensity=clamp(opening?.65*activity:release?.45*activity:
        tension?.32+.42*activity:tutti?.65+.35*activity:activity,0,1);
      this.excitement = clamp(this.excitement * 0.967 ** (2/grid) + Math.max(0, energy + span - 1.13) * 0.96/grid, 0, 12);
      if (canon ? tick%grid===0 : carol ? tick % (size / 2) === 0 : !within) {
        this.chordAt=time;
        if(canon){
          this.ch=harmony(this.key,window.Canon.degrees[tuneBar%2*4+tick/grid],false);
          this._voiceChord();
        }else if (carol) {
          this.ch=this._carolHarmony(tuneBar,down,intensity);
        } else {
          this.ch = this._harmonize(down, phase, intensity);
          if(!this.pivot){
            if(tension)this.ch=harmony(this.key,down?3:4,!down);
            if((tutti||release)&&down&&!movement.bars)this.ch=harmony(this.key,0,false);
          }
          this._phraseCell(phase, down, intensity);
          if(waltz&&!down)this.pattern=chance(.45)?[{tick:0,delta:0,length:1},{tick:1,delta:1,length:.85}]:[{tick:0,delta:0,length:1.76}];
          if(night&&intensity<.66)this.pattern=[{tick:0,delta:0,length:3.86}];
        }
        const wind = x > (this.lead === 'violin' ? 0.55 : 0.44);
        const player = !wind ? 'violin' : y > 0.48 || x > 0.77 ? 'flute' : 'clarinet';
        if(canon){
          // Keep a single player for each bar of the first line, even
          // when the pointer crosses the centre several times per beat.
          if(down)this.canonLead=tuneBar<2?'cello':player;
          this.lead=this.canonLead;
        }else{
          this.lead=player;
          if(!carol&&tension)this.lead='cello';
          if(release&&!wind)this.lead=carol?'violin':'cello';
        }
      }
      if(night&&this.lead==='violin')this.lead='cello';
      if(this.solo)this.lead=this.solo.name;
      const ch = this.ch;
      const notes = [];
      // Past the neutral point the hand is detached, and every bowed or blown part shortens.
      const detached = this.refined ? clamp((this.state.crisp - 0.35) / 0.65, 0, 1) : 0;
      const emit=(instrument,midi,length,velocity,delay=0,melody=false,desk)=>{
        const gain = clamp(velocity * range(0.956, 1.038), 0.15, 0.95);
        notes.push({instrument, midi, velocity:gain});
        const meta={melody,bar:down,part:melody?0:1};
        if(instrument==='violin'&&desk!=null)meta.desk=desk;
        this.orchestra.note(instrument, midi, time + delay + range(0, canon?.005:.012),
          clamp(unit * length, canon?.052:.105, 3.8), gain,meta);
      };
      const sound = (instrument, midi, length, velocity, delay = 0, melody=false) => {
        if(!melody && instrument===this.lead && instrument!=='violin')return;
        if(!melody){
          if(opening&&!['cello','viola','glock'].includes(instrument))return;
          if(release&&!(instrument==='viola'&&down))return;
          if(tension&&['sleigh','flute','glock','timpani'].includes(instrument))return;
          if(this.solo)velocity*=.64;
          else if(release)velocity*=.78;
        }
        if(!melody && !['timpani','sleigh','glock'].includes(instrument))length *= 1 - 0.52 * detached;
        emit(instrument,midi,length,velocity,delay,melody);
      };
      if(canon)window.Canon.play(this,tuneBar,time,intensity,detached,emit);
      else if (carol) this._carol(time, tuneBar, intensity, sound, detached);
      else this._improvise(time, phase, intensity, arch, changed, sound, detached);
      // Rearticulate the low strings in the build, then spread the
      // harmony into the upper register at the conductor's downbeat.
      if(!canon&&tension&&!this.solo&&tick%grid===0){
        const root=nearest([ch.root],39,32,46);
        if(!notes.some(n=>n.instrument==='bass'))sound('bass',root,grid*.68,.36+.07*movement.drive);
        if(!notes.some(n=>n.instrument==='horn'))sound('horn',this.voice.horn,grid*.83,.29+.1*tick/size,.016);
      }
      if(!canon&&tutti&&!this.solo&&down){
        const upper=nearest(ch.triad,75,69,82,this.voice.lead);
        if(!notes.some(n=>n.instrument==='horn'))sound('horn',this.voice.horn,grid*1.65,.45,.013);
        if(!notes.some(n=>n.instrument==='flute'))sound('flute',upper,grid*.96,.34,.018);
      }
      if(!canon && !this.closing)this._harp(time,unit,tuneBar,intensity);
      if (tick % grid === 0) {
        this._notify(time, ch, {
          bar: bar + 1, beat: 1 + tick / grid, bpm: Math.round(tempo),at:time,
          position:carol?tuneBar%(this.style===4?silent.length:jingle.length):phase,
          key: this.key.name, chord: ch.name, lead: this.lead, notes,
          modulated: changed, intensity, style:this.style, beats:this.beats, solo:!!this.solo,
          section,sectionBar:movement.bars,drive:movement.drive
        });
      }
      this.accent *= 0.43 ** (2/grid);
      if(++this.inBar===size){this.inBar=0;this.measure++}
    }

    // Reserve the harp for an intentional circle or a gap in the phrase.
    _harp(time,unit,bar,intensity){
      const tick=this.inBar, group=this.style===4?6:4;
      const remaining=Math.min(group-tick%group,this.beats*this.division-tick);
      const room=unit*remaining;
      if(this.pendingSweep){
        if(room>=.32)this._harpRun(time,room);
        return;
      }
      const {section,bars}=this.movement;
      if(this.style!==3&&section==='tutti'){
        if(!bars&&!tick&&this._harpSpace(time))this._harpRun(time,room,.085,.24);
        return;
      }
      // Morning: a breath after the opening. Waltz: the second beat.
      // Jingle Bells: answer held notes between bell strikes.
      const answer=this.style===4 ? bar%2===1 && (tick===8||tick===10) :
        this.style===3 ? (bar%8===1||bar%8===7) && tick===5 :
        this.style===2 ? bar%2===0 && (tick===4||tick===6) :
        this.style===1 ? bar%2===1 && tick===2 : bar%2===0 && tick===3;
      if(answer)this._harpAnswer(time,room,intensity,tick===10||tick===6);
    }

    _harpSpace(time){
      return !this.solo && time-this.lastSweep>1.6 && time-this.lastTouch>.85 &&
        time-this.lastCue<2*60/this.state.tempo;
    }
    _harpAnswer(time,room,intensity,top=false){
      if(!this._harpSpace(time))return;
      const midi=nearest(this.ch.triad,(top?63:55)+this.state.y*5,53,70,this.voice.lead);
      this.orchestra.note('harp',midi,time+.009,Math.min(.38,room*.72),.19+.075*intensity,{damped:true});
    }

    // Keep the low register open. Mid-register voices retain common tones.
    _voiceChord() {
      const ch=this.ch, v=this.voice;
      const root = nearest([ch.root], 36, 28, 47);
      v.cello = nearest([ch.triad[2], ch.root], v.cello * 0.58 + 49 * 0.42, root + 7, 58);
      v.viola = nearest([ch.triad[1]], v.viola * 0.51 + 59 * 0.49, 51, 67);
      v.upper = nearest(ch.triad, v.upper * 0.56 + 65 * 0.44, 57, 71, v.lead);
      v.horn = nearest(ch.tones, v.horn * 0.53 + 56 * 0.47, 48, 65, v.viola);
      return root;
    }

    _carolHarmony(bar, first, intensity) {
      // Alter the accompaniment under repeated phrases. Keep the primary
      // cadences and admit substitutions only where they fit the melody.
      let degree = 0;
      const shade = () => chance(.15 + (.95 - intensity) * .42);
      if (this.style === 4) {
        const m = bar % silent.length;
        if (m === 2 || m === 8 || (m === 10 && !first)) degree = 4;
        else if (m === 4 || m === 6) degree = 3;
        else if (!first && (m === 1 || m === 5 || m === 9) && shade()) degree = 5;
      } else {
        const m = bar % jingle.length;
        if (m === 7 || m === 14 || (m === 6 && !first)) degree = 4;
        else if (m === 4 || m === 12) degree = first && shade() ? 1 : 3;
        else if ((m === 1 || m === 9) && first && shade()) degree = 5;
        // The fourth resolves to the third over an open tonic bass.
        else if ((m === 5 || m === 13) && !first && shade()) degree = 5;
        else if ((m === 3 || m === 11) && !first && shade()) degree = 5;
      }
      return harmony(this.key, degree, degree === 4 && !first);
    }

    _carol(time, bar, intensity, sound, detached) {
      const quiet=this.style===4, score=quiet?silent:jingle;
      const m=bar%score.length, tick=this.inBar, step=tick%(quiet?6:4);
      const {x,span}=this.state, ch=this.ch, v=this.voice;
      const attack=score[m][tick];
      const closing=m===score.length-1;
      if (attack) {
        // Move the entire line by octaves, never quantize its passing tones.
        const base = ({bass:34,cello:51,viola:54,horn:53})[this.lead] ?? 65;
        v.lead = nearest([this.key.pc],base,base-6,base+6) + attack.interval;
        const gate = quiet ? .995 : attack.length > 3 ? .89 : .76;
        const gain = .57 + .26 * intensity + (!tick ? .06 : 0);
        sound(this.lead, v.lead, attack.length * gate * (1 - .42 * detached), gain, 0, true);
        if (intensity > .68 && !this.solo && !step) {
          const double = this.lead === 'flute' ? 'violin' : 'flute';
          sound(double, v.lead, attack.length * gate * .93, gain * .41, .012);
        }
        // The glockenspiel only colours selected attacks, leaving air for the winds.
        if (quiet ? !tick && m%2===0 : !step || (intensity>.68 && attack.length>=2)) {
          const bell = nearest([this.key.pc],78,72,83) + attack.interval;
          sound('glock',bell > 93 ? bell-12 : bell,quiet?4:1.4,(quiet ? .22 : .29)+.12*intensity,.01);
        }
      }
      const pad=.23+.18*intensity;
      if (!step) {
        const root=this._voiceChord();
        if (quiet) {
          sound('bass',root,5.88,pad*.93);
          sound('cello',v.cello,5.9,pad,.01);
          sound('viola',v.viola,5.84,pad*.91,.008);
          if (this.lead!=='violin' && v.upper!==v.lead) sound('violin',v.upper,5.8,pad*.77,.016);
          if (span>.55 || m===8) sound('horn',v.horn,5.62,pad*.81,.017);
        } else {
          const low=tick && !closing && ch.degree===0 ? nearest([ch.triad[2]],36,29,46) : root;
          sound('bass',low,closing?3.5:1.55,pad+.1);
          sound('cello',v.cello,closing?3.6:1.35,pad+.06,.009);
          if ((intensity>.73 || closing) && !tick && time-this.lastCue>.28) {
            sound('timpani',nearest([ch.root],41,34,50),1.55,pad*.84);
          }
        }
      }
      if (!quiet) {
        if (step===2) {
          sound('viola',v.viola,1.16,pad+.03);
          if (v.upper!==v.lead) sound('violin',v.upper,1.04,pad*.84,.01);
          if (x>.48 || intensity>.47) sound('horn',v.horn,1.42,pad*.95,.016);
        }
        if ((!closing || tick<4) && (tick%2===0 || intensity>.73)) {
          sound('sleigh',step===2?62:60,.19*this.state.tempo/30,
            (tick%2 ? .24 : step===2 ? .37 : .30)+.08*intensity);
        }
      }
    }

    _improvise(time, phase, intensity, arch, changed, sound, detached) {
      const waltz=this.style===1, night=this.style===2;
      const eighth=this.inBar, within=eighth%4, down=eighth===0;
      const {x,y,span}=this.state, ch=this.ch, v=this.voice;
      const cadence = phase % 4 === 3;
      const a = this.pattern.find(p => p.tick === within);
      if (a) {
        const [low,top]=this._register(this.lead);
        const center = low+4+y*(top-low-10)+arch*2;
        let target;
        if (!within) {
          const rise = phase % 4 === 2 ? 2 : phase % 4 === 3 ? -2 : 0;
          target = this.tick === 0 ? center : v.lead * 0.56 + (center + rise) * 0.44;
        } else {
          target = v.lead + a.delta * (1.45 + span * 0.88);
          if (Math.abs(target - center) > 8) target = v.lead - a.delta * 1.74;
        }
        let pool = within % 2 && a.length <= 1 ? ch.scale : ch.triad;
        // Resolve a leading tone upwards; let a closing line settle on the tonic.
        if (down && ch.degree === 0 && mod(v.lead + 1, 12) === ch.root && v.lead < top) {
          pool = [ch.root];
          target = v.lead + 1;
        } else if (cadence && !within && !down && ch.degree === 0) {
          const home = nearest([ch.root], v.lead, low, top);
          if (Math.abs(home - v.lead) <= 5) target = home;
        }
        const avoid = !within && cadence ? -1 : v.lead;
        v.lead = nearest(pool, target, low, top, avoid);
        const gain = 0.52 + 0.28 * intensity + (within ? 0 : 0.055);
        let gate = a.length === 1 ? 0.86 : 0.976;
        if (this.refined) {
          // A flowing hand slurs each note into the next. A detached hand leaves air between them.
          const flow = clamp(1 - this.state.crisp / 0.35, 0, 1);
          // The natural release already bridges the gap between flowing notes.
          gate = (gate + (.99 - gate) * flow) * (1 - 0.6 * detached);
        }
        sound(this.lead, v.lead, a.length * gate, gain,0,true);
        if (intensity > 0.72 && !within && v.lead > 68 && this.lead === 'violin') {
          sound('flute', v.lead, a.length * 0.89, gain * 0.45, 0.014);
        }
      }
      if (!within) {
        const root = this._voiceChord();
        const bow = 0.27 + intensity * 0.19;
        if(waltz){
          if(down){
            sound('bass',root,1.82,.5);
            sound('cello',v.cello,1.5,.42,.01);
          }
        }else{
        sound('bass', root, intensity > 0.73 ? 2.8 : 3.68, 0.31 + 0.2 * intensity);
        sound('cello', v.cello, intensity > 0.52 ? 1.85 : 3.89, bow + 0.055, 0.008);
        sound('viola', v.viola, 3.86, bow, 0.012);
        if (this.lead !== 'violin' || v.lead - v.upper >= 5) sound('violin', v.upper, 3.9, bow * 0.79, 0.015);
        if (x > 0.65 || intensity > 0.66) sound('horn', v.horn, 3.46, bow * 0.92, 0.014);
        }
        if (down && (changed || intensity > 0.77) && time - this.lastCue > 0.29 && !night) {
          sound('timpani', nearest([ch.root], 42, 34, 50), 1.7, 0.27 + intensity * 0.17);
        }
      } else if (!waltz && within === 2 && intensity > 0.52 && !cadence) {
        const answer = nearest(ch.triad, v.cello + (v.cello > 50 ? -4 : 4), 42, 57, v.cello);
        sound('cello', answer, 1.45, 0.26 + intensity * 0.16, 0.01);
      }
      // When the lead rests, another section answers its last gesture.
      if (cadence && eighth >= 6 && (x > 0.23 || intensity > 0.45)) {
        const wind = this.lead === 'violin';
        const line = nearest(ch.triad, v.lead + (wind ? 3 : -3), 60, 80, v.lead);
        const answer = eighth === 6 ? line :
          nearest(ch.scale, line + (wind ? -2 : 2), 60, 80, line);
        sound(wind ? 'flute' : 'violin', answer, 0.89, 0.35 + 0.19 * intensity);
      }
      if(waltz && (eighth===2||eighth===4)){
        sound('viola',v.viola,1.08,.41);
        sound('violin',v.upper,1.03,.31,.009);
        sound('horn',v.horn,1.2,.26,.015);
      }
    }
  }
  Composer.tempi = Object.freeze(tempi);
  Composer.CANON=CANON;
  Composer.isCarol=isCarol;
  Composer.canonKeys=Array.from({length:12},(_,i)=>tonality(i-5,false)).sort((a,b)=>a.pc-b.pc);
  window.Composer = Composer;
})();
