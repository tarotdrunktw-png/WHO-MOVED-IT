// Phase 24: bounded, local-only QA telemetry. Never accept raw errors, views or identifiers.
export const QA_VERSION='Phase24-Quality-Assurance';
export const QA_EVENTS=['page','phase','reconnect','recovered','authority-fatal','script-error','promise-rejection','resource-error','background','foreground','offline','online'] as const;
export const QA_PHASES=['LOBBY','QUESTION','ANSWER','DISCUSSION','VOTE','FINAL_JUDGEMENT','RESULT'] as const;
export const QA_CASES=[['players4','4 人完整對局'],['players5','5 人完整對局'],['players6','6 人完整對局'],['zero','零操盤者盲測'],['one','單操盤者盲測'],['two','雙操盤者盲測'],['privacy','秘密身分與感知隔離'],['skills','四項反制技能及任務'],['ritual','公審、重新表決及送仙'],['speech','問答、突發靈語及故事'],['horror','聲光事件與安全模式'],['archive','成就及收藏保存'],['resume','斷線與15秒重連'],['handoff','房主轉移'],['android','Android Chrome'],['ios','iOS Safari'],['desktop','Windows Chrome / Edge'],['soak','實機連續60分鐘'],['deploy','正式環境驗證']] as const;
type QAEvent=typeof QA_EVENTS[number];
type QAState='pending'|'pass'|'fail';
type QAEntry={second:number;kind:QAEvent;phase?:typeof QA_PHASES[number]};
const statuses=['pending','pass','fail'] as const;
export class QALog {
 private readonly start:number;
 private entries:QAEntry[]=[];
 private checks:Record<string,QAState>=Object.create(null);
 private lastPhase:string|undefined;
 private total=0;
 constructor(private clock:()=>number=()=>performance.now()){this.start=clock();}
 record(kind:unknown,phase?:unknown){
  if(typeof kind!=='string'||!QA_EVENTS.includes(kind as QAEvent))return false;
  if(kind==='phase'&&(typeof phase!=='string'||!QA_PHASES.includes(phase as typeof QA_PHASES[number])))return false;
  if(kind==='phase'&&phase===this.lastPhase)return false;
  if(kind==='phase')this.lastPhase=phase as string;
  if(kind==='page')this.lastPhase=undefined;
  const second=Math.max(0,Math.floor((this.clock()-this.start)/1000));
  const entry:QAEntry={second:Number.isFinite(second)?second:0,kind:kind as QAEvent};
  if(kind==='phase')entry.phase=phase as typeof QA_PHASES[number];
  this.entries.push(entry);if(this.entries.length>200)this.entries.shift();this.total++;return true;
 }
 setCheck(id:unknown,state:unknown){if(!QA_CASES.some(c=>c[0]===id)||!statuses.includes(state as QAState))return false;this.checks[id as string]=state as QAState;return true;}
 clear(){this.entries=[];this.checks=Object.create(null);this.total=0;this.lastPhase=undefined;}
 report(){return {schema:1,version:QA_VERSION,eventCount:this.total,events:this.entries.map(e=>({...e})),checks:QA_CASES.map(([id])=>({id,status:this.checks[id]??'pending'}))};}
}
export const qaLog=new QALog();
export function installQACapture(){
 const onError=(e:ErrorEvent|Event)=>qaLog.record(e instanceof ErrorEvent?'script-error':'resource-error');
 const onPromise=()=>qaLog.record('promise-rejection');
 const onVisibility=()=>qaLog.record(document.hidden?'background':'foreground');
 const onOnline=()=>qaLog.record('online'),onOffline=()=>qaLog.record('offline');
 window.addEventListener('error',onError,true);window.addEventListener('unhandledrejection',onPromise);document.addEventListener('visibilitychange',onVisibility);window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);
 return ()=>{window.removeEventListener('error',onError,true);window.removeEventListener('unhandledrejection',onPromise);document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);};
}
export function mountQACenter(dialog:HTMLDialogElement){
 dialog.className='player-guide qa-center';dialog.setAttribute('aria-label','封閉測試診斷中心');
 const heading=document.createElement('h2');heading.textContent='封閉測試診斷中心';
 const privacy=document.createElement('p');privacy.textContent='資料僅保留於本分頁記憶體。匯出不含姓名、房號、聊天、秘密身分、IP、憑證、錯誤原文及網址。測試結果須由測試者手動確認。';
 const summary=document.createElement('p');summary.setAttribute('role','status');
 const list=document.createElement('div');list.className='qa-checks';
 const close=document.createElement('button');close.type='button';close.textContent='關閉';close.onclick=()=>dialog.close();
 const download=document.createElement('button');download.type='button';download.textContent='匯出 QA JSON';download.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(qaLog.report(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='WMI-Phase24-QA.json';try{a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}};
 const clear=document.createElement('button');clear.type='button';clear.textContent='清除本次紀錄';clear.onclick=()=>{if(window.confirm('清除本分頁的診斷及驗收結果？')){qaLog.clear();refresh();}};
 function refresh(){const report=qaLog.report();summary.textContent=`累積事件 ${report.eventCount}（保留最近 ${report.events.length} 筆）・驗收通過 ${report.checks.filter(c=>c.status==='pass').length}/${QA_CASES.length}・失敗 ${report.checks.filter(c=>c.status==='fail').length}`;list.replaceChildren();QA_CASES.forEach(([id,title],i)=>{const label=document.createElement('label');label.textContent=title;const select=document.createElement('select');select.setAttribute('aria-label',title);for(const [value,text] of [['pending','待測'],['pass','通過'],['fail','失敗']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}select.value=report.checks[i].status;select.onchange=()=>{qaLog.setCheck(id,select.value);summary.textContent=`驗收通過 ${qaLog.report().checks.filter(c=>c.status==='pass').length}/${QA_CASES.length}・失敗 ${qaLog.report().checks.filter(c=>c.status==='fail').length}`;};label.append(select);list.append(label);});}
 dialog.append(heading,privacy,summary,list,download,clear,close);
 return {open(){refresh();if(!dialog.open)dialog.showModal();}};
}
