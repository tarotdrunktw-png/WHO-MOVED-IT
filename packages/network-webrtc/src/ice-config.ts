/** Optional user-provided temporary TURN credentials. Memory only; never logged or persisted. */
let turn: RTCIceServer | undefined;
let automatic:{servers:RTCIceServer[];expiresAt:number}|undefined;
export function setAutomaticTurn(data:unknown){
 const d=data as {iceServers?:RTCIceServer[];expiresAt?:number};if(!Array.isArray(d?.iceServers)||!Number.isFinite(d.expiresAt)||d.expiresAt!<=Date.now()||d.iceServers.length>8)throw Error('無效的 TURN 憑證');
 const servers=d.iceServers.filter(s=>s&&typeof s.username==='string'&&typeof s.credential==='string'&&s.username.length<=512&&s.credential.length<=1024).map(s=>({...s,urls:(Array.isArray(s.urls)?s.urls:[s.urls]).filter(u=>typeof u==='string'&&/^turns?:turn\.cloudflare\.com(?::\d+)?(?:\?transport=(?:tcp|udp))?$/.test(u))})).filter(s=>s.urls.length>0);
 if(!servers.length)throw Error('無效的 TURN 憑證');automatic={servers,expiresAt:d.expiresAt!};
}
export function clearAutomaticTurn(){automatic=undefined;}
export function hasAutomaticTurn(){return !!automatic&&automatic.expiresAt>Date.now()+60000;}
export function hasManualTurn(){return !!turn;}
export function setTurnServer(url:string,username:string,credential:string){
 url=url.trim();username=username.trim();
 if(!url&&!username&&!credential){turn=undefined;return;}
 if(!/^turns?:[a-zA-Z0-9.\-]+(?::[0-9]{1,5})?(?:\?transport=(?:udp|tcp))?$/.test(url)||!username||!credential||username.length>512||credential.length>1024)throw Error('請輸入有效 TURN URI、帳號與短期憑證');
 turn={urls:url,username,credential};
}
export function hasTurnServer(){return !!turn;}
export function roomIceServers(stun:boolean):RTCIceServer[]{return [...(stun?[{urls:'stun:stun.l.google.com:19302'}]:[]),...(turn?[{...turn}]:automatic&&automatic.expiresAt>Date.now()&&stun?structuredClone(automatic.servers):[])];}
