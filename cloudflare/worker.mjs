import { issueTurnCredentials } from './turn-broker.mjs';
import { createSharedRoomStore } from './room-store.mjs';
const ORIGIN='https://tarotdrunktw-png.github.io';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=e=>json({error:e.status?e.message:'房間服務錯誤'},e.status||500);
const MIGRATION=/^\/__wmi\/rooms\/([A-Za-z0-9]{8}|[a-f0-9]{32})\/migration\/(enable|presence|elect|accept)(?:\/([a-f0-9]{32}))?$/;
const CHECKPOINT=/^\/__wmi\/rooms\/([A-Za-z0-9]{8}|[a-f0-9]{32})\/checkpoint$/;
const TURN=/^\/__wmi\/rooms\/([A-Za-z0-9]{8}|[a-f0-9]{32})\/turn$/;
const PATH=/^\/__wmi\/rooms\/([A-Za-z0-9]{8}|[a-f0-9]{32})(?:\/(poll|join|rotate|slot)(?:\/([a-f0-9]{32})(?:\/(offer|answer|complete|resume))?)?)?$/;
async function body(req){if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))throw fail(415,'僅接受 JSON');if(Number(req.headers.get('content-length'))>140000)throw fail(413,'資料過長');const reader=req.body?.getReader();if(!reader)throw fail(400,'JSON 格式錯誤');let n=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>140000){await reader.cancel();throw fail(413,'資料過長');}chunks.push(value);}const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}try{const b=JSON.parse(new TextDecoder().decode(bytes));if(!b||typeof b!=='object'||Array.isArray(b))throw Error();return b;}catch{throw fail(400,'JSON 格式錯誤');}}
export function route(store,path,method,b,token){
 if(path==='/__wmi/rooms'&&method==='GET')return json({rooms:store.list()});
 if(path==='/__wmi/rooms'&&method==='POST')return json(store.create(b),201);
 const cp=CHECKPOINT.exec(path);if(cp){if(method==='POST')return json(store.checkpointPut(cp[1],token,b));if(method==='GET')return json(store.checkpointGet(cp[1],token));throw fail(405,'不支援的操作');}
 const turn=TURN.exec(path);if(turn){if(method!=='POST')throw fail(405,'不支援的操作');return json(store.turnAuthorize(turn[1],token));}
 const h=MIGRATION.exec(path);if(h){const [,c,op,id]=h;if(method!=='POST')throw fail(405,'不支援的操作');if(op==='enable'&&!id)return json(store.migrationEnable(c,token,b));if(!id)throw fail(400,'缺少席位');if(op==='presence')return json(store.migrationPresence(c,id,token));if(op==='elect')return json(store.migrationElect(c,id,token));if(op==='accept')return json(store.migrationAccept(c,id,token,b.epoch));throw fail(405,'不支援的操作');}
 const m=PATH.exec(path);if(!m)throw fail(404,'找不到房間服務');const [,c,action,id,op]=m;let result;
 if(method==='POST'&&action==='poll'&&!id)result=store.poll(c,token,b.locked,b.beginMatch);
 else if(method==='POST'&&action==='join'&&!id)result=store.join(c,b);
 else if(method==='POST'&&action==='rotate'&&!id)result=store.rotate(c,token);
 else if(method==='DELETE'&&!action)result=store.close(c,token);
 else if(action==='slot'&&id){if(method==='GET'&&!op)result=store.status(c,id,token);else if(method==='DELETE'&&!op)result=store.remove(c,id,token);else if(method==='POST'&&op==='resume')result=store.resume(c,id,token);else if(method==='POST'&&op==='offer')result=store.offer(c,id,token,b);else if(method==='POST'&&op==='answer')result=store.answer(c,id,token,b);else if(method==='POST'&&op==='complete')result=store.complete(c,id,token);else throw fail(405,'不支援的操作');}
 else throw fail(405,'不支援的操作');return json(result);
}
// A single directory object for the initial small-scale deployment. SQL operations
// are synchronous and wrapped in a storage transaction; no in-memory state is authoritative.
export class SqlRooms {
 constructor(sql){this.sql=sql;this.cache=new Map();this.before=new Map();}
 prune(t){this.sql.exec('DELETE FROM rooms WHERE until_ms <= ?',t);this.sql.exec('DELETE FROM checkpoints WHERE code NOT IN (SELECT code FROM rooms)');}
 readCheckpoint(code){const r=this.sql.exec('SELECT payload FROM checkpoints WHERE code=?',code).toArray()[0];return r?JSON.parse(r.payload):undefined;}
 writeCheckpoint(code,record){this.sql.exec('INSERT INTO checkpoints(code,payload) VALUES(?,?) ON CONFLICT(code) DO UPDATE SET payload=excluded.payload',code,JSON.stringify(record));}
 deleteCheckpoint(code){this.sql.exec('DELETE FROM checkpoints WHERE code=?',code);}
 get size(){return this.sql.exec('SELECT count(*) AS n FROM rooms').one().n;}
 get(code){if(this.cache.has(code))return this.cache.get(code);const row=this.sql.exec('SELECT payload FROM rooms WHERE code=?',code).toArray()[0];if(!row)return undefined;const r=JSON.parse(row.payload);r.slots=new Map(r.slots);this.cache.set(code,r);this.before.set(code,row.payload);return r;}
 has(code){return !!this.get(code);}
 set(code,r){this.cache.set(code,r);return this;}
 delete(code){this.sql.exec('DELETE FROM rooms WHERE code=?',code);this.cache.delete(code);this.before.delete(code);}
 *publicEntries(){for(const {code} of this.sql.exec('SELECT code FROM rooms WHERE public=1').toArray()){const r=this.get(code);if(r)yield [code,r];}}
 flush(){for(const [code,r] of this.cache){const payload=JSON.stringify({...r,slots:[...r.slots]});if(payload===this.before.get(code))continue;this.sql.exec('INSERT INTO rooms(code,until_ms,public,payload) VALUES(?,?,?,?) ON CONFLICT(code) DO UPDATE SET until_ms=excluded.until_ms,public=excluded.public,payload=excluded.payload',code,r.until,r.privateRoom?0:1,payload);}}
}
export class RoomDirectory {
 constructor(ctx){this.ctx=ctx;this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, until_ms INTEGER NOT NULL, public INTEGER NOT NULL, payload TEXT NOT NULL)');this.sql.exec('CREATE TABLE IF NOT EXISTS checkpoints(code TEXT PRIMARY KEY,payload TEXT NOT NULL)');this.sql.exec('CREATE TABLE IF NOT EXISTS turn_budget(bucket INTEGER PRIMARY KEY,used INTEGER NOT NULL)');this.sql.exec('CREATE INDEX IF NOT EXISTS rooms_expiry ON rooms(until_ms)');this.sql.exec('CREATE INDEX IF NOT EXISTS rooms_public ON rooms(public)');this.rates=new Map();}
 rate(ip,create){const now=Date.now();for(const [k,v] of this.rates)if(v.until<=now)this.rates.delete(k);if(!this.rates.has(ip)&&this.rates.size>=4096)throw fail(429,'請求過多');const r=this.rates.get(ip)||{until:now+60000,count:0,create:0};this.rates.set(ip,r);if(++r.count>1800||(create&&++r.create>60))throw fail(429,'請求過多，請稍後再試');}
 async fetch(req){try{const path=new URL(req.url).pathname,method=req.method;this.rate(req.headers.get('CF-Connecting-IP')||'unknown',method==='POST'&&(path==='/__wmi/rooms'||path.endsWith('/join')));const b=method==='POST'?await body(req):{};const token=/^Bearer ([a-f0-9]{48})$/.exec(req.headers.get('authorization')||'')?.[1];return this.ctx.storage.transactionSync(()=>{const rooms=new SqlRooms(this.sql),store=createSharedRoomStore({rooms});const response=route(store,path,method,b,token);if(TURN.test(path)&&response.ok){const bucket=Math.floor(Date.now()/86400000);this.sql.exec('DELETE FROM turn_budget WHERE bucket < ?',bucket);const n=this.sql.exec('SELECT used FROM turn_budget WHERE bucket=?',bucket).toArray()[0]?.used??0;if(n>=100)throw fail(429,'今日 TURN 憑證額度已用完');this.sql.exec('INSERT INTO turn_budget(bucket,used) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET used=used+1',bucket);}rooms.flush();return response;});}catch(e){return error(e);}}
}
function cors(response,origin){const headers=new Headers(response.headers);if(origin===ORIGIN){headers.set('Access-Control-Allow-Origin',ORIGIN);headers.set('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS');headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');headers.set('Access-Control-Max-Age','600');}headers.set('Vary','Origin');return new Response(response.body,{status:response.status,headers});}
export default {async fetch(req,env){const origin=req.headers.get('Origin');if(origin&&origin!==ORIGIN)return cors(json({error:'來源不允許'},403),origin);const path=new URL(req.url).pathname;try{if(req.method==='OPTIONS')return cors(new Response(null,{status:204}),origin);if((path==='/'||path==='/__wmi/health')&&req.method==='GET')return cors(json({ok:true,version:1,service:'WMI-HF05-A',migrationProtocol:2,leaseFence:1,checkpointProtocol:1,inMatchMigrationProtocol:3,turnBroker:!!(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN)}),origin);if(path!=='/__wmi/rooms'&&!PATH.test(path)&&!MIGRATION.test(path)&&!CHECKPOINT.test(path)&&!TURN.test(path))return cors(json({error:'找不到房間服務'},404),origin);if(TURN.test(path)&&!(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN))return cors(json({error:'TURN 服務尚未配置'},503),origin);const response=await env.ROOM_DIRECTORY.get(env.ROOM_DIRECTORY.idFromName('directory-v1')).fetch(req);if(TURN.test(path)&&response.ok)return cors(json(await issueTurnCredentials(env)),origin);return cors(response,origin);}catch(e){return cors(error(e),origin);}}};
