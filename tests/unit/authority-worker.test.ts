import {describe,it,expect} from 'vitest';
import {AuthorityRuntime,type AuthorityEvent,type AuthorityView} from '../../packages/game-host/src/worker-runtime';
import {GAME} from '../../packages/shared-protocol/src/constants';

function fixture(n=4,weights:readonly number[]=n===6?[1,0,0]:[1,0]){
 let mono=0;const origin=Date.now(),members=Array.from({length:n},(_,i)=>({id:'p'+i,name:'Player'+i}));
 const events:AuthorityEvent[]=[];let lastViews:Extract<AuthorityEvent,{kind:'views'}>|undefined,lastFrame:Extract<AuthorityEvent,{kind:'frame'}>|undefined;const runtime=new AuthorityRuntime(e=>{const copy=structuredClone(e);events.push(copy);if(copy.kind==='views')lastViews=copy;else if(copy.kind==='frame')lastFrame=copy;},{mono:()=>mono,wall:()=>origin+mono,origin});
 runtime.receive({kind:'start',testControls:true,room:'room',hostId:'p0',members,rules:{mode:'UNKNOWN',manipulatorWeights:weights,maxRounds:2,sacrificeProbability:1},revision:10,briefingMs:0});
 const view=(id='p0')=>(lastViews!.views.find(v=>v.privateState?.id===id)!);
 const command=(id:string,action:string,extra:object,v:AuthorityView=view())=>runtime.receive({kind:'command',id,raw:JSON.stringify({kind:'game-command',room:'room',revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action,...extra})});
 function step(ms=16,ack=true){mono+=ms;runtime.step();if(ack){if(lastFrame)runtime.receive({kind:'ack',serial:lastFrame.serial});}}
 function answer(){const v=view();command(v.publicState.questionerId!,'question',{text:'你是誰'});for(let i=0;i<8000&&view().publicState.phase==='ANSWER';i++)step();expect(view().publicState.phase).not.toBe('ANSWER');}
 return {runtime,events,view,command,step,answer,members,origin,mono:()=>mono};
}
describe('HF05-D worker authority runtime',()=>{
 for(const n of [4,5,6])it(`completes two full autonomous rounds for ${n} players`,()=>{
  const f=fixture(n);for(let r=0;r<2;r++){
   for(let i=0;i<n;i++)f.answer();expect(f.view().publicState.phase).toBe('DISCUSSION');
   const d=f.view();for(const m of f.members)f.command(m.id,'ready',{ready:true},d);
   const v=f.view();expect(v.publicState.phase).toBe(r===0?'VOTE':'FINAL_JUDGEMENT');for(const m of f.members)f.command(m.id,'vote',{choices:[]},v);
  }
  expect(f.view().publicState.outcome).toBe('SEEKERS_WIN');expect(f.view().publicState.history).toHaveLength(n*2);
  expect(f.view().publicState.history.every(q=>q.answer.length>0)).toBe(true);expect(f.events.some(e=>e.kind==='fatal')).toBe(false);
 });
 it('coalesces frames while UI does not acknowledge, then resumes latest frame',()=>{
  const f=fixture();f.command('p0','question',{text:'你是誰'});for(let i=0;i<30;i++)f.step(16,false);
  const frames=()=>f.events.filter((e):e is Extract<AuthorityEvent,{kind:'frame'}>=>e.kind==='frame');expect(frames()).toHaveLength(1);
  const first=frames()[0];f.runtime.receive({kind:'ack',serial:first.serial+1});expect(frames()).toHaveLength(1);
  f.runtime.receive({kind:'ack',serial:first.serial});expect(frames()).toHaveLength(2);expect(frames()[1].frame.seq-first.frame.seq).toBeGreaterThan(20);
 });
 it('rejects stale and non-manipulator inputs; accepts fresh authorized input',()=>{
  const f=fixture(4,[0,1]);const manip=f.members.find(m=>f.view(m.id).privateState?.faction==='MANIPULATOR')!;const seeker=f.members.find(m=>m!==manip)!;
  f.command('p0','question',{text:'Q'});f.step();const frame=()=>f.events.filter((e):e is Extract<AuthorityEvent,{kind:'frame'}>=>e.kind==='frame').at(-1)!.frame;const first=frame();const input={kind:'saucer-input',room:'room',epoch:first.epoch,seq:1,layoutRevision:first.layoutRevision,held:true,x:300,y:300};
  f.runtime.receive({kind:'input',id:manip.id,packet:input,sentAt:f.origin+f.mono()-1000});f.runtime.receive({kind:'input',id:seeker.id,packet:input,sentAt:f.origin+f.mono()});f.step();expect(frame().position).toEqual(first.position);
  f.runtime.receive({kind:'input',id:manip.id,packet:input,sentAt:f.origin+f.mono()});f.step();expect(frame().position).not.toEqual(first.position);
 });
 it('pauses on reconnect, rejects stale commands, resumes with a fresh epoch',()=>{
  const f=fixture();const initial=f.view();f.command('p0','question',{text:'你是誰'});f.step();const frames=()=>f.events.filter((e):e is Extract<AuthorityEvent,{kind:'frame'}>=>e.kind==='frame');const epoch=frames().at(-1)!.frame.epoch;
  f.runtime.receive({kind:'reconnect',ids:['p1'],until:f.origin+15000});const count=frames().length;for(let i=0;i<100;i++)f.step();expect(frames()).toHaveLength(count);expect(f.view().reconnect?.ids).toEqual(['p1']);
  f.command('p0','question',{text:'stale'},initial);expect(f.events.at(-1)?.kind).toBe('command-error');f.runtime.receive({kind:'reconnect',ids:[],until:0});f.step();expect(frames().at(-1)!.frame.epoch).toBeGreaterThan(epoch);
 });
 it('validates discussion chat in the worker and clears readiness',()=>{
  const f=fixture();f.runtime.receive({kind:'chat',id:'p0',text:'blocked',members:f.members});expect(f.events.at(-1)?.kind).toBe('chat-error');
  for(let i=0;i<4;i++){f.command(f.view().publicState.questionerId!,'question',{text:'Q'});f.runtime.receive({kind:'finish'});}
  f.command('p0','ready',{ready:true});expect(f.view().publicState.readyIds).toContain('p0');f.runtime.receive({kind:'chat',id:'p0',text:'Hello',members:f.members});expect(f.events.some(e=>e.kind==='chat'&&e.text==='Hello')).toBe(true);expect(f.view().publicState.readyIds).not.toContain('p0');
  f.step(GAME.discussionMs+1000);expect(f.view().publicState.phase).toBe('VOTE');f.runtime.receive({kind:'chat',id:'p1',text:'blocked',members:f.members});expect(f.events.at(-1)?.kind).toBe('chat-error');
 });
 it('keeps individual views private and stops after disposal',()=>{
  const f=fixture(6,[0,0,1]);const initial=f.events[0];expect(initial.kind).toBe('views');if(initial.kind!=='views')throw Error();
  for(const v of initial.views){expect(v.reveal).toBeNull();expect(JSON.stringify(v.publicState)).not.toMatch(/faction|fate|MANIPULATOR/);}
  expect(new Set(initial.views.map(v=>v.privateState?.id)).size).toBe(6);f.runtime.stop();const n=f.events.length;f.command('p0','question',{text:'Q'});f.step();expect(f.events).toHaveLength(n);
 });
});
