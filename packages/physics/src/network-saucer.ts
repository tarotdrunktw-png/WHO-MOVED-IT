import {categoryBank,decodeCategoryBank,validDeck,type PublicDeck} from '../../semantic-engine/src/categories';
import {BANK_COUNT} from '../../semantic-engine/src/lexicon';
import {GAME} from '../../shared-protocol/src/constants';
import {buildBoard, type BoardPlayer} from './board';
import {DwellSelection,hitCell} from './dwell';
import {HOME,clampPosition,arrowTip,type Point} from './saucer';
export type SaucerInput={kind:'saucer-input';room:string;epoch:number;seq:number;layoutRevision?:number;held:boolean;commit?:boolean;x:number;y:number};
export type SaucerFrame={kind:'saucer-frame';room:string;epoch:number;seq:number;position:Point;sampleTime?:number;bank:number;deck?:PublicDeck;layoutRevision?:number;target:string|null;elapsed:number;locked:boolean};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
export function validInput(p:any):p is SaucerInput{return p?.kind==='saucer-input'&&typeof p.room==='string'&&Number.isSafeInteger(p.epoch)&&Number.isSafeInteger(p.seq)&&p.seq>=0&&(p.layoutRevision===undefined||Number.isSafeInteger(p.layoutRevision)&&p.layoutRevision>=0)&&typeof p.held==='boolean'&&(p.commit===undefined||typeof p.commit==='boolean'&&!p.held)&&finite(p.x)&&finite(p.y)&&Math.abs(p.x)<=2000&&Math.abs(p.y)<=2000;}
export function validFrame(p:any):p is SaucerFrame{return p?.kind==='saucer-frame'&&typeof p.room==='string'&&Number.isSafeInteger(p.epoch)&&Number.isSafeInteger(p.seq)&&p.seq>=0&&finite(p.position?.x)&&finite(p.position?.y)&&(p.sampleTime===undefined||finite(p.sampleTime)&&p.sampleTime>=0)&&Number.isSafeInteger(p.bank)&&(p.deck===undefined?p.bank>=0&&p.bank<BANK_COUNT:validDeck(p.deck)&&!!decodeCategoryBank(p.bank)&&Number.isSafeInteger(p.layoutRevision)&&p.layoutRevision>=0)&&(p.target===null||typeof p.target==='string'&&p.target.length<=32)&&finite(p.elapsed)&&p.elapsed>=0&&p.elapsed<=GAME.dwellMs&&typeof p.locked==='boolean';}
export class NetworkSaucer {
 position:Point={...HOME};bank=0;layoutRevision=0;private cachedCells?:ReturnType<typeof buildBoard>;private cachedBank=-1;private seq=0;private last:number;private dwell=new DwellSelection();private confirmedId:string|null=null;private intents=new Map<string,{seq:number;layoutRevision?:number;held:boolean;commit:boolean;point:Point;at:number}>();
 constructor(readonly room:string,public epoch:number,private players:BoardPlayer[],now:number,readonly deck?:PublicDeck){this.last=now;if(deck){if(!validDeck(deck))throw Error("Invalid deck");this.bank=categoryBank(0,0);}}
 input(id:string,p:SaucerInput,now:number){if(!validInput(p)||p.room!==this.room||p.epoch!==this.epoch||this.deck&&p.layoutRevision!==this.layoutRevision||p.seq<=(this.intents.get(id)?.seq??-1))return;this.intents.set(id,{seq:p.seq,held:p.held,commit:p.commit===true,point:clampPosition({x:p.x,y:p.y}),at:now});}
 step(now:number,canMove:(id:string)=>boolean){const gap=Math.max(0,now-this.last);this.last=now;if(gap>1250&&this.confirmedId===null)this.dwell.reset();let fx=0,fy=0,n=0;const contributors:string[]=[];for(const [id,v] of this.intents){const eligible=(v.held||v.commit)&&now>=v.at&&now-v.at<=350&&canMove(id);v.commit=false;if(!eligible)continue;fx+=v.point.x;fy+=v.point.y;n++;contributors.push(id);}if(n)this.position=clampPosition({x:fx/n,y:fy/n});const cell=hitCell(this.cells(),arrowTip(this.position));if(cell?.id!==this.confirmedId)this.confirmedId=null;const state=this.dwell.update(cell,now);if(state.confirmed)this.confirmedId=state.confirmed.id;const frame:SaucerFrame={kind:'saucer-frame',room:this.room,epoch:this.epoch,seq:++this.seq,position:{...this.position},sampleTime:now,bank:this.bank,...(this.deck?{deck:this.deck,layoutRevision:this.layoutRevision}:{}),target:state.target,elapsed:state.elapsed,locked:state.locked};return {frame,confirmed:state.confirmed,contributors};}
 /** Do not migrate stale held-pointer intents or monotonic timestamps. */
 checkpoint(now:number){return structuredClone({position:this.position,bank:this.bank,deck:this.deck,layoutRevision:this.layoutRevision,epoch:this.epoch,seq:this.seq,confirmedId:this.confirmedId,dwell:this.dwell.checkpoint(now)});}
 static restore(room:string,epoch:number,players:BoardPlayer[],now:number,c:ReturnType<NetworkSaucer['checkpoint']>){
  if(!c||!finite(c.position?.x)||!finite(c.position?.y)||!Number.isInteger(c.bank)||(c.deck===undefined?(c.bank<0||c.bank>=BANK_COUNT):(!validDeck(c.deck)||!decodeCategoryBank(c.bank)||!Number.isSafeInteger(c.layoutRevision)||c.layoutRevision<0))||!Number.isSafeInteger(epoch)||epoch<0||!finite(now))throw Error('Invalid saucer checkpoint');
  const s=new NetworkSaucer(room,epoch,players,now,c.deck);s.layoutRevision=c.layoutRevision??0;s.position=clampPosition(c.position);s.bank=c.bank;
  if(c.confirmedId!==null&&typeof c.confirmedId!=='string')throw Error('Invalid confirmed cell');
  const current=hitCell(s.cells(),arrowTip(s.position));if(c.confirmedId===current?.id&&c.dwell?.locked===true){s.confirmedId=c.confirmedId;s.dwell.restoreConfirmed(s.confirmedId,now);}return s;
 }
 resumeAfterPause(epoch:number){this.epoch=epoch;this.seq=0;this.intents.clear();if(this.confirmedId===null)this.dwell.reset();}
 private cells(){if(!this.cachedCells||this.cachedBank!==this.bank){this.cachedCells=buildBoard(this.players,this.bank,this.deck);this.cachedBank=this.bank;}return this.cachedCells;}
 nextBank(){if(!this.deck)this.bank=(this.bank+1)%BANK_COUNT;}
 switchBank(bank:number){if(!this.deck||!decodeCategoryBank(bank)||bank===this.bank)return false;this.bank=bank;this.layoutRevision++;this.intents.clear();this.dwell.reset();this.confirmedId=null;
 // Keep the disc visible, but move to a neutral gap so a newly displayed cell cannot auto-confirm.
 this.position={x:400,y:566};return true;}
 boardCells(){return this.cells();}
 get lastStepTime(){return this.last;}
}
