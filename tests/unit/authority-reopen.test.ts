import {describe,it,expect,vi,afterEach} from 'vitest';
import {mountAuthority as actualMountAuthority} from '../../apps/web/src/authority-ui';
import {AuthorityRuntime,type AuthorityRequest,type AuthorityEvent} from '../../packages/game-host/src/worker-runtime';
import type {RoomLink} from '../../packages/network-webrtc/src/room';
class ElementStub {
 children:ElementStub[]=[];textContent='';disabled=false;onclick:(()=>void)|null=null;value='';
 style:Record<string,string>={};dataset:Record<string,string>={};
 selectionStart=0;
 constructor(readonly tag='div'){}
 get childElementCount(){return this.children.length;}
 querySelector(selector:string):ElementStub|null {
  if(selector==='[data-question]'&&this.dataset.question!==undefined)return this;
  for(const child of this.children){const match=child.querySelector(selector);if(match)return match;}
  return null;
 }
 focus(){}
 setSelectionRange(start:number,_end:number){this.selectionStart=start;}
 parent:ElementStub|null=null;
 open=false;

 append(...children:ElementStub[]){
  for(const child of children){
   child.remove();
   child.parent=this;
   this.children.push(child);
  }
 }

 before(...children:ElementStub[]){
  const parent=this.parent;
  if(!parent)return;
  for(const child of children){
   if(child===this)continue;
   child.remove();
   const index=parent.children.indexOf(this);
   child.parent=parent;
   parent.children.splice(index,0,child);
  }
 }

 replaceChildren(...children:ElementStub[]){
  for(const child of this.children){
   child.parent=null;
  }
  this.children=[];
  this.append(...children);
 }

 showModal(){this.open=true;}
 close(){this.open=false;}
 setAttribute(){}
 remove(){
  if(this.parent){
   const index=this.parent.children.indexOf(this);
   if(index>=0)this.parent.children.splice(index,1);
   this.parent=null;
  }
 }
 addEventListener(){}
 find(label:string):ElementStub|undefined {if(this.tag==='button'&&this.textContent===label)return this;for(const c of this.children){const match=c.find(label);if(match)return match;}return undefined;}
 text():string{return this.textContent+' '+this.children.map(c=>c.text()).join(' ');}
}
// Asynchronous message queue: mirrors the worker boundary without requiring a browser in Vitest.
const messages:(()=>void)[]=[];
function flushWorker(){while(messages.length)messages.shift()!();}
class WorkerStub {
 onmessage:((e:{data:AuthorityEvent})=>void)|null=null;onerror:unknown=null;onmessageerror:unknown=null;
 private closed=false;private runtime:AuthorityRuntime;private timer:ReturnType<typeof setInterval>;
 constructor(){const origin=Date.now();this.runtime=new AuthorityRuntime(data=>{messages.push(()=>{if(!this.closed)this.onmessage?.({data:structuredClone(data)});});},{mono:()=>Date.now()-origin,wall:()=>Date.now(),origin});this.timer=setInterval(()=>{flushWorker();this.runtime.step();flushWorker();},1000/60);}
 postMessage(p:AuthorityRequest){const packet=structuredClone(p);messages.push(()=>{if(!this.closed)this.runtime.receive(packet);});}
 terminate(){this.closed=true;clearInterval(this.timer);this.runtime.stop();}
}
const click=(el:ElementStub)=>{el.onclick!();flushWorker();};
const advance=(ms:number)=>{vi.advanceTimersByTime(ms);flushWorker();};
const setup=()=>{vi.stubGlobal('document',{createElement:(tag:string)=>new ElementStub(tag)});vi.stubGlobal('Worker',WorkerStub);vi.useFakeTimers();};
afterEach(()=>{messages.length=0;vi.useRealTimers();vi.unstubAllGlobals();});
const options={mode:'UNKNOWN',zero:20};
describe('room authority reopen',()=>{
 it('unlocks after RESULT, accepts replacement roster and rejects stale commands in the next match',()=>{
  setup();const root=new ElementStub(),members=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player'+i}));
  const packets:unknown[]=[];const seats=()=>members.slice(1).map(m=>({...m,link:{send:(p:unknown)=>{packets.push(p);return true;}} as unknown as RoomLink}));
  const host=mountAuthority(root as unknown as HTMLElement,'host',()=> 'room',()=> 'p0',()=>members,seats,()=>undefined,4,options);
  try {
   click(root.find('開始權威同步測試')!);expect(host.locked()).toBe(true);
   const old=packets[0] as {revision:number};click(root.find('中止測試')!);expect(host.locked()).toBe(false);expect(root.text()).toContain('房間已重新開放');
   members.pop();host.refresh();expect(root.find('開始下一局')!.disabled).toBe(true);
   members.push({id:'p4',name:'Replacement'});host.refresh();expect(root.find('開始下一局')!.disabled).toBe(false);
   packets.length=0;click(root.find('開始下一局')!);expect(host.locked()).toBe(true);
   const next=packets[0] as {revision:number;publicState:{players:{id:string}[]}};expect(next.revision).toBeGreaterThan(old.revision);expect(next.publicState.players.some(p=>p.id==='p4')).toBe(true);
   packets.length=0;host.receive('p1',JSON.stringify({kind:'game-command',room:'room',revision:old.revision,action:'question',text:'old'}));flushWorker();expect(packets).toEqual([{kind:'game-error',room:'room'}]);
   members.pop();advance(1000);expect(host.locked()).toBe(true);expect(root.text()).toContain('非常憤怒');advance(5250);expect(host.locked()).toBe(false);expect(packets.some((p:any)=>p.publicState?.outcome==='EXTINCTION')).toBe(true);
  } finally {host.dispose();}
 });
 it('clears a disconnected guest view and accepts a fresh match with revision zero',()=>{
  setup();const root=new ElementStub();const guest=mountAuthority(root as unknown as HTMLElement,'guest',()=> 'room',()=> 'p1',()=>[],()=>[],()=>undefined,4,options);
  const view=(revision:number,phase:string)=>JSON.stringify({kind:'game-view',room:'room',revision,publicState:{phase,round:1,players:[],readyIds:[],history:[],outcome:'ABORTED'},privateState:{id:'p1',faction:'SEEKER',fate:'ACTIVE'}});
  try{guest.receive('host',view(5,'RESULT'));expect(root.text()).toContain('RESULT');guest.resetGuest();expect(root.text()).not.toContain('RESULT');guest.receive('host',view(0,'QUESTION'));expect(root.text()).toContain('QUESTION');expect(root.text()).toContain('遊戲進行中');}finally{guest.dispose();}
 });
});

