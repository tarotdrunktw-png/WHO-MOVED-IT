import type {QuestionRecord} from '../../../packages/shared-protocol/src/game';
import {clueIntent,aliases} from '../../../packages/spirit-ai/src/discovery';
import {SPIRIT_CASES} from '../../../packages/spirit-ai/src/profile';
const known:Record<string,string[]>={death:[...new Set(SPIRIT_CASES.map(c=>c.death))],job:[...new Set(SPIRIT_CASES.map(c=>c.job))]};
function fact(q:QuestionRecord){const key=clueIntent(q.question);if(!key)return;let value=q.answer.join('').normalize('NFKC').replace(/\s|[，。！？]/g,'');if(/不知|可能|不是|不確定|勿問|忘了/.test(value))return;
 if(key==='age'||key==='year'){value=value.replace(/[歲年]$/,'');const digits='零一二三四五六七八九';if(/^[零一二三四五六七八九]+$/.test(value))value=[...value].map(x=>digits.indexOf(x)).join('');if(!/^\d+$/.test(value))return;const n=Number(value);if(key==='age'&&(n<1||n>120)||key==='year'&&(n<1000||n>2100))return;return {key,value:String(n)};}
 const match=known[key]?.find(x=>x===value||aliases[x]?.includes(value));return match?{key,value:match}:undefined;
}
/** Public transcript only. This is not a hidden truth oracle. */
export function contradictions(history:QuestionRecord[]){const first=new Map<string,{i:number;value:string}>(),out:{key:string;first:number;second:number;a:string;b:string}[]=[];for(let i=0;i<history.length;i++){const f=fact(history[i]);if(!f)continue;const old=first.get(f.key);if(old&&old.value!==f.value)out.push({key:f.key,first:old.i,second:i,a:old.value,b:f.value});if(!old)first.set(f.key,{i,value:f.value});}return out.slice(-16);}
