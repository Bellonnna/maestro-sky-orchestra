// Snow concert. All geometry is in stage space, except for the sky dome.
(() => {
  'use strict';
  const T=THREE, tau=2*Math.PI;
  const {sin,cos,max,min}=Math;
  const rgb=c=>new T.Color(c);
  const mix=(a,b,k)=>a.clone().lerp(b,k);
  const polar=(a,r,y)=>[sin(a)*r,y,cos(a)*r];
  function seed(n){
    return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  }
  function meshData(){
    const pos=[],col=[];
    return {
      face(a,b,c,m,n=m,p=m){
        pos.push(...a,...b,...c);
        col.push(m.r,m.g,m.b,n.r,n.g,n.b,p.r,p.g,p.b);
      },
      finish(parent){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
        const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
        parent.add(new T.Mesh(geo,mat));
      }
    };
  }
  // Blue hour, with a pale ribbon of aurora and a warm glow in the valley.
  function night(uniforms){
    const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,
      vertexShader:`
        varying vec2 p;
        void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader:`
        varying vec2 p;
        uniform float time,aspect,flow,activity,tintShift;
        float hash(vec2 q){
          vec3 n=fract(q.xyx*vec3(.1031,.1030,.0973));
          n+=dot(n,n.yzx+33.33);
          return fract((n.x+n.y)*n.z);
        }
        // One continuous current carries both the broad arch and the finer
        // folds. The two sheets travel at different speeds and heights.
        vec3 aurora(vec2 pos,float t,float layer){
          float x=pos.x;
          float phi=layer*3.4;
          float tide=.5+.5*sin(.126*t+phi+.65*sin(.042*t));
          float pleats=smoothstep(.18,.94,tide);
          float sweep=.5+.5*cos(.088*t+.7+phi);
          float u=x+.040*sin(7.*x-.25*t+phi)+.017*pleats*sin(21.*x+.29*t+phi);
          float ridge=.748+.068*layer+.082*sin(6.25*u-.23*t+phi)
            +.041*sweep*sin(12.2*u+.163*t-phi)
            +pleats*(.031*sin(18.3*u-.336*t+phi)+.010*cos(33.*u-.22*t));
          float crest=.5+.5*sin(10.*u+phi-.32*t);
          float above=pos.y-ridge;
          float q=x+(.24*x-.08)*above+.018*sin(8.*x+.13*t)
            +.006*pleats*cos(27.*x-.21*t+phi);
          float rays=.72+.16*sin(172.*q-.46*t)+.092*cos(328.*q+.32*t)
            +.048*sin(591.*q-.28*t);
          float span=.075+.078*crest+.051*sweep+.032*activity;
          float fringe=exp(-abs(above)*mix(55.,95.,pleats));
          float curtain=exp(-max(above,0.)/span)*smoothstep(-.026,.018,above);
          float violet=.5+.5*sin(.096*t+phi+3.8*u);
          vec3 green=mix(vec3(.056,.81,.46),vec3(.048,.54,.82),
            clamp(.085+.55*layer+.39*sweep+.38*tintShift,0.,1.));
          vec3 high=mix(vec3(.14,.39,.66),vec3(.58,.22,.72),violet);
          vec3 tint=mix(green,high,smoothstep(.006,.178,above));
          float fold=.5+.5*sin(15.*u-.30*t+phi+1.25*sin(22.*u+.16*t));
          float beams=mix(.85,rays,.32+.68*pleats);
          return (tint*curtain*beams+green*.27*fringe)
            *(.47+.53*fold)*(.53+.18*activity+.12*crest);
        }
        void main(){
          float x=p.x-.5, h=p.y;
          float air=pow(clamp((1.02-h)*1.89,0.,1.),1.55);
          vec3 c=mix(vec3(.024,.062,.16),vec3(.246,.456,.68),air);
          float fog=exp(-abs(h-.543)*14.);
          c+=fog*vec3(.58,.29,.13)*(.8+.2*cos(x*12.));
          if(h>.51){
            float side=smoothstep(.055,.264+.105*(1.-smoothstep(.5,1.28,aspect)),abs(x));
            float aperture=.15+.85*side;
            vec2 pos=vec2(x*clamp(.58+.26*aspect,.72,1.32),h);
            vec3 curtains=aurora(pos,flow,0.);
            curtains+=(.41+.24*cos(flow*.117))*aurora(pos,flow*.71,1.);
            c+=curtains/(1.+.49*curtains)*aperture*smoothstep(.51,.65,h);
          }
          vec2 tile=p*vec2(aspect,1.)*41.;
          vec2 cell=floor(tile);
          float k=hash(cell);
          vec2 d=fract(tile)-(.17+.66*fract(vec2(k*735.,k*357.)));
          float star=exp(-dot(d,d)*(210.+1200.*k))*(.72+.28*sin(k*92.+time));
          c+=vec3(.77,.86,1.)*step(k,.35)*star;
          c+=(hash(gl_FragCoord.xy)-.5)*.011;
          gl_FragColor=vec4(c,1.);
        }
      `
    }));
    sky.frustumCulled=false;sky.renderOrder=-200;
    return sky;
  }

  // One draw call per garland, including the tiny incandescent cores and bloom.
  function sparkles(root,particles,uniforms,fall=false){
    const geo=new T.BufferGeometry();
    const data=new T.InterleavedBuffer(new Float32Array(particles),6);
    geo.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
    geo.setAttribute('info',new T.InterleavedBufferAttribute(data,3,3));
    const points=new T.Points(geo,new T.ShaderMaterial({
      uniforms,defines:{SNOW:Number(fall)},transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec3 info;
        uniform float time,height,pulse,rise,peak,hush,drift,reduced;
        varying vec2 strength;
        void main(){
          vec3 p=position;
          float r=info.x,seed=info.y;
          #if SNOW == 1
            p.y=mod(p.y-drift*(.26+.35*seed),10.);
            p.x+=.26*sin(drift*.86+seed*371.)+.49*sin(drift*.41+seed*163.);
            float density=.68+.23*rise+.22*peak-.22*hush;
            strength=vec2(info.z*smoothstep(.3,1.7,p.y)*(.8+.2*cos(time*2.+seed*200.))
                         *smoothstep(seed-.18,seed+.08,density),0.);
          #else
            r*=length(modelMatrix[0].xyz);
            float twinkle=sin(time*1.66+seed*63.);
            float wave=.5+.5*sin(3.4*p.y-time*2.4);
            float lift=.70+.18*rise+.18*peak-.22*hush;
            float lit=lift+(1.-reduced)*(.12*twinkle+.10*wave+pulse*(.10+.31*wave));
            strength=vec2(info.z*lit,seed);
          #endif
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(r*height*projectionMatrix[1][1]/max(-mv.z,1.),1.8,180.);
        }
      `,
      fragmentShader:`
        varying vec2 strength;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          float r2=dot(p,p);
          #if SNOW == 1
            gl_FragColor=vec4(.85,.94,1.,strength.x*exp(-3.8*r2));
          #else
            vec3 tint=mix(vec3(1.,.40,.10),vec3(1.,.78,.43),strength.y);
            vec3 c=tint*(.28*exp(-4.*r2)+.55*exp(-31.*r2));
            c+=vec3(1.,.93,.77)*1.75*exp(-178.*r2);
            gl_FragColor=vec4(c,strength.x);
          #endif
        }
      `
    }));
    points.frustumCulled=false;
    root.add(points);
  }

  function fir(root,seedValue,uniforms,halo){
    const rand=seed(seedValue), boughs=meshData(), bulbs=[];
    const ornaments=new T.Group();
    const sphere=new T.SphereGeometry(1,12,9);
    const cap=new T.CylinderGeometry(.24,.31,.27,7);
    const paints=[0xc91426,0x940d25,0xffc05e,0xffe7b4].map((color,i)=>
      new T.MeshStandardMaterial({color,roughness:i===3?.26:.155,metalness:i===2?.7:.38,envMapIntensity:1.42,fog:false}));
    const pine=rgb(0x041b22),leaf=rgb(0x1a5546),sage=rgb(0x4d937e);
    const ice=rgb(0xf4fbff),blue=rgb(0x759cc4),silver=rgb(0xc6e2f0);
    // A branch has a drooping underside, paired sprays of needles and an
    // upswept tip. Snow settles only on the tops of the outer sprays.
    const radius=h=>.025+1.31*Math.pow(max(0,(4.65-h)/4.4),.84);
    for(let i=0;i<19;i++){
      const h=.22+i*.235;
      const r=radius(h);
      const n=6+Math.floor(7*r);
      for(let j=0;j<n;j++){
        const w=tau/n,a=tau*(j/n+i*.382)+w*(rand()-.5)*.22;
        const R=r*(.91+.16*rand()),y=h+.17*rand();
        const shade=mix(pine,leaf,rand()*.24);
        const hub=polar(a,.012,min(4.67,h+.43*r+.46));
        boughs.face(hub,polar(a-w*.69,R*.79,y),polar(a+w*.69,R*.79,y),shade);
        const snow=rand()>.48,glaze=rand()*.55;
        const heightScale=min(1,(4.61-y)/.66);
        for(let s=-4;s<=4;s++){
          const f=1-Math.abs(s)*.18;
          const ang=a+w*(s*.145+.05*rand());
          const edge=R*(.70+.34*f)*(.93+.10*rand());
          const up=.055+f*(.18+rand()*.14);
          const fall=(1-f)*(.09+.10*r);
          const pt=(k,bend=0,dy=0)=>polar(a+(ang-a)*k+w*bend,edge*(.44+.56*k),
            y+heightScale*(up*(1-k)**2+(.14+.09*r)*(1-k)-fall*k+dy));
          const tip=pt(1.04,0,.036+rand()*.085);
          const start=pt(0);
          const light=mix(leaf,sage,.1+rand()*.46);
          const fringe=mix(light,silver,.14+.25*rand());
          const snowy=snow&&rand()>.24;
          const ridge=snowy?mix(silver,ice,glaze+rand()*.38):light;
          const m=pt(.73,0,.057);
          for(const sign of [-1,1]){
            const l=pt(.71,sign*.21,-.06);
            boughs.face(start,l,m,pine,shade,light);
            boughs.face(m,l,tip,light,shade,fringe);
            for(let k=0;k<2;k++){
              const t=.46+.21*k;
              const side=sign*(.20-.055*k);
              const end=pt(t+.25+.15*rand(),side,-.04+rand()*.095);
              boughs.face(pt(t,0,.066),end,pt(t+.24,0,.045),light,fringe,shade);
            }
            if(snowy){
              const drift=pt(.77,.122*sign,.031);
              const crest=pt(.68,0,.099);
              boughs.face(pt(.49,0,.069),crest,drift,blue,ridge,silver);
              boughs.face(crest,drift,tip,ridge,blue,ridge);
            }
          }
        }
      }
    }
    // Festooned gold lamé, with a string of individually lit pearls below.
    const light=rgb(0xffdf97),amber=rgb(0x895228),high=rgb(0xffefd1);
    const spiral=(h,dy=0)=>{
      const a=h*8.5;
      return polar(a,radius(h)*1.02,h+.081*sin(4*a)+dy);
    };
    let prev,dist=0;
    for(let i=0;i<=720;i++){
      const h=.40+i/720*4.16;
      const band=.027+.016*cos(h*39);
      const p=spiral(h),q=spiral(h,band);
      if(prev){
        const tint=mix(light,high,.5+.5*sin(h*71));
        boughs.face(prev.p,prev.q,q,amber,tint,tint);
        boughs.face(prev.p,q,p,amber,tint,amber);
        dist+=Math.hypot(...p.map((v,k)=>v-prev.p[k]));
        if(dist>.126){
          bulbs.push(...spiral(h,-.018),.145+.067*rand(),rand(),1.04);
          dist=0;
        }
      }
      prev={p,q};
    }
    const drop=new T.OctahedronGeometry(1,1);
    const rim=new T.TorusGeometry(1,.038,4,12);
    for(let i=0;i<67;i++){
      const h=.32+3.92*(1-Math.sqrt((i+.5)/67));
      const a=i*2.3999, r=radius(h);
      const pendant=i%6===2;
      const size=(.056+.047*rand())*min(1,.66+r*.65);
      const xyz=polar(a,r*.988,h+.063*rand());
      const ball=new T.Mesh(pendant?drop:sphere,paints[pendant?2:Math.floor(rand()*4)]);
      const ry=size*(pendant?1.87:1);
      ball.position.set(...xyz);ball.scale.set(size,ry,size);
      const hook=new T.Mesh(cap,paints[2]);
      hook.position.copy(ball.position);hook.position.y+=ry;hook.scale.setScalar(size);
      ornaments.add(ball,hook);
      if(i%3===0){
        const trim=new T.Mesh(rim,paints[2]);
        trim.position.copy(ball.position);trim.rotation.x=Math.PI*.46;trim.scale.setScalar(size);
        ornaments.add(trim);
      }
      const point=polar(a,r*.94,xyz[1]+ry+.055);
      const pin=polar(a,r*.988,xyz[1]+ry);
      boughs.face(point,pin,[pin[0]+.011,pin[1],pin[2]],light);
      for(let j=0;j<2;j++)bulbs.push(...polar(a+rand(),r*.98,h+.25*rand()),.093+.08*rand(),rand(),.59);
    }
    // Folded velvet bows with a fine golden piping on their upper edge.
    const wine=rgb(0x65091e),red=rgb(0xe11e32),rouge=rgb(0xa80720);
    for(let i=0;i<5;i++){
      const h=1.1+i*.71;
      const a=(i%2?-.83:.63)+.22*sin(i*5+seedValue);
      const s=min(1,radius(h)*1.54);
      const pt=(x,y,z)=>[sin(a)*(radius(h)*1.055+z*s)+cos(a)*x*s,h+y*s,
        cos(a)*(radius(h)*1.055+z*s)-sin(a)*x*s];
      const knot=pt(0,0,.054);
      for(const k of [-1,1]){
        const lo=pt(.147*k,-.048,.01),hi=pt(.137*k,.092,.008);
        const mid=pt(.159*k,.034,.051);
        boughs.face(knot,lo,mid,wine,rouge,red);
        boughs.face(knot,mid,hi,rouge,red,wine);
        boughs.face(knot,hi,pt(.132*k,.082,.02),light);
        const end=pt(.112*k,-.185,.016),fold=pt(.042*k,-.124,.064);
        boughs.face(knot,pt(.073*k,-.031,.023),fold,red,wine,rouge);
        boughs.face(fold,pt(.073*k,-.031,.023),end,red,rouge,wine);
        boughs.face(fold,end,pt(.038*k,-.177,.032),rouge,wine,red);
      }
      const clasp=new T.Mesh(sphere,paints[2]);
      clasp.position.set(...pt(0,0,.068));clasp.scale.setScalar(.034*s);ornaments.add(clasp);
    }
    // Velvet gift boxes with crossed satin ribbon and folded bows.
    const box=new T.BoxGeometry(), loop=new T.TorusGeometry(.074,.014,4,14);
    const gift=(x,z,s,angle,color)=>{
      const group=new T.Group();group.position.set(x,0,z);
      group.scale.setScalar(s);group.rotation.y=angle;ornaments.add(group);
      const lid=(w,h,d,y,m)=>{
        const part=new T.Mesh(box,m);part.scale.set(w,h,d);part.position.y=y;group.add(part);
      };
      lid(.46,.37,.44,.185,paints[color]);lid(.48,.093,.46,.354,paints[color]);
      lid(.076,.405,.473,.203,paints[2]);lid(.489,.405,.074,.203,paints[2]);
      for(const sign of [-1,1]){
        const ribbon=new T.Mesh(loop,paints[2]);
        ribbon.scale.y=.54;ribbon.rotation.z=sign*.48;
        ribbon.position.set(.067*sign,.442,0);group.add(ribbon);
      }
    };
    gift(-.54,1.03,.94,.18,0);gift(-.11,1.23,.77,-.23,3);
    gift(.41,1.18,1.17,-.41,1);gift(.82,.94,.72,.12,0);
    batchModel(ornaments);root.add(ornaments);
    const ground=new T.Mesh(new T.PlaneGeometry(4.6,4.6),new T.MeshBasicMaterial({
      map:halo,color:0x172d46,transparent:true,opacity:.82,depthWrite:false
    }));
    ground.rotation.x=-Math.PI/2;ground.position.y=.011;root.add(ground);
    const contact=ground.clone();
    contact.scale.set(.72,.32,1);contact.position.set(.02,.015,1.18);
    root.add(contact);
    const star=[0,4.81,.10];
    const point=(i,scale=1)=>{
      const r=(i%2?.126:.305)*scale;
      return [r*sin(i*tau/10),4.81+r*cos(i*tau/10),.018];
    };
    const facets=[0xffc466,0xfff7c8,0xf8a532,0xffe69a].map(rgb);
    for(let i=0;i<10;i++){
      const p=point(i,.88),q=point(i+1,.88);
      boughs.face(star,p,q,rgb(0xfff8d4),facets[i%4],facets[i%4]);
      boughs.face(p,q,point(i),light,amber,light);
      boughs.face(q,point(i+1),point(i),amber,high,high);
    }
    boughs.finish(root);
    bulbs.push(0,4.81,.15,.98,.22,.70,0,4.81,.15,.50,.80,.71);
    sparkles(root,bulbs,uniforms);
  }

  // A silver fir forest in receding planes. The lower branches fade into mist.
  function valley(root,uniforms){
    const rand=seed(701), trees=meshData(),windows=[];
    for(let i=0;i<3;i++){
      const z=-38+i*8;
      const shadow=rgb([0x727dac,0x445d85,0x193452][i]);
      const mist=rgb([0xb6b9d4,0x93abc9,0x6086b0][i]);
      for(let j=-48;j<=48;j++){
        const x=(j+rand())*(-z)*.017;
        const hill=.12*Math.abs(x/z)+.012*sin(.65*x+i);
        const top=1.7+(.05-.014*i+rand()*.047+hill)*(-z);
        const radius=.24+rand()*.27;
        const tint=mix(shadow,mist,.06+.25*rand());
        for(let k=0;k<16;k++){
          const y=top-k*.23,w=(.14+rand()*.4+k*.104)*radius;
          for(const sign of [-1,1]){
            const color=mix(tint,mist,rand()*.16);
            trees.face([x,y,z],[x+sign*w,y-.35-rand()*.3,z],[x,y-.62,z],color,tint,tint);
          }
        }
        if(i===2)windows.push(x,2.43+.79*rand()+hill*8,z+.5,.14+.26*rand(),rand(),.87);
      }
    }
    trees.finish(root);
    sparkles(root,windows,uniforms);
  }
  function build(stage){
    const uniforms={time:{value:0},height:{value:1},aspect:{value:1},pulse:{value:0},
      rise:{value:0},peak:{value:0},hush:{value:0},reduced:{value:0},drift:{value:0},
      flow:{value:0},activity:{value:0},tintShift:{value:0}};
    const root=new T.Group(),forest=new T.Group();
    const trees=[new T.Group(),new T.Group()];
    root.add(night(uniforms),forest,...trees);
    valley(forest,uniforms);
    trees.forEach((tree,i)=>fir(tree,193+i*89,uniforms,stage.map));
    const flakes=[],rand=seed(650);
    for(let i=0;i<1320;i++){
      flakes.push(24*rand()-12,10*rand(),-2-16*rand(),.013+.036*rand(),rand(),.3+.53*rand());
    }
    sparkles(root,flakes,uniforms,true);
    return {root,forest,trees,uniforms};
  }
  window.winterScene=(stage,enabled,t,audioTime,events)=>{
    const {scene,camera,light,rim,ambient}=stage;
    if(!enabled&&!stage.winter)return;
    const state=stage.winter??=build(stage);
    const {root,trees,forest,uniforms}=state;
    if(enabled!==!!root.parent){
      stage.invalidated=true;
      if(enabled){
        scene.add(root);
        state.backdrop=scene.background;scene.background=null;
        state.fog=scene.fog;scene.fog=new T.FogExp2(0x5279ac,.023);
      }else{
        scene.remove(root);
        scene.background=state.backdrop;scene.fog=state.fog;
      }
    }
    if(!enabled)return;
    light.color.setRGB(1,.76,.53);light.intensity=1.62;
    rim.color.setRGB(.32,.60,1);ambient.intensity=.42;
    const aspect=camera.aspect, compact=stage.compact;
    if(state.aspect!==aspect){
      state.aspect=aspect;
      const fov=Math.tan(camera.fov*Math.PI/360);
      const dy=compact?5.2:3.85, narrow=max(0,1-aspect/1.17);
      const z=compact?-.68:1.12+10*narrow;
      const slope=(dy-(compact?2.14:1.83+2.5*narrow))/(z+8);
      const rise=fov*.65;
      // Solve the intersection with the middle of the outer stone terrace.
      // This keeps the gifts on solid ground even on a panoramic display.
      const k=min(.71,(compact?.74:.593)*aspect*fov);
      const radius=compact?11.56:11.18;
      const depth=(Math.sqrt((1+k*k)*radius*radius-k*k*z*z)-z*k*k)/(1+k*k);
      const dz=depth+z, scale=((rise-slope)*dz/(1+rise*slope)+dy-.74)/4.81;
      for(let i=0;i<2;i++){
        trees[i].position.set((i?-1:1)*k*dz,.74,-depth);
        trees[i].scale.setScalar(scale);
      }
      forest.position.y=dy+(fov*.086-slope)*(z+28)-4.3;
    }
    uniforms.aspect.value=aspect;
    const music=stage.music||{};
    const reduced=!!(stage.sky.reduced||music.reduced);
    uniforms.reduced.value=Number(reduced);
    uniforms.time.value=reduced?0:t;
    uniforms.rise.value=music.rise??0;
    uniforms.peak.value=music.peak??0;
    uniforms.hush.value=music.hush??0;
    uniforms.height.value=stage.renderer.domElement.height;
    const note=events.findLast(n=>n.melody&&n.at<=audioTime);
    const melody=note?Math.exp(-4*(audioTime-note.at)):0;
    uniforms.pulse.value=reduced?0:max(music.hit??0,melody*.75);
    // Integrate speed so tempo and dynamics never teleport individual flakes.
    const dt=min(.1,max(0,t-(state.last??t)));
    state.last=t;
    if(!reduced){
      uniforms.drift.value+=dt*(.75+.37*uniforms.rise.value+
        .65*uniforms.peak.value-.35*uniforms.hush.value+.25*uniforms.pulse.value);
      // The sky follows phrases, never the attack envelope of individual
      // notes. Integrating the rate preserves phase across tempo changes.
      const energy=max(0,min(1,.7*uniforms.rise.value+.4*uniforms.peak.value-.25*uniforms.hush.value));
      uniforms.activity.value+=(energy-uniforms.activity.value)*(1-Math.exp(-dt/3.4));
      uniforms.tintShift.value+=((music.turn??0)-uniforms.tintShift.value)*(1-Math.exp(-dt/2.8));
      uniforms.flow.value+=dt*(.78+.34*uniforms.activity.value)*(stage.software?.38:1);
    }
  };
})();
