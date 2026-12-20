// Projection pass for software WebGL. Cache the stationary meshes, then use
// the same animated 3D transforms and dynamic string vertices as the GPU path.
(() => {
  const T=THREE;
  class Chamber{
    constructor(renderer){
      this.layer=document.createElement('canvas');
      this.layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      renderer.domElement.after(this.layer);
      this.g=this.layer.getContext('2d');
    }
    prepare(scene,cam,actors,r){
      for(const a of actors){
        const d=a.body.userData;
        for(const node of [d.bow,...(d.mallets||[])])if(node)node.visible=false;
        a.shadow.visible=true;
        if(a.beam)a.beam.visible=false;
        a.glow.visible=false;
        a.live=a.body.children.find(c=>c.isMesh&&c.geometry.attributes.position.usage===T.DynamicDrawUsage);
      }
      this.layer.width=innerWidth;this.layer.height=innerHeight;
      r.render(scene,cam);this.cam=cam;
      this.order=[...actors].sort((a,b)=>a.mount.position.z-b.mount.position.z);
    }
    p(node,x,y,z){
      const v=new T.Vector3(x,y,z).applyMatrix4(node.matrixWorld).project(this.cam);
      return [(1+v.x)*innerWidth*.5,(1-v.y)*innerHeight*.5];
    }
    line(color,w,...points){
      const g=this.g;
      g.strokeStyle=color;g.lineWidth=w;
      g.beginPath();for(const p of points)g.lineTo(...p);g.stroke();
    }
    draw(){
      const g=this.g;g.clearRect(0,0,innerWidth,innerHeight);g.lineCap='round';
      for(const a of this.order){
        const {bow,mallets,harp}=a.body.userData;
        a.body.updateWorldMatrix(true,true);
        const at=(...p)=>this.p(a.body,...p);
        const h=Math.hypot(...at(0,1,0).map((x,i)=>x-at(0,0,0)[i]));
        if(a.power>.03||a.focus>.03){
          const p=at(0,.38,0);
          const halo=g.createRadialGradient(...p,0,...p,h*.62);
          halo.addColorStop(0,'rgba(255,209,114,'+Math.min(.14,a.power*.10+a.focus*.066)+')');
          halo.addColorStop(1,'rgba(255,215,116,0)');
          g.fillStyle=halo;g.fillRect(p[0]-h,p[1]-h,h*2,h*2);
        }
        if((bow||harp)&&a.live){
          const {position,color}=a.live.geometry.attributes;
          const steps=harp?13:33,sides=harp?5:6;
          for(let i=0;i<position.count;i+=steps*sides){
            if(harp?!harp.strings[i/(steps*sides)].active:color.getX(i+6*13)<.97)continue;
            const path=[];
            for(let j=0;j<steps;j++){
              const k=i+j*sides;
              path.push(at(position.getX(k),position.getY(k),position.getZ(k)));
            }
            this.line('#ffcb64',1.6,...path);
          }
        }
        if(bow){
          const f=bow.userData.length;
          const b=(x,z)=>this.p(bow,f*x,0,z);
          this.line('#635342',Math.max(1,h*.011),b(-.5,.038),b(.05,.022),b(.5,.032),b(.5,0));
          this.line('#ead19b',1,b(-.42,0),b(.5,0));
          this.line('#363542',Math.max(2,h*.029),b(-.46,.019),b(-.39,.019));
        }
        if(mallets)for(const m of mallets){
          const tip=this.p(m,0,0,.538);
          this.line('#877359',Math.max(1,h*.025),this.p(m,0,0,-.06),tip);
          g.beginPath();g.arc(...tip,Math.max(2,.053*h),0,Math.PI*2);g.fillStyle='#f6eddb';g.fill();
          g.strokeStyle='#b9b4ac';g.lineWidth=1;g.stroke();
        }
      }
    }
  }
  window.Chamber=Chamber;
})();
