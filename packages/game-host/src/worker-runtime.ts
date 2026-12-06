import {RoomAuthority} from './authority';
import {RoomChat} from './room-chat';
import type {Member} from '../../network-webrtc/src/room';
import type {MatchRules} from '../../shared-protocol/src/game';
import type {SaucerFrame} from '../../physics/src/network-saucer';

export type AuthorityView=ReturnType<RoomAuthority['view']>;
export type AuthorityRequest=
 | {kind:'start';room:string;hostId:string;members:Member[];rules:MatchRules;revision:number;briefingMs:number;introGate?:boolean;testControls?:boolean;durable?:boolean;chatHistory?:{name:string;text:string}[]}
 | {kind:'restore';snapshot:unknown;room:string;hostId:string;durable?:boolean;reconnectIds?:string[];reconnectUntil?:number}
 | {kind:'commit-ack';serial:number;ok:boolean}
 | {kind:'checkpoint';request:number}
 | {kind:'command';id:string;raw:string}
 | {kind:'chat';id:string;text:unknown;members:Member[]}
 | {kind:'input';id:string;packet:unknown;sentAt:number}
 | {kind:'reconnect';ids:string[];until:number}
 | {kind:'depart';ids:string[]}
 | {kind:'finish'} | {kind:'abort'} | {kind:'ack';serial:number};
export type AuthorityEvent=
 | {kind:'commit';serial:number;snapshot:NonNullable<ReturnType<AuthorityRuntime['checkpoint']>>}
 | {kind:'checkpoint';request:number;snapshot:ReturnType<AuthorityRuntime['checkpoint']>}
 | {kind:'views';views:AuthorityView[];paused:boolean;initial:boolean;heartbeat:boolean}
 | {kind:'frame';serial:number;frame:SaucerFrame}
 | {kind:'command-error';id:string;reason:string}
 | {kind:'chat-error';id:string;reason:string}
 | {kind:'chat';name:string;text:string}
 | {kind:'fatal';reason:string};
export type AuthorityClock={mono:()=>number;wall:()=>number;origin:number};

