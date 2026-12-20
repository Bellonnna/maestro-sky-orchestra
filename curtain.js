// An intentional fermata followed by a downstroke. The hold uses pointer
// time, while the orchestra and the lights below follow audible score time.
(() => {
  const clamp=x=>Math.min(1,Math.max(0,x));
  const tau=2*Math.PI, wait=.68;
  class Curtain{
    constructor(reduced){
      this.reduced=reduced;
      this.ui=document.querySelector('#theatre');
      this.label=document.querySelector('#cutoff');
      this.reset();
    }
    reset(){
      this.cancel();
      this.at=null;
      this.score=null;
      this.ended=false;
      delete this.ui.dataset.finale;
      this.ui.style.removeProperty('--reveal');
      this.ui.style.removeProperty('--credits');
    }
    cancel(){
      this.hand=null;
      this.label.hidden=true;
    }
    press(e,t){
      this.hand={id:e.pointerId,x:e.clientX,y:e.clientY,since:t,
        length:Math.max(55,Math.min(140,innerHeight*.17)),progress:0,ready:false};
    }
    update(t){
      const p=this.hand;
      if(!p)return;
      const elapsed=t-p.since;
      if(elapsed>.15&&this.label.hidden){
        this.label.hidden=false;
        this.label.dataset.kicker='CURTAIN CALL';
        this.label.textContent='按住，等光圈闭合';
        const y=Math.max(64,innerHeight*.14);
        const near=Math.abs(p.x-innerWidth/2)<127 && p.y<y+54 && p.y+p.length>y-36;
        this.label.style.top=(near?p.y+p.length+30:y)+'px';
      }
      if(elapsed>=wait&&!p.ready){
        p.ready=true;
        this.label.textContent='下挥收曲 · 放手取消';
      }
    }
    move(e,t){
      const p=this.hand;
      if(!p||p.id!==e.pointerId)return;
      this.update(t);
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(!p.ready&&Math.hypot(dx,dy)>16||Math.abs(dx)>Math.max(40,p.length*.63)||dy< -36){
        this.cancel();
        return;
      }
      p.progress=clamp(dy/p.length);
      return p.ready&&p.progress>=1;
    }
    begin(time){
      this.cancel();
      this.at=time;
      this.ui.dataset.finale='waiting';
    }
    frame(clock,score){
      if(!score||clock<score.at)return;
      this.score=score;
      const final=clock>=score.lastAttack;
      const next=final?'chord':'playing';
      if(this.ui.dataset.finale!==next)this.ui.dataset.finale=next;
      if(final){
        const age=clock-score.lastAttack;
        const ease=t=>.5-.5*Math.cos(Math.PI*clamp(t));
        this.ui.style.setProperty('--reveal',ease((age-.4)/1.65));
        this.ui.style.setProperty('--credits',ease((age-2.2)/1.5));
      }
      return clock>=score.end;
    }
    force(time,score){
      if(!score)return .50;
      const u=clamp((time-score.at)/(score.lastAttack-score.at));
      const release=clamp((time-score.lastAttack-.6)/2.25);
      return (.46+.31*u+.10*Math.sin(Math.PI*u))*(1-release);
    }
    draw(g,t,clock,stage,night,tip,ribbon,comet){
      const p=this.hand;
      const color=night?'#f3daa5':'#a37b3d';
      if(p){
        const age=t-p.since,{x,y,length,progress}=p;
        const a=clamp((age-.12)/.28);
        g.save();g.globalAlpha=a;
        const aura=g.createRadialGradient(x,y,0,x,y,30);
        aura.addColorStop(0,night?'rgba(255,247,224,.18)':'rgba(186,144,78,.14)');
        aura.addColorStop(1,'rgba(255,247,224,0)');
        g.fillStyle=aura;g.fillRect(x-30,y-30,60,60);
        g.lineWidth=.8;g.strokeStyle=night?'rgba(243,218,165,.28)':'rgba(163,123,61,.28)';
        g.beginPath();g.arc(x,y,21,0,tau);g.stroke();
        g.lineWidth=1.35;g.strokeStyle=color;g.lineCap='round';
        g.beginPath();g.arc(x,y,21,-tau/4,tau*(clamp(age/wait)-.25));g.stroke();
        if(p.ready){
          const readyAlpha=clamp((age-wait)/.24);
          if(this.reduced){
            ribbon(g,u=>[x,y+length*u],night,readyAlpha,null,false,1,t);
          }else{
            const head=progress||clamp(((age-wait)%1.65)/1.15);
            comet(g,lag=>[x,y+length*clamp(head-lag*.6)],night,readyAlpha,t,52,progress?0:1);
          }
        }
        g.restore();tip(g,x,y+progress*length,a,.86,night);
        return;
      }
      if(!this.score||this.ended||this.reduced)return;
      const w=innerWidth,h=innerHeight,cx=w/2,cy=h*.31;
      const delta=clock-this.score.lastAttack;
      if(delta< -3.3||delta>4.4)return;
      const fade=clamp(1-delta/2.4);
      g.save();
      const players=stage?.actors||[];
      // Delicate champagne silk strands rise, leaving the final note suspended.
      for(let i=0;i<players.length&&fade>0;i+=3){
        const k=clamp((delta+3.3-(i%5)*.22)/(3.3-(i%5)*.22));
        if(!k)continue;
        const pos=players[i].mount.position.clone().project(stage.camera);
        const x=(pos.x+1)*w/2,y=(1-pos.y)*h/2;
        const path=u=>{
          const v=1-u;
          return [cx+(x-cx)*v*v*(1+u),y*v*v+2*u*v*(cy-h*(.03+.025*(i%4)))+u*u*cy];
        };
        g.globalAlpha=.30*fade*k;g.lineWidth=.85;g.strokeStyle=color;g.beginPath();
        for(let j=0;j<=44;j++)g.lineTo(...path(k*(.35+.65*j/44)));
        g.stroke();
        tip(g,...path(k),k*fade*.78,.54,night);
      }
      if(delta>=0){
        const a=clamp(1-delta/4.4),r=Math.min(w,h)*.36;
        const light=g.createRadialGradient(cx,cy,0,cx,cy,r);
        light.addColorStop(0,'rgba(255,248,228,.55)');light.addColorStop(.38,'rgba(238,205,142,.18)');light.addColorStop(1,'rgba(238,205,142,0)');
        g.globalAlpha=a*a*.68;g.fillStyle=light;g.fillRect(cx-r,cy-r,r*2,r*2);
        for(let i=0;i<26;i++){
          const s=(1-Math.exp(-delta*.65))*(.18+.82*((i*17)%26)/26);
          const x=cx+Math.sin(i*2.4)*w*.38*s,y=cy+Math.cos(i*2.4)*h*.13*s-8*delta;
          g.globalAlpha=a*(.42+.28*Math.sin(i+delta*1.8));
          g.fillStyle=i%2?color:'#fffdf6';g.beginPath();g.arc(x,y,.65+i%3*.3,0,tau);g.fill();
        }
        tip(g,cx,cy,a*.9,.68+.75*a,night);
      }
      g.restore();
    }
  }
  window.Curtain=Curtain;
})();
