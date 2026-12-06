import {describe,it,expect} from 'vitest';
import {eventFor} from '../../apps/web/src/horror-events';
describe('Phase19 cosmetic events',()=>{
 it('does not trigger before an answer completes',()=>expect(eventFor('room',1,0,'p1')).toBeUndefined());
 it('is deterministic and shared events match across seats',()=>{let shared=0,privateCount=0;for(let i=1;i<=400;i++){const a=eventFor('room',1,i,'p1'),b=eventFor('room',1,i,'p2');expect(eventFor('room',1,i,'p1')).toEqual(a);if(a?.scope==='shared'){shared++;expect(b).toEqual(a);}if(a?.scope==='private')privateCount++;}expect(shared).toBeGreaterThan(0);expect(privateCount).toBeGreaterThan(0);});
});
