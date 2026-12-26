/* =====================================================================
   04-world.js  –  Baut aus der Strecke die sichtbare Welt
   Abhängigkeiten: THREE, Game.U, Game.Course
   Gemeinsame Shader-Werte liegen in Game.env (Nacht, Zeit).
   ===================================================================== */
{
const T=THREE,U=Game.U,{V,M,box,cyl,merge}=U;
Game.env={ uNight:{value:0}, uTime:{value:0}, uSpark:{value:1}, sunDir:V(-.56,.5,.66).normalize() };

/** Material-Fabrik: jedes Material entsteht genau einmal. */
class Materials {
  constructor(img){ this.img=img; const E=Game.env;
    const N=512; this.nrm=U.normalTex(U.tileHeights(N,4,7),N,26); this.rockT=U.normalTex(U.tileHeights(N,4,7,true),N,14);
    this.snow=this._snow(false); this.ice=this._snow(true);
    this.prop=new T.MeshStandardMaterial({vertexColors:true,roughness:.75});
    this.metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.12});
    this.glow=new T.MeshBasicMaterial({vertexColors:true});
    /* Hausfassade: helle warme Pixel der Textur leuchten nachts */
    this.house=new T.MeshStandardMaterial({map:img.house,roughness:.9});
    this.house.onBeforeCompile=s=>{ s.uniforms.uNight=E.uNight; s.fragmentShader='uniform float uNight;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
      `float lit=smoothstep(.5,.75,diffuseColor.r)*smoothstep(.12,.3,diffuseColor.r-diffuseColor.b); totalEmissiveRadiance+=diffuseColor.rgb*lit*(.25+uNight*1.5); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.5)*uNight*.42;`); };
  }
  /** Schnee mit feiner Struktur, Fels an steilen Stellen, Glitzern und Lampenschein */
  _snow(ice){ const E=Game.env, m=new T.MeshStandardMaterial({roughness:ice?.16:.78,metalness:0,side:ice?T.DoubleSide:T.FrontSide,color:ice?'#7fc4f0':'#ffffff',emissive:ice?'#0b3f6e':'#000000'});
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,{uN:{value:this.nrm},uR:{value:this.rockT},uNight:E.uNight,uTime:E.uTime,uSpark:E.uSpark});
      s.vertexShader='attribute float rock; attribute vec3 glow; attribute float ao; varying float vAo; varying float vRock; varying vec3 vGlow; varying vec3 vW; varying vec3 vWN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vRock=rock; vAo=ao; vGlow=glow; vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
      s.fragmentShader='uniform sampler2D uN,uR; uniform float uNight,uTime,uSpark; varying float vRock; varying vec3 vGlow; varying vec3 vW; varying vec3 vWN; varying float vAo; float gRock;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        vec4 n1=texture2D(uN,vW.xz*.045),n2=texture2D(uN,vW.xz*.31);
        vec3 an=abs(vWN); vec2 ruv=(an.x>an.z?vW.zy:vW.xy)*vec2(.05,.035); vec4 r1=texture2D(uR,ruv),r2=texture2D(uR,ruv*4.3);
        gRock=smoothstep(.42,.58,vRock+(n1.a-.5)*.55+(r1.a-.5)*.35);
        float rk=n1.a*.45+r1.a*.2+r2.a*.35; vec3 rc=mix(vec3(.085,.088,.095),vec3(.31,.30,.29),smoothstep(.15,.7,rk));
        ${ice?'diffuseColor.rgb*=.7+.6*n1.a;':'diffuseColor.rgb=mix(vec3(.86,.91,.97)*(.93+.12*n1.a),rc,gRock)*mix(vec3(.62,.72,.9),vec3(1.),vAo);'}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.95,gRock);')
      .replace('#include <normal_fragment_maps>',`
        float df=smoothstep(140.,10.,length(vViewPosition));
        vec3 tb=(n1.xyz*2.-1.)*.42+(n2.xyz*2.-1.)*.30*df; vec3 wd=vec3(tb.x,0.,tb.y);
        vec3 rb=(r1.xyz*2.-1.)*.55+(r2.xyz*2.-1.)*.55; vec3 rd=an.x>an.z?vec3(0.,rb.y,rb.x):vec3(rb.x,rb.y,0.);
        normal=normalize(normal+(viewMatrix*vec4(mix(wd,rd,gRock),0.)).xyz*${ice?'.6':'1.'});`)
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=vGlow*uNight*(1.-gRock)*(.8+.4*n1.a);
        vec3 cell=floor(vW*30.); float h=fract(sin(dot(cell,vec3(12.98,78.23,37.71)))*43758.5); float tw=.5+.5*sin(h*900.+dot(cameraPosition,vec3(2.,1.3,3.1)));
        totalEmissiveRadiance+=step(.9965,h)*tw*tw*uSpark*(1.-gRock)*smoothstep(26.,2.,length(vViewPosition));`); };
    return m; }
}
/** Ergänzt die Attribute, die das Schneematerial braucht. */
const snowAttr=(g,rock=0,glow=[0,0,0])=>{ const n=g.attributes.position.count,r=new Float32Array(n).fill(rock),q=new Float32Array(n*3); for(let i=0;i<n;i++)q.set(glow,i*3); g.setAttribute('rock',new T.BufferAttribute(r,1)); g.setAttribute('glow',new T.BufferAttribute(q,3)); g.setAttribute('ao',new T.BufferAttribute(new Float32Array(n).fill(1),1)); return g; };
Game.snowAttr=snowAttr;

class World {
  /** @param {THREE.Scene} scene @param {Game.Course} course @param {{trees:THREE.Texture,house:THREE.Texture,branch:THREE.Texture}} img */
  constructor(scene,course,img){ this.scene=scene;this.c=course;this.mat=new Materials(img);this.img=img;this.walls=[];this.group=new T.Group();scene.add(this.group);this.lightList=[]; }
  /** Bauschritte mit Namen, damit der Ladebalken echten Fortschritt zeigt */
  steps(){ return [['Gelände',()=>this.terrain()],['Schanzen und Rails',()=>{this.kickers();this.rails();}],['Brücken',()=>this.decks()],['Bäume und Felsen',()=>this.nature()],['Dorf',()=>this.village()],['Großstadt',()=>Game.buildCity(this)],['Tunnel und Geheimwege',()=>{this.secrets();this.tunnels();}],['Schilder und Tore',()=>{this.gates();this.signs();this.poles();this.lightCloud();}]]; }
  add(geo,mat,cast=true,recv=true){ const m=new T.Mesh(geo,mat); m.castShadow=cast;m.receiveShadow=recv; this.group.add(m); return m; }

  terrain(){ const c=this.c,q=Game.store.data.gfx.mesh,f=[1.7,1.2,1][q],S=[4,3,2.5][q],L=[]; { let x=0; const h=[0]; while(x<215){ x+=(x<36?1.7:x<125?2.9:x<160?6:13)*f; h.push(x); } for(let i=h.length-1;i>0;i--)L.push(-h[i]); L.push(...h); }
    const W=L.length,d0=-60,R=Math.floor((c.length-d0)/S),H=new Float32Array((R+1)*W);
    for(let j=0;j<=R;j++)for(let i=0;i<W;i++) H[j*W+i]=c.ground(L[i],d0+j*S,false);
    const CH=Math.round(210/S),lv=new Map(); for(const l of c.lamps){ const k=(l.d/30)|0; for(const z of[k-1,k,k+1]){ if(!lv.has(z))lv.set(z,[]); lv.get(z).push(l); } }
    for(let a=0;a<R;a+=CH){ const b=Math.min(R,a+CH),n=(b-a+1)*W,p=new Float32Array(n*3),nn=new Float32Array(n*3),rk=new Float32Array(n),gl=new Float32Array(n*3),ao=new Float32Array(n),idx=[]; let k=0;
      for(let j=a;j<=b;j++){ const d=d0+j*S,cx=c.cx(d),sh=c.cx(d+1)-cx,sec=c.pathsNear(d).filter(p=>p.kind==='ice'||p.name==='Blaue Schlucht'),city=c.city(d); for(let i=0;i<W;i++,k++){ const y=H[j*W+i]; p[k*3]=cx+L[i];p[k*3+1]=y;p[k*3+2]=-d;
        const i0=Math.max(0,i-1),i1=Math.min(W-1,i+1),j0=Math.max(0,j-1),j1=Math.min(R,j+1); const gx=(H[j*W+i1]-H[j*W+i0])/(L[i1]-L[i0]),gd=(H[j1*W+i]-H[j0*W+i])/((j1-j0)*S)-gx*sh; const l=Math.hypot(gx,1,gd); nn[k*3]=-gx/l;nn[k*3+1]=1/l;nn[k*3+2]=gd/l;
        const cor=c.corridor(L[i],d); let r=U.smooth(.66,.44,1/l); if(cor.ex<17) r=gd<-1.6?.9:0; else r*=U.smooth(17,30,cor.ex); for(const s of sec) if(d>s.d0+60&&d<s.d1-60&&Math.abs(L[i]-c.pathLat(s,d))<s.hw+16)r=0; rk[k]=r;
        /* Mulden etwas dunkler, Kuppen heller */ const i2=Math.max(0,i-3),i3=Math.min(W-1,i+3),mean=(H[j*W+i2]+H[j*W+i3]+H[Math.max(0,j-3)*W+i]+H[Math.min(R,j+3)*W+i])/4; ao[k]=U.clamp(1-(mean-y)*.16,.45,1);
        const ls=lv.get((d/30)|0); if(ls){ let g=0; for(const o of ls){ const dd=o.d-d,dl=o.lat-L[i],z=dd*dd+dl*dl; if(z<420)g+=Math.exp(-z/38)*.55; } gl[k*3]=g;gl[k*3+1]=g*.55;gl[k*3+2]=g*.22; } if(city>.5){ const t=.05+.05*Math.sin(d*.05+(L[i]>0?2:0)); gl[k*3]+=t*(Math.sin(d*.021)>.0?1.5:.3); gl[k*3+1]+=t*.4; gl[k*3+2]+=t*(Math.sin(d*.021)>.0?.9:1.9); } } }
      for(let j=0;j<b-a;j++)for(let i=0;i<W-1;i++){ const e=j*W+i; idx.push(e,e+1,e+W,e+1,e+W+1,e+W); }
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nn,3));g.setAttribute('rock',new T.BufferAttribute(rk,1));g.setAttribute('glow',new T.BufferAttribute(gl,3));g.setAttribute('ao',new T.BufferAttribute(ao,1));g.setIndex(idx); this.add(g,this.mat.snow,false); } }

  kickers(){ const c=this.c,paint=[],props=[]; for(const k of c.kickers){ const Q=new U.Quads(),n=14,h=k.w/2,P=(s,d,up)=>{ const l=k.lat+s; return [c.cx(d)+l,up?c.kickBase(k,d)+Math.max(.02,c.kickH(k,k.lat+U.clamp(s,-h+.71,h-.71),d))+.04:Math.min(c.ground(l,d,false),c.kickBase(k,d))-1.2,-d]; };
      for(let i=0;i<n;i++){ const a=k.d+k.len*(i+.001)/n,b=k.d+k.len*(i+.9999)/n; Q.quad(P(-h,a,1),P(h,a,1),P(h,b,1),P(-h,b,1)); Q.quad(P(h,a,0),P(h,b,0),P(h,b,1),P(h,a,1)); Q.quad(P(-h,b,0),P(-h,a,0),P(-h,a,1),P(-h,b,1)); } const e=k.d+k.len*.9999; Q.quad(P(h,e,0),P(-h,e,0),P(-h,e,1),P(h,e,1));
      this.add(snowAttr(Q.geo()),this.mat.snow);
      const B=new U.Quads(),f=(s,d)=>{const p=P(s,d,1);p[1]+=.05;return p;},strip=(s0,s1,d1,d2)=>B.quad(f(s0,d1),f(s1,d1),f(s1,d2),f(s0,d2));
      strip(-h,h,e-.7,e-.01); for(let i=1;i<9;i++){ const a=k.d+k.len*i/9.5; strip(-h+.1,-h+.5,a,a+k.len/16); strip(h-.5,h-.1,a,a+k.len/16); } paint.push([B.geo(),'#1757d8']);
      const C=new U.Quads(),chev=d=>{ for(const q of[-1,1]) C.quad(f(q*h*.55,d),f(q*h*.55,d+1),f(0,d+3),f(0,d+2)); }; if(h>4) for(const u of[.2,.42,.64]) chev(k.d+k.len*u); if(h>4)paint.push([C.geo(),'#ff5a2a']);
      for(const s of[-1,1]){ const l=k.lat+s*(h+.8),p=V(c.cx(k.d)+l,Math.max(c.ground(l,k.d,false),c.kickBase(k,k.d)),-k.d); props.push([cyl(.04,.04,2.6,6),'#eeeef4',M(p.x,p.y+1.3,p.z)],[box(.7,.9,.04),'#e0283a',M(p.x+.38,p.y+2.1,p.z)]); } }
    const pm=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,side:T.DoubleSide}); this.add(merge(paint),pm,false); this.add(merge(props),this.mat.prop); }

  rails(){ const col={rail:'#ff7418',ice:'#9fdcff',cable:'#15151c',log:'#6a4a30',balcony:'#6b4428'},metal=[],prop=[],glow=[];
    for(const r of this.c.rails){ if(!(r.kind in col))continue; const R=r.kind==='log'?.42:r.kind==='cable'?.07:r.kind==='ice'?.2:.11; const g=U.tube(r.pts.map(p=>V(p.x,p.y-R,p.z)),R,Math.min(90,r.pts.length*2),r.kind==='log'?10:7); (r.kind==='rail'||r.kind==='ice'?metal:prop).push([g,col[r.kind]]);
      const post=(p,c,r0,r1)=>{ const y=this.c.ground(p.x-this.c.cx(-p.z),-p.z,false),h=p.y-y; if(h>.2)(c==='#3b414c'?metal:prop).push([cyl(r0,r1,h+.6,6),c,M(p.x,y+h/2-.3,p.z)]); };
      if(r.kind==='rail'||r.kind==='ice') for(let i=0;i<r.pts.length;i+=3) post(r.pts[i],'#3b414c',.07,.09); if(r.kind==='log') for(let i=1;i<r.pts.length;i+=5) post(r.pts[i],'#4a3423',.16,.2);
      if(r.kind==='cable') for(const p of[r.pts[0],r.pts[r.pts.length-1]]) post(V(p.x,p.y+.6,p.z),'#23272e',.11,.16);
      /* Leuchtstreifen: Rails sind nachts gut zu sehen */ if(r.kind==='rail'||r.kind==='ice'){ const e=r.pts[0]; this.lightList.push([e.x,e.y+.2,e.z,1,.45,.1,1.6]); } }
    this.add(merge(metal),this.mat.metal);this.add(merge(prop),this.mat.prop); }

  /** Brücken und Hochbahn */
  decks(){ const c=this.c,parts=[],snowG=[]; for(const o of c.decks){ const n=Math.ceil((o.d1-o.d0)/4),w=o.kind==='red',wood=o.kind==='wood',col=w?'#b3202a':wood?'#80593a':'#3a424e',Q=new U.Quads(),B=new U.Quads(),S_=new U.Quads(),P=(s,d,dy)=>[c.cx(d)+o.lat(d)+s*o.hw,o.top(0,d)+dy,-d];
      for(let i=0;i<n;i++){ const a=U.lerp(o.d0,o.d1,i/n),b=U.lerp(o.d0,o.d1,(i+1)/n); S_.quad(P(-.96,a,0),P(.96,a,0),P(.96,b,0),P(-.96,b,0)); Q.quad(P(1,a,-.6),P(1,b,-.6),P(1,b,-.02),P(1,a,-.02)); Q.quad(P(-1,b,-.6),P(-1,a,-.6),P(-1,a,-.02),P(-1,b,-.02)); B.quad(P(-1,b,-.6),P(1,b,-.6),P(1,a,-.6),P(-1,a,-.6)); }
      for(const [d,f] of[[o.d0,1],[o.d1,-1]]) f>0?Q.quad(P(-1,d,-.6),P(1,d,-.6),P(1,d,0),P(-1,d,0)):Q.quad(P(1,d,-.6),P(-1,d,-.6),P(-1,d,0),P(1,d,0));
      parts.push([Q.geo(),col],[B.geo(),wood?'#6a4a2e':w?'#a32731':'#262c35']); snowG.push(S_.geo());
      /* Geländer und Pfeiler */ for(const s of[-1,1]){ const pts=[]; for(let i=0;i<=n;i++){ const p=P(s*.985,U.lerp(o.d0,o.d1,i/n),o.kind==='wood'||w?1:.75); pts.push(V(...p)); if(i%2===0)parts.push([box(.12,1.05,.12),col,M(p[0],p[1]-.5,p[2])]); } parts.push([U.tube(pts,.08,n*2,6),w?'#d8323c':wood?'#7a5636':'#ff7418']); }
      const step=wood?10:w?22:26; for(let d=o.d0+(wood?2:w?6:step/2);d<o.d1;d+=step) for(const s of wood?[-.8,.8]:w?[-.85,.85]:[0]){ const p=P(s,d,-.6),y=c.ground(p[0]-c.cx(d),d,false),h=p[1]-y; if(h<1)continue; parts.push([wood?box(.42,h+1,.42):cyl(w?.4:.75,w?.5:.85,h+1,10),wood?'#74502f':w?'#8f1a24':'#4a525e',M(p[0],y+h/2-.5,p[2])]); if(wood)for(let q=3;q<h;q+=6)parts.push([box(o.hw*1.7,.24,.24),'#74502f',M(c.cx(d)+o.lat(d),y+q,p[2],0,0,(q/6|0)%2?.35:-.35)]); }
      if(w) for(const d of[o.d0+4,o.d1-4]) for(const s of[-1,1]){ const p=P(s*1.12,d,0); parts.push([cyl(.34,.4,9,10),'#b3202a',M(p[0],p[1]+3.6,p[2])]); if(s>0)parts.push([box(o.hw*2.7,.55,.7),'#b3202a',M(p[0]-o.hw*1.12,p[1]+7.6,p[2])],[box(o.hw*3.1,.35,1),'#2a2226',M(p[0]-o.hw*1.12,p[1]+8.3,p[2])]); }
      if(o.kind==='metro')for(let d=o.d0+4;d<o.d1;d+=13)for(const s of[-1,1]){ const p=P(s,d,-.3); this.lightList.push([...p,.2,.8,1,1.7]); } }
    this.add(merge(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.6,side:T.DoubleSide,emissive:'#1c1512'})); for(const g of snowG)this.add(snowAttr(g),this.mat.snow); }

  nature(){ const c=this.c,r=U.rng(5),lists=new Map(),rocks=[]; this.trees=[];
    const put=(lat,d,s,ex)=>{ const k=(d/420)|0; if(!lists.has(k))lists.set(k,[]); const y=c.ground(lat,d,false),o={x:c.cx(d)+lat,y:y-.25,z:-d,s,v:(r()*4)|0,b:.78+r()*.4,d}; lists.get(k).push(o); this.trees.push(o); if(ex<34) c.obstacles.push({d,lat,r:.5,x:o.x,z:-d,y,h:7*s,kind:'tree'}); };
    const dens=d=>d<1200?.0:d<2250?.12:d<3400?.05:d<3640?.5:d<4650?.12:d<4800?.6:d<5880?1.7:d<6950?.9:d<8080?.6:d<8960?.7:d>10280?.5:0;
    for(let d=900;d<c.length-20;d+=1){ const n=dens(d)*3; let k=Math.floor(n)+(r()<n%1?1:0); while(k--){ const w=c.width(d),lat=(r()<.5?-1:1)*(w*.9+Math.pow(r(),1.25)*(150-w)),q=c.corridor(lat,d); if(q.ex<5+r()*9)continue; if(q.path&&q.path.cover&&q.ex<8)continue; if(c.pipeAt(lat,d)||c.clear(lat,d))continue; const g=c.ground(lat,d,false),g2=c.ground(lat+2,d,false); if(Math.abs(g2-g)/2>1.25)continue; put(lat,d,.75+r()*1.05,q.ex); } }
    /* Foto-Bäume: drehen sich zur Kamera; ganz nahe werden durch 3D-Bäume ersetzt (uNear) */
    this.uNear={value:0}; const map=this.img.trees,bill=`vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.); float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz); HIDE vec2 rv=RV; vec3 wp=ip.xyz+vec3(rv.x,0.,rv.y)*position.x*sx+vec3(0.,position.y*sy,0.); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;`;
    const patch=(m,rv,hide)=>{ m.onBeforeCompile=s=>{ s.uniforms.uNear=this.uNear; s.vertexShader='attribute float aVar; uniform float uNear;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv.x=(vMapUv.x+aVar)*.25;').replace('#include <project_vertex>',bill.replace('RV',rv).replace('HIDE',hide?'if(distance(cameraPosition.xz,ip.xz)<uNear){sx=0.;sy=0.;}':'')); }; return m; };
    this.treeMat=patch(new T.MeshBasicMaterial({map,alphaTest:.42}),'normalize(vec2(cameraPosition.z-ip.z,ip.x-cameraPosition.x)+vec2(.0001))',true); const sd=Game.env.sunDir;
    const dep=patch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.42}),`normalize(vec2(${sd.z.toFixed(3)},${(-sd.x).toFixed(3)}))`,false); this.treeMeshes=[];
    for(const [,l] of lists){ /* gemischt, damit "Baumdichte" einfach die Anzahl kürzen kann */ for(let i=l.length-1;i>0;i--){ const j=(r()*(i+1))|0; [l[i],l[j]]=[l[j],l[i]]; } l.forEach((o,i)=>{o.rank=i/l.length;}); const g=new T.PlaneGeometry(4.8,9.6); g.translate(0,4.65,0); g.setAttribute('aVar',new T.InstancedBufferAttribute(new Float32Array(l.map(o=>o.v)),1)); const m=new T.InstancedMesh(g,this.treeMat,l.length),mm=new T.Matrix4(),cc=new T.Color(); l.forEach((o,i)=>{ mm.makeScale(o.s*1.12,o.s,o.s).setPosition(o.x,o.y,o.z); m.setMatrixAt(i,mm); m.setColorAt(i,cc.setScalar(o.b)); }); m.computeBoundingSphere(); m.boundingSphere.radius+=20; m.castShadow=true; m.customDepthMaterial=dep; m.userData.n=l.length; this.group.add(m); this.treeMeshes.push(m); }
    this.trees.sort((a,b)=>a.d-b.d); this._nearTrees();
    const mk=seed=>{ const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position,v=V(); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); const n=.72+.55*U.ridge(v.x*1.1+seed+v.z*.7,v.y*1.1-v.z,3); v.multiplyScalar(n); v.y=Math.max(-.5,v.y*.85); p.setXYZ(i,v.x,v.y,v.z); } g.computeVertexNormals(); const n=g.attributes.normal; snowAttr(g); for(let i=0;i<p.count;i++) g.attributes.rock.setX(i,U.smooth(.75,.35,n.getY(i))); return g; };
    const gs=[mk(1),mk(5),mk(9)],sets=[[],[],[]]; const rock=(lat,d,s)=>{ const y=c.ground(lat,d,false); sets[(r()*3)|0].push(M(c.cx(d)+lat,y+s*.1,-d,0,r()*6,0,s)); c.obstacles.push({d,lat,r:s*.8,x:c.cx(d)+lat,z:-d,y,h:s*1.1,kind:'rock'}); };
    for(let i=0;i<900;i++){ const d=60+r()*8900,w=c.width(d),lat=(r()<.5?-1:1)*(w+r()*80),q=c.corridor(lat,d); if(q.ex<3+r()*8||c.village(d)>0||c.pipeAt(lat,d)||c.clear(lat,d))continue; rock(lat,d,.8+r()*2.8); }
    for(let i=0;i<46;i++){ const d=2470+r()*850,lat=(r()-.5)*92; if(c.kickers.some(k=>d>k.d-50&&d<k.d+k.len+95&&Math.abs(lat-k.lat)<k.w/2+5)||c.rails.some(q=>d>q.d0-20&&d<q.d1+10&&Math.abs(c.cx(d)+lat-q.pts[Math.min(q.pts.length-1,Math.max(0,Math.round((d-q.d0)/(q.d1-q.d0)*(q.pts.length-1))))].x)<6)||c.corridor(lat,d).path)continue; rock(lat,d,1.1+r()*1.6); }
    /* InstancedMesh + eigenes Material: Position im Shader mit instanceMatrix */
    const im=this.mat._snow(false),old=im.onBeforeCompile; im.onBeforeCompile=s=>{ old(s); s.vertexShader=s.vertexShader.replace('vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);','vW=(instanceMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(instanceMatrix)*normal);'); };
    gs.forEach((g,i)=>{ const m=new T.InstancedMesh(g,im,sets[i].length); sets[i].forEach((x,k)=>m.setMatrixAt(k,x)); m.castShadow=m.receiveShadow=true; m.frustumCulled=false; this.group.add(m); });
    c.obstacles.sort((a,b)=>a.d-b.d); }
  /** Echte 3D-Bäume aus Zweigbildern für die nächste Umgebung */
  _nearTrees(){ const r=U.rng(12),pos=[],uv=[],col=[],idx=[]; const q=new T.Quaternion(),v=V(); const card=(o,a,l,w,dr,sh)=>{ const i=pos.length/3,d=V(Math.cos(a),-dr,Math.sin(a)).normalize(),s=V(-Math.sin(a),0,Math.cos(a)); for(const [u,t] of[[-.5,0],[.5,0],[.5,1],[-.5,1]]){ const p=o.clone().addScaledVector(d,l*t).addScaledVector(s,u*w); p.y-=t*t*l*.16+Math.abs(u)*.1*w; pos.push(p.x,p.y,p.z); uv.push(u+.5,t); const k=sh*(.55+.45*t); col.push(k,k,k); } idx.push(i,i+1,i+2,i,i+2,i+3); };
    const rows=21; for(let k=0;k<rows;k++){ const u=k/rows,y=.75+u*8.3,L=(1-u)**.85*2.55+.34,n=u>.85?5:9; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2+k*.83+r()*.3; card(V(0,y+r()*.25,0),a,L*(.85+r()*.3),L*1.12,.18+.25*(1-u)-(u>.9?.9:0),.8+r()*.25); } } for(const a of[0,Math.PI/2]) card(V(0,8.5,0),a,1.1,.55,-6,1);
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx); this.nearMat=new T.MeshBasicMaterial({map:this.img.branch,alphaTest:.4,side:T.DoubleSide,vertexColors:true}); this.nearMax=160; this.nearM=new T.InstancedMesh(g,this.nearMat,this.nearMax); const tg=new T.CylinderGeometry(.03,.2,8.4,7); tg.translate(0,4.3,0); this.trunkMat=new T.MeshBasicMaterial({color:'#3a2a20'}); this.trunkM=new T.InstancedMesh(tg,this.trunkMat,this.nearMax); for(const m of[this.nearM,this.trunkM]){ m.frustumCulled=false;m.count=0;this.group.add(m); } this.nearT=0; }
  /** Nächste Bäume auswählen. @param {THREE.Vector3} cam @param {number} max Anzahl laut Einstellung */
  updateNear(cam,max,dens){ if(!max){ this.nearM.count=this.trunkM.count=0; this.uNear.value=0; return; } if(this.nearT-->0)return; this.nearT=4; const l=this.trees,d=-cam.z,RR=max>=100?62:46; let a=0,b=l.length; while(a<b){ const m=(a+b)>>1; l[m].d<d-RR?a=m+1:b=m; } const f=[]; for(;a<l.length&&l[a].d<d+RR;a++){ const o=l[a]; if(o.rank>dens)continue; const q=(o.x-cam.x)**2+(o.z-cam.z)**2; if(q<RR*RR)f.push([q,o]); } f.sort((x,y)=>x[0]-y[0]); const n=Math.min(max,f.length); const R=f.length>max?Math.sqrt(f[max][0]):RR; const mm=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),s=V(),p=V(); let k=0; for(let i=0;i<n;i++){ const o=f[i][1]; if(f[i][0]>=R*R)break; q.setFromEuler(e.set(0,o.b*17,0)); mm.compose(p.set(o.x,o.y,o.z),q,s.set(o.s,o.s,o.s)); this.nearM.setMatrixAt(k,mm);this.trunkM.setMatrixAt(k++,mm); } this.nearM.count=this.trunkM.count=k; this.nearM.instanceMatrix.needsUpdate=this.trunkM.instanceMatrix.needsUpdate=true; this.uNear.value=R; }

  village(){ const c=this.c,F=new U.Quads(),wood=[],roofs=[]; const lights=this.lightList;
    for(const h of c.houses){ const s=h.side,x=(lat,d)=>c.cx(d)+lat,yb=h.y0-6,yt=d=>h.y0+h.H+h.sl*(d-h.mid),a=s*h.in0,b=s*(h.in0+h.dep),L=h.d1-h.d0,u0=(h.tex%2)*.5,v0=h.tex<2?.5:0,n=Math.round(L/2.66),uw=Math.min(6,n)/6*.5,y1=h.y0-.4;
      const P=(lat,y,d)=>[x(lat,d),y,-d],face=(l0,d0,l1,d1,uu)=>{ const A=[l0,d0],B=[l1,d1]; F.quad(P(A[0],y1,A[1]),P(B[0],y1,B[1]),P(B[0],yt(h.mid),B[1]),P(A[0],yt(h.mid),A[1]),u0+.002,v0+.004,u0+uu-.002,v0+.496); };
      if(s>0) face(a,h.d1,a,h.d0,uw); else face(a,h.d0,a,h.d1,uw);
      const g=4/6*.5; if(s>0){ face(a,h.d0,b,h.d0,g); face(b,h.d1,a,h.d1,g);} else { face(b,h.d0,a,h.d0,g); face(a,h.d1,b,h.d1,g);}
      /* Sockel, Giebel, Dach */
      const mx=(p,q)=>(p+q)/2; const cx=mx(a,b); wood.push([box(h.dep+.3,6.4,L+.3),'#5d574f',M(x(cx,h.mid),yb+2.9,-h.mid)]);
      const G=new U.Quads(); for(const [d,f] of[[h.d0,1],[h.d1,-1]]){ const A=P(cx-h.dep/2,yt(d)-.6,d),B=P(cx+h.dep/2,yt(d)-.6,d),C=P(cx,yt(d)+h.rh*.92,d); f>0?G.tri(A,B,C):G.tri(B,A,C); } wood.push([G.geo(),'#4a2f1c']);
      const prof=(t,o)=>[[-h.half-o,-.42],[-h.half-o-.06,-.05],[-h.half-o+.1,.2],[-h.half*.5,h.rh*.5+.02],[-.35,h.rh-.1],[0,h.rh],[.35,h.rh-.1],[h.half*.5,h.rh*.5+.02],[h.half+o-.1,.2],[h.half+o+.06,-.05],[h.half+o,-.42]].map(p=>[p[0],p[1]+t]);
      const Q=[],I=[],e0=h.d0-.7,e1=h.d1+.7,pr=prof(.45,0),ns=6; for(let j=0;j<=ns;j++){ const d=e0+(e1-e0)*j/ns; for(const [l,y] of pr) Q.push(x(cx+l,d),yt(d)+y+(j===0||j===ns?-.1:0),-d); } const w=pr.length; for(let j=0;j<ns;j++)for(let i=0;i<w-1;i++){ const k=j*w+i; I.push(k,k+1,k+w,k+1,k+w+1,k+w); }
      const gg=new T.BufferGeometry(); gg.setAttribute('position',new T.Float32BufferAttribute(Q,3)); gg.setIndex(I); gg.computeVertexNormals(); roofs.push(gg);
      for(const q of[-1,1]){ const A=new U.Quads(),l0=cx+q*h.half,dd=[e0+.15,e1-.15]; const p=(l,y,d)=>P(l,yt(d)+y,d); q>0?A.quad(p(cx,h.rh-.05,dd[0]),p(cx,h.rh-.05,dd[1]),p(l0,-.05,dd[1]),p(l0,-.05,dd[0])):A.quad(p(l0,-.05,dd[0]),p(l0,-.05,dd[1]),p(cx,h.rh-.05,dd[1]),p(cx,h.rh-.05,dd[0])); wood.push([A.geo(),'#3a2416']); }
      /* Schornstein */ const cl=cx+s*2.6,cd=h.d0+L*.7; wood.push([box(.9,2.6,.9),'#6e4436',M(x(cl,cd),yt(cd)+h.rh*.6+.9,-cd)]);
      if(h.balcony){ const bl=s*(h.in0-.65),A=h.d0+1.2,B=h.d1-1.2,mm=(A+B)/2,ln=B-A,y=h.y0+3.4,ang=-Math.atan(c.cx(mm+1)-c.cx(mm)); wood.push([box(1.4,.14,ln),'#50331f',M(x(bl,mm),y,-mm,0,ang)]); const rl=s*(h.in0-1.25); for(let q=A;q<=B;q+=.8) wood.push([box(.07,1,.07),'#50331f',M(x(rl,q),y+.5,-q)]); } }
    this.add(F.geo(),this.mat.house); this.add(merge(wood),this.mat.prop); for(const g of roofs) this.add(snowAttr(g),this.mat.snow);
    const lp=[]; for(const l of c.lamps){ if(l.city)continue; const p=c.pos(l.lat,l.d); lp.push([cyl(.05,.09,4,7),'#1b1f24',M(p.x,p.y+2,p.z)],[box(.34,.46,.34),'#ffd9a0',M(p.x,p.y+4.2,p.z)],[cyl(.02,.32,.24,4),'#1b1f24',M(p.x,p.y+4.55,p.z)]); lights.push([p.x,p.y+4.2,p.z,1,.7,.38,3.4]); } this.add(merge(lp),this.mat.prop,false);
    const wire=[]; for(let d=7120;d<7980;d+=40){ const y0=c.base(d)+8.6,pts=[]; for(let i=0;i<=30;i++){ const u=i/30,l=-21.6+43.2*u,p=V(c.cx(d)+l,y0-2*4*u*(1-u),-d); pts.push(p); if(i%2&&i)lights.push([p.x,p.y-.12,p.z,1,.8,.5,.8]); } wire.push([U.tube(pts,.02,16,4),'#111118']); } this.add(merge(wire),this.mat.prop,false,false);
    /* Kirche mitten im Dorf, rechts hinter der zweiten Straße */ const d=7560,p=c.pos(58,d); this.add(merge([[box(11,30,11),'#a08c70',M(p.x,p.y+12,p.z)],[box(11.6,.6,11.6),'#5d574f',M(p.x,p.y+27,p.z)],[cyl(.05,7.9,18,4),'#e8eef8',M(p.x,p.y+36,p.z,0,Math.PI/4)]]),this.mat.prop); lights.push([p.x-6,p.y+20,p.z,1,.85,.6,10]); }

  secrets(){ const c=this.c; for(const s of c.paths){ if(!s.cover)continue; const dw=s.d0+84,lat=c.pathLat(s,dw),y=c.ground(lat,dw,false),W=s.hw*2+9,H=9; let m;
      if(s.kind==='ice') m=new T.Mesh(new T.PlaneGeometry(W,H,10,8),new T.MeshPhysicalMaterial({color:'#8fd3ff',roughness:.1,transparent:true,opacity:.78,emissive:'#1a6fb0',emissiveIntensity:.5,normalMap:this.mat.rockT,side:T.DoubleSide}));
      else { const p=[],r=U.rng(s.d0); for(let i=0;i<W/.62;i++)p.push([box(.56,H*(.75+r()*.25),.12),['#6b4a2e','#7d5836','#59391f'][i%3],M(-W/2+.31+i*.62,-H*.1,0,0,0,(r()-.5)*.06)]); for(const q of[-.3,.25])p.push([box(W,.3,.2),'#4a2f1b',M(0,H*q,.12)]); m=new T.Mesh(merge(p),this.mat.prop); }
      m.position.set(c.cx(dw)+lat,y+H/2-.3,-dw); m.rotation.y=-Math.atan(c.cx(dw+1)-c.cx(dw)+c.pathLat(s,dw+1)-lat); m.castShadow=true; this.group.add(m); this.walls.push({s,mesh:m,d:dw,lat,hw:W/2,h:H,y,on:true});
      this._vault(s.d0+106,s.d1-106,d=>c.pathLat(s,d),d=>c.pathY(s,d),s.hw+2.4,9.5,s.kind); } }
  /** Gewölbe für Höhlen und Tunnel. @param {string} kind ice | mine | city */
  _vault(a,b,latF,yF,rx,ry,kind){ const c=this.c,n=Math.ceil((b-a)/3),make=(R,H,jit)=>{ const p=[],I=[],uv=[],K=18; for(let i=0;i<=n;i++){ const d=a+(b-a)*i/n,l=latF(d),yb=yF(d)-1.2; for(let k=0;k<=K;k++){ const t=Math.PI*k/K,q=1+jit*(U.noise(k*.9+7,d*.18)-.5); uv.push(d/34,k<K/2?k/K*2.4:(K-k)/K*2.4); p.push(c.cx(d)+l+Math.cos(t)*R*q,yb+Math.sin(t)*H*q,-d); } } for(let i=0;i<n;i++)for(let k=0;k<K;k++){ const e=i*(K+1)+k; I.push(e,e+1,e+K+1,e+1,e+K+2,e+K+1); } const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(I); g.computeVertexNormals(); return g; };
      const ice=kind==='ice',city=kind==='city',cave=this._cave||(this._cave=new T.MeshStandardMaterial({color:'#5b4a3c',roughness:.95,side:T.DoubleSide,emissive:'#1c0f06'})); if(city)this.add(make(rx,ry,0),this._graffiti(),false); else this.add(snowAttr(make(rx,ry,.28)),ice?this.mat.ice:cave,false);
      this.add(snowAttr(make(rx+2.8,ry+3,city?0:.15)),this.mat.snow);
      const parts=[],bul=[]; for(let d=a+2;d<b;d+=ice?20:9){ const l=latF(d),x=c.cx(d)+l,yb=yF(d); if(kind==='mine'){ for(const q of[-1,1])parts.push([box(.4,6.6,.4),'#5a3a22',M(x+q*(rx-2),yb+2.9,-d)]); parts.push([box(rx*2-3.2,.5,.5),'#4c301b',M(x,yb+6.2,-d)]); }
        if(city){ const cc=['#ff3f8f','#37d3ff','#ffc23a','#7bff8a'][((d-a)/9|0)%4]; for(const q of[-1,1]){ bul.push([box(.25,.25,6),cc,M(x+q*(rx*.86),yb+3.2,-d)]); this.lightList.push([x+q*rx*.82,yb+3.2,-d,...new T.Color(cc).toArray(),4]); } bul.push([box(3,.14,.6),'#fff3d8',M(x,yb+ry-2.1,-d)]); } else bul.push([U.sph(.22,8),ice?'#bff0ff':'#ffc677',M(x,yb+(ice?ry-2.6:5.7),-d)]); }
      if(parts.length)this.add(merge(parts),this.mat.prop); this.add(merge(bul),this.mat.glow,false); }
  /** Bunt besprühte Tunnelwand (eigene, zufällige Formen) */
  _graffiti(){ const r=U.rng(91),col=['#ff3f8f','#37d3ff','#ffc23a','#7bff8a','#8a6bff','#ff6a2a','#f4f6fa'],t=U.canvas(1024,512,(g,W,H)=>{ g.fillStyle='#4a5260';g.fillRect(0,0,W,H); for(let i=0;i<900;i++){ g.fillStyle=`rgba(0,0,0,${r()*.10})`;g.fillRect(r()*W,r()*H,30,3+r()*6); } for(let i=0;i<34;i++){ const x=r()*W,y=H*(.42+r()*.5),s=40+r()*80,c=col[(r()*7)|0]; g.save();g.translate(x,y);g.rotate((r()-.5)*.5);g.lineJoin='round';g.beginPath(); const n=5+(r()*5|0); for(let k=0;k<=n;k++){ const a=k/n*6.283,q=s*(.5+r()*.6); g.quadraticCurveTo(Math.cos(a-.4)*q*1.5,Math.sin(a-.4)*q*.8,Math.cos(a)*q*1.4,Math.sin(a)*q*.62); } g.closePath();g.fillStyle=c;g.fill();g.lineWidth=8;g.strokeStyle='#10131c';g.stroke();g.lineWidth=3;g.strokeStyle='#fff';g.stroke();g.restore(); } g.fillStyle='#ffc23a';g.fillRect(0,H-26,W,12); }); return new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#ffffff',emissiveIntensity:.42,roughness:.6,side:T.DoubleSide}); }
  tunnels(){ const c=this.c; for(const t of c.tunnels) this._vault(t.d0,t.d1,()=>0,d=>c.base(d),t.hw+1.5,t.h,t.kind); }

  _board(w,h,text,bg,fg='#fff'){ const t=U.canvas(512,Math.round(512*h/w),(g,W,H)=>{ g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=fg;g.lineWidth=8;g.strokeRect(10,10,W-20,H-20);g.fillStyle=fg;let s=H*.52;g.font=`italic 800 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`;const m=g.measureText(text).width;if(m>W-50){s*=(W-50)/m;g.font=`italic 800 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`;}g.textAlign='center';g.textBaseline='middle';g.fillText(text,W/2,H/2+s*.05); }); return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,side:T.DoubleSide})); }
  gates(){ const c=this.c; const gate=(d,text,col)=>{ const w=Math.min(26,c.width(d)*.8),p=c.pos(0,d),A=c.pos(-w,d),B=c.pos(w,d); this.add(merge([A,B].map(q=>[cyl(.5,.6,12,12),col,M(q.x,p.y+5,p.z)]).concat([[box(2*w+1.2,.35,1),'#ffffff',M(p.x,p.y+12.9,p.z)]])),this.mat.prop); const m=this._board(2*w,3.1,text,col); m.position.set(p.x,p.y+11.2,p.z+.5); this.group.add(m); };
    gate(24,'START GIPFEL','#1450b8'); for(const t of Game.TRACKS) if(t.from>100) gate(t.from+16,t.name.toUpperCase(),t.area===0?'#b3202a':t.area===1?'#5a22b8':'#1450b8'); gate(10250,'ZIEL','#d8243c'); }
  /** Wegweiser an den Abzweigungen: Pfeil und Name, zusätzlich Pfeile auf dem Schnee */
  signs(){ const c=this.c,parts=[],Q=new U.Quads(); for(const s of c.signs){ const y=c.ground(s.lat,s.d,false),x=c.cx(s.d)+s.lat; parts.push([cyl(.12,.15,6.4,8),'#2a3038',M(x,y+3,-s.d)]); const L=s.side<0,a=this._board(6.4,1.35,(L?'◄  ':'')+s.name.toUpperCase()+(L?'':'  ►'),'#c22531'),b=this._board(6.4,1.35,(L?'':'◄  ')+'HAUPTPISTE'+(L?'  ►':''),'#1557c8'); a.position.set(x,y+5.4,-s.d+.18);b.position.set(x,y+3.9,-s.d+.18); this.group.add(a,b); this.lightList.push([x,y+6.4,-s.d,1,.85,.6,2.4]);
      const p=c.paths.find(p=>p.name===s.name); for(let i=0;i<4;i++){ const d=p.d0+34+i*17,l=c.pathLat(p,d),f=(q,z)=>{ const ll=c.pathLat(p,d+z)+q; return [c.cx(d+z)+ll,c.ground(ll,d+z,false)+.09,-(d+z)]; }; for(const z of[-1,1])Q.quad(f(z*3,0),f(z*3,1.5),f(0,4.5),f(0,3)); } }
    this.add(merge(parts),this.mat.prop); this.add(merge([[Q.geo(),'#e0303c']]),new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide}),false); }
  /** Pistenstangen und Fangzäune: Nahes am Rand macht das Tempo spürbar */
  poles(){ const c=this.c,A=[],B=[],net=new U.Quads(); const add=(l,d,i)=>{ const y=c.ground(l,d,false); (i%2?A:B).push(M(c.cx(d)+l,y+.9,-d)); }; let i=0; for(let d=60;d<8950;d+=13,i++){ if(c.village(d)>.1)continue; const w=c.width(d); for(const s of[-1,1]){ const l=s*(w+1.5); if(!c.pathsNear(d).some(p=>d>p.d0&&d<p.d1&&Math.abs(l-c.pathLat(p,d))<p.hw+3))add(l,d,i); } for(const p of c.paths) if(!p.cover&&p.kind!=='pipe'&&d>p.d0+130&&d<p.d1-130) for(const s of[-1,1])add(c.pathLat(p,d)+s*(p.hw+1.2),d,i); }
    const g=cyl(.055,.055,2,6); for(const [l,col] of[[A,'#ff5a2a'],[B,'#1f6be0']]){ const m=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:col,roughness:.6}),l.length); l.forEach((x,k)=>m.setMatrixAt(k,x)); m.frustumCulled=false; this.group.add(m); }
    for(const [a,b,s] of[[620,740,1],[1240,1320,-1],[2080,2200,1],[5000,5070,-1],[5820,5960,1],[8260,8340,-1],[8700,8800,-1]]) for(let d=a;d<b;d+=4){ const f=(d,u)=>{ const l=s*(c.width(d)-.5); return [c.cx(d)+l,c.ground(l,d,false)+u,-d]; }; net.quad(f(d,.1),f(d+3.7,.1),f(d+3.7,1.25),f(d,1.25)); } this.add(merge([[net.geo(),'#ff6a1a']]),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9})); }
  /** Alle Lichtscheine in einer Punktwolke */
  lightCloud(){ const lights=this.lightList;
    const g=new T.BufferGeometry(),A=(k)=>new Float32Array(lights.flatMap(k)); g.setAttribute('position',new T.BufferAttribute(A(l=>l.slice(0,3)),3)); g.setAttribute('color',new T.BufferAttribute(A(l=>l.slice(3,6)),3)); g.setAttribute('size',new T.BufferAttribute(A(l=>[l[6]]),1));
    this.lights=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{map:{value:U.glow()},uNight:Game.env.uNight,h:{value:700}},vertexShader:'attribute float size;attribute vec3 color;varying vec3 vc;uniform float h;void main(){vc=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(400.,size*h/-m.z);gl_Position=projectionMatrix*m;}',fragmentShader:'uniform sampler2D map;uniform float uNight;varying vec3 vc;void main(){float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(vc*a*(.12+uNight)+vec3(a*a*a)*uNight*.8,1.);}'})); this.lights.frustumCulled=false; this.group.add(this.lights); }

}
Game.World=World;
}
