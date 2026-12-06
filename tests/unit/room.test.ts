import {describe,it,expect} from 'vitest';
import {decodeSignal,readRoster} from '../../packages/network-webrtc/src/room';
const room='a'.repeat(32),seat='b'.repeat(32);
describe('room protocol',()=>{
 it('validates offer and seat',()=>{const p={v:1,room,seat,description:{type:'offer',sdp:'v=0\r\n'}};expect(decodeSignal(JSON.stringify(p),'offer').seat).toBe(seat);expect(()=>decodeSignal(JSON.stringify(p),'answer')).toThrow();});
 it('rejects invalid room id',()=>expect(()=>decodeSignal(JSON.stringify({v:1,room:'bad',seat}),'offer')).toThrow());
 it('validates roster',()=>{const p={kind:'roster',room,capacity:4,members:[{id:room,name:'房主'},{id:seat,name:'朋友'}]};expect(readRoster(JSON.stringify(p),room)?.members.length).toBe(2);expect(readRoster(JSON.stringify(p),seat)).toBeUndefined();p.members[1].name='房主';expect(readRoster(JSON.stringify(p),room)).toBeUndefined();});
 it('rejects over-capacity and malformed roster',()=>{expect(readRoster('bad',room)).toBeUndefined();expect(readRoster(JSON.stringify({kind:'roster',room,capacity:3,members:[]}),room)).toBeUndefined();});
});
