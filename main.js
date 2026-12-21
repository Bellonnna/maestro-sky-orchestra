(() => {
  'use strict';
  const $=q=>document.querySelector(q);
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
  const now=()=>performance.now()*.001;
  const setIcon=(btn,id)=>$(btn+' use').setAttribute('href','#'+id);
  const ui=$('#theatre'),surface=$('#stage'),help=$('dialog');
  const beats=[...document.querySelectorAll('.beats i')];
  const bars=Array.from({length:21},(_,i)=>{
    const el=document.createElement('i');
    el.style.height=(6+Math.round(19*(i/20)**1.35))+'px';
    $('#bars').append(el);return el;
  });
  const lights=new Lights();
  let stage,ctx,orchestra,composer,ready,starting=false,pending=false,notes=[];
  let volume=85,toastTimer;
  let level=.36,expression=.39,viewX=0,viewY=0;
  const playing=()=>ui.dataset.mode==='playing';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function message(s,delay=1700){
    if(ctx&&composer?.running)suggestions.defer(ctx.currentTime,delay/1000+1);
    clearTimeout(toastTimer);$('#notice').textContent=s;$('#notice').classList.add('on');
    toastTimer=setTimeout(()=>$('#notice').classList.remove('on'),delay);
  }
  function renderLevel(energy){
    const n=Math.round(energy*bars.length);
    $('#level').textContent=['pp','p','mp','mf','f','ff'][Math.min(5,Math.floor(energy*6))];
    bars.forEach((b,i)=>b.classList.toggle('on',i<n));
  }
  const labels={violin:'小提琴',viola:'中提琴',bass:'低音提琴',cello:'大提琴',flute:'长笛',clarinet:'单簧管',horn:'圆号',timpani:'定音鼓',harp:'竖琴'};
  const suggestions=new Suggestions();
  const sections={opening:'序幕',develop:'展开',tension:'暗涌',tutti:'高潮',release:'余韵'};
  const curtain=lights.curtain=new Curtain(reduced);
  const styles=['晨光','流金','月影','铃儿响叮当','平安夜','卡农'],tempi=Composer.tempi;
  const {CANON,isCarol,canonKeys}=Composer;
  const canonKey=$('#canonKey');
  for(const key of canonKeys)canonKey.add(new Option(key.name,key.fifths,false,key.fifths===2));
  const canonTonic=()=>canonKey.selectedOptions[0].text.split(' ')[0];
  canonKey.onchange=()=>{
    $('#tonic').textContent=canonTonic();
    if(composer)composer.canonFifths=Number(canonKey.value);
  };
  let selected=location.hash==='#canon'?CANON:new Date().getMonth()===11?3:0;
  let styleNow=selected,serial=0,drum=0,audioTime=0,pluck=null;
  // armed: waiting for the opening downbeat. held: fermata. stir: last sign of motion.
  let refined=false,armed=false,held=false,heldAt=0,stir=-10,crisp=.35,texture=.35,frame=.016;
  function intro(){
    if(ui.dataset.mode==='ended'||(playing()&&ui.dataset.finale==='chord')){
      $('h1 span').textContent='谢幕';
      $('.intro p').textContent=styles[selected];
      $('.intro .credits').textContent=$('#tonic').textContent+' '+$('#mode').textContent+' · '+$('#bar').textContent.replace('第 ','');
      return;
    }
    const paused=ui.dataset.mode==='paused';
    $('h1 span').textContent=paused?'演奏已暂停':isCarol(styleNow)?'圣诞音乐会':styleNow===CANON?'卡农':'指尖交响乐';
    $('.intro p').textContent=paused?'继续指挥，随上一拍演奏':'';
    $('.intro .credits').textContent='';
  }
  function changeStyle(index){
    suggestions.reset();
    styleNow=index;
    const sky=index===CANON?0:index;
    ui.dataset.sky=isCarol(index)?2:sky;
    lights.night=sky>=2;
    ui.toggleAttribute('data-winter',isCarol(index));
    ui.toggleAttribute('data-canon',index===CANON);
    $('.edition').textContent=index===CANON?'Johann Pachelbel':'Christmas Concert';
    intro();
    intervals=[];pointer.tempo=tempi[index];pointer.lastCue=-10;
    composer?.update({tempo:tempi[index]});
    if(stage)stage.sky.style=sky;
    meterFor(index);
  }
  function meterFor(index){
    const meter=index===1?3:index===4?2:4;
    const signature=index===4?'6/8':meter+'/4';
    $('.meters>div:last-child strong').textContent=signature;
    $('.meters>div:last-child').title=signature+(index===4?' · 每小节两大拍':'');
    beats.forEach((b,i)=>b.hidden=i>=meter);
  }
  function showBeat(info){
    const {bar,beat,key,bpm,chord,lead,modulated,style=selected}=info;
    if(styleNow!==style)changeStyle(style);
    if(!rehearsal&&!composer?.closing&&composer?.running&&Number.isFinite(info.at)){
      const blocked=pending||composer.pivot||composer.requested||held||pluck||help.open||
        (curtain.hand&&now()-curtain.hand.since>.15)||selected!==style||!$('#styles').hidden||!$('.popover').hidden||!playing();
      suggestions.beat(info,blocked);
    }
    if(stage&&Number.isFinite(info.at)){
      stage.finalChord=composer.finale?.lastAttack;
      stage.beat(info);
    }
    $('#bpm').textContent=bpm;
    const [tonic,mode]=key.split(' ');
    $('#tonic').textContent=tonic;$('#mode').textContent=mode;
    beats.forEach((b,i)=>{b.classList.toggle('on',i+1===beat);b.classList.toggle('off',i+1!==beat)});
    $('#bar').textContent='第 '+bar+' 小节';$('#lead').textContent=labels[lead]+'领奏';$('#chord').textContent=chord;
    if(info.section&&!rehearsal){
      $('#bar').textContent=sections[info.section]+' · '+bar;
      $('#bar').setAttribute('aria-label',sections[info.section]+'，第 '+bar+' 小节');
      if(info.section==='tutti'&&!info.solo)$('#lead').textContent='全团合奏';
    }else $('#bar').removeAttribute('aria-label');
    if(info.ending){
      $('#lead').textContent='收曲 · '+labels[lead];
      if(info.at===composer.finale.lastAttack)$('#lead').textContent='收曲 · 合奏';
    }
    if(modulated){
      pending=false;
      $('#modulate').setAttribute('aria-busy','false');
      message('已转入 '+key);
    }
  }
  function initAudio(){
    if(ctx)return;
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    orchestra=new Orchestra(ctx);orchestra.setVolume(volume/100);
    ready=orchestra.load();
    // Queue motion against the audio clock, including offbeat notes and gestures.
    orchestra.onNote=n=>{
      n.hit=++serial;
      if(n.name==='timpani'&&n.desk==null)n.desk=drum++%4;
      notes.push(n);
    };
    composer=new Composer(orchestra,ctx,showBeat);
    composer.canonFifths=Number(canonKey.value);
    composer.nextStyle=selected;
    composer.refined=refined;
    if(stage?.software)composer.lookahead=.21;
  }
  let rehearsal=null;
  const remember=()=>{try{localStorage.setItem('maestro-coached','3')}catch{}};
  const coached=()=>{try{return localStorage.getItem('maestro-coached')==='3'}catch{return false}};
  function clearScore(){
    lights.melody=[];lights.s.clearRect(0,0,lights.sw,lights.sh);
  }
  function stopRehearsal(){
    if(!rehearsal)return;
    rehearsal.stop();rehearsal=lights.lesson=null;
    $('#coach').hidden=true;ui.removeAttribute('data-coach');
    $('#modulate').disabled=false;clearScore();clearGesture();
    meterFor(selected);
  }
  function rehearse(){
    clearEnding();
    stopRehearsal();release();composer.stop();orchestra.stop();
    notes=[];pluck=null;armed=pending=false;clearScore();
    changeStyle(selected);meterFor(0);
    $('#notice').classList.remove('on');
    $('#modulate').disabled=true;$('#modulate').setAttribute('aria-busy','false');
    $('#coach').hidden=false;
    $('#tonic').textContent='D';$('#mode').textContent='大调';$('#bpm').textContent='80';
    lights.lesson=rehearsal=new Rehearsal(ctx,orchestra,isCarol(selected),clearGesture,showBeat,finishRehearsal);
  }
  function finishRehearsal(at){
    const skipped=at==null;
    if(skipped){orchestra.stop();notes=[]}
    stopRehearsal();remember();stir=now();
    Object.assign(pointer,{x:.38,y:.52});
    composer.nextStyle=selected;
    composer.update({x:.38,y:.52,span:.42,energy:.42,tempo:tempi[selected],crisp:.35});
    composer.start(skipped?.045:Math.max(.015,at-ctx.currentTime));
    message('自由演奏 · '+styles[selected],2500);
  }
  function begin(){
    armed=false;stir=now();
    composer.start(.02);
    if(playing()&&!rehearsal)message('自由演奏 · '+styles[selected],2100);
  }
  function clearEnding(){
    curtain.reset();
    for(const id of ['#modulate','#changeStyle','#replay','#version'])$(id).disabled=false;
    if(stage)stage.bow=0;
  }
  function finish(){
    if(!playing()||rehearsal||!composer?.running||composer.closing)return;
    release();clearGesture();suggestions.reset();pluck=null;
    menu(false);showVolume(false);
    if(selected!==composer.style)selectStyle(composer.style);
    composer.finish();
    pending=false;$('#modulate').setAttribute('aria-busy','false');
    for(const id of ['#modulate','#changeStyle','#replay','#version'])$(id).disabled=true;
    curtain.begin(ctx.currentTime);
    message('下一小节 · 乐章收音',1500);
  }
  function endPerformance(){
    composer.stop();orchestra.stop();clearGesture();notes=[];
    clearEnding();curtain.ended=true;
    renderLevel(level=0);setMode('ended');
  }
  function release(){
    if(!held)return;
    held=false;crisp=texture=.35;
    composer.update({crisp});composer.hold(false);
    // Bows and keys stop with the sound, not at the planned end of the held note.
    for(const n of notes)if(n.held)n.duration=Math.min(n.duration,Math.max(.05,ctx.currentTime-n.at+.2));
  }
  function setVersion(on){
    if(composer?.closing)return;
    refined=on;stir=now();
    if(composer)composer.refined=on;
    $('#version').setAttribute('aria-pressed',String(on));
    $('#version span').textContent=on?'开':'关';
    if(!on){
      release();
      if(armed&&!rehearsal)begin();
    }
    if(playing()&&!help.open&&!rehearsal)message(on?'停手延音已开启':'停手延音已关闭',1600);
  }

  const pointer={inside:false,x:.38,y:.52,last:-10,span:.42,speed:0,tempo:84,lastCue:-10};
  let history=[],apex=null,bottom=null,descending=false,intervals=[];
  function clearGesture(){
    history=[];intervals=[];bottom=apex=null;descending=false;
    Object.assign(pointer,{last:-10,speed:0,tempo:tempi[styleNow],lastCue:-10,span:.42});
    lights.trail.length=lights.dust.length=0;
  }
  function accent(t,dir,power){
    if(armed)begin();
    const delta=t-pointer.lastCue;
    if(delta<.32)return;
    if(delta>.38&&delta<1.52){
      intervals.push(60/delta);if(intervals.length>4)intervals.shift();
      const sorted=[...intervals].sort((a,b)=>a-b);
      const med=(sorted[Math.floor(sorted.length*.5)]+sorted[Math.floor((sorted.length-1)*.5)])/2;
      pointer.tempo=clamp(med,46,styleNow===4?84:145);
    }else intervals=[];
    pointer.lastCue=t;composer.cue(power,dir);
  }
  function circle(){
    const guided=!!rehearsal;
    const minPoints=guided?8:13;
    if(history.length<minPoints)return;
    const end=history.at(-1);
    const scale=guided?lights.pathSize().radius:Math.min(innerWidth,innerHeight);
    // Accumulate each segment once. All candidate circles end at this
    // sample, so their signed areas and lengths share the same suffix.
    let area=0,len=0,bx=0,by=0,direction=0;
    for(let i=history.length-2;i>=0;i--){
      const start=history[i];
      const ax=(start.x-end.x)*innerWidth,ay=(start.y-end.y)*innerHeight;
      area+=ax*by-bx*ay;
      len+=Math.hypot(ax-bx,ay-by);
      bx=ax;by=ay;
      if(i%3||i>history.length-minPoints||end.t-start.t<.3||
          Math.hypot(ax,ay)>scale*(guided?.68:.093))continue;
      if(Math.abs(area)>scale**2*(guided?1.1:.029)&&2*Math.PI*Math.abs(area)>(guided?.53:.69)*len*len){
        direction=Math.sign(area);
      }
    }
    if(!direction)return;
    if(rehearsal)rehearsal.respond('circle',direction);
    else if(composer.sweep(direction)){
      message(direction>0?'竖琴 · 上行琶音':'竖琴 · 下行琶音',950);
    }
    history=[];
  }
  function move(e){
    if(!e.isPrimary)return;
    const t=now(),x=e.clientX/innerWidth,y=e.clientY/innerHeight;
    pointer.inside=true;
    if(!playing()||composer?.closing)return;
    if(curtain.hand){
      if(curtain.move(e,t)){finish();return}
      if(curtain.hand)return;
    }
    if(rehearsal&&!rehearsal.active)return;
    stir=t;release();
    lights.move(e.clientX,e.clientY,t);
    if(pluck){
      const value=stage.harpPosition(pluck.actor,e.clientX,e.clientY);
      if(Math.abs(value-pluck.value)>.05&&t-pluck.t>.048){
        composer.touch('harp',value);pluck.value=value;pluck.t=t;
      }
      return;
    }
    const p={t,x,y};
    const prev=history.at(-1);
    if(prev&&t-prev.t<.007)return;
    const practice=!!rehearsal;
    if(!prev||(!practice&&t-prev.t>.45)){
      // A pause too short for a fermata is the gap after a detached stroke.
      if(prev&&t-prev.t<.7)texture=1;
      history=[];apex=bottom=p;descending=false;
    }else{
      const speed=Math.hypot(x-prev.x,y-prev.y)/(t-prev.t);
      pointer.speed+=(Math.min(2.6,speed)-pointer.speed)*clamp((t-prev.t)*9);
    }
    history.push(p);
    while(history[0].t<t-(practice?7:1.85))history.shift();
    if(practice&&rehearsal.section===2){
      circle();return;
    }
    if(!practice)circle();
    if(!history.length)return;
    const recent=history.filter(p=>p.t>t-.92);
    const xs=recent.map(p=>p.x),ys=recent.map(p=>p.y);
    const span=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    Object.assign(pointer,{x,y:1-y,last:t,span:clamp(span*1.8)});
    // A flowing hand reports motion on every frame. A detached one stops after each
    // stroke, so the share of the last moments spent still tells the two apart.
    const stretch=t-recent[0].t;
    if(stretch>.3){
      let still=0;
      for(let i=1;i<recent.length;i++){
        const gap=recent[i].t-recent[i-1].t;
        if(gap>Math.max(.06,frame*2.5))still+=gap;
      }
      texture=clamp((still/stretch-.08)/.4);
    }
    if(!descending){
      if(y<apex.y||(!practice&&t-apex.t>2))apex=p;
      if(y>apex.y+(practice?.023:.055)){bottom=p;descending=true}
    }else{
      if(y>bottom.y)bottom=p;
      const depth=bottom.y-apex.y;
      if(y<bottom.y-(practice?.013:.021)){
        const sweep=Math.abs(x-apex.x);
        const isBeat=practice?depth>.026&&sweep>.035:depth>.061&&(sweep>.046||depth>.15)&&t-apex.t<2.1;
        if(isBeat){
          const dir=Math.sign(x-apex.x)||1;
          if(practice){
            const {width,height}=lights.pathSize();
            rehearsal.respond('arc',dir,sweep*innerWidth/width,depth*innerHeight/height);
          }else{
            accent(t,dir,clamp(.26+depth*.9+sweep*.52+pointer.speed*.18));
          }
        }
        apex=p;descending=false;
      }
    }
  }
  function conduct(t,dt){
    curtain.update(t);
    const active=Math.exp(-Math.max(0,t-pointer.last-.17)*1.95);
    const speed=pointer.speed*active;
    const span=pointer.span*active;
    const target=composer.closing?curtain.force(audioTime,composer.finale):
      rehearsal?rehearsal.force:.23+clamp(.30*speed+.5*span,0,.77);
    level+=(target-level)*(1-Math.exp(-dt*4.8));
    const follow=intervals.length&&t-pointer.lastCue<2.2;
    const home=tempi[styleNow];
    // Broad gestures can shape Canon's dynamics without rushing the variations.
    const drift=active*(pointer.speed*21-10)*(styleNow===CANON?.5:1);
    let tempo=follow?pointer.tempo:home+drift;
    tempo=clamp(tempo,styleNow===3?84:46,styleNow===4?84:styleNow===CANON?90:150);
    crisp+=(texture-crisp)*(1-Math.exp(-dt*6));
    if(!composer.closing)composer.update({x:pointer.x,y:pointer.y,span:span+.18*(1-active),energy:level,tempo,crisp});
    // A hand at rest for more than a beat holds the chord until it moves again.
    // Reaching for a button, lifting a finger or plucking the harp is not a fermata.
    if(refined&&!rehearsal&&!help.open&&composer.running&&!composer.closing&&!curtain.hand&&!held&&pointer.inside&&!pluck&&t-stir>Math.max(.85,81/composer.state.tempo)){
      held=true;heldAt=t;composer.hold(true);
      for(const n of notes)if(!n.held)n.duration=Math.min(n.duration,Math.max(.04,ctx.currentTime-n.at+.16));
      message('延音 · 再次挥动后继续',1500);
    }
    // The players move on before the held chord runs out of bow.
    if(held&&t-heldAt>9){release();stir=Infinity;message('乐团继续演奏',1500)}
    if(Math.abs(level-expression)>.008){expression=level;orchestra.setExpression(level)}
    renderLevel(level);
    viewX=(pointer.x-.5)*2*active;viewY=(pointer.y-.5)*2*active;
    // Estimate the sample reaching the output device at the next display refresh.
    const stamp=ctx.getOutputTimestamp?.();
    const clock=ctx.currentTime;
    let audible=clock-(ctx.outputLatency||0)-(ctx.baseLatency||0);
    if(stamp?.performanceTime && performance.now()-stamp.performanceTime<240){
      audible=Math.min(clock,stamp.contextTime+(performance.now()-stamp.performanceTime)*.001);
    }
    audioTime=Math.max(audioTime,Math.min(clock,audible+.010));
    if(composer.closing){
      const phase=ui.dataset.finale;
      if(curtain.frame(audioTime,composer.finale)){endPerformance();return}
      if(phase!==ui.dataset.finale&&ui.dataset.finale==='chord'){
        const f=composer.finale;
        $('#bar').textContent='第 '+(composer.measure+f.beats.at(-1).bar)+' 小节';
        intro();
      }
      if(stage&&composer.finale&&!reduced){
        const offset=audioTime-composer.finale.lastAttack;
        stage.bow=Math.sin(Math.PI*clamp((offset-2.55)/2.45))**2;
      }
    }
    rehearsal?.frame(audioTime);
    notes=notes.filter(n=>{
      if(n.at<=audioTime&&n.melody&&!n.drawn){if(!rehearsal)lights.pitch(n.midi,n.bar);n.drawn=true}
      return audioTime-n.at<n.duration+2;
    });
  }

  function setMode(mode){
    ui.dataset.mode=mode;
    stage?.setPerformanceMode(playing());
    if(!playing())$('#notice').classList.remove('on');
    setIcon('#start',playing()?'pause':'play');
    $('#start span').textContent=playing()?'暂停演奏':mode==='paused'?'继续指挥':mode==='ended'?'再奏一曲':'开始指挥';
    intro();
    surface.setAttribute('aria-label',playing()?'移动光标指挥乐团':'点击或触摸指挥台开始演奏');
  }
  async function start(practice=false){
    if(starting||playing())return;
    starting=true;
    try{
      initAudio();
      const resume=ctx.resume();
      await Promise.all([resume,Promise.race([ready,new Promise(r=>setTimeout(r,70))])]);
      if(ctx.state!=='running') throw new Error('AudioContext unavailable');
      if(curtain.ended){
        clearEnding();clearScore();suggestions.reset();
        ui.dataset.mode='idle';selectStyle(selected);
        Object.assign(pointer,{x:.38,y:.52});
      }
      if(practice||(selected!==CANON&&!coached()&&!rehearsal&&!composer.running&&!pending)){
        rehearse();
      }else if(!composer.running&&!rehearsal){
        orchestra.setExpression(expression=level=.39);
        composer.update({x:.38,y:.52,span:.45,energy:level,tempo:tempi[selected]});
        if(refined){
          armed=true;
          message('挥下第一拍，乐团随之进入',6000);
        }else{
          message('自由演奏 · '+styles[selected],2100);
          composer.start();
        }
      }
      stir=now();
      setMode('playing');
      if(pending)composer.modulate();
    }catch(e){console.error(e);message('无法启动声音，请允许浏览器播放音频',3500)}
    finally{starting=false}
  }
  function pause(){
    if(!playing())return;
    curtain.cancel();
    suggestions.clear();
    pluck=null;release();ctx.suspend();clearGesture();setMode('paused');
  }
  function toggle(){if(playing())pause();else start()}
  function reset(){
    clearEnding();
    composer.stop();orchestra.stop();pending=armed=held=false;
    stopRehearsal();
    $('#modulate').setAttribute('aria-busy','false');
    notes=[];clearScore();
    Object.assign(pointer,{x:.38,y:.52});clearGesture();renderLevel(level=.36);
    changeStyle(selected);
    const key=selected===CANON?canonKey.selectedOptions[0].text:selected===2?'B 小调':'D 大调';
    showBeat({bar:1,beat:1,key,bpm:tempi[selected],lead:'violin',chord:key.split(' ')[0]});
    setMode('idle');
  }
  function modulate(){
    if(pending||rehearsal||composer?.closing)return;
    pending=true;$('#modulate').setAttribute('aria-busy','true');
    if(!playing())start();else composer.modulate();
    message(styleNow===CANON?'下一轮低音起拍时转调':'将在乐句交接时转调');
  }
  surface.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    pointer.inside=true;
    surface.setPointerCapture(e.pointerId);
    const interact=()=>{
      if(!playing()||composer.closing)return;
      // A touch on the practice arc is the start of a stroke, even over a harp.
      if(rehearsal){
        history=[];move(e);return;
      }
      const actor=stage?.pick(e.clientX,e.clientY);
      if(!actor&&composer.running&&e.clientY<=innerHeight*.5&&surface.hasPointerCapture(e.pointerId)){
        release();stir=now();history=[];lights.trail.length=0;
        curtain.press(e,stir);
        return;
      }
      if(armed)begin();
      move(e);
      if(actor){
        const value=actor.kind==='harp'?stage.harpPosition(actor,e.clientX,e.clientY):.5;
        composer.touch(actor.kind,value,actor.index);
        if(actor.kind==='harp'&&surface.hasPointerCapture(e.pointerId)){
          pluck={value,actor,t:now()};
        }
        stage.spotlight(actor);
        const feedback=labels[actor.kind]+(actor.kind==='harp'?' · 按住滑动拨弦':actor.kind==='timpani'?' · 敲击鼓面':' · 领奏两小节');
        message(feedback,1150);
      }else accent(now(),pointer.x>.5?1:-1,.65);
    };
    // A tap that opens practice should not complete it.
    if(playing())interact();else start().then(()=>{if(!armed&&!rehearsal)interact()});
  });
  surface.addEventListener('pointermove',move);
  surface.addEventListener('contextmenu',e=>{if(curtain.hand)e.preventDefault()});
  surface.addEventListener('pointerleave',()=>{pointer.inside=false;release()});
  surface.addEventListener('pointercancel',()=>{pointer.inside=false;curtain.cancel();release()});
  surface.addEventListener('lostpointercapture',e=>{
    pluck=null;
    if(curtain.hand?.id===e.pointerId)curtain.cancel();
  });
  surface.addEventListener('pointerup',e=>{
    if(curtain.hand?.id===e.pointerId){
      const tap=now()-curtain.hand.since<.2;
      if(curtain.move(e,now()))finish();
      else if(tap&&curtain.hand)accent(now(),e.clientX>innerWidth*.5?1:-1,.65);
      curtain.cancel();stir=now();
    }
    pluck=null;if(e.pointerType==='touch'){pointer.inside=false;release()}
  });
  function menu(open){
    if(open)suggestions.clear();
    $('#styles').hidden=!open;
    $('#changeStyle').setAttribute('aria-expanded',String(open));
  }
  $('#changeStyle').onclick=()=>{showVolume(false);menu($('#styles').hidden)};
  const options=document.querySelectorAll('[data-style]');
  function selectStyle(index){
    if(curtain.ended){clearEnding();setMode('idle')}
    suggestions.clear();
    selected=index;menu(false);
    $('#changeStyle span').textContent=styles[index];
    options.forEach(o=>o.setAttribute('aria-pressed',String(Number(o.dataset.style)===index)));
    if(composer)composer.nextStyle=index;
    if(rehearsal){
      changeStyle(index);meterFor(0);rehearsal.winter=isCarol(index);
      return;
    }
    if(held){release();stir=now()}
    if(!composer?.running){
      changeStyle(index);
      $('#mode').textContent=index===2?'小调':'大调';
      $('#tonic').textContent=index===CANON?canonTonic():index===2?'B':'D';
      $('#bpm').textContent=tempi[index];
      if(stage)stage.invalidated=true;
    }else if(styleNow!==selected)message('下一小节 · '+styles[index]);
  }
  options.forEach(el=>el.onclick=()=>selectStyle(Number(el.dataset.style)));
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.movement'))menu(false)});
  $('#start').onclick=toggle;$('#reset').onclick=reset;$('#modulate').onclick=modulate;
  let resumeGuide=false;
  $('#guide').onclick=()=>{
    suggestions.clear();
    release();resumeGuide=playing()&&(!!rehearsal||!!composer?.closing);
    if(resumeGuide)pause();
    help.showModal();help.scrollTop=0;
  };
  help.onclose=()=>{if(resumeGuide)start();resumeGuide=false};
  $('#version').onclick=()=>setVersion(!refined);
  $('#skip').onclick=()=>finishRehearsal();
  $('#retry').onclick=()=>rehearsal?.repeat();
  $('#replay').onclick=()=>{
    resumeGuide=false;help.close();
    if(playing())rehearse();else start(true);
  };
  $('#closeGuide').onclick=()=>help.close();
  help.onclick=e=>{if(e.target===help){
    const rect=help.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)help.close();
  }};
  const pop=$('.popover');
  function showVolume(open){if(open)suggestions.clear();pop.hidden=!open;$('#volume').setAttribute('aria-expanded',String(open))}
  $('#volume').onclick=()=>{menu(false);showVolume(pop.hidden)};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.sound'))showVolume(false)});
  let saved=85;
  function gain(n){
    if(n>0)saved=n;volume=n;$('#gain').value=n;$('output').textContent=n;
    orchestra?.setVolume(n/100);
    $('#mute').setAttribute('aria-label',n?'静音':'取消静音');
    for(const id of ['#volume','#mute'])setIcon(id,n?'sound':'silent');
  }
  $('#mute').onclick=()=>gain(volume?0:saved);
  $('#gain').oninput=e=>gain(Number(e.target.value));
  async function fullscreen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await ui.requestFullscreen()}
    catch{message('当前浏览器不支持全屏显示')}
  }
  if(!document.fullscreenEnabled)$('#full').hidden=true;
  $('#full').onclick=fullscreen;
  document.addEventListener('fullscreenchange',()=>{
    setIcon('#full',document.fullscreenElement?'shrink':'expand');
    $('#full').title=document.fullscreenElement?'退出全屏 (F)':'全屏 (F)';
    $('#full').setAttribute('aria-label',$('#full').title);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){showVolume(false);menu(false)}
    if(help.open||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.target===canonKey||e.target.tagName==='INPUT')return;
    // Without a pointer, the space bar gives the opening downbeat.
    if(e.code==='Space'){
      if(e.target.closest('#coach button'))return;
      e.preventDefault();if(armed&&playing()&&!rehearsal)begin();else toggle()
    }
    if(e.code==='KeyM')modulate();
    if(e.code==='KeyE')finish();
    if(e.code==='KeyF')fullscreen();
    if(e.code==='KeyV')setVersion(!refined);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{lights.resize();stage?.resize()});
  renderLevel(level);
  try{stage=new Stage($('#hall'))}
  catch(e){
    console.error(e);message('无法显示 3D 乐团，请开启浏览器图形加速',5000);
    surface.classList.add('fallback');
  }
  selectStyle(selected);
  let last=now(),rendered=0;
  function loop(){
    const t=now(),dt=Math.min(.12,t-last);last=t;
    frame+=(dt-frame)*.1;
    if(playing())conduct(t,dt);
    else viewX=viewY=0;
    const frameTime=playing()?0:1/30-.001;
    if(stage?.invalidated||t-rendered>frameTime){
      const steady=reduced||!!rehearsal||!!composer?.closing;
      stage?.draw(t,steady?0:viewX,steady?0:viewY,playing()?level:0,Math.min(.24,t-rendered),audioTime,notes);
      rendered=t;
    }
    lights.draw(t,playing(),pointer.inside,audioTime,stage);
    requestAnimationFrame(loop);
  }
  loop();
})();
