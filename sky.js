// Analytic sky and volumetric cloud banks. All lengths within the cloud layer
// are relative to the stage's apparent height. No photographed inputs.
(() => {
  const T=THREE;
  const vertexShader=`
    varying vec2 coord;
    void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }
  `;
  const fragmentShader=`
    precision highp float;
    varying vec2 coord;
    uniform float time,aspect,dusk,mood,rise,peak,hush,turn;
    uniform vec3 sunDir;
    const vec3 pearl=vec3(1.,.918,.816);
    const vec3 sunlit=vec3(1.,.703,.397);
    const vec3 extinction=vec3(.165,.353,.684);
    float sat(float a){return clamp(a,0.,1.);}
    float hash13(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.zyx+31.32);
      return fract((p.x+p.y)*p.z);
    }
    vec4 hash4(vec3 i,float z){
      vec4 x=fract((i.x+vec4(0.,1.,0.,1.))*.1031);
      vec4 y=fract((i.y+vec4(0.,0.,1.,1.))*.1031);
      float w=fract((i.z+z)*.1031);
      vec4 d=x*(w+31.32)+y*(y+31.32)+w*(x+31.32);
      return fract((x+y+2.*d)*(w+d));
    }
    float noise(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec4 a=mix(hash4(i,0.),hash4(i,1.),f.z);
      vec2 b=mix(a.xz,a.yw,f.x);
      return mix(b.x,b.y,f.y);
    }
    // Wavelength-dependent scattering through a longer optical path at the
    // horizon. Broad forward scattering diffuses the sunlight from upper left.
    vec3 atmosphere(vec2 uv,vec3 view){
      float elevation=.075+(1.55+.34*rise)*max(0.,uv.y-.398);
      float path=1.42/elevation;
      vec3 trans=exp(-extinction*path);
      float c=clamp(dot(view,sunDir),0.,1.);
      vec3 blue=(1.-trans)*vec3(1.28,1.29,1.26)*(.947+.053*c*c);
      blue=vec3(blue.r,.116+blue.g*.75,.624+blue.b*.315);
      float haze=exp(-5.7*max(0.,uv.y-.435));
      blue=mix(blue,vec3(.912,.956,1.),haze*.58);
      float g=.76;
      float scatter=(1.-g*g)/pow(max(1.+g*g-2.*g*c,.002),1.5);
      vec3 day=mix(blue,pearl,min(.95,.016*scatter+.098*pow(c,7.)));
      day+=(.125+.085*peak)*sunlit*pow(c,125.);
      day=mix(day,vec3(.99,.86,.72),(.13*rise+.18*turn)*pow(c,4.));
      day=mix(day,vec3(.82,.91,1.),.21*hush);
      float h=smoothstep(.37,1.1,uv.y);
      vec3 amber=mix(vec3(1.,.902,.696),vec3(.83,.418,.342),h);
      vec3 night=mix(vec3(.38,.378,.614),vec3(.009,.024,.076),h);
      amber=mix(amber,vec3(1.,.734,.453),.18*rise+.27*turn);
      night+=vec3(.091,.059,.14)*(rise+.7*turn)*(1.-.68*h);
      vec2 orb=vec2((uv.x-.293)*aspect,uv.y-.888-.015*rise);
      float r=length(orb),disc=1.-smoothstep(.036,.039,r);
      float crescent=disc*smoothstep(.036,.039,length(orb+vec2(.015,-.009)));
      float wide=smoothstep(.93,1.31,aspect);
      amber+=wide*vec3(1.,.8,.416)*(.85*disc+.39*exp(-r*6.));
      night+=wide*vec3(.92,.94,1.)*(crescent+.27*exp(-r*15.));
      vec2 grids=uv*vec2(aspect,1.)*61.;
      float seed=hash13(vec3(floor(grids),8.));
      float star=step(.90,seed)*max(0.,1.-length(fract(grids)-fract(seed*vec2(108.5,831.2)))*11.);
      night+=star*(.36+.26*sin(1.64*time+238.*seed)+.25*rise);
      return mix(mix(day,amber,dusk),night,mood);
    }
    float join(float a,float b,float w){
      float k=max(0.,w-abs(a-b));
      return min(a,b)-k*k*.25/w;
    }
    float dome(vec3 p,vec3 ctr,float r){return length(p-ctr)-r;}
    float bank(vec3 p){
      // Back-lit towers behind a row of lower, nearer cloud turrets.
      float side=step(0.,p.x);
      p.x=abs(p.x)+side*.014;
      p.y+=side*.034;
      float d=dome(p,vec3(.883,.635,.47),.236);
      d=join(d,dome(p,vec3(.762,.721,.51),.114),.031);
      d=join(d,dome(p,vec3(.69,.624,.469),.13),.016);
      d=join(d,dome(p,vec3(.70,.705,.41),.088),.013);
      d=join(d,dome(p,vec3(.78,.635,.358),.132),.008);
      d=join(d,dome(p,vec3(.64,.642,.326),.094),.024);
      d=join(d,dome(p,vec3(.57,.523,.49),.164),.026);
      d=join(d,dome(p,vec3(.494,.523,.432),.089),.01);
      d=join(d,dome(p,vec3(.441,.468,.449),.116),.012);
      d=join(d,dome(p,vec3(.443,.522,.34),.073),.015);
      d=join(d,dome(p,vec3(.318,.365,.54),.147),.045);
      d=join(d,dome(p,vec3(.84,.458,.218),.238),.031);
      d=join(d,dome(p,vec3(.713,.563,.293),.139),.018);
      d=join(d,dome(p,vec3(.611,.496,.231),.086),.021);
      d=join(d,dome(p,vec3(.536,.432,.259),.128),.026);
      d=join(d,dome(p,vec3(.421,.384,.169),.094),.024);
      return join(d,dome(p,vec3(.05,.129,.502),.301),.054);
    }
    const mat3 rot=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
    float densityField(vec3 p){
      float d=bank(p);
      if(d>.091)return d;
      vec3 q=p*13.8+vec3(23.-time*.045,47.2-time*.019,4.7);
      float e=noise(q)-.5;
      q=rot*q*2.09;
      e+=.485*(noise(q)-.5);
      q=rot*q*2.13;
      e+=.247*(noise(q)-.5);
      q=rot*q*2.03;
      e+=.141*(noise(q)-.5);
      q=rot*q*2.06;
      e+=.087*(noise(q)-.5);
      e+=.047*(noise(rot*q*2.01)-.5);
      return d-e*.071;
    }
    vec3 cumulus(vec2 xy,vec3 sky,float jitter){
      if(xy.y>.98 || xy.y<.30 || xy.y>.48+abs(xy.x)*.78)return sky;
      vec3 sum=vec3(0.);
      float through=1., z=-.04;
      vec3 L=normalize(mix(vec3(sunDir.x*.57,sunDir.y*1.84,1.),vec3(-.58,.48,.75),dusk));
      float forward=exp(-length(xy-vec2(-.769,.862))*3.6)*(1.-mood);
      vec3 ambient=mix(vec3(.57,.643,.805),vec3(.60,.421,.449),dusk);
      ambient=mix(ambient,vec3(.087,.098,.212),mood);
      vec3 light=mix(vec3(.395,.311,.173),vec3(.601,.422,.278),dusk);
      light=mix(light,vec3(.24,.26,.3),mood);
      light*=1.+.16*rise+.08*peak;
      ambient+=vec3(.032,.018,.009)*(turn+.55*peak);
      for(int i=0;i<62;i++){
        vec3 p=vec3(xy,z);
        float d=densityField(p);
        if(d>.011){
          z+=max(.004,(d-.008)*(d>.091?.44:.33));
        }else{
          float stepSize=.005+jitter*.0028;
          float a=1.-exp(-169.*stepSize*smoothstep(-.005,.017,-d));
          float nearD=densityField(p+L*.012);
          float farD=densityField(p+L*.061);
          float cover=clamp(-nearD*48.+.24,0.,1.2)+clamp(-farD*16.+.24,0.,.96);
          float lit=exp(-cover*1.47);
          float facing=sat(.53+(nearD-d)*36.);
          float edge=exp(-max(0.,-d)*118.);
          vec3 color=ambient*(.936+.093*facing)+light*(lit*(.44+.39*facing+.32*edge)+.096*facing);
          color+=sunlit*forward*(.17+.34*edge)*(.46+.6*lit);
          color=mix(color,sky,.11*smoothstep(.04,.7,z));
          sum+=through*a*color;through*=1.-a;
          z+=stepSize;
        }
        if(through<.012||z>.8)break;
      }
      return sum+through*sky;
    }
    void main(){
      vec2 uv=coord;
      float portrait=1.-smoothstep(.45,1.25,aspect);
      float lon=uv.x-.5;
      // Sample a narrower part of each cloud on tall screens; this keeps
      // billows round without squeezing the concert out of the middle.
      float narrow=lon*.84+sign(lon)*.24*smoothstep(.055,.31,abs(lon));
      vec2 plane=vec2(mix(lon*1.87,narrow,portrait),uv.y);
      vec3 view=normalize(vec3(plane.x,uv.y-.426,1.));
      vec3 sky=atmosphere(uv,view);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      // Lift the shoulders behind the pipes and leave a valley below the score.
      // The banks rise over a phrase, never at the rate of individual notes.
      float side=abs(plane.x);
      float shoulder=smoothstep(.06,.46,side);
      plane.y-=.043+(.073+.075*portrait)*shoulder-.109*smoothstep(.48,.87,side)
        +(.048*rise+.021*peak-.024*hush)*(.32+.68*shoulder);
      plane.y=.43+(plane.y-.43)*(1.+.66*portrait);
      plane.x+=.013*sin(.135*time)+.011*rise;
      vec3 col=cumulus(plane,sky,grain);
      col=mix(sky,col,smoothstep(.30,.47,plane.y));
      // Narrow gaps in the sunward bank cast widening shafts through haze.
      float slope=(uv.x-.04)/(1.34-uv.y);
      float beam=noise(vec3(14.*slope,.08*time,17.))
          +.31*noise(vec3(45.*slope,time*.051,2.));
      float air=smoothstep(.27,.75,uv.y)*(1.-smoothstep(.26,.94,uv.x));
      col+=mix(vec3(1.,.89,.65),vec3(.43,.53,1.),mood)*air
          *smoothstep(.38,1.18,beam)*(.026+.056*rise+.049*peak+.034*turn);
      // Roll off the top end before the sky pass clamps it to white.
      vec3 highlights=max(col-.76,vec3(0.));
      col=min(col,vec3(.76))+.237*(1.-exp(-highlights/.237));
      col+=.005*(grain-.5);
      gl_FragColor=vec4(col,1.);
    }
  `;
  class Sky {
    constructor(renderer,scene,software) {
      this.renderer=renderer;
      this.software=software;
      this.sky=new T.Scene();
      this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
      this.uniforms={
        sunDir:{value:new T.Vector3(-.778,.461,1).normalize()},
        time:{value:0},aspect:{value:1},dusk:{value:0},mood:{value:0},
        rise:{value:0},peak:{value:0},hush:{value:0},turn:{value:0}
      };
      this.sky.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        vertexShader,fragmentShader,uniforms:this.uniforms,depthTest:false,depthWrite:false
      })));
      // The cloud volume changes much more slowly than a bow stroke. Keep the
      // last GPU frame between sky passes so audio and animation retain priority.
      this.pass=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
      scene.background=this.pass.texture;
      this.style=0;this.last=-10;
      this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    resize(){
      const scale=Math.min(1.35,(this.software?800:1840)/innerWidth,(this.software?620:1200)/innerHeight);
      this.pass.setSize(Math.max(1,Math.round(innerWidth*scale)),Math.max(1,Math.round(innerHeight*scale)));
      this.uniforms.aspect.value=innerWidth/innerHeight;
      this.last=-10;
    }
    update(t){
      if(t-this.last<(this.software?2:.092))return;
      const u=this.uniforms;
      const ease=this.software?1:1-Math.exp(-1.85*(t-this.last));
      const m=this.music||{};
      const reduced=this.reduced||m.reduced;
      const drift=1-Math.exp(-(t-this.last)*(reduced?.65:1.65));
      for(const key of ['rise','peak','hush','turn']){
        u[key].value+=((m[key]||0)*(reduced?.3:1)-u[key].value)*drift;
      }
      u.time.value=reduced?0:t;
      u.dusk.value+=((this.style===1?1:0)-u.dusk.value)*ease;
      u.mood.value+=((this.style===2?1:0)-u.mood.value)*ease;
      this.last=t;
      this.renderer.setRenderTarget(this.pass);
      this.renderer.render(this.sky,this.camera);
      this.renderer.setRenderTarget(null);
    }
  }
  window.Sky=Sky;
})();
