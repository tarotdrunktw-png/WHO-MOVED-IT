import {clueIntent,clueValue} from './discovery';
import type {SpiritProfile} from './profile';
import {bankForWord,baseWord,type PublicDeck} from '../../semantic-engine/src/categories';
import type {SpiritToken} from '../../semantic-engine/src/index';
/** Phase18 D-F bridge: direct factual questions can use the profile now. Full dialogue memory follows in G-I. */
export function planFactualReply(question:string,profile:SpiritProfile,deck:PublicDeck):SpiritToken[]|undefined{
 const key=clueIntent(question);if(!key)return;
 const value=clueValue(profile,key);
 const token=(text:string):SpiritToken|undefined=>{if(baseWord(text))return {kind:/^[0-9]$/.test(text)?'number':'base',text,bank:null};const bank=bankForWord(deck,text);return bank===undefined?undefined:{kind:'dynamic',text,bank};};
 if(key==='age'||key==='year')return [...value].map(x=>token(x)!);
 const exact=token(value);if(exact)return [exact];
 // Only concatenate real, selectable tokens; prefer longest available segment.
 const parts:SpiritToken[]=[];for(let i=0;i<value.length;){let found:SpiritToken|undefined;for(let size=Math.min(4,value.length-i);size>0;size--){found=token(value.slice(i,i+size));if(found)break;}if(!found)return;parts.push(found);i+=found.text.length;}return parts;
}
