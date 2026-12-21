(() => {
  'use strict';
  const T = THREE;
  // Merge static sub-assemblies in their parent's local coordinates.
  window.batchModel = group => {
    const bins = new Map();
    group.updateWorldMatrix(true, true);
    const local = group.matrixWorld.clone().invert();
    group.traverse(m => {
      if (!m.isMesh) return;
      const geom = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geom.applyMatrix4(new T.Matrix4().multiplyMatrices(local, m.matrixWorld));
      if (!geom.attributes.normal) geom.computeVertexNormals();
      if (!bins.has(m.material)) bins.set(m.material, []);
      bins.get(m.material).push(geom);
    });
    group.clear();
    bins.forEach((geoms, mat) => {
      const geo = new T.BufferGeometry();
      for (const name of ['position','normal']) {
        const arr = new Float32Array(geoms.reduce((n,g)=>n+g.attributes[name].array.length,0));
        let i=0;
        for (const g of geoms) { arr.set(g.attributes[name].array,i); i+=g.attributes[name].array.length; }
        geo.setAttribute(name,new T.BufferAttribute(arr,3));
      }
      group.add(new T.Mesh(geo,mat));
      geoms.forEach(g => g.dispose());
    });
    return group;
  };

  function studio() {
    const w=512,h=256,data=new Float32Array(w*h*4);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const u=x/w,v=y/h, i=4*(y*w+x);
      // The brightest surfaces are the sky above and two long softboxes.
      let l = v<.44 ? .17+.45*v : v<.53 ? .026 : .16+.63*(v-.53);
      if(v>.44&&v<.83&&((u>.04&&u<.10)||(u>.21&&u<.23)||(u>.48&&u<.53)||(u>.79&&u<.81))) l+=2.8;
      if(v>.62&&v<.8&&u>.58&&u<.7) l+=4;
      if(v>.87) l+=.85;
      data.set([l*(v>.5?.94:1),l,l*(v>.5?1.06:.92),1],i);
    }
    const tex = new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
    tex.mapping=T.EquirectangularReflectionMapping;
    tex.needsUpdate=true;
    return tex;
  }

  function haloMap() {
    const a=document.createElement('canvas'); a.width=a.height=128;
    const c=a.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
    for (const [i,a] of [[0,1],[.2,.8],[.5,.3],[.75,.07],[1,0]]) g.addColorStop(i,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
    return new T.CanvasTexture(a);
  }

  class Stage {
    constructor(canvas) {
      this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
      const r=this.renderer;
      const gl=r.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
      this.software=!!info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
      this.scene=new T.Scene();
      this.sky=new Sky(r,this.scene,this.software);
      this.music=this.sky.music={rise:0,peak:0,hush:0,turn:0,hit:0,reduced:this.sky.reduced};
      if(this.software)this.chamber=new Chamber(r);
      this.camera=new T.PerspectiveCamera(52,1,.1,75);
      this.scene.environment=studio();
      this.scene.fog=new T.FogExp2(0xedf4ff,.027);
      const light=new T.DirectionalLight(0xfff3e2,2.34);
      light.position.set(-8,9,-2);
      light.target.position.z=-7;
      this.scene.add(light.target);
      const rim=new T.DirectionalLight(0xe1eeff,1.22);
      rim.position.set(4,4,-7);
      this.ambient=new T.HemisphereLight(0xfffcf5,0xc8d7eb,.61);
      this.scene.add(light,rim,this.ambient);
      this.light=light;this.rim=rim;
      r.shadowMap.enabled=true;
      r.shadowMap.type=T.PCFSoftShadowMap;
      light.castShadow=true;
      light.shadow.mapSize.set(2048,2048);
      Object.assign(light.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:.1,far:29});
      light.shadow.normalBias=.009;
      light.shadow.bias=-.00015;
      this.actors=[];
      this.map=haloMap();
      const mat=(color,metalness,roughness,envMapIntensity=.7)=>new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity,side:T.DoubleSide});
      this.m={
        // Lift the shaded lacquer with reflected studio light, independently of stage exposure.
        ivory:mat(0xece4d5,.12,.395,.93),white:mat(0xf3f2eb,.12,.36,.92),
        silver:mat(0xadb8c3,.88,.24,1),dark:mat(0x484854,.53,.32),
        gold:mat(0xe4b36f,.85,.26,1.22),hole:mat(0x272431,.08,.72),
        string:mat(0x928373,.55,.4),
        // The organ is honed stone with brushed metal, so it sits behind the lacquered instruments.
        stone:mat(0xefebe3,0,.88,.72),brushed:mat(0xd3a765,.8,.56,.8),pewter:mat(0xb4bcc6,.62,.6,.6)
      };
      this.buildStage(mat);
      this.eye=new T.Vector2();
      this.resize();
      this.draw(0,0,0,0,.1);
    }
    buildStage(mat) {
      const g=new T.Group();
      const marble=mat(0xcdd2da,.13,.54,.5);
      const edge=mat(0xe4e9ee,.16,.42,.65);
      const metal=this.m.gold;
      this.inlay=metal.clone();
      const arc=(geo,material,x,y,z) => {
        const s=new T.Mesh(geo,material);s.position.set(x,y,z);g.add(s);return s;
      };
      const ring=(r,w,y,m)=> {
        const a=arc(new T.RingGeometry(r,r+w,192),m,0,y,0);
        a.rotation.x=-Math.PI/2;
      };
      const wall=(radius,h,y,m)=>arc(new T.CylinderGeometry(radius,radius,h,192,1,true),m,0,y+h*.5,0);
      // The podium is at the centre of three open circular terraces.
      ring(.01,11.95,0,marble);
      for (const [r,y,h] of [[7,.0,.36],[9.23,.36,.38],[11.65,.74,.14]]) {
        wall(r,h,y,edge);wall(r-.004,.018,y+h-.037,metal);
        ring(r,12-r,y+h,marble);
        ring(r+.08,.023,y+h+.002,this.inlay);
        ring(r+.15,.008,y+h+.002,this.inlay);
        ring(r-.38,.015,y+.002,metal);
        const shadow=this.shade(r,.38,y);
        this.scene.add(shadow);
      }
      for(const [r,w] of [[3.08,.04],[3.2,.012],[4.38,.015],[4.44,.034]]) ring(r,w,.003,this.inlay);
      // A graduated fan of suspended organ pipes at each side of the orchestra.
      for(const sign of [-1,1]) for(let i=0;i<18;i++) {
        const angle=sign*(.416+.029*i);
        const x=12.08*Math.sin(angle),z=-12.08*Math.cos(angle);
        const h=1.45+i*.231+Math.cos(i*.89)*.32;
        const c=(rr,hh,yy,mm)=>arc(new T.CylinderGeometry(rr,rr,hh,24),mm,x,yy+hh*.5,z);
        c(.143,h,.76,i%5===3?this.m.brushed:this.m.stone);
        c(.148,.036,h+.69,metal);
        c(.146,.035,1.24,metal);
      }
      dressStage(this,arc,ring);
      // Roll off direct sun on pale stone before sRGB conversion, preserving
      // the pattern of the risers and the contrast of the gold inlays.
      for(const material of [marble,edge,this.m.stone,this.m.ivory,this.m.white]){
        material.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
            vec3 excess=max(gl_FragColor.rgb-.60,vec3(0.));
            gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(.60))+.37*(1.-exp(-excess/.37));
            #include <tonemapping_fragment>
          `);
        };
      }
      batchModel(g);
      g.children.forEach(c=>c.receiveShadow=true);
      this.scene.add(g);
    }
    shade(r,w,y) {
      const geo=new T.RingGeometry(r-w,r,180,10);
      const colors=[];
      for(let i=0;i<geo.attributes.position.count;i++) {
        const f=(Math.floor(i/181)/10)**2;
        colors.push(.24,.27,.38,.28*f);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));
      const shadow=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
      shadow.rotation.x=-Math.PI/2;shadow.position.y=y+.005;
      return shadow;
    }
    seatPlayers(compact) {
      const place=(kind,angle,r,h,tilt,hover,turn=0) => {
        const a=angle*Math.PI/180;
        const x=r*Math.sin(a),z=-r*Math.cos(a),level=r>9.23?.74:r>7?.36:0;
        const m=this.m;
        const bowed=['violin','viola','cello','bass'].includes(kind);
        const make=()=>bowed?makeString(kind,m):kind==='harp'?makeHarp(m):kind==='timpani'?makeDrum(m):makeWind(kind,m);
        const body=make();
        const mount=new T.Group();mount.position.set(x,level+hover+h/2,z);
        mount.rotation.order='YXZ';mount.rotation.y=-a+turn;
        body.scale.setScalar(h);body.position.y=-h/2;
        if(kind==='flute'||kind==='clarinet') body.scale.x=body.scale.z=h*1.43;
        body.traverse(obj=>{if(obj.isMesh) obj.castShadow=obj.receiveShadow=true});
        mount.add(body);
        const shadow=new T.Mesh(new T.PlaneGeometry(h*(kind==='timpani'?1.78:1.15),h*.75),new T.MeshBasicMaterial({
          map:this.map,color:0x495470,transparent:true,depthWrite:false,opacity:hover<.2?.57:.41
        }));
        shadow.rotation.x=-Math.PI/2;
        shadow.position.set(x+.04,level+.013,z);
        const glow=new T.Sprite(new T.SpriteMaterial({color:0xffd27b,map:this.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
        glow.scale.set(h*1.42,h*1.72,1);glow.position.set(x,mount.position.y,z+.3);
        this.scene.add(mount,shadow,glow);
        this.actors.push({kind,mount,body,bowed,glow,shadow,tilt,y:mount.position.y,phase:Math.random()*6.28,
          power:0, height:h, index:this.actors.filter(a=>a.kind===kind).length});
      };
      if(compact){
        place('harp',-12,8.26,2.35,0,.08,.44);
        place('bass',12.7,8.3,2.57,-.12,.32,-.43);
        for(const sign of [-1,1]){
          place('horn',sign*10.6,10.8,.98,sign*.19,.58,.22);
          place('timpani',sign*3.7,10.45,1.13,0,.07);
          place('clarinet',sign*5.2,8.02,1.73,sign*.17,.25);
          place('flute',sign*2,8.43,1.59,sign*.13,.34);
        }
        place('violin',-11.3,5.61,1.64,.35,.35,.37);
        place('viola',-.4,6.12,1.55,.41,.32,.29);
        place('cello',10.9,5.86,1.96,-.18,.34,-.36);
        return;
      }
      place('harp',-34,8.2,3.46,0,.06,.48);
      place('bass',35,8.35,3.14,-.13,.19,-.1);
      place('bass',26,8.87,2.76,-.12,.14);
      for(const s of [-1,1]) {
        place('timpani',s*4,10.26,1.22,0,.04);
        place('timpani',s*11,10.56,1.07,0,.05);
        place('horn',s*19,10.48,1.15,s*.13,.66,s*.32);
        place('flute',s*4,8.18,1.63,s*.33,.28);
        place('clarinet',s*10,8.1,1.68,s*.21,.26);
        place('clarinet',s*16,8.35,1.71,s*.24,.3);
      }
      place('viola',-23,8.14,1.82,.26,.27,.13);
      place('violin',-35,5.62,1.87,.56,.34,.54);
      place('violin',-22.8,5.78,1.68,.53,.33,.34);
      place('violin',-12,6,1.54,.54,.32,.48);
      place('viola',-2.2,6.36,1.52,.43,.29,.32);
      place('cello',9.5,6.32,1.92,-.2,.31,-.47);
      place('cello',22,6.03,2.09,-.23,.32,-.42);
      place('cello',35,5.78,2.34,-.25,.36,-.57);
    }
    resize() {
      this.sky.resize();
      const ratio=innerWidth/innerHeight;
      const compact=ratio<.83;
      if(this.compact!==compact){
        this.layouts??=new Map();
        if(this.actors.length)this.layouts.set(this.compact,this.actors);
        for(const a of this.actors)this.scene.remove(a.mount,a.glow,a.shadow);
        this.actors=this.layouts.get(compact)||[];
        if(this.actors.length){
          for(const a of this.actors)this.scene.add(a.mount,a.glow,a.shadow);
        }else this.seatPlayers(compact);
        this.compact=compact;
      }
      this.camera.aspect=ratio;
      this.camera.fov=2*Math.atan(compact?Math.max(.65,.30/ratio):Math.max(.49,Math.min(.69,.78/ratio)))*180/Math.PI;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.software?Math.min(1,1440/innerWidth):Math.min(devicePixelRatio,1.85,2250/innerWidth));
      this.renderer.setSize(innerWidth,innerHeight,false);
      this.renderer.shadowMap.needsUpdate=true;
      this.invalidated=true;
    }
    setPerformanceMode(active){
      this.performing=active;
      if(!active)this.focus=null;
    }
    beat(info){
      this.nextBeat=info;
    }
    scoreLight(time,dt,energy,events){
      const m=this.music;
      if(this.nextBeat&&time>=this.nextBeat.at){
        this.played=this.nextBeat;this.nextBeat=null;
        if(this.played.modulated)this.turnTime=this.played.at;
      }
      const info=this.played;
      const active=this.performing&&info;
      const age=active?time-info.at:Infinity;
      const atEnd=!!(active&&info.ending&&info.beat===1&&info.at===this.finalChord);
      const section=active?(info.ending?'ending':info.section):null;
      const solo=active&&info.solo;
      const amount={opening:.13,develop:.34,tension:.62,tutti:.92,release:.07,ending:.7}[section]||0;
      const rise=active?Math.min(1,amount*.68+.20*energy+.12*(info.drive||0)):0;
      const peak=section==='tutti'||(atEnd&&age<1.45);
      const hush=solo?.72:section==='release'||(atEnd&&age>1.55)?.95:section==='tension'?.28:0;
      const mix=1-Math.exp(-dt*(m.reduced?1.15:2.6));
      m.rise+=(rise-m.rise)*mix;
      m.peak+=(Number(peak)-m.peak)*mix;
      m.hush+=(hush-m.hush)*mix;
      const turnAge=time-(this.turnTime??-100);
      m.turn=active&&!m.reduced&&turnAge>=0?(1-Math.exp(-turnAge*4))*Math.exp(-turnAge*.47):0;
      const pulse=(age,rate)=>age>=0&&age<2?(1-Math.exp(-age*43))*Math.exp(-age*rate):0;
      const beat=active?pulse(age,5)*(info.beat===1?1:.56):0;
      const drum=events.findLast(n=>n.name==='timpani'&&n.at<=time);
      const note=events.findLast(n=>n.melody&&n.at<=time);
      m.hit=active&&!m.reduced?Math.min(1,Math.max(beat,drum?pulse(time-drum.at,4.2)*1.18:0,
          note?pulse(time-note.at,6)*note.velocity:0)*(1.08+.27*m.peak)):0;
      this.inlay.emissive.setRGB(1,.57,.18);
      this.inlay.emissiveIntensity=(m.reduced?.35:1)*(.045*m.rise+.16*m.peak+.04*m.hit);
    }
    spotlight(actor,preview=false){
      if(!actor.beam){
        const cone=new T.CylinderGeometry(.06,actor.height*.61,7,48,12,true);
        const colors=[];
        const uv=cone.getAttribute('uv');
        for(let i=0;i<uv.count;i++){
          const y=uv.getY(i);
          colors.push(1,.85,.48,.13*(1-y)*Math.min(1,y*6));
        }
        cone.setAttribute('color',new T.Float32BufferAttribute(colors,4));
        const beam=new T.Mesh(cone,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
        beam.material.onBeforeCompile=s=>{
          s.vertexShader='varying float facing;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n facing=abs(dot(normalize(normalMatrix*normal),normalize(mvPosition.xyz)));');
          s.fragmentShader='varying float facing;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.a*=smoothstep(.0,.94,facing);');
        };
        actor.shadow.add(beam);
        beam.rotation.x=Math.PI/2;beam.position.set(-.59,0,3.45);
        beam.rotation.order='ZXY';beam.rotation.z=0;beam.rotation.y=-.17;
        actor.beam=beam;
      }
      if(!preview){
        this.focus=actor;this.until=this.audioTime+(['timpani','harp'].includes(actor.kind)?1.35:4.5);
      }
    }
    harpPosition(actor,x,y){
      const screen=new T.Vector3(2*x/innerWidth-1,1-2*y/innerHeight,.5).unproject(this.camera);
      const origin=actor.body.worldToLocal(this.camera.position.clone());
      const dir=actor.body.worldToLocal(screen).sub(origin);
      const cursor=origin.x-dir.x*origin.z/dir.z;
      const wires=actor.body.userData.harp.strings;
      const fraction=(cursor-wires[0].bottom.x)/(wires.at(-1).bottom.x-wires[0].bottom.x);
      return Math.max(0,Math.min(1,fraction));
    }
    pick(x,y){
      const point=new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight);
      const ray=new T.Raycaster();ray.setFromCamera(point,this.camera);
      let selected=null,best=Infinity;
      for(const a of this.actors){
        const hit=ray.intersectObject(a.body,true)[0];
        if(hit && hit.distance<best){selected=a;best=hit.distance}
      }
      if(selected)return selected;
      for(const a of this.actors){
        const p=a.mount.position.clone().project(this.camera);
        const dx=(p.x-point.x)*innerWidth*.5,dy=(p.y-point.y)*innerHeight*.5;
        const h=a.height*innerHeight/this.camera.position.distanceTo(a.mount.position)/Math.tan(this.camera.fov*Math.PI/360)*.5;
        const w=['flute','clarinet'].includes(a.kind)?15:a.bowed?h*.2:h*.42;
        const d=Math.hypot(dx/Math.max(15,w),dy/(h*.51));
        if(d<1 && d<best){selected=a;best=d}
      }
      return selected;
    }
    draw(t,x,y,energy,dt,audioTime=0,events=[]) {
      const cam=this.camera;
      this.scoreLight(audioTime,dt,energy,events);
      const m=this.music;
      if(this.software){
        x=y=energy=0;
        if(t-(this.lastPaint??0)>(this.sky.style>=3?.33:2)){
          this.lastPaint=t;this.invalidated=true;
        }
        if(this.sky.style!==this.lastStyle){
          this.sky.last=-10;this.invalidated=true;this.lastStyle=this.sky.style;
        }
      }
      if(this.sky.style<3 || !window.winterScene)this.sky.update(t);
      const {mood,dusk}=this.sky.uniforms;
      this.light.intensity=2.04-.05*dusk.value-.82*mood.value;
      this.ambient.intensity=.54-.12*mood.value;
      this.light.color.setRGB(1-.44*mood.value,.92-.23*dusk.value-.22*mood.value,.79-.41*dusk.value+.21*mood.value);
      this.rim.color.setRGB(.77-.45*mood.value,.87-.48*mood.value,1);
      const narrow=Math.max(0,1-cam.aspect/1.17);
      // The hand controls the orchestra across the full stage. Only the
      // camera's parallax is attenuated, in both portrait and landscape.
      const follow=m.reduced?0:.32;
      this.eye.lerp(new T.Vector2(x*follow,y*follow),1-Math.exp(-dt*2.55));
      this.energy=(this.energy||0)+(energy-(this.energy||0))*(1-Math.exp(-dt*2));
      cam.position.set(this.eye.x*.58,3.85+this.eye.y*.27,narrow*10+1.12-this.energy*.25*follow);
      cam.lookAt(-this.eye.x*.32,1.83+narrow*2.5-this.eye.y*.16,-8);
      if(this.compact){
        cam.position.set(this.eye.x*.46,5.2+this.eye.y*.2,-.68);
        cam.lookAt(-this.eye.x*.21,2.14-this.eye.y*.11,-8);
      }
      const step=Math.max(0,audioTime-(this.audioTime||0));
      this.audioTime=audioTime;
      for(const a of this.actors) {
        let last=null,next=null;
        for(const n of events){
          if(n.name!==a.kind)continue;
          if(n.name==='violin'){
            if(!this.compact && (n.desk!=null?a.index!==n.desk:n.part===1&&a.index!==2))continue;
          }else if(n.desk!=null&&n.desk%(this.compact?2:4)!==a.index)continue;
          if(n.at<=audioTime){if(!last||last.at<=n.at)last=n}
          else if(!next||n.at<next.at)next=n;
        }
        const state={dt:step,time:audioTime,age:last?audioTime-last.at:999,
          duration:last?.duration||0,midi:last?.midi||60,velocity:last?.velocity||0,hit:last?.hit||0,upcoming:next};
        const animate=a.bowed?window.animateString:a.kind==='harp'?window.animateHarp:a.kind==='timpani'?window.animateDrum:window.animateWind;
        // A quick glissando can place multiple strings inside one display frame.
        if(a.kind==='harp'){
          for(const note of events)if(note.name==='harp'&&note!==last&&note.at>audioTime-step&&note.at<=audioTime){
            animate(a.body,{...note,time:audioTime,age:audioTime-note.at,upcoming:next});
          }
        }
        animate?.(a.body,state);
        // Never move a rigid assembly abruptly at note-on. Only the contact points articulate.
        const target=state.age<state.duration?state.velocity:0;
        a.power+=(target-a.power)*(1-Math.exp(-dt*(target>a.power?16:6)));
        const swing=Math.sin(t*.96+a.phase);
        const fixed=a.kind==='timpani'||a.kind==='harp';
        a.mount.rotation.x=(fixed?0:-.24+.016*swing)+(this.bow||0)*(fixed?.035:.23);
        a.mount.rotation.z=a.tilt+(fixed?0:.016*swing);
        a.mount.position.y=a.y+(fixed?0:.021*swing)-(this.bow||0)*(fixed?.02:.105);
        const active=this.focus===a&&audioTime<this.until;
        const soloist=this.performing&&m.hush>.25&&this.played?.lead===a.kind&&
          (this.played.solo?this.focus===a:a.index===0);
        const light=active?1:soloist?m.hush*.85:0;
        a.focus=(a.focus||0)+(light-(a.focus||0))*(1-Math.exp(-dt*6));
        if(!m.reduced&&!this.software){
          a.mount.position.z=(a.homeZ??=a.mount.position.z)+a.focus*.22;
          a.mount.position.y+=a.focus*.055;
        }
        if(a.beam)a.beam.material.opacity=a.focus*.19;
        a.glow.material.opacity=Math.min(.115,a.power*(.067+m.peak*.018)+a.focus*.045+(this.bow||0)*.04);
      }
      this.animateDetails(t,cam);
      this.cueLamps(audioTime,events);
      window.winterScene?.(this,this.sky.style>=3,t,audioTime,events);
      this.rim.intensity=1.03+.2*m.rise+.23*m.peak+.1*m.turn;
      this.light.intensity*=1+.035*m.rise+.03*m.peak-.13*m.hush;
      this.ambient.intensity*=1-.15*m.hush;
      this.rim.color.r+=.17*m.turn+.06*m.peak;
      this.rim.color.g+=.08*m.rise;
      if(this.chamber){
        if(this.invalidated)this.chamber.prepare(this.scene,cam,this.actors,this.renderer);
        this.chamber.draw();
      }else this.renderer.render(this.scene,cam);
      this.invalidated=false;
    }
  }
  window.Stage=Stage;
})();
