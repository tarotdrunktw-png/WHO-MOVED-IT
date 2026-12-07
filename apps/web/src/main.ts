import {BETA_VERSION,mountBetaCenter} from './beta-release';
import {qaLog,installQACapture,mountQACenter} from './qa-center';
import {mountArchive} from './player-archive';
import {ART,artPath} from './art-paths';
import {setHorrorGlobal,subscribeHorror} from './horror-preferences';
import {mountSpiritTraining} from './spirit-training';
import {mountPlayerGuide} from './player-guide';
import {setTurnServer,hasTurnServer} from '../../../packages/network-webrtc/src/ice-config';
import {readResume} from './room-ui-short';
import { mountRoom } from './room-ui';
import { mountPeerTest } from './peer-test';
import { mountSaucerTest } from './saucer-test';
import './style.css';
import { GameCore } from '../../../packages/game-core/src/index';
import { parseSettings, validateName, weights } from '../../../packages/ui/src/settings';
const root=document.querySelector<HTMLElement>('#app'); if(!root)throw new Error('Missing app root'); const app=root;
let settings=parseSettings(null); try{settings=parseSettings(localStorage.getItem('wmi-settings-v1'));}catch{}
setHorrorGlobal(settings);subscribeHorror(p=>{settings.horror=p.level;settings.volume=p.master;app.dataset.safe=String(p.level===0);});
let disposeDrag: (()=>void)|undefined;
let disposeGuide: (()=>void)|undefined;
let roomOptions={mode:'UNKNOWN',zero:20}; let roomName=''; let roomCapacity=6; let page=readResume()?'join':'home'; let notice='';
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const btn=(label:string,to:string)=>`<button type="button" data-page="${to}">${label}<span aria-hidden="true">›</span></button>`;
function render(){
 qaLog.record('page');
 disposeGuide?.();disposeGuide=undefined;disposeDrag?.();disposeDrag=undefined;
 const header=`<header><div class="brand">WHO MOVED IT? <small> / 碟仙：誰在動？</small></div><button type="button" id="open-guide" class="quiet">遊玩說明／教學</button><button type="button" id="open-beta" class="quiet">Beta 資訊／回報</button><button type="button" id="open-qa" class="quiet">測試診斷</button><button type="button" id="safe" class="quiet">安全模式 F8</button></header>`;
 const foot=`<footer>公開測試 ${BETA_VERSION} · PHASE 25 · PUBLIC BETA <span>多人通靈推理遊戲</span></footer>`;
 let body='';
 if(page==='home') body=`<section class="hero"><div class="art" aria-hidden="true"><img class="ritual-hero-art" src="${artPath(ART.hero)}" alt="" width="800" height="800"><div class="art-caption">THE RITUAL · 子夜請仙</div></div><div class="intro"><p class="eyebrow">A SOCIAL DEDUCTION RITUAL</p><h1>碟仙<span>誰在動？</span></h1><p class="tagline">所有人都說自己沒有動。<br>那麼，究竟是誰？</p><nav>${btn('建立房間','create')}${btn('加入房間','join')}${btn('單人練習','practice')}${btn('玩家紀錄與收藏','archive')}${btn('遊戲設定','settings')}${btn('玩法說明','help')}</nav><p class="muted ritual-meta"><span>4–6 人連線</span><span>秘密身分</span><span>心理推理</span></p></div></section>`;
 else {let title='';let content='';
 if(page==='create'){title='建立房間';content=`<p class="hint">公開 Beta：請使用暱稱，與信任的玩家遊玩。建立多人 P2P 房間；語音尚未開放。隱私與限制請見上方 Beta 資訊。</p><form id="room"><label>玩家名稱<input name="name" required value="${esc(settings.name)}"></label><label>操盤模式<select name="mode"><option value="UNKNOWN">未知模式</option><option value="CLASSIC">經典模式</option><option value="SPIRIT">純靈異模式（已知零操盤者）</option></select></label><label id="zero-label">零操盤者機率 <output id="zero-value">20%</output><input name="zero" type="range" min="0" max="50" value="20" step="5"></label><div id="distribution" class="hint"></div><label class="inline"><input type="checkbox" name="voice" checked> 預定啟用語音（尚未實作）</label><button class="primary" type="submit">開啟房間</button></form><div id="lobby" aria-live="polite"></div>`;}
 if(page==='archive'){title='玩家紀錄與收藏';content='<div id="archive-mount" class="player-archive"></div>';}
 if(page==='join'){title='加入房間';content='<p class="hint">公開 Beta：使用暱稱，請勿分享邀請碼或個人資料。隱私、已知限制及回報方式請見上方 Beta 資訊。</p><div id="guest-room"></div>';}
 if(page==='host-room'){title='房主邀請管理';content='<div id="host-room"></div>';}
 if(page==='practice'){title='單人練習';content=`<p class="hint">選擇完整 AI 對局教學、碟子練習或連線診斷。</p><button class="primary" data-page="training">完整 AI 對局教學 ›</button><br><br><button class="primary" data-page="training-manipulator">操盤者實作教學 ›</button><br><br><button class="primary" data-page="drag">碟子操作測試 ›</button><br><br><button class="primary" data-page="peer">WebRTC P2P 連線測試 ›</button><br><br><button id="core-test" class="primary">執行本機核心測試</button><div id="core-result" class="hint" role="status">尚未執行</div>`;}
 if(page==='peer'){title='WebRTC P2P 連線測試';content='<div id="peer-mount"></div>';}
 if(page==='training'||page==='training-manipulator'){title=page==='training'?'完整 AI 對局教學':'操盤者實作教學';content='<div id="training-mount"></div>';}
 if(page==='drag'){title='碟子操作測試';content='<div id="drag-mount"></div>';}
 if(page==='settings'){title='遊戲設定';content=`<form id="settings"><label>玩家名稱<input name="name" required value="${esc(settings.name)}"></label><label>恐怖程度<select name="horror">${['休閒','神秘','靈異','極恐'].map((s,i)=>`<option value="${i}" ${i===settings.horror?'selected':''}>${s}</option>`).join('')}</select></label><label>音效音量 <output id="vol">${settings.volume}%</output><input name="volume" type="range" min="0" max="100" value="${settings.volume}"></label><p class="hint">設定保存於本機；音效需在對局中點選啟用，環境音量、靈異音量及降低動態效果可於對局中調整。休閒等級關閉額外恐怖聲光。</p><button class="primary" type="submit">儲存設定</button></form><details class="turn-settings"><summary>進階連線設定（TURN）</summary><p class="hint">${hasTurnServer()?'本頁已設定 TURN。':'未設定 TURN。'} 使用服務商提供的短期憑證，不會存入本機儲存；重新整理後須重新設定。</p><form id="turn-form" autocomplete="off"><label>TURN URI<input name="url" placeholder="turns:relay.example.com:5349?transport=tcp"></label><label>帳號<input name="user" autocomplete="off"></label><label>短期憑證<input name="credential" type="password" autocomplete="off"></label><button type="submit">套用 TURN</button><button type="button" id="turn-clear">清除 TURN</button><p id="turn-status" role="status"></p></form></details>`;}
 if(page==='help'){title='遊玩說明';content='<p class="hint">從基本規則、秘密身分、實際拖曳到送仙儀式，逐章練習。</p><button type="button" id="guide-start" class="primary">開啟新手教學</button>'; }
 body=`<section class="subpage ${page==='drag'?'drag-page':''}"><button class="quiet back" data-page="home">← 返回主選單</button><p class="eyebrow">THE RITUAL / MENU</p><h2>${title}</h2>${content}</section>`; }
 app.innerHTML=header+`<div class="stage">${body}<p id="notice" role="status">${esc(notice)}</p></div>`+foot+'<dialog id="player-guide"></dialog><dialog id="qa-center"></dialog><dialog id="beta-center"></dialog>';
 const guide=mountPlayerGuide(app.querySelector<HTMLDialogElement>('#player-guide')!);disposeGuide=guide.dispose;app.querySelector<HTMLButtonElement>('#open-guide')!.onclick=()=>guide.open();const guideStart=app.querySelector<HTMLButtonElement>('#guide-start');if(guideStart)guideStart.onclick=()=>guide.open();
 const qa=mountQACenter(app.querySelector<HTMLDialogElement>('#qa-center')!);app.querySelector<HTMLButtonElement>('#open-qa')!.onclick=()=>qa.open();
 const beta=mountBetaCenter(app.querySelector<HTMLDialogElement>('#beta-center')!,()=>qaLog.report());app.querySelector<HTMLButtonElement>('#open-beta')!.onclick=()=>beta.open();
 app.dataset.safe=String(settings.horror===0); wire();
 const archive=app.querySelector<HTMLElement>('#archive-mount');if(archive)mountArchive(archive);const training=app.querySelector<HTMLElement>('#training-mount');if(training)disposeDrag=mountSpiritTraining(training,page==='training-manipulator');const mount=app.querySelector<HTMLElement>('#drag-mount');if(mount)disposeDrag=mountSaucerTest(mount,settings.name); const peer=app.querySelector<HTMLElement>('#peer-mount');if(peer)disposeDrag=mountPeerTest(peer); const host=app.querySelector<HTMLElement>('#host-room');if(host)disposeDrag=mountRoom(host,'host',roomName,roomCapacity,roomOptions);const guest=app.querySelector<HTMLElement>('#guest-room');if(guest)disposeDrag=mountRoom(guest,'guest',settings.name);
}
function notify(s:string){notice=s;const e=app.querySelector('#notice');if(e)e.textContent=s;}
function save(){setHorrorGlobal(settings);try{localStorage.setItem('wmi-settings-v1',JSON.stringify(settings));return true;}catch{return false;}}
function safe(){settings.horror=0;save();if(page==='settings'){const select=app.querySelector<HTMLSelectElement>('[name=horror]');if(select)select.value='0';}app.dataset.safe='true';notify('安全模式已啟用，額外恐怖聲光已關閉。');}
function wire(){
 app.querySelectorAll<HTMLButtonElement>('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page!;notice='';render();app.querySelector<HTMLElement>('h2, h1')?.scrollIntoView({block:'nearest'});});
 app.querySelector<HTMLButtonElement>('#safe')!.onclick=safe;
 const tf=app.querySelector<HTMLFormElement>('#turn-form');if(tf){const status=app.querySelector<HTMLElement>('#turn-status')!;tf.onsubmit=e=>{e.preventDefault();try{const d=new FormData(tf);setTurnServer(String(d.get('url')??''),String(d.get('user')??''),String(d.get('credential')??''));tf.reset();status.textContent=hasTurnServer()?'已套用於後續新連線。':'已清除。';}catch(err){status.textContent=(err as Error).message;}};app.querySelector<HTMLButtonElement>('#turn-clear')!.onclick=()=>{setTurnServer('','','');tf.reset();status.textContent='已清除。';};}
 const sf=app.querySelector<HTMLFormElement>('#settings');if(sf){sf.oninput=()=>{app.querySelector('#vol')!.textContent=new FormData(sf).get('volume')+'%';};sf.onsubmit=e=>{e.preventDefault();try{const d=new FormData(sf);settings={name:validateName(String(d.get('name'))),horror:Number(d.get('horror')),volume:Number(d.get('volume'))};app.dataset.safe=String(settings.horror===0);notify(save()?'設定已儲存。':'設定已套用，但瀏覽器禁止本機儲存。');}catch(err){notify((err as Error).message);}};}
 const rf=app.querySelector<HTMLFormElement>('#room');if(rf){const refresh=()=>{const d=new FormData(rf),mode=String(d.get('mode')),n=6,z=Number(d.get('zero'));app.querySelector<HTMLElement>('#zero-label')!.hidden=mode!=='UNKNOWN';app.querySelector('#zero-value')!.textContent=z+'%';app.querySelector('#distribution')!.textContent='4～6 人，依開局人數分配操盤者';app.querySelector('#lobby')!.textContent='';};rf.oninput=refresh;refresh();rf.onsubmit=e=>{e.preventDefault();try{const d=new FormData(rf),name=validateName(String(d.get('name'))),n=6;roomName=name;roomCapacity=n;roomOptions={mode:String(d.get('mode')),zero:Number(d.get('zero'))};page='host-room';render();}catch(err){notify((err as Error).message);}};}
 const test=app.querySelector<HTMLButtonElement>('#core-test');if(test)test.onclick=()=>{const out=app.querySelector('#core-result')!;try{const g=new GameCore();for(let i=0;i<4;i++)g.addPlayer('demo'+i,'測試玩家'+(i+1));g.start({mode:'UNKNOWN',manipulatorWeights:[1,0],maxRounds:1,sacrificeProbability:.5});const s=g.publicView();out.textContent=`核心測試成功：${s.players.length} 名虛擬玩家，階段 ${s.phase}，第 ${s.round} 輪。此為固定零操盤者測試。`;}catch(err){out.textContent='核心測試失敗：'+(err as Error).message;}};
}
installQACapture();window.addEventListener('keydown',e=>{if(e.key==='F8'){e.preventDefault();safe();}});render();
