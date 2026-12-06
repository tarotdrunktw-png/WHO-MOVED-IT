import {TrainingSession} from '../../../packages/game-host/src/training';
import {mountNetworkBoard} from './network-board';
import {mountSpiritProfile,spiritProfileBriefing} from './spirit-profile-ui';
export function mountSpiritTraining(root:HTMLElement){
 const session=new TrainingSession();let raf=0,revision=-1,disposed=false;
 const intro=document.createElement('p');intro.textContent='引導式單人對局：已知沒有真人操盤者。三名練習玩家依序提問、跟隨你的公審選擇。碟子以加速的虛擬時鐘操作，正式遊戲仍須停留 1.5 秒。';
 const status=document.createElement('p'),controls=document.createElement('div'),error=document.createElement('p'),panel=document.createElement('div'),history=document.createElement('div');status.setAttribute('role','status');root.append(intro,status,controls,error,history,panel);
 const profile=mountSpiritProfile(panel);const board=mountNetworkBoard(panel,()=> 'offline-training',()=>{},false,()=>[],bank=>act(()=>session.page(bank)));
 function act(fn:()=>void){try{fn();error.textContent='';render();}catch(e){error.textContent=String(e);}}
 function button(label:string,fn:()=>void){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>act(fn);controls.append(b);return b;}
 function render(){const v=session.view,s=v.publicState;if(v.revision===revision)return;revision=v.revision;profile.update(v);board?.update(s,s.phase==='ANSWER');status.textContent=`第 ${s.round} 輪 · ${({'QUESTION':'提問','ANSWER':'回答','DISCUSSION':'討論','VOTE':'公審','FINAL_JUDGEMENT':'最終公審','RESULT':'結算'} as Record<string,string>)[s.phase]??s.phase}`;controls.replaceChildren();history.replaceChildren();for(const h of s.history){const p=document.createElement('p');p.textContent=`${s.players.find(x=>x.id===h.playerId)?.name??'玩家'}：${h.question} → ${h.answer.join('、')||'無回答'}`;history.append(p);}
 if(s.phase==='QUESTION'){if(s.questionerId==='student'){const input=document.createElement('input');input.maxLength=300;input.placeholder='例如：你怎麼死的？';input.setAttribute('aria-label','你的提問');controls.append(input);button('送出問題',()=>session.question(input.value));}else button('讓練習玩家提問',()=>session.botQuestion());}
 else if(s.phase==='ANSWER'){const p=document.createElement('p');p.textContent=`問題：${s.currentQuestion} · ${s.answer.join('、')||'等待回答'}`;controls.append(p);}
 else if(s.phase==='DISCUSSION'){const p=document.createElement('p');p.textContent='查看問答和解鎖線索，選擇是否送仙或進入最終判定。';controls.append(p);button('完成討論',()=>session.ready());}
 else if(s.phase==='VOTE'||s.phase==='FINAL_JUDGEMENT'){button(s.phase==='VOTE'?'不放逐':'無操盤者',()=>session.vote([]));for(const p of s.players.filter(x=>x.id!=='student'&&x.status==='ACTIVE'))button(`指認 ${p.name}`,()=>session.vote([p.id]));if(!s.ritual?.attempted)button('送仙儀式（練習全員同意）',()=>session.vote([],true));}
 else if(s.phase==='RESULT'){const p=document.createElement('p');p.textContent=s.outcome==='SEEKERS_WIN'?'通靈者勝利！':'本次練習未獲勝：'+s.outcome;controls.append(p);const full=spiritProfileBriefing(v);if(full)controls.append(full);button('重新練習',()=>{cleanup();root.replaceChildren();restart=mountSpiritTraining(root);});}}
 let restart:(()=>void)|undefined;function loop(){if(disposed)return;const r=session.step(8);render();if(r)board?.snapshot(r.frame);raf=requestAnimationFrame(loop);}function cleanup(){disposed=true;cancelAnimationFrame(raf);profile.dispose();board?.dispose();}render();raf=requestAnimationFrame(loop);return()=>{cleanup();restart?.();};
}
