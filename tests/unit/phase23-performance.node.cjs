const assert=require('node:assert/strict');const {test}=require('node:test');const path=require('node:path');
const load=p=>require(path.join(process.env.WMI_PHASE23_BUILD,p));
const {RemoteFrameBuffer}=load('packages/physics/src/frame-buffer.js');
const {MotionPacer}=load('packages/network-webrtc/src/motion-pacer.js');
const {RoomLink}=load('packages/network-webrtc/src/room.js');
const frame=(t,seq=Math.round(t/20))=>({kind:'saucer-frame',room:'room',epoch:1,seq,position:{x:t,y:200},sampleTime:t,bank:0,target:null,elapsed:0,locked:false});
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
test('legacy fixed interpolation remains compatible and adaptive delay is bounded',()=>{
 const fixed=new RemoteFrameBuffer();fixed.push(frame(0),1000);fixed.push(frame(20),1040);fixed.push(frame(40),1040);assert.equal(fixed.at(1090).x,10);assert.equal(fixed.at(1110).x,30);
 const b=new RemoteFrameBuffer(80,true);for(let i=0;i<100;i++)b.push(frame(i*20),1000+i*20+(i%2?30:0));const d=b.diagnostics(3000);assert(d.delayMs>80&&d.delayMs<=180);assert(d.jitterMs>0);assert(d.bufferSamples<=32);b.clear();assert.equal(b.diagnostics(3000).delayMs,80);assert.equal(b.at(3000),undefined);
});
test('27 deterministic delay/loss/room-size combinations: no future interpolation or rewind',t=>{
 let total=0,accepted=0,dropped=0,maxDelay=0;let fixedDry=0,adaptiveDry=0,samples=0;
 for(const n of [4,5,6])for(const rtt of [100,200,300])for(const loss of [.01,.05,.1]){
  const peers=Array.from({length:n-1},(_,p)=>{
   const rand=rng(n*100000+rtt*100+Math.round(loss*100)*10+p);const events=[];
   for(let i=0;i<3000;i++){if(rand()<loss){dropped++;continue;}const source=i*20;events.push({arrival:source+rtt/2+Math.floor((rand()-.5)*120),f:frame(source,i)});}
   events.sort((a,b)=>a.arrival-b.arrival);return {events,index:0,latest:-1,last:-1,a:new RemoteFrameBuffer(80,true),f:new RemoteFrameBuffer()};
  });
  for(let now=0;now<60500;now+=1000/60)for(const p of peers){
   while(p.index<p.events.length&&p.events[p.index].arrival<=now){const e=p.events[p.index++];if(e.f.seq<=p.latest){dropped++;continue;}p.latest=e.f.seq;accepted++;p.a.push(e.f,e.arrival);p.f.push(e.f,e.arrival);}
   const pos=p.a.at(now);p.f.at(now);if(!pos)continue;assert(pos.x>=p.last-1e-6,'presentation rewound');assert(pos.x<=p.latest*20+1e-6,'presentation extrapolated');p.last=pos.x;
   const ad=p.a.diagnostics(now),fd=p.f.diagnostics(now);assert(ad.bufferSamples<=32);assert(ad.delayMs>=80&&ad.delayMs<=180);maxDelay=Math.max(maxDelay,ad.delayMs);if(now>1000&&now<60000){samples++;if(ad.bufferDry)adaptiveDry++;if(fd.bufferDry)fixedDry++;}
  }total++;
 }
 assert.equal(total,27);assert(accepted>100000);t.diagnostic(JSON.stringify({scenarios:total,accepted,discardedLossOrReorder:dropped,maxDelay,renderSamples:samples,fixedDry,adaptiveDry}));
});
test('60 simulated minutes at 60 Hz, five guests: bounded buffer, pause recovery, no extrapolation',t=>{
 const peers=Array.from({length:5},()=>new RemoteFrameBuffer(80,true));const steps=60*60*60;for(let i=0;i<steps;i++){
  const now=i*1000/60;for(const b of peers){b.push(frame(now,i),now+50);const p=b.at(now+50);assert(p.x<=now+1e-6);if(i%600===0)assert(b.diagnostics(now+50).bufferSamples<=32);}
 }
 for(const b of peers){b.clear();assert.equal(b.at(4e6),undefined);b.push(frame(4e6,0),4e6+100);assert.equal(b.at(4e6+100).x,4e6);assert.equal(b.diagnostics(4e6+100).bufferSamples,1);}t.diagnostic(`${steps*5} frame deliveries; virtual time, not physical device soak`);
});
test('pressure governor preserves urgent edges, has bounded rate and recovers without queuing',()=>{
 const p=new MotionPacer();assert.equal(p.allow(0,0,'a'),'send');p.sent(0,'a');assert.equal(p.allow(10,700,'a'),'paced');assert.equal(p.hz,30);assert.equal(p.allow(10,700,'b'),'send');p.sent(10,'b');assert.equal(p.allow(20,2048,'c'),'pressure');assert.equal(p.hz,20);assert.equal(p.allow(20,0,'c'),'send');p.sent(20,'c');assert.equal(p.allow(21,0,'c'),'paced');assert.equal(p.allow(2020,0,'c'),'send');assert.equal(p.hz,30);assert.equal(p.allow(4020,0,'c'),'send');assert.equal(p.hz,60);assert.equal(p.allow(4021,0,'c'),'send');
});
function fakePC(){return class PC{iceGatheringState='complete';connectionState='connected';localDescription={type:'offer',sdp:'v=0'};channels=[];statsCalls=0;
 createDataChannel(label,opts){const c={label,opts,readyState:'open',bufferedAmount:0,sent:[],send(v){this.sent.push(JSON.parse(v));},close(){this.readyState='closed';}};this.channels.push(c);return c;}
 async createOffer(){return this.localDescription;}async setLocalDescription(){}addEventListener(){}removeEventListener(){}close(){this.connectionState='closed';}
 async getStats(){this.statsCalls++;return new Map([['pair',{type:'candidate-pair',state:'succeeded',nominated:true,currentRoundTripTime:.123,localCandidateId:'private-id'}],['local',{type:'local-candidate',address:'192.168.1.2'}]]);}
 };}
