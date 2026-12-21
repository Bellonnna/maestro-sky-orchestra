import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const env=vm.createContext({setInterval:()=>0,clearInterval(){}});
env.window=env;
for(const file of ['canon.js','composer.js','finale.js'])
  vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),env);
const {Composer}=env;
function ensemble(fifths=2){
  const ctx={currentTime:0,state:'running'}, beats=[], notes=[];
  const c=new Composer({note(instrument,midi,at,duration,gain,meta){
    assert.ok(Number.isInteger(midi)&&midi>20&&midi<100);
    assert.ok(Number.isFinite(at+duration+gain)&&duration>0&&gain>0&&gain<=1);
    notes.push({instrument,midi,tick:c.tick,...meta});
  }},ctx);
  c.nextStyle=Composer.CANON;
  c.canonFifths=fifths;
  c.update({tempo:Composer.tempi[Composer.CANON],energy:.26,span:.21});
  c.start(1);
  c._notify=(_,ch,info)=>beats.push(info);
  function step(count){
    while(count--){
      const dt=60/c.state.tempo/c.division;
      c._play(ctx.currentTime,dt);
      c.tick++;ctx.currentTime+=dt;
    }
  }
  return {c,step,notes,beats};
}
const ground=[0,-5,-3,-8,-7,-12,-7,-5];
const subject=[4,2,0,-1,-3,-5,-3,-1];
test('Canon has twelve distinct major keys, each with three delayed entries',()=>{
  assert.equal(new Set(Composer.canonKeys.map(k=>k.pc)).size,12);
  for(const key of Composer.canonKeys){
    const {step,notes,beats}=ensemble(key.fifths);
    step(256);
    assert.ok(beats.every(b=>b.key===key.name&&!b.modulated));
    assert.deepEqual(notes.filter(n=>n.instrument==='cello').slice(0,8).map(n=>n.midi),ground.map(n=>48+key.pc+n));
    for(let desk=0;desk<3;desk++){
      const starts=notes.filter(n=>n.desk===desk).slice(0,8);
      assert.deepEqual(starts.map(n=>n.tick),subject.map((_,i)=>64*(desk+1)+8*i));
      assert.deepEqual(starts.map(n=>n.midi%12),subject.map(n=>(key.pc+n+12)%12));
    }
  }
});
test('Canon modulates all voices on the next ground without restarting the subject',()=>{
  const {step,c,notes,beats}=ensemble();
  step(217);
  c.lean=-1;c.modulate();
  step(40);
  assert.deepEqual(beats.slice(0,8).map(b=>b.chord),['D','A','Bm','F♯m','G','D','G','A']);
  assert.deepEqual(beats.filter(b=>b.modulated).map(b=>[b.bar,b.beat,b.key]),[[9,1,'G 大调']]);
  assert.deepEqual(notes.filter(n=>n.tick===256&&n.desk!=null).map(n=>n.midi%12),[11,7,7]);
  assert.equal(notes.find(n=>n.tick===256&&n.instrument==='cello').midi,55);
});
test('Canon lets a wind take the lead while both answering desks keep playing',()=>{
  const {step,c,notes}=ensemble();
  step(192);c.state.x=.9;step(1);
  assert.ok(notes.some(n=>n.tick===192&&n.melody&&n.instrument==='flute'));
  assert.deepEqual(notes.filter(n=>n.tick===192&&n.desk!=null).map(n=>n.desk),[1,2]);
});
test('Canon preserves the delayed lines through all variations and a loop',()=>{
  const {notes,step}=ensemble();
  step(32*62);
  const lines=[0,1,2].map(desk=>notes.filter(n=>n.desk===desk)
    .map(n=>[n.tick-64*(desk+1),n.midi]).filter(([t])=>t<64*28));
  assert.ok(lines[0].length>400);
  assert.deepEqual(lines[0],lines[1]);assert.deepEqual(lines[0],lines[2]);
  assert.deepEqual(lines[0].filter(([t])=>t>=64*27).map(([,m])=>m),[78,76,74,73,71,69,71,73]);
});
test('Canon finishes the remaining half of the ground and resolves in the chosen key',()=>{
  for(const k of Composer.canonKeys)for(const offset of [0,1]){
    const {step,c,beats}=ensemble(k.fifths);
    step(32*(6+offset));
    c.finish();do{c._finishBeat()}while(Number.isFinite(c.next));
    const end=beats.filter(b=>b.ending);
    assert.equal(end[0].chord,beats[offset*4].chord);
    assert.equal(end.at(-1).chord,k.name.split(' ')[0]);
    assert.ok(end.at(-1).bpm<end[0].bpm);
  }
});