/** One authority per worker. No browser DOM or RTC objects enter this module. */
export class AuthorityRuntime {
 private authority?:RoomAuthority;private chat=new RoomChat();
 private testControls=false;private durable=false;private commitSeq=0;private pending?:{serial:number;initial:boolean};private queue:AuthorityRequest[]=[];private pendingChat?:{name:string;text:string};private history:{name:string;text:string}[]=[];
 private hostId='';private ids:string[]=[];private stopped=false;
 private nextTick=0;private nextHeartbeat=0;
 private serial=0;private inFlight?:number;private latest?:SaucerFrame;
 constructor(private emit:(event:AuthorityEvent)=>void,private clock:AuthorityClock){}
 private report(initial=false,heartbeat=false){
  const a=this.authority!;
  if(this.durable&&!heartbeat){const snapshot=this.checkpoint()!;const serial=++this.commitSeq;this.pending={serial,initial};this.emit({kind:'commit',serial,snapshot});return;}
  this.emit({kind:'views',views:this.ids.map(id=>a.view(id)),paused:a.paused,initial,heartbeat});
 }
 private sendFrame(){
  if(this.inFlight!==undefined||!this.latest)return;
  const frame=this.latest;this.latest=undefined;this.inFlight=++this.serial;
  this.emit({kind:'frame',serial:this.inFlight,frame});
 }
 private fatal(error:unknown){this.stopped=true;this.latest=undefined;this.pending=undefined;this.queue=[];this.emit({kind:'fatal',reason:String(error).slice(0,240)});}
 receive(p:AuthorityRequest){
  if(this.stopped)return;
  if(p.kind==='commit-ack'){if(this.pending?.serial!==p.serial)return;const pending=this.pending;this.pending=undefined;if(!p.ok){this.fatal('雲端備援未確認，已停止權威運算');return;}if(this.pendingChat){this.emit({kind:'chat',...this.pendingChat});this.pendingChat=undefined;}const a=this.authority!;if(a.interrupting&&a.tick(this.clock.wall(),true)){this.latest=undefined;this.report(pending.initial);return;}this.emit({kind:'views',views:this.ids.map(id=>a.view(id)),paused:a.paused,initial:pending.initial,heartbeat:false});while(!this.pending&&!this.stopped&&this.queue.length)this.receive(this.queue.shift()!);return;}
  if(p.kind==='checkpoint'){if(Number.isSafeInteger(p.request))this.emit({kind:'checkpoint',request:p.request,snapshot:this.pending?undefined:this.checkpoint()});return;}
  if(p.kind==='ack'){if(this.inFlight===p.serial){this.inFlight=undefined;this.sendFrame();}return;}
  if(this.pending){if(p.kind==='input')return;if(this.queue.length>=64){this.fatal('等待雲端備援期間指令佇列已滿');return;}this.queue.push(p);return;}
  if(p.kind==='restore'){
   try{if(this.authority)throw Error('Worker already started');const c=structuredClone(p.snapshot) as NonNullable<ReturnType<AuthorityRuntime['checkpoint']>>;if(c?.schema!==1)throw Error('Invalid runtime checkpoint');const now=this.clock.mono(),wall=this.clock.wall();const a=RoomAuthority.restore(c.authority,now,wall,{room:p.room,hostId:p.hostId});const ids=a.view(p.hostId).publicState.players.map(x=>x.id);this.chat.restore(c.chatRateLimits,ids,wall-c.authority.capturedAt);this.authority=a;this.hostId=p.hostId;this.ids=ids;this.durable=p.durable===true;this.history=Array.isArray(c.chatHistory)?c.chatHistory.filter(m=>m&&typeof m.name==='string'&&m.name.length<=256&&typeof m.text==='string'&&m.text.length<=300).slice(-100):[];if(p.reconnectIds?.length)a.setReconnect(p.reconnectIds,p.reconnectUntil??wall+90000,wall);this.nextTick=now;this.nextHeartbeat=now+1000;this.report(true);}catch(e){this.fatal(e);}return;
  }
  if(p.kind==='start'){
   try{
    if(this.authority)throw Error('Worker already started');
    this.testControls=p.testControls===true;this.hostId=p.hostId;this.ids=p.members.map(m=>m.id);this.durable=p.durable===true;this.history=Array.isArray(p.chatHistory)?structuredClone(p.chatHistory.slice(-100)):[];
    this.authority=new RoomAuthority(p.room,p.hostId,p.members,p.rules,undefined,p.briefingMs);
    this.authority.revision=p.revision;if(p.introGate)this.authority.enableIntro();if(!this.testControls)this.authority.enableSpontaneous();
    const now=this.clock.mono();this.nextTick=now;this.nextHeartbeat=now+1000;
    this.report(true);
   }catch(e){this.fatal(e);}return;
  }
  const a=this.authority;if(!a)return;
  const before=a.revision;
  try{
   switch(p.kind){
    case 'command': a.receive(p.id,p.raw,this.clock.wall());break;
    case 'chat': {
     if(a.paused||a.handTesting)throw Error('儀式暫停');
     const v=a.view(this.hostId),s=v.publicState;
     const m=this.chat.accept(p.id,p.text,p.members,s,this.clock.wall());
     if(s.phase==='DISCUSSION'&&s.readyIds.includes(p.id))a.receive(p.id,JSON.stringify({kind:'game-command',room:a.room,revision:v.revision,phaseRevision:v.phaseRevision,phase:s.phase,action:'ready',ready:false}));
     this.history.push(m);if(this.history.length>100)this.history.shift();if(this.durable){this.pendingChat=m;if(a.revision===before)a.revision++;}else this.emit({kind:'chat',...m});break;
    }
    case 'input': {
     const now=this.clock.mono(),age=this.clock.origin+now-p.sentAt;
     // Stale messages queued while either thread was suspended are not fresh drags.
     if(Number.isFinite(age)&&age>=-20&&age<=350)a.saucerInput(p.id,p.packet,now);
     break;
    }
    case 'reconnect':a.setReconnect(p.ids,p.until,this.clock.wall());break;
    case 'depart':a.depart(p.ids,this.clock.wall());break;
    case 'finish':if(!this.testControls)throw Error('Test controls disabled');a.finishTestAnswer();break;
    case 'abort':if(!this.testControls)throw Error('Test controls disabled');a.abort();break;
   }
   if(a.revision!==before){this.latest=undefined;this.report();}
  }catch(e){
   if(p.kind==='chat')this.emit({kind:'chat-error',id:p.id,reason:String(e).slice(0,160)});
   else if(p.kind==='command'||p.kind==='finish'||p.kind==='abort')this.emit({kind:'command-error',id:p.kind==='command'?p.id:this.hostId,reason:String(e).slice(0,160)});
   else this.fatal(e);
  }
 }
 /** Timer-driven, independent of requestAnimationFrame and UI setInterval. */
 step(){
  const a=this.authority;if(!a||this.stopped||this.pending)return;
  try{
   const now=this.clock.mono();
   if(now>=this.nextTick||a.interrupting){this.nextTick=now+250;if(a.tick(this.clock.wall())){this.latest=undefined;this.report();if(this.pending)return;}}
   const result=a.stepSaucer(now);
   if(result){
    // At most one frame in the message queue and one replaceable pending frame.
    // Never queue thousands of obsolete frames if the host UI stops consuming.
    if(result.changed&&this.durable){this.latest=undefined;this.report();return;}this.latest=result.frame;this.sendFrame();
    if(result.changed){this.latest=undefined;this.report();}
   }else this.latest=undefined;
   if(now>=this.nextHeartbeat){this.nextHeartbeat=now+1000;const v=a.view(this.hostId);if(v.reconnect||v.departure||v.briefingUntil||['DISCUSSION','VOTE','FINAL_JUDGEMENT','RESULT'].includes(v.publicState.phase))this.report(false,true);}
  }catch(e){this.fatal(e);}
 }
 /** Authority-only capture; local trusted host bridge may persist it, never peer transport. */
 checkpoint(){return this.authority?structuredClone({schema:1 as const,authority:this.authority.checkpoint(this.clock.mono(),this.clock.wall()),chatRateLimits:this.chat.checkpoint(),chatHistory:this.history}):undefined;}
 stop(){this.stopped=true;this.latest=undefined;}
}
