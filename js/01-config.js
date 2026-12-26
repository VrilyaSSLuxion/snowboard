/* =====================================================================
   01-config.js  –  Einstellungen und Spieldaten (keine Logik)
   Abhängigkeiten: keine. Alles hängt am globalen Objekt "Game".
   ===================================================================== */
window.Game = {};
{
/**
 * Trainer-Einstellungen. Jeder Eintrag wird automatisch zu einem Regler/Schalter im Menü.
 * @typedef {{key:string,name:string,min?:number,max?:number,step?:number,def:(number|boolean),unit?:string}} Setting
 */
Game.TRAINER = [
  {key:'jump',      name:'Sprunghöhe',            min:.3,max:5,  step:.1, def:1,   unit:'x'},
  {key:'topSpeed',  name:'Höchsttempo ohne Boost',min:80,max:400,step:10, def:190, unit:'km/h'},
  {key:'boostSpeed',name:'Höchsttempo mit Boost', min:120,max:700,step:10,def:300, unit:'km/h'},
  {key:'boostPower',name:'Boost-Stärke',          min:.3,max:4,  step:.1, def:1,   unit:'x'},
  {key:'boostTime', name:'Boost-Dauer',           min:1,max:30,  step:1,  def:6,   unit:'s'},
  {key:'boostInf',  name:'Unendlich Boost',       def:false},
  {key:'gravity',   name:'Schwerkraft',           min:.2,max:2,  step:.05,def:1,   unit:'x'},
  {key:'spin',      name:'Drehtempo in der Luft', min:.4,max:3,  step:.1, def:1,   unit:'x'},
  {key:'glide',     name:'Gleitweite Wingsuit',   min:1.5,max:12, step:.5, def:3.5,   unit:'m je m'},
  {key:'glideInf',  name:'Unendlich gleiten',     def:false},
  {key:'uberInf',   name:'Über-Modus immer an',   def:false},
  {key:'noCrash',   name:'Nie stürzen',           def:false},
  {key:'balance',   name:'Balance beim Grinden (wie Tony Hawk)', def:false},
  {key:'magnet',    name:'Rail-Magnet',           min:.5,max:5,  step:.1, def:1.8, unit:'m'},
  {key:'avalanche', name:'Lawinen',               def:true},
  {key:'avSpeed',   name:'Lawinen-Tempo',         min:.5,max:1.5,step:.05,def:1,   unit:'x'},
  {key:'timeScale', name:'Spieltempo (Zeitlupe)', min:.2,max:2,  step:.1, def:1,   unit:'x'}
];
/** Steigerbare Werte (0–10), Bonus je Stufe in Prozent */
Game.STATS = [
  {key:'speed', name:'Top-Speed',     per:2.5},
  {key:'air',   name:'Sprunghöhe',    per:5},
  {key:'grind', name:'Grind-Balance', per:9},
  {key:'spin',  name:'Drehtempo',     per:5},
  {key:'boost', name:'Boost-Tank',    per:6},
  {key:'glide', name:'Gleitflug',     per:6}
];
/**
 * Strecken. from/to = Meter ab Gipfel. area 0 = Tal, 1 = Berg, 2 = Gipfel.
 * Freischalten: alle Strecken eines Bereichs -> Bereich am Stück -> nächster Bereich.
 * Weitere Strecken: hier eintragen und in 03-course.js das Gelände dazu festlegen.
 */
Game.TRACKS = [
  {id:'dorf',   area:0,name:'Nebeldorf',        from:7000,to:8100, goal:8000},
  {id:'bruecke',area:0,name:'Gletscherbrücken', from:8090,to:9000, goal:8000},
  {id:'stadt',  area:0,name:'Großstadt',        from:8980,to:10250,goal:14000},
  {id:'schlucht',area:1,name:'Große Schlucht',  from:3490,to:4800, goal:10000},
  {id:'wald',   area:1,name:'Abendwald',        from:4790,to:5900, goal:12000},
  {id:'pipe',   area:1,name:'Super-Pipe-Pass',  from:5890,to:7000, goal:14000},
  {id:'grat',   area:2,name:'Sternengrat',      from:10,  to:1150, goal:10000},
  {id:'eis',    area:2,name:'Eisbruch',         from:1140,to:2300, goal:12000},
  {id:'lawine', area:2,name:'Lawinenhang',      from:2290,to:3500, goal:16000}
];
Game.AREAS = [
  {id:'tal',   name:'Tal',   from:7000,to:10250,text:'Dorf, Eisbrücken und unten die Großstadt'},
  {id:'berg',  name:'Berg',  from:3490,to:7000, text:'Schlucht, Wald und die Super-Pipe'},
  {id:'gipfel',name:'Gipfel',from:10,  to:3500, text:'Steil, vereist, Lawinengefahr'}
];
Game.FULL = {id:'allmountain',name:'All Mountain Race',from:10,to:10250,goal:80000};
/** Fahrer: key muss in 06-riders.js als Baufunktion existieren */
Game.RIDERS = [
  {key:'log',    name:'Baumstamm'},
  {key:'snowman',name:'Schneemann'},
  {key:'cat',    name:'Katzenmädchen Miko'},
  {key:'hero',   name:'Kapitän Lawine'},
  {key:'knight', name:'Blechritter'},
  {key:'fridge', name:'Kühlschrank'}
];
/**
 * Wetterlagen. Farben als Hex, Zahlen linear überblendbar.
 * pano = Helligkeit des Bergpanoramas, snow = Flocken 0..1, fog = Sichtweite in m, night = 0..1
 */
Game.WEATHER = {
  klar:   {name:'Klar',          sun:'#fff0d6',sunI:3.6,sky:'#c3d8fb',gnd:'#94a3bf',hemi:1.7,fogC:'#b9d0ec',fog:2600,pano:1,  tint:'#ffffff',snow:0,  wind:2, night:0},
  schnee: {name:'Schneefall',    sun:'#e8eefc',sunI:1.5,sky:'#c5d3ea',gnd:'#8f9db8',hemi:2.0,fogC:'#c3cddc',fog:700, pano:.85,tint:'#d5dcea',snow:.55,wind:5, night:0},
  sturm:  {name:'Schneesturm',   sun:'#cfd9ea',sunI:.5, sky:'#aebcd2',gnd:'#7f8ca4',hemi:1.9,fogC:'#a9b5c7',fog:230, pano:.6, tint:'#a9b5c9',snow:1,  wind:22,night:.1},
  nebel:  {name:'Nebel',         sun:'#fff2e0',sunI:1.2,sky:'#d5dbe4',gnd:'#a0a8b5',hemi:2.0,fogC:'#d3d9e2',fog:260, pano:.9, tint:'#e6e6ea',snow:.05,wind:1, night:0},
  abend:  {name:'Abendrot',      sun:'#ffa35c',sunI:3.2,sky:'#8f9ce0',gnd:'#8a6f96',hemi:1.15,fogC:'#e0a48f',fog:2000,pano:.8,tint:'#ffc6b0',snow:0,  wind:2, night:.35},
  gold:   {name:'Goldene Sonne', sun:'#ffd08a',sunI:4.2,sky:'#b7c4ec',gnd:'#a08f86',hemi:1.35,fogC:'#e6cfae',fog:2600,pano:.95,tint:'#ffe2bd',snow:0,  wind:3, night:0},
  rosa:   {name:'Rosa Morgen',   sun:'#ff9fa0',sunI:3.0,sky:'#a79be8',gnd:'#8f73a6',hemi:1.35,fogC:'#d9a3bd',fog:2000,pano:.8, tint:'#ffb9cf',snow:0,  wind:2, night:.12},
  daemmer:{name:'Dämmerung',     sun:'#c9a0ff',sunI:1.5,sky:'#6f7fd0',gnd:'#5a5688',hemi:1.45,fogC:'#6d6fa6',fog:900, pano:.45,tint:'#b7a6f0',snow:.3, wind:2, night:.65},
  polar:  {name:'Polarlicht',    sun:'#a8ffe0',sunI:1.1,sky:'#3f9d9a',gnd:'#2f5f78',hemi:1.35,fogC:'#1f5a66',fog:1500,pano:.35,tint:'#8ff0dd',snow:.1, wind:2, night:.8,aurora:1},
  mond:   {name:'Vollmond',      sun:'#c4d6ff',sunI:2.0,sky:'#4664b4',gnd:'#38497c',hemi:1.15,fogC:'#2a4078',fog:2400,pano:.42,tint:'#9fb8ff',snow:0,  wind:3, night:.7},
  nacht:  {name:'Nacht',         sun:'#9dbbff',sunI:.75,sky:'#4a68b0',gnd:'#3c4666',hemi:1.7, fogC:'#1b2c52',fog:1300,pano:.2, tint:'#8fb0ff',snow:.25,wind:2, night:1}
};
for(const k in Game.WEATHER) if(Game.WEATHER[k].aurora===undefined) Game.WEATHER[k].aurora=0;
/** Automatik: welches Wetter ab welchem Meter gilt */
Game.AUTO_WEATHER = [[0,'mond'],[1120,'klar'],[2270,'schnee'],[3460,'gold'],[4770,'rosa'],[5870,'klar'],[6980,'daemmer'],[8080,'polar'],[8960,'nacht']];
/**
 * Grafik. PRESETS füllen alle Einzelwerte; im Menü lässt sich jeder Wert einzeln ändern.
 * res = Auflösung in %, shadow 0..3, trees = Baumdichte in %, near = Zahl echter 3D-Bäume,
 * view = Sichtweite in %, bloom = Leuchten, blur = Tempo-Unschärfe, part = Partikel in %, mesh = Geländefeinheit (nach Neuladen)
 */
Game.GFX = [
  {key:'res',   name:'Auflösung',              min:40,max:150,step:10,unit:'%'},
  {key:'shadow',name:'Schatten',               opts:['aus','niedrig','mittel','hoch']},
  {key:'trees', name:'Baumdichte',             min:20,max:100,step:10,unit:'%'},
  {key:'near',  name:'3D-Bäume in der Nähe',   min:0,max:160,step:20,unit:''},
  {key:'view',  name:'Sichtweite',             min:30,max:100,step:10,unit:'%'},
  {key:'part',  name:'Schneestaub und Flocken',min:20,max:200,step:20,unit:'%'},
  {key:'bloom', name:'Leuchten (Bloom)'},
  {key:'blur',  name:'Tempo-Unschärfe'},
  {key:'tracks',name:'Spuren im Schnee'},
  {key:'adapt', name:'Auflösung automatisch senken, wenn es ruckelt'},
  {key:'fps',   name:'Bilder pro Sekunde anzeigen'},
  {key:'mesh',  name:'Geländefeinheit (wirkt nach Neuladen)', opts:['grob','mittel','fein']}
];
Game.PRESETS = {
  low: {name:'Schwacher PC', v:{res:70, shadow:0,trees:40, near:0,  view:40, part:40, bloom:false,blur:false,tracks:false,adapt:true,mesh:0}},
  mid: {name:'Mittlerer PC', v:{res:100,shadow:1,trees:80, near:40, view:80, part:100,bloom:true, blur:true, tracks:true, adapt:true,mesh:1}},
  high:{name:'Starker PC',   v:{res:100,shadow:2,trees:100,near:100,view:100,part:140,bloom:true, blur:true, tracks:true, adapt:true,mesh:2}},
  ultra:{name:'Mit Grafikkarte',v:{res:150,shadow:3,trees:100,near:160,view:100,part:200,bloom:true,blur:true,tracks:true,adapt:false,mesh:2}}
};
/** Spielstand mit sicherem Laden/Speichern (Browser-Speicher kann fehlen) */
class Store {
  constructor(){
    this.data = {trainer:{},stats:{},points:3,done:{},best:{},rider:'log',gear:'board',weather:'auto',preset:'',gfx:{fps:false},sound:true};
    for(const s of Game.TRAINER) this.data.trainer[s.key]=s.def;
    for(const s of Game.STATS) this.data.stats[s.key]=0;
    const mob=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<700; this.preset(mob?'low':'mid');
    try{ const o=JSON.parse(localStorage.getItem('snow-v2')||'{}');
      for(const k in o) if(k in this.data) this.data[k]=(this.data[k]&&typeof this.data[k]==='object')?Object.assign(this.data[k],o[k]):o[k]; }catch(e){}
  }
  save(){ try{ localStorage.setItem('snow-v2',JSON.stringify(this.data)); }catch(e){} }
  /** Grafik-Voreinstellung übernehmen */
  preset(k){ this.data.preset=k; Object.assign(this.data.gfx,Game.PRESETS[k].v); }
  /** Faktor eines gesteigerten Werts. @param {string} key @returns {number} 1 = unverändert */
  bonus(key){ const d=Game.STATS.find(s=>s.key===key); return 1+(this.data.stats[key]||0)*d.per/100; }
  /** Ist der Bereich offen? @param {number} area */
  areaOpen(area){ return area===0 || !!this.data.done[Game.AREAS[area-1].id]; }
  /** Sind alle Einzelstrecken eines Bereichs geschafft? */
  tracksDone(area){ return Game.TRACKS.filter(t=>t.area===area).every(t=>this.data.done[t.id]); }
  fullOpen(){ return !!this.data.done.gipfel; }
}
Game.store = new Store();
}
