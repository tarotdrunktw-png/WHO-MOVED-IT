// Web Crypto, compatible with Workers and Node 22.
const randomBytes=n=>({toString:()=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('')});
function randomInt(n){let x;do{x=crypto.getRandomValues(new Uint8Array(1))[0];}while(x>=256-256%n);return x%n;}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const codeRE=/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]{8}$/;
const idRE=/^[a-f0-9]{32}$/;
const secret=()=>randomBytes(24).toString('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
export function createSharedRoomStore({now=Date.now,lease=180000,handshake=90000,limit=512,rooms=new Map()}={}){

 function pruneSlots(r){for(const [id,s] of r.slots)if(s.state!=='joined'&&s.until<=now())r.slots.delete(id);return r;}
 function prune(){if(rooms.prune)rooms.prune(now());else for(const [code,r] of rooms){if(r.until<=now())rooms.delete(code);else pruneSlots(r);}}
 function get(code){prune();const r=rooms.get(code);if(!r)throw fail(404,'房間不存在或房主已離線，請確認房號與網址');return pruneSlots(r);}
 // Migration is opt-in until every client supports the new transport.
 function migration(r){if(!r.migration?.enabled)throw fail(409,'房主轉讓尚未啟用');return r.migration;}
 function checkpoint(c,r){return rooms.readCheckpoint?rooms.readCheckpoint(c):r.checkpoint;}
 function writeCheckpoint(c,r,cp){if(rooms.writeCheckpoint)rooms.writeCheckpoint(c,cp);else r.checkpoint=cp;}
 function matchTransfer(c,r,m){const cp=checkpoint(c,r);return m.inMatch===true&&cp?.epoch===m.epoch&&cp.snapshot?.authority?.core?.phase!=='RESULT'&&cp.snapshot?.authority?.core?.phase!=='LOBBY'?cp:undefined;}
 function promotion(r,m){return {epoch:m.epoch,role:'host',migrationProtocol:m.protocol??1,room:r.room,owner:r.owner,mode:r.mode,zero:m.zero??20,name:r.name,privateRoom:r.privateRoom,...(m.protocol===3?{inMatch:!!m.inMatch,locked:r.locked,...(m.inMatch?{recoveryToken:m.recoveryToken}:{})}: {})};}
 function claim(r,id,s){const m=r.migration;return {room:r.room,id,token:s.token,...(m?.protocol===3?{migrationProtocol:3,inMatch:!!m.inMatch,epoch:m.epoch,hostAgeMs:Math.max(0,now()-m.lastHost)}:{})};}
 function eligible(r,m){return [...r.slots].filter(([id,s])=>s.state==='joined'&&m.presence[id]>now()-10000).map(([id])=>id);}
 function owner(r,t){if(!t||t!==r.owner)throw fail(403,'房主權限不足');}
 function slot(r,id){const s=r.slots.get(id);if(!s)throw fail(410,'本次加入請求已失效，可使用相同房號重新加入');return s;}
 function guest(s,t){if(!t||s.token!==t)throw fail(403,'連線工作階段權限不足');}
 function code(){let c;do{c=Array.from({length:8},()=>alphabet[randomInt(62)]).join('');}while(!codeRE.test(c)||rooms.has(c));return c;}
 function publicCode(){let c;do{c=randomBytes(16).toString('hex');}while(rooms.has(c));return c;}
 function desc(d,type){if(d?.type!==type||typeof d.sdp!=='string'||!d.sdp.startsWith('v=0')||d.sdp.length>120000)throw fail(400,'連線資料格式錯誤');return {type,sdp:d.sdp};}
 return {
 create(body){prune();if(rooms.size>=limit)throw fail(503,'房間服務已滿');if(!idRE.test(body?.room??'')||![4,5,6].includes(body?.capacity))throw fail(400,'房間設定錯誤');const isPrivate=body.privateRoom!==false;const name=typeof body.name==='string'?body.name.trim().slice(0,32):'';if(!isPrivate&&!name)throw fail(400,'房間名稱不得為空');const c=isPrivate?code():publicCode(),r={name,privateRoom:isPrivate,mode:['CLASSIC','UNKNOWN','SPIRIT'].includes(body.mode)?body.mode:'UNKNOWN',room:body.room,capacity:body.capacity,owner:secret(),until:now()+lease,locked:false,slots:new Map()};if([2,3].includes(body.migrationProtocol))r.migration={enabled:true,protocol:body.migrationProtocol,...(body.migrationProtocol===3?{inMatch:body.inMatch===true,...(body.inMatch===true?{recoveryToken:secret()}:{})}:{}),epoch:0,lastHost:now(),presence:{},zero:Number.isFinite(body.zero)&&body.zero>=0&&body.zero<=100?body.zero:20};rooms.set(c,r);return {code:c,owner:r.owner,...(r.migration?.inMatch?{recoveryToken:r.migration.recoveryToken}:{})};},
 list(){prune();return [...(rooms.publicEntries?rooms.publicEntries():rooms)].map(([id,r])=>[id,pruneSlots(r)]).filter(([,r])=>!r.privateRoom&&!r.locked&&r.slots.size<r.capacity-1).map(([id,r])=>({id,name:r.name,mode:r.mode,players:1+[...r.slots.values()].filter(s=>s.state==='joined').length,capacity:r.capacity}));},
 poll(c,t,locked,beginMatch){const r=get(c);owner(r,t);if(beginMatch===true){if(locked!==true||[...r.slots.values()].some(s=>s.state!=='joined'||s.reconnecting))throw fail(409,'尚有玩家正在連線');const previous=checkpoint(c,r);if(r.locked&&previous?.snapshot?.authority?.core?.phase!=='RESULT')throw fail(409,'已有進行中的對局');if(rooms.deleteCheckpoint)rooms.deleteCheckpoint(c);else delete r.checkpoint;}r.until=now()+lease;if(r.migration?.enabled){r.migration.lastHost=now();delete r.migration.offer;}if(typeof locked==='boolean'){if(r.locked&&!locked){if(rooms.deleteCheckpoint)rooms.deleteCheckpoint(c);else delete r.checkpoint;}r.locked=locked;}return {...(r.migration?.enabled?{epoch:r.migration.epoch}:{}),slots:[...r.slots].map(([id,s])=>({id,state:s.state,answer:s.answer??null,reconnecting:!!s.reconnecting}))};},
 join(c,b={}){const r=get(c);if((r.migration?.protocol===2&&![2,3].includes(b.migrationProtocol))||(r.migration?.protocol===3&&b.migrationProtocol!==3))throw fail(409,'房間需要新版遊戲，請重新整理網頁');if(r.locked)throw fail(409,'遊戲已開始，暫不接受新玩家');if(r.slots.size>=r.capacity-1)throw fail(409,'房間已滿或所有空位正在連線');const id=randomBytes(16).toString('hex'),token=secret();r.slots.set(id,{token,state:'pending',until:now()+handshake});return claim(r,id,r.slots.get(id));},
 resume(c,id,t){const r=get(c),s=slot(r,id);guest(s,t);if(s.reconnecting)return claim(r,id,s);if(s.state!=='joined')throw fail(409,'尚未加入房間');s.state='pending';s.reconnecting=true;s.until=now()+15000;delete s.offer;delete s.answer;return claim(r,id,s);},
 offer(c,id,t,d){const r=get(c);owner(r,t);const s=slot(r,id);if(s.state!=='pending')throw fail(409,'連線狀態不符');s.offer=desc(d,'offer');s.state='offered';return {ok:true};},
 status(c,id,t){const r=get(c),s=slot(r,id);guest(s,t);return {state:s.state,offer:s.offer??null,...(r.migration?.protocol===3?{epoch:r.migration.epoch,hostAgeMs:Math.max(0,now()-r.migration.lastHost),inMatch:!!r.migration.inMatch}: {})};},
 answer(c,id,t,d){const r=get(c),s=slot(r,id);guest(s,t);if(s.state!=='offered')throw fail(409,'連線狀態不符');s.answer=desc(d,'answer');s.state='answered';return {ok:true,...(r.migration?.protocol===3?{epoch:r.migration.epoch,hostAgeMs:Math.max(0,now()-r.migration.lastHost),inMatch:!!r.migration.inMatch}:{})};},
 complete(c,id,t){const r=get(c);owner(r,t);const s=slot(r,id);if(s.state!=='answered'&&s.state!=='joined')throw fail(409,'尚未交換連線資訊');s.state='joined';delete s.reconnecting;delete s.offer;delete s.answer;return {ok:true};},
 remove(c,id,t){const r=get(c),s=slot(r,id);if(t!==r.owner)guest(s,t);r.slots.delete(id);return {ok:true};},
 close(c,t){const r=get(c);owner(r,t);rooms.delete(c);if(rooms.deleteCheckpoint)rooms.deleteCheckpoint(c);return {ok:true};},
 // Owner-only recovery data. Never accessible to a candidate or ordinary guest.
 checkpointPut(c,t,b){const r=get(c);owner(r,t);const m=migration(r);if(!r.locked||b?.epoch!==m.epoch)throw fail(409,'遊戲或房主世代已變更');
  const cp=b.snapshot,a=cp?.authority;if(cp?.schema!==1||a?.schema!==1||a.room!==r.room||a.hostId!==r.room||!Number.isSafeInteger(a.revision)||a.revision<0||a.core?.schema!==1||!Array.isArray(a.core.players)||a.core.players.length<4||a.core.players.length>6||!a.core.players.some(p=>p.id===r.room)||!Number.isSafeInteger(b.sequence)||b.sequence<0||typeof b.matchId!=='string'||!idRE.test(b.matchId))throw fail(400,'備援資料格式錯誤');
  if(m.inMatch&&(!Array.isArray(a.ids)||a.ids.length!==a.core.players.length||!a.ids.every(id=>idRE.test(id)&&a.core.players.some(p=>p.id===id))||new Set(a.ids).size!==a.ids.length||!Array.isArray(a.departed)||!a.departed.every(id=>a.ids.includes(id))||!['QUESTION','ANSWER','DISCUSSION','VOTE','FINAL_JUDGEMENT','RESULT'].includes(a.core.phase)))throw fail(400,'備援對局格式錯誤');
  const payload=JSON.stringify(cp);if(new TextEncoder().encode(payload).length>100000)throw fail(413,'備援資料過長');
  const old=rooms.readCheckpoint?rooms.readCheckpoint(c):r.checkpoint;
  if(old&&old.epoch===m.epoch&&old.matchId===b.matchId&&old.sequence===b.sequence&&JSON.stringify(old.snapshot)===payload)return {ok:true,sequence:b.sequence,revision:a.revision};
  if(old&&(old.epoch!==m.epoch||old.matchId!==b.matchId||b.sequence<=old.sequence||a.revision<old.revision))throw fail(409,'備援序號已過期');
  if(old&&a.revision===old.revision&&now()-old.savedAt<450)throw fail(429,'備援更新過快');
  const record={epoch:m.epoch,matchId:b.matchId,sequence:b.sequence,revision:a.revision,savedAt:now(),snapshot:cp};if(rooms.writeCheckpoint)rooms.writeCheckpoint(c,record);else r.checkpoint=record;return {ok:true,sequence:b.sequence,revision:a.revision};},
 checkpointGet(c,t){const r=get(c);owner(r,t);const m=migration(r);if(!r.locked)throw fail(409,'目前沒有進行中的對局');const cp=rooms.readCheckpoint?rooms.readCheckpoint(c):r.checkpoint;if(!cp||cp.epoch!==m.epoch)throw fail(404,'找不到當前世代的備援');return structuredClone(cp);},
 turnAuthorize(c,t){const r=get(c);if(t!==r.owner){if(!t||![...r.slots.values()].some(s=>s.token===t))throw fail(403,'連線工作階段權限不足');}const key=t;const at=now();r.turnIssues??={};for(const [k,v] of Object.entries(r.turnIssues))if(at-v>=600000)delete r.turnIssues[k];if(r.turnIssues[key]!==undefined)throw fail(429,'TURN 憑證申請過快');r.turnIssues[key]=at;return {ok:true};},
 // Protocol 2 stays lobby-only; protocol 3 permits opted-in trusted-host recovery with a durable checkpoint.
 migrationEnable(c,t,b={}){const r=get(c);owner(r,t);if(r.locked)throw fail(409,'遊戲進行中不可啟用轉讓');if(!r.migration?.enabled)r.migration={enabled:true,epoch:0,lastHost:now(),presence:{},zero:Number.isFinite(b.zero)&&b.zero>=0&&b.zero<=100?b.zero:20};return {epoch:r.migration.epoch};},
 migrationPresence(c,id,t){const r=get(c),m=migration(r);
  if(m.promoted?.id===id&&m.promoted.token===t)return promotion(r,m);
  const s=slot(r,id);guest(s,t);if(s.state!=='joined'&&!s.reconnecting)throw fail(409,'尚未加入房間');m.presence[id]=now();return {epoch:m.epoch,role:'guest',migrationProtocol:m.protocol??1,room:r.room,locked:r.locked,hostStale:now()-m.lastHost>=15000,hostAgeMs:Math.max(0,now()-m.lastHost),...(m.protocol===3?{inMatch:!!m.inMatch}:{})};},
 migrationElect(c,id,t){const r=get(c),m=migration(r),s=slot(r,id);guest(s,t);if(r.locked&&!matchTransfer(c,r,m))throw fail(409,'進行中的遊戲尚未具備安全備援');if(now()-m.lastHost<15000)throw fail(409,'房主仍在線');const cp=r.locked?matchTransfer(c,r,m):undefined;const ids=eligible(r,m).filter(i=>!cp||cp.snapshot.authority.ids.includes(i)&&!cp.snapshot.authority.departed.includes(i));if(!ids.includes(id))throw fail(409,'候選人未在線');if(!m.offer||m.offer.until<=now()||!ids.includes(m.offer.id))m.offer={id:ids[randomInt(ids.length)],until:now()+5000,epoch:m.epoch};return {epoch:m.epoch,candidate:m.offer.id,expires:m.offer.until};},
 migrationAccept(c,id,t,epoch){const r=get(c),m=migration(r);
  if(m.promoted?.id===id&&m.promoted.token===t&&epoch===m.epoch-1)return promotion(r,m);
  const s=slot(r,id);guest(s,t);if((r.locked&&!matchTransfer(c,r,m))||now()-m.lastHost<15000||!m.offer||m.offer.id!==id||m.offer.until<=now()||epoch!==m.epoch||!eligible(r,m).includes(id))throw fail(409,'轉讓授權已失效');
  const cp=r.locked?matchTransfer(c,r,m):undefined;if(cp&&(!cp.snapshot.authority.ids.includes(id)||cp.snapshot.authority.departed.includes(id)))throw fail(409,'玩家不在備援名單');const previousToken=s.token,oldHost=r.room,oldRecovery=m.recoveryToken;r.slots.delete(id);
  const expected=cp?new Set(cp.snapshot.authority.ids.filter(x=>!cp.snapshot.authority.departed.includes(x))):undefined;
  for(const [sid,other] of r.slots){if(expected?!expected.has(sid):(other.state!=='joined')){r.slots.delete(sid);continue;}other.state='pending';other.reconnecting=true;other.until=now()+handshake;delete other.offer;delete other.answer;}
  if(cp&&expected.has(oldHost)&&oldRecovery)r.slots.set(oldHost,{token:oldRecovery,state:'pending',reconnecting:true,until:now()+handshake});
  r.room=id;r.owner=secret();if(m.inMatch)m.recoveryToken=secret();r.until=now()+lease;m.epoch++;m.lastHost=now();m.promoted={id,token:previousToken};m.presence={};delete m.offer;
  if(cp)writeCheckpoint(c,r,{...cp,epoch:m.epoch});return promotion(r,m);},
 rotate(c,t){const r=get(c);owner(r,t);if(!r.privateRoom)throw fail(400,'公開房間無邀請碼');const next=code();for(const [id,s] of r.slots)if(s.state!=='joined')r.slots.delete(id);rooms.delete(c);rooms.set(next,r);r.until=now()+lease;return {code:next,owner:r.owner,...(r.migration?.inMatch?{recoveryToken:r.migration.recoveryToken}:{})};}
 };
}
