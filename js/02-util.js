/* =====================================================================
   02-util.js  –  Mathe, Rauschen, Geometrie- und Textur-Helfer
   Abhängigkeiten: THREE
   ===================================================================== */
{
const T=THREE;
const U = Game.U = {
  clamp:(x,a,b)=>x<a?a:x>b?b:x,
  lerp:(a,b,t)=>a+(b-a)*t,
  /** Weiche Stufe zwischen a und b */
  smooth(a,b,x){ const t=U.clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); },
  V:(x=0,y=0,z=0)=>new T.Vector3(x,y,z),
  /** Zufall mit Startwert, damit die Welt immer gleich aussieht */
  rng(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; },
};
/* --- Wertrauschen über Tabelle (schnell) --- */
const TAB=new Float32Array(65536); { const r=U.rng(7); for(let i=0;i<65536;i++) TAB[i]=r(); }
/** 2D-Rauschen 0..1 */
U.noise=(x,y)=>{ const i=Math.floor(x),j=Math.floor(y); let u=x-i,v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v);
  const a=TAB[(i&255)|(j&255)<<8],b=TAB[(i+1&255)|(j&255)<<8],c=TAB[(i&255)|(j+1&255)<<8],d=TAB[(i+1&255)|(j+1&255)<<8];
  return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v; };
U.fbm=(x,y,o)=>{ let s=0,a=.5; for(let k=0;k<o;k++){ s+=a*U.noise(x+k*17.3,y+k*9.7); x*=2.03;y*=2.03;a*=.5; } return s; };
/** Gratiges Rauschen für Fels 0..1 */
U.ridge=(x,y,o)=>{ let s=0,a=.5; for(let k=0;k<o;k++){ const n=1-Math.abs(2*U.noise(x+k*31.1,y+k*13.7)-1); s+=a*n*n; x*=2.07;y*=2.07;a*=.5; } return s; };

/* --- Geometrie --- */
/**
 * Verschmilzt Teile zu einer Geometrie mit Vertexfarben.
 * @param {[THREE.BufferGeometry,string,(THREE.Matrix4|undefined)][]} parts
 */
U.merge=(parts)=>{ let n=0; const gs=parts.map(([g,c,m])=>{ g=g.index?g.toNonIndexed():g.clone(); if(m) g.applyMatrix4(m); n+=g.attributes.position.count; return [g,new T.Color(c)]; });
  const p=new Float32Array(n*3),q=new Float32Array(n*3),c=new Float32Array(n*3); let o=0;
  for(const [g,col] of gs){ p.set(g.attributes.position.array,o*3); q.set(g.attributes.normal.array,o*3); const k=g.attributes.position.count; for(let i=0;i<k;i++){ c[(o+i)*3]=col.r;c[(o+i)*3+1]=col.g;c[(o+i)*3+2]=col.b; } o+=k; }
  const r=new T.BufferGeometry(); r.setAttribute('position',new T.BufferAttribute(p,3)); r.setAttribute('normal',new T.BufferAttribute(q,3)); r.setAttribute('color',new T.BufferAttribute(c,3)); return r; };
/** Matrix aus Position, Drehung (Euler XYZ) und Skalierung */
U.M=(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>new T.Matrix4().compose(U.V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),Array.isArray(s)?U.V(...s):U.V(s,s,s));
U.box=(a,b,c)=>new T.BoxGeometry(a,b,c); U.cyl=(a,b,h,n=10,open=false)=>new T.CylinderGeometry(a,b,h,n,1,open); U.sph=(r,n=16)=>new T.SphereGeometry(r,n,Math.ceil(n*.7));
/** Rohr entlang Punkten */
U.tube=(pts,r,seg=pts.length*2,n=6)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts),seg,r,n);
/** Sammelt Vierecke/Dreiecke mit UV. */
U.Quads=class{ constructor(){this.p=[];this.t=[];}
  quad(a,b,c,d,u0=0,v0=0,u1=1,v1=1){ this.p.push(...a,...b,...c,...a,...c,...d); this.t.push(u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1); }
  tri(a,b,c){ this.p.push(...a,...b,...c); this.t.push(0,0,1,0,.5,1); }
  geo(){ const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(this.p,3)); g.setAttribute('uv',new T.Float32BufferAttribute(this.t,2)); g.computeVertexNormals(); return g; } };

/* --- Texturen --- */
U.canvas=(w,h,fn,srgb=true)=>{ const c=document.createElement('canvas'); c.width=w;c.height=h; fn(c.getContext('2d'),w,h); const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; if(srgb)t.colorSpace=T.SRGBColorSpace; t.anisotropy=8; return t; };
/** Kachelbares Höhenfeld (Summe von Rauschen mit Umlauf) */
U.tileHeights=(n,base,oct,ridge=false)=>{ const h=new Float32Array(n*n); let a=1,sum=0; for(let k=0;k<oct;k++){ const f=base<<k; for(let y=0;y<n;y++)for(let x=0;x<n;x++){ const X=x/n*f,Y=y/n*f,i=Math.floor(X),j=Math.floor(Y); let u=X-i,v=Y-j;u=u*u*(3-2*u);v=v*v*(3-2*v); const q=(a_,b_)=>TAB[((a_%f)+k*37&255)|((b_%f)+k*91&255)<<8]; let s=(q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v; if(ridge){s=1-Math.abs(2*s-1);s*=s;} h[y*n+x]+=a*s; } sum+=a;a*=.55; } for(let i=0;i<h.length;i++)h[i]/=sum; return h; };
/** Normal-Map aus Höhenfeld; Alpha-Kanal = Höhe */
U.normalTex=(h,n,str)=>{ const d=new Uint8Array(n*n*4); for(let y=0;y<n;y++)for(let x=0;x<n;x++){ const l=h[y*n+(x+n-1)%n],r=h[y*n+(x+1)%n],u=h[((y+n-1)%n)*n+x],w=h[((y+1)%n)*n+x]; let a=(l-r)*str,b=(u-w)*str,c=1; const q=Math.hypot(a,b,c),i=(y*n+x)*4; d[i]=(a/q*.5+.5)*255;d[i+1]=(b/q*.5+.5)*255;d[i+2]=(c/q*.5+.5)*255;d[i+3]=h[y*n+x]*255; }
  const t=new T.DataTexture(d,n,n); t.wrapS=t.wrapT=T.RepeatWrapping; t.magFilter=T.LinearFilter; t.minFilter=T.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=8; t.needsUpdate=true; return t; };
/** Weicher Lichtpunkt für Partikel und Lichtscheine */
U.glow=()=>U._g||(U._g=U.canvas(64,64,g=>{ const r=g.createRadialGradient(32,32,0,32,32,32); r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(.35,'rgba(255,255,255,.4)'); r.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=r; g.fillRect(0,0,64,64); }));
}
