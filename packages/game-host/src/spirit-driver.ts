import {buildBoard,type BoardPlayer,type BoardCell} from '../../physics/src/board';
import {TABLE,arrowTip,type Point} from '../../physics/src/saucer';
import {planSpiritReply,locateToken,type SpiritToken} from '../../semantic-engine/src/index';
import type {NetworkSaucer} from '../../physics/src/network-saucer';
export const SPIRIT_PERSONALITIES=['quiet','friendly','deceptive','chaotic','angry','mysterious'] as const;
export type SpiritPersonality=typeof SPIRIT_PERSONALITIES[number];
// Fictional replies only. Every token must pass the physical board dwell detector.
export class SpiritDriver {
 private tokens:SpiritToken[]; private target?:BoardCell; private escape?:Point; private previousId?:string; private last:number; private elapsed=0;
 constructor(question:string,private players:BoardPlayer[],private style:SpiritPersonality,now:number,private random:()=>number=Math.random,alreadyAnswered=false){
  this.last=now;this.tokens=alreadyAnswered?[]:planSpiritReply(question,random).tokens;
  const extra=style==='friendly'?'相信':style==='deceptive'?'可能':style==='chaotic'?'不知':style==='angry'?'勿問':style==='mysterious'?'秘密':undefined;
  if(!alreadyAnswered&&extra&&random()<.45){const t=locateToken(extra);if(t)this.tokens.push(t);}
 }
 private destination(s:NetworkSaucer){const cells=buildBoard(this.players,s.bank),t=this.tokens[0];return cells.find(c=>!t?c.kind==='control'&&c.text==='止語':t.bank!==null&&t.bank!==s.bank?c.kind==='control'&&c.text==='續言':c.kind===t.kind&&c.text===t.text)!;}
 drive(s:NetworkSaucer,now:number){
  const dt=Math.max(0,Math.min(50,now-this.last));this.last=now;this.elapsed+=dt;
  const target=this.target??=this.destination(s);
  const tip=arrowTip(s.position);
  // Repeated selections (especially consecutive bank changes) must leave the
  // current cell, but only as far as the nearby row gap, never HOME.
  if(this.previousId===target.id&&tip.x>=target.x&&tip.x<target.x+target.width&&tip.y>=target.y&&tip.y<target.y+target.height&&!this.escape){
   this.escape={x:target.x+target.width/2,y:target.y+target.height+2+TABLE.tipOffset};
  }
  const p:Point=this.escape??{x:target.x+target.width/2,y:target.y+target.height/2+TABLE.tipOffset};
  const dx=p.x-s.position.x,dy=p.y-s.position.y,d=Math.hypot(dx,dy);
  // Speed bounded; cross intervening cells well before their dwell threshold.
  const speed=(this.style==='angry'?0.54:this.style==='quiet'?0.34:0.43)*(1+.12*Math.sin(this.elapsed/190));
  if(d<=speed*dt){s.position={...p};if(this.escape){this.escape=undefined;this.previousId=undefined;}}
  else if(d>0){const step=speed*dt; s.position={x:s.position.x+dx/d*step,y:s.position.y+dy/d*step};}
 }
 confirm(cell:Pick<BoardCell,'id'|'text'>){if(cell.id!==this.target?.id||cell.text!==this.target.text)return false;
  if(!cell.id.startsWith('control-'))this.tokens.shift();this.previousId=cell.id;this.target=undefined;this.escape=undefined;return true;
 }
}
