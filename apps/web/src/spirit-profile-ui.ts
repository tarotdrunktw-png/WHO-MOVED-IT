import {storyChapters,storyEnding} from '../../../packages/spirit-ai/src/narrative';
import {CLUE_FIELDS} from '../../../packages/spirit-ai/src/discovery';
import type {AuthorityView} from '../../../packages/game-host/src/worker-runtime';
/** Render text only; a remote room must never inject HTML. */
export function spiritProfileBriefing(v:AuthorityView){
 const p=v.spiritBriefing;
 if(!p||!(v.privateState?.faction==='MANIPULATOR'||v.publicState.phase==='RESULT'))return undefined;
 const section=document.createElement('section');section.className='spirit-profile-full';
 const h=document.createElement('h4');h.textContent=v.publicState.phase==='RESULT'?'本局靈體人物檔案（揭曉）':'秘密扮演資料 · 請勿公開畫面';section.append(h);
 const fields=[['姓名',p.name],['性別、年齡',`${p.gender} · ${p.age} 歲`],['死亡年份',`${p.year} 年`],['職業',p.job],['地點',p.place],['死亡原因',p.death],['死亡地點',p.deathPlace],['重要物品',p.object],['重要人物',p.relation],['已知家人',p.family],['生前感情狀態',p.relationship],['喜歡的食物',p.favoriteFood],['休閒興趣',p.pastime],['喜歡的動物',p.favoriteAnimal],['喜好',p.like],['喜愛顏色',p.color],['恐懼',p.fear],['執念',p.wish],['生前事件',p.event],['人格',p.personality?.name],['個性',p.personality?.traits],['說話方式',p.personality?.voice],['偏好用詞',p.personality?.words?.join('、')],['語氣範例',p.personality?.example],['誠實傾向',p.personality?.honesty]];
 appendFields(section,fields);if(v.publicState.phase==='RESULT'){const ending=document.createElement('p');ending.className='story-ending';ending.textContent=storyEnding(p,v.publicState.outcome);section.append(ending);}return section;
}
function appendFields(parent:HTMLElement,fields:readonly (readonly [string,unknown] | readonly unknown[])[]){
 const dl=document.createElement('dl');for(const [label,value] of fields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=String(label);dd.textContent=typeof value==='string'?value:'—';dl.append(dt,dd);}parent.append(dl);
}
/** One local modal per mounted game; never occupies the Q&A panel's layout. */
export function mountSpiritProfile(parent:HTMLElement,dialogHost:HTMLElement=parent,onInitialClose:()=>void=()=>{}){
 const button=document.createElement('button');button.type='button';button.className='spirit-profile-open';button.textContent='查看靈體資訊';button.hidden=true;button.setAttribute('aria-haspopup','dialog');parent.append(button);
 const root=document.createElement('dialog');root.className='spirit-profile spirit-profile-dialog';root.setAttribute('aria-label','靈體調查檔案');
 const header=document.createElement('header');header.className='spirit-profile-header';const title=document.createElement('h2');title.textContent='靈體調查檔案';const close=document.createElement('button');close.type='button';close.textContent='關閉';close.className='spirit-profile-close';header.append(title,close);
 const body=document.createElement('div');body.className='spirit-profile-body';root.append(header,body);dialogHost.append(root);
 let signature='',shown=false,available=false,needsIntro=false,awaiting=false;
 const open=()=>{if(available&&!button.disabled&&!root.open){root.showModal();shown=true;close.focus();}};
 button.onclick=open;const userClose=()=>{if(!root.open)return;root.close();if(needsIntro&&!awaiting){awaiting=true;onInitialClose();}};close.onclick=userClose;root.addEventListener('cancel',e=>{if(needsIntro){e.preventDefault();userClose();}});
 root.addEventListener('close',()=>{if(available&&!button.hidden)button.focus();});
 function reset(){available=false;button.hidden=true;if(root.open)root.close();signature='';shown=false;needsIntro=false;awaiting=false;body.replaceChildren();}
 return {update(v?:AuthorityView,localPaused=false){const c=v?.spiritClues;const full=v?.spiritBriefing;if(!c||!v||v.publicState.phase==='RESULT'){reset();return;}
 available=true;needsIntro=v.intro?.stage==='profile';const paused=!!(localPaused||v.reconnect||v.departure||v.briefingUntil);if(!needsIntro||paused)awaiting=false;button.hidden=false;button.disabled=paused||awaiting||!!v.spontaneous||!!v.intro&&!needsIntro;if((paused||v.spontaneous||v.intro&&!needsIntro)&&root.open)root.close();const discoveries=v.spiritDiscoveries??[];button.textContent=`查看靈體資訊 · ${discoveries.length}/${CLUE_FIELDS.length}`;
 const key=JSON.stringify([c,full,v.privateState?.faction,discoveries]);if(signature!==key){signature=key;const scroll=body.scrollTop;body.replaceChildren();
 const intro=document.createElement('p');intro.textContent='公開線索 · 所有人相同。可依線索提問，注意回答是否符合人物設定。';body.append(intro);appendFields(body,[['推定性別',c.gender],['推定年齡',c.ageBand],['年代',c.era],['性格線索',c.traits],['語氣',c.voice],['生前線索',c.clue]]);
 const progress=document.createElement('section');progress.className='spirit-discoveries';const heading=document.createElement('h4');heading.textContent=`已解鎖線索 ${discoveries.length}/${CLUE_FIELDS.length}`;const bar=document.createElement('progress');bar.max=CLUE_FIELDS.length;bar.value=discoveries.length;bar.setAttribute('aria-label','靈體線索解鎖進度');const help=document.createElement('p');help.textContent='提出明確的開放問題，碟仙正式回答且符合人物資料後，線索會公開解鎖。猜測式是非題、矛盾答案或未完成回答不算。';progress.append(heading,bar,help);const known=new Map(discoveries.map(d=>[d.key,d.value]));appendFields(progress,CLUE_FIELDS.map(([key,label])=>[label,known.get(key)??'尚未解鎖']));body.append(progress);const story=document.createElement('section');story.className='story-chapters';const sh=document.createElement('h4');sh.textContent='記憶殘章';story.append(sh);for(const chapter of storyChapters(discoveries)){const heading=document.createElement('h5');heading.textContent=chapter.title+(chapter.unlocked?' · 已拼合':' · 未解鎖');const line=document.createElement('p');line.textContent=chapter.unlocked?chapter.text:chapter.text+' 建議分開提問：'+chapter.prompt;story.append(heading,line);}body.append(story);
 const privateInfo=spiritProfileBriefing(v);if(privateInfo)body.append(privateInfo);body.scrollTop=scroll;
 }
 // Wait for the existing secret-role briefing; only auto-open once per match.
 // A reconnect or later state update must not repeatedly interrupt the player.
 if((!shown||needsIntro)&&!paused&&!awaiting&&!v.spontaneous&&(!v.intro||needsIntro)){open();}
 },retryIntro(){awaiting=false;},dispose(){reset();root.remove();button.remove();}};
}
