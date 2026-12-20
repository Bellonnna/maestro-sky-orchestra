// A short call and response in D. Each pair of bars can lead into the
// next gesture or circle back to the same reply without breaking the metre.
(() => {
  'use strict';
  // Sounding pitches of the lower three parts, followed by pitch classes.
  const score = {
    D:   [38, 45, 54, [2, 6, 9]],
    Bm7: [35, 47, 54, [11, 2, 6, 9]],
    Em7: [40, 47, 55, [4, 7, 11, 2]],
    G:   [43, 50, 59, [7, 11, 2]],
    A7:  [45, 52, 61, [9, 1, 4, 7]]
  };
  const pulse = [69, 66, 62, 0, 71, 69, 66, 0];
  const bells = [66, 66, 66, 0, 66, 66, 66, 0];
  const response = [66, 62, 69, 66, 62, 0, 0, 0];
  const bellsReply = [66, 69, 62, 64, 66, 0, 0, 0];
  const climb = [62, 66, 67, 71, 71, 74, 73, 76];
  const air = [74, 69, 66, 0, 71, 69, 66, 0];
  const cap = x => Math.max(0, Math.min(1, x));
  const pitch = (pc, low) => low + (pc - low % 12 + 12) % 12;

  // The same attack is used at the bottom of the example stroke and when
  // the player's own hand turns. Keep these out of the backing track.
  function cue(orchestra, {section, at, tones, energy = .5, direction = 1}) {
    const e = cap(energy);
    const hit = (name, midi, offset, length, strength) =>
      orchestra.note(name, midi, at + offset, length, strength, {melody:false, bar:false, part:1});
    if (section === 2) {
      const run = [];
      for (let n=50; n<=85; n++) if (tones.includes(n % 12)) run.push(n);
      if (direction < 0) run.reverse();
      run.forEach((n,i) => {
        const t = i / (run.length - 1);
        hit('harp', n, .5 * t, .58, .38 + .17*e + .17*t);
      });
    } else if (section === 1) {
      hit('horn', pitch(tones[0], 50), 0, .51, .32 + .52*e);
      hit('violin', pitch(tones[2], 64), .009, .29, .21 + .4*e);
      hit('harp', pitch(tones[1], 61), 0, .49, .31 + .26*e);
      if (e > .55) hit('timpani', pitch(tones[0], 35), 0, .57, .18 + .34*e);
    } else {
      hit('bass', pitch(tones[0], 34), 0, .32, .36 + .25*e);
      hit('harp', pitch(tones[0], 59), 0, .49, .48 + .2*e);
      hit('harp', pitch(tones[2], 64), .037, .39, .37 + .13*e);
      hit('glock', pitch(tones[1], 75), .003, .43, .35 + .2*e);
    }
  }

  function play(orchestra, {section, phase, bar, beat, at, duration, energy = .4, winter, round = 0}) {
    const i = 4*bar + beat, demo = phase === 'demo', strong = beat % 2 === 0;
    const repeat = !demo && round % 2 === 1;
    const e = demo && section === 1 ? .12 + .88*i/7 : cap(energy);
    let chord = 'D';
    if ((section === 0 && demo || section === 2) && bar) chord = 'Bm7';
    if (section === 1) chord = ['D','Em7','G','A7'][Math.floor(i/2)];
    if (section === 3 && !bar) chord = beat >= 2 ? 'A7' : winter ? 'D' : 'G';
    const [bass, cello, viola, tones] = score[chord];
    const lead = section === 2 ? (bar ? 'clarinet' : 'flute') :
      section === 0 && repeat ? 'clarinet' : 'violin';
    function note(name, midi, length, gain, offset=0, melody=false) {
      orchestra.note(name, midi, at + offset*duration, length*duration, gain,
        {melody, bar:beat===0 && !offset, part:melody ? 0 : 1});
    }
    const sing = (n, length, gain) => note(lead, n, length, gain, 0, true);

    if (section === 0) {
      // Short bass strokes outline the pulse. The fourth beat is left
      // open for the baton, with the melody held over it.
      const line = winter ? (demo ? bells : bellsReply) : (demo ? pulse : response);
      if (strong) note('bass', bass, .4, .43);
      note('cello', cello + (strong ? 0 : 12), .32, strong ? .39 : .27);
      if (!beat) note('viola', viola, 3.77, .28);
      if (line[i]) sing(line[i], i===4 && !demo ? 3.1 : beat===2 && demo ? 1.72 : .83, .56);
    } else if (section === 1) {
      // A rising line opens into a full string section. The horns and
      // kettledrum belong to the gesture, not the left-hand accompaniment.
      if (strong) {
        note('bass', bass, 1.76, .26 + .29*e);
        note('viola', viola, 1.91, .2 + .24*e);
      }
      note('cello', cello, strong ? .84 : .38, .21 + .23*e);
      sing(climb[i], .95, .34 + .37*e);
      if (e > .43) note('flute', climb[i]+(i<4 ? 12 : 0), .8, .12 + .27*e, .016);
    } else if (section === 2) {
      // A quiet breath in the winds. D and Bm7 share three tones, so the
      // last harp notes can still ring across the barline on a late turn.
      if (!beat) {
        note('cello', bass+12, 3.75, .34);
        note('viola', 57, 3.64, .24);
      }
      if (beat < 3) sing(air[i], beat===2 ? .76 : .95, .46 - .07*beat);
    } else {
      // Answer the three gestures together, then leave a short breath
      // before the chosen movement begins at its own tempo.
      if (!bar || !beat) {
        const n = [winter ? 69 : 71, 69, 67, 64, 62][i];
        const len = bar ? 3.38 : .84;
        sing(n, len, .72);
        note('flute', n+12, len*.95, .39, .015);
        if (strong) {
          const sustain = bar ? 3.28 : 1.84;
          note('bass', bass, sustain, .5);
          note('cello', cello, sustain, .48);
          note('viola', viola, sustain, .4);
          note('horn', pitch(tones[0],50), sustain, .46);
        }
        if (bar) {
          note('timpani', 38, 1.8, .49);
          cue(orchestra, {section:2, at, tones, energy:.84});
        }
      } else if (beat === 1) note('glock', 86, 1.5, .34);
    }

    if (demo && (section===2 ? beat===3 : !strong)) {
      cue(orchestra, {section, at, tones, energy:section===1 ? e : .65});
    }
    return {chord, lead, tones};
  }
  window.playPreludeBeat = play;
  window.playPreludeCue = cue;
})();
