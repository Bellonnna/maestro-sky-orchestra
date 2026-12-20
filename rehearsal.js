// A two-bar musical question and answer, on the same clock as the players.
(() => {
  'use strict';
  const beatLength=60/80;
  const parts=[
    {title:'低弦起拍',demo:'听弧底重拍',echo:'画一个 U，再原路挥回',done:'合拍了，保持节奏'},
    {title:'圆号渐入',demo:'弧幅渐大，圆号加入',echo:'放大弧幅，让乐声饱满',done:'圆号与弦乐合响'},
    {title:'竖琴回响',demo:'星光画圆，竖琴琶音',echo:'画一个圆，回到起点',done:'听竖琴回响，即将合奏'},
    {title:'合奏入章',demo:'随乐团再挥数拍，进入自由演奏'}
  ];
  const roman=['I','II','III'];
  const $=q=>document.querySelector(q);
  class Rehearsal {
    constructor(ctx,orchestra,winter,onChange,onBeat,onFinish){
      Object.assign(this,{ctx,orchestra,winter,onChange,onBeat,onFinish});
      this.queue=[];
      this.next=ctx.currentTime+.13;
      this.plan={section:0,phase:'demo',round:0};
      this.index=0;
      this.hits=0;this.energy=.36;this.lastHit=-10;
      this.pulse=[...document.querySelectorAll('#pulse i')];
      this.enter({...this.plan,at:this.next});
      this.pump();
      this.timer=setInterval(()=>this.pump(),24);
    }
    stop(){clearInterval(this.timer);this.queue.length=0}
    get complete(){return this.hits>=(this.section===0?2:1)}
    get echo(){return this.phase==='echo'}
    get active(){return this.echo||this.phase==='coda'}
    get progress(){return Math.max(0,Math.min(8,(this.clock-this.since)/beatLength))}
    get force(){
      if(this.section===1){
        if(this.echo)return this.energy;
        return .22+.64*Math.min(1,this.progress/7);
      }
      if(this.section===3)return .68-.24*this.progress/8;
      return this.section===0?.39:.32;
    }
    repeat(){
      if(!this.echo||this.redo||this.plan.section!==this.section)return;
      this.redo=true;
      $('#coachText').textContent='下一小节再听一次';
      $('#retry').hidden=true;
    }
    // Only schedule a new phrase once the previous response window has elapsed.
    pump(){
      if(this.ctx.state!=='running')return;
      const now=this.ctx.currentTime;
      if(this.next<now)this.next=now+.02;
      if(this.next>now+.15)return;
      const p=this.plan;
      if(this.redo&&this.index%4===0){
        p.phase='demo';p.round=0;this.index=0;this.redo=false;
      }else if(this.index===8){
        this.index=0;
        if(p.phase==='coda'){
          clearInterval(this.timer);
          this.onFinish(this.next);
          return;
        }
        if(p.phase==='demo')p.phase='echo';
        else if(this.complete){
          p.section++;p.round=0;p.phase=p.section===3?'coda':'demo';
        }else p.round++;
      }
      const index=this.index++,at=this.next;
      const sound=playPreludeBeat(this.orchestra,{...p,at,bar:index>>2,beat:index%4,
        duration:beatLength,energy:this.energy,winter:this.winter});
      this.queue.push({...p,...sound,at,index});
      this.next+=beatLength;
    }
    enter({section,phase,at,round}){
      if(phase!=='echo'||round===0){this.hits=0;this.energy=section===1?.23:.38}
      Object.assign(this,{section,phase,since:at,clock:at,round});
      this.lastHit=-10;
      $('#coach').classList.remove('done');
      $('#theatre').dataset.coach=phase;
      $('#retry').hidden=!this.echo;
      $('#skip').hidden=phase==='coda';
      $('#stepCount').textContent=phase==='coda'?'PRELUDE · 合奏':
        'PRELUDE '+roman[section]+' · '+(this.echo?'随挥':'听音');
      const part=parts[section];
      $('#coachTitle').textContent=part.title;
      $('#coachText').textContent=this.echo?part.echo:part.demo;
      if(round){
        $('#coachText').textContent=[
          this.hits?'沿弧线挥回':'轻画 U 形，往返扬起',
          '放大弧幅，挥向两端',
          '慢画一圆，顺逆都可'
        ][section];
        if(this.complete)this.feedback();
      }
      this.onChange();
    }
    frame(time){
      while(this.queue.length&&this.queue[0].at<=time){
        const item=this.queue.shift();
        if(item.index===0&&item.at!==this.since)this.enter(item);
        if(item.phase==='demo'&&item.index===6){
          $('#stepCount').textContent='PRELUDE '+roman[this.section]+' · 将起';
          $('#coachText').textContent=this.section===0?'将从左端起拍':
            this.section===1?'下句，放大挥动幅度':'下句，试着画圆';
        }
        this.tones=item.tones;
        this.pulse.forEach((el,i)=>el.className=i===item.index?'now':i<item.index?'past':'');
        this.onBeat({at:item.at,bar:(item.index>>2)+1,beat:item.index%4+1,bpm:80,key:'D 大调',lead:item.lead,chord:item.chord,
          section:['opening','develop','release','tutti'][this.section],intensity:this.force});
      }
      this.clock=time;
    }
    feedback(){
      $('#coach').classList.toggle('done',this.complete);
      $('#coachText').textContent=this.complete?parts[this.section].done:'沿弧线挥回';
    }
    respond(kind,direction,width=0,depth=0){
      if(!this.active||!this.tones||this.redo)return;
      const circle=kind==='circle';
      if(this.section!==3&&circle!==(this.section===2))return;
      const now=this.ctx.currentTime;
      if(now-this.lastHit<(circle?.95:.43))return;
      this.lastHit=now;
      const section=circle?2:this.section===3?0:this.section;
      const wide=width>=.5||depth>=.8;
      this.energy=section===1?(wide?.9:.37):.55;
      playPreludeCue(this.orchestra,{section,at:now+.018,tones:this.tones,energy:this.energy,direction});
      if(!this.echo||this.complete)return;
      if(section===1&&!wide){
        $('#coachText').textContent='放大弧幅，挥向两端';
        return;
      }
      this.hits++;
      this.feedback();
    }
  }
  window.Rehearsal=Rehearsal;
})();
