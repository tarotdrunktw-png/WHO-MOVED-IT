import type {PublicGame} from '../../shared-protocol/src/game';
export type Sense={serial:number;round:number;turn:number;kind:'passive'|'focus';candidates:string[]};
type Motion={human:Record<string,number>;spirit:number;distance:number};
type Focus={round:number;turn:number;until:number;motion:Motion};
type Audit={round:number;turn:number;kind:'answer'|'speech';human:string[];spirit:boolean;distance:number};
export const MISSION_WORDS=['秘密','不要相信','別回頭','還沒結束'] as const;
type Mission={target:typeof MISSION_WORDS[number];done:boolean};
type State={seed:number;serial:number;motion:Motion;focus:Record<string,Focus>;used:Record<string,number>;clues:Record<string,Sense[]>;audit:Audit[];missions:Record<string,Mission>;fatigue:Record<string,number>;wordMotion:Motion;wordCount:number;pendingMission:Record<string,number>};
const blank=():Motion=>({human:{},spirit:0,distance:0});
const bounded=(v:number)=>Math.max(0,Math.min(1e7,v));
function add(m:Motion,d:number,ids:readonly string[],spirit:boolean){if(!Number.isFinite(d)||d<.15)return;const amount=Math.min(1100,d);m.distance=bounded(m.distance+amount);if(spirit)m.spirit=bounded(m.spirit+amount);else if(ids.length)for(const id of ids)m.human[id]=bounded((m.human[id]??0)+amount/ids.length);}
export class Deduction {
 private s:State;
 constructor(seed=crypto.getRandomValues(new Uint32Array(1))[0]){this.s={seed,serial:0,motion:blank(),focus:{},used:{},clues:{},audit:[],missions:{},fatigue:{},wordMotion:blank(),wordCount:0,pendingMission:{}};}
 assign(ids:string[]){for(const id of ids){this.s.missions[id]={target:this.pick([...MISSION_WORDS]),done:false};this.s.fatigue[id]=0;}}
 private rng(){this.s.seed=(Math.imul(this.s.seed,1664525)+1013904223)>>>0;return this.s.seed/4294967296;}
 private pick<T>(a:T[]){return a[Math.floor(this.rng()*a.length)];}
 private clue(id:string,m:Motion,g:PublicGame,kind:Sense['kind'],spread=.65){
  const pool=g.players.filter(p=>p.status==='ACTIVE'&&p.id!==id).map(p=>p.id);const candidates:string[]=[];
  // No pointer contact is required of the observer. Absence of motion gives no evidence.
  if(m.distance>=8&&pool.length>=2&&this.rng()<(kind==='focus'?.85:.70)){
   const actual=pool.filter(p=>(m.human[p]??0)>0);
   // Biased evidence, not a role reveal: choose a real contributor in some trials,
   // otherwise draw from all active seats. With autonomous movement use the same schema.
   const fatigue=actual.length?Math.max(...actual.map(p=>this.s.fatigue[p]??0)):0;
   const distributed=(choices:string[])=>{if(m.spirit<=0||actual.length||this.rng()>spread)return this.pick(choices);const recent=(this.s.clues[id]??[]).slice(-6);const weights=choices.map(p=>1/(1+recent.filter(r=>r.candidates.includes(p)).length));let roll=this.rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<choices.length;i++){roll-=weights[i];if(roll<0)return choices[i];}return choices.at(-1)!;};
   const first=actual.length&&this.rng()<(kind==='focus'?.55:.40)+fatigue*.0015?this.pick(actual):distributed(pool);
   candidates.push(first,distributed(pool.filter(p=>p!==first)));candidates.sort((a,b)=>g.players.findIndex(p=>p.id===a)-g.players.findIndex(p=>p.id===b));
  }
  this.s.serial++;const r:Sense={serial:(this.s.clues[id]?.at(-1)?.serial??0)+1,round:g.round,turn:g.history.length,kind,candidates};
  (this.s.clues[id]??=[]).push(r);this.s.clues[id]=this.s.clues[id].slice(-32);
 }
 start(id:string,g:PublicGame,wall:number){if(g.phase!=='ANSWER'||!g.players.some(p=>p.id===id&&p.status==='ACTIVE')||this.s.used[id]===g.round||!Number.isFinite(wall))throw Error('感應目前不可使用');this.s.used[id]=g.round;this.s.focus[id]={round:g.round,turn:g.history.length,until:wall+5000,motion:blank()};}
 observe(d:number,ids:readonly string[],spirit:boolean){add(this.s.motion,d,ids,spirit);add(this.s.wordMotion,d,ids,spirit);if(!spirit&&d>=.15)for(const id of ids)if(Object.hasOwn(this.s.missions,id))this.s.fatigue[id]=Math.min(100,(this.s.fatigue[id]??0)+Math.min(1100,d)/80/ids.length);for(const f of Object.values(this.s.focus))add(f.motion,d,ids,spirit);}
 tick(g:PublicGame,wall:number,spread:number|(()=>number)=.65){let changed=false;for(const [id,f] of Object.entries(this.s.focus))if(wall>=f.until||g.phase!=='ANSWER'||g.round!==f.round||g.history.length!==f.turn){this.clue(id,f.motion,g,'focus',typeof spread==='function'?spread():spread);delete this.s.focus[id];changed=true;}return changed;}
 confirm(word?:string,undo=false){if(undo){for(const [id,index] of Object.entries(this.s.pendingMission))if(index===this.s.wordCount)delete this.s.pendingMission[id];this.s.wordCount=Math.max(0,this.s.wordCount-1);}else if(word!==undefined){this.s.wordCount++;for(const [id,m] of Object.entries(this.s.missions))if(m.target===word&&(this.s.wordMotion.human[id]??0)>0&&!Object.hasOwn(this.s.pendingMission,id))this.s.pendingMission[id]=this.s.wordCount;}this.s.wordMotion=blank();}
 finish(g:PublicGame,kind:Audit['kind'],spread=.65){const m=this.s.motion;for(const [id,mission] of Object.entries(this.s.missions)){if(Object.hasOwn(this.s.pendingMission,id))mission.done=true;this.s.fatigue[id]=Math.max(0,(this.s.fatigue[id]??0)-8);}this.s.wordCount=0;this.s.pendingMission={};this.s.wordMotion=blank();if(kind==='answer')for(const [id,f] of Object.entries(this.s.focus)){this.clue(id,f.motion,g,'focus',spread);delete this.s.focus[id];}if(m.distance>=8){for(const p of g.players)if(p.status==='ACTIVE'&&this.rng()<.25)this.clue(p.id,m,g,'passive',spread);}this.s.audit.push({round:g.round,turn:g.history.length,kind,human:Object.keys(m.human).filter(id=>m.human[id]>0),spirit:m.spirit>0,distance:Math.round(m.distance)});this.s.audit=this.s.audit.slice(-64);this.s.motion=blank();}
 autonomousAnswerTurns(){return this.s.audit.filter(r=>r.kind==='answer'&&r.spirit&&r.human.length===0).map(r=>r.turn);}
 resetMotion(){this.s.motion=blank();this.s.wordMotion=blank();this.s.wordCount=0;this.s.pendingMission={};}
 delay(ms:number){for(const f of Object.values(this.s.focus))f.until+=ms;}
 view(id:string,g:PublicGame){return {available:g.phase==='ANSWER'&&g.players.some(p=>p.id===id&&p.status==='ACTIVE')&&this.s.used[id]!==g.round,focusUntil:this.s.focus[id]?.until,clues:structuredClone(this.s.clues[id]??[]),mission:Object.hasOwn(this.s.missions,id)?{...this.s.missions[id],fatigue:this.s.fatigue[id]??0}:undefined,...(g.phase==='RESULT'?{audit:structuredClone(this.s.audit),missions:structuredClone(this.s.missions)}:{})};}
 checkpoint(){return structuredClone(this.s);}
 static restore(raw:unknown,ids:readonly string[],maxRounds:number,manips:readonly string[]){const c=structuredClone(raw) as State;const num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e7;const whole=(n:unknown,max:number)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;const idList=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=ids.length&&new Set(v).size===v.length&&v.every(x=>ids.includes(x));const obj=(o:unknown)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>ids.includes(k));const motion=(m:Motion)=>!!m&&num(m.distance)&&num(m.spirit)&&obj(m.human)&&Object.entries(m.human).every(([id,value])=>manips.includes(id)&&num(value));
 if(!c||!obj(c.missions)||!obj(c.fatigue)||!Object.entries(c.missions).every(([id,m])=>manips.includes(id)&&m&&MISSION_WORDS.includes(m.target)&&typeof m.done==='boolean')||!Object.entries(c.fatigue).every(([id,v])=>manips.includes(id)&&num(v)&&v<=100)||!motion(c.wordMotion)||!whole(c.wordCount,4096)||!obj(c.pendingMission)||!Object.entries(c.pendingMission).every(([id,n])=>manips.includes(id)&&whole(n,c.wordCount)&&n>0)||!whole(c.seed,0xffffffff)||!whole(c.serial,100000)||!motion(c.motion)||!obj(c.focus)||!obj(c.used)||!obj(c.clues)||!Object.values(c.used).every(n=>whole(n,maxRounds))||!Object.values(c.focus).every(f=>f&&whole(f.round,maxRounds)&&whole(f.turn,maxRounds*ids.length)&&Number.isSafeInteger(f.until)&&f.until>=0&&motion(f.motion))||!Object.entries(c.clues).every(([id,a])=>Array.isArray(a)&&a.length<=32&&a.every(r=>r&&whole(r.serial,c.serial)&&whole(r.round,maxRounds)&&whole(r.turn,maxRounds*ids.length)&&['passive','focus'].includes(r.kind)&&idList(r.candidates)&&(r.candidates.length===0||r.candidates.length===2)&&!r.candidates.includes(id)))||!Array.isArray(c.audit)||c.audit.length>64||!c.audit.every(r=>r&&whole(r.round,maxRounds)&&whole(r.turn,maxRounds*ids.length)&&['answer','speech'].includes(r.kind)&&idList(r.human)&&r.human.every(id=>manips.includes(id))&&typeof r.spirit==='boolean'&&num(r.distance)))throw Error('Invalid deduction checkpoint');const d=new Deduction(c.seed);d.s=c;return d;}
}
