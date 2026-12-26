/* =====================================================================
   03-course.js  –  Die Strecke als reine Daten und Mathematik
   Kennt keine Grafik. Physik UND Weltbau fragen beide hier nach,
   dadurch passen Aussehen und Fahrgefühl immer zusammen.
   Koordinaten: d = Meter bergab, lat = Meter seitlich der Mitte.
   Welt: x = cx(d)+lat, y = Höhe, z = -d

   Aufbau quer zur Fahrt:
     Hauptpiste  |lat| < width(d), daneben befahrbare Wände
     Wege        eigene Täler neben der Hauptpiste (this.paths)
     Plattformen Dächer, Brücken, Hochbahn      (this.platforms)
   ===================================================================== */
{
const U=Game.U, LEN=10700;
/** Neigung (m Höhe je m) an Stützstellen; dazwischen weich */
const SLOPE=[[-60,.4],[60,.5],[600,.48],[1100,.4],[1250,.5],[2000,.56],[2280,.42],[2450,.54],[3200,.54],[3440,.3],[3640,.2],[3700,.13],[4650,.13],[4820,.3],[5850,.33],[5950,.38],[6950,.34],[7050,.24],[8050,.24],[8130,.32],[8950,.3],[9050,.17],[10200,.15],[10350,.05],[10700,.02]];
/** Klippen: d, Länge, zusätzliche Fallhöhe */
const CLIFFS=[[1065,36,40],[2085,30,30],[3660,80,250],[5480,24,16],[6880,30,26],[8020,28,20],[8930,40,26]];
/** Querprofil: d, halbe Pistenbreite, Steilheit der Wände (1 = Wand bis etwa 50 Grad) */
const PROFILE=[[-60,22,.9],[400,25,.95],[1100,26,1],[1300,27,1.1],[2100,27,1.1],[2320,34,.7],[2500,50,.7],[3250,50,.7],[3450,32,1],[3660,34,2.1],[4650,36,2.1],[4850,27,.95],[5800,28,.9],[5950,27,1],[6950,28,.9],[7060,42,.5],[8020,42,.5],[8150,27,1.1],[8900,27,1.1],[9010,57,.12],[10230,57,.12],[10380,46,.3],[10700,46,.4]];
/** Kurven: d, Stärke */
const CURVE=[[-60,0],[80,.7],[1100,1],[2250,1.1],[2500,.6],[3250,.55],[3500,.3],[4650,.85],[4900,1.15],[6900,1.05],[7100,.45],[8000,.45],[8200,1],[8850,.9],[9020,.22],[10250,.22],[10700,0]];
const table=(pts,d)=>{ if(d<=pts[0][0]) return pts[0].slice(1); for(let i=1;i<pts.length;i++) if(d<pts[i][0]){ const a=pts[i-1],b=pts[i],t=U.smooth(a[0],b[0],d); return a.slice(1).map((v,k)=>U.lerp(v,b[k+1],t)); } return pts[pts.length-1].slice(1); };

/** @typedef {{d:number,len:number,h:number,lat:number,w:number}} Kicker  Schanze */
/** @typedef {{pts:THREE.Vector3[],d0:number,d1:number,kind:string}} Rail    Grindbare Linie */
/** @typedef {{d0:number,d1:number,side:number,off:number,hw:number,dh:number,kind:string,name:string,cover:boolean,wall:boolean}} Path
    Eigener Weg. kind: open | pipe | ice | mine. dh = Höhenversatz in der Mitte. cover = Tunnel, wall = versteckter Eingang */
/** @typedef {{d0:number,d1:number,a:number,b:number,lat:((d:number)=>number)|null,hw:number,top:(lat:number,d:number)=>number,wall:(number[]|null)}} Platform
    Fläche zum Landen. Entweder feste Grenzen a..b oder Mittellinie lat(d) mit halber Breite hw. wall = feste Hauswand */
class Course {
  constructor(){
    this.length=LEN; this.O=80; const n=LEN+this.O+2;
    this._y=new Float32Array(n);this._c=new Float32Array(n);this._w=new Float32Array(n);this._s=new Float32Array(n);
    let y=0;
    for(let i=0;i<n;i++){ const d=i-this.O; const flat=(d>8990&&d<10300)||(d>7060&&d<8010); let s=table(SLOPE,d)[0]+(.05*Math.sin(d/29)+.045*Math.sin(d/51+2))*U.smooth(100,200,d)*(flat?.25:1);
      for(const [a,l,h] of CLIFFS) if(d>a&&d<a+l) s+=h/l*(1-Math.cos((d-a)/l*Math.PI*2));
      y-=s; this._y[i]=y; const k=table(CURVE,d)[0]; this._c[i]=(i?this._c[i-1]:0)+k*(.27*Math.sin(d/125)+.15*Math.sin(d/61+1)); const p=table(PROFILE,d); this._w[i]=p[0];this._s[i]=p[1]; }
    /** @type {Kicker[]} */ this.kickers=[]; /** @type {Rail[]} */ this.rails=[]; /** @type {Platform[]} */ this.platforms=[];
    /** @type {{d:number,lat:number,r:number,x:number,y:number,z:number}[]} */ this.obstacles=[];
    this.pickups=[]; this.houses=[]; this.lamps=[]; this.rings=[]; this.decks=[]; this.blocks=[]; this.signs=[];
    /** @type {Path[]} */
    this.paths=[
      {d0:250, d1:960, side:-1,off:52,hw:13,dh:9,  kind:'open',name:'Gratweg'},
      {d0:470, d1:1040,side:1, off:42,hw:7, dh:0,  kind:'ice', name:'Eishöhle',cover:true,wall:true},
      {d0:1330,d1:2060,side:1, off:56,hw:13,dh:-7, kind:'open',name:'Blaue Schlucht'},
      {d0:1560,d1:2060,side:-1,off:44,hw:7, dh:0,  kind:'ice', name:'Gletschertunnel',cover:true,wall:true},
      {d0:2620,d1:3240,side:-1,off:48,hw:12,dh:10, kind:'open',name:'Couloir'},
      {d0:3860,d1:4560,side:1, off:52,hw:8, dh:0,  kind:'ice', name:'Kristallgang',cover:true,wall:true},
      {d0:4930,d1:5760,side:1, off:56,hw:13,dh:6,  kind:'open',name:'Waldweg'},
      {d0:5080,d1:5640,side:-1,off:44,hw:6.5,dh:0, kind:'mine',name:'Alter Stollen',cover:true,wall:true},
      {d0:6010,d1:6820,side:-1,off:54,hw:8, dh:4,  kind:'pipe',name:'Super-Pipe'},
      {d0:6060,d1:6800,side:1, off:54,hw:13,dh:-5, kind:'open',name:'Slalom'},
      {d0:8190,d1:8880,side:1, off:54,hw:13,dh:-9, kind:'open',name:'Unterer Weg'}];
    /** Tunnel über der Hauptpiste */
    this.tunnels=[{d0:1880,d1:1990,hw:19,h:14,kind:'ice'},{d0:9880,d1:10010,hw:17,h:11,kind:'city'}];
    this.avalanche={from:2430,to:3380};
    this._pathB={}; for(const p of this.paths) for(let i=(p.d0/50)|0;i<=(p.d1/50|0);i++)(this._pathB[i]=this._pathB[i]||[]).push(p);
    this.secrets=this.paths.filter(p=>p.wall);
    this._features();
  }
  _i(a,d){ d=U.clamp(d+this.O,0,a.length-1.001); const i=d|0; return a[i]+(a[i+1]-a[i])*(d-i); }
  cx(d){return this._i(this._c,d)} base(d){return this._i(this._y,d)} width(d){return this._i(this._w,d)} steep(d){return this._i(this._s,d)}
  /** Richtung der Strecke als Winkel (0 = geradeaus) */
  dir(d){ return Math.atan(this.cx(d+1)-this.cx(d)); }
  city(d){ return U.smooth(8985,9040,d)*(1-U.smooth(10230,10330,d)); }
  village(d){ return U.smooth(7030,7090,d)*(1-U.smooth(8000,8070,d)); }
  town(d){ return Math.max(this.city(d),this.village(d)); }
  pathsNear(d){ return this._pathB[(d/50)|0]||[]; }
  /** Mittellinie, Höhenversatz und Öffnung eines Wegs */
  pathLat(p,d){ const w=this.width(d),r=Math.min(150,(p.d1-p.d0)*.28),e=U.smooth(p.d0,p.d0+r,d)*(1-U.smooth(p.d1-r,p.d1,d)); return p.side*U.lerp(w*.5,w+p.off,e); }
  pathY(p,d){ return this.base(d)+p.dh*Math.sin(Math.PI*U.clamp((d-p.d0)/(p.d1-p.d0),0,1))**2; }
  secretAt(lat,d){ for(const p of this.pathsNear(d)) if(p.cover&&d>p.d0+80&&d<p.d1-80&&Math.abs(lat-this.pathLat(p,d))<p.hw+1.5) return p; return null; }
  /**
   * Nächstgelegener Korridor (Hauptpiste oder Weg).
   * @returns {{ex:number,c:number,w:number,path:(Path|null)}} ex = Meter außerhalb (negativ = innen)
   */
  corridor(lat,d){ const w=this.width(d); let b={ex:Math.abs(lat)-w,c:0,w,path:null}; for(const p of this.pathsNear(d)) if(d>p.d0+30&&d<p.d1-30){ const c=this.pathLat(p,d),ex=Math.abs(lat-c)-p.hw; if(ex<b.ex-.01&&b.ex>-2) b={ex,c,w:p.hw,path:p}; } return b; }
  /** Wandprofil: unten Halfpipe-Rundung, oben Berghang */
  _wall(e,s){ return e<=0?0:e<21?s*.028*e*e:s*(12.35+(e-21)*(e<60?.86:.7)+(e>=60?6.2:0)); }
  /**
   * Geländehöhe ohne Dächer. @param {number} lat @param {number} d @param {boolean} kick Schanzen mitrechnen
   */
  ground(lat,d,kick=true){
    const b=this.base(d),w=this.width(d),x=this.cx(d)+lat,s=this.steep(d),town=this.town(d);
    const swell=(U.noise(x*.03,d*.03)-.5)*U.lerp(1.5,.4,town);
    const e=Math.abs(lat)-w; let k=e>0?this._wall(e,s):0;
    /* Rolling: sanfte Querwellen auf breiten Pisten */
    let y=b+swell+(1-town)*(Math.sin(lat*.11+d*.021)*Math.sin(d*.013)*1.1*U.smooth(60,160,d));
    let ex=e; const near=this.pathsNear(d);
    let py=1e9; for(const p of near) if(d>p.d0&&d<p.d1){ const c=Math.abs(lat-this.pathLat(p,d)),q=c-p.hw; if(q<ex) ex=q; if(p.kind==='pipe'){ const o=this._pipeOpen(p,d),z=c<5?0:c<13?(c-5)*(c-5)*.115*o:7.36*o+(c>19?this._wall(c-19,.9):0); py=Math.min(py,this.pathY(p,d)-b+z); } else py=Math.min(py,this.pathY(p,d)-b+(q>0?this._wall(q,1.05):0)); }
    if(e>-w*.55&&py<k) k=py; else if(e>0&&py<k) k=py;
    if(ex>2){ const r=U.smooth(6,46,ex)*(1-town*.85); k+=r*Math.min(s,1.2)*(U.ridge(x*.019,d*.019,5)*30-5)+r*(U.fbm(x*.08,d*.08,3)-.45)*5; }
    y+=Math.min(k,150*s+25);
    if(kick) for(const q of this._kickNear(d)) { const v=this.kickH(q,lat,d); if(v>0) y=Math.max(y,this.kickBase(q,d)+v); }
    return y; }
  _pipeOpen(p,d){ return U.smooth(p.d0+90,p.d0+170,d)*(1-U.smooth(p.d1-170,p.d1-90,d)); }
  /** Freizuhaltender Bereich an Ein- und Ausfahrten der Wege (keine Bäume, keine Felsen) */
  clear(lat,d){ for(const p of this.pathsNear(d)) if((d<p.d0+185||d>p.d1-185)&&lat*p.side>0&&Math.abs(lat)<Math.abs(this.pathLat(p,d))+p.hw+6) return true; return false; }
  /** Super-Pipe an dieser Stelle? */
  pipeAt(lat,d){ for(const p of this.pathsNear(d)) if(p.kind==='pipe'&&this._pipeOpen(p,d)>.6){ const c=lat-this.pathLat(p,d); if(Math.abs(c)<26) return {p,c}; } return null; }
  _kickNear(d){ return this._kb[(d/50)|0]||[]; }
  kickBase(k,d){ return this.base(d)+k.up; }
  /** Höhe der Schanze über der Grundlinie, 0 = außerhalb */
  kickH(k,lat,d){ const u=(d-k.d)/k.len; if(u<=0||u>1) return 0; const e=k.w/2-Math.abs(lat-k.lat); if(e<=0) return 0; return k.h*u*u*(1.35-.35*u)*Math.min(1,e/.7)+.35*Math.min(1,u*6); }
  /** Weltposition auf dem Gelände */
  pos(lat,d,up=0,out=U.V()){ return out.set(this.cx(d)+lat,this.ground(lat,d)+up,-d); }

  /* ---------------- Streckeninhalt ---------------- */
  _features(){
    const P_=n=>this.paths.find(p=>p.name===n);
    /** Schanze; path = Name eines Wegs, dann zählt lat ab dessen Mitte */
    const K=(d,len,h,lat,w,path)=>{ let up=0,l=lat; if(path){ const p=P_(path),m=d+len/2; l+=this.pathLat(p,m); up=this.pathY(p,m)-this.base(m); } this.kickers.push({d,len,h,lat:l,w,up}); };
    K(180,20,4.5,0,12);K(430,22,5,-9,12);K(760,22,5,-8,14);K(1015,24,4.5,0,18);K(560,18,4,0,10,'Gratweg');K(800,18,4.5,0,10,'Gratweg');
    K(1300,20,4.5,-10,12);K(1660,24,6,6,14);K(2040,24,4,0,20);K(1560,18,4,0,10,'Blaue Schlucht');K(1800,20,5,0,11,'Blaue Schlucht');
    K(2480,24,6.5,-18,14);K(2480,24,6.5,18,14);K(2820,28,8,6,18);K(3120,28,8.5,-10,20);K(2900,18,4.5,0,10,'Couloir');
    K(3622,30,7,0,34);K(4680,22,5,0,16);
    K(4960,18,4.5,-8,11);K(5230,20,5,6,12);K(5440,20,4,0,18);K(5700,20,5,-6,12);K(5290,18,4.5,0,10,'Waldweg');K(5520,18,4.5,0,10,'Waldweg');
    K(5980,20,5,10,12);K(6240,22,6,-6,13);K(6480,22,6,8,13);K(6700,22,6,0,14);K(6840,24,4,0,20);K(6330,18,4.5,0,10,'Slalom');K(6560,18,4.5,0,10,'Slalom');
    /* Dorf: Rampen auf die Dächer */
    for(const [d,l] of [[7130,-14],[7130,14],[7400,-14],[7620,14],[7800,-14],[7880,14]]) K(d,20,6.5,l,8); K(7290,18,5,0,12);K(7690,18,5,0,12);
    K(8180,20,4.5,-8,12);K(8420,16,4,-14,9);K(8700,20,5.5,8,12);K(8480,18,4.5,0,10,'Unterer Weg');K(8700,18,4.5,0,10,'Unterer Weg');K(8895,22,4,0,22);
    /* Großstadt: Rampen in allen drei Straßen */
    for(const [d,l,h] of [[9080,-10,7],[9080,10,7],[9260,50,6.5],[9300,-50,6.5],[9420,11,7.5],[9560,-50,6.5],[9610,50,6.5],[9700,-11,7.5],[9820,50,6.5],[10060,-10,7],[10060,10,7]]) K(d,22,h,l,8); K(9210,18,5,0,9);K(9760,20,6,0,10);
    this._kb={}; for(const k of this.kickers) for(let i=(k.d/50)|0;i<=((k.d+k.len)/50|0);i++) (this._kb[i]=this._kb[i]||[]).push(k);

    /** Rail auf dem Boden: folgt dem Gelände, geglättet, damit sie auch quer über Rücken läuft */
    const R=(d0,d1,lat,kind='rail',up=1.35)=>{ const f=typeof lat==='function'?lat:()=>lat,n=Math.max(3,Math.ceil((d1-d0)/3)),h=[],D=[]; for(let i=0;i<=n;i++){ const d=U.lerp(d0,d1,i/n);D.push(d);h.push(this.ground(f(d),d,false)); } let q=h.map(v=>v+up); for(let r=0;r<5;r++) q=q.map((v,i)=>i&&i<n?Math.max(h[i]+up*.85,(q[i-1]+v*2+q[i+1])/4):v); this.rails.push({pts:D.map((d,i)=>U.V(this.cx(d)+f(d),q[i],-d)),d0,d1,kind}); };
    /** Linie von lat a nach b mit weichem Übergang */
    const S=(d0,d1,a,b)=>d=>U.lerp(a,b,U.smooth(d0,d1,d)); const pl=(n,o=0)=>{ const p=P_(n); return d=>this.pathLat(p,d)+o; };
    R(90,160,-7);R(260,400,9);R(330,470,S(330,470,-4,-46));R(600,740,d=>-7+5*Math.sin(d/24),'ice');R(640,770,pl('Gratweg',4));R(850,985,6);
    R(1210,1290,0);R(1420,1550,S(1420,1550,4,52));R(1500,1640,d=>-12+5*Math.sin(d/22),'ice');R(1640,1760,pl('Blaue Schlucht',-4));R(1760,1870,10);R(2130,2250,-6);
    R(2340,2440,8);R(2560,2700,d=>16*Math.sin(d/40));R(2700,2810,S(2700,2810,-22,-88),'ice');R(2880,3070,d=>18*Math.sin(d/48));R(3230,3400,d=>10*Math.cos(d/40),'ice');R(3500,3600,-8);
    R(3790,3900,9);R(4100,4230,d=>12*Math.sin(d/36),'log',1.5);R(4330,4480,-8,'ice');R(4590,4670,5);
    R(4840,4930,6,'log',1.5);R(5020,5160,S(5020,5160,6,68));R(5050,5140,-9,'log',1.5);R(5300,5420,d=>-6+6*Math.sin(d/25));R(5380,5500,pl('Waldweg',4),'log',1.5);R(5560,5680,9);R(5790,5880,-5,'log',1.5);
    R(6080,6200,-8);R(6120,6240,S(6120,6240,-17,-70));R(6330,6450,d=>8*Math.sin(d/25),'ice');R(6400,6520,pl('Slalom',-4));R(6570,6680,-9);R(6930,6990,0);
    R(7180,7280,0);R(7330,7395,-6);R(7430,7610,S(7430,7610,4,-4));R(7730,7860,5);R(7920,8005,0);
    R(8260,8380,8,'ice');R(8560,8680,pl('Unterer Weg',4));R(8780,8890,-7);
    for(const [a,b,l] of [[9120,9200,0],[9250,9400,-7],[9330,9410,6],[9470,9550,0],[9600,9690,8],[9800,9870,-6],[9890,10000,0],[10100,10230,0],[9130,9250,50],[9340,9460,-50],[9460,9600,50],[9640,9800,-50],[9900,10040,-50],[9900,10040,50]]) R(a,b,l);
    this._decks(); this._village(); this._city();

    /* Wegweiser an jeder offenen Abzweigung */
    for(const p of this.paths) if(!p.wall) this.signs.push({d:p.d0+22,lat:p.side*Math.min(this.width(p.d0+22)*.62,20),side:p.side,name:p.name});

    /* Einsammeln: nitro, boost, x2, uber, stat, crystal */
    const P=(kind,d,lat,up=1.3)=>this.pickups.push({kind,d,lat,up}),on=(n,d,o=0)=>this.pathLat(P_(n),d)+o;
    for(const [d,l] of [[340,-9],[1240,9],[2330,-10],[3300,12],[4720,0],[5200,-10],[5920,0],[6620,12],[7560,0],[8330,-9],[9050,0],[9440,-9],[9790,50],[10040,0]]) P('nitro',d,l);
    for(const [d,l] of [[130,8],[900,-10],[1480,0],[2200,8],[2760,-26],[3840,-12],[4560,8],[5110,12],[5760,8],[6300,-14],[7110,0],[7500,-34],[7900,34],[8620,-9],[9180,-50],[9320,50],[9660,-9],[9960,-50]]) P('boost',d,l);
    for(const [d,l] of [[700,12],[1950,-6],[2990,22],[4300,8],[5620,0],[6520,-9],[7760,-34],[8800,0],[9520,9]]) P('x2',d,l);
    for(const [d,l] of [[1130,0],[3450,0],[5830,0],[6970,8],[8970,0],[9730,0]]) P('uber',d,l);
    for(const p of this.paths){ const m=(p.d0+p.d1)/2; P(p.wall?'stat':'uber',m,this.pathLat(p,m)); P('nitro',p.d1-130,this.pathLat(p,p.d1-130)); P('boost',p.d0+170,this.pathLat(p,p.d0+170)); for(let d=p.d0+50;d<p.d1-30;d+=p.wall?17:26) P('crystal',d,this.pathLat(p,d)+(p.wall?0:5*Math.sin(d/22)),1); }
    P('stat',3150,-10,24);P('stat',7450,-27.5,0);P('stat',9500,0,0);
    for(const k of this.kickers){ for(let i=1;i<=5;i++) P('crystal',k.d+k.len+i*13,k.lat,k.h+k.up+3+i*2.4-i*i*.55); }
    for(const r of this.rails) for(let i=2;i<r.pts.length-1;i+=5){ const p=r.pts[i]; this.pickups.push({kind:'crystal',d:-p.z,lat:p.x-this.cx(-p.z),abs:p.y+1.2}); }
    /* Gleitringe über der Schlucht */
    for(let i=0;i<8;i++){ const d=3850+i*100; const y=U.lerp(this.base(3655)-6,this.base(4650)+45,(d-3655)/(4650-3655)); this.rings.push({d,lat:12*Math.sin(i*1.1),y}); }
    for(const p of this.pickups){ p.x=this.cx(p.d)+p.lat; p.z=-p.d; p.y=p.abs!==undefined?p.abs:(p.kind==='crystal'&&p.up>2?this.base(p.d)+p.up:this.surface(p.lat,p.d,p.up===0?1e5:this.base(p.d)+25).y*(1)+(p.up||1.3)); p.on=true; }
    for(const r of this.rings){ r.x=this.cx(r.d)+r.lat; r.z=-r.d; r.on=true; }
  }
  /** Brücken und Hochbahn. broken = Lücke in der Mitte */
  _decks(){ const D=(d0,d1,lat,hw,y0,y1,kind,arch=0)=>{ const f=typeof lat==='function'?lat:()=>lat,a=this.base(d0)+y0,b=this.base(d1)+y1,o={d0,d1,lat:f,hw,kind,wall:null,top:(l,d)=>{ const u=(d-d0)/(d1-d0); return U.lerp(a,b,u)+arch*4*u*(1-u); }}; this.decks.push(o); this.platforms.push(o); for(const s of [-1,1]){ const pts=[],n=Math.ceil((d1-d0)/4); for(let i=0;i<=n;i++){ const d=U.lerp(d0,d1,i/n),l=f(d)+s*(hw-.15); pts.push(U.V(this.cx(d)+l,o.top(0,d)+(kind==='wood'||kind==='red'?1.0:.75),-d)); } this.rails.push({pts,d0,d1,kind:'edge'}); } };
    /* Schlucht: zerbrochene Holzbrücken auf halber Höhe */
    D(3960,4060,-14,4,46,40,'wood');D(4085,4190,d=>-14+(d-4085)*.16,4,36,28,'wood');D(4230,4330,4,4,24,12,'wood');
    /* Gletscherbrücken: rote Bogenbrücke in der Mitte, darunter Eis */
    D(8210,8330,0,5.5,.4,.4,'red',9);D(8440,8560,-14,5,4.3,.4,'red',7);D(8590,8690,8,5,.4,5.9,'red',5);
    /* Stadt: Hochbahn mit Auffahrt, Querbrücken */
    D(9270,9310,-14,3.4,.2,9,'ramp');D(9310,9560,-14,3.4,9,10,'metro');D(9560,9640,-14,3.4,10,.4,'ramp');
    D(9470,9510,14,3.2,.2,8,'ramp');D(9510,9690,14,3.2,8,9,'metro');D(9690,9760,14,3.2,9,.3,'ramp'); }
  /** Alpendorf: zwei Häuserreihen mit Gassen und Straßen dahinter */
  _village(){ const r=U.rng(42); for(const side of [-1,1]){ let d=7110+(side>0?8:0); while(d<7985){ const L=13+r()*7,gap=9+r()*7,mid=d+L/2,in0=22,dep=11,H=7.2+r()*2.2,y0=this.base(mid),sl=(this.base(d+L)-this.base(d))/L*.55,half=dep/2+.7,cl=side*(in0+dep/2),rh=3.3; if(d+L>7985)break;
        const h={d0:d,d1:d+L,side,in0,dep,H,y0,sl,rh,cl,half,mid,tex:(r()*4)|0,balcony:r()<.5}; this.houses.push(h); const top=(lat,dd)=>y0+H+sl*(dd-mid)+rh*(1-Math.abs(lat-cl)/half)+.45;
        this.platforms.push({d0:d-.6,d1:d+L+.6,a:cl-half,b:cl+half,lat:null,hw:0,top,wall:[cl-dep/2,cl+dep/2]});
        const line=(l,up,a,b,kind)=>{ const pts=[];for(let i=0;i<=6;i++){const q=a+(b-a)*i/6;pts.push(U.V(this.cx(q)+l,up(q),-q));} this.rails.push({pts,d0:a,d1:b,kind}); };
        line(cl,q=>top(cl,q)+.12,d-.4,d+L+.4,'roof'); if(h.balcony) line(side*(in0-1.25),()=>y0+4.45,d+1.2,d+L-1.2,'balcony'); d+=L+gap; } }
    for(let d=7100;d<8000;d+=30) for(const s of [-1,1]) this.lamps.push({d:d+(s>0?15:0),lat:s*17.5}); }
  /** Großstadt: Boulevard, zwei Parallelstraßen, Blöcke mit Querstraßen. Nirgends eine Sackgasse. */
  _city(){ const r=U.rng(77); for(const side of [-1,1]){ let d=9110+(side>0?18:0),n=0; while(d<10190){ const L=26+r()*22,gap=17+r()*7; if(d+L>10200)break; const tun=d+L>9870&&d<10020,tall=tun||(n%3===2)||(r()<.15),in0=20,dep=20,mid=d+L/2,y0=this.base(mid),H=tall?34+r()*52:8.5+r()*5.5,cl=side*(in0+dep/2),sl=tall?0:(this.base(d+L)-this.base(d))/L*.8,top=(lat,dd)=>y0+H+sl*(dd-mid);
        this.blocks.push({d0:d,d1:d+L,side,cl,dep,H,y0,sl,mid,tall,tex:(r()*4)|0,row:0,seed:r()}); this.platforms.push({d0:d,d1:d+L,a:cl-dep/2,b:cl+dep/2,lat:null,hw:0,top,wall:[cl-dep/2,cl+dep/2]});
        if(!tall) for(const s of [-1,1]){ const l=cl+s*(dep/2-.2),pts=[]; for(let i=0;i<=8;i++){ const q=d+.3+(L-.6)*i/8; pts.push(U.V(this.cx(q)+l,top(l,q)+.9,-q)); } this.rails.push({pts,d0:d+.3,d1:d+L-.3,kind:'kante'}); }
        d+=L+gap;n++; } d=9010; while(d<10260){ const L=24+r()*30; this.blocks.push({d0:d,d1:d+L,side,cl:side*(72+r()*4),dep:26,H:40+r()*95,y0:this.base(d+L/2),sl:0,mid:d+L/2,tall:true,tex:(r()*4)|0,row:1,seed:r()}); d+=L+2+r()*5; } }
    /* Lichterkabel über dem Boulevard */
    for(const [a,b,l] of [[9040,9110,0],[9160,9260,8],[9400,9470,3],[9560,9640,2],[9770,9870,0],[10020,10110,-6]]){ const pts=[],n=30; for(let i=0;i<=n;i++){ const d=U.lerp(a,b,i/n); pts.push(U.V(this.cx(d)+l,U.lerp(this.base(a),this.base(b),i/n)+8.4-Math.sin(i/n*Math.PI)*1.2,-d)); } this.rails.push({pts,d0:a,d1:b,kind:'cable'}); }
    for(let d=9050;d<10250;d+=34) for(const l of [-17.6,17.6,-43,43]) if(!(d>9870&&d<10020&&Math.abs(l)<20)) this.lamps.push({d:d+(l>0?17:0),lat:l,city:true}); }
  /**
   * Oberfläche, auf der man an (lat,d) aus Höhe y landet (Boden, Dach oder Brücke).
   * @returns {{y:number,plat:(Platform|null)}}
   */
  surface(lat,d,y){ let h=this.ground(lat,d),pl=null; for(const p of this._platNear(d)) if(d>=p.d0&&d<=p.d1&&(p.lat?Math.abs(lat-p.lat(d))<=p.hw:lat>=p.a&&lat<=p.b)){ const t=p.top(lat,d); if(y>=t-1.3&&t>h){h=t;pl=p;} } return {y:h,plat:pl}; }
  _platNear(d){ if(!this._pb){ this._pb={}; for(const p of this.platforms) for(let i=(p.d0/50)|0;i<=(p.d1/50|0);i++)(this._pb[i]=this._pb[i]||[]).push(p); } return this._pb[(d/50)|0]||[]; }
  railsNear(d){ if(!this._rb){ this._rb={}; for(const r of this.rails) for(let i=(r.d0/50)|0;i<=(r.d1/50|0);i++)(this._rb[i]=this._rb[i]||[]).push(r); } return this._rb[(d/50)|0]||[]; }
  /** Deckenhöhe über einem Punkt (Tunnel, Brücke) oder Infinity; hält die Kamera drinnen */
  ceiling(lat,d,y){ let m=Infinity; const s=this.secretAt(lat,d); if(s&&d>s.d0+100&&d<s.d1-100) m=this.pathY(s,d)+6.6; for(const t of this.tunnels) if(d>t.d0-2&&d<t.d1+2&&Math.abs(lat)<t.hw) m=Math.min(m,this.base(d)+t.h*.78); for(const p of this.decks) if(d>=p.d0&&d<=p.d1&&Math.abs(lat-p.lat(d))<p.hw+.6){ const t=p.top(0,d)-.9; if(y<t+1) m=Math.min(m,t-.4); } return m; }
  /** Name des aktuellen Abschnitts */
  sectionName(d,lat=0){ const c=this.corridor(lat,d); if(c.path&&c.ex<4) return c.path.name; const t=Game.TRACKS.find(t=>d>=t.from&&d<t.to); return t?t.name:'Ziel'; }
}
Game.Course=Course;
}
