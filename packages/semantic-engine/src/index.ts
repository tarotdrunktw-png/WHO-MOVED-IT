import {BASE_WORDS,WORD_BANKS} from './lexicon';
export type Intent='identity'|'time'|'place'|'sound'|'emotion'|'memory'|'yesno'|'number'|'unknown';
export type SpiritToken={kind:'base'|'dynamic'|'number'|'player';text:string;bank:number|null};
const rules:readonly [Intent,RegExp,readonly string[]][]=[
 ['identity',/你是誰|什麼人|你的身分|你的名字|叫什麼/,['無名者','訪客','故人','陌生人']],
 ['time',/何時|什麼時候|幾點|多久|哪一年/,['午夜','從前','很久了','不確定']],
 ['place',/在哪|哪裡|何處|什麼地方/,['角落','遠方','門口','某個地方']],
 ['sound',/聲音|聽見|聽到/ ,['低語','回音','寂靜','風聲']],
 ['emotion',/感覺|心情|開心|難過|害怕嗎/ ,['孤單','平靜','困惑','想念']],
 ['memory',/記得|回憶|故事|過去/ ,['記憶','約定','遺忘','秘密']],
 ['number',/幾個|幾人|多少人|幾歲|多少歲/ ,['不知']],
 ['yesno',/是不是|是否|有沒有|能不能|會不會|嗎[？?]?$/ ,['可能','不知','是','否']]
];
export function classifyQuestion(question:string):Intent {const q=question.normalize('NFKC').trim().slice(0,300);return rules.find(([,pattern])=>pattern.test(q))?.[0]??'unknown';}
export function locateToken(text:string):SpiritToken|undefined {if((BASE_WORDS as readonly string[]).includes(text))return {kind:'base',text,bank:null};if(/^[0-9]$/.test(text))return {kind:'number',text,bank:null};const bank=WORD_BANKS.findIndex(words=>(words as readonly string[]).includes(text));return bank<0?undefined:{kind:'dynamic',text,bank};}
// Fictional game dialogue only. No external model, personal inference or real-world prediction.
export function planSpiritReply(question:string,random:()=>number=Math.random):{intent:Intent;tokens:SpiritToken[]} {
 const intent=classifyQuestion(question);const candidates=rules.find(([key])=>key===intent)?.[2]??['不知','勿問','沒有線索','不能回答'];
 const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw new RangeError('Invalid RNG');
 const word=candidates[Math.floor(n*candidates.length)];const token=locateToken(word);if(!token)throw Error('Unmapped spirit token');return {intent,tokens:[token]};
}
