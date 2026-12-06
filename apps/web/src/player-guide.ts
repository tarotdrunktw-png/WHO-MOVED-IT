import {mountSpiritTraining} from './spirit-training';
import { mountSaucerTest } from './saucer-test';
import { GAME } from '../../../packages/shared-protocol/src/constants';

const sections = [
 ['基本規則','4～6 名玩家建立或加入房間，所有人準備後開始。公開房間可從列表加入；私人房間使用區分大小寫的 8 碼邀請碼。經典模式一定有操盤者，未知模式可能沒有，純靈異模式為已知零操盤者的測試模式。'],
 ['秘密身分','通靈者要辨認仍在場的操盤者，操盤者要隱藏身分並誤導公審。4～5 人最多一名操盤者，6 人最多兩名。若沒有在場的操盤者，系統會接管回答。所有模式都會顯示相同格式的靈體調查檔案。操盤者另有秘密扮演資料，可隨時展開，請勿公開畫面。多人開局時，先閱讀並關閉靈體資料，再確認私人秘密任務；所有在場玩家都確認後才開始提問。公開檔案會隨問答逐步解鎖：提出明確的開放問題，得到符合人物真實資料的完整回答後，所有玩家都能看到新線索。這不代表靈體一定由真人或系統操控。'],
 ['碟子操作',`只有具備操盤權限的玩家能在回答階段拖曳碟子。電腦使用滑鼠左鍵，手機使用單指。紅色箭頭尖端連續停留同一格 ${GAME.dwellMs/1000} 秒才會確認；放開後仍可計時，離開格子才能再次選取。所有存活玩家的虛擬手指自動接觸碟子，普通玩家不必一直按住滑鼠或螢幕。`],
 ['通靈問答','每輪由在場玩家依序提問，一次一個問題。將碟子箭頭停在盤上的分類名稱或第1～3頁切換，每類最多三頁，每頁固定 6 × 8 動態格；不提供外部詞庫預覽或切頁；空格不可選，重述撤銷上一個詞，止語結束本次回答。分類切換會重置當前停留計時；所有玩家同步看到同一頁。追問可引用先前回答，例如「為什麼？」；建議先問姓名、職業、死因等開放問題，再核對已解鎖線索。猜測式是非題不會直接解鎖資料。提問階段可能無預警出現10秒突發靈語：所有人暫停輸入，操盤者可秘密移動碟子，若無操盤者則由系統自行說話。即使提前止語，仍等10秒期限結束；已確認的內容以「...」收尾，保留在紀錄中，不消耗提問次數或解鎖線索。每輪可在正常回答階段點一次專注感應，自動觀察最多5秒，可能取得兩個可疑座位或無結果。收到新的明確私人感知時，畫面中央以黑字顯示5秒，再於2秒內淡出；只有本人可見，不阻擋操作。點「秘密感知」可開啟個人歷史紀錄，點「秘密任務」可重閱任務。私人手指顫動及感應可能誤判；系統靈體也能產生類似線索。感知長期反覆指向同一座位，比單次異常更值得調查；如果線索一直分散，也可以考慮純系統靈體的可能性，但兩者都不能作為單一決定性證據。操盤者的秘密任務可能是指定詞、兩次正常回答、突發靈語或存活至結算，只作額外成就，不改變陣營勝負。操盤者可在回答階段使用隱匿施力（每局2次）、力量誤導（每局1次）、平息疲勞（每輪1次）、假性靈動（每局1次，本題尚未移動前啟用，整題交給系統，真人不可拖曳）。觀察詞語、玩家說法及行為；不應把回答視為真實占卜。'],
 ['討論與公審',`每輪提問結束後進入最多 ${GAME.discussionMs/60000} 分鐘討論，全員完成可提前開始秘密投票。一般公審可選一名玩家、不放逐或送仙；過半數的相同選擇才會通過普通放逐。被選中的玩家可能遭驅逐或獻祭，其他玩家當下只知道其已消失。討論時過半數同意可測試一名玩家離手10秒，每輪一次；暫時移除該玩家手指及操盤權限，測試不記入問答，也不因沒有移動而證明其有罪。調查面板可記錄私人筆記及公開證詞矛盾。討論時每輪最多自願公開兩筆有效感知；秘密感知視窗整合感知與有效離手測試，顯示綜合證據傾向，不能當成真實身分。結算才揭曉實際操盤紀錄。`],
 ['送仙儀式','所有模式都有相同選項。全體在場玩家同意才會實際執行，每輪最多一次。儀式可能成功、失敗或失控；失敗後重新公審，不能用失敗直接判定有操盤者。挑釁、安撫及玩家消失可能改變氣氛；實際怨念數值不公開。靈體也會依每位玩家的歷次提問累積信任與敵意；友善協助可能改善關係，反覆辱罵則可能使回答變得戒備。靈體的人格、已知線索、關係、先前公審及遺願會影響送仙意願；仍須全體同意，不能繞過原本的陣營規則。所有模式都使用相同判定架構，氣氛及語氣不能證明是否有真人操盤者。'],
 ['勝利條件','4 人通常兩輪，5～6 人通常三輪。最終公審需正確選出全部仍在場的操盤者，若判斷無人操盤則選無操盤者；正確為通靈者勝利。最終公審若首次未過半，提供一次重新表決機會（所有模式相同，不代表零操盤者）。個人評價與陣營結果分開，依問答參與、有效調查或操盤、合作或存活及最終判定或秘密任務計分。猜錯且曾有操盤者則操盤者勝利，否則全員敗北。成功送仙也是通靈者勝利；儀式失控可能讓靈體勝利。經典模式普通公審清除所有操盤者時亦可提前勝利。'],
 ['單人練習','按下「開始碟子練習」，移動碟子使箭頭對準文字，等進度條完成。練習版使用正式多人分類詞庫，可用碟子選取17類與每類最多三頁，並練習重述與止語。也可開始完整 AI 對局教學，從提問、線索解鎖、討論到公審；練習玩家跟隨你的選擇。另可進入操盤者實作教學，實際操作四項技能及碟子，三種練習均不建立網路房間。'],
 ['連線問題','跨網路請啟用公共 STUN。無法直接 P2P 連線時可在遊戲設定填入服務商提供的 TURN 資料。手機切換背景或鎖屏可能使網路暫停。等待大廳支援房主自動轉讓；若建立房間時另啟用實驗接管，對局可嘗試從雲端已確認的備援恢復。轉讓後原房主仍須回到原席位，若在線人數不足四人，依原有規則可能全員滅絕。正式對局請勿主動關閉網頁。遊戲中查閱本說明不會暫停倒數。'],
] as const;
export function mountPlayerGuide(dialog: HTMLDialogElement) {
 let index=0, cleanup:(()=>void)|undefined;
 dialog.className='player-guide';
 const heading=document.createElement('h2');heading.id='guide-title';heading.textContent='遊玩說明與新手教學';dialog.setAttribute('aria-labelledby',heading.id);
 const close=document.createElement('button');close.type='button';close.textContent='關閉說明';close.className='quiet';close.onclick=()=>dialog.close();
 const nav=document.createElement('div');nav.className='guide-nav';nav.setAttribute('aria-label','教學章節');
 const body=document.createElement('section');body.className='guide-body';const controls=document.createElement('div');controls.className='guide-controls';
 const prev=document.createElement('button'),next=document.createElement('button');prev.type=next.type='button';prev.textContent='上一章';next.textContent='下一章';
 const progress=document.createElement('span');progress.setAttribute('aria-live','polite');controls.append(prev,progress,next);
 const links=sections.map(([title],i)=>{const b=document.createElement('button');b.type='button';b.textContent=`${i+1}. ${title}`;b.onclick=()=>show(i);nav.append(b);return b;});
 function show(i:number){cleanup?.();cleanup=undefined;index=i;body.replaceChildren();const h=document.createElement('h3');h.textContent=sections[i][0];const p=document.createElement('p');p.textContent=sections[i][1];body.append(h,p);links.forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});progress.textContent=`${i+1} / ${sections.length}`;prev.disabled=i===0;next.disabled=i===sections.length-1;
 if(i===7){const b=document.createElement('button');b.type='button';b.textContent='開始碟子練習';b.onclick=()=>{b.disabled=true;const mount=document.createElement('div');body.append(mount);try{cleanup=mountSaucerTest(mount,'練習玩家');}catch{mount.textContent='此瀏覽器無法啟動畫布練習。';b.disabled=false;}};const t=document.createElement('button');t.type='button';t.textContent='開始完整 AI 對局教學';t.onclick=()=>{b.disabled=t.disabled=true;const mount=document.createElement('div');body.append(mount);cleanup=mountSpiritTraining(mount);};const m=document.createElement('button');m.type='button';m.textContent='開始操盤者實作教學';m.onclick=()=>{b.disabled=t.disabled=m.disabled=true;const mount=document.createElement('div');body.append(mount);cleanup=mountSpiritTraining(mount,true);};b.addEventListener('click',()=>{t.disabled=m.disabled=true;});t.addEventListener('click',()=>{m.disabled=true;});body.append(b,t,m);}}
 prev.onclick=()=>show(index-1);next.onclick=()=>show(index+1);dialog.append(heading,close,nav,body,controls);show(0);
 dialog.addEventListener('close',()=>{cleanup?.();cleanup=undefined;show(index);});
 return {open(start=0){show(start);if(!dialog.open)dialog.showModal();},dispose(){cleanup?.();cleanup=undefined;if(dialog.open)dialog.close();}};
}
