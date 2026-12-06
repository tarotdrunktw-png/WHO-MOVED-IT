import type {SpiritProfile} from './profile';
export const CLUE_FIELDS=[['name','姓名'],['age','確切年齡'],['year','死亡年份'],['job','生前職業'],['place','生前地點'],['death','死亡原因'],['object','重要物品'],['relation','重要人物'],['fear','恐懼'],['like','喜好'],['wish','執念'],['personality','人格類型']] as const;
export type ClueKey=typeof CLUE_FIELDS[number][0];
export type DiscoveredClue={key:ClueKey;label:string;value:string};
// An intentionally conservative open-question grammar: it is shared by
// the discovery validator and the AI. Unknown/compound/leading questions
// may receive dialogue, but must not act as a truth oracle.
const rules:readonly [ClueKey,RegExp][]=[
 ['name',/^(?:(?:叫|姓)(?:什麼|甚麼)(?:名字)?|(?:的)?(?:真)?(?:姓名|名字|名稱)(?:是)?(?:什麼|甚麼|叫什麼|叫甚麼)|(?:怎麼|如何)(?:稱呼|叫你|叫您)|(?:該|要)?(?:怎麼|如何)稱呼(?:你|您)?|是誰|姓名|名字)$/],
 ['age',/^(?:幾歲|多少歲|多大(?:年紀)?|(?:的)?(?:年齡|享年)(?:是)?(?:多少|幾歲)?|(?:死時|去世時|過世時|死亡時)(?:幾歲|多少歲))$/],
 ['year',/^(?:(?:是)?(?:哪|幾|什麼|甚麼)(?:一)?年(?:去世|死亡|死|過世)?(?:的)?|(?:的)?死亡年份(?:是)?(?:哪一年|何年|多少|什麼)?|(?:死|死亡|去世|過世)於(?:何年|哪一年)|何年(?:死亡|去世|過世))$/],
 ['job',/^(?:(?:生前)?(?:的)?(?:職業|工作)(?:是)?(?:什麼|甚麼|哪一種)?|(?:生前)?(?:做|從事)(?:什麼|甚麼)(?:工作|職業)?|生前是(?:做什麼|什麼職業))$/],
 ['place',/^(?:(?:生前)?(?:住|居住)(?:在)?(?:哪裡|哪兒|哪|何處|什麼地方)|(?:生前)?(?:的)?(?:居住地點|住處)(?:是)?(?:哪裡|何處|什麼地方)?|是哪裡人|從哪裡來)$/],
 ['death',/^(?:(?:是)?(?:怎麼|如何)(?:死|死亡|去世|過世)(?:的)?|(?:的)?(?:死因|死亡原因)(?:是)?(?:什麼|甚麼)?|(?:為什麼|為何)(?:死|死亡|去世|過世))$/],
 ['object',/^(?:(?:最)?重要(?:的)?(?:物品|東西)(?:是)?(?:什麼|甚麼)|(?:最)?(?:珍惜|遺失|失去|留下)(?:了)?(?:什麼|甚麼)(?:物品|東西)?|(?:的)?(?:重要物品|遺物)(?:是)?(?:什麼|甚麼))$/],
 ['relation',/^(?:(?:最)?(?:重要|在意|掛念|思念|想念)(?:的)?(?:人|人物)?(?:是)?誰|(?:想|在|還在)?等(?:待)?誰|想見誰)$/],
 ['fear',/^(?:(?:最)?(?:害怕|怕|恐懼)(?:什麼|甚麼)(?:東西|事物)?|(?:最)?恐懼(?:的)?(?:東西|事物)(?:是)?(?:什麼|甚麼))$/],
 ['like',/^(?:(?:最)?(?:喜歡|愛好)(?:什麼|甚麼)(?:東西|事物)?|(?:的)?(?:喜好|愛好)(?:是)?(?:什麼|甚麼))$/],
 ['wish',/^(?:(?:的)?(?:執念|心願|願望|未了的心願)(?:是)?(?:什麼|甚麼)|(?:為什麼|為何)不(?:願意|肯)?(?:離開|走)|(?:最)?想(?:做|完成)(?:什麼|甚麼))$/],
 ['personality',/^(?:是(?:什麼|甚麼)(?:樣的)?(?:個性|性格|人格)|(?:的)?(?:個性|性格|人格)(?:是什麼|如何|怎麼樣)|是怎樣的人)$/]
];
const compact=(s:string)=>s.normalize('NFKC').replace(/[\s\p{P}]/gu,'').trim();
export function normalizeQuestion(question:string):string{return question.normalize('NFKC').replace(/\s/gu,'').replace(/[？?！!。．.]+$/gu,'').replace(/^(?:(?:你好|您好|靈體您好|碟仙您好)[，,、~～]?|(?:請問|想請問|麻煩你告訴我|請告訴我)[，,：:]?)+/u,'');}
export function clueIntent(question:string):ClueKey|undefined{
 let q=normalizeQuestion(question);if(!q||/[，,、；;：:？?！!。]/u.test(q)||/是不是|是否|對不對|有沒有|還是|或者|以及|又|和幾|跟幾|而且/.test(q))return;
 // Explicit first/third person is never the spirit; a bare question such
 // as 死因是什麼 is an unambiguous implicit addressee.
 if(/^(?:我|我們|他|她|它|玩家|房主|你們|你我|你的(?:母親|父親|朋友|家人|孩子|妻子|丈夫|兒子|女兒))/.test(q))return;
 q=q.replace(/^(?:問你|問您)/,'').replace(/^(?:靈體|碟仙)(?:你|您)?/,'').replace(/^(?:你|您)/,'');q=q.replace(/(?:呢|呀|啊|喔|了|啦)$/,'');
 if(q.endsWith('嗎')){if(!/什麼|甚麼|誰|幾|多少|何處|哪|如何|怎麼|為何|為什麼/.test(q))return;q=q.slice(0,-1);}
 const matches=rules.filter(([,re])=>re.test(q));return matches.length===1?matches[0][0]:undefined;
}
export function clueValue(p:SpiritProfile,k:ClueKey):string{return k==='personality'?p.personality.name:String(p[k]);}
const digits:Record<string,string>={'零':'0','〇':'0','一':'1','二':'2','兩':'2','三':'3','四':'4','五':'5','六':'6','七':'7','八':'8','九':'9'};
function numeric(s:string):string{
 s=s.replace(/(?:歲|年)$/,'');if(/^\d+$/.test(s))return String(Number(s));
 if(/^[零〇一二兩三四五六七八九]+$/.test(s))return [...s].map(c=>digits[c]).join('');
 const m=/^([一二兩三四五六七八九]?)十([一二三四五六七八九]?)$/.exec(s);return m?String(Number(digits[m[1]]??'1')*10+Number(digits[m[2]]??'0')):s;
}
export const aliases:Readonly<Record<string,readonly string[]>>={溺水:['落水溺亡','淹死','溺斃'],火災:['火災身亡','火災死亡'],交通意外:['車禍','交通事故'],疾病:['病逝','病死'],工安意外:['工安事故'],海難:['海上事故'],墜落意外:['墜落','墜落事故'],母親:['媽媽','媽'],父親:['爸爸','爸'],姊姊:['姐姐'],妻子:['太太'],相片:['照片'],好友:['好朋友']};
/** Only finished, physically confirmed, unambiguous answers; not a substring or faction-dependent check. */
export function discoverClue(p:SpiritProfile,question:string,answer:readonly string[]):DiscoveredClue|undefined{
 const key=clueIntent(question);if(!key||!answer.length)return;const a=compact(answer.join(''));const v=clueValue(p,key);
 if(!a||/不知|勿問|不知道|不是|並非|沒有|不確定|也許|可能|或是|猜猜|忘了/.test(a))return;
 const prefixes:Partial<Record<ClueKey,RegExp>>={name:/^(?:我叫|我的名字是|我是)/,age:/^(?:我今年|我當時|我)/,year:/^(?:死於|我死於|我在)/,job:/^(?:我是|我曾是|我做)/,place:/^(?:我住在|我住|住在)/,death:/^(?:我死於|死於|因為)/,object:/^(?:是|我的)/,relation:/^(?:是|我的)/,fear:/^(?:我害怕|害怕|我怕|怕)/,like:/^(?:我喜歡|喜歡)/,wish:/^(?:我想|想要|想)/,personality:/^(?:我是|我)/};
 // Exact values first; then one known grammatical wrapper. Refuse conflicting multi-answer strings.
 const candidates=[a,a.replace(prefixes[key]??/^$/,'')];
 const accepted=[v,...(aliases[v]??[])].map(compact);
 const correct=candidates.some(x=>key==='age'||key==='year'?numeric(x)===String(p[key]):accepted.includes(x));
 if(!correct)return;
 // Asking a leading question that already contains the exact secret is not discovery.
 const nq=compact(question);if(accepted.some(x=>x.length>=2&&nq.includes(x)))return;
 if((key==='age'||key==='year')&&/\d|[零〇一二兩三四五六七八九十百千]{2,}/.test(nq.replace(/哪一年|什麼一年|幾年|一年/g,'')))return;
 return {key,label:CLUE_FIELDS.find(([k])=>k===key)![1],value:v};
}
export function discoveredView(p:SpiritProfile,keys:ReadonlySet<ClueKey>):DiscoveredClue[]{return CLUE_FIELDS.filter(([k])=>keys.has(k)).map(([key,label])=>({key,label,value:clueValue(p,key)}));}
