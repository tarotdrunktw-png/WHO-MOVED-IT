export type Point = { x: number; y: number };
export const TABLE = Object.freeze({width: 800, height: 760, margin: 104, radius: 48, tipOffset: 34});
export const HOME: Readonly<Point> = Object.freeze({x:400,y:642});
export function clampPosition(p: Point): Point {
 if (!Number.isFinite(p.x)||!Number.isFinite(p.y)) throw new RangeError('Invalid position');
 return {x:Math.max(TABLE.margin,Math.min(TABLE.width-TABLE.margin,p.x)),y:Math.max(TABLE.margin,Math.min(TABLE.height-TABLE.margin,p.y))};
}
export function arrowTip(p: Point): Point {return {x:p.x,y:p.y-TABLE.tipOffset};}
export function insideSaucer(p: Point, center: Point): boolean {return Math.hypot(p.x-center.x,p.y-center.y)<=TABLE.radius;}
export class SaucerDrag {
 position: Point={...HOME}; private pointer: number|null=null; private offset: Point={x:0,y:0};
 get dragging(){return this.pointer!==null;}
 begin(id:number,p:Point):boolean {if(this.dragging||!insideSaucer(p,this.position))return false;this.pointer=id;this.offset={x:p.x-this.position.x,y:p.y-this.position.y};return true;}
 move(id:number,p:Point):boolean {if(this.pointer!==id)return false;this.position=clampPosition({x:p.x-this.offset.x,y:p.y-this.offset.y});return true;}
 end(id:number):void {if(this.pointer===id)this.pointer=null;}
 cancel():void {this.pointer=null;}
 reset():void {this.cancel();this.position={...HOME};}
}
