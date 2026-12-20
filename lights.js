(() => {
  const tau=2*Math.PI,rand=Math.random;
  function surface(el,w,h){
    const k=Math.min(2,devicePixelRatio);
    el.width=Math.floor(w*k);el.height=Math.floor(h*k);
    const g=el.getContext('2d');g.scale(k,k);return g;
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  function glint(g,x,y,r,alpha,night){
    if(alpha<.01)return;
    g.save();g.translate(x,y);g.globalAlpha=alpha;
    const c=night?'rgba(255,252,240,.92)':'rgba(164,124,62,.76)';
    const z=night?'rgba(255,252,240,0)':'rgba(164,124,62,0)';
    g.lineWidth=.65;g.lineCap='round';
    for(const [dx,dy] of [[0,r],[r*.78,0]]){
      const gr=g.createLinearGradient(-dx,-dy,dx,dy);
      gr.addColorStop(0,z);gr.addColorStop(.5,c);gr.addColorStop(1,z);
      g.strokeStyle=gr;g.beginPath();g.moveTo(-dx,-dy);g.lineTo(dx,dy);g.stroke();
    }
    g.fillStyle=night?'#fffef9':'#fffaf0';
    g.beginPath();g.arc(0,0,Math.max(.7,r*.14),0,tau);g.fill();
    g.restore();
  }
  function tip(g,x,y,alpha=1,scale=1,night=true){
    if(alpha<.005)return;
    g.save();g.translate(x,y);g.scale(scale,scale);g.globalAlpha=alpha;
    if(night)g.globalCompositeOperation='lighter';
    // Soft luminous outer corona + inner warm champagne bloom.
    const glow=g.createRadialGradient(0,0,0,0,0,30);
    if(night){
      glow.addColorStop(0,'rgba(255,253,244,.82)');
      glow.addColorStop(.16,'rgba(250,224,168,.42)');
      glow.addColorStop(.45,'rgba(226,184,112,.12)');
      glow.addColorStop(1,'rgba(226,184,112,0)');
    }else{
      glow.addColorStop(0,'rgba(255,252,244,.94)');
      glow.addColorStop(.26,'rgba(196,154,84,.28)');
      glow.addColorStop(.6,'rgba(176,134,68,.08)');
      glow.addColorStop(1,'rgba(176,134,68,0)');
    }
    g.fillStyle=glow;g.fillRect(-30,-30,60,60);
    // Diamond-cut 4-ray primary star-filter flare + subtle 45° secondary glint.
    const rayColor=night?'rgba(255,252,242,.92)':'rgba(154,114,55,.76)';
    const rayZero=night?'rgba(255,252,242,0)':'rgba(154,114,55,0)';
    g.lineCap='round';
    g.lineWidth=.8;
    for(const [dx,dy] of [[0,15],[11.5,0]]){
      const gr=g.createLinearGradient(-dx,-dy,dx,dy);
      gr.addColorStop(0,rayZero);gr.addColorStop(.5,rayColor);gr.addColorStop(1,rayZero);
      g.strokeStyle=gr;g.beginPath();g.moveTo(-dx,-dy);g.lineTo(dx,dy);g.stroke();
    }
    g.lineWidth=.5;g.globalAlpha=alpha*.45;
    for(const [dx,dy] of [[5,5],[5,-5]]){
      const gr=g.createLinearGradient(-dx,-dy,dx,dy);
      gr.addColorStop(0,rayZero);gr.addColorStop(.5,rayColor);gr.addColorStop(1,rayZero);
      g.strokeStyle=gr;g.beginPath();g.moveTo(-dx,-dy);g.lineTo(dx,dy);g.stroke();
    }
    // Pure incandescent pearl core.
    g.globalAlpha=alpha;
    g.fillStyle=night?'#ffffff':'#fffcf4';
    g.beginPath();g.arc(0,0,2.05,0,tau);g.fill();
    if(!night){
      g.strokeStyle='rgba(158,118,58,.46)';g.lineWidth=.7;g.stroke();
    }
    g.restore();
  }
  // Smooth C1 midpoint quadratic spline (eliminates segment-joint banding completely).
  function traceSpline(g,pts,from){
    const n=pts.length-1;
    if(n-from<1)return false;
    g.beginPath();
    g.moveTo(pts[from][0],pts[from][1]);
    for(let i=from+1;i<n;i++){
      const mx=(pts[i][0]+pts[i+1][0])*.5,my=(pts[i][1]+pts[i+1][1])*.5;
      g.quadraticCurveTo(pts[i][0],pts[i][1],mx,my);
    }
    g.lineTo(pts[n][0],pts[n][1]);
    return true;
  }
  // Render a seamless, progressively-tapered liquid-champagne silk ribbon over pts[0..N].
  function drawSilkTrail(g,pts,night,alpha,time=0,withBraid=true){
    const n=pts.length-1;
    if(n<2||alpha<.005)return;
    g.save();g.lineCap='round';g.lineJoin='round';
    if(night)g.globalCompositeOperation='lighter';
    const gold=night?'#e8c47a':'#a17a3e';
    const champagne=night?'#f6dfa8':'#b89151';
    const ivory=night?'#fffdf6':'#fffaf0';
    // 1. Soft volumetric golden mist puffs along the upper 78% of the wake (zero flat-stroke banding).
    const puffCount=14;
    for(let j=0;j<puffCount;j++){
      const frac=.22+.78*(j/(puffCount-1));
      const idx=Math.min(n,Math.floor(frac*n));
      const [x,y]=pts[idx];
      const k=Math.pow(frac,1.6);
      const r=(6+12*k)*(night?1:.75);
      const grad=g.createRadialGradient(x,y,0,x,y,r);
      if(night){
        grad.addColorStop(0,'rgba(246,216,154,'+(alpha*.11*k)+')');
        grad.addColorStop(.5,'rgba(226,184,110,'+(alpha*.04*k)+')');
        grad.addColorStop(1,'rgba(226,184,110,0)');
      }else{
        grad.addColorStop(0,'rgba(196,154,84,'+(alpha*.08*k)+')');
        grad.addColorStop(1,'rgba(196,154,84,0)');
      }
      g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
    }
    // 2. Progressive nested smooth C1 Bezier layers: seamless exponential taper in width & glow.
    const layers=10;
    for(let l=0;l<layers;l++){
      const t0=l/(layers-1);
      const start=Math.min(n-1,Math.floor(Math.pow(t0,1.25)*n*.82));
      if(!traceSpline(g,pts,start))continue;
      const w=.55+t0*2.15;
      g.lineWidth=w;
      g.strokeStyle=t0<.55?gold:champagne;
      g.globalAlpha=alpha*(night?.09+.08*t0:.11+.08*t0);
      g.stroke();
    }
    // 3. Pure incandescent ivory inner silk filament concentrated toward the luminous head.
    for(let l=0;l<5;l++){
      const t0=l/4;
      const start=Math.min(n-1,Math.floor((.28+.62*t0)*n));
      if(!traceSpline(g,pts,start))continue;
      g.lineWidth=.45+t0*.95;
      g.strokeStyle=ivory;
      g.globalAlpha=alpha*(night?.18+.16*t0:.14+.14*t0);
      g.stroke();
    }
    // 4. Whisper-delicate braided gossamer gold thread weaving gently around the main beam.
    if(withBraid&&n>=12){
      const braid=[];
      for(let i=0;i<=n;i++){
        const k=i/n;
        const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)];
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
        const wave=Math.sin(k*Math.PI*2.4-time*2.6)*Math.sin(k*Math.PI)*3.4;
        braid.push([pts[i][0]-dy/len*wave,pts[i][1]+dx/len*wave]);
      }
      for(let l=0;l<3;l++){
        const start=Math.min(n-1,Math.floor((.18+.28*l)*n));
        if(!traceSpline(g,braid,start))continue;
        g.lineWidth=.5+.2*l;
        g.strokeStyle=champagne;
        g.globalAlpha=alpha*(night?.14:.15);
        g.stroke();
      }
    }
    // 5. Effervescent champagne micro-stardust & miniature 4-ray diamond twinkles.
    for(let j=0;j<16;j++){
      const frac=.14+.82*(j/15);
      const idx=Math.min(n,Math.floor(frac*n));
      const p=pts[idx],q=pts[Math.max(0,idx-1)];
      const dx=p[0]-q[0],dy=p[1]-q[1],len=Math.hypot(dx,dy)||1;
      const spread=(1-frac)*11+2.2;
      const side=Math.sin(j*3.7+time*1.35)*spread;
      const lift=-(1-frac)*7*(.5+.5*Math.cos(j*2.1));
      const sx=p[0]-dy/len*side,sy=p[1]+dx/len*side+lift;
      const shimmer=.35+.65*Math.pow(.5+.5*Math.sin(time*3.4+j*2.15),2);
      const fade=Math.sin(frac*Math.PI);
      if(j%5===3){
        glint(g,sx,sy,4.2+1.8*frac,alpha*fade*shimmer*.75,night);
      }else{
        g.globalAlpha=alpha*fade*shimmer*(night?.65:.52);
        g.fillStyle=j%3===0?ivory:champagne;
        g.beginPath();g.arc(sx,sy,.42+(j%4)*.24,0,tau);g.fill();
      }
    }
    g.restore();
  }
  // Graceful tilted organic flourish (like a conductor's wrist, never a stiff compass circle).
  function flourish(cx,cy,r,turn){
    const a=turn*tau;
    const breath=1+.045*Math.sin(2*a);
    const lx=r*1.16*breath*Math.sin(a);
    const ly=-r*.84*breath*Math.cos(a);
    const c=Math.cos(-.22),s=Math.sin(-.22);
    return [cx+lx*c-ly*s,cy+lx*s+ly*c];
  }
  // A pure luminous silk comet with progressive liquid-gold tail and diamond stardust.
  function comet(g,sample,night,alpha,time=0,steps=72,headAlpha=1){
    if(alpha<.005)return;
    const pts=Array.from({length:steps+1},(_,i)=>sample(1-i/steps));
    drawSilkTrail(g,pts,night,alpha,time,true);
    if(headAlpha>0)tip(g,...pts[steps],alpha*headAlpha,.92,night);
  }
  // Reduced-motion fallback or parametric comet wrapper (never draws static wires or endpoint dots).
  function ribbon(g,path,night,alpha,head,loop=false,direction=1,time=0){
    if(alpha<.005)return;
    if(head==null){
      g.save();g.lineCap='round';
      const gold=night?'#f0d49c':'#9a743b';
      const steps=64,pts=Array.from({length:steps+1},(_,i)=>path(i/steps));
      for(let i=0;i<steps;i++){
        const u=(i+.5)/steps,env=loop?1:Math.pow(Math.sin(Math.PI*u),.65);
        g.beginPath();g.moveTo(...pts[i]);g.lineTo(...pts[i+1]);
        g.globalAlpha=alpha*.32*env;g.strokeStyle=gold;g.lineWidth=1.1;g.stroke();
      }
      g.restore();return;
    }
    const span=loop?.72:.62;
    comet(g,lag=>{
      const u=head-direction*span*lag;
      return path(loop?((u%1)+1)%1:clamp(u));
    },night,alpha,time,64,loop?1:Math.sin(Math.PI*clamp(head,.03,.97))**.25);
  }

  class Lights {
    constructor(){
      this.trail=[];this.dust=[];this.melody=[];this.resize();
      this.coach=document.querySelector('#coach');
      this.motes=Array.from({length:62},()=>[rand(),rand(),rand()*6,rand()*1.65+.35]);
    }
    resize(){
      this.g=surface(document.querySelector('#gesture'),innerWidth,innerHeight);
      const el=document.querySelector('#score');
      this.sw=el.clientWidth;this.sh=el.clientHeight;this.s=surface(el,this.sw,this.sh);
      this.trail.length=0;
    }
    move(x,y,t){
      const last=this.trail.at(-1);
      if(last && Math.hypot(last.x-x,last.y-y)<1 && t-last.t<.03) return;
      this.trail.push({x,y,t});
      this.dust.push({x,y,t,vx:(rand()-.5)*38,vy:(rand()-.6)*40,size:rand()*1.15+.45,life:rand()*.5+.28});
      if(this.dust.length>90)this.dust.shift();
    }
    pathSize(){
      const w=innerWidth,h=innerHeight;
      const width=Math.min(w*.73,h*.65),height=Math.min(w*.195,h*.135);
      const radius=Math.min(w*.155,h*.095);
      return {width,height,radius};
    }
    demo(t){
      const g=this.g,l=this.lesson,u=l.progress;
      const w=innerWidth,h=innerHeight;
      const {width,height,radius}=this.pathSize();
      const top=this.coach.getBoundingClientRect().bottom;
      const ring=l.section===2;
      const small=l.section===0;
      const end=Math.max(top+(h<450?14:22),h*(w/h<.83?.275:.292));
      const strength=small?.62:l.section===1&&!l.echo?.55+.45*Math.min(1,u/7):1;
      const arcH=height*(small?.68:1);
      const half=ring?radius*1.16:width*.5*strength;
      const depth=ring?radius*.86:arcH*strength;
      const cx=w/2,cy=ring?end+radius*1.05:end+arcH;
      const visibility=clamp((l.clock-l.since)*3+.08);
      if(this.curtain?.reduced){
        const at=k=>ring?flourish(cx,cy,radius,k):[cx+width*.5*strength*(k*2-1),cy-arcH*strength*(k*2-1)**2];
        ribbon(g,at,this.night,visibility,null,ring,1,t);
        return;
      }
      if(ring){
        const turn=u/3.2;
        comet(g,lag=>flourish(cx,cy,radius,turn-lag*.72),this.night,visibility,t,72);
      }else{
        // Continuous oscillation through both turnarounds — zero wire, velvety silk wake.
        comet(g,lag=>{
          const b=u-lag*1.65;
          const a=-Math.cos(b*Math.PI/2);
          return [cx+half*a,cy-depth*a*a];
        },this.night,visibility,t,72);
      }
      const age=l.active?l.clock-l.lastHit:((u+1)%(ring?4:2))*.75;
      const accentPt=ring?flourish(cx,cy,radius,0):[cx,cy];
      if(age>=0&&age<.65)tip(g,...accentPt,visibility*(1-age/.65)*.82,1.04,this.night);
    }
    draw(t,playing,over,clock,stage){
      const g=this.g,w=innerWidth,h=innerHeight;
      g.clearRect(0,0,w,h);
      for(const [u,v,phase,r] of this.motes){
        const x=u*w+Math.sin(t*.42+phase)*19,y=(v*h-t*(4.5+r*2.6)%h+h)%h;
        g.globalAlpha=.26+.26*Math.cos(t*1.4+phase);
        g.fillStyle=r>1.5?'#fff':'#f3d69c';g.beginPath();g.arc(x,y,r*.85,0,tau);g.fill();
      }
      g.globalAlpha=1;
      if(!playing)return;
      if((this.curtain?.hand&&t-this.curtain.hand.since>.12)||this.curtain?.at!=null){
        this.curtain.draw(g,t,clock,stage,this.night,tip,ribbon,comet);
        return;
      }
      if(this.lesson?.phase==='demo')this.demo(t);
      const last=this.trail.at(-1);
      while(this.trail.length>1&&t-this.trail[0].t>.62)this.trail.shift();
      if(this.trail.length>2) {
        const recentAlpha=clamp(1-(t-last.t)/.55);
        drawSilkTrail(g,this.trail.map(p=>[p.x,p.y]),this.night,recentAlpha*.96,t,false);
      }
      this.dust=this.dust.filter(p=>t-p.t<p.life);
      g.save();
      if(this.night)g.globalCompositeOperation='lighter';
      for(let i=0;i<this.dust.length;i++){
        const p=this.dust[i],age=t-p.t,k=1-age/p.life;
        const x=p.x+p.vx*age*.75,y=p.y+p.vy*age*.75-age*age*14;
        if(i%6===0&&p.size>1.15){
          glint(g,x,y,4.6*k,k*.72,this.night);
        }else{
          g.globalAlpha=k*k*.72;
          g.fillStyle=p.size>1.1?'#fffef8':this.night?'#f4dba4':'#a98144';
          g.beginPath();g.arc(x,y,p.size*.68*k+.22,0,tau);g.fill();
        }
      }
      g.restore();
      g.globalAlpha=1;
      if(last&&over)tip(g,last.x,last.y,.94,.88,this.night);
    }
    pitch(midi,beat){
      const g=this.s,w=this.sw,h=this.sh;
      this.melody.push({midi,beat});
      const count=Math.floor((w-28)/29);
      if(this.melody.length>count)this.melody.splice(0,this.melody.length-count);
      g.clearRect(0,0,w,h);
      const grad=g.createLinearGradient(0,0,w,0);
      for(const [x,c] of [[0,'#52637b00'],[.22,'#52637b58'],[.84,'#52637b58'],[1,'#52637b00']])grad.addColorStop(x,c);
      const bottom=h*.73;
      g.strokeStyle=grad;g.lineWidth=.85;
      for(let i=0;i<5;i++){g.beginPath();g.moveTo(0,bottom-i*8);g.lineTo(w,bottom-i*8);g.stroke()}
      this.melody.forEach(({midi:n,beat:b},i)=>{
        const x=w*.5+(i-(this.melody.length-1)*.5)*29;
        // Display low-register solos an octave or two higher to stay on the staff.
        let step=Math.floor((n-60)/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][n%12];
        while(step< -1)step+=7;
        const y=bottom-(step-2)*4;
        g.fillStyle=g.strokeStyle=i===this.melody.length-1?'#b98e48':'#344761';
        g.globalAlpha=.42+.58*(i+1)/this.melody.length;
        g.lineWidth=1.2;
        if(b&&i){g.fillRect(x-14,bottom-32,1,32)}
        if([1,3,6,8,10].includes(n%12)){g.font='15px serif';g.fillText('♯',x-13,y+5)}
        for(let l=12;l<=step;l+=2)g.fillRect(x-7,bottom-(l-2)*4,14,1);
        if(step<=0)g.fillRect(x-7,bottom+8,14,1);
        g.beginPath();g.ellipse(x,y,5.3,3.6,-.38,0,tau);g.fill();
        const sign=step>=6?-1:1;
        g.beginPath();g.moveTo(x+4.6*sign,y);g.lineTo(x+4.6*sign,y-23*sign);g.stroke();
      });
      g.globalAlpha=1;
    }
  }
  window.Lights=Lights;
})();
