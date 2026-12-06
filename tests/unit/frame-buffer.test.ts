import {describe,it,expect} from 'vitest';
import {RemoteFrameBuffer} from '../../packages/physics/src/frame-buffer';
import type {SaucerFrame} from '../../packages/physics/src/network-saucer';
const frame=(time:number,x:number):SaucerFrame=>({kind:'saucer-frame',room:'room',epoch:1,seq:time,position:{x,y:200},sampleTime:time,bank:0,target:null,elapsed:0,locked:false});
describe('remote frame presentation',()=>{
 it('interpolates between host samples arriving in a burst',()=>{const b=new RemoteFrameBuffer();b.push(frame(0,0),1000);b.push(frame(20,20),1040);b.push(frame(40,40),1040);expect(b.at(1090)).toEqual({x:10,y:200});expect(b.at(1110)).toEqual({x:30,y:200});});
 it('holds the latest authoritative position instead of extrapolating',()=>{const b=new RemoteFrameBuffer();b.push(frame(0,0),1000);b.push(frame(20,20),1020);expect(b.at(1200)).toEqual({x:20,y:200});});
 it('does not rewind on a repeated render timestamp',()=>{const b=new RemoteFrameBuffer();b.push(frame(0,0),1000);b.push(frame(40,40),1040);expect(b.at(1110)?.x).toBe(30);expect(b.at(1100)?.x).toBe(30);});
 it('reanchors after interruption or epoch reset',()=>{const b=new RemoteFrameBuffer();b.push(frame(0,0),1000);b.push(frame(500,90),1500);expect(b.at(1500)?.x).toBe(90);b.clear();expect(b.at(1500)).toBeUndefined();});
 it('keeps the bounded buffer usable across a long stream',()=>{const b=new RemoteFrameBuffer();for(let i=0;i<10000;i++){b.push(frame(i*20,i),1000+i*20);b.at(1000+i*20);}expect(b.at(201000)?.x).toBe(9996);expect(b.at(201100)?.x).toBe(9999);});
});
