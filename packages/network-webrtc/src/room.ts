import {MotionPacer} from './motion-pacer';
import {roomIceServers} from './ice-config';
import {parseSignal,gather} from './diagnostic';
import {validateName} from '../../ui/src/settings';
export type Signal={v:1;room:string;seat:string;description:RTCSessionDescriptionInit};
export function decodeSignal(raw:string,type:'offer'|'answer'):Signal{
 if(raw.length>140000)throw Error('邀請碼過長');const p=JSON.parse(raw);if(p?.v!==1||!validId(p.room)||!validId(p.seat))throw Error('邀請碼格式錯誤');return {v:1,room:p.room,seat:p.seat,description:parseSignal(JSON.stringify(p.description),type)};
}
const validId=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
export const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
export type Member={id:string;name:string};
export const WORD_PROTOCOL=2;
export type Snapshot={kind:'roster';room:string;capacity:number;members:Member[];wordProtocol?:number};
export function readRoster(raw:unknown,room:string):Snapshot|undefined{try{if(typeof raw!=='string'||raw.length>8192)return;const p=JSON.parse(raw);if(p?.kind!=='roster'||p.room!==room||![4,5,6].includes(p.capacity)||!Array.isArray(p.members)||p.members.length<1||p.members.length>p.capacity)return;const ids=new Set<string>(),names=new Set<string>();const members:Member[]=p.members.map((m:Member)=>{if(!validId(m.id)||ids.has(m.id)||typeof m.name!=='string')throw Error();const name=validateName(m.name);if(names.has(name))throw Error();ids.add(m.id);names.add(name);return {id:m.id,name};});return {kind:'roster',room,capacity:p.capacity,members,...(Number.isSafeInteger(p.wordProtocol)?{wordProtocol:p.wordProtocol}:{})};}catch{return;}}
export class RoomLink{
 readonly pc:RTCPeerConnection; channel?:RTCDataChannel; private motion?:RTCDataChannel; private abort=new AbortController(); private closed=false; private disconnectTimer?:ReturnType<typeof setTimeout>;
 private pacer=new MotionPacer();private pacedMotion=0;private sentMotion=0;private droppedMotion=0;private sentReliable=0;private failedReliable=0;private lastStats=-Infinity;private statsPending=false;private rttMs:number|null=null;
 constructor(stun:boolean,private receive:(raw:unknown)=>void,private change:()=>void,private externalGrace=false){this.pc=new RTCPeerConnection({iceServers:roomIceServers(stun)});this.pc.onconnectionstatechange=()=>this.connectionChanged();this.pc.ondatachannel=e=>e.channel.label==='wmi-motion-v1'?this.bindMotion(e.channel):this.bind(e.channel);}
 private connectionChanged(){if(this.closed)return;if(this.externalGrace){this.change();return;}if(this.pc.connectionState==='disconnected'){this.disconnectTimer??=setTimeout(()=>{this.disconnectTimer=undefined;if(!this.closed&&this.pc.connectionState==='disconnected'){this.close();this.change();}},15000);}else{clearTimeout(this.disconnectTimer);this.disconnectTimer=undefined;}this.change();}
 private bind(c:RTCDataChannel){if(this.closed||this.channel||c.label!=='wmi-room-v1'){c.close();return;}this.channel=c;c.onmessage=e=>{if(!this.closed)this.receive(e.data);};c.onopen=c.onclose=c.onerror=()=>this.change();this.change();}
 private bindMotion(c:RTCDataChannel){if(this.closed||this.motion||c.label!=='wmi-motion-v1'){c.close();return;}this.motion=c;c.onmessage=e=>{if(this.closed||typeof e.data!=='string'||e.data.length>2048)return;try{if(JSON.parse(e.data)?.kind==='saucer-frame')this.receive(e.data);}catch{}};}
 async offer(){this.bind(this.pc.createDataChannel('wmi-room-v1'));this.bindMotion(this.pc.createDataChannel('wmi-motion-v1',{ordered:false,maxRetransmits:0}));await this.pc.setLocalDescription(await this.pc.createOffer());await gather(this.pc,this.abort.signal);return this.description();}
 async answer(offer:RTCSessionDescriptionInit){await this.pc.setRemoteDescription(offer);await this.pc.setLocalDescription(await this.pc.createAnswer());await gather(this.pc,this.abort.signal);return this.description();}
 async apply(answer:RTCSessionDescriptionInit){await this.pc.setRemoteDescription(answer);}
 private description(){const d=this.pc.localDescription;if(!d||this.closed)throw Error('連線已取消');return {type:d.type,sdp:d.sdp};}
 motionDiagnostics(){
  const now=performance.now();if(!this.closed&&!this.statsPending&&now-this.lastStats>=2000&&typeof this.pc.getStats==='function'){
   this.lastStats=now;this.statsPending=true;void Promise.resolve().then(()=>this.pc.getStats()).then(report=>{if(this.closed)return;let rtt:number|null=null;report.forEach(s=>{if(s.type==='candidate-pair'&&s.state==='succeeded'&&s.nominated&&Number.isFinite(s.currentRoundTripTime)&&s.currentRoundTripTime>=0)rtt=Math.round(s.currentRoundTripTime*1000);});this.rttMs=rtt;}).catch(()=>{}).finally(()=>{this.statsPending=false;});
  }
  return {rttMs:this.rttMs,motionTargetHz:this.pacer.hz,pacedMotion:this.pacedMotion,sentMotion:this.sentMotion,droppedMotion:this.droppedMotion,sentReliable:this.sentReliable,failedReliable:this.failedReliable,motionState:this.motion?.readyState??"absent",motionQueuedBytes:this.motion?.bufferedAmount??0,reliableQueuedBytes:this.channel?.bufferedAmount??0};}
 send(p:unknown){
  if(this.closed)return false;
  if((p as {kind?:string}|null)?.kind==='saucer-frame'&&this.motion){
   if(this.motion.readyState!=='open'){this.droppedMotion++;return false;}
   const f=p as {epoch?:number;bank?:number;layoutRevision?:number;target?:string|null;locked?:boolean;deck?:{seed?:number}};
   const key=JSON.stringify([f.epoch,f.bank,f.layoutRevision,f.deck?.seed,f.target,f.locked]);
   const now=performance.now(),decision=this.pacer.allow(now,this.motion.bufferedAmount,key);
   if(decision==='paced'){this.pacedMotion++;return false;}
   if(decision==='pressure'){this.droppedMotion++;return false;}
   try{this.motion.send(JSON.stringify(p));this.pacer.sent(now,key);this.sentMotion++;return true;}catch{this.droppedMotion++;return false;}
  }
  if(this.channel?.readyState!=='open'||this.channel.bufferedAmount>65536){this.failedReliable++;return false;}
  try{this.channel.send(JSON.stringify(p));this.sentReliable++;return true;}catch{this.failedReliable++;return false;}
 }
 close(){if(this.closed)return;this.closed=true;clearTimeout(this.disconnectTimer);this.disconnectTimer=undefined;this.abort.abort();this.motion?.close();this.channel?.close();this.pc.close();}
}
