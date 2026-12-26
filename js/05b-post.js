/* =====================================================================
   05b-post.js  –  Nachbearbeitung: Leuchten, Tempo-Unschärfe, Farbkurve
   und die Schneespur hinter dem Brett.
   Ist beides aus, wird direkt auf den Bildschirm gezeichnet (schnellster Weg).
   ===================================================================== */
{
const T=THREE,U=Game.U;
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
class Post {
  /** @param {THREE.WebGLRenderer} r */
  constructor(r){ this.r=r; this.q=new T.Mesh(new T.PlaneGeometry(2,2)); this.q.frustumCulled=false; this.s=new T.Scene();this.s.add(this.q); this.c=new T.Camera(); const M=(f,u)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
    this.bright=M('varying vec2 v;uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);c+=min(texture2D(t,v+o*p).rgb,vec3(9.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.15,2.6,l),1.);}',{t:{value:null},p:{value:new T.Vector2()}});
    this.blur=M('varying vec2 v;uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316;c+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}',{t:{value:null},p:{value:new T.Vector2()}});
    this.comp=M(`varying vec2 v;uniform sampler2D t,b0,b1,b2;uniform float bloom,blur,expo;
      vec3 fit(vec3 x){vec3 a=x*(x+.0245786)-.000090537;vec3 b=x*(.983729*x+.4329510)+.238081;return a/b;}
      vec3 aces(vec3 c){const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c*=expo/.6;return clamp(O*fit(I*c),0.,1.);}
      void main(){vec2 d=v-vec2(.5,.47);float r=dot(d,d);vec3 c=texture2D(t,v).rgb;if(blur>.002){float k=blur*smoothstep(.02,.3,r);float w=1.;for(int i=1;i<8;i++){c+=texture2D(t,v-d*k*float(i)/8.).rgb;w+=1.;}c/=w;}
      c+=bloom*(texture2D(b0,v).rgb*.55+texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.6);c=aces(c);c*=1.-r*.42;c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.07);
      gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);}`,{t:{value:null},b0:{value:null},b1:{value:null},b2:{value:null},bloom:{value:.5},blur:{value:0},expo:{value:.9}});
    this.on=false; }
  /** Größe und Schalter setzen */
  set(w,h,bloom,blur){ this.on=bloom||blur; this.useBloom=bloom;this.useBlur=blur; for(const x of this.rt||[])x.dispose(); this.rt=null; if(!this.on)return; const o={type:T.HalfFloatType,depthBuffer:false}; this.main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4}); this.lv=[4,8,20].map(k=>[0,1].map(()=>new T.WebGLRenderTarget(Math.max(2,w/k|0),Math.max(2,h/k|0),o))); this.rt=[this.main,...this.lv.flat()]; }
  _pass(m,to){ this.q.material=m; this.r.setRenderTarget(to); this.r.render(this.s,this.c); }
  /** @param {number} speed 0..1 für die Unschärfe @param {number} exposure */
  render(scene,cam,speed,exposure){ const r=this.r; if(!this.on){ r.setRenderTarget(null); r.render(scene,cam); return; } r.setRenderTarget(this.main); r.render(scene,cam); const auto=r.shadowMap.autoUpdate; r.shadowMap.autoUpdate=false; if(this.useBloom){ let src=this.main; for(const [a,b] of this.lv){ this.bright.uniforms.t.value=src.texture; this.bright.uniforms.p.value.set(.7/a.width,.7/a.height); if(src===this.main) this._pass(this.bright,a); else { this.blur.uniforms.t.value=src.texture; this.blur.uniforms.p.value.set(0,0); this._pass(this.blur,a); } for(let i=0;i<2;i++){ this.blur.uniforms.t.value=a.texture;this.blur.uniforms.p.value.set((1+i)/a.width,0);this._pass(this.blur,b); this.blur.uniforms.t.value=b.texture;this.blur.uniforms.p.value.set(0,(1+i)/a.height);this._pass(this.blur,a); } src=a; } }
    const u=this.comp.uniforms; u.t.value=this.main.texture; this.lv.forEach((l,i)=>{u['b'+i].value=l[0].texture;}); u.bloom.value=this.useBloom?.5:0; u.blur.value=this.useBlur?speed*.09:0; u.expo.value=exposure; this._pass(this.comp,null); r.shadowMap.autoUpdate=auto; }
}
Game.Post=Post;
/** Spur im Schnee: Ringpuffer aus kurzen Streifen */
class SnowTrack {
  constructor(scene,n=520){ this.n=n;this.i=0;this.last=null; const g=new T.BufferGeometry(); this.p=new Float32Array(n*12);this.c=new Float32Array(n*16); g.setAttribute('position',new T.BufferAttribute(this.p,3));g.setAttribute('color',new T.BufferAttribute(this.c,4)); const I=[]; for(let i=0;i<n;i++){ const k=i*4; I.push(k,k+1,k+2,k+1,k+3,k+2); } g.setIndex(I); this.m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})); this.m.frustumCulled=false; scene.add(this.m); }
  reset(){ this.last=null; this.c.fill(0); this.m.geometry.attributes.color.needsUpdate=true; }
  /** @param {Game.Player} p @param {number} night */
  update(p,on,night){ this.m.visible=on; if(!on)return; if(p.state!=='ground'){ this.last=null; return; } const w=.2+Math.abs(p.steer)*.22,rx=Math.cos(p.head)*w,rz=Math.sin(p.head)*w,y=p.pos.y+.045,sl=p.normal,q=[p.pos.x-rx,y+sl.x*rx/ sl.y,p.pos.z-rz,p.pos.x+rx,y-sl.x*rx/sl.y,p.pos.z+rz]; if(this.last){ const dx=p.pos.x-this.lx,dz=p.pos.z-this.lz; if(dx*dx+dz*dz<.6)return; const k=this.i*12; this.p.set(this.last,k);this.p.set(q,k+6); const b=1-night*.92; for(let j=0;j<4;j++)this.c.set([.10*b,.17*b,.34*b,.36],this.i*16+j*4); this.i=(this.i+1)%this.n; const a=this.m.geometry.attributes; a.position.needsUpdate=a.color.needsUpdate=true; } this.last=q;this.lx=p.pos.x;this.lz=p.pos.z; }
}
Game.SnowTrack=SnowTrack;
}
