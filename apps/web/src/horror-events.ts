/** Cosmetic events use public progress only: no role, hidden rage or answer data. */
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
export function mountHorror(parent:HTMLElement){
 const section=document.createElement('section');section.className='horror-ambient';
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent='環境異常：開啟';
 const status=document.createElement('p');status.className='horror-status';status.setAttribute('role','status');
 section.append(toggle,status);parent.append(section);section.hidden=true;
 let enabled=true,seen='',timer:ReturnType<typeof setTimeout>|undefined;
 function clear(){clearTimeout(timer);status.textContent='';section.dataset.effect='';}
 toggle.onclick=()=>{enabled=!enabled;toggle.textContent='環境異常：'+(enabled?'開啟':'關閉');if(!enabled)clear();};
 return {update(v?:{room:string;round:number;completed:number;player:string;active:boolean;paused:boolean}){
 if(!v||!v.active){clear();section.hidden=true;seen='';return;}section.hidden=false;
 const key=`${v.room}:${v.completed}`;
 if(v.paused){clear();seen=key;return;}if(key===seen)return;seen=key;clear();if(!enabled)return;
 const event=eventFor(v.room,v.round,v.completed,v.player);if(!event)return;
 status.textContent=(event.scope==='private'?'你的異常感受：':'環境異常：')+event.text;section.dataset.effect=event.kind;
 timer=setTimeout(clear,6500);
 },dispose(){clear();section.remove();}};
}
