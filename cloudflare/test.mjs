import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import worker,{RoomDirectory} from './worker.mjs';
const origin='https://tarotdrunktw-png.github.io';const room='a'.repeat(32);const d=type=>({type,sdp:'v=0\r\n'});
function setup(){const db=new DatabaseSync(':memory:');const sql={exec(q,...args){const stmt=db.prepare(q);if(/^SELECT/i.test(q)){const rows=stmt.all(...args);return{toArray:()=>rows,one:()=>rows[0]};}stmt.run(...args);return{toArray:()=>[]};}};const ctx={storage:{sql,transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}}};let obj=new RoomDirectory(ctx);const env={ROOM_DIRECTORY:{idFromName:n=>n,get:()=>obj}};async function call(p='',method='GET',b,t,o=origin){const res=await worker.fetch(new Request('https://example.workers.dev/__wmi/rooms'+p,{method,headers:{Origin:o,...(b!==undefined?{'Content-Type':'application/json'}:{}),...(t?{Authorization:'Bearer '+t}:{})},body:b===undefined?undefined:JSON.stringify(b)}),env);return [res.status,res.status===204?null:await res.json(),res.headers];}return {call,restart:()=>{obj=new RoomDirectory(ctx);},db,env};}
for(const capacity of [4,5,6])test(`${capacity} players, persistent handshake and resume`,async()=>{const {call,restart}=setup();const [status,t]=await call('','POST',{room,capacity});assert.equal(status,201);assert.match(t.code,/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]{8}$/);assert.deepEqual((await call())[1],{rooms:[]});const p='/'+t.code;const guests=await Promise.all(Array.from({length:capacity-1},()=>call(p+'/join','POST',{})));restart();for(const [s,g] of guests){assert.equal(s,200);const q=p+'/slot/'+g.id;assert.equal((await call(q+'/offer','POST',d('offer'),g.token))[0],403);assert.equal((await call(q+'/offer','POST',d('offer'),t.owner))[0],200);assert.deepEqual((await call(q,'GET',undefined,g.token))[1].offer,d('offer'));assert.equal((await call(q+'/answer','POST',d('answer'),g.token))[0],200);assert.equal((await call(q+'/complete','POST',{},t.owner))[0],200);}assert.equal((await call(p+'/join','POST',{}))[0],409);assert.equal((await call(p+'/poll','POST',{locked:true},t.owner))[1].slots.length,capacity-1);const g=guests[0][1],q=p+'/slot/'+g.id;assert.equal((await call(q+'/resume','POST',{},t.owner))[0],403);assert.deepEqual((await call(q+'/resume','POST',{},g.token))[1],g);restart();assert.equal((await call(p+'/poll','POST',{},t.owner))[1].slots[0].reconnecting,true);assert.equal((await call(p,'DELETE',undefined,t.owner))[0],200);assert.equal((await call(p+'/join','POST',{}))[0],404);});
test('public directory, locks, expiration, rotation',async()=>{const {call,db}=setup();const [,t]=await call('','POST',{room,capacity:6,privateRoom:false,name:'public',mode:'CLASSIC'});assert.deepEqual((await call())[1].rooms,[{id:t.code,name:'public',mode:'CLASSIC',players:1,capacity:6}]);await call('/'+t.code+'/poll','POST',{locked:true},t.owner);assert.equal((await call())[1].rooms.length,0);db.exec('UPDATE rooms SET until_ms=0');assert.equal((await call('/'+t.code+'/join','POST',{}))[0],404);const [,p]=await call('','POST',{room,capacity:4});const [,next]=await call('/'+p.code+'/rotate','POST',{},p.owner);assert.notEqual(next.code,p.code);assert.equal((await call('/'+p.code+'/join','POST',{}))[0],404);assert.equal((await call('/'+next.code+'/join','POST',{}))[0],200);});
test('CORS, JSON validation and forbidden origin',async()=>{const {call,env}=setup();assert.equal((await call())[2].get('access-control-allow-origin'),origin);assert.equal((await call('','GET',undefined,undefined,'https://evil.example'))[0],403);assert.equal((await call('','OPTIONS'))[0],204);assert.equal((await call('','POST',{}))[0],400);assert.equal((await call('','POST',{room,capacity:4,name:'x'.repeat(150000)}))[0],413);assert.equal((await worker.fetch(new Request('https://example.workers.dev/__wmi/health'),env)).status,200);});

