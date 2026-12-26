/* =====================================================================
   09-input-audio.js  –  Tastatur, PS4-Controller, Touch und Klänge
   ===================================================================== */
{
/** @typedef {{steer:number,pitch:number,jump:boolean,boost:boolean,wingP:boolean,grab:number,look:boolean,resetP:boolean,pauseP:boolean,nav:string}} InputState
    Endung P = nur im Moment des Drückens wahr. */
class Input {
  constructor(){ this.k={};this.prev={};this.touch={steer:0,pitch:0};this.pad='';this.state={steer:0,pitch:0,jump:false,boost:false,wingP:false,grab:-1,look:false,resetP:false,pauseP:false,nav:''}; this.blocked=false; const use=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
    addEventListener('keydown',e=>{ if(use.includes(e.code)&&Game.playing)e.preventDefault(); this.k[e.code]=true; }); addEventListener('keyup',e=>{this.k[e.code]=false;}); addEventListener('blur',()=>{this.k={};});
    addEventListener('gamepadconnected',e=>{this.pad=e.gamepad.id;}); addEventListener('gamepaddisconnected',()=>{this.pad='';}); }
  _pad(){ try{ const l=navigator.getGamepads?navigator.getGamepads():[]; for(const g of l) if(g&&g.connected&&g.buttons.length>=10){ this.pad=g.id; return g; } }catch(e){ this.blocked=true; } return null; }
  /** Einmal pro Bild aufrufen */
  poll(){ const k=this.k,g=this._pad(),t=this.touch,s=this.state,b=i=>!!(g&&g.buttons[i]&&(g.buttons[i].pressed||g.buttons[i].value>.4)),ax=i=>{ const v=g?g.axes[i]||0:0; return Math.abs(v)<.16?0:v; };
    const c=(v)=>Math.max(-1,Math.min(1,v)); s.steer=c((k.ArrowRight||k.KeyD?1:0)-(k.ArrowLeft||k.KeyA?1:0)+ax(0)+(b(15)?1:0)-(b(14)?1:0)+t.steer); s.pitch=c((k.ArrowDown||k.KeyS?1:0)-(k.ArrowUp||k.KeyW?1:0)+ax(1)+(b(13)?1:0)-(b(12)?1:0)+t.pitch);
    s.jump=!!(k.Space||b(0)||t.jump); s.boost=!!(k.ShiftLeft||k.ShiftRight||b(2)||t.boost); s.grab=k.Digit1||k.KeyJ||b(4)?0:k.Digit2||k.KeyK||b(5)?1:k.Digit3||k.KeyL||b(6)?2:k.Digit4||k.KeyU||b(7)?3:t.grab?0:-1; s.look=!!(k.KeyB||b(11));
    const now={wing:!!(k.KeyE||b(3)||t.wing),reset:!!(k.KeyR||b(1)&&Game.playing),pause:!!(k.Escape||k.KeyP||b(9)),up:!!(b(12)||ax(1)<-.6),down:!!(b(13)||ax(1)>.6),left:!!(b(14)||ax(0)<-.6),right:!!(b(15)||ax(0)>.6),ok:b(0),back:b(1),l1:b(4),r1:b(5)}; const e=n=>now[n]&&!this.prev[n];
    s.wingP=e('wing');s.resetP=e('reset');s.pauseP=e('pause');s.nav=['up','down','left','right','ok','back','l1','r1'].find(e)||''; this.prev=now; return s; }
  /** Vibration, falls der Controller sie kann */
  rumble(a,ms){ try{ const g=this._pad(); g&&g.vibrationActuator&&g.vibrationActuator.playEffect('dual-rumble',{duration:ms,strongMagnitude:a,weakMagnitude:a*.6}); }catch(e){} }
}
Game.Input=Input;
/** Alle Klänge werden erzeugt, es gibt keine Tondateien. */
class Sound {
  start(){ if(this.ctx){ this.ctx.resume&&this.ctx.resume(); return; } try{ const C=window.AudioContext||window.webkitAudioContext,x=this.ctx=new C(); this.out=x.createGain(); this.out.gain.value=.5; this.out.connect(x.destination); const n=x.sampleRate*2,b=this.nb=x.createBuffer(1,n,x.sampleRate),a=b.getChannelData(0); for(let i=0;i<n;i++)a[i]=Math.random()*2-1; this.wind=this._loop('bandpass',500,.6);this.snow=this._loop('highpass',2600,.5);this.rail=this._loop('bandpass',2400,9);this.low=this._loop('lowpass',95,.7); }catch(e){ this.ctx=null; } }
  _loop(type,f,q){ const x=this.ctx,s=x.createBufferSource(),l=x.createBiquadFilter(),g=x.createGain(); s.buffer=this.nb;s.loop=true;l.type=type;l.frequency.value=f;l.Q.value=q;g.gain.value=0;s.connect(l);l.connect(g);g.connect(this.out);s.start(0,Math.random()); return {l,g}; }
  /** @param {Game.Player} p */
  update(p,on,wind,gap){ if(!this.ctx)return; const t=this.ctx.currentTime,v=Math.min(1,p.speed/85),set=(o,g)=>o.g.gain.setTargetAtTime(on?g:0,t,.07); set(this.wind,.05+v*v*.55+wind*.008+(p.state==='glide'?.15:0)); this.wind.l.frequency.setTargetAtTime(320+v*1100,t,.1); set(this.snow,p.state==='ground'?(.03+v*.10+Math.abs(p.steer)*.16*v):0); set(this.rail,p.state==='grind'?.5:0); set(this.low,(p.boosting?.55:0)+(gap<200?Math.max(0,1-gap/200)*1.6:0)); }
  _tone(f,t0,len,type='triangle',vol=.16,to=0){ const x=this.ctx,o=x.createOscillator(),g=x.createGain(),t=x.currentTime+t0; o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(this.out);o.start(t);o.stop(t+len+.02); }
  play(n){ if(!this.ctx||!Game.store.data.sound)return; const q=(...a)=>this._tone(...a); if(n==='crystal'){ this._c=((this._c||0)+1)%5; q([880,988,1109,1319,1480][this._c],0,.16,'sine',.09); } else if(n==='item'){ q(520,0,.1);q(780,.07,.12);q(1040,.14,.2); } else if(n==='jump')q(190,0,.18,'sine',.2,420); else if(n==='land')q(120,0,.16,'sine',.35,48); else if(n==='crash'){ q(170,0,.4,'sawtooth',.18,40);q(90,.08,.4,'square',.1,35); } else if(n==='uber')[392,523,659,784,1047].forEach((f,i)=>q(f,i*.08,.35,'sawtooth',.09)); else if(n==='bank'){ q(660,0,.12);q(990,.09,.22); } else if(n==='rumble')q(60,0,1.4,'sawtooth',.2,34); else if(n==='wall')for(let i=0;i<6;i++)q(1200+Math.random()*2200,i*.03,.2,'triangle',.08,500); }
}
Game.audio=new Sound();
}