test('actual RoomLink adapts only motion, keeps reliable commands and sanitizes RTT telemetry',async()=>{
 const old=global.RTCPeerConnection;global.RTCPeerConnection=fakePC();try{const l=new RoomLink(false,()=>{},()=>{});await l.offer();const [reliable,motion]=l.pc.channels;assert.deepEqual(motion.opts,{ordered:false,maxRetransmits:0});
 assert(l.send(frame(0,0)));motion.bufferedAmount=2048;assert.equal(l.send(frame(20,1)),false);assert.equal(l.motionDiagnostics().motionTargetHz,20);motion.bufferedAmount=0;assert.equal(l.send(frame(40,2)),false);assert(l.send({...frame(60,3),layoutRevision:1}));assert(l.send({kind:'game-command',action:'ready'}));assert.equal(reliable.sent.length,1);assert.equal(motion.sent.length,2);const d=l.motionDiagnostics();assert.equal(d.pacedMotion,1);assert.equal(d.droppedMotion,1);assert.equal(d.sentMotion,2);assert.equal(d.sentReliable,1);
 await new Promise(r=>setImmediate(r));const stats=l.motionDiagnostics();assert.equal(stats.rttMs,123);assert.equal(l.pc.statsCalls,1);assert(!JSON.stringify(stats).includes('192.168'));assert(!JSON.stringify(stats).includes('private-id'));l.close();assert.equal(l.send(frame(80,4)),false);assert.equal(l.send({kind:'game-command'}),false);assert.equal(motion.readyState,'closed');
 }finally{global.RTCPeerConnection=old;}
});
test('actual RoomLink: existing 15-second reconnect grace cancels on recovery and closes on expiry',async()=>{
 const oldPC=global.RTCPeerConnection,oldSet=global.setTimeout,oldClear=global.clearTimeout;global.RTCPeerConnection=fakePC();const l=new RoomLink(false,()=>{},()=>{});let id=0;const timers=new Map();try{
 global.setTimeout=(fn,ms)=>{timers.set(++id,{fn,ms});return id;};global.clearTimeout=k=>timers.delete(k);
 l.pc.connectionState='disconnected';l.pc.onconnectionstatechange();assert.equal(timers.size,1);assert.equal([...timers.values()][0].ms,15000);l.pc.onconnectionstatechange();assert.equal(timers.size,1);l.pc.connectionState='connected';l.pc.onconnectionstatechange();assert.equal(timers.size,0);l.pc.connectionState='disconnected';l.pc.onconnectionstatechange();const [key,v]=[...timers.entries()][0];timers.delete(key);v.fn();assert.equal(l.pc.connectionState,'closed');
 }finally{l.close();global.RTCPeerConnection=oldPC;global.setTimeout=oldSet;global.clearTimeout=oldClear;}
});
