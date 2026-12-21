// node --test tests/movements.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const env=vm.createContext({window:{},setInterval:()=>0,clearInterval(){},setTimeout:()=>0,clearTimeout(){}});
for(const file of ['canon.js','composer.js'])
  vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),env);
const {Composer}=env.window;
function concert(style){
  let current;
  const ctx={currentTime:0,state:'running'};
  const ensemble={note(name,n,at,d,v){
    assert.ok(Number.isFinite(n+at+d+v)&&d>0&&v>0&&v<=1,name);
  }};
  const c=new Composer(ensemble,ctx);
  c.nextStyle=style;c.update({tempo:Composer.tempi[style]});c.start(1);
  c._notify=(_,ch,info)=>{current=info};
  return (force,accent=false)=>{
    const beats=[];
    Object.assign(c.state,{energy:force?1:.23,span:force?.95:.18});
    for(let i=0;i<c.beats*c.division;i++){
      if(i===1&&accent)c.cue(.92,1);
      c._play(ctx.currentTime,60/(c.state.tempo*c.division));
      if(i%c.division===0)beats.push(current);
      c.tick++;ctx.currentTime+=60/(c.state.tempo*c.division);
    }
    assert.equal(beats.length,c.beats);
    assert.ok(beats.every(v=>v.section===beats[0].section));
    assert.ok(beats.some(v=>v.notes.some(n=>n.instrument===v.lead)));
    return beats[0];
  };
}
for(const style of Composer.tempi.keys()){
  test('style '+style+': sparse harp on ordinary strokes, four notes on a circle',()=>{
    const ctx={currentTime:0,state:'suspended'}, harp=[];
    const c=new Composer({note(name,midi,at,d,v){
      if(name!=='harp')return;
      assert.ok(c.ch.triad.includes(midi%12));
      harp.push({midi,v});
    }},ctx);
    c.nextStyle=style;c.update({tempo:Composer.tempi[style]});c.start(0);
    c._notify=()=>{};
    const unit=60/c.state.tempo/c.division;
    function step(){
      c._play(ctx.currentTime,unit);
      c.tick++;ctx.currentTime+=unit;c.next=ctx.currentTime;
    }
    for(let i=0;i<12*c.division;i++){
      if(i%c.division===0){
        const before=harp.length;
        c.cue(.55,1);
        assert.equal(harp.length,before);
      }
      step();
    }
    assert.ok(harp.length>0&&harp.length<=6&&harp.every(n=>n.v<.3));
    harp.length=0;
    c.sweep(-1);
    for(let i=0;i<c.division;i++)step();
    assert.equal(harp.length,4);
    assert.ok(harp.every((n,i)=>!i||n.midi<harp[i-1].midi));
  });
  test('style '+style+': dynamics alone do not force a climax',()=>{
    const bar=concert(style);
    assert.equal(bar(true).section,'opening');
    assert.equal(bar(true).section,'develop');
    assert.equal(bar(true).section,'develop');
    assert.equal(bar(true).section,'tension');
    assert.equal(bar(false).section,'tension');
    const quiet=bar(false);
    assert.equal(quiet.section,'release');
    assert.ok(!quiet.notes.some(n=>['timpani','horn','bass'].includes(n.instrument)));
    bar(true);
    assert.equal(bar(true).section,'develop');
  });
  test('style '+style+': fresh downbeat, tutti, release',()=>{
    const bar=concert(style);
    bar(true,true);bar(true,true);bar(true,true);
    assert.equal(bar(true,true).section,'tension');
    const peak=bar(true);
    assert.equal(peak.section,'tutti');
    assert.ok(peak.notes.some(n=>n.instrument==='horn'));
    assert.ok(peak.notes.some(n=>n.instrument==='flute'));
    bar(false);
    assert.equal(bar(false).section,'release');
  });
}
