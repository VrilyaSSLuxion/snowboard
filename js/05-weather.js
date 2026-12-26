/* =====================================================================
   05-weather.js  –  Himmel, Licht, Nebel, Schneefall
   Überblendet weich zwischen den Datensätzen in Game.WEATHER.
   ===================================================================== */
{
const T=THREE,U=Game.U,E=Game.env;
class Weather {
  /** @param {THREE.Scene} scene @param {THREE.Texture} pano 360-Grad-Bergpanorama */
  constructor(scene,pano,flakes=2600){ this.scene=scene; this.mode='auto'; this.cur=this._parse(Game.WEATHER.klar); this.name='klar';
    scene.fog=new T.Fog('#fff',50,2000); this.sun=new T.DirectionalLight('#fff',3); this.hemi=new T.HemisphereLight('#fff','#888',1.5); scene.add(this.sun,this.sun.target,this.hemi);
    this.sun.castShadow=true; Object.assign(this.sun.shadow.camera,{left:-55,right:55,top:75,bottom:-45,near:1,far:320}); this.sun.shadow.mapSize.set(2048,2048); this.sun.shadow.bias=-.0005; this.sun.shadow.normalBias=.08;
    pano.wrapS=T.RepeatWrapping; pano.minFilter=T.LinearFilter; pano.generateMipmaps=false;
    this.u={map:{value:pano},fogC:{value:new T.Color()},tint:{value:new T.Color()},b:{value:1},f:{value:0},night:E.uNight,aur:{value:0},tm:E.uTime,sun:{value:E.sunDir}};
    this.dome=new T.Mesh(new T.SphereGeometry(3000,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,uniforms:this.u,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 p;uniform sampler2D map;uniform vec3 fogC,tint,sun;uniform float b,f,night,aur,tm;float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
      void main(){vec3 n=normalize(p);vec2 uv=vec2(.5+atan(n.x,-n.z)/6.28318,.5+asin(n.y)/3.14159);vec3 c=textureLod(map,uv,0.).rgb*b*tint;
      c=mix(c,c*vec3(.45,.6,1.1),night*.7);
      if(night>.2&&n.y>.16){vec2 g=uv*vec2(520.,260.);vec2 i=floor(g);float r=h(i);vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;c+=night*step(.985,r)*smoothstep(.16,.0,length(o))*(.4+r*.8)*smoothstep(.16,.4,n.y);}
      /* Mond */ vec3 md=normalize(vec3(.42,.34,-.84));float ms=dot(n,md);float disc=smoothstep(.99935,.99955,ms);c+=night*(1.-aur)*(vec3(1.,.97,.88)*disc*(1.7-.5*h(floor(n.xy*140.)))+vec3(.35,.45,.7)*pow(max(0.,ms),220.)*.8);
      /* Polarlicht */ if(aur>.01&&n.y>.05){float a=atan(n.x,-n.z);float s=0.;for(int i=0;i<3;i++){float fi=float(i);float w=.32+fi*.13+.07*sin(a*3.+tm*.12+fi*2.)+.04*sin(a*9.-tm*.2+fi);float q=(n.y-w)*9.;s+=exp(-q*q*(q<0.?6.:.55))*(.55+.45*sin(a*42.+sin(a*7.+tm*.3)*4.+fi*3.));}c+=aur*s*mix(vec3(.12,.95,.55),vec3(.45,.25,.95),smoothstep(.3,.75,n.y))*.6;}
      float k=smoothstep(.30+f*.75,-.10+f*.35,n.y);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogC,max(k*clamp(.35+f*1.2,0.,1.),f)); /* Nebel erst nach der Tonwertkurve, genau wie bei allen anderen Materialien */
      }`})); this.dome.renderOrder=-10; this.dome.frustumCulled=false; scene.add(this.dome);
    /* Schneeflocken: laufen in einem Würfel um die Kamera um */
    const n=flakes,p=new Float32Array(n*3),r=U.rng(3); for(let i=0;i<n*3;i++)p[i]=r(); const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(p,3));
    this.fu={off:{value:new T.Vector3()},cam:{value:new T.Vector3()},vel:{value:new T.Vector3()},amt:{value:0},col:{value:new T.Color('#fff')},hh:{value:700},map:{value:U.glow()}};
    this.fl=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:this.fu,vertexShader:`uniform vec3 off,cam;uniform float amt,hh;varying float a;void main(){vec3 B=vec3(46.,34.,46.);vec3 w=mod(position*B+off-cam,B)-B*.5;a=step(fract(position.x*91.7),amt)*smoothstep(23.,14.,length(w));vec4 m=viewMatrix*vec4(cam+w,1.);gl_PointSize=(.055+.06*fract(position.y*37.))*hh/max(.6,-m.z);gl_Position=projectionMatrix*m;}`,
      fragmentShader:'uniform sampler2D map;uniform vec3 col;varying float a;void main(){float t=texture2D(map,gl_PointCoord).a*a;if(t<.02)discard;gl_FragColor=vec4(col,t*.9);\n#include <colorspace_fragment>\n}'})); this.fl.frustumCulled=false; scene.add(this.fl); this.wind=2; }
  _parse(w){ const o={}; for(const k in w) o[k]=(typeof w[k]==='string'&&w[k][0]==='#')?new T.Color(w[k]):w[k]; return o; }
  /** Zielwetter für die Stelle d */
  target(d){ if(this.mode!=='auto') return this.mode; let n='klar'; for(const [a,k] of Game.AUTO_WEATHER) if(d>=a) n=k; return n; }
  /** @param {number} dt @param {THREE.Vector3} cam @param {THREE.Vector3} focus @param {number} d @param {boolean} snap sofort umschalten */
  update(dt,cam,focus,d,snap=false,treeMat=null,inCave=0){ this.name=this.target(d); const W=this._parse(Game.WEATHER[this.name]),k=snap?1:1-Math.exp(-dt*.55),c=this.cur; for(const q in W){ if(W[q].isColor) c[q].lerp(W[q],k); else if(typeof W[q]==='number') c[q]+=(W[q]-c[q])*k; }
    E.uNight.value=c.night; E.uSpark.value=(1-c.night)*(c.sunI>1.4?1:.25); this.sun.color.copy(c.sun); this.sun.intensity=c.sunI; this.hemi.color.copy(c.sky); this.hemi.groundColor.copy(c.gnd); this.hemi.intensity=c.hemi;
    const F=this.scene.fog; F.color.copy(c.fogC); const vw=this.view||1,ff=Math.min(c.fog,2800*vw); F.near=ff*.06; F.far=ff; this.u.aur.value=c.aurora; this.u.fogC.value.copy(c.fogC); if(!this.post)this.u.fogC.value.convertLinearToSRGB(); this.u.tint.value.copy(c.tint); this.u.b.value=c.pano*1.02; this.u.f.value=U.clamp(1-(ff-200)/1300,0,1);
    this.dome.position.copy(cam); const s=E.sunDir; this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(s,150);
    this.wind=c.wind; const o=this.fu.off.value; o.x+=dt*c.wind*.9; o.y-=dt*(2.2+c.wind*.12); o.z+=dt*c.wind*.3; this.fu.cam.value.copy(cam); this.fu.amt.value=c.snow*Math.min(1,this.part||1); this.fu.col.value.set('#fff').multiplyScalar(1-c.night*.35);
    if(treeMat){ const b=(.55+c.sunI*.14)*(1-c.night*.82); treeMat.color.copy(c.tint).multiplyScalar(b); } }
}
Game.Weather=Weather;
}
