import {describe,it,expect} from 'vitest';
import {RoomChat} from '../../packages/game-host/src/room-chat';
import type {PublicGame} from '../../packages/shared-protocol/src/game';
const roster=[{id:'h',name:'Host'},{id:'g',name:'Guest'}];
const state=(phase:PublicGame['phase'],missing=false):PublicGame=>({phase,round:1,players:roster.map(p=>({...p,status:missing&&p.id==='g'?'MISSING':'ACTIVE'})),questionerId:null,history:[],currentQuestion:null,answer:[],readyIds:[],discussionDeadline:null,outcome:null});
describe('room chat',()=>{
 it('accepts lobby messages from guests with authenticated names',()=>expect(new RoomChat().accept('g',' 你好 ',roster,undefined,0)).toEqual({name:'Guest',text:'你好'}));
 it('accepts active discussion messages',()=>expect(new RoomChat().accept('g','線索',roster,state('DISCUSSION'),0).text).toBe('線索'));
 it('accepts result messages',()=>expect(new RoomChat().accept('g','下一局',roster,state('RESULT'),0).name).toBe('Guest'));
 it('rejects nonmembers',()=>expect(()=>new RoomChat().accept('x','hi',roster,undefined,0)).toThrow());
 it('rejects missing players in discussion',()=>expect(()=>new RoomChat().accept('g','hi',roster,state('DISCUSSION',true),0)).toThrow());
 it('rejects question, answer and vote chat',()=>{for(const p of ['QUESTION','ANSWER','VOTE','FINAL_JUDGEMENT'] as const)expect(()=>new RoomChat().accept('g','hi',roster,state(p),0)).toThrow();});
 it('validates payload',()=>{for(const t of ['  ','x'.repeat(301),{},null])expect(()=>new RoomChat().accept('g',t,roster,undefined,0)).toThrow();});
 it('rate limits per player',()=>{const c=new RoomChat();c.accept('g','hi',roster,undefined,0);expect(()=>c.accept('g','hi',roster,undefined,499)).toThrow();expect(c.accept('h','hi',roster,undefined,499).name).toBe('Host');expect(c.accept('g','hi',roster,undefined,500).name).toBe('Guest');});
});
