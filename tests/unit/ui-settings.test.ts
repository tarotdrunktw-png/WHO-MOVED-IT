import { describe,it,expect } from 'vitest';
import { validateName,parseSettings,weights } from '../../packages/ui/src/settings';
describe('Phase 03 menu settings',()=>{
 it('validates grapheme count',()=>{expect(validateName(' 甲 ')).toBe('甲');expect(()=>validateName('甲'.repeat(17))).toThrow();expect(validateName('👨‍👩‍👧‍👦'.repeat(16))).toBeTruthy();});
 it('recovers invalid saved settings',()=>{expect(parseSettings('bad').horror).toBe(1);expect(parseSettings('{"name":"甲","horror":9,"volume":-1}')).toEqual({name:'甲',horror:1,volume:70});});
 it('calculates preview probabilities',()=>{expect(weights(6,'UNKNOWN',20)).toEqual([20,40,40]);expect(weights(4,'UNKNOWN',20)).toEqual([20,80]);expect(weights(6,'SPIRIT',20)).toEqual([100,0,0]);expect(weights(5,'CLASSIC',20)).toEqual([0,100]);expect(()=>weights(7,'UNKNOWN',20)).toThrow();});
});