describe('phase 10 lobby',()=>{
 it('requires every member ready, cancels countdown on unready, then starts',()=>{
 setup();const root=new ElementStub(),members=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player'+i}));const packets:any[]=[];
 const seats=()=>members.slice(1).map(m=>({...m,link:{send:(p:unknown)=>{packets.push(p);return true;}} as unknown as RoomLink}));
 const host=mountAuthority(root as unknown as HTMLElement,'host',()=> 'room',()=> 'p0',()=>members,seats,()=>undefined,4,options,true);
 const ready=(id:string,value:boolean)=>host.receive(id,JSON.stringify({kind:'lobby-ready',room:'room',ready:value}));
 try{expect(root.find('開始權威同步測試')!.disabled).toBe(true);click(root.find('準備完成')!);for(const m of members.slice(1))ready(m.id,true);expect(root.find('開始權威同步測試')!.disabled).toBe(false);click(root.find('開始權威同步測試')!);advance(1000);ready('p1',false);advance(4000);expect(host.locked()).toBe(false);ready('p1',true);click(root.find('開始權威同步測試')!);advance(3000);expect(host.locked()).toBe(true);expect(packets.some(p=>p.kind==='game-view')).toBe(true);click(root.find('中止測試')!);expect(host.locked()).toBe(false);expect(root.find('開始下一局')!.disabled).toBe(true);}finally{host.dispose();}
 });
 it('rejects outsider ready and resets readiness on roster change',()=>{
 setup();const root=new ElementStub(),members=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player'+i}));const host=mountAuthority(root as unknown as HTMLElement,'host',()=> 'room',()=> 'p0',()=>members,()=>[],()=>undefined,4,options,true);
 try{click(root.find('準備完成')!);for(const id of ['p1','p2','outsider'])host.receive(id,JSON.stringify({kind:'lobby-ready',room:'room',ready:true}));expect(root.find('開始權威同步測試')!.disabled).toBe(true);host.receive('p3',JSON.stringify({kind:'lobby-ready',room:'room',ready:true}));expect(root.find('開始權威同步測試')!.disabled).toBe(false);members[3]={id:'p4',name:'Replacement'};host.refresh();expect(root.find('開始權威同步測試')!.disabled).toBe(true);}finally{host.dispose();}
 });
});


