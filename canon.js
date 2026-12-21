// Pachelbel, Canon per 3 Violini e Basso. Public-domain composition.
// Score reference: Mutopia-2015/09/02-2047, typeset © 2015 Michael Fischer v. Mollard
// https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2047
// https://creativecommons.org/licenses/by/4.0/ — transposed to relative pitches,
// revoiced and ornamented interactively, with a repeating first-violin line.
(() => {
  'use strict';
  const degrees = [0,4,5,2,3,0,3,4];
  const ground = [0,-5,-3,-8,-7,-12,-7,-5];
  // One line per two-bar pass of the ground. Each group is one beat.
  // 1..7 are major scale degrees, 8..e the next octave, f the high tonic.
  // z y x 0 are the four notes below 1, n/N the flattened seventh.
  // Each slot lasts a 32nd. A dash sustains a note and a dot is a rest.
  const symbols = 'zyx0123456n789abcdNef';
  const offsets = [-7,-5,-3,-1,0,2,4,5,7,9,10,11,12,14,16,17,19,21,22,23,24];
  const theme = [
    'a------- 9------- 8------- 7------- 6------- 5------- 6------- 7-------',
    '8------- 7------- 6------- 5------- 4------- 3------- 4------- 2-------',
    '1---3--- 5---4--- 3---1--- 3---2--- 1---x--- 1---5--- 4---6--- 5---4---',
    '3---1--- 2---7--- 8---a--- c---5--- 6---4--- 5---3--- 1---8--- 8-----7-',
    '8-7-8-1- 0-5-2-3- 1-8-7-6- 7-a-c-d- b-a-9-b- a-9-8-7- 6-5-4-3- 2-4-3-2-',
    '1-2-3-4- 5-2-5-4- 3-6-5-4- 5-4-3-2- 1-x-6-7- 8-7-6-5- 4-3-2-6- 5-6-5-4-',
    '3---a--- 9------- ....8--- a------- d------- c------- d------- e-------',
    'f---8--- 7------- ....6--- 8------- 8------- ----8--- 8---b--- 9---c---',
    'c-abc-ab c56789ab a-89a-34 56545345 4-654-32 32123456 4-656-78 56789abc',
    'a-89a-98 9789a987 8-678-12 34323878 6-876-54 54345678 6-878-76 78987867',
    '8---.... 7---.... 6---.... 8---.... 1---.... 1---.... 1---.... 2---....',
    '....5--- ....5--- ....3--- ....5--- ....4--- ....3--- ....4--- ....9---',
    'a-3-4-3- 2-9-a-9- 8-3-1-6- 5-y-z-y- x-6-7-6- 5-y-z-y- x-6-5-6- 7-0-x-0-',
    '1-8-9-8- 7-0-1-0- x-6-5-6- 7-0-3-2- 1-8-9-b- a-3-5-a- 8-b-a-b- 9-5-4-5-',
    '3-5-5-5- 5-5-5-5- 3-3-3-3- 3-3-5-5- 4-4-4-8- 8-8-8-8- 8-8-6-6- 5-5-9-7-',
    '5-a-a-a- 9-9-9-9- 8-8-8-8- c-c-c-c- d-d-d-d- c-c-c-c- d-d-d-d- e-7-7-7-',
    '8-123-1- 0-789-7- 6-x01-x- 0-543-2- 1-432-4- 3-123-5- 4-654-3- 2-543-2-',
    '3-878-3- 5-567-5- 3-89a-8- a-a98-7- 6-656-7- 8-a98-a- b-876-6- 5-2-5-5-',
    '5------- ----5--- 1------- ----5--- 4------- 5------- 4---1--- 1-----0-',
    '1---8--- 7------- 6------- 5------- 1-----2- 3------- 6------- 2-----2-',
    '3-----a- a-b-a-9- 8-----8- 8-9-8-7- 6------- 8------- 8-n-6-n- 5-----5-',
    '5-----c- c-d-c-b- a-----a- a-b-a-9- 8-n-6-n- 5-----5- 4---8--- 7-----7-',
    '8---8--- ----7--- ----6--- ----5--- ----4--- ----3--- ------2- 2-------',
    '3---a--- ----9--- 8---f--- ----N--- d------- f---c--- d------- c-------',
    'c------- 5-----4- 3------- a-----9- 8------- ----8--- 8------- 7-------',
    '8---1--- 0---7--- 6---x--- y---5--- 4---b--- a---3--- 2---6--- 2---9---',
    'a---3--- 2---9--- 8---1--- 0---7--- 6---d--- c---5--- 4-----9- 5---5---',
  ].map(line => {
    const slots = [...line.replaceAll(' ','')];
    return slots.map((token,i) => {
      if (token==='-' || token==='.') return null;
      let length=1;
      while (slots[i+length]==='-') length++;
      return {interval:offsets[symbols.indexOf(token)],length};
    });
  });

  // Keep each complete phrase in one register, folding only out-of-range
  // extremes when a solo instrument takes over from the first violin.
  const ranges = {
    violin:[55,90,0], flute:[60,92,0], clarinet:[50,85,-12],
    viola:[48,83,-12], horn:[42,76,-12], cello:[36,76,-24], bass:[28,59,-36]
  };
  function pitch(name,n){
    const [low,high,shift]=ranges[name];
    n+=shift;
    while(n<low)n+=12;
    while(n>high)n-=12;
    return n;
  }

  function play(c,bar,time,intensity,detached,emit){
    const {inBar:tick,state,voice:v,lead,movement}=c;
    const {span,tempo}=state;
    const round=Math.floor(bar/2), slot=bar%2*32+tick;
    const beat=Math.floor(slot/8), sub=slot%8;
    const tonic=56+(c.key.pc+4)%12;
    const bass=48+c.key.pc+ground[beat];
    const release=movement.section==='release';
    const tutti=movement.section==='tutti';
    const legato=1-.33*detached;
    const weight=(beat%4===0?1:.92)*(.74+.43*intensity);
    const pad=(c.solo?.52:release?.63:1)*weight;
    if(!sub){
      v.cello=bass;
      const foreground=!round && lead==='cello';
      if(foreground)v.lead=bass;
      // Quiet hands thin the accompaniment without erasing the ground.
      emit('cello',bass,7.6*legato,(foreground?.68:.45)*weight,0,foreground);
      if(!round && !foreground){
        v.lead=pitch(lead,tonic+12+ground[beat]);
        emit(lead,v.lead,7.45*legato,.63*weight,.006,true);
      }
      if(!release && round && lead!=='bass' && (tutti||span>.57) && beat%2===0)
        emit('bass',bass<40?bass:bass-12,6.8,.36*pad,.01);
      if(!release && lead!=='horn' && (tutti||movement.section==='tension'||span>.77))
        emit('horn',v.horn,7.3,.33*pad,.014);
      if(tutti && !c.solo && lead!=='flute' && beat%2===0)
        emit('flute',v.upper+12,7,.31*pad,.018);
    }

    // The three desks read the same line, exactly eight beats apart.
    // A hand-off to a woodwind changes only the first desk.
    for(let desk=0;desk<Math.min(3,round);desk++){
      const row=(round-1-desk)%theme.length;
      const attack=theme[row][slot];
      if(!attack)continue;
      const name=desk?'violin':lead;
      const note=pitch(name,tonic+attack.interval);
      // Thin only the 32nd-note ornaments at fast tempi or under a soft hand.
      const simplify=tempo>88 || intensity<.46 || desk>0;
      if(simplify && slot%2)continue;
      const length=simplify?Math.max(2,attack.length):attack.length;
      const contour=1+.06*Math.sin(Math.PI*slot/32)-.06*(sub!==0);
      const gain=desk?(.39-.055*desk)*pad:(.66+.08*Number(!!c.solo))*weight;
      if(!desk)v.lead=note;
      emit(name,note,length*.98*legato,gain*contour,desk*.007,!desk,desk);
    }
    // Leave the cello introduction bare. A single quiet pluck can answer
    // the hand over the vi chord if the tonic had no arpeggio.
    if(c.closing||sub>4||sub%2)return;
    const requested=c.pendingSweep;
    const unit=60/tempo/8;
    const line=round && theme[(round-1)%theme.length];
    if(!requested && line && round!==c.lastHarpRound && beat===2 &&
       sub===(line[2*8+4]?0:4)){
      c._harpAnswer(time,(8-sub)*unit,intensity);
    }
    const space=round>=2 && !slot && !c.solo && !release && span>.52 &&
      round-c.lastHarpRound>=4 && time-c.lastSweep>2 && time-c.lastTouch>1 &&
      line[0]?.length>=8;
    if(!requested&&!space)return;
    c.lastHarpRound=round;
    c._harpRun(time,(7.35-sub)*unit,(requested?.78:1)*unit,(requested?.46:.26)*(.86+.14*intensity));
  }

  window.Canon={degrees,play};
})();
