import {describe,it,expect} from 'vitest';
import {buildBoard,fittedFontSize} from '../../packages/physics/src/board';
import {arrowTip,clampPosition,TABLE,HOME} from '../../packages/physics/src/saucer';
import {hitCell,DwellSelection} from '../../packages/physics/src/dwell';
import {AnswerBuffer} from '../../packages/physics/src/answer-buffer';
const players=(n:number)=>Array.from({length:n},(_,i)=>({name:'玩家'+i,missing:i===1}));
describe('Phase 06 board',()=>{
 for(const n of [4,5,6])it(`${n} players: every cell corner and center reachable`,()=>{const cells=buildBoard(players(n));expect(cells.length).toBe(33+n);expect(new Set(cells.map(c=>c.id)).size).toBe(cells.length);for(const c of cells){for(const dx of [.01,c.width/2,c.width-.01])for(const dy of [.01,c.height/2,c.height-.01]){const p={x:c.x+dx,y:c.y+dy+TABLE.tipOffset};expect(clampPosition(p)).toEqual(p);expect(hitCell(cells,arrowTip(p))?.id).toBe(c.id);}}expect(hitCell(cells,arrowTip(HOME))).toBeUndefined();});
 it('names remain selectable after disappearance',()=>{const c=buildBoard(players(6)).find(c=>c.id==='player-1')!;expect(c.missing).toBe(true);const d=new DwellSelection();d.update(c,0);expect(d.update(c,1500).confirmed).toEqual(c);});
 it('validates names and keeps all 16 graphemes',()=>{const p=players(4);p[0].name='長'.repeat(16);expect(buildBoard(p).find(c=>c.id==='player-0')?.text).toBe(p[0].name);p[0].name='長'.repeat(17);expect(()=>buildBoard(p)).toThrow();p[0].name=p[1].name;expect(()=>buildBoard(p)).toThrow();});
 it('fits without truncating',()=>{expect(fittedFontSize(320,240,20)).toBe(15);expect(fittedFontSize(100,240,20)).toBe(20);});
 it('changes only dynamic cells on continue',()=>{const a=buildBoard(players(6),0),b=buildBoard(players(6),1);expect(a.filter(c=>c.kind!=='dynamic')).toEqual(b.filter(c=>c.kind!=='dynamic'));expect(a.filter(c=>c.kind==='dynamic').map(c=>c.text)).not.toEqual(b.filter(c=>c.kind==='dynamic').map(c=>c.text));expect(b.filter(c=>c.kind==='control').map(c=>c.text)).toEqual(['重述','續言','止語']);});
 it('player names matching controls remain literal',()=>{const a=new AnswerBuffer();expect(a.accept('止語',true)).toBe('word');expect(a.ended).toBe(false);expect(a.text).toBe('止語');});
});
