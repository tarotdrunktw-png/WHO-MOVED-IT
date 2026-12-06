export type Packet = {v:1;kind:'text';text:string}|{v:1;kind:'ping'|'pong';id:string};
export function parsePacket(raw:unknown):Packet|undefined {
 if(typeof raw!=='string'||raw.length>8192)return;
 try { const p=JSON.parse(raw); if(!p||p.v!==1)return;
 if(p.kind==='text'&&typeof p.text==='string'&&p.text.length<=1000)return {v:1,kind:'text',text:p.text};
 if((p.kind==='ping'||p.kind==='pong')&&typeof p.id==='string'&&p.id.length<=80)return {v:1,kind:p.kind,id:p.id};
 }catch{} return;
}
export function parseSignal(raw:string,type:'offer'|'answer'):RTCSessionDescriptionInit {
 if(raw.length>128000)throw new Error('連線碼過長');
 const p=JSON.parse(raw);if(!p||p.type!==type||typeof p.sdp!=='string'||!p.sdp.startsWith('v=0'))throw new Error('連線碼格式或種類錯誤');return {type,sdp:p.sdp};
}
export function gather(pc:RTCPeerConnection, signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
 let timer:ReturnType<typeof setTimeout>;
 const finish=(error?:Error)=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);signal.removeEventListener('abort',abort);if(error)reject(error);else resolve();};
 const check=()=>{if(pc.iceGatheringState==='complete')finish();};
 const abort=()=>finish(new Error('已取消連線'));
 timer=setTimeout(()=>finish(new Error('ICE 收集逾時，請重新建立連線')),20000);
 pc.addEventListener('icegatheringstatechange',check);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else check();
 });
}
