import {QA_CASES,QA_EVENTS,QA_PHASES} from './qa-center';
export const BETA_VERSION='1.0.0-rc.1.hf.2';
export const BETA_CATEGORIES=['connection','gameplay','dialogue','audio-visual','mobile','accessibility','archive','other'] as const;
export const BETA_SEVERITIES=['minor','major','blocking'] as const;
export const BETA_NOTICE=[
 '本遊戲為正式發布候選測試版本（RC1-HF02），可能發生連線、畫面或遊戲規則問題，尚非正式 1.0。',
 '本遊戲為虛構恐怖及心理推理娛樂，系統靈體是程式模擬，並非真實通靈。含恐怖聲光；可使用安全模式（F8 或頁面按鈕）。',
 '建議 4～6 名互相信任的玩家使用相同版本。公開房間名稱及玩家名稱可能被其他玩家看到，請使用暱稱。非公開房間請勿公開邀請碼。',
 '多人連線使用 WebRTC 與房間信令服務；選用 STUN／TURN 時可能經由第三方網路服務，連線對端與服務可能取得網路位址等連線資訊。啟用實驗性房主接管時，服務會保存遊戲備援快照；房主可存取內部遊戲狀態，並非防作弊環境。',
 '設定、重連資料及玩家收藏可能保存於本機瀏覽器。收藏不跨裝置同步，清除網站資料可能遺失收藏及重連資訊。',
 '問題回報僅在本機產生 JSON，由玩家自行決定是否分享。請不要附上姓名、房號、邀請碼、私人聊天、憑證或未揭曉的身分。語音尚未開放。'
] as const;
export function buildBetaReport(category:unknown,severity:unknown,qa?:unknown){
 if(!BETA_CATEGORIES.includes(category as typeof BETA_CATEGORIES[number])||!BETA_SEVERITIES.includes(severity as typeof BETA_SEVERITIES[number]))throw new Error('請選擇有效的問題類型與嚴重度');
 // Rebuild from an allowlist; never spread caller-supplied data into an export.
 const result:{schema:1;version:string;category:string;severity:string;diagnostics?:{events:{second:number;kind:string;phase?:string}[];checks:{id:string;status:string}[]}}={schema:1,version:BETA_VERSION,category:category as string,severity:severity as string};
 if(qa&&typeof qa==='object'){
 const q=qa as {events?:unknown;checks?:unknown};
 const events:{second:number;kind:string;phase?:string}[]=[];
 if(Array.isArray(q.events))for(const e of q.events.slice(-200)){if(!e||!Number.isSafeInteger(e.second)||e.second<0||!QA_EVENTS.includes(e.kind))continue;if(e.kind==='phase'){if(!QA_PHASES.includes(e.phase))continue;events.push({second:e.second,kind:e.kind,phase:e.phase});}else events.push({second:e.second,kind:e.kind});}
 const checks=QA_CASES.map(([id])=>({id,status:Array.isArray(q.checks)?q.checks.find(c=>c?.id===id&&['pending','pass','fail'].includes(c.status))?.status??'pending':'pending'}));
 result.diagnostics={events,checks};
 }
 return result;
}
export function mountBetaCenter(dialog:HTMLDialogElement,getQA:()=>unknown){
 dialog.className='player-guide beta-center';dialog.setAttribute('aria-label','RC1-HF02 測試資訊');
 const add=(tag:string,text:string)=>{const e=document.createElement(tag);e.textContent=text;dialog.append(e);return e;};
 add('h2',`正式發布候選 ${BETA_VERSION}`);for(const notice of BETA_NOTICE)add('p',notice);
 add('h3','問題回報（本機匯出）');
 const select=(title:string,options:readonly string[],labels:string[])=>{const l=document.createElement('label');l.textContent=title;const s=document.createElement('select');s.setAttribute('aria-label',title);options.forEach((v,i)=>{const o=document.createElement('option');o.value=v;o.textContent=labels[i];s.append(o);});l.append(s);dialog.append(l);return s;};
 const category=select('問題類型',BETA_CATEGORIES,['連線','遊戲流程','靈體對話','聲光效果','手機','無障礙','收藏','其他']);
 const severity=select('嚴重度',BETA_SEVERITIES,['輕微','重大','無法繼續遊戲']);
 const label=document.createElement('label');label.className='inline';const include=document.createElement('input');include.type='checkbox';include.checked=false;label.append(include,document.createTextNode(' 附上本分頁去識別化 QA 事件及驗收紀錄（選用）'));dialog.append(label);
 const status=add('p','');status.setAttribute('role','status');
 const button=(text:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;dialog.append(b);return b;};
 button('匯出問題回報 JSON',()=>{try{const report=buildBetaReport(category.value,severity.value,include.checked?getQA():undefined);const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));try{const a=document.createElement('a');a.href=url;a.download='WMI-RC1-HF02-Beta-Report.json';a.click();status.textContent='已發出本機下載請求，請確認下載資料夾。沒有自動上傳。';}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}}catch{status.textContent='匯出失敗，請檢查瀏覽器下載設定。';}});
 button('關閉',()=>dialog.close());return {open(){include.checked=false;status.textContent='';if(!dialog.open)dialog.showModal();}};
}
