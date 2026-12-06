import {readResume} from './room-ui-short';
import { mountRoom } from './room-ui';
import { mountPeerTest } from './peer-test';
import { mountSaucerTest } from './saucer-test';
import './style.css';
import { GameCore } from '../../../packages/game-core/src/index';
import { parseSettings, validateName, weights } from '../../../packages/ui/src/settings';
const root=document.querySelector<HTMLElement>('#app'); if(!root)throw new Error('Missing app root'); const app=root;
let settings=parseSettings(null); try{settings=parseSettings(localStorage.getItem('wmi-settings-v1'));}catch{}
let disposeDrag: (()=>void)|undefined;
let roomOptions={mode:'UNKNOWN',zero:20}; let roomName=''; let roomCapacity=6; let page=readResume()?'join':'home'; let notice='';
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const btn=(label:string,to:string)=>`<button type="button" data-page="${to}">${label}<span aria-hidden="true">›</span></button>`;
function render(){
 disposeDrag?.();disposeDrag=undefined;
 const header=`<header><div class="brand">WHO MOVED IT? <small> / 碟仙：誰在動？</small></div><button type="button" id="safe" class="quiet">安全模式 F8</button></header>`;
 const foot=`<footer>開發版本 0.1 · PHASE 09 <span>P2P 房間測試 · 尚未開放正式對局</span></footer>`;
 let body='';
 if(page==='home') body=`<section class="hero"><div class="art" aria-hidden="true"><div class="ring"></div><div class="sigil">↑</div><i class="candle c1"></i><i class="candle c2"></i></div><div class="intro"><p class="eyebrow">A SOCIAL DEDUCTION RITUAL</p><h1>碟仙<span>誰在動？</span></h1><p class="tagline">所有人都說自己沒有動。<br>那麼，究竟是誰？</p><nav>${btn('建立房間','create')}${btn('加入房間','join')}${btn('單人測試','practice')}${btn('遊戲設定','settings')}${btn('玩法說明','help')}</nav><p class="muted">4–6 人 · 秘密操控 · 真相揭露</p></div></section>`;
 else {let title='';let content='';
 if(page==='create'){title='建立房間';content=`<p class="hint">建立 P2P 測試房間。操盤模式用於權威同步測試；語音尚未開放。</p><form id="room"><label>玩家名稱<input name="name" required value="${esc(settings.name)}"></label><label>操盤模式<select name="mode"><option value="UNKNOWN">未知模式</option><option value="CLASSIC">經典模式</option><option value="SPIRIT">純靈異測試（已知零操盤者）</option></select></label><label id="zero-label">零操盤者機率 <output id="zero-value">20%</output><input name="zero" type="range" min="0" max="50" value="20" step="5"></label><div id="distribution" class="hint"></div><label class="inline"><input type="checkbox" name="voice" checked> 預定啟用語音（尚未實作）</label><button class="primary" type="submit">開啟房間</button></form><div id="lobby" aria-live="polite"></div>`;}
 if(page==='join'){title='加入房間';content='<div id="guest-room"></div>';}
 if(page==='host-room'){title='房主邀請管理';content='<div id="host-room"></div>';}
 if(page==='practice'){title='單人測試';content=`<p class="hint">選擇碟子操作測試，或驗證既有遊戲核心。</p><button class="primary" data-page="drag">碟子操作測試 ›</button><br><br><button class="primary" data-page="peer">WebRTC P2P 連線測試 ›</button><br><br><button id="core-test" class="primary">執行本機核心測試</button><div id="core-result" class="hint" role="status">尚未執行</div>`;}
 if(page==='peer'){title='WebRTC P2P 連線測試';content='<div id="peer-mount"></div>';}
 if(page==='drag'){title='碟子操作測試';content='<div id="drag-mount"></div>';}
 if(page==='settings'){title='遊戲設定';content=`<form id="settings"><label>玩家名稱<input name="name" required value="${esc(settings.name)}"></label><label>恐怖程度<select name="horror">${['休閒','神秘','靈異','極恐'].map((s,i)=>`<option value="${i}" ${i===settings.horror?'selected':''}>${s}</option>`).join('')}</select></label><label>音效音量 <output id="vol">${settings.volume}%</output><input name="volume" type="range" min="0" max="100" value="${settings.volume}"></label><p class="hint">設定保存於本機；恐怖效果及音效尚未實作。</p><button class="primary" type="submit">儲存設定</button></form>`;}
 if(page==='help'){title='玩法說明';content=`<article><h3>秘密操控</h3><p>4～6 人遊玩。可能沒有操盤者，也可能有一至兩名。系統靈體亦可干擾。</p><h3>通靈問答</h3><p>按住滑鼠左鍵拖曳碟子。箭頭固定朝上，連續停留同一文字格1.5 秒才確認。無送仙選項。</p><h3>討論與公審</h3><p>每位在席玩家提問一次後，進入最多十分鐘討論。全員完成可提前投票。消失者可能被驅逐或成為遊魂，結果保密。</p><h3>真相揭露</h3><p>最終公審判定勝負，揭露身分與事件。部分平衡規則仍待實測。</p></article>`;}
 body=`<section class="subpage ${page==='drag'?'drag-page':''}"><button class="quiet back" data-page="home">← 返回主選單</button><p class="eyebrow">THE RITUAL / MENU</p><h2>${title}</h2>${content}</section>`; }
 app.innerHTML=header+`<div class="stage">${body}<p id="notice" role="status">${esc(notice)}</p></div>`+foot;
 app.dataset.safe=String(settings.horror===0); wire();
 const mount=app.querySelector<HTMLElement>('#drag-mount');if(mount)disposeDrag=mountSaucerTest(mount,settings.name); const peer=app.querySelector<HTMLElement>('#peer-mount');if(peer)disposeDrag=mountPeerTest(peer); const host=app.querySelector<HTMLElement>('#host-room');if(host)disposeDrag=mountRoom(host,'host',roomName,roomCapacity,roomOptions);const guest=app.querySelector<HTMLElement>('#guest-room');if(guest)disposeDrag=mountRoom(guest,'guest',settings.name);
}
function notify(s:string){notice=s;const e=app.querySelector('#notice');if(e)e.textContent=s;}
function save(){try{localStorage.setItem('wmi-settings-v1',JSON.stringify(settings));return true;}catch{return false;}}
function safe(){settings.horror=0;save();if(page==='settings'){const select=app.querySelector<HTMLSelectElement>('[name=horror]');if(select)select.value='0';}app.dataset.safe='true';notify('安全模式已啟用（目前僅儲存設定）。');}
function wire(){
 app.querySelectorAll<HTMLButtonElement>('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page!;notice='';render();app.querySelector<HTMLElement>('h2, h1')?.scrollIntoView({block:'nearest'});});
 app.querySelector<HTMLButtonElement>('#safe')!.onclick=safe;
 const sf=app.querySelector<HTMLFormElement>('#settings');if(sf){sf.oninput=()=>{app.querySelector('#vol')!.textContent=new FormData(sf).get('volume')+'%';};sf.onsubmit=e=>{e.preventDefault();try{const d=new FormData(sf);settings={name:validateName(String(d.get('name'))),horror:Number(d.get('horror')),volume:Number(d.get('volume'))};app.dataset.safe=String(settings.horror===0);notify(save()?'設定已儲存。':'設定已套用，但瀏覽器禁止本機儲存。');}catch(err){notify((err as Error).message);}};}
 const rf=app.querySelector<HTMLFormElement>('#room');if(rf){const refresh=()=>{const d=new FormData(rf),mode=String(d.get('mode')),n=6,z=Number(d.get('zero'));app.querySelector<HTMLElement>('#zero-label')!.hidden=mode!=='UNKNOWN';app.querySelector('#zero-value')!.textContent=z+'%';app.querySelector('#distribution')!.textContent='4～6 人，依開局人數分配操盤者';app.querySelector('#lobby')!.textContent='';};rf.oninput=refresh;refresh();rf.onsubmit=e=>{e.preventDefault();try{const d=new FormData(rf),name=validateName(String(d.get('name'))),n=6;roomName=name;roomCapacity=n;roomOptions={mode:String(d.get('mode')),zero:Number(d.get('zero'))};page='host-room';render();}catch(err){notify((err as Error).message);}};}
 const test=app.querySelector<HTMLButtonElement>('#core-test');if(test)test.onclick=()=>{const out=app.querySelector('#core-result')!;try{const g=new GameCore();for(let i=0;i<4;i++)g.addPlayer('demo'+i,'測試玩家'+(i+1));g.start({mode:'UNKNOWN',manipulatorWeights:[1,0],maxRounds:1,sacrificeProbability:.5});const s=g.publicView();out.textContent=`核心測試成功：${s.players.length} 名虛擬玩家，階段 ${s.phase}，第 ${s.round} 輪。此為固定零操盤者測試。`;}catch(err){out.textContent='核心測試失敗：'+(err as Error).message;}};
}
window.addEventListener('keydown',e=>{if(e.key==='F8'){e.preventDefault();safe();}});render();
