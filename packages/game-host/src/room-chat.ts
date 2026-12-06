import type {Member} from '../../network-webrtc/src/room';
import type {PublicGame} from '../../shared-protocol/src/game';
export class RoomChat {
 private last=new Map<string,number>();
 checkpoint(){return [...this.last.entries()];}
 restore(input:unknown,ids:readonly string[],shiftMs=0){if(!Array.isArray(input)||input.length>ids.length||input.some(v=>!Array.isArray(v)||v.length!==2||!ids.includes(v[0])||typeof v[1]!=='number'||!Number.isFinite(v[1]))||new Set(input.map(v=>v[0])).size!==input.length)throw Error('Invalid chat checkpoint');this.last=new Map(input.map(([id,t])=>[id,t+shiftMs]));}
 accept(id:string,text:unknown,roster:Member[],state:PublicGame|undefined,now:number){
  const member=roster.find(m=>m.id===id);if(!member)throw Error('玩家尚未加入房間');
  if(state&&state.phase!=='RESULT'&&!(state.phase==='DISCUSSION'&&state.players.some(p=>p.id===id&&p.status==='ACTIVE')))throw Error('目前階段不能聊天');
  if(typeof text!=='string'||text.length>300||!text.trim())throw Error('訊息須為 1～300 字元');
  if(now-(this.last.get(id)??-Infinity)<500)throw Error('傳送太快，請稍後重試');
  for(const key of this.last.keys())if(!roster.some(m=>m.id===key))this.last.delete(key);
  this.last.set(id,now);return {name:member.name,text:text.trim()};
 }
}