test('migration disabled by default; owner-only opt-in; joined guest only',async()=>{
 const {call}=setup();const [,t]=await call('','POST',{room,capacity:4});const p='/'+t.code;const [,g]=await call(p+'/join','POST',{});const m=p+'/migration/';
 assert.equal((await call(m+'presence/'+g.id,'POST',{},g.token))[0],409);
 assert.equal((await call(m+'enable','POST',{},g.token))[0],403);
 assert.equal((await call(m+'enable','POST',{},t.owner))[0],200);
 assert.equal((await call(m+'presence/'+g.id,'POST',{},g.token))[0],409);
 assert.equal((await call(m+'presence/'+g.id,'POST',{},t.owner))[0],403);
});
async function joined(call,p,t,body={}){const [,g]=await call(p+'/join','POST',body);const q=p+'/slot/'+g.id;assert.equal((await call(q+'/offer','POST',d('offer'),t.owner))[0],200);assert.equal((await call(q+'/answer','POST',d('answer'),g.token))[0],200);assert.equal((await call(q+'/complete','POST',{},t.owner))[0],200);return g;}
function stale(db,code){const {payload}=db.prepare('SELECT payload FROM rooms WHERE code=?').get(code);const r=JSON.parse(payload);r.migration.lastHost=Date.now()-16000;db.prepare('UPDATE rooms SET payload=? WHERE code=?').run(JSON.stringify(r),code);}
test('persistent election, single winner, old owner fenced, remaining guest can resume',async()=>{
 const {call,restart,db}=setup();const [,t]=await call('','POST',{room,capacity:4});const p='/'+t.code,m=p+'/migration/';const a=await joined(call,p,t),b=await joined(call,p,t);await call(m+'enable','POST',{},t.owner);
 for(const g of [a,b])assert.equal((await call(m+'presence/'+g.id,'POST',{},g.token))[0],200);
 assert.equal((await call(m+'elect/'+a.id,'POST',{},a.token))[0],409);
 stale(db,t.code);const [,offer]=await call(m+'elect/'+a.id,'POST',{},a.token);restart();const [,same]=await call(m+'elect/'+b.id,'POST',{},b.token);assert.deepEqual(same,offer);
 const winner=[a,b].find(g=>g.id===offer.candidate),other=[a,b].find(g=>g!==winner);
 assert.equal((await call(m+'accept/'+other.id,'POST',{epoch:0},other.token))[0],409);
 assert.equal((await call(m+'accept/'+winner.id,'POST',{epoch:1},winner.token))[0],409);
 const [status,promoted]=await call(m+'accept/'+winner.id,'POST',{epoch:0},winner.token);assert.equal(status,200);assert.equal(promoted.epoch,1);assert.equal(promoted.room,winner.id);assert.notEqual(promoted.owner,t.owner);
 restart();assert.deepEqual((await call(m+'accept/'+winner.id,'POST',{epoch:0},winner.token))[1],promoted);
 assert.deepEqual((await call(m+'presence/'+winner.id,'POST',{},winner.token))[1],promoted);
 assert.equal((await call(p+'/poll','POST',{},t.owner))[0],403);assert.equal((await call(p,'DELETE',undefined,t.owner))[0],403);
 assert.equal((await call(p+'/slot/'+other.id+'/offer','POST',d('offer'),t.owner))[0],403);
 const [,poll]=await call(p+'/poll','POST',{},promoted.owner);assert.equal(poll.slots.length,1);assert.equal(poll.slots[0].reconnecting,true);
 const [,resumed]=await call(p+'/slot/'+other.id+'/resume','POST',{},other.token);assert.equal(resumed.room,winner.id);assert.equal(resumed.token,other.token);
 assert.equal((await call(p+'/slot/'+other.id+'/offer','POST',d('offer'),promoted.owner))[0],200);
 assert.equal((await call(p+'/slot/'+other.id+'/answer','POST',d('answer'),other.token))[0],200);
 assert.equal((await call(p+'/slot/'+other.id+'/complete','POST',{},promoted.owner))[0],200);
});
test('active game blocks election and accept; recovered host cancels offer',async()=>{
 const {call,db}=setup();const [,t]=await call('','POST',{room,capacity:4});const p='/'+t.code,m=p+'/migration/';const a=await joined(call,p,t);await call(m+'enable','POST',{},t.owner);await call(m+'presence/'+a.id,'POST',{},a.token);stale(db,t.code);assert.equal((await call(m+'elect/'+a.id,'POST',{},a.token))[0],200);
 await call(p+'/poll','POST',{locked:false},t.owner);assert.equal((await call(m+'accept/'+a.id,'POST',{epoch:0},a.token))[0],409);
 await call(p+'/poll','POST',{locked:true},t.owner);stale(db,t.code);assert.equal((await call(m+'elect/'+a.id,'POST',{},a.token))[0],409);assert.equal((await call(m+'accept/'+a.id,'POST',{epoch:0},a.token))[0],409);
});


