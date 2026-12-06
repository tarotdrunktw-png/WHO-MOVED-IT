import {describe,it,expect} from 'vitest';
import {WORD_BANKS,BANK_COUNT} from '../../packages/semantic-engine/src/lexicon';
import {classifyQuestion,planSpiritReply,locateToken} from '../../packages/semantic-engine/src/index';
import {buildBoard} from '../../packages/physics/src/board';
import {NetworkSaucer,validFrame} from '../../packages/physics/src/network-saucer';
const players=Array.from({length:4},(_,i)=>({name:'P'+i,missing:false}));
describe('phase16 vocabulary and rules',()=>{
 it('keeps twelve unique words per bank and fixed board geometry',()=>{expect(BANK_COUNT).toBe(12);for(let b=0;b<BANK_COUNT;b++){expect(new Set(WORD_BANKS[b]).size).toBe(12);const cells=buildBoard(players,b);expect(cells.length).toBe(37);expect(cells.filter(c=>c.kind!=='dynamic')).toEqual(buildBoard(players,0).filter(c=>c.kind!=='dynamic'));}});
 it('cycles all banks and accepts synchronized frames',()=>{const s=new NetworkSaucer('r',1,players,0);for(let b=0;b<BANK_COUNT;b++){expect(s.bank).toBe(b);expect(validFrame(s.step(b,()=>false).frame)).toBe(true);s.nextBank();}expect(s.bank).toBe(0);expect(validFrame({...s.step(20,()=>false).frame,bank:BANK_COUNT})).toBe(false);});
 it('recognizes question categories',()=>{expect(classifyQuestion('你是誰？')).toBe('identity');expect(classifyQuestion('你在哪裡？')).toBe('place');expect(classifyQuestion('什麼時候？')).toBe('time');expect(classifyQuestion('有沒有？')).toBe('yesno');expect(classifyQuestion('xyz')).toBe('unknown');});
 it('maps every planned token to the board',()=>{for(const q of ['你是誰','什麼時候','在哪裡','聽到','心情','記得','多少人','是否','xyz'])for(const n of [0,.25,.5,.75,.999])for(const t of planSpiritReply(q,()=>n).tokens){expect(buildBoard(players,t.bank??0).some(c=>c.kind===t.kind&&c.text===t.text)).toBe(true);}});
 it('rejects invalid RNG and unknown words',()=>{expect(()=>planSpiritReply('x',()=>1)).toThrow();expect(locateToken('任意不存在詞')).toBeUndefined();});
});
