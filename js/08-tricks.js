/* =====================================================================
   08-tricks.js  –  Punkte, Kombos, Über-Modus, Power-ups, Lawine, Partikel
   ===================================================================== */
{
const T=THREE,U=Game.U,V=U.V;
const GRABS=['Indy','Method','Nosegrab','Stalefish'];
const UBERS=['Über-Propeller','Über-Kreisel','Über-Kopfbalance','Über-Jongleur'];
const GRIND={rail:'Rail-Grind',ice:'Eis-Grind',log:'Baumstamm-Grind',cable:'Lichterkabel-Grind',roof:'Dachfirst-Grind',balcony:'Balkon-Grind',kante:'Dachkanten-Grind',edge:'Geländer-Grind'};
/** Zählt Tricks und verwaltet Kombo und Über-Anzeige. */
class Tricks {
  constructor(pl,ui){ this.p=pl;this.ui=ui;this.reset(); }
  reset(){ this.score=0;this.combo=[];this.comboPts=0;this.mult=0;this.timer=0;this.uber=0;this.uberT=0;this.x2=0;this.grabT=[0,0,0,0];this.ub=[0,0,0,0];this.grind=0;this.glide=0;this.best=0;this.tricks=0;this.p.uberOn=false;this.p.lastSpin=this.p.lastFlip=0;this.ui.combo(this); }
  /** Trick zur Kombo legen. @param {string} name @param {number} pts @param {boolean} count erhöht den Multiplikator */
  add(name,pts,count=true){ this.combo.push(name); this.comboPts+=Math.round(pts); if(count)this.mult++; this.timer=2.6; this.tricks++; this.ui.combo(this); }
  /** Direkte Punkte ohne Kombo */
  give(pts){ this.score+=Math.round(pts*(this.x2>0?2:1)); }
  onAirEnd(info){ const p=this.p,a=[]; const spin=Math.round(Math.abs(p.lastSpin||0)/Math.PI)*180,fl=Math.round((p.lastFlip||0)/(2*Math.PI)); let pts=0;
    if(fl){ const n=Math.abs(fl),w=fl>0?'Backflip':'Frontflip'; a.push((n>1?['','','Doppelter ','Dreifacher ','Vierfacher '][n]||n+'x ':'')+w); pts+=600*n*n; }
    if(spin>=180){ a.push(String(spin)); pts+=spin*1.4*(1+spin/1080); }
    this.grabT.forEach((t,i)=>{ if(t>.18){ a.push(GRABS[i]); pts+=250+t*450; } }); this.ub.forEach((t,i)=>{ if(t>.25){ a.push(UBERS[i]); pts+=1800+t*1500; } });
    if(info.dist>70){ pts+=info.dist*3; if(info.dist>120)a.push('Weitsprung '+Math.round(info.dist)+' m'); }
    this.grabT=[0,0,0,0];this.ub=[0,0,0,0]; if(a.length&&info.ok){ this.add(a.join(' + '),pts); if(!p.uberOn) this.uber=Math.min(1,this.uber+pts/7000); p.boost=Math.min(100,p.boost+pts/60); } if(info.ok&&info.plat) this.add('Auf dem Dach',400); }
  update(dt){ const p=this.p,cfg=p.cfg; this.x2=Math.max(0,this.x2-dt);
    if(p.state==='air'){ p.lastSpin=p.spin;p.lastFlip=p.flip; if(p.grab>=0)(p.uberTrick?this.ub:this.grabT)[p.grab]+=dt; }
    if(p.state==='grind'){ this.grind+=p.v*dt; this.timer=2.6; } else if(this.grind>0){ if(this.grind>5){ const k=p.rail?p.rail.kind:this.gk; this.add(`${GRIND[this.gk]||'Grind'} ${Math.round(this.grind)} m`,150+this.grind*14); this.uber=Math.min(1,this.uber+this.grind/420); p.boost=Math.min(100,p.boost+this.grind/3); } this.grind=0; }
    if(p.state==='glide'){ this.glide+=p.v*dt; this.timer=2.6; } else if(this.glide>0){ if(this.glide>60&&p.state!=='crash') this.add(`Gleitflug ${Math.round(this.glide)} m`,this.glide*4); this.glide=0; }
    if(this.combo.length&&p.state==='ground'){ this.timer-=dt; if(this.timer<=0) this.bank(); }
    if(this.uber>=1&&this.uberT<=0){ this.uberT=20; this.uber=1; this.ui.msg('ÜBER-MODUS! Grabs sind jetzt Über-Tricks','uber'); Game.audio.play('uber'); }
    if(this.uberT>0){ this.uberT-=dt; this.uber=this.uberT/20; if(this.uberT<=0)this.uber=0; } p.uberOn=this.uberT>0||cfg.uberInf; }
  bank(){ const s=this.comboPts*Math.max(1,this.mult)*(this.x2>0?2:1); this.score+=s; this.best=Math.max(this.best,s); this.ui.banked(s); if(s>4000)Game.audio.play('bank'); this.combo=[];this.comboPts=0;this.mult=0; }
  lose(){ if(this.combo.length)this.ui.msg('Kombo weg!','bad'); this.combo=[];this.comboPts=0;this.mult=0;this.grind=this.glide=0;this.grabT=[0,0,0,0];this.ub=[0,0,0,0]; this.ui.combo(this); }
}
Game.Tricks=Tricks;

/** Partikelwolke mit Größe, Farbe und Alpha je Teilchen. */
class Particles {
  constructor(scene,n,blend=false){ this.n=n;this.i=0; this.p=new Float32Array(n*3);this.v=new Float32Array(n*3);this.c=new Float32Array(n*4);this.s=new Float32Array(n);this.l=new Float32Array(n);this.L=new Float32Array(n);this.g=new Float32Array(n);this.gr=new Float32Array(n);
    const g=new T.BufferGeometry(); this.a=[['position',this.p,3],['col',this.c,4],['size',this.s,1]].map(([k,a,m])=>{ const b=new T.BufferAttribute(a,m); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k,b); return b; });
    this.u={map:{value:U.glow()},h:{value:700},fogC:{value:new T.Color()},far:{value:2000},tint:{value:new T.Color('#fff')}}; this.m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:blend?T.AdditiveBlending:T.NormalBlending,uniforms:this.u,vertexShader:'attribute vec4 col;attribute float size;varying vec4 vc;uniform float h;void main(){vc=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=col.a>.001?min(900.,size*h/max(.4,-m.z)):0.;vc.a*=smoothstep(.6,3.,-m.z);gl_Position=projectionMatrix*m;}',fragmentShader:'uniform sampler2D map;uniform vec3 tint;varying vec4 vc;void main(){float a=texture2D(map,gl_PointCoord).a*vc.a;if(a<.01)discard;gl_FragColor=vec4(vc.rgb*tint,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'})); this.m.frustumCulled=false; scene.add(this.m); }
  /** @param {number} grow Größenzuwachs je Sekunde */
  emit(x,y,z,vx,vy,vz,size,life,r,g,b,a,grav=6,grow=0){ const i=this.i=(this.i+1)%this.n; this.p.set([x,y,z],i*3);this.v.set([vx,vy,vz],i*3);this.c.set([r,g,b,a],i*4);this.s[i]=size;this.l[i]=this.L[i]=life;this.g[i]=grav;this.gr[i]=grow; this['a0']||(this.a0=new Float32Array(this.n)); this.a0[i]=a; }
  update(dt){ for(let i=0;i<this.n;i++){ if(this.l[i]<=0)continue; this.l[i]-=dt; const k=i*3; if(this.l[i]<=0){ this.c[i*4+3]=0; continue; } this.v[k+1]-=this.g[i]*dt; const q=1-dt*.9; this.v[k]*=q;this.v[k+2]*=q; this.p[k]+=this.v[k]*dt;this.p[k+1]+=this.v[k+1]*dt;this.p[k+2]+=this.v[k+2]*dt; this.s[i]+=this.gr[i]*dt; const f=this.l[i]/this.L[i]; this.c[i*4+3]=this.a0[i]*Math.min(1,f*2)*Math.min(1,(1-f)*8+.25); } for(const b of this.a)b.needsUpdate=true; }
}
Game.Particles=Particles;