test('v2 cloud lobby opts in atomically, rejects old clients, preserves mode and privacy across election',async()=>{
 const {call,db,restart}=setup();const [,t]=await call('','POST',{room,capacity:6,privateRoom:true,name:'Ritual test',mode:'UNKNOWN',zero:35,migrationProtocol:2});
 const p='/'+t.code,m=p+'/migration/';assert.equal((await call(p+'/join','POST',{}))[0],409);
 const a=await joined(call,p,t,{migrationProtocol:2}),b=await joined(call,p,t,{migrationProtocol:2});
 for(const g of [a,b]){const [status,v]=await call(m+'presence/'+g.id,'POST',{},g.token);assert.equal(status,200);assert.equal(v.migrationProtocol,2);assert.equal(v.room,room);}
 stale(db,t.code);const [,offer]=await call(m+'elect/'+a.id,'POST',{},a.token);const winner=[a,b].find(g=>g.id===offer.candidate),other=[a,b].find(g=>g!==winner);
 const [status,promoted]=await call(m+'accept/'+winner.id,'POST',{epoch:offer.epoch},winner.token);assert.equal(status,200);assert.equal(promoted.mode,'UNKNOWN');assert.equal(promoted.zero,35);assert.equal(promoted.name,'Ritual test');assert.equal(promoted.privateRoom,true);assert.equal(promoted.migrationProtocol,2);restart();
 const [,presence]=await call(m+'presence/'+other.id,'POST',{},other.token);assert.equal(presence.room,winner.id);assert.equal(presence.epoch,1);assert.equal(presence.locked,false);assert.equal((await call(p+'/poll','POST',{locked:true},t.owner))[0],403);
 const [,resumed]=await call(p+'/slot/'+other.id+'/resume','POST',{},other.token);assert.equal(resumed.room,winner.id);assert.equal(resumed.id,other.id);assert.equal(resumed.token,other.token);
 const q=p+'/slot/'+other.id;assert.equal((await call(q+'/offer','POST',d('offer'),promoted.owner))[0],200);assert.equal((await call(q+'/answer','POST',d('answer'),other.token))[0],200);assert.equal((await call(q+'/complete','POST',{},promoted.owner))[0],200);
 assert.equal((await call(m+'presence/'+other.id,'POST',{},other.token))[0],200);stale(db,t.code);
 const [,offer2]=await call(m+'elect/'+other.id,'POST',{},other.token);assert.equal(offer2.candidate,other.id);assert.equal(offer2.epoch,1);
 const [s2,p2]=await call(m+'accept/'+other.id,'POST',{epoch:1},other.token);assert.equal(s2,200);assert.equal(p2.epoch,2);assert.equal((await call(p+'/poll','POST',{},promoted.owner))[0],403);assert.equal((await call(p+'/poll','POST',{},p2.owner))[0],200);
});
test('v2 pre-start cloud lock cancels pending election and fences stale host starts',async()=>{
 const {call,db}=setup();const [,t]=await call('','POST',{room,capacity:4,privateRoom:false,name:'test',migrationProtocol:2});const p='/'+t.code,m=p+'/migration/';const a=await joined(call,p,t,{migrationProtocol:2});await call(m+'presence/'+a.id,'POST',{},a.token);stale(db,t.code);const [,offer]=await call(m+'elect/'+a.id,'POST',{},a.token);
 assert.equal((await call(p+'/poll','POST',{locked:true},t.owner))[0],200);assert.equal((await call(m+'accept/'+a.id,'POST',{epoch:offer.epoch},a.token))[0],409);
 stale(db,t.code);assert.equal((await call(m+'elect/'+a.id,'POST',{},a.token))[0],409);
 await call(p+'/poll','POST',{locked:false},t.owner);stale(db,t.code);const [,offer2]=await call(m+'elect/'+a.id,'POST',{},a.token);const [status,newHost]=await call(m+'accept/'+a.id,'POST',{epoch:offer2.epoch},a.token);assert.equal(status,200);assert.equal((await call(p+'/poll','POST',{locked:true},t.owner))[0],403);assert.equal((await call(p+'/poll','POST',{locked:true},newHost.owner))[0],200);
});
test('lease fence exposes authenticated host age and epoch; stale owner cannot renew after election',async()=>{
 const {call,db}=setup();const [,t]=await call('','POST',{room,capacity:4,migrationProtocol:2});const p='/'+t.code,m=p+'/migration/';const a=await joined(call,p,t,{migrationProtocol:2});
 assert.equal((await call(p+'/poll','POST',{},t.owner))[1].epoch,0);
 assert.equal((await call(m+'presence/'+a.id,'POST',{},t.owner))[0],403);
 const [,fresh]=await call(m+'presence/'+a.id,'POST',{},a.token);assert.equal(fresh.epoch,0);assert.ok(fresh.hostAgeMs>=0&&fresh.hostAgeMs<15000);
 stale(db,t.code);const [,old]=await call(m+'presence/'+a.id,'POST',{},a.token);assert.ok(old.hostAgeMs>=15000);assert.equal(old.hostStale,true);
 const [,offer]=await call(m+'elect/'+a.id,'POST',{},a.token);const [,winner]=await call(m+'accept/'+a.id,'POST',{epoch:offer.epoch},a.token);
 assert.equal((await call(p+'/poll','POST',{},t.owner))[0],403);assert.equal((await call(p+'/poll','POST',{},winner.owner))[1].epoch,1);
});