describe('phase 10 question rotation',()=>{
 for(const capacity of [4,5,6])it(`allows every one of ${capacity} players to type and submit in turn`,()=>{
  setup();const members=Array.from({length:capacity},(_,i)=>({id:'p'+i,name:'Player'+i}));const roots=members.map(()=>new ElementStub());const guests:ReturnType<typeof mountAuthority>[]=[];const packets:any[]=[];
  const seats=()=>members.slice(1).map((m,i)=>({...m,link:{send:(p:unknown)=>{packets.push(p);guests[i].receive('host',JSON.stringify(p));return true;}} as unknown as RoomLink}));
  const host=mountAuthority(roots[0] as unknown as HTMLElement,'host',()=> 'room',()=> 'p0',()=>members,seats,()=>undefined,capacity,options);
  for(let i=1;i<capacity;i++){const id=members[i].id;const g=mountAuthority(roots[i] as unknown as HTMLElement,'guest',()=> 'room',()=>id,()=>[],()=>[],()=>({send:(p:unknown)=>host.receive(id,JSON.stringify(p))} as unknown as RoomLink),capacity,options);guests.push(g);g.setJoined();}
  try{click(roots[0].find('開始權威同步測試')!);const inputs=roots.map(r=>r.querySelector('[data-question]')!);
   for(let i=0;i<capacity;i++){for(let j=0;j<capacity;j++)expect(inputs[j].disabled).toBe(i!==j);expect(roots[i].querySelector('[data-question]')).toBe(inputs[i]);inputs[i].value='問題 '+i;click(roots[i].find('送出問題')!);expect(roots[0].text()).toContain('問題 '+i);click(roots[0].find('測試：結束空白回答')!);}
   expect(roots[0].text()).toContain('DISCUSSION');const view=packets.filter(p=>p.kind==='game-view').at(-1);expect(view.publicState.history.map((q:any)=>q.playerId)).toEqual(members.map(m=>m.id));
  }finally{host.dispose();for(const g of guests)g.dispose();}
 });
});

describe('phase 13 voting UI',()=>{
 it('shows six-minute discussion, then vote controls for every player and advances after all ballots',()=>{
 setup();const members=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player'+i}));const roots=members.map(()=>new ElementStub());const guests:ReturnType<typeof mountAuthority>[]=[];
 const seats=()=>members.slice(1).map((m,i)=>({...m,link:{send:(p:unknown)=>{guests[i].receive('host',JSON.stringify(p));return true;}} as unknown as RoomLink}));
 const host=mountAuthority(roots[0] as unknown as HTMLElement,'host',()=> 'room',()=> 'p0',()=>members,seats,()=>undefined,4,options);
 for(let i=1;i<4;i++){const id=members[i].id;const g=mountAuthority(roots[i] as unknown as HTMLElement,'guest',()=> 'room',()=>id,()=>[],()=>[],()=>({send:(p:unknown)=>host.receive(id,JSON.stringify(p))} as unknown as RoomLink),4,options);guests.push(g);g.setJoined();}
 try{click(roots[0].find('開始權威同步測試')!);for(let i=0;i<4;i++){roots[i].querySelector('[data-question]')!.value='問題 '+i;click(roots[i].find('送出問題')!);click(roots[0].find('測試：結束空白回答')!);}
 for(const root of roots){expect(root.text()).toContain('討論剩餘 6:00');click(root.find('完成討論')!);}
 for(const root of roots)expect(root.text()).toContain('公審投票');
 for(const root of roots){click(root.find('不放逐')!);click(root.find('確認投票')!);}
 for(const root of roots){expect(root.text()).toContain('第 2 輪');expect(root.text()).toContain('QUESTION');}
 }finally{host.dispose();for(const g of guests)g.dispose();}
 });
});

function mountAuthority(...args:Parameters<typeof actualMountAuthority>){const [el,role,room,self,roster,seats,guest,capacity,options,lobby,waiting]=args;return actualMountAuthority(el,role,room,self,roster,seats,guest,capacity,options,lobby,waiting,true);}
