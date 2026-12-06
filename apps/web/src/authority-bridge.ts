import type {AuthorityRequest,AuthorityEvent,AuthorityView} from '../../../packages/game-host/src/worker-runtime';
import type {Member} from '../../../packages/network-webrtc/src/room';
import type {SaucerFrame} from '../../../packages/physics/src/network-saucer';

type Start=Extract<AuthorityRequest,{kind:'start'|'restore'}>;
type Callbacks={
 views:(initial:boolean,heartbeat:boolean)=>void;
 frame:(frame:SaucerFrame)=>void;
 error:(id:string,reason:string)=>void;
 chat:(message:{name:string;text:string})=>void;
 chatError:(id:string,reason:string)=>void;
 fatal:(reason:string)=>void;
 persist?:(snapshot:Extract<AuthorityEvent,{kind:'commit'}>['snapshot'])=>Promise<void>;
};
/** Main-thread transport adapter; contains only per-peer cached views, not GameCore. */
export class WorkerAuthority {
 private worker:Worker;private views=new Map<string,AuthorityView>();
 private checkpointSeq=0;private pendingCheckpoint?:{id:number;resolve:(v:Extract<AuthorityEvent,{kind:'checkpoint'}>['snapshot'])=>void;timer:ReturnType<typeof setTimeout>};
 private closed=false;private startupTimer:ReturnType<typeof setTimeout>|undefined;
 paused=false;revision=0;
 constructor(start:Start,private callbacks:Callbacks){
  this.worker=new Worker(new URL('./authority-worker.ts',import.meta.url),{type:'module',name:'wmi-authority'});
  this.worker.onmessage=(event:MessageEvent<AuthorityEvent>)=>this.onMessage(event.data);
  this.worker.onerror=e=>{e.preventDefault();this.fail(e.message||'Worker execution error');};
  this.worker.onmessageerror=()=>this.fail('Worker message decode error');
  this.startupTimer=setTimeout(()=>this.fail('Worker initialization timeout'),10000);
  try{this.post(start);}catch(e){this.dispose();throw e;}
 }
 private post(p:AuthorityRequest){if(this.closed)throw Error('遊戲運算服務已停止');this.worker.postMessage(p);}
 private onMessage(p:AuthorityEvent){
  if(this.closed)return;
  if(p.kind==='commit'){void (async()=>{try{if(!this.callbacks.persist)throw Error('Missing checkpoint persistence');await this.callbacks.persist(p.snapshot);if(!this.closed)this.post({kind:'commit-ack',serial:p.serial,ok:true});}catch{if(!this.closed)this.post({kind:'commit-ack',serial:p.serial,ok:false});}})();return;}
  if(p.kind==='checkpoint'){const pending=this.pendingCheckpoint;if(pending&&pending.id===p.request){clearTimeout(pending.timer);this.pendingCheckpoint=undefined;pending.resolve(p.snapshot);}return;}
  if(p.kind==='views'){
   if(p.initial)clearTimeout(this.startupTimer);
   const next=new Map<string,AuthorityView>();for(const v of p.views)if(v.privateState)next.set(v.privateState.id,v);
   const first=p.views[0];if(!first||first.revision<this.revision)return;
   this.views=next;this.revision=first.revision;this.paused=p.paused;
   this.callbacks.views(p.initial,p.heartbeat);
  }else if(p.kind==='frame'){
   try{this.callbacks.frame(p.frame);}finally{if(!this.closed)this.post({kind:'ack',serial:p.serial});}
  }else if(p.kind==='command-error')this.callbacks.error(p.id,p.reason);
  else if(p.kind==='chat')this.callbacks.chat({name:p.name,text:p.text});
  else if(p.kind==='chat-error')this.callbacks.chatError(p.id,p.reason);
  else if(p.kind==='fatal')this.fail(p.reason);
 }
 private fail(reason:string){if(this.closed)return;this.dispose();this.callbacks.fatal(reason);}
 view(id:string):AuthorityView{const v=this.views.get(id);if(!v)throw Error('Unknown worker view');return v;}
 receive(id:string,raw:string){this.post({kind:'command',id,raw});}
 sendChat(id:string,text:unknown,members:Member[]){this.post({kind:'chat',id,text,members});}
 saucerInput(id:string,packet:unknown){this.post({kind:'input',id,packet,sentAt:performance.timeOrigin+performance.now()});}
 setReconnect(ids:string[],until:number){this.post({kind:'reconnect',ids,until});}
 depart(ids:string[]){this.post({kind:'depart',ids});}
 finishTestAnswer(){this.post({kind:'finish'});}
 abort(){this.post({kind:'abort'});}
 checkpoint(){return new Promise<Extract<AuthorityEvent,{kind:'checkpoint'}>['snapshot']>(resolve=>{if(this.closed||this.pendingCheckpoint){resolve(undefined);return;}const id=++this.checkpointSeq;const timer=setTimeout(()=>{if(this.pendingCheckpoint?.id===id){this.pendingCheckpoint=undefined;resolve(undefined);}},2500);this.pendingCheckpoint={id,resolve,timer};try{this.post({kind:'checkpoint',request:id});}catch{clearTimeout(timer);this.pendingCheckpoint=undefined;resolve(undefined);}});}
 dispose(){const pending=this.pendingCheckpoint;if(pending){clearTimeout(pending.timer);this.pendingCheckpoint=undefined;pending.resolve(undefined);}if(this.closed)return;this.closed=true;clearTimeout(this.startupTimer);this.worker.onmessage=null;this.worker.onerror=null;this.worker.onmessageerror=null;this.worker.terminate();this.views.clear();}
}
