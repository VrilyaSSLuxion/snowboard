/* =====================================================================
   07-player.js  –  Fahrphysik (kennt weder Grafik noch Menü)
   Zustände: ground, air, grind, glide, crash
   Meldet Ereignisse über player.on(name, daten): jump, land, crash,
   grindStart, grindEnd, bump, secret, wall
   ===================================================================== */
{
const T=THREE,U=Game.U,V=U.V,KMH=1/3.6;
class Player {
  /** @param {Game.Course} course */
  constructor(course){ this.c=course; this.S=Game.store; this.pos=V();this.quat=new T.Quaternion(); this.on=()=>{}; this._q=new T.Quaternion();this._m=new T.Matrix4(); this.reset(10); }
  get cfg(){return this.S.data.trainer}
  get d(){return -this.pos.z} get lat(){return this.pos.x-this.c.cx(-this.pos.z)}
  /** Figur an Meter d setzen. @param {number} d @param {number} v Starttempo in m/s */
  reset(d,v=12,lat=0){ this.c.pos(lat,d,0,this.pos); this.v=v; this.head=this.c.dir(d); this.vy=-.4*v; this.state='ground'; this.spin=this.flip=0; this.spinV=this.flipV=0; this.steer=this.pitch=0; this.charge=0; this.grab=-1; this.uberTrick=false; this.boost=this.boost===undefined?60:Math.max(60,this.boost); this.nitro=0; this.glideE=1; this.boosting=false; this.normal=V(0,1,0); this.cool=0; this.railCool=0; this.lastRail=null; this.sideT=0; this.crashT=0; this.airT=0; this.rail=null; this.bal=0;this.balV=0; this.height=0; this.uberOn=false; this.shake=0; this._orient(1); }
  get speed(){ return this.state==='air'||this.state==='glide'?Math.hypot(this.v,this.vy):this.v*Math.hypot(1,this.slope||0); }
  /**
   * Ein Bild weiter. @param {number} dt @param {Game.InputState} inp
   */
  update(dt,inp){ const n=Math.max(1,Math.ceil(dt/(1/120))),h=dt/n; this._edges(inp); for(let i=0;i<n;i++) this._step(h,inp); this._orient(1-Math.exp(-dt*(this.state==='ground'?14:22))); }
  _edges(inp){ if(inp.wingP){ if(this.state==='air'&&this.glideE>.03) this._glide(); else if(this.state==='glide'){ this.state='air'; this.spin=this.flip=0; } } }
  _glide(){ this.state='glide'; this.spin=this.flip=this.spinV=this.flipV=0; this.on('glide'); }
  _step(dt,inp){ const c=this.c,cfg=this.cfg; this.steer+=(inp.steer-this.steer)*Math.min(1,dt*9); this.pitch+=(inp.pitch-this.pitch)*Math.min(1,dt*9); this.cool=Math.max(0,this.cool-dt); this.railCool=Math.max(0,this.railCool-dt); this.lastT=Math.max(0,(this.lastT||0)-dt); this.nitro=Math.max(0,this.nitro-dt); this.shake=Math.max(0,this.shake-dt*2);
    /* Boost */
    const inf=cfg.boostInf||this.uberOn; this.boosting=(inp.boost&&(inf||this.boost>0)||this.nitro>0)&&this.state!=='crash'; if(inp.boost&&!inf&&this.nitro<=0&&this.state!=='crash') this.boost=Math.max(0,this.boost-dt*100/(cfg.boostTime*this.S.bonus('boost')));
    const sb=this.S.bonus('speed'); this.vmax=(this.boosting?cfg.boostSpeed*(this.nitro>0?1.12:1):cfg.topSpeed)*KMH*sb;
    this[{ground:'_ground',air:'_air',grind:'_grind',glide:'_glideStep',crash:'_crash'}[this.state]](dt,inp);
    this.pos.z=Math.max(-(c.length-30),Math.min(40,this.pos.z)); this._collide(); }
  _accel(dt,slope){ const v=this.v,m=this.vmax; if(v>m) this.v-=(v-m)*Math.min(1,dt*.45); else this.v+=((12*slope/Math.hypot(1,slope)+2.6)+(this.boosting?17*this.cfg.boostPower:0))*(1-(v/m)**2)*dt; this.v=Math.max(3,this.v); }
  _move(dt){ this.pos.x+=Math.sin(this.head)*this.v*dt; this.pos.z-=Math.cos(this.head)*this.v*dt; }
  _guide(dt,k){ /* Lenkhilfe: folgt dem Korridor, in dem man gerade ist (Hauptpiste oder Weg) */
    const c=this.c,d=this.d,lat=this.lat,q=c.corridor(lat,d),town=c.town(d)>.5; let dir=c.dir(d); if(q.path) dir=Math.atan((c.cx(d+4)+c.pathLat(q.path,d+4)-c.cx(d)-c.pathLat(q.path,d))/4);
    this.head+=(dir-this.head)*Math.min(1,dt*k*(1-Math.min(1,Math.abs(this.steer))*.9)); this.head=U.clamp(this.head,dir-1.3,dir+1.3);
    const lim=town?-1:32; if(q.ex>lim){ const s=Math.sign(lat-q.c),o=q.ex-lim; this.head-=s*Math.min(3.2,o*.24)*dt; const hard=town?1:24; if(o>hard) this.pos.x-=s*(o-hard)*Math.min(1,dt*5); }
    const cv=c.secretAt(lat,d); if(cv){ const L=c.pathLat(cv,d),e=lat-L; if(Math.abs(e)>cv.hw-1) this.pos.x-=(e-Math.sign(e)*(cv.hw-1))*Math.min(1,dt*8); }
    for(const t of c.tunnels) if(d>t.d0&&d<t.d1&&Math.abs(lat)>t.hw-1&&Math.abs(lat)<t.hw+3) this.pos.x-=(lat-Math.sign(lat)*(t.hw-1))*Math.min(1,dt*8); }
  _ground(dt,inp){ const c=this.c,v=this.v; this.head+=this.steer*(1.6-.95*Math.min(1,v/85))*dt;
    /* Hangabtrieb: an der Wand zieht es einen zurück in die Rinne */ const n=this.normal,side=n.x*Math.cos(this.head)+n.z*Math.sin(this.head); this.head+=side*17/Math.max(13,v)*dt; this._guide(dt,.75);
    if(this.pitch>.4&&!this.boosting) this.v-=this.v*.55*dt*this.pitch; this.v-=Math.abs(this.steer)*v*.045*dt;
    const y0=this.pos.y; let vy0=this.vy; this._move(dt); const s=c.surface(this.lat,this.d,y0),y1=s.y; const vy1=U.clamp((y1-y0)/dt,-140,this.v*.8+2); this.slope=-vy1/Math.max(3,this.v); this._accel(dt,U.clamp(this.slope,-.7,1.2));
    const G=18*this.cfg.gravity,cap=this.v*(c.pipeAt(this.lat,this.d)?.42:.58)+2; if(vy0>cap) vy0=cap; /* Absprung nie steiler als die Schanze es erlaubt */
    const free=y0+vy0*dt-.5*G*dt*dt; this.plat=s.plat;
    if(vy1<vy0-G*1.9*dt&&free-y1>.012+(this.v<10?.3:0)){ this.vy=vy0; this.pos.y=free; this._takeoff(); }
    else { this.vy=vy1; this.pos.y=y1; this._normal(); this.glideE=Math.min(1,this.glideE+dt*.35); this.height=0; }
    if(inp.jump) this.charge=Math.min(1,this.charge+dt*1.9); else if(this.charge>0&&this.state==='ground') this._jump(); this._tryRail(); }
  _jump(){ this.vy+=(6.5+6*this.charge)*this.cfg.jump*this.S.bonus('air'); this.pos.y+=.05; this.on('jump',this.charge); this._takeoff(); this.jumped=true; }
  _takeoff(){ this.state='air'; this.jumped=false; this.airT=0; this.spin=this.flip=0; this.spinV=this.flipV=0; this.rail=null; this.cool=Math.max(this.cool,.12); this.y0=this.pos.y; this.x0=this.pos.x;this.z0=this.pos.z; }
  _air(dt,inp){ const G=18*this.cfg.gravity; this.airT+=dt; if(inp.jump&&this.charge>0) this.charge=0; this.vy-=G*dt; this.head+=this.steer*.25*dt; const w=Math.max(35*KMH,this.v); this.v+=(this.boosting?9*this.cfg.boostPower*(this.v<this.vmax?1:0):0)*dt; this._guide(dt,.8); { /* Super-Pipe: nach dem Absprung wieder zurück über die Rinne */ const q=this.c.pipeAt(this.lat,this.d); if(q){ const a=Math.atan((this.c.cx(this.d+4)+this.c.pathLat(q.p,this.d+4)-this.c.cx(this.d)-this.c.pathLat(q.p,this.d))/4); this.head+=(a-this.head)*Math.min(1,dt*4.5); const o=Math.abs(q.c)-11; if(o>0) this.pos.x-=Math.sign(q.c)*(1.5+o*1.9)*dt; } } this._move(dt); this.pos.y+=this.vy*dt;
    const sp=this.cfg.spin*this.S.bonus('spin'),kk=Math.min(1,dt*6); this.spinV+=(inp.steer*6.4*sp-this.spinV)*kk; this.flipV+=(inp.pitch*5.6*sp-this.flipV)*kk; this.spin+=this.spinV*dt; this.flip+=this.flipV*dt; this.grab=inp.grab; this.uberTrick=this.grab>=0&&this.uberOn;
    const s=this.c.surface(this.lat,this.d,this.pos.y-this.vy*dt); this.height=this.pos.y-s.y;
    /* Landehilfe: kurz vor dem Boden zur nächsten aufrechten Lage drehen */
    const tl=this.height/Math.max(4,-this.vy+this.v*.3); if(tl<.55&&this.vy<4){ const f=Math.round(this.flip/(2*Math.PI))*2*Math.PI,q=Math.round(this.spin/Math.PI)*Math.PI,a=Math.min(1,dt*(Math.abs(inp.pitch)>.4?1.5:8)); this.flip+=(f-this.flip)*a; this.spin+=(q-this.spin)*Math.min(1,dt*(Math.abs(inp.steer)>.4?2:9)); }
    if(this.height<=0) this._land(s); else this._tryRail(); }
  _land(s){ this.pos.y=s.y; const f=this.flip-Math.round(this.flip/(2*Math.PI))*2*Math.PI; const vyG=(this.c.surface(this.lat,this.d+.5,s.y+1).y-s.y)*2*this.v; const hit=Math.max(0,vyG-this.vy); const ok=this.cfg.noCrash||(Math.abs(f)<1.05&&!(this.grab>=0&&this.uberTrick&&this.height<-.5)); this.plat=s.plat; this.vy=U.clamp(vyG,-60,30); this.shake=Math.min(1,hit/45); const info={air:this.airT,dist:Math.hypot(this.pos.x-(this.x0||0),this.pos.z-(this.z0||0)),drop:(this.y0||0)-this.pos.y,hit,ok,plat:s.plat}; this.grab=-1;this.uberTrick=false; this.state='ground'; this.charge=0; this.spin=this.flip=0; if(ok){ this.v*=1-Math.min(.18,hit/400); this.on('land',info); } else this.crash(); }
  crash(){ if(this.state==='crash')return; if(this.cfg.noCrash){ this.v*=.75; return; } this.state='crash'; this.crashT=1.15; this.grab=-1;this.uberTrick=false; this.shake=1; this.on('crash'); }
  _crash(dt){ this.crashT-=dt; this.v+=(9-this.v)*Math.min(1,dt*1.6); this._guide(dt,2); this._move(dt); { /* sanft zurück auf die Piste schieben */ const q=this.c.corridor(this.lat,this.d),w=q.w*.7,l=this.lat-q.c; if(Math.abs(l)>w&&this.c.town(this.d)<.5) this.pos.x-=(l-Math.sign(l)*w)*Math.min(1,dt*2.6); } this.cool=1; const s=this.c.surface(this.lat,this.d,this.pos.y+1); this.vy-=18*dt; this.pos.y+=this.vy*dt; if(this.pos.y<s.y){ this.pos.y=s.y; this.vy=0; } this.flip-=dt*11*Math.max(0,this.crashT); this.spin+=dt*5*Math.max(0,this.crashT); if(this.crashT<=0){ if(this.pos.y>s.y+1){ this.state='air'; this.flip=this.spin=0; this.airT=0; return; } this.state='ground'; this.flip=this.spin=0; this.pos.y=s.y; this.vy=0; this.v=Math.max(this.v,11); } }
  _glideStep(dt,inp){ const cfg=this.cfg,c=this.c,E=this.glideE; if(!cfg.glideInf) this.glideE=Math.max(0,E-dt/18); this.head+=this.steer*.9*dt; this._guide(dt,.7);
    /* Gleitzahl sinkt mit der Zeit. Außerdem verliert man immer Höhe gegenüber dem Hang.
       pitch<0 = Nase runter (schneller), pitch>0 = hochziehen (kostet Tempo, danach sackt man durch) */
    const r=cfg.glide*this.S.bonus('glide')*(.55+.45*E),dive=Math.max(0,-this.pitch),up=Math.max(0,this.pitch),vt=(this.boosting?84:58)+dive*26; this.v+=(vt-this.v)*dt*(up>.2?.12:.6)-up*this.v*.3*dt; const d=this.d,hang=(c.base(d)-c.base(d+70))/70,flare=up*Math.max(0,this.v-30)*.42,stall=Math.max(0,34-this.v)*.5;
    const sink=-Math.max(this.v/r,this.v*hang+3.2+4*(1-E))*(1+dive*1.5)+flare-stall; this.vy+=(sink-this.vy)*Math.min(1,dt*1.9); this._move(dt); this.pos.y+=this.vy*dt; this.airT+=dt;
    const s=c.surface(this.lat,this.d,this.pos.y+1); this.height=this.pos.y-s.y; if(this.height<=0){ this.flip=0; this._land(s); } else if(this.glideE<=0){ this.state='air'; this.spin=this.flip=0; } else this._tryRail(); }
  /** Punkt auf einer Rail an Meter d */
  railAt(r,d,out){ const f=U.clamp((d-r.d0)/(r.d1-r.d0),0,1)*(r.pts.length-1),i=Math.min(r.pts.length-2,f|0); return out.lerpVectors(r.pts[i],r.pts[i+1],f-i); }
  _tryRail(){ if(this.railCool>0||this.state==='crash')return; const d=this.d,p=this._rp||(this._rp=V()),mg=this.cfg.magnet,gr=this.state==='ground'; for(const r of this.c.railsNear(d)){ if(d<r.d0||d>r.d1-3)continue; const solid=r.kind==='rail'||r.kind==='ice'||r.kind==='log'; if(gr&&!solid)continue; if(r===this.lastRail&&this.lastT>0)continue; this.railAt(r,d,p); const dx=Math.abs(this.pos.x-p.x),dy=this.pos.y-p.y; let ok;
      /* Vom Boden: die Stange ist fest, wer sie berührt, steigt auf. Aus der Luft: nur bewusst, also fallend und nah dran. */
      if(gr) ok=dx<.95&&dy>-2.3&&dy<.6; else ok=dx<mg*(solid||r.kind==='cable'?1:.65)&&dy>-1.1&&dy<1.35+Math.max(0,-this.vy)*.02&&this.vy<(solid?5:1)&&(solid||this.airT>.3);
      if(ok){ const flipOk=Math.abs(this.flip-Math.round(this.flip/(2*Math.PI))*2*Math.PI)<1.3||this.cfg.noCrash; if(!flipOk)return; this.state='grind'; this.rail=r; this.grab=-1; this.uberTrick=false; this.flip=0; this.spin=0; this.charge=0; this.sideT=0; this.grindT=0; this.bal=(Math.random()-.5)*.2;this.balV=0; this.on('grindStart',{kind:r.kind,air:gr?0:this.airT}); return; } } }
  _grind(dt,inp){ const r=this.rail,p=this._rp; let d=this.d; this.railAt(r,d,p); const h0=p.y,x0=p.x; this.railAt(r,d+2,p); this.slope=U.clamp((h0-p.y)/2,-.4,1); this.head=Math.atan((p.x-x0)/2); d+=Math.cos(this.head)*this.v*dt; this._accel(dt,this.slope+.08); this.airT=0; this.grindT+=dt; this.glideE=Math.min(1,this.glideE+dt*.2);
    if(d>=r.d1){ this.pos.copy(r.pts[r.pts.length-1]); this._leave(1.2,false); return; } const y0=this.pos.y; this.railAt(r,d,p); this.pos.x+=(p.x-this.pos.x)*Math.min(1,dt*18); this.pos.y+=(p.y-this.pos.y)*Math.min(1,dt*26); this.pos.z=-d; this.vy=(this.pos.y-y0)/dt;
    if(this.cfg.balance){ this.balV+=(this.bal*2.6+(Math.random()-.5)*5+inp.steer*5.5)*dt/this.S.bonus('grind'); this.bal+=this.balV*dt; if(Math.abs(this.bal)>1){ this._leave(0,false); this.crash(); return; } }
    else { /* länger zur Seite drücken = absteigen */ this.sideT=Math.abs(inp.steer)>.6?this.sideT+dt:0; if(this.sideT>.32&&this.grindT>.35){ const s=Math.sign(inp.steer); this._leave(2.2,false); this.pos.x+=s*1.25; this.head+=s*.28; return; } }
    if(inp.jump) this.charge=Math.min(1,this.charge+dt*2.2); else if(this.charge>0) this._leave((7+5*this.charge)*this.cfg.jump*this.S.bonus('air'),true); }
  _leave(vy,jumped){ this.on('grindEnd'); this.charge=0; this.lastRail=this.rail; this.lastT=1.2; const b=Math.max(-12,this.vy); this._takeoff(); this.jumped=jumped; this.vy=Math.max(-3,b*.35)+vy; this.railCool=jumped?.22:.7; }
  /** Hindernisse und Hauswände */
  _collide(){ const c=this.c,d=this.d,o=c.obstacles; if(this.state!=='grind'){ let a=0,b=o.length; while(a<b){ const m=(a+b)>>1; if(o[m].d<d-2.5)a=m+1; else b=m; } for(;a<o.length&&o[a].d<d+2.5;a++){ const q=o[a],dx=this.pos.x-q.x,dz=this.pos.z-q.z,R=q.r+.55; if(dx*dx+dz*dz<R*R&&this.pos.y<q.y+q.h&&this.cool<=0){ this.pos.x+=(dx>=0?1:-1)*(R+.6); const fast=this.v>17; this.v*=.55; this.cool=.5; this.shake=.8; this.on('bump',q.kind); if(fast) this.crash(); break; } } }
    /* Hauswände: seitlich rutscht man entlang, frontal prallt man ab und dreht zur nächsten Lücke */
    if(c.town(d)>.3) for(const p of c._platNear(d)){ if(!p.wall||d<p.d0-.4||d>p.d1+.4)continue; const lat=this.lat,a=p.wall[0]-.6,b=p.wall[1]+.6; if(lat<=a||lat>=b||this.pos.y>=p.top(lat,d)-1.4||this.state==='grind')continue; const side=lat-a<b-lat?-1:1,pen=side<0?lat-a:b-lat,front=d-(p.d0-.4);
      if(front<pen&&front<3.5){ this.pos.z=-(p.d0-.45); const hard=this.v>14; if(hard){ this.on('bump','haus'); this.shake=.8; } this.v=Math.max(7,this.v*(hard?.35:.98)); this.head=c.dir(d)+side*1.25; }
      else { this.pos.x+=side*pen; if(Math.sign(this.head-c.dir(d))===-side){ this.head=c.dir(d)+side*.04; if(pen>.25){ this.v*=.96; } } } } }
  _normal(){ const c=this.c,p=this.pos,e=.9,f=(x,d)=>c.surface(x-c.cx(d),d,p.y+.6).y,d=this.d; const gx=(f(p.x+e,d)-f(p.x-e,d))/(2*e),gz=(f(p.x,d+e)-f(p.x,d-e))/(2*e); this.normal.set(-U.clamp(gx,-1.2,1.2),1,U.clamp(gz,-2,2)).normalize(); }
  /** Blickrichtung aus Zustand ableiten */
  _orient(k){ const up=V(0,1,0),f=V(Math.sin(this.head),0,-Math.cos(this.head)); if(this.state==='ground') up.copy(this.normal); else if(this.state==='grind'){ f.y=-(this.slope||.3)*.8; } else if(this.state==='air'){ f.y=U.clamp(this.vy/Math.max(12,this.v),-.55,.4)*.7; } else if(this.state==='glide') f.y=U.clamp(this.vy/Math.max(12,this.v),-.8,.4);
    const z=f.clone().negate().normalize(),x=V().crossVectors(up,z).normalize(); const y=V().crossVectors(z,x); this._m.makeBasis(x,y,z); this._q.setFromRotationMatrix(this._m); if(!this._base)this._base=this._q.clone(); this._base.slerp(this._q,k); this.quat.copy(this._base); const tmp=this._t||(this._t=new T.Quaternion()); 
    let sp=-this.spin; if(this.state==='grind') sp=Math.PI*.42; if(this.state==='air'||this.state==='crash'){ tmp.setFromAxisAngle(V(1,0,0),this.flip); this.quat.multiply(tmp); } tmp.setFromAxisAngle(V(0,1,0),sp); this.quat.multiply(tmp); if(this.flip&&this.state!=='ground'){ /* um die Körpermitte drehen */ const o=V(0,1.1,0),w=o.clone().applyQuaternion(this.quat); this.offset=o.sub(w); } else this.offset=null; }
}
Game.Player=Player;
}
