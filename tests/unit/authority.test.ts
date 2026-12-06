import {describe,it,expect} from 'vitest';
import {RoomAuthority} from '../../packages/game-host/src/authority';
const members=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player'+i}));
const make=()=>new RoomAuthority('room','p0',members,{mode:'UNKNOWN',manipulatorWeights:[0,1],maxRounds:2,sacrificeProbability:.5},()=>.1);
const packet=(revision:number,action:string,extra:object={})=>JSON.stringify({kind:'game-command',room:'room',revision,action,...extra});
describe('room authority',()=>{
 it('projects only the authenticated private role',()=>{const a=make();for(const m of members){const v=a.view(m.id);expect(v.privateState?.id).toBe(m.id);expect(v.reveal).toBeNull();expect(JSON.stringify(v.publicState)).not.toMatch(/faction|fate|MANIPULATOR/);}});
 it('rejects unknown peer, spoofing, wrong turn and remote answer',()=>{const a=make();for(const [id,raw] of [['bad',packet(0,'question',{text:'Q'})],['p0',packet(0,'question',{text:'Q',playerId:'p1'})],['p1',packet(0,'question',{text:'Q'})],['p0',packet(0,'finish')]])expect(()=>a.receive(id,raw)).toThrow();expect(a.revision).toBe(0);});
 it('synchronizes questions and rejects replay',()=>{const a=make();const p=packet(0,'question',{text:'Q'});a.receive('p0',p);expect(a.view('p1').publicState.currentQuestion).toBe('Q');expect(()=>a.receive('p0',p)).toThrow();a.finishTestAnswer();expect(a.view('p2').publicState.questionerId).toBe('p1');});
 it('supports unanimous ready and host timer',()=>{for(const timed of [false,true]){const a=make();for(const m of members){a.receive(m.id,packet(a.revision,'question',{text:'Q'}));a.finishTestAnswer();}if(timed)a.tick(Number.MAX_SAFE_INTEGER);else for(const m of members)a.receive(m.id,packet(a.revision,'ready',{ready:true}));expect(a.view('p0').publicState.phase).toBe('VOTE');}});
 it('reveals only after abort',()=>{const a=make();a.abort();expect(a.view('p0').reveal).toHaveLength(4);expect(a.view('p0').publicState.outcome).toBe('ABORTED');});
});
