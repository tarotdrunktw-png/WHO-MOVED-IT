// The caller MUST authenticate the room owner/seat and reserve a rate-limit slot first.
export async function issueTurnCredentials(env,fetcher=fetch){
 const key=env.TURN_KEY_ID,secret=env.TURN_KEY_API_TOKEN;
 if(!key||!secret||!/^[a-zA-Z0-9_-]{1,128}$/.test(key))throw Object.assign(Error('TURN 服務尚未配置'),{status:503});
 let res;try{res=await fetcher(`https://rtc.live.cloudflare.com/v1/turn/keys/${key}/credentials/generate-ice-servers`,{method:'POST',headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json'},body:JSON.stringify({ttl:7200}),signal:AbortSignal.timeout(6000)});}catch{throw Object.assign(Error('TURN 憑證服務暫時無法連線'),{status:502});}
 if(!res.ok)throw Object.assign(Error('TURN 憑證服務暫時無法使用'),{status:502});
 const data=await res.json();const servers=data.iceServers;
 if(!Array.isArray(servers)||!servers.length||servers.length>8)throw Object.assign(Error('TURN 憑證格式異常'),{status:502});
 const iceServers=servers.flatMap(s=>{const urls=(Array.isArray(s.urls)?s.urls:[s.urls]).filter(u=>typeof u==='string'&&/^(?:stun:stun\.cloudflare\.com|turns?:turn\.cloudflare\.com)(?::\d+)?(?:\?transport=(?:tcp|udp))?$/.test(u));if(!urls.length)return [];if(urls.some(u=>u.startsWith('turn'))){if(typeof s.username!=='string'||typeof s.credential!=='string'||!s.username||!s.credential)return [];return [{urls,username:s.username,credential:s.credential}];}return [{urls}];});
 if(!iceServers.some(s=>s.credential))throw Object.assign(Error('TURN 憑證格式異常'),{status:502});return {iceServers,expiresAt:Date.now()+7200000};
}
