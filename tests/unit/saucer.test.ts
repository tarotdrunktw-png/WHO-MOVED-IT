import {describe,it,expect} from 'vitest';
import {SaucerDrag, HOME, TABLE, arrowTip, clampPosition} from '../../packages/physics/src/saucer';
describe('Phase 04 saucer drag',()=>{
 it('rejects outside clicks',()=>{const d=new SaucerDrag();expect(d.begin(1,{x:0,y:0})).toBe(false);});
 it('preserves grab offset and ignores other pointers',()=>{const d=new SaucerDrag();expect(d.begin(1,{x:HOME.x+10,y:HOME.y})).toBe(true);expect(d.move(2,{x:300,y:300})).toBe(false);d.move(1,{x:310,y:300});expect(d.position).toEqual({x:300,y:300});});
 it('clamps both axes',()=>{expect(clampPosition({x:-10,y:900})).toEqual({x:TABLE.margin,y:TABLE.height-TABLE.margin});});
 it('stops on release and cancel',()=>{const d=new SaucerDrag();d.begin(1,HOME);d.end(1);expect(d.move(1,{x:300,y:300})).toBe(false);d.begin(1,HOME);d.cancel();expect(d.dragging).toBe(false);});
 it('arrow always points up',()=>{expect(arrowTip({x:200,y:300})).toEqual({x:200,y:266});});
 it('all demo cell centers reachable',()=>{for(let i=0;i<25;i++){const p={x:176+i%5*112,y:141+Math.floor(i/5)*99+TABLE.tipOffset};expect(clampPosition(p)).toEqual(p);}});
 it('resets position',()=>{const d=new SaucerDrag();d.begin(1,HOME);d.move(1,{x:300,y:300});d.reset();expect(d.position).toEqual(HOME);expect(d.dragging).toBe(false);});
});
