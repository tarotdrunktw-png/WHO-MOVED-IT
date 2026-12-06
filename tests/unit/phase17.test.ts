import {describe,it,expect} from 'vitest';
import {RoomAuthority} from '../../packages/game-host/src/authority';
const members=Array.from({length:5},(_,i)=>({id:'p'+i,name:'Player'+i}));
const make=(zero=true)=>new RoomAuthority('room','p0',members,{mode:'UNKNOWN',manipulatorWeights:zero?[1,0]:[0,1],maxRounds:2,sacrificeProbability:1},()=>.5);
function ask(a:RoomAuthority,text:string){const v=a.view('p0');a.receive(v.publicState.questionerId!,JSON.stringify({kind:'game-command',room:'room',revision:v.revision,action:'question',text}));}
function run(a:RoomAuthority,start=0,limit=120000){for(let now=start;now<start+limit;now+=16){const r=a.stepSaucer(now);if(!r)return;}}
describe('phase17 autonomous spirit',()=>{
 it('answers all five questions and reaches discussion with real confirmed tokens',()=>{const a=make();for(const q of ['你是誰','你在哪裡','何時','多少人','心情']){ask(a,q);run(a);}const v=a.view('p0');expect(v.publicState.phase).toBe('DISCUSSION');expect(v.publicState.history.length).toBe(5);expect(v.publicState.history.every(h=>h.answer.length>0&&h.answer.every(w=>!['續言','止語','重述'].includes(w)))).toBe(true);expect(v.reveal).toBeNull();});
 it('does not move while a human manipulator remains',()=>{const a=make(false);ask(a,'你是誰');const first=a.stepSaucer(0)!.frame.position;run(a,16,10000);expect(a.stepSaucer(10016)!.frame.position).toEqual(first);expect(a.view('p0').publicState.answer).toEqual([]);});
 it('pauses during reconnect then completes',()=>{const a=make();ask(a,'你在哪裡');a.stepSaucer(0);a.setReconnect(['p1'],15000,0);expect(a.stepSaucer(1000)).toBeUndefined();a.setReconnect([],0,2000);run(a,2000);expect(a.view('p0').publicState.history.length).toBe(1);});
 it('takes over after last manipulator leaves a five-player game',()=>{const a=make(false);const id=members.find(m=>a.view(m.id).privateState?.faction==='MANIPULATOR')!.id;a.depart([id],0);a.tick(5000);ask(a,'你是誰');run(a);expect(a.view('p0').publicState.history.length).toBe(1);});
});

 it('phase17 hotfix: completes two rounds without returning home between words',()=>{
  const a=make();let now=0;
  for(let round=0;round<2;round++){
   for(let i=0;i<5;i++){
    ask(a,'你在哪裡');let confirmed=false;let ended=false;
    for(let j=0;j<6000;j++,now+=16){const result=a.stepSaucer(now);if(!result){ended=true;break;}const f=result.frame;
     if(confirmed)expect(f.position.y<630).toBe(true);
     if(f.locked)confirmed=true;
    }expect(ended).toBe(true);now+=16;
   }
   const v=a.view('p0');expect(v.publicState.phase).toBe('DISCUSSION');
   if(round===0){for(const m of members){const v=a.view(m.id);a.receive(m.id,JSON.stringify({kind:'game-command',room:'room',revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action:'ready',ready:true}));}
    for(const m of members){const v=a.view(m.id);a.receive(m.id,JSON.stringify({kind:'game-command',room:'room',revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action:'vote',choices:[]}));}}
  }expect(a.view('p0').publicState.history.length).toBe(10);
 });
