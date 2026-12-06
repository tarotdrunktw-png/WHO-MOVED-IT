import {categoryPage,categoryBank,bankForWord,CATEGORIES,type PublicDeck} from '../../semantic-engine/src/categories';
import {locateToken,type SpiritToken} from '../../semantic-engine/src/index';
import type {RandomSource} from '../../game-core/src/index';
export const SPONTANEOUS_MS=10000;
export const SPONTANEOUS_CHANCE=.60;
export const SPONTANEOUS_DELAY_MIN=5000;
export const SPONTANEOUS_DELAY_MAX=18000;
export type SpontaneousSpeech={id:number;until:number;words:string[];stopped:boolean};
export type SpontaneousRecord={id:number;after:number;round:number;answer:string[]};
/** Only words physically reachable on this public deck are planned. No actual case facts or roles are consulted. */
export function planSpontaneous(deck:PublicDeck,random:RandomSource):SpiritToken[]{
 const pick=<T>(xs:readonly T[])=>xs[Math.floor(random()*xs.length)];
 const initial=categoryPage(deck,categoryBank(0,0));
 const coherent=[['有人在看','別回頭'],['看身後'],['我還在等','等等我'],['有人在看'],['不要相信','門外有人'],['門外有人','別出聲'],['我記得','秘密'],['可能','還沒結束'],['不知','誰知道'],['有人來了','別回頭'],['別出聲'],['等等我']];
 const chaotic=()=>Array.from({length:2+Math.floor(random()*3)},(_,i)=>{const other=i>=2&&random()<.5?categoryPage(deck,categoryBank(Math.floor(random()*CATEGORIES.length),0)):initial;return pick(other.length?other:initial);});
 const words=random()<.55?pick(coherent):chaotic();
 const tokens=words.flatMap(text=>{const fixed=locateToken(text);if(fixed&&fixed.kind!=='dynamic')return [fixed];const bank=bankForWord(deck,text);return bank===undefined?[]:[{kind:'dynamic' as const,text,bank}];});
 return tokens.length?tokens:[{kind:'base',text:'不知',bank:null}];
}
