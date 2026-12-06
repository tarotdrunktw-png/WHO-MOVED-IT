import {describe,it,expect} from 'vitest';
import {parsePacket,parseSignal} from '../../packages/network-webrtc/src/diagnostic';
describe('Phase 07 diagnostics',()=>{
 it('accepts v1 text and ping',()=>{expect(parsePacket('{"v":1,"kind":"text","text":"你好"}')).toEqual({v:1,kind:'text',text:'你好'});expect(parsePacket('{"v":1,"kind":"ping","id":"1"}')).toEqual({v:1,kind:'ping',id:'1'});});
 it('rejects malformed and unknown messages',()=>{for(const p of ['{','null','{"v":2,"kind":"ping","id":"1"}','{"v":1,"kind":"game"}'])expect(parsePacket(p)).toBeUndefined();});
 it('rejects oversized input',()=>{expect(parsePacket('x'.repeat(8193))).toBeUndefined();});
 it('checks signal type',()=>{const p=JSON.stringify({type:'offer',sdp:'v=0\r\n'});expect(parseSignal(p,'offer').type).toBe('offer');expect(()=>parseSignal(p,'answer')).toThrow();});
});