/** Power-ups, Kristalle und Gleitringe. */
class Items {
  constructor(scene,c){ this.c=c; const icon={nitro:['#ff5a14','N₂O'],boost:['#ffb81f','⚡'],x2:['#7a3cf0','x2'],uber:['#ff2d8a','Ü'],stat:['#19c26a','+1']}; this.tex={};
    for(const k in icon) this.tex[k]=U.canvas(128,128,g=>{ const [c,t]=icon[k]; g.fillStyle='#ffffff';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.fillStyle=c;g.beginPath();g.arc(64,64,51,0,7);g.fill();g.fillStyle='#fff';g.font=`italic 800 ${t.length>2?44:68}px "Barlow Condensed","Arial Narrow",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,64,68); });
    this.list=c.pickups; this.sprites=[]; const cr=this.list.filter(p=>p.kind==='crystal'); this.crystals=cr; const g=new T.OctahedronGeometry(.34); g.scale(.75,1.25,.75); this.im=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:'#6fd0ff',emissive:'#1b8fe0',emissiveIntensity:.9,roughness:.1}),cr.length); this.im.frustumCulled=false; scene.add(this.im); cr.forEach((p,i)=>p.i=i);
    for(const p of this.list) if(p.kind!=='crystal'){ const s=new T.Sprite(new T.SpriteMaterial({map:this.tex[p.kind],fog:true})); s.scale.setScalar(2.1); s.position.set(p.x,p.y+.6,p.z); scene.add(s); p.s=s; }
    this.ringM=c.rings.map(r=>{ const m=new T.Mesh(new T.TorusGeometry(7,.35,10,40),new T.MeshBasicMaterial({color:'#ffb81f'})); m.position.set(r.x,r.y,r.z); scene.add(m); return m; }); this.mm=new T.Matrix4();this.q=new T.Quaternion();this.e=new T.Euler();this.t=0; this.reset(); }
  reset(){ for(const p of this.list){ p.on=true; if(p.s)p.s.visible=true; } this.c.rings.forEach((r,i)=>{ r.on=true;this.ringM[i].visible=true; }); this.all=true; }
  update(dt,pl,tr,ui,fx){ this.t+=dt; this.q.setFromEuler(this.e.set(0,this.t*2.2,0)); const s=V(1,1,1),z=V(0,0,0),pos=V(),d=pl.d; for(const p of this.crystals){ if(!this.all&&Math.abs(p.d-d)>260)continue; this.im.setMatrixAt(p.i,this.mm.compose(pos.set(p.x,p.y,p.z),this.q,p.on?s:z)); } this.all=false; this.im.instanceMatrix.needsUpdate=true;
    for(const p of this.list){ if(!p.on||Math.abs(p.d-d)>4)continue; const dx=p.x-pl.pos.x,dy=p.y+.3-(pl.pos.y+1),dz=p.z-pl.pos.z,R=p.kind==='crystal'?2.1:2.9; if(dx*dx+dy*dy*.6+dz*dz<R*R){ p.on=false; if(p.s)p.s.visible=false; this.take(p,pl,tr,ui); for(let i=0;i<8;i++)fx.emit(p.x,p.y,p.z,(Math.random()-.5)*8,Math.random()*6,(Math.random()-.5)*8-pl.v*.6,.5,.5,.4,.8,1,.9); } }
    this.c.rings.forEach((r,i)=>{ if(r.on&&Math.abs(r.d-d)<2.5&&Math.hypot(r.x-pl.pos.x,r.y-pl.pos.y-1)<8){ r.on=false;this.ringM[i].visible=false; pl.glideE=1; pl.boost=Math.min(100,pl.boost+15); tr.add('Gleitring',500); Game.audio.play('item'); } }); }
  take(p,pl,tr,ui){ const A=Game.audio; if(p.kind==='crystal'){ tr.give(50); pl.boost=Math.min(100,pl.boost+2.5); A.play('crystal'); return; } A.play('item'); if(p.kind==='nitro'){ pl.nitro=4; ui.msg('NITRO!','hot'); } if(p.kind==='boost'){ pl.boost=100; ui.msg('Boost voll'); } if(p.kind==='x2'){ tr.x2=15; ui.msg('Doppelte Punkte'); } if(p.kind==='uber'){ tr.uber=1; } if(p.kind==='stat'){ Game.store.data.points++; Game.store.save(); ui.msg('+1 Wertepunkt gefunden','good'); } }
}
Game.Items=Items;

/** Lawine: rollt hinter dem Fahrer her, Seitenarme stürzen links und rechts von den Hängen. */
class Avalanche {
  constructor(scene,c){ this.c=c; this.fx=new Particles(scene,1100); this.active=false; this.front=0; const g=new T.IcosahedronGeometry(1,1); this.blocks=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:'#eef5ff',roughness:.9}),70); this.blocks.castShadow=true;this.blocks.frustumCulled=false;this.blocks.visible=false;scene.add(this.blocks); const r=U.rng(8); this.b=Array.from({length:70},()=>({lat:(r()-.5)*2,o:r()*34-6,s:.4+r()*1.5,p:r()*6})); this.mm=new T.Matrix4(); this.done=false; this.cool=0; }
  reset(){ this.active=false;this.done=false;this.blocks.visible=false; this.gap=999; }
  trigger(pl,ui){ if(this.active||!pl.cfg.avalanche)return; this.active=true;this.done=true; this.front=pl.d-95; this.v=pl.v; this.blocks.visible=true; ui.msg('LAWINE! Gib Gas!','bad'); Game.audio.play('rumble'); }
  update(dt,pl,ui,tr){ const c=this.c,d=pl.d; if(!this.active){ this.gap=999; if(!this.done&&d>c.avalanche.from&&d<c.avalanche.to-500) this.trigger(pl,ui); this.fx.update(dt); return; }
    const k=pl.cfg.avSpeed; this.gap=d-this.front; const want=U.clamp(pl.v*.96+(this.gap-55)*.22,22,95)*k; this.v+=(want-this.v)*Math.min(1,dt*1.1); this.front+=this.v*dt; const end=this.front>c.avalanche.to+80||d>c.avalanche.to+260; if(end&&d>c.avalanche.to){ this.active=false;this.blocks.visible=false; if(!this.hit)tr.add('Lawine entkommen',3000); this.hit=false; return; }
    if(this.gap<4&&pl.state!=='crash'&&pl.pos.y-c.ground(pl.lat,d)<9){ this.hit=true; if(!pl.cfg.noCrash){ pl.crash(); this.front-=70; ui.msg('Von der Lawine erwischt','bad'); } else this.front-=40; }
    pl.shake=Math.max(pl.shake,U.clamp(1-this.gap/90,0,.55)); const w=c.width(d)+16; const nP=Math.round(9*Math.min(1.6,Game.store.data.gfx.part/100)); for(let i=0;i<nP;i++){ const side=i%9>4,lat=side?(Math.random()<.5?-1:1)*(w*.62+Math.random()*24):(Math.random()-.5)*2*w,dd=this.front+(side?20+Math.random()*(this.gap+45):-Math.random()*26); if(dd>c.length||dd<0)continue; const y=c.ground(lat,dd); this.fx.emit(c.cx(dd)+lat,y+1.5+Math.random()*3,-dd,(side?-Math.sign(lat)*9:0)+(Math.random()-.5)*9,3+Math.random()*8,-this.v*(side?.5:.9),5+Math.random()*7,1.6+Math.random()*1.1,.86,.91,.98,side?.42:.62,2,9); }
    this.t=(this.t||0)+dt; const q=new T.Quaternion(),e=new T.Euler(),s=V(),P=V(); this.b.forEach((b,i)=>{ const lat=b.lat*w*.8,dd=this.front+b.o,y=c.ground(lat,dd); e.set(-this.t*9+b.p,b.p,0); this.blocks.setMatrixAt(i,this.mm.compose(P.set(c.cx(dd)+lat,y+b.s*.6+Math.abs(Math.sin(this.t*7+b.p))*2.2,-dd),q.setFromEuler(e),s.setScalar(b.s))); }); this.blocks.instanceMatrix.needsUpdate=true; this.fx.update(dt); }
}
Game.Avalanche=Avalanche;
}