test('owner-only bounded checkpoint, persistence, epoch/sequence fencing, unlock cleanup',async()=>{
 const {call,restart,db}=setup();const [,t]=await call('','POST',{room,capacity:4,migrationProtocol:2});const p='/'+t.code;
 const g=await joined(call,p,t,{migrationProtocol:2});
 const snapshot={schema:1,authority:{schema:1,room,hostId:room,revision:5,core:{schema:1,players:[{id:room},{id:g.id},{id:'b'.repeat(32)},{id:'c'.repeat(32)}]}}};
 const b={epoch:0,matchId:'f'.repeat(32),sequence:1,snapshot};
 assert.equal((await call(p+'/checkpoint','POST',b,t.owner))[0],409);
 await call(p+'/poll','POST',{locked:true},t.owner);
 assert.equal((await call(p+'/checkpoint','POST',b,g.token))[0],403);
 assert.equal((await call(p+'/checkpoint','POST',{...b,epoch:1},t.owner))[0],409);
 assert.equal((await call(p+'/checkpoint','POST',b,t.owner))[0],200);
 assert.equal((await call(p+'/checkpoint','GET',undefined,g.token))[0],403);
 restart();assert.deepEqual((await call(p+'/checkpoint','GET',undefined,t.owner))[1].snapshot,snapshot);
 assert.equal((await call(p+'/checkpoint','POST',b,t.owner))[0],200);
 assert.equal((await call(p+'/checkpoint','POST',{...b,sequence:0},t.owner))[0],409);
 assert.equal((await call(p+'/checkpoint','POST',{...b,sequence:2},t.owner))[0],429);
 assert.equal((await call(p+'/checkpoint','POST',{...b,sequence:2,snapshot:{...snapshot,extra:'x'.repeat(100001)}},t.owner))[0],413);
 const stored=db.prepare('SELECT payload FROM checkpoints WHERE code=?').get(t.code);const old=JSON.parse(stored.payload);old.savedAt-=1000;db.prepare('UPDATE checkpoints SET payload=? WHERE code=?').run(JSON.stringify(old),t.code);
 assert.equal((await call(p+'/checkpoint','POST',{...b,sequence:2},t.owner))[0],200);
 await call(p+'/poll','POST',{locked:false},t.owner);assert.equal(db.prepare('SELECT count(*) AS n FROM checkpoints').get().n,0);
});
test('TURN access requires current room credential; persistent per-member issue limit',async()=>{
 const {call,restart,env}=setup();const [,t]=await call('','POST',{room,capacity:4,migrationProtocol:2});const p='/'+t.code;const [,g]=await call(p+'/join','POST',{migrationProtocol:2});
 assert.equal((await call(p+'/turn','POST',{},t.owner))[0],503);
 // Use the DO directly: no actual provider request or secret required.
 const post=token=>env.ROOM_DIRECTORY.get().fetch(new Request('https://example.workers.dev/__wmi/rooms'+p+'/turn',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'}));
 assert.equal((await post('0'.repeat(48))).status,403);assert.equal((await post(t.owner)).status,200);restart();assert.equal((await post(t.owner)).status,429);assert.equal((await post(g.token)).status,200);
});
test('TURN provider response validation and secret isolation',async()=>{
 const {issueTurnCredentials}=await import('./turn-broker.mjs');let called=false;
 const d=await issueTurnCredentials({TURN_KEY_ID:'fake-key',TURN_KEY_API_TOKEN:'secret-never-in-response'},async(url,opt)=>{called=true;assert.match(url,/generate-ice-servers$/);assert.equal(opt.headers.Authorization,'Bearer secret-never-in-response');assert.equal(JSON.parse(opt.body).ttl,7200);return Response.json({iceServers:[{urls:['turn:turn.cloudflare.com:3478?transport=udp','https://evil.example'],username:'short-user',credential:'short-password'}]});});
 assert(called);assert.deepEqual(d.iceServers[0].urls,['turn:turn.cloudflare.com:3478?transport=udp']);assert(!JSON.stringify(d).includes('secret-never-in-response'));
 await assert.rejects(()=>issueTurnCredentials({TURN_KEY_ID:'fake-key',TURN_KEY_API_TOKEN:'s'},async()=>Response.json({iceServers:[]})));
});

test('protocol 3: lock requires checkpoint, then transfer only to elected guest; old host becomes recovery seat',async()=>{
 const {call,restart,db}=setup();const [,t]=await call('','POST',{room,capacity:4,migrationProtocol:3,inMatch:true});const p='/'+t.code,m=p+'/migration/';
 assert.equal((await call(p+'/join','POST',{migrationProtocol:2}))[0],409);
 const guests=[];for(let i=0;i<3;i++)guests.push(await joined(call,p,t,{migrationProtocol:3}));
 assert.equal((await call(p+'/poll','POST',{locked:true,beginMatch:true},t.owner))[0],200);
 for(const g of guests)assert.equal((await call(m+'presence/'+g.id,'POST',{},g.token))[0],200);
 stale(db,t.code);assert.equal((await call(m+'elect/'+guests[0].id,'POST',{},guests[0].token))[0],409);
 const ids=[room,...guests.map(g=>g.id)];const snapshot={schema:1,authority:{schema:1,room,hostId:room,revision:8,ids,departed:[],core:{schema:1,phase:'VOTE',players:ids.map(id=>({id}))}}};const matchId='f'.repeat(32);const cp={epoch:0,matchId,sequence:1,snapshot};
 // Simulates a committed snapshot before loss; storage itself is durable across restart.
 assert.equal((await call(p+'/checkpoint','POST',cp,t.owner))[0],200);restart();
 const [,offer]=await call(m+'elect/'+guests[0].id,'POST',{},guests[0].token);const winner=guests.find(g=>g.id===offer.candidate),other=guests.find(g=>g.id!==winner.id);
 assert.equal((await call(p+'/checkpoint','GET',undefined,winner.token))[0],403);
 const [,next]=await call(m+'accept/'+winner.id,'POST',{epoch:offer.epoch},winner.token);assert.equal(next.locked,true);assert.equal(next.inMatch,true);assert.equal(next.epoch,1);assert.equal(next.room,winner.id);
 assert.equal((await call(p+'/poll','POST',{locked:false},t.owner))[0],403);assert.equal((await call(p+'/checkpoint','GET',undefined,t.owner))[0],403);assert.equal((await call(p+'/checkpoint','GET',undefined,other.token))[0],403);
 restart();const [,saved]=await call(p+'/checkpoint','GET',undefined,next.owner);assert.equal(saved.epoch,1);assert.equal(saved.matchId,matchId);assert.deepEqual(saved.snapshot,snapshot);
 assert.equal((await call(p+'/slot/'+room+'/resume','POST',{},t.owner))[0],403);
 const [rs,recovered]=await call(p+'/slot/'+room+'/resume','POST',{},t.recoveryToken);assert.equal(rs,200);assert.equal(recovered.id,room);assert.equal(recovered.room,winner.id);assert.equal(recovered.epoch,1);
 assert.equal((await call(p+'/checkpoint','POST',{...cp,epoch:0},next.owner))[0],409);
 const nextSnapshot={...snapshot,authority:{...snapshot.authority,room:winner.id,hostId:winner.id,revision:9}};assert.equal((await call(p+'/checkpoint','POST',{epoch:1,matchId,sequence:2,snapshot:nextSnapshot},next.owner))[0],200);
 assert.equal((await call(p+'/checkpoint','POST',{epoch:1,matchId,sequence:2,snapshot:nextSnapshot},next.owner))[0],200);
});
