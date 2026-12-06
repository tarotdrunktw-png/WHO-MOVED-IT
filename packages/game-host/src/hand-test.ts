import type {PublicGame} from '../../shared-protocol/src/game';
export const HAND_TEST_MS=10000;
type Trial={target:string;round:number;until:number;distance:number;autoMoves:boolean;autoSeed:number;autoElapsed:number;human:string[];spirit:boolean};
type Result={target:string;round:number;moved:boolean;cancelled:boolean;human:string[];spirit:boolean};
type State={round:number;used:boolean;votes:Record<string,string>;active?:Trial;history:Result[]};
export class HandTest {
 private s:State={round:0,used:false,votes:{},history:[]};
 get active(){return this.s.active;}
 vote(id:string,target:string,g:PublicGame,wall:number,random:()=>number,moveProbability=.70){
  const active=g.players.filter(p=>p.status==='ACTIVE').map(p=>p.id);
  if(g.phase!=='DISCUSSION'||!active.includes(id)||!active.includes(target)||!Number.isFinite(wall))throw Error('離手測試目前不可使用');
  if(this.s.round!==g.round){this.s.round=g.round;this.s.used=false;this.s.votes={};}
  if(this.s.used||this.s.active)throw Error('每輪只能進行一次離手測試');
  this.s.votes[id]=target;
  for(const k of Object.keys(this.s.votes))if(!active.includes(k)||!active.includes(this.s.votes[k]))delete this.s.votes[k];
  if(Object.values(this.s.votes).filter(x=>x===target).length<=active.length/2)return false;
  this.s.used=true;this.s.votes={};this.s.active={target,round:g.round,until:wall+HAND_TEST_MS,distance:0,autoMoves:random()<Math.max(.05,Math.min(.95,moveProbability)),autoSeed:Math.floor(random()*0x100000000)>>>0,autoElapsed:0,human:[],spirit:false};return true;
 }
 moveAuto(position:{x:number;y:number},dt:number){const a=this.s.active;if(!a?.autoMoves||dt<=0)return position;a.autoElapsed=Math.min(HAND_TEST_MS,a.autoElapsed+dt);const segment=Math.floor(a.autoElapsed/1800),hash=(n:number)=>(Math.imul(a.autoSeed^n,2654435761)>>>0)/4294967296;const tx=145+hash(segment*2+1)*510,ty=150+hash(segment*2+2)*430;const dx=tx-position.x,dy=ty-position.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*.43);return d>0?{x:position.x+dx/d*step,y:position.y+dy/d*step}:position;}
 observe(distance:number,human:string[],spirit:boolean){const a=this.s.active;if(!a||!Number.isFinite(distance)||distance<.15)return;a.distance=Math.min(1e7,a.distance+distance);for(const id of human)if(id!==a.target&&!a.human.includes(id))a.human.push(id);a.spirit||=spirit;}
 finish(cancelled=false){const a=this.s.active;if(!a)return false;this.s.history.push({target:a.target,round:a.round,moved:a.distance>=20,cancelled,human:[...a.human],spirit:a.spirit});this.s.history=this.s.history.slice(-100);this.s.active=undefined;return true;}
 view(id:string,g:PublicGame){const a=this.s.active;return {available:g.phase==='DISCUSSION'&&!a&&(this.s.round!==g.round||!this.s.used),selected:this.s.round===g.round?this.s.votes[id]:undefined,counts:g.phase==='DISCUSSION'&&this.s.round===g.round?g.players.filter(p=>p.status==='ACTIVE').map(p=>({id:p.id,count:Object.values(this.s.votes).filter(x=>x===p.id).length})):[],active:a?{target:a.target,until:a.until,round:a.round}:undefined,history:this.s.history.map(({target,round,moved,cancelled})=>({target,round,moved,cancelled})),...(g.phase==='RESULT'?{truth:structuredClone(this.s.history)}:{})};}
 checkpoint(){return structuredClone(this.s);}
 static restore(raw:unknown,g:PublicGame,ids:readonly string[],maxRounds:number){const s=structuredClone(raw) as State;const validRound=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>=0&&Number(n)<=maxRounds;const idList=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=ids.length&&new Set(v).size===v.length&&v.every(x=>ids.includes(x));const valid=(r:Result)=>r&&validRound(r.round)&&ids.includes(r.target)&&typeof r.moved==='boolean'&&typeof r.cancelled==='boolean'&&idList(r.human)&&!r.human.includes(r.target)&&typeof r.spirit==='boolean';const a=s?.active;
 if(!s||!validRound(s.round)||s.round>g.round||typeof s.used!=='boolean'||!s.votes||typeof s.votes!=='object'||Array.isArray(s.votes)||!Object.entries(s.votes).every(([k,v])=>ids.includes(k)&&ids.includes(v))||!Array.isArray(s.history)||s.history.length>maxRounds||!s.history.every(valid)||a&&(!s.used||g.phase!=='DISCUSSION'||a.round!==g.round||!ids.includes(a.target)||!Number.isSafeInteger(a.until)||a.until<0||!Number.isFinite(a.distance)||a.distance<0||a.distance>1e7||typeof a.autoMoves!=='boolean'||!Number.isSafeInteger(a.autoSeed)||a.autoSeed<0||a.autoSeed>0xffffffff||!Number.isFinite(a.autoElapsed)||a.autoElapsed<0||a.autoElapsed>10000||!idList(a.human)||a.human.includes(a.target)||typeof a.spirit!=='boolean'))throw Error('Invalid hand-test checkpoint');const h=new HandTest();h.s=s;return h;}
}
