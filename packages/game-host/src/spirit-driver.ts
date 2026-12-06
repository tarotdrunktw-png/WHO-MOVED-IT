import {buildBoard,navigationBank,type BoardPlayer,type BoardCell} from '../../physics/src/board';
import {bankForWord,decodeCategoryBank,categoryBank,type PublicDeck} from '../../semantic-engine/src/categories';
import {TABLE,arrowTip,clampPosition,type Point} from '../../physics/src/saucer';
import {planSpiritReply,locateToken,type SpiritToken} from '../../semantic-engine/src/index';
import type {NetworkSaucer} from '../../physics/src/network-saucer';
export const SPIRIT_PERSONALITIES=['quiet','friendly','deceptive','chaotic','angry','mysterious','vengeful','timid','proud','playful','rational','distant'] as const;
export type SpiritPersonality=typeof SPIRIT_PERSONALITIES[number];
// Different bounded velocity envelopes and lateral motion, always snapping to
// the same physical target before the common 1.5-second dwell confirmation.
const MOTION:Record<SpiritPersonality,readonly [number,number,number,number]>={
 quiet:[.36,.08,350,.025],friendly:[.44,.08,280,.04],deceptive:[.43,.24,210,.17],chaotic:[.48,.28,135,.20],angry:[.57,.14,135,.045],mysterious:[.40,.18,410,.13],vengeful:[.55,.23,190,.09],timid:[.34,.23,260,.07],proud:[.49,.045,320,.015],playful:[.49,.18,160,.15],rational:[.46,.025,320,0],distant:[.37,.045,500,.01]};
export function spiritMotion(style:SpiritPersonality,elapsed:number,temper=1){const [base,amp,period,sway]=MOTION[style];return {speed:base*(1+amp*Math.sin(elapsed/period))*Math.max(.8,Math.min(1.3,temper)),sway:sway*Math.sin(elapsed/(period*.75))};}
export function spiritTemper(trust:number,hostility:number,rage:number){return Math.max(.8,Math.min(1.3,1+(rage-25)/250+hostility/400-(trust-50)/500));}
// Fictional replies only. Every token must pass the physical board dwell detector.
export class SpiritDriver {
 private tokens:SpiritToken[]; private target?:BoardCell; private escape?:Point; private previousId?:string; private last:number; private elapsed=0;
 constructor(question:string,private players:BoardPlayer[],private style:SpiritPersonality,now:number,private random:()=>number=Math.random,alreadyAnswered=false,planned?:SpiritToken[],private temper=1){
  this.last=now;this.tokens=alreadyAnswered?[]:planned??planSpiritReply(question,random).tokens;
  const extra=style==='friendly'?'相信':style==='deceptive'?'可能':style==='chaotic'?'不知':style==='angry'?'勿問':style==='mysterious'?'秘密':undefined;
  if(!alreadyAnswered&&!planned&&extra&&random()<.45){const t=locateToken(extra);if(t)this.tokens.push(t);}
 }
 checkpoint(){return structuredClone({tokens:this.tokens,target:this.target,escape:this.escape,previousId:this.previousId,elapsed:this.elapsed,style:this.style,temper:this.temper});}
 static restore(c:ReturnType<SpiritDriver['checkpoint']>,players:BoardPlayer[],now:number,random:()=>number=Math.random,deck?:PublicDeck){
  if(!c||!SPIRIT_PERSONALITIES.includes(c.style)||!Array.isArray(c.tokens)||c.tokens.length>256||!c.tokens.every(t=>t&&typeof t.text==='string'&&t.text.length<=256&&(()=>{const mapped=locateToken(t.text);return t.kind==='player'&&t.bank===null&&players.some(p=>p.name===t.text)||!!mapped&&mapped.kind===t.kind&&mapped.bank===t.bank||!!deck&&t.kind==='dynamic'&&bankForWord(deck,t.text)===t.bank;})())||!Number.isFinite(c.elapsed)||c.elapsed<0||c.temper!==undefined&&(!Number.isFinite(c.temper)||c.temper<.8||c.temper>1.3))throw Error('Invalid spirit checkpoint');
  const d=new SpiritDriver('',players,c.style,now,random,true,undefined,c.temper??1);d.tokens=structuredClone(c.tokens);d.elapsed=c.elapsed;
  // Recompute destinations from the board instead of trusting coordinates from a stored target.
  if(c.previousId!==undefined&&typeof c.previousId==='string')d.previousId=c.previousId;return d;
 }
 private destination(s:NetworkSaucer){const t=this.tokens[0];if(s.deck){if(t?.kind==='dynamic'){const bank=bankForWord(s.deck,t.text);if(bank===undefined)throw Error('Missing category token');if(!s.boardCells().some(c=>c.kind==='dynamic'&&c.text===t.text)){const current=decodeCategoryBank(s.bank)!,desired=decodeCategoryBank(bank)!;const next=s.boardCells().find(c=>navigationBank(s.bank,c)===(current.cat!==desired.cat?categoryBank(desired.cat,0):bank)&&c.id.startsWith(current.cat!==desired.cat?'control-cat-':'control-'));if(!next)throw Error('Missing navigation cell');return next;}}return s.boardCells().find(c=>!t?c.kind==='control'&&c.text==='止語':c.kind===t.kind&&c.text===t.text)!;}const cells=buildBoard(this.players,s.bank);return cells.find(c=>!t?c.kind==='control'&&c.text==='止語':t.bank!==null&&t.bank!==s.bank?c.kind==='control'&&c.text==='續言':c.kind===t.kind&&c.text===t.text)!;}
 private layoutRevision=-1;
 resetTarget(){this.target=undefined;this.escape=undefined;this.previousId=undefined;}
 drive(s:NetworkSaucer,now:number){
  const dt=Math.max(0,Math.min(50,now-this.last));this.last=now;this.elapsed+=dt;
  if(s.deck&&this.layoutRevision!==s.layoutRevision){if(this.layoutRevision!==-1)this.resetTarget();this.layoutRevision=s.layoutRevision;}
  const target=this.target??=this.destination(s);this.layoutRevision=s.layoutRevision;
  const tip=arrowTip(s.position);
  // Repeated selections (especially consecutive bank changes) must leave the
  // current cell, but only as far as the nearby row gap, never HOME.
  if(this.previousId===target.id&&tip.x>=target.x&&tip.x<target.x+target.width&&tip.y>=target.y&&tip.y<target.y+target.height&&!this.escape){
   this.escape={x:target.x+target.width/2,y:target.y+target.height+2+TABLE.tipOffset};
  }
  const p:Point=this.escape??{x:target.x+target.width/2,y:target.y+target.height/2+TABLE.tipOffset};
  const dx=p.x-s.position.x,dy=p.y-s.position.y,d=Math.hypot(dx,dy);
  // Speed bounded; cross intervening cells well before their dwell threshold.
  const {speed,sway}=spiritMotion(this.style,this.elapsed,this.temper);
  if(d<=speed*dt){s.position={...p};if(this.escape){this.escape=undefined;this.previousId=undefined;}}
  else if(d>0){const step=speed*dt,curve=this.escape?0:sway*Math.min(1,d/80);s.position=clampPosition({x:s.position.x+(dx/d-dy/d*curve)*step,y:s.position.y+(dy/d+dx/d*curve)*step});}
 }
 confirm(cell:Pick<BoardCell,'id'|'text'>){if(cell.id!==this.target?.id||cell.text!==this.target.text)return false;
  if(!cell.id.startsWith('control-'))this.tokens.shift();this.previousId=cell.id;this.target=undefined;this.escape=undefined;return true;
 }
}
