import {parseSettings} from '../../../packages/ui/src/settings';
export type HorrorPreferences={level:number;master:number;ambient:number;events:number;reduced:boolean};
export const HORROR_PREF_KEY='wmi-horror-mix-v1';
const pct=(x:unknown,fallback:number)=>typeof x==='number'&&Number.isFinite(x)?Math.round(Math.max(0,Math.min(100,x))):fallback;
export function parseHorrorMix(raw:string|null):Pick<HorrorPreferences,'ambient'|'events'|'reduced'>{
 try{const v=JSON.parse(raw??'null');return {ambient:pct(v?.ambient,55),events:pct(v?.events,65),reduced:v?.reduced===true};}catch{return {ambient:55,events:65,reduced:false};}
}
function read(key:string){try{return globalThis.localStorage?.getItem(key)??null;}catch{return null;}}
const initial=parseSettings(read('wmi-settings-v1'));
let value:HorrorPreferences={level:initial.horror,master:initial.volume,...parseHorrorMix(read(HORROR_PREF_KEY))};
const listeners=new Set<(p:HorrorPreferences)=>void>();
export function horrorPreferences(){return {...value};}
function publish(){for(const listener of listeners)listener(horrorPreferences());}
/** Menu save / F8: update active rooms even when localStorage is blocked. */
export function setHorrorGlobal(settings:{horror:number;volume:number}){
 value={...value,level:Number.isInteger(settings.horror)?Math.max(0,Math.min(3,settings.horror)):1,master:pct(settings.volume,70)};publish();
}
export function setHorrorMix(p:Partial<Pick<HorrorPreferences,'ambient'|'events'|'reduced'>>){
 value={...value,ambient:pct(p.ambient,value.ambient),events:pct(p.events,value.events),reduced:typeof p.reduced==='boolean'?p.reduced:value.reduced};
 try{globalThis.localStorage?.setItem(HORROR_PREF_KEY,JSON.stringify({ambient:value.ambient,events:value.events,reduced:value.reduced}));}catch{}publish();
}
export function subscribeHorror(fn:(p:HorrorPreferences)=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}
/** In-room controls use the same menu preferences and preserve the saved player name. */
export function setHorrorControls(level:number,master:number){
 setHorrorGlobal({horror:level,volume:master});const old=parseSettings(read('wmi-settings-v1'));
 try{globalThis.localStorage?.setItem('wmi-settings-v1',JSON.stringify({...old,horror:value.level,volume:value.master}));}catch{}
}
