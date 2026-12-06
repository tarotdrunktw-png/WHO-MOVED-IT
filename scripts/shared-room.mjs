import {randomBytes,randomInt} from 'node:crypto';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const codeRE=/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]{8}$/;
const idRE=/^[a-f0-9]{32}$/;
const secret=()=>randomBytes(24).toString('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
export function createSharedRoomStore({now=()=>performance.now(),lease=180000,handshake=90000,limit=512}={}){
 const rooms=new Map();
 function prune(){const t=now();for(const [code,r] of rooms){if(r.until<=t){rooms.delete(code);continue;}for(const [id,s] of r.slots)if(s.state!=='joined'&&s.until<=t)r.slots.delete(id);}}
 function get(code){prune();const r=rooms.get(code);if(!r)throw fail(404,'房間不存在或房主已離線，請確認房號與網址');return r;}
 function owner(r,t){if(!t||t!==r.owner)throw fail(403,'房主權限不足');}
 function slot(r,id){const s=r.slots.get(id);if(!s)throw fail(410,'本次加入請求已失效，可使用相同房號重新加入');return s;}
 function guest(s,t){if(!t||s.token!==t)throw fail(403,'連線工作階段權限不足');}
 function code(){let c;do{c=Array.from({length:8},()=>alphabet[randomInt(62)]).join('');}while(!codeRE.test(c)||rooms.has(c));return c;}
 function desc(d,type){if(d?.type!==type||typeof d.sdp!=='string'||!d.sdp.startsWith('v=0')||d.sdp.length>120000)throw fail(400,'連線資料格式錯誤');return {type,sdp:d.sdp};}
 return {
 create(body){prune();if(rooms.size>=limit)throw fail(503,'房間服務已滿');if(!idRE.test(body?.room??'')||![4,5,6].includes(body?.capacity))throw fail(400,'房間設定錯誤');const isPrivate=body.privateRoom!==false;const name=typeof body.name==='string'?body.name.trim().slice(0,32):'';if(!isPrivate&&!name)throw fail(400,'房間名稱不得為空');const c=isPrivate?code():randomBytes(16).toString('hex'),r={name,privateRoom:isPrivate,mode:['CLASSIC','UNKNOWN','SPIRIT'].includes(body.mode)?body.mode:'UNKNOWN',room:body.room,capacity:body.capacity,owner:secret(),until:now()+lease,locked:false,slots:new Map()};rooms.set(c,r);return {code:c,owner:r.owner};},
 list(){prune();return [...rooms].filter(([,r])=>!r.privateRoom&&!r.locked&&r.slots.size<r.capacity-1).map(([id,r])=>({id,name:r.name,mode:r.mode,players:1+[...r.slots.values()].filter(s=>s.state==='joined').length,capacity:r.capacity}));},
 poll(c,t,locked){const r=get(c);owner(r,t);r.until=now()+lease;if(typeof locked==='boolean')r.locked=locked;return {slots:[...r.slots].map(([id,s])=>({id,state:s.state,answer:s.answer??null,reconnecting:!!s.reconnecting}))};},
 join(c){const r=get(c);if(r.locked)throw fail(409,'遊戲已開始，暫不接受新玩家');if(r.slots.size>=r.capacity-1)throw fail(409,'房間已滿或所有空位正在連線');const id=randomBytes(16).toString('hex'),token=secret();r.slots.set(id,{token,state:'pending',until:now()+handshake});return {room:r.room,id,token};},
 resume(c,id,t){const r=get(c),s=slot(r,id);guest(s,t);if(s.reconnecting)return {room:r.room,id,token:s.token};if(s.state!=='joined')throw fail(409,'尚未加入房間');s.state='pending';s.reconnecting=true;s.until=now()+15000;delete s.offer;delete s.answer;return {room:r.room,id,token:s.token};},
 offer(c,id,t,d){const r=get(c);owner(r,t);const s=slot(r,id);if(s.state!=='pending')throw fail(409,'連線狀態不符');s.offer=desc(d,'offer');s.state='offered';return {ok:true};},
 status(c,id,t){const r=get(c),s=slot(r,id);guest(s,t);return {state:s.state,offer:s.offer??null};},
 answer(c,id,t,d){const r=get(c),s=slot(r,id);guest(s,t);if(s.state!=='offered')throw fail(409,'連線狀態不符');s.answer=desc(d,'answer');s.state='answered';return {ok:true};},
 complete(c,id,t){const r=get(c);owner(r,t);const s=slot(r,id);if(s.state!=='answered'&&s.state!=='joined')throw fail(409,'尚未交換連線資訊');s.state='joined';delete s.reconnecting;delete s.offer;delete s.answer;return {ok:true};},
 remove(c,id,t){const r=get(c),s=slot(r,id);if(t!==r.owner)guest(s,t);r.slots.delete(id);return {ok:true};},
 close(c,t){const r=get(c);owner(r,t);rooms.delete(c);return {ok:true};},
 rotate(c,t){const r=get(c);owner(r,t);if(!r.privateRoom)throw fail(400,'公開房間無邀請碼');const next=code();for(const [id,s] of r.slots)if(s.state!=='joined')r.slots.delete(id);rooms.delete(c);rooms.set(next,r);r.until=now()+lease;return {code:next,owner:r.owner};}
 };
}
export function createSharedRoomMiddleware(store=createSharedRoomStore()){
 const rates=new Map();
 return async(req,res)=>{
 const path=(req.url||'').split('?')[0];if(!path.startsWith('/__wmi/rooms'))return false;
 const send=(status,data)=>{if(!res.destroyed&&!res.writableEnded){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}};
 try{
 if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))throw fail(403,'僅允許同源請求');
 const now=performance.now(),ip=req.socket.remoteAddress||'unknown';for(const [k,v] of rates)if(v.until<=now)rates.delete(k);if(!rates.has(ip)&&rates.size>=4096)throw fail(429,'請求過多');const rate=rates.get(ip)||{until:now+60000,count:0,join:0};rates.set(ip,rate);if(++rate.count>1800)throw fail(429,'請求過多，請稍後再試');
 const token=/^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization||'')?.[1];const method=req.method;let b={};
 if(method==='POST'){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'僅接受 JSON');let n=0;const chunks=[];for await(const chunk of req){n+=chunk.length;if(n>140000)throw fail(413,'資料過長');chunks.push(chunk);}try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(400,'JSON 格式錯誤');}}
 if(path==='/__wmi/rooms'&&method==='GET'){send(200,{rooms:store.list()});return true;}
 if(path==='/__wmi/rooms'&&method==='POST'){if(++rate.join>60)throw fail(429,'建立或加入請求過多');send(201,store.create(b));return true;}
 const m=/^\/__wmi\/rooms\/([A-Za-z0-9]{8}|[a-f0-9]{32})(?:\/(poll|join|rotate|slot)(?:\/([a-f0-9]{32})(?:\/(offer|answer|complete|resume))?)?)?$/.exec(path);if(!m)throw fail(404,'找不到房間服務');const [,c,action,id,op]=m;let result;
 if(method==='POST'&&action==='poll'&&!id)result=store.poll(c,token,b.locked);
 else if(method==='POST'&&action==='join'&&!id){if(++rate.join>60)throw fail(429,'加入請求過多');result=store.join(c);}
 else if(method==='POST'&&action==='rotate'&&!id)result=store.rotate(c,token);
 else if(method==='DELETE'&&!action)result=store.close(c,token);
 else if(action==='slot'&&id){if(method==='GET'&&!op)result=store.status(c,id,token);else if(method==='DELETE'&&!op)result=store.remove(c,id,token);else if(method==='POST'&&op==='resume')result=store.resume(c,id,token);else if(method==='POST'&&op==='offer')result=store.offer(c,id,token,b);else if(method==='POST'&&op==='answer')result=store.answer(c,id,token,b);else if(method==='POST'&&op==='complete')result=store.complete(c,id,token);else throw fail(405,'不支援的操作');}
 else throw fail(405,'不支援的操作');send(200,result);
 }catch(e){send(e.status||500,{error:e.status?e.message:'房間服務錯誤'});}return true;
 };
}
