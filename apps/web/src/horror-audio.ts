import type {HorrorCue,HorrorAtmosphere} from '../../../packages/shared-protocol/src/horror';
import type {HorrorPreferences} from './horror-preferences';
import type {SaucerFrame} from '../../../packages/physics/src/network-saucer';
const unit=(n:number)=>Math.max(0,Math.min(1,n));
const intensity=[0,.42,.72,1];
export type HorrorMix={active:boolean;ambientActive:boolean;prefs:HorrorPreferences;atmosphere:HorrorAtmosphere;quiet:boolean};
type AudioFactory=()=>AudioContext;
function defaultContext(){const C=globalThis.AudioContext??(globalThis as typeof globalThis&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!C)throw Error('此瀏覽器不支援 Web Audio');return new C();}
/** Local synthesis only. The engine never reads roles, drag inputs, raw AI state or microphones. */
export class HorrorAudio{
 private context?:AudioContext;private master?:GainNode;private ambient?:GainNode;private events?:GainNode;private friction?:GainNode;private drone?:GainNode;private wind?:GainNode;private noise?:AudioBuffer;private loops:AudioScheduledSourceNode[]=[];
 private voices=new Set<AudioScheduledSourceNode>();private voiceNodes=new Map<AudioScheduledSourceNode,AudioNode[]>();private eventPanner?:StereoPannerNode;private mix?:HorrorMix;private mixKey='';private enabled=false;private enabling=false;private disposed=false;private generation=0;private running=false;
 private motionSample?:{at:number;x:number;y:number;epoch:number;layout:number};
 constructor(private readonly createContext:AudioFactory=defaultContext){}
 get on(){return this.enabled;}
 private gain(c:AudioContext,value=0){const n=c.createGain();n.gain.value=value;return n;}
 private init(){
  const c=this.createContext();this.context=c;
  const master=this.master=this.gain(c),ambient=this.ambient=this.gain(c),events=this.events=this.gain(c),friction=this.friction=this.gain(c),drone=this.drone=this.gain(c),wind=this.wind=this.gain(c);
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-22;limiter.knee.value=14;limiter.ratio.value=5;limiter.attack.value=.015;limiter.release.value=.25;
  ambient.connect(master);events.connect(master);master.connect(limiter);limiter.connect(c.destination);
  drone.connect(ambient);wind.connect(ambient);friction.connect(ambient);
  const buffer=this.noise=c.createBuffer(1,Math.ceil(c.sampleRate*2),c.sampleRate),data=buffer.getChannelData(0);let seed=0x32ab9341;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296)*2-1;}
  for(const freq of [49,73]){const o=c.createOscillator(),g=this.gain(c,.28);o.type='sine';o.frequency.value=freq;o.connect(g);g.connect(drone);o.start();this.loops.push(o);}
  const noiseLoop=(frequency:number,q:number,output:AudioNode,offset:number)=>{const src=c.createBufferSource(),f=c.createBiquadFilter();src.buffer=buffer;src.loop=true;f.type='bandpass';f.frequency.value=frequency;f.Q.value=q;src.connect(f);f.connect(output);src.start(0,offset);this.loops.push(src);};
  noiseLoop(280,.8,wind,0);noiseLoop(1100,1.4,friction,.73);
 }
 /** Must be called directly by a user gesture. No audio begins on page load. */
 async enable():Promise<boolean>{
  if(this.disposed||this.enabling)return false;const serial=++this.generation;this.enabling=true;
  try{if(!this.context)this.init();const c=this.context!;await c.resume();if(this.disposed||serial!==this.generation)return false;this.enabling=false;if(c.state!=='running'){this.applyRunning(false);return false;}this.enabled=true;this.running=true;this.mixKey='';if(this.mix)this.setMix(this.mix);return true;}
  catch{if(serial===this.generation&&!this.disposed){this.enabling=false;this.enabled=false;this.closeGraph();}return false;}
 }
 disable(){this.generation++;this.enabling=false;this.enabled=false;this.mixKey='';this.stopCue();this.motionSample=undefined;this.applyRunning(false);}
 private ramp(p:AudioParam,n:number,seconds=.06){const t=this.context!.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(n,t,seconds);}
 private applyRunning(should:boolean){
  const c=this.context;if(!c)return;
  if(should){if(!this.running||c.state!=='running'){this.running=true;void c.resume().catch(()=>{});}return;}
  if(this.master){const t=c.currentTime;this.master.gain.cancelScheduledValues(t);this.master.gain.setValueAtTime(0,t);}
  this.running=false;this.stopCue();this.motionSample=undefined;
  if(this.friction)this.ramp(this.friction.gain,0,.02);
  if(c.state!=='closed')void c.suspend().catch(()=>{});
 }
 setMix(mix:HorrorMix){
  this.mix={...mix,prefs:{...mix.prefs}};if(this.enabling||!this.context||!this.master||!this.ambient||!this.events||!this.drone||!this.wind)return;
  const {active,ambientActive,prefs,atmosphere,quiet}=mix;
  const scale=intensity[prefs.level]??0,master=unit(prefs.master/100),canPlay=this.enabled&&active&&scale>0&&master>0;
  const key=JSON.stringify([canPlay,ambientActive,prefs.level,prefs.master,prefs.ambient,prefs.events,atmosphere,quiet]);
  if(key===this.mixKey)return;this.mixKey=key;
  if(!canPlay){this.applyRunning(false);return;}
  this.applyRunning(true);const tension=atmosphere==='ominous'?1:atmosphere==='uneasy'?.57:.15;
  // Fixed peak cap and smooth envelopes avoid blast-volume jumps.
  this.ramp(this.master.gain,master*.38);
  this.ramp(this.ambient.gain,ambientActive&&!quiet?unit(prefs.ambient/100)*scale:0,.12);
  this.ramp(this.events.gain,unit(prefs.events/100)*scale,.08);
  this.ramp(this.drone.gain,.065+tension*.11,.28);this.ramp(this.wind.gain,.12+tension*.14,.28);
 }
 /** Called only for accepted authoritative board frames, never local prediction. */
 motion(frame:SaucerFrame,layoutChanged=false,now=globalThis.performance?.now()??Date.now()){
  if(!this.enabled||!this.running||!this.context||!this.friction||!this.mix?.ambientActive||this.mix.quiet||this.mix.prefs.ambient===0)return;
  const sample={at:now,x:frame.position.x,y:frame.position.y,epoch:frame.epoch,layout:frame.layoutRevision??0},old=this.motionSample;
  if(!old||layoutChanged||old.epoch!==sample.epoch||old.layout!==sample.layout||now<old.at){this.motionSample=sample;this.ramp(this.friction.gain,0);return;}
  const dt=now-old.at;if(dt<90)return;this.motionSample=sample;
  const distance=Math.hypot(sample.x-old.x,sample.y-old.y),v=dt<=350&&distance<=160?unit(distance/dt*1000/220)*.3:0;
  const t=this.context.currentTime,p=this.friction.gain;p.cancelScheduledValues(t);p.setTargetAtTime(v,t,.035);p.setTargetAtTime(0,t+.15,.08);
 }
 private track(src:AudioScheduledSourceNode,nodes:AudioNode[]){this.voices.add(src);this.voiceNodes.set(src,nodes);src.onended=()=>this.releaseVoice(src);}
 private voice(kind:'noise'|'tone',out:AudioNode,offset:number,duration:number,frequency:number,peak:number,endFrequency?:number,attack=.1,q=.8){
  const c=this.context;if(!c||!this.noise||duration<.05||this.voices.size>=12)return;
  const start=c.currentTime+.025+offset,stop=start+duration,envelope=this.gain(c,.0001);let src:AudioScheduledSourceNode;const nodes:AudioNode[]=[envelope];
  if(kind==='noise'){
   const n=c.createBufferSource(),f=c.createBiquadFilter();n.buffer=this.noise;n.loop=duration>1.8;f.type='bandpass';f.frequency.setValueAtTime(frequency,start);if(endFrequency)f.frequency.exponentialRampToValueAtTime(Math.max(35,endFrequency),stop);f.Q.value=q;n.connect(f);f.connect(envelope);src=n;nodes.push(f);
  }else{const n=c.createOscillator();n.type='sine';n.frequency.setValueAtTime(frequency,start);if(endFrequency)n.frequency.exponentialRampToValueAtTime(Math.max(35,endFrequency),stop);n.connect(envelope);src=n;}
  envelope.connect(out);const a=Math.max(.015,Math.min(duration*.36,attack));envelope.gain.setValueAtTime(.0001,start);envelope.gain.linearRampToValueAtTime(Math.min(.34,Math.max(.001,peak)),start+a);envelope.gain.exponentialRampToValueAtTime(.0001,stop);this.track(src,nodes);src.start(start);src.stop(stop+.02);
 }
 /** Synthesized sound design: no sampled human speech, no external assets. */
 play(cue:HorrorCue,pan:number,remainingMs:number){
  if(!this.enabled||!this.running||!this.context||!this.events||!this.mix?.active||this.mix.prefs.events===0||remainingMs<250)return;
  this.stopCue();if(cue.kind==='silence')return;
  const c=this.context;let out:AudioNode=this.events;
  if(typeof c.createStereoPanner==='function'){const p=this.eventPanner=c.createStereoPanner();p.pan.value=Math.max(-.78,Math.min(.78,pan));p.connect(this.events);out=p;}
  const budget=Math.min(8,remainingMs/1000),strength=[0,.58,.8,1][cue.level];
  const n=(t:number,d:number,f:number,a:number,to?:number,attack?:number,q?:number)=>{const len=Math.min(d,budget-t-.06);if(len>.05)this.voice('noise',out,t,len,f,a*strength,to,attack,q);};
  const o=(t:number,d:number,f:number,a:number,to?:number,attack?:number)=>{const len=Math.min(d,budget-t-.06);if(len>.05)this.voice('tone',out,t,len,f,a*strength,to,attack);};
  switch(cue.kind){
   case 'candle':n(0,1.9,900,.14,250,.55,.7);break;
   case 'extinguish':n(0,2.4,1600,.23,170,.35,.7);o(.15,1.8,98,.1,46,.35);break;
   case 'cold':n(0,4.3,360,.18,130,.9,.45);n(.7,2.7,1400,.08,650,.7,.7);break;
   case 'vibration':o(0,1.6,58,.23,47,.15);n(.15,1.3,120,.22,85,.18,1.1);break;
   case 'knock':for(const t of [.05,.53,1.32]){o(t,.27,120,.29,54,.022);n(t,.16,480,.21,160,.02,.8);}break;
   case 'shadow':n(0,2.5,1050,.18,260,.65,.65);o(.3,1.45,82,.09,48,.4);break;
   case 'whisper':for(const t of [0,.68,1.52])n(t,.64,1900,.18,720,.13,1.8);break;
   case 'breath':n(0,1.55,690,.21,390,.55,.9);n(1.85,1.25,480,.18,870,.5,.75);break;
   case 'sigh':n(0,2.4,1100,.18,300,.35,1.1);o(.1,1.7,187,.08,106,.28);break;
   case 'cry':o(0,1.65,290,.15,172,.5);o(1.75,1.4,255,.12,185,.4);n(.3,2.8,1150,.11,500,.65,1.2);break;
   case 'chuckle':for(const t of [0,.34,.76,1.3]){o(t,.31,285,.11,174,.06);n(t,.28,1300,.13,770,.06,1.2);}break;
   case 'fracture':o(0,3.7,92,.21,49,.3);o(.2,2.8,132,.13,68,.6);n(.25,3.8,520,.21,130,.7,.65);break;
   case 'collapse':o(0,4.3,91,.27,43,.4);o(.15,3.4,137,.18,62,.5);n(0,4.9,1150,.26,155,.7,.65);o(1.1,2.5,70,.19,39,.5);break;
   case 'release':o(0,3.3,196,.105,196,.8);o(.35,2.9,293.66,.075,293.66,.9);n(0,3,430,.08,200,.7,.65);break;
  }
 }
 private releaseVoice(src:AudioScheduledSourceNode){this.voices.delete(src);const nodes=this.voiceNodes.get(src)??[];this.voiceNodes.delete(src);src.onended=null;try{src.disconnect();}catch{}for(const node of nodes){try{node.disconnect();}catch{}}}
 stopCue(){for(const src of this.voices){try{src.stop();}catch{}this.releaseVoice(src);}try{this.eventPanner?.disconnect();}catch{}this.eventPanner=undefined;}
 private closeGraph(){this.stopCue();for(const src of this.loops){try{src.stop();src.disconnect();}catch{}}this.loops=[];const c=this.context;this.context=undefined;this.master=this.ambient=this.events=this.friction=this.drone=this.wind=undefined;this.noise=undefined;this.motionSample=undefined;this.running=false;this.mixKey='';if(c&&c.state!=='closed')void c.close().catch(()=>{});}
 dispose(){this.disposed=true;this.generation++;this.enabling=false;this.enabled=false;this.closeGraph();}
}
