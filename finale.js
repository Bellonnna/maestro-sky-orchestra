// A coda in the live key and metre. Each beat owns only its own attacks,
// so the usual short audio lookahead, pause and stage animation still work.
(() => {
  'use strict';
  const mod=(n,m)=>((n%m)+m)%m;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const near=(pc,centre)=>centre+mod(pc-centre+6,12)-6;
  const natural=[0,2,4,5,7,9,11];
  const spelling=(pc,i)=>{
    const letter=mod(i,7),alter=mod(pc-natural[letter]+6,12)-6;
    return 'CDEFGAB'[letter]+(alter<0?'♭':'♯').repeat(Math.abs(alter));
  };

  // The first two entries of the Canon, in counterpoint over the ground.
  // Semitones relative to the tonic keep the contour intact across keys.
  const ground=[0,-5,-3,-8,-7,-12,-7,-5];
  const subject=[4,2,0,-1,-3,-5,-3,-1];
  const answer=[0,-1,-3,-5,-7,-8,-7,-10];

  window.scoreFinale=(orchestra,{at,key,tempo,style,beats,energy,lead,voice,ch,canonOffset=0})=>{
    const waltz=style===1, bells=style===3, cradle=style===4, canon=style===5;
    const quiet=style===2||cradle||canon;
    const root=key.pc, third=key.dark?3:4, sixth=key.dark?8:9;
    const tonic=spelling(root,key.index)+(key.dark?'m':'');
    const sub=spelling(root+5,key.index+3)+(key.dark?'m':'');
    const dominant=spelling(root+7,key.index+4);
    const cycle=canon&&[tonic,dominant,spelling(root+9,key.index+5)+'m',
      spelling(root+4,key.index+2)+'m',sub,tonic,sub,dominant];
    const weight=(quiet?.77:.94)+.13*clamp(energy,0,1);

    // Keep the first beat at exactly the outgoing tempo. Broaden the last
    // few beats with a cubic ritardando and a little extra space before I.
    const pulse=60/tempo;
    const barLength=beats*pulse;
    // At a mid-cycle cutoff complete IV–I–IV–V before returning home.
    // Give a short fragment another full cycle to make room for the ritardando.
    const remaining=2-canonOffset;
    const bars=canon ? remaining+(remaining*barLength<3.5?2:0)
      : Math.max(clamp(Math.round(6.7/barLength),2,4),Math.ceil(4/barLength));
    const count=bars*beats;
    const stretch=Array.from({length:count},(_,i)=>.64*(i/(count-1))**3+(i===count-1?.21:0));
    const scale=clamp((10.62-count*pulse)/(pulse*stretch.reduce((a,b)=>a+b)),0,1);
    const times=[at];
    for(const factor of stretch)times.push(times.at(-1)+pulse*(1+scale*factor));
    const lastAttack=times[count],hold=2.66;
    const split=Math.ceil(beats/2);
    const dominantAt=count-beats+split;
    const out=[];

    // Recover the departing player's register, then let the first violins
    // take the cadential line. The raised seventh resolves even in minor.
    const registers={bass:38,cello:49,viola:57,violin:66,flute:68,clarinet:62,horn:54};
    const opening=lead in registers?lead:'violin';
    const centre=registers[opening];
    const firstTonic=near(root,clamp(voice.lead-third,centre-2,centre+2));
    const top=near(root,canon?73:67);
    const upward=voice.lead<=firstTonic+third||ch.degree===4;
    const leading=near(root,clamp(voice.viola,57,62));
    const inner=near(root+third,clamp(voice.horn,53,59));
    const bass=near(root,36),fifth=near(root+7,49);
    const iv=near(root+5,37),v=near(root+7,38);
    const harpRun=(pcs,lo,hi)=>{
      const notes=[];
      for(let n=lo;n<=hi;n++)if(pcs.includes(mod(n-root,12)))notes.push(n);
      return notes;
    };
    // End the two glissandi on the leading tone and the tonic respectively.
    // Leave voice slots for the full tutti while the harp is still ringing.
    const highTonic=near(root,82);
    const home=harpRun([0,third,7],highTonic-29,highTonic);
    const rising=harpRun([7,11,2,5],highTonic-24,highTonic-1);

    for(let i=0;i<=count;i++){
      const bar=Math.floor(i/beats),beat=i%beats,remain=bars-bar;
      const final=i===count,cadence=remain===1,V=i>=dominantAt&&!final;
      const IV=remain===2&&bar>0&&!bells;
      const pos=(i+canonOffset*beats)%8;
      const chord=final?tonic:
        canon?cycle[pos]+(i===count-1?'7':''):
        V?dominant+'7':cadence?tonic+'/'+dominant:IV?sub:tonic;
      const player=bar===0?opening:'violin';
      const t=times[i],d=final?hold:times[i+1]-t;
      const sectionEnd=cadence&&!V?dominantAt:(bar+1)*beats;
      const span=final?hold:times[sectionEnd]-t;
      const gain=(.76+.24*i/count)*weight;
      const play=()=>{
        const note=(name,n,len,velocity,offset=0,melody=false)=>{
          if(!melody&&name===player)return;
          orchestra.note(name,n,t+offset,len,velocity*gain,
            {melody,bar:!beat&&!offset,part:melody?0:1});
        };
        const line=(n,len=d*.91,offset=0,strength=.72)=>{
          note(player,n,len,strength,offset,true);
          if(player==='bass'||player==='cello'){
            // Carry the low soloist's phrase up into the violins' register.
            note('violin',n+(player==='bass'?24:12),len*.94,.29,.012+offset);
          }
        };
        const roll=(pitches,duration,velocity)=>{
          pitches.forEach((n,j)=>{
            const a=j/(pitches.length-1);
            note('harp',n,.66,velocity*(.77+.23*a),duration*a);
          });
        };
        if(final){
          // Stagger releases from the winds through the lower strings.
          // The tonic remains after the colour tones have died away.
          line(top,hold,0,.72);
          note('bass',bass,hold-.12,.61,.009);
          note('cello',fifth,hold-.32,.51,.006);
          note('viola',canon?near(root,65)-8:leading,hold-.45,.44,.012);
          note('horn',inner,hold-.75,.52,.014);
          note('clarinet',near(canon?root:root+third,62),hold-.52,.32,.018);
          note('flute',canon?near(root+7,77):top+12,hold-1.05,quiet?.21:.32,.021);
          if(!quiet)note('timpani',near(root,41),1.17,.53);
          roll(home,quiet?.84:.55,.56);
          if(bells||cradle)note('glock',near(root,84),1.06,bells?.47:.31,.018);
          return;
        }
        if(canon){
          // Let the selected desk carry its own register of the trio before
          // returning to three bowed lines. The final leading tone rises to I.
          const upper=player==='flute'?player:'violin';
          const middle=player==='clarinet'||player==='horn'?player:'viola';
          const lower=player==='bass'?player:'cello';
          const bow=(name,midi,strength,delay)=>note(name,midi,d*.95,
            name===player?.73:strength,delay,name===player);
          bow(upper,top+subject[pos],.57,0);
          bow(middle,near(root,middle==='clarinet'?71:65)+answer[pos],.46,.009);
          bow(lower,near(root,lower==='bass'?46:54)+ground[pos],.54,.005);
          if(!beat||i===count-1)note('bass',near(root+ground[pos],35),d*.89,.39);
          if(i===count-1){
            note('horn',inner+1,d*.9,.40,.013);
            roll(rising,Math.min(.67,d*.62),.36);
          }else{
            note('harp',near(root+ground[pos],64),d*.54,.31,d*.5);
          }
          return;
        }
        if(cadence){
          // The bass stays on scale degree 5 while 6-5 and 4-3 resolve
          // above it. The dominant seventh falls into the final third.
          if(!beat||i===dominantAt){
            note('bass',v,span*.86,.54);
            note('cello',fifth,span*.84,.48,.006);
            note('viola',leading-(V?1:0),span*.86,.45,.011);
            note('horn',V?inner+5-third:inner,span*.85,.54,.013);
            if(V&&!quiet)note('timpani',near(root+7,40),.7,.39);
          }
          if(cradle){
            // Last two dotted beats of Silent Night.
            const phrase=V?[7,5,2]:[12,7,third];
            line(top+phrase[0],d*.48);
            line(top+phrase[1],d*.15,d*.5,.61);
            line(top+phrase[2],d*.22,d*2/3,.58);
          }else{
            const contour=bells?[7,7,5,2]:waltz?[7,third,2]:[12,7,5,2];
            line(top+contour[beat],d*(i===count-1?.70:.9));
          }
          if(!V)note('harp',top+third,.56,.41);
          if(i===count-1)roll(rising,Math.min(.67,d*.63),.44);
          return;
        }

        // Recall the local dance pulse or the opening of the selected carol.
        const base=bar?top:firstTonic;
        if(cradle){
          if(!beat){
            if(IV){line(base+sixth,d*.64);line(base+sixth,d*.31,d*2/3,.6)}
            else{line(base+7,d*.48);line(base+sixth,d*.15,d*.5,.6);line(base+7,d*.32,d*2/3)}
          }else if(IV){
            line(base+12,d*.48);line(base+11,d*.15,d*.5,.6);line(base+sixth,d*.31,d*2/3);
          }else line(base+third);
        }else if(bells){
          if(bar>=2){
            line(base+[third,7,0,2][beat],d*.81);
          }else if(beat<3){
            const n=base+third;
            line(n,beat===2?span*.85:d*.72);
            if(!beat)note('glock',near(n,82),.52,.37);
          }
          note('sleigh',beat%2?62:60,.16,.31);
        }else{
          const contour=IV?[sixth,12,sixth,5]:upward?[third,7,12,7]:[7,third,0,third];
          if(!quiet||beat%2===0)line(base+contour[beat],quiet?(times[i+2]-t)*.96:d*.87);
        }
        if(!beat){
          note('bass',IV?iv:bass,waltz?d*.76:span*.87,.46);
          note('cello',IV?near(root,49):fifth,waltz?d*.88:span*.9,.41,.01);
          if(!waltz)note('viola',IV?near(root+sixth,59):inner,span*.89,.38,.018);
        }
        if(waltz&&beat){
          note('viola',IV?near(root+sixth,59):inner,d*.58,.41);
          note('horn',IV?near(root,55):near(root+7,57),d*.61,.33,.016);
        }
        const pitches=IV?harpRun([5,sixth,0],49,78):home;
        note('harp',pitches[beat],.63,.38);
        if(cradle||quiet)note('harp',pitches[beat+2],.62,.31,d*.5);
      };
      out.push({at:t,beat:beat+1,bar:bar+1,bpm:Math.round(60/(final?times[i]-times[i-1]:d)),chord,lead:player,play});
    }
    return {beats:out,lastAttack,end:lastAttack+hold+2.65};
  };
})();
