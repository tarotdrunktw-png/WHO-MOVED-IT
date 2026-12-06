import { GAME } from '../../shared-protocol/src/constants';
import type { Point } from './saucer';
export interface AnswerCell { id: string; text: string; x: number; y: number; width: number; height: number }
export function hitCell(cells: readonly AnswerCell[], point: Point): AnswerCell | undefined {
 return cells.find(c => point.x >= c.x && point.x < c.x+c.width && point.y >= c.y && point.y < c.y+c.height);
}
export class DwellSelection {
 private target: string | null = null;
 private since = 0;
 private locked = false;
 private last = -Infinity;
 checkpoint(now:number){return {target:this.target,elapsed:this.target===null?0:Math.max(0,Math.min(GAME.dwellMs,now-this.since)),locked:this.locked};}
 /** Retain an already-confirmed cell, but restart unfinished dwell after a handoff. */
 restoreConfirmed(target:string|null,now:number){this.reset();if(target!==null){this.target=target;this.since=now-GAME.dwellMs;this.locked=true;this.last=now;}}
 reset(): void { this.target=null; this.since=0; this.locked=false; this.last=-Infinity; }
 update(cell: AnswerCell | undefined, now: number) {
  if (!Number.isFinite(now) || now < this.last) throw new RangeError('Invalid monotonic clock');
  this.last=now;
  const id=cell?.id ?? null;
  if (id!==this.target) { this.target=id; this.since=now; this.locked=false; }
  const elapsed=id===null?0:Math.min(GAME.dwellMs,now-this.since);
  const confirmed=!!cell && !this.locked && elapsed>=GAME.dwellMs;
  if(confirmed) this.locked=true;
  return {target:id,elapsed,locked:this.locked,confirmed:confirmed?cell:undefined};
 }
}
