import {it,expect,vi} from 'vitest';
import {RoomLink} from '../../packages/network-webrtc/src/room';
it('isolates unreliable motion frames from reliable room commands',async()=>{
 const channels:any[]=[]; const opts:any[]=[];
 class PC {iceGatheringState='complete'; localDescription={type:'offer',sdp:'v=0'}; ondatachannel:any; onconnectionstatechange:any;
 createDataChannel(label:string,options?:RTCDataChannelInit){const c={label,readyState:'open',bufferedAmount:0,send:vi.fn(),close:vi.fn()};channels.push(c);opts.push(options);return c;}
 async createOffer(){return this.localDescription;} async setLocalDescription(){} close(){} addEventListener(){} removeEventListener(){} }
 vi.stubGlobal('RTCPeerConnection',PC);try{const link=new RoomLink(false,()=>{},()=>{});await link.offer();expect(opts[1]).toEqual({ordered:false,maxRetransmits:0});channels[0].bufferedAmount=60000;expect(link.send({kind:'saucer-frame'})).toBe(true);expect(channels[1].send).toHaveBeenCalledTimes(1);expect(channels[0].send).not.toHaveBeenCalled();channels[1].bufferedAmount=2048;expect(link.send({kind:'saucer-frame'})).toBe(false);expect(link.send({kind:'game-command'})).toBe(true);expect(channels[0].send).toHaveBeenCalledTimes(1);link.close();expect(channels[1].close).toHaveBeenCalled();}finally{vi.unstubAllGlobals();}
});
