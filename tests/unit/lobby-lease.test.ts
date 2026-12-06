import {describe,it,expect} from 'vitest';
import {LobbyLease} from '../../apps/web/src/lobby-lease';
describe('lobby lease',()=>{
 it('expires before election deadline',()=>{let t=1000;const l=new LobbyLease(()=>t);expect(l.valid()).toBe(false);expect(l.confirm(0,0,t)).toBe(true);t=13000;expect(l.valid()).toBe(false);});
 it('charges response delay and server age',()=>{let t=10000;const l=new LobbyLease(()=>t);expect(l.confirm(1,9000,6000)).toBe(false);});
 it('rejects old epoch and malformed values',()=>{let t=1000;const l=new LobbyLease(()=>t);expect(l.confirm(2,0,t)).toBe(true);t=13000;expect(l.confirm(1,0,t)).toBe(false);expect(l.confirm(2,NaN,t)).toBe(false);expect(l.valid()).toBe(false);});
 it('clear requires fresh confirmation',()=>{const l=new LobbyLease(()=>1000);l.confirm(1,0,1000);l.clear();expect(l.valid()).toBe(false);});
});
