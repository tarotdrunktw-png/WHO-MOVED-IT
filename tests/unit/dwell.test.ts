import {describe,it,expect} from 'vitest';
import {DwellSelection,hitCell,type AnswerCell} from '../../packages/physics/src/dwell';
import {AnswerBuffer} from '../../packages/physics/src/answer-buffer';
const a:AnswerCell={id:'a',text:'是',x:0,y:0,width:10,height:10};const b={...a,id:'b',text:'否',x:10};
describe('Phase 05 selection',()=>{
 it('checks arrow point, not center',()=>{expect(hitCell([a,b],{x:10,y:5})).toEqual(b);expect(hitCell([a,b],{x:20,y:5})).toBeUndefined();});
 it('confirms exactly at 1500ms only once',()=>{const d=new DwellSelection();d.update(a,0);expect(d.update(a,1499).confirmed).toBeUndefined();expect(d.update(a,1500).confirmed).toEqual(a);expect(d.update(a,9000).confirmed).toBeUndefined();});
 it('resets on exit and permits reentry',()=>{const d=new DwellSelection();d.update(a,0);d.update(undefined,1499);d.update(a,1500);expect(d.update(a,2999).confirmed).toBeUndefined();expect(d.update(a,3000).confirmed).toEqual(a);d.update(undefined,3001);d.update(a,3002);expect(d.update(a,4502).confirmed).toEqual(a);});
 it('switching cells restarts timer',()=>{const d=new DwellSelection();d.update(a,0);d.update(b,1400);expect(d.update(b,1500).elapsed).toBe(100);expect(d.update(b,2900).confirmed).toEqual(b);});
 it('reset clears timer',()=>{const d=new DwellSelection();d.update(a,0);d.reset();expect(d.update(a,5000).elapsed).toBe(0);});
 it('rejects backwards time',()=>{const d=new DwellSelection();d.update(a,10);expect(()=>d.update(a,9)).toThrow();});
 it('joins digits and supports undo',()=>{const x=new AnswerBuffer();['1','9','7','4'].forEach(w=>x.accept(w));expect(x.text).toBe('1974');x.accept('重述');expect(x.text).toBe('197');});
 it('controls never enter answers',()=>{const x=new AnswerBuffer();expect(x.accept('續言')).toBe('continue');x.accept('送仙');x.accept('止語');x.accept('是');expect(x.tokens).toEqual([]);expect(x.ended).toBe(true);x.reset();expect(x.ended).toBe(false);});
});
