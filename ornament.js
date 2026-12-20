// Architectural details are sized in stage units. The brasswork is batched
// with the stage, while the two repeating inlays use their own cylindrical UVs.
(() => {
  const T=THREE, tau=Math.PI*2;
  function textile(w,h,paint,n=1){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    paint(canvas.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(canvas);
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=T.RepeatWrapping;tex.repeat.x=n;tex.anisotropy=8;
    return tex;
  }
  function stroke(c,d,col,width,fill){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke(p)}
  }
  const star='M0 -39 Q3 -6 28 0 Q3 6 0 39 Q-3 6 -28 0 Q-3 -6 0 -39Z';
  const leaf='M0 0Q-23 -24 0 -60 Q23 -24 0 0Z';
  function trim(c,w,h){
    const g=c.createLinearGradient(0,0,0,h);
    for(const [f,v] of [[0,'#80756e'],[.09,'#ced2dc'],[.25,'#fcf8ee'],[.8,'#fffbf1'],[1,'#c0bdbe']])g.addColorStop(f,v);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#cf9d56';for(const y of [19,107])c.fillRect(0,y,w,2);
    c.translate(256,64);
    stroke(c,'M-256 0H-135 Q-90 0 -57 -18L0 -44L57 -18 Q90 0 135 0 H256 M-135 0Q-90 0 -57 18L0 44L57 18 Q90 0 135 0','#bb8c4b',2);
    stroke(c,star,null,0,'#b88942');
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      stroke(c,'M190 0l12 -8 12 8-12 8Z',null,0,'#b88942');
      stroke(c,'M42 0Q80 -3 96 -24Q70 -20 42 0M42 0Q80 3 96 24Q70 20 42 0',null,0,'#c89b54');
      c.restore();
    }
  }
  function rays(c,w,h){
    c.fillStyle='#f6f3ef';c.fillRect(0,0,w,h);
    c.fillStyle='#e7ebf5';c.fillRect(0,0,w*.5,h);
    for(const x of [0,256,512]){
      c.save();c.translate(x,0);
      const ink='#c19858';
      stroke(c,'M0 2V121L15 143L0 168L-15 143L0 121M0 168V512',ink,1.4);
      c.translate(0,143);c.scale(.23,.32);
      stroke(c,star,null,0,ink);
      c.restore();
    }
    for(const x of [128,384]){
      c.save();c.translate(x,370);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        stroke(c,'M0 -242 Q14 -76 88 0 Q28 -43 0 -85',null,0,'#e7ce9f');
        stroke(c,'M0 -122 Q12 -49 54 -9 Q24 -26 0 -57',null,0,'#f6f1ef');
        stroke(c,'M0 -242 Q-2 -40 121 25 M0 -36 Q-1 0 99 37','#b8975e',1.7);
        c.restore();
      }
      c.scale(.56,1.86);stroke(c,leaf,'#c09b61',2.4,'#f3e5ce');c.restore();
    }
    for(const y of [16,23,435,489,498]){
      c.fillStyle='#c4954a';c.fillRect(0,y,w,y===435?5:2);
    }
  }
  // Suspended astrolabes are a second depth plane, separate from the sky.
  function mobiles(stage){
    const objects=new T.Group(),spinners=[];
    const metal=stage.m.gold.clone();
    metal.transparent=true;
    metal.depthWrite=false;
    metal.onBeforeCompile=s=>{
      s.vertexShader='varying float fromTop;\n'+s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n fromTop=0.5-0.5*gl_Position.y/gl_Position.w;');
      s.fragmentShader='varying float fromTop;\n'+s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a*=smoothstep(.102,.16,fromTop);');
    };
    const jewel=new T.MeshStandardMaterial({color:0xffeca6,roughness:.1,metalness:.32,emissive:0xf8bd68,emissiveIntensity:.42,flatShading:true});
    const draw=(p,g,m,x,y,z)=>{
      const obj=new T.Mesh(g,m);obj.position.set(x,y,z);p.add(obj);return obj;
    };
    for(const sign of [1,-1]){
      for(const [x,y,size] of [[5.52,4.43,.95],[4.93,4.97,.5],[6.23,4.75,.46]]){
        const mount=new T.Group();mount.position.set(sign*x,y,-9.25);
        mount.scale.setScalar(size);
        mount.userData.rest=y;
        objects.add(mount);
        draw(mount,new T.CylinderGeometry(.006,.006,6,5),metal,0,3.22,0);
        for(const h of [.29,.42,.68,1.22,1.28,2.2]){
          const bead=draw(mount,new T.OctahedronGeometry(.033),metal,0,h,0);
          bead.scale.y=1.7;
        }
        draw(mount,new T.TorusGeometry(.217,.009,6,52),metal,0,0,0);
        draw(mount,new T.TorusGeometry(.181,.006,5,44),metal,0,0,0).rotation.z=.18;
        const halo=draw(mount,new T.TorusGeometry(.243,.009,5,48),metal,0,0,0);
        halo.rotation.x=1.22;halo.rotation.y=sign*.24;
        const gem=draw(mount,new T.OctahedronGeometry(.083),jewel,0,0,0);
        gem.scale.y=1.88;
        draw(mount,new T.OctahedronGeometry(.041),metal,0,-.272,0).scale.y=2;
        batchModel(mount);
        spinners.push(mount);
        const glow=new T.Sprite(new T.SpriteMaterial({map:stage.map,color:0xffcc5c,opacity:.62,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
        glow.scale.set(.52,.52,.52);glow.position.z=.092;mount.add(glow);
      }
    }
    stage.scene.add(objects);
    stage.animateDetails=(t,cam)=>{
      objects.visible=stage.sky.style<3&&cam.aspect>1.16&&cam.aspect<2.14&&innerHeight>605;
      for(const gem of spinners){
        gem.rotation.y=.28*Math.sin(t*.5+gem.position.x)+gem.position.x*.05;
        gem.position.y=gem.userData.rest-Math.max(0,.515-Math.tan(cam.fov*Math.PI/360))*6;
      }
    };
  }
  function run(stage,arc,ring){
    mobiles(stage);
    const m=stage.m;
    const gold=m.gold;
    const light=new T.MeshBasicMaterial({color:0xfff3cc});
    const champagne=new T.MeshStandardMaterial({color:0xf2d397,roughness:.3,metalness:.68});
    const porcelain=new T.MeshStandardMaterial({color:0xf8f8fb,metalness:.19,roughness:.29});
    const trimTex=textile(512,128,trim,38);
    const facing=new T.MeshStandardMaterial({map:trimTex,metalness:.11,roughness:.47,side:T.BackSide,emissive:0x4c473d,emissiveIntensity:.49});
    const polar=(r,a,y)=>[r*Math.sin(a),y,-r*Math.cos(a)];
    const cylinder=(rad,h,material,at,sides=16)=>arc(new T.CylinderGeometry(rad,rad,h,sides),material,...at);
    const rim=(r,y,thickness,material)=>{const obj=arc(new T.TorusGeometry(r,thickness,6,160),material,0,y,0);obj.rotation.x=Math.PI/2};
    // Pearl stone risers with gold pinstripes and a cast miniature cornice.
    for(const [r,y,h] of [[7,0,.36],[9.23,.36,.38]]){
      const fascia=new T.Mesh(new T.CylinderGeometry(r-.016,r-.016,h-.08,192,1,true),facing);
      fascia.position.y=y+h*.5-.004;stage.scene.add(fascia);
      for(const [rr,yy,d,mat] of [[-.01,.033,.021,gold],[-.018,h-.033,.022,champagne],[-.018,h-.012,.013,porcelain],[-.04,h-.036,.008,light]])rim(r+rr,y+yy,d,mat);
      ring(r-.88,.013,y+.006,champagne);
      ring(r-.83,.008,y+.006,gold);
    }
    // Radiating marquetry follows the podium, with a fine border of bay leaves.
    const geo=new T.RingGeometry(3.15,6.51,240,1);
    const uv=geo.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,12*(i%241)/240,i<241?0:1);
    const pav=new T.Mesh(geo,new T.MeshStandardMaterial({map:textile(512,512,rays),color:0xd4d7df,roughness:.38,metalness:.15}));
    pav.receiveShadow=true;pav.rotation.x=-Math.PI/2;pav.position.y=.004;
    stage.scene.add(pav);
    for(let i=-14;i<=14;i++){
      const axis=i*.0677;
      for(const s of [-1,1]){
        const leaf=arc(new T.OctahedronGeometry(1),champagne,...polar(4.545,axis+s*.012,.008));
        leaf.scale.set(.098,.005,.023);leaf.rotation.y=-axis+s*.45;
      }
      arc(new T.SphereGeometry(.019,6,4),gold,...polar(4.54,axis,.011));
    }
    // Pipe mouths, upper and lower lips, stops, crown rings, and a second rank.
    const pipeBox=(r,theta,h,w,l,d,mat)=>{
      const box=arc(new T.BoxGeometry(w,l,d),mat,...polar(r,theta,h));
      box.rotation.y=-theta;return box;
    };
    for(const sign of [-1,1])for(let i=0;i<18;i++){
      const a=sign*(.416+.029*i),h=1.45+i*.231+Math.cos(i*.89)*.32;
      const top=.76+h, mouth=1.47+.053*i;
      const cut=i%5===3?m.dark:m.pewter;
      pipeBox(11.935,a,mouth,.154,.102,.028,cut);
      pipeBox(11.92,a,mouth+.065,.159,.028,.022,champagne);
      pipeBox(11.925,a,mouth-.058,.166,.029,.037,gold);
      const crest=pipeBox(11.94,a,mouth+.182,.058,.058,.02,gold);crest.rotation.z=Math.PI/4;
      for(const [off,rad,l,mat] of [[0,.158,.035,champagne],[-.112,.149,.014,gold],[-.19,.144,.018,champagne]]){
        cylinder(rad,l,mat,polar(12.08,a,top+off));
      }
      const len=h*.73;
      cylinder(.074,len,m.pewter,polar(12.37,a+.014,.77+len/2));
      cylinder(.083,.027,gold,polar(12.37,a+.014,.77+len));
    }
    // A low curved brass balustrade and warm lamps at the rear of the stage.
    for(const [height,rad,material] of [[1.16,.015,gold],[1.205,.021,champagne],[.93,.022,gold]])rim(11.94,height,rad,material);
    const lamps=[];
    for(let i=-12;i<=12;i++){
      const a=i*.0337;
      cylinder(.018,.29,champagne,polar(11.94,a,1.06),8);
      if(i%3!==0)continue;
      cylinder(.048,.28,gold,polar(11.94,a,1.06),10);
      for(const y of [.946,1.192])cylinder(.085,.042,champagne,polar(11.94,a,y));
      const globe=arc(new T.SphereGeometry(.067,10,8),light,...polar(11.94,a,1.297));
      globe.scale.y=1.36;
      cylinder(.04,.022,gold,polar(11.94,a,1.379));
      const lamp=new T.Sprite(new T.SpriteMaterial({color:0xffc77a,map:stage.map,opacity:.45,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
      lamp.scale.setScalar(.84);lamp.position.set(...polar(11.85,a,1.30));stage.scene.add(lamp);
      lamps.push(lamp);
    }
    // Lights behind the drum line briefly catch the leading pitch.
    stage.cueLamps=(time,notes)=>{
      const lead=notes.findLast(n=>n.melody&&n.at<=time);
      const elapsed=lead?time-lead.at:99;
      const center=lead?Math.max(0,Math.min(8,(lead.midi-53)/3.4)):4;
      const envelope=(1-Math.exp(-elapsed*19))*Math.exp(-elapsed*2.9);
      lamps.forEach((lamp,i)=>{
        const k=envelope*Math.exp(-.42*(i-center)**2);
        const {peak,hit,hush}=stage.music;
        lamp.scale.setScalar(.72+.85*k+.28*peak+.08*hit);
        lamp.material.opacity=.24+.29*k+.14*peak+.04*hit-.1*hush;
      });
    };
  }
  window.dressStage=run;
})();
