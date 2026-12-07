import {HORROR_CATALOG,validHorrorCue,copyHorrorCue,horrorPan,type HorrorCue,type HorrorAtmosphere} from '../../../packages/shared-protocol/src/horror';
import type {SaucerFrame} from '../../../packages/physics/src/network-saucer';
import {HorrorAudio} from './horror-audio';
import {horrorPreferences,setHorrorMix,setHorrorControls,subscribeHorror} from './horror-preferences';
/** Historical deterministic AB API, retained for older test/integration imports. Live rooms now use authority-issued cues exclusively. */
export type HorrorEvent={id:string;kind:'shadow'|'candle'|'cold'|'whisper';scope:'shared'|'private';text:string};
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
const shared=[['candle','燭光忽然暗了下來。'],['cold','四周的空氣似乎變冷了。']] as const;
const personal=[['shadow','你似乎看見桌邊掠過一道影子。'],['whisper','你感覺有人在身後低語。']] as const;
export function eventFor(room:string,round:number,completed:number,player:string):HorrorEvent|undefined{
 if(!Number.isInteger(completed)||completed<1||!Number.isInteger(round)||round<1)return;
 const key=`${room}:${completed}`,n=hash(key+'shared');
 if(n%100<28){const [kind,text]=shared[(n>>>8)%shared.length];return {id:key,kind,scope:'shared',text};}
 const p=hash(key+':'+player+':private');if(p%100<25){const [kind,text]=personal[(p>>>8)%personal.length];return {id:key,kind,scope:'private',text};}
}
export type HorrorPresentation={room:string;round:number;completed:number;active:boolean;paused:boolean;hostTime:number;atmosphere?:HorrorAtmosphere;event?:unknown;seat:number;count:number};
type AudioEngine=Pick<HorrorAudio,'on'|'enable'|'disable'|'setMix'|'motion'|'play'|'stopCue'|'dispose'>;
/** Cosmetic only: no game commands or board coordinate changes. */
export function mountHorror(parent:HTMLElement,audio:AudioEngine=new HorrorAudio()){
 const section=document.createElement('section');section.className='horror-ambient';section.hidden=true;
 const toggle=document.createElement('button');toggle.type='button';toggle.className='horror-toggle';
 const sound=document.createElement('button');sound.type='button';sound.className='horror-sound';sound.textContent='啟用音效';
 const status=document.createElement('p');status.className='horror-status';status.setAttribute('role','status');
 const audioStatus=document.createElement('p');audioStatus.className='horror-audio-status';audioStatus.setAttribute('role','status');
 const options=document.createElement('details');options.className='horror-controls';const summary=document.createElement('summary');summary.textContent='聲音與特效設定';options.append(summary);
 const fields=document.createElement('div');fields.className='horror-fields';options.append(fields);
 const levelLabel=document.createElement('label');levelLabel.textContent='恐怖特效強度';const level=document.createElement('select');level.setAttribute('aria-label','恐怖特效強度');for(const [i,name] of ['安全／關閉','神秘','靈異','極恐'].entries()){const o=document.createElement('option');o.value=String(i);o.textContent=name;level.append(o);}levelLabel.append(level);fields.append(levelLabel);
 function range(title:string,change:(n:number)=>void){const label=document.createElement('label'),caption=document.createElement('span'),slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.setAttribute('aria-label',title);label.append(caption,slider);fields.append(label);slider.oninput=()=>change(Number(slider.value));return {slider,caption,title};}
 let prefs=horrorPreferences();
 const master=range('主音量',n=>setHorrorControls(prefs.level,n)),ambient=range('環境音量',n=>setHorrorMix({ambient:n})),effects=range('靈異音量',n=>setHorrorMix({events:n}));
 const reducedLabel=document.createElement('label');reducedLabel.className='horror-reduced';const reduced=document.createElement('input');reduced.type='checkbox';reduced.setAttribute('aria-label','降低動態特效');const reducedText=document.createElement('span');reducedText.textContent='降低動態特效';reducedLabel.append(reduced,reducedText);fields.append(reducedLabel);reduced.onchange=()=>setHorrorMix({reduced:reduced.checked});level.onchange=()=>setHorrorControls(Number(level.value),prefs.master);
 const explanation=document.createElement('p');explanation.className='horror-help';explanation.textContent='音效需點選啟用（本機生成）。異常聲光不代表操盤者身分；設定只影響自己。F8 可關閉額外恐怖聲光。';options.append(explanation);
 const veil=document.createElement('div');veil.className='horror-veil';veil.setAttribute('aria-hidden','true');veil.hidden=true;
 const shade=document.createElement('div');shade.className='horror-shade';const figure=document.createElement('div');figure.className='horror-figure';const wickA=document.createElement('div'),wickB=document.createElement('div');wickA.className='horror-wick horror-wick-left';wickB.className='horror-wick horror-wick-right';veil.append(shade,figure,wickA,wickB);
 section.append(toggle,sound,options,status,audioStatus,veil);parent.append(section);
 let enabled=true,disposed=false,pending=false,timer:ReturnType<typeof setTimeout>|undefined,current:HorrorPresentation|undefined,shown:HorrorCue|undefined,room='',completed=0,ended=false;
 const seen=new Set<string>();
 const remember=(id:string)=>{seen.add(id);if(seen.size>128)seen.delete(seen.values().next().value!);};
 const visible=()=>!globalThis.document?.hidden;
 const allowed=()=>!!current&&!current.paused&&visible()&&enabled&&prefs.level>0;
 const regular=()=>!!current?.active;
 function safeAudio(fn:()=>void){try{fn();}catch{try{audio.disable();}catch{}audioStatus.textContent='音效暫停：瀏覽器音效裝置異常，可重新啟用。';}}
 function clearCue(){clearTimeout(timer);timer=undefined;shown=undefined;status.textContent='';section.dataset.effect='';veil.dataset.effect='';veil.dataset.direction='';safeAudio(()=>audio.stopCue());}
 function sync(){
  const can=allowed(),ambience=can&&regular(),event=can&&!!shown;
  section.hidden=!current||(!regular()&&!shown);toggle.textContent='環境異常：'+(enabled&&prefs.level>0?'開啟':'關閉');toggle.setAttribute('aria-pressed',String(enabled&&prefs.level>0));toggle.disabled=prefs.level===0;
  sound.disabled=pending||prefs.level===0; sound.textContent=pending?'啟用音效中…':audio.on?'關閉音效':'啟用音效';sound.setAttribute('aria-pressed',String(audio.on&&prefs.level>0));
  veil.hidden=!(ambience||event);veil.dataset.ambient=ambience?(current?.atmosphere??'quiet'):'quiet';veil.dataset.reduced=String(prefs.reduced);section.dataset.reduced=String(prefs.reduced);parent.dataset.horrorReduced=String(prefs.reduced);veil.dataset.level=String(prefs.level);veil.dataset.strength=String(shown?Math.min(shown.level,prefs.level):prefs.level);
  safeAudio(()=>audio.setMix({active:can&&(regular()||!!shown),ambientActive:ambience,prefs,atmosphere:current?.atmosphere??'quiet',quiet:shown?.kind==='silence'}));
 }
 function syncPrefs(){
  level.value=String(prefs.level);for(const [entry,n] of [[master,prefs.master],[ambient,prefs.ambient],[effects,prefs.events]] as const){entry.slider.value=String(n);entry.caption.textContent=`${entry.title} ${n}%`;}
  reduced.checked=prefs.reduced;
 }
 const unsubscribe=subscribeHorror(p=>{prefs=p;syncPrefs();if(!allowed())clearCue();sync();});
 toggle.onclick=()=>{if(prefs.level===0)return;enabled=!enabled;if(!enabled)clearCue();sync();};
 sound.onclick=async()=>{if(disposed||pending||prefs.level===0)return;if(audio.on){safeAudio(()=>audio.disable());audioStatus.textContent='音效已關閉。';sync();return;}pending=true;audioStatus.textContent='';sync();const ok=await audio.enable().catch(()=>false);if(disposed)return;pending=false;audioStatus.textContent=ok?'音效已啟用。':'無法啟用音效，請確認瀏覽器支援及音效權限。';sync();};
 function onVisibility(){if(!visible()){clearCue();sync();}else sync();}
 globalThis.document?.addEventListener?.('visibilitychange',onVisibility);
 syncPrefs();sync();
 return {update(v?:HorrorPresentation){
  if(disposed)return;
  if(!v){clearCue();current=undefined;room='';completed=0;ended=false;seen.clear();sync();return;}
  if(room!==v.room&&v.completed===0||v.completed<completed||ended&&v.active){seen.clear();clearCue();}
  room=v.room;completed=v.completed;ended=!v.active;current=v;
  const raw=v.event,cue=validHorrorCue(raw)&&raw.round===v.round&&Number.isFinite(v.hostTime)&&v.hostTime>=raw.startedAt&&v.hostTime<raw.until?copyHorrorCue(raw):undefined;
  if(shown&&(!cue||shown.id!==cue.id||!allowed()))clearCue();
  if(cue&&!seen.has(cue.id)){
   remember(cue.id);
   if(allowed()&&(v.active||cue.kind==='collapse'||cue.kind==='release')){
    const ms=Math.max(0,Math.min(cue.until-cue.startedAt,cue.until-v.hostTime));
    if(ms>0){clearCue();shown=cue;const text=HORROR_CATALOG[cue.kind].text;status.textContent=(cue.scope==='private'?'你的異常感受：':'環境異常：')+text;section.dataset.effect=cue.kind;veil.dataset.effect=cue.kind;const pan=horrorPan(cue.direction,v.seat,v.count);veil.dataset.direction=pan<-.15?'left':pan>.15?'right':'center';sync();safeAudio(()=>audio.play(cue,pan,ms));timer=setTimeout(()=>{clearCue();sync();},ms);}
   }
  }
  sync();
 },motion(frame:SaucerFrame,layoutChanged=false){if(allowed()&&regular())safeAudio(()=>audio.motion(frame,layoutChanged));},dispose(){if(disposed)return;disposed=true;clearCue();unsubscribe();globalThis.document?.removeEventListener?.('visibilitychange',onVisibility);safeAudio(()=>audio.dispose());delete parent.dataset.horrorReduced;section.remove();}};
}
