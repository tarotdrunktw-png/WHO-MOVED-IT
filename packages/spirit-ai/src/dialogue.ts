import {storyReply} from './narrative';
import type {Strategy} from './brain';
import {spiritRelationship,questionAttitude} from '../../game-core/src/spirit-attitude';
import {clueIntent,clueValue,discoverClue,normalizeQuestion,aliases,type ClueKey} from './discovery';
import {planFactualReply} from './factual-reply';
import {SPIRIT_CASES,DEATH_EVENTS,COLOR_POOL,type SpiritProfile} from './profile';
import {baseWord,bankForWord,hashText,type PublicDeck} from '../../semantic-engine/src/categories';
import type {SpiritToken} from '../../semantic-engine/src/index';
import type {QuestionRecord,PlayerPublic} from '../../shared-protocol/src/game';

// Authority-only fictional dialogue. No external AI or player-data inference.
const mood:Record<string,readonly string[]>={溫柔型:['別怕','放心'],憂鬱型:['思念','孤單'],暴躁型:['夠了','憤怒'],狡猾型:['秘密','猜猜'],怨恨型:['痛苦','遺憾'],膽怯型:['害怕','救我'],傲慢型:['不必','退下'],童真型:['好奇','開心'],理性型:['事實','原因'],神秘型:['秘密','命運'],冷漠型:['無關','離開'],混亂型:['碎片','忘了']};
const fieldPools:Partial<Record<ClueKey,readonly string[]>>={death:[...new Set(SPIRIT_CASES.map(x=>x.death))],object:SPIRIT_CASES.map(x=>x.object),relation:SPIRIT_CASES.map(x=>x.relation),place:SPIRIT_CASES.map(x=>x.place),job:SPIRIT_CASES.map(x=>x.job),fear:SPIRIT_CASES.map(x=>x.fear),like:SPIRIT_CASES.map(x=>x.like)};
const sensitive=new Set<ClueKey>(['death','place','object','relation','fear','wish']);
const followup=/^(?:那)?(?:為什麼|為何|怎麼會(?:這樣)?|然後呢|後來呢|接著呢|可以(?:再)?說清楚嗎|再說一點|為什麼會這樣|後來怎樣|發生什麼事)$/;
const selfOrReal=/^(?:我(?:叫|幾歲|今年|的名字|的年齡|是誰|住|何時)|我們(?:叫|幾歲|的名字))|未來|彩票|樂透|股票|明天會|今天天氣|現在幾點|真實世界|現實中的/;
const clean=(s:string)=>normalizeQuestion(s).replace(/[\s\p{P}~～]/gu,'');
// Dialogue may recognize informal wording without broadening the strict clue oracle.
function conversationIntent(question:string):ClueKey|undefined{
 const exact=clueIntent(question);if(exact)return exact;
 let q=clean(question).replace(/^(?:我(?:想|可以|能不能|能)?(?:問|請問)(?:一下)?你|想問你|可以問你|問你|能告訴我|可以告訴我|碟仙|靈體)/,'').replace(/^(?:你|您)(?:的)?/,'').replace(/(?:嗎|呢|呀|啊|吧|喔|啦|了)$/,'');
 if(/^(?:我|他|她|它|你們|玩家|房主)|是不是|是否|有沒有|還是|以及|和幾|跟幾/.test(q))return;
 const patterns:readonly [ClueKey,RegExp][]=[
 ['name',/^(?:叫啥(?:名字)?|(?:我)?(?:該|要|可以)?(?:怎麼|如何)(?:稱呼|叫)(?:你|您)?|名字叫什麼|名字是什麼)$/],
 ['age',/^(?:年紀多大|年紀|死的時候幾歲|過世的時候幾歲|死亡時的年紀|去世的時候幾歲|年齡是多少|死時多大)$/],
 ['job',/^(?:以前(?:是)?做什麼(?:工作)?(?:的)?|生前是做什麼(?:工作)?(?:的)?|做哪一行|以前的工作|靠什麼維生|從事哪一行)$/],
 ['place',/^(?:以前住哪(?:裡)?|家住哪(?:裡)?|家在哪(?:裡)?|老家在哪(?:裡)?|來自哪(?:裡)?|哪裡來的)$/],
 ['death',/^(?:怎麼走的|怎麼過世的|怎麼離世的|發生什麼意外|怎麼會過世|死的原因|生前怎麼死的)$/],
 ['year',/^(?:什麼時候(?:過世|死|去世|離世)(?:的)?|死亡的年代|死的年份|去世的年份|哪年離世)$/],
 ['relation',/^(?:最想見(?:到)?誰|在等什麼人|跟誰(?:的)?約定|和誰(?:的)?約定|與誰(?:的)?約定|答應(?:了)?誰|誰最重要)$/],
 ['wish',/^(?:為什麼還在(?:這裡)?|還有什麼事(?:情)?(?:沒|沒有)做完|有什麼未了的心願|什麼東西還沒結束|什麼事情還沒結束|答應(?:了)?(?:他|她)?什麼|約定(?:了)?什麼|還有什麼心願|還有什麼想做的事)$/],
 ['object',/^(?:最重要的東西|最在乎的物品|丟了什麼(?:東西)?|失去了什麼(?:東西)?)$/],
 ['fear',/^(?:最怕什麼|怕什麼東西|最怕的東西是什麼)$/],
 ['like',/^(?:最愛什麼|喜歡的東西是什麼)$/]];
 return patterns.find(([,re])=>re.test(q))?.[0];
}

/** A compact history interpretation. The history is persisted by GameCore;
 * never trust a human's answer as a new canonical fact. */
export function dialogueMemory(p:SpiritProfile,history:readonly QuestionRecord[],asker:string|null){
 const known=new Set<ClueKey>();const topics=new Map<string,ClueKey>();let latest:ClueKey|undefined;
 for(const h of history){const clue=discoverClue(p,h.question,h.answer);if(clue)known.add(clue.key);const k=conversationIntent(h.question)??(/死前|故事|怎麼發生|發生了什麼|被殺|誰害/.test(h.question)?'death':/怎麼幫|幫助你|離開|心願/.test(h.question)?'wish':undefined);if(k){latest=k;topics.set(h.playerId,k);}}
 return {known,latest,personal:asker===null?undefined:topics.get(asker),last:history.at(-1),personalLast:[...history].reverse().find(h=>h.playerId===asker)};
}

/** Stable, context-dependent deception. Once a correct fact has been publicly
 * discovered, it cannot be replaced with a new invented answer. A lie is
 * generated from fictional identity + field, not from a prior human answer. */
export function dialogueDisposition(p:SpiritProfile,key:ClueKey,history:readonly QuestionRecord[],asker:string|null,question:string,rage:number,strategy?:Strategy,autonomousTurns:readonly number[]=[]):{kind:'truth'|'withhold'|'lie';value:string}{
 const trueValue=clueValue(p,key),mem=dialogueMemory(p,history,asker),{trust,hostility}=spiritRelationship(history,asker,question);
 if(key==='name'||key==='age'||key==='year'||key==='job'||mem.known.has(key)||trust>=70&&hostility<40&&rage<70)return {kind:'truth',value:trueValue};
 const guarded=hostility>=40||trust<=25||rage>=70;
 if(!guarded)return {kind:'truth',value:trueValue};
 const name=p.personality.name;
 // Even a guarded spirit remains playable: hostility changes disclosure odds, not every fact.
 const roll=hashText(`${p.name}|${key}|${clean(question)}|${history.length}|guarded`)%100;
 const deceptive=name==='狡猾型'||name==='混亂型';
 // Brain changes disclosure odds only in guarded sensitive conversations.
 const lieChance=deceptive?(strategy==='misdirect'?40:strategy==='cooperate'?12:30):0;
 const hideChance=strategy==='guard'?30:strategy==='cooperate'||strategy==='hint'?10:20;
 if(deceptive&&sensitive.has(key)){
  const choices=(fieldPools[key]??[]).filter(v=>v!==trueValue);
  if(choices.length){const cover=choices[hashText(`${p.name}|${p.year}|${key}|fiction`)%choices.length];
   const remembered=strategy==='misdirect'&&autonomousTurns.some(i=>{const h=history[i];return !!h&&conversationIntent(h.question)===key&&h.answer.join('')===cover;});
   if(remembered||roll<lieChance)return {kind:'lie',value:cover};
  }
 }
 if(sensitive.has(key)&&(roll>=lieChance&&roll<lieChance+hideChance))return {kind:'withhold',value:name==='膽怯型'?'不敢說':name==='混亂型'?'記不清':'不願說'};
 return {kind:'truth',value:trueValue};
}

export function planDialogue(question:string,p:SpiritProfile,deck:PublicDeck,history:readonly QuestionRecord[],asker:string|null,rage=25,players:readonly PlayerPublic[]=[],speechHistory:readonly {after:number;answer:readonly string[]}[]=[],strategy?:Strategy,departure?:number,autonomousTurns:readonly number[]=[]):SpiritToken[]{
 const q=clean(question).replace(/^(?:想)?問(?:一下)?你(?=名字|姓名|年齡|幾歲|性別)/,''),raw=normalizeQuestion(question),mem=dialogueMemory(p,history,asker),{trust,hostility}=spiritRelationship(history,asker,question),guarded=hostility>=40||trust<=25||rage>=70;
 const tokenCache=new Map<string,SpiritToken|undefined>();
 const token=(text:string):SpiritToken|undefined=>{if(tokenCache.has(text))return tokenCache.get(text);const bank=baseWord(text)?undefined:bankForWord(deck,text);const result:SpiritToken|undefined=baseWord(text)?{kind:/^\d$/.test(text)?'number':'base',text,bank:null}:bank===undefined?undefined:{kind:'dynamic',text,bank};tokenCache.set(text,result);return result;};
 const encode=(text:string):SpiritToken[]|undefined=>{const memo=new Map<number,SpiritToken[]|undefined>();const at=(i:number):SpiritToken[]|undefined=>{if(i===text.length)return [];if(memo.has(i))return memo.get(i);for(let n=Math.min(4,text.length-i);n>0;n--){const t=token(text.slice(i,i+n));if(!t)continue;const rest=at(i+n);if(rest&&rest.length<12){const result=[t,...rest];memo.set(i,result);return result;}}memo.set(i,undefined);return undefined;};return at(0);};
 const reply=(...options:(readonly string[])[]):SpiritToken[]=>{for(const words of options){const parts=words.map(encode);if(parts.length&&parts.every(x=>x?.length)){const all=parts.flat() as SpiritToken[];if(all.length<=12)return all;}}return [token('不知')!];};
 const voice=mood[p.personality.name]??['秘密'];
 const tone=()=>reply(voice,...voice.map(w=>[w]),['不知']);
 const refused=(a:readonly string[])=>/^(?:不好說|不想聊|不想回答|不願說|不敢說|不知|不知道|勿問|請說清楚|無可奉告|問別的|不關我事|你猜|記不清)$/.test(a.join(''));
 const repeated=history.length>=2&&history.slice(-2).every(h=>refused(h.answer));
 const disposition=(key:ClueKey)=>{const d=dialogueDisposition(p,key,history,asker,question,rage,strategy,autonomousTurns);return d.kind==='withhold'&&repeated?{kind:'truth' as const,value:clueValue(p,key)}:d;};
 const fact=(key:ClueKey)=>{const d=disposition(key);return d.kind==='truth'?clueValue(p,key):d.value;};
 const deathDetails=()=>{const d=disposition('death');return d.kind==='withhold'?[d.value]:[...(DEATH_EVENTS[d.value as keyof typeof DEATH_EVENTS]??[]),d.value];};
 const unknown=()=>reply(['不知']);
 if(selfOrReal.test(q))return unknown();
 if(/^(?:你|您|碟仙|靈體)?(?:是(?:不是)?|是否是)?(?:系統靈體|真人操盤者|真人|電腦|AI|人工智慧)(?:嗎)?$/i.test(q)||/誰在操盤|誰在控制碟子|有人在操盤嗎|有沒有操盤者/.test(q))return reply([strategy==='misdirect'?'不要相信':'不確定'],['不知']);
 const greeting=question.normalize('NFKC').replace(/[\s\p{P}~]/gu,'');
 if(/^(?:碟仙|靈體)?(?:你好|您好|你好啊|你好呀|哈囉|嗨|早安|晚安)$/.test(greeting))return reply(['你好']);
 if(/^(?:碟仙|靈體)?(?:你好嗎|您好嗎|最近好嗎|你還好嗎|你今天好嗎)$/.test(greeting))return reply([guarded?'平靜':p.personality.name==='憂鬱型'?'孤單':'還好'],['好']);
 if(/^(?:碟仙|靈體)?(?:你|您)?(?:在嗎|還在嗎|在不在|有在聽嗎|聽得到嗎|聽得見嗎)$/.test(q))return reply(['是','在這裡'],['是']);
 if(/^(?:我想|我們想|可以|能不能|願不願意|你願意|你想|你可以|你能不能|想不想)(?:和|跟|陪)?(?:你|我們|大家)?(?:聊聊|聊天|聊聊天|說說話|說話)(?:嗎|吧)?$/.test(q))return reply(['願意聊'],['願意']);
 // Distinguish everyday tastes from the broad story-linked favorite item.
 const taste=q.replace(/^(?:請問|生前)?(?:你|您)?(?:的)?/,'').replace(/^(?:生前|以前|平時|平常)/,'').replace(/(?:嗎|呢|呀|啊|吧)$/,'');
 if(/^(?:最)?(?:喜歡吃|愛吃|想吃)(?:什麼|甚麼|哪種|哪個)(?:食物|東西|料理)?$|^(?:最)?喜歡的食物(?:是)?(?:什麼|甚麼)$/.test(taste))return reply([p.favoriteFood]);
 if(/^(?:最)?(?:喜歡|愛)(?:什麼|甚麼|哪種|哪個)動物$|^最?喜歡的動物(?:是)?(?:什麼|甚麼)$/.test(taste))return reply([p.favoriteAnimal]);
 if(/^(?:最)?(?:喜歡|愛)(?:貓|狗|鳥|兔子|蝴蝶|金魚|馬|烏龜)(?:嗎|呢)$/.test(q.replace(/^(?:你|您)/,''))){return q.includes(p.favoriteAnimal)?reply(['是']):reply(['比較喜歡',p.favoriteAnimal],[p.favoriteAnimal]);}
 if(/^(?:平常|平時)?(?:都)?(?:做些什麼|做什麼消遣|有什麼興趣|有什麼嗜好|興趣是什麼|嗜好是什麼|休閒活動|平常做什麼)$/.test(taste))return reply([p.pastime]);
 if(/星座|血型|生日|出生日期|出生年月日|今天(?:幾號|星期幾)|現在(?:日期|氣溫)|明牌/.test(q))return unknown();
 const latestSpeech=speechHistory.at(-1);
 const recentSpeech=latestSpeech&&latestSpeech.after>=history.length-1?latestSpeech.answer.filter(w=>w!=='...'):[];
 // Speech is public conversation, not a canonical fact. Ground follow-ups in the case.
 if(recentSpeech.length&&/還沒結束|未結束|沒結束|什麼.*結束|什麼意思|剛(?:才|剛).*說|為什麼.*(?:說|回頭)|誰在看|門外.*誰|等什麼|等誰/.test(q)){
  const said=recentSpeech.join('');
  if(/結束|等什麼/.test(q)&&/結束|未了|等|完成/.test(said))return reply(['還沒',p.wish],[p.wish],[p.object]);
  if(/等誰/.test(q)&&/等/.test(said))return reply([p.relation]);
  if(/誰在看|門外.*誰/.test(q)&&/看|門外|身後/.test(said))return reply(['記得',p.relation],[p.relation]);
  if(/回頭/.test(q)&&/回頭|身後/.test(said))return reply(['害怕',p.fear],[p.fear]);
  if(/什麼意思|為什麼.*說/.test(q))return reply(['想說',p.wish],[p.wish]);
  if(/剛(?:才|剛).*說/.test(q))return reply(recentSpeech,['記得',p.wish],[p.wish]);
 }
 const address=q.replace(/^(?:碟仙|靈體|亡靈|鬼魂)(?:大人)?/,'').replace(/^(?:請問|想問|問一下)/,'').replace(/^(?:你|您)(?:的)?/,'').replace(/(?:呀|啊|呢|喔|啦|吧)$/,'');
 const surname=address.match(/^(?:是)?姓([\p{Script=Han}])(?:嗎|對嗎|對不對)?$/u);
 if(surname)return reply([surname[1]===p.name[0]?'是':'否',p.name[0]],[p.name[0]]);
 if(/^(?:是)?姓[\p{Script=Han}](?:還是|或者|或)[\p{Script=Han}](?:嗎)?$/u.test(address))return reply([p.name[0]]);
 if(/^(?:姓什麼|姓甚麼|貴姓|姓氏|什麼姓|哪個姓)$/.test(address))return reply([p.name[0]]);
 if(/^(?:我(?:可以|該|要)?(?:怎麼|如何)稱呼你|名字|姓名|問你名字|怎麼稱呼(?:你|您)?|如何稱呼(?:你|您)?|(?:該|要|可以)?怎麼叫(?:你|您)?|叫什麼(?:名字)?|叫啥(?:名字)?|名字叫什麼|名字是什麼|能告訴我(?:你的)?名字嗎|可以告訴我(?:你的)?名字嗎)$/.test(address))return reply([p.name]);
 if(/^(?:幾歲了?|多大了?|多大年紀|年紀多大|年紀|年齡多少)$/.test(address))return reply([String(p.age)]);
 if(/^(?:有沒有|有|曾經有)(?:男朋友|女朋友|戀人|另一半|伴侶|老公|老婆|對象|交往對象)(?:嗎)?$/.test(address)||/^(?:結婚了嗎|結過婚嗎|有結婚嗎)$/.test(address)){
  const married=p.relationship==='已婚';
  const partner=p.relationship!=='單身';
  if(/男朋友|女朋友/.test(address)&&partner)return reply([p.relationship]);
  return reply([(/結婚|老公|老婆/.test(address)?married:partner)?'有':'沒有']);
 }
 if(/^(?:感情狀況|婚姻狀況|單身嗎|是不是單身)$/.test(address))return /單身/.test(address)?reply([p.relationship==='單身'?'是':'否']):reply([p.relationship]);
 if(/^(?:跟誰(?:的)?約定|和誰(?:的)?約定|與誰(?:的)?約定|答應(?:了)?誰)$/.test(address))return reply([p.relation]);
 if(/答應.*什麼|約定.*什麼|什麼約定|什麼心願/.test(address))return reply([p.wish]);
 if(/一問三不知|什麼都不知道|都不回答|能不能好好回答|認真回答/.test(q))return reply(['抱歉',p.wish],[p.wish]);
 // Social questions use only the fictional in-game relationship and public roster.
 // Never infer real appearance, personal information or the player's secret role.
 const living=players.filter(x=>x.status==='ACTIVE');
 const named=[...living].sort((a,b)=>b.name.length-a.name.length).find(x=>q.includes(clean(x.name)));
 const target=named??(/我(?:嗎|呢)?$|理我|相信我|喜歡我|討厭我/.test(q)?living.find(x=>x.id===asker):undefined);
 const socialScore=(id:string)=>{const r=spiritRelationship(history,id,id===asker?question:'');return r.trust-r.hostility;};
 const personalGuarded=target?rage>=70||socialScore(target.id)<=10:guarded;
 const pickPlayer=(candidates:readonly PlayerPublic[])=>{if(!candidates.length)return undefined;return [...candidates].sort((a,b)=>socialScore(b.id)-socialScore(a.id)||hashText(`${p.name}|${p.year}|social|${a.id}`)-hashText(`${p.name}|${p.year}|social|${b.id}`))[0];};
 const playerReply=(player:PlayerPublic):SpiritToken[]=>[{kind:'player',text:player.name,bank:null}];
 // Aesthetic comparisons are playful fictional opinions, not visual assessment.
 if(/(?:誰|哪個|哪位|哪一個).*(?:帥|漂亮|好看|可愛|美|順眼)|(?:最|比較)(?:帥|漂亮|好看|可愛|美)/.test(q)&&/誰|哪個|哪位|哪一個|我們|玩家|訪客|之中/.test(q)){
  if(guarded&&!repeated)return reply(['不比較'],['各有特色']);
  if(['童真型','狡猾型','傲慢型'].includes(p.personality.name)){const chosen=pickPlayer(living);if(chosen)return playerReply(chosen);}
  return reply([p.personality.name==='理性型'?'看不見':p.personality.name==='冷漠型'?'不比較':'各有特色'],['都好看']);
 }
 if(/(?:理會|理睬|理我|理他|理她|想聊|聊天|說話|搭理|討厭|喜歡|相信|信任|生.*氣)/.test(q)&&(/訪客|玩家|我們|大家|理我|喜歡我|相信我|討厭我|聊天|想聊|理他|理她/.test(q)||!!named)){
  const negative=/不(?:想|願|肯)?(?:再)?(?:理會|理睬|理我|理他|理她|搭理|聊|說話|相信|信任|喜歡)|討厭|生.*氣/.test(q.replace(/是不是/g,''));
  const binary=/嗎$|是不是|是否|會不會|想不想|願不願|有沒有|對不對/.test(q);
  if(/誰|哪位|哪個/.test(q)&&!target){const chosen=pickPlayer(living);return chosen&&!guarded?playerReply(chosen):reply(['沒有偏好'],['不想回答']);}
  if(binary)return reply([negative===personalGuarded?'是':'否']);
  return reply([personalGuarded?'不想聊':'願意聊'],[personalGuarded?'不願':'願意']);
 }
 if(/^(?:你|您)?(?:好嗎|在嗎|你好嗎|最近好嗎|吃飽了嗎|累了嗎|睡了嗎|無聊嗎|想聊天嗎)$/.test(q))return reply([guarded?'不想聊':p.personality.name==='憂鬱型'?'孤單':'還好'],['好']);
 if(/(?:講|說)(?:個|一個)?笑話|好笑嗎|開玩笑|逗你|搞笑|玩遊戲/.test(q))return reply([guarded?'別鬧':p.personality.name==='童真型'?'好有趣':'你猜'],['開玩笑']);

 if(!q&&/^(你好|您好|靈體您好|碟仙您好)[！!。]?$/u.test(question.trim()))return reply(['你好'],['是']);
 if(!q||selfOrReal.test(q))return unknown();
 // Resolve the subject before matching keywords. Do not answer another person's biography.
 if(/^(?:他|她|玩家|房主|你的(?:家人|母親|父親|朋友|孩子))/.test(q)&&!/^他(?:呢|是誰)|^她(?:呢|是誰)/.test(q))return unknown();
 const narrative=storyReply(question,p);if(narrative){if(guarded&&!repeated)return reply(['不願說']);return reply(narrative);}
 const key=conversationIntent(question);
 if(key){const d=disposition(key);if(d.kind==='truth'){const factual=planFactualReply(question,p,deck);if(factual?.length)return factual;}return reply([d.value]);}
 // Multiple explicit open questions may get multiple answers, but they never unlock clues.
 const parts=raw.split(/(?:以及|還有|和(?=幾歲|年齡|死因|職業|叫什麼|姓名|你|哪一年)|又(?=幾歲|叫什麼|你|是誰)|[；;，,、]|[？?])/u).filter(Boolean);
 if(parts.length>=2&&parts.length<=3){const keys=parts.map(clueIntent);if(keys.every((k):k is ClueKey=>!!k)&&new Set(keys).size===keys.length){const labels:Partial<Record<ClueKey,string>>={name:'姓名',age:'年齡',year:'死亡年份',job:'職業',death:'死因'};return reply(keys.flatMap(k=>labels[k]?[labels[k]!,fact(k)]:[fact(k)]),keys.map(fact));}}
 // Questions about other modeled facts. Color is distinct from a general hobby.
 const genderQuestion=q.replace(/^(?:碟仙|靈體|亡靈|鬼魂)(?:大人)?(?:你|您)?/,'').replace(/^(?:你|您)(?:的)?/,'').replace(/^(?:生前|以前|活著時)/,'').replace(/(?:嗎|呢|呀|啊|吧)$/,'');
 if(/^(?:是|屬於|為)?(?:男的女的|男生女生|男還是女|女還是男|什麼性別|甚麼性別|哪種性別|哪個性別|性別(?:是|為)?(?:什麼|甚麼|哪種|哪個|為何|如何)?|男(?:性|生|人|的)?(?:還是|或是|是)女(?:性|生|人|的)?|女(?:性|生|人|的)?(?:還是|或是|是)男(?:性|生|人|的)?|男女|男女性別)$/.test(genderQuestion))return reply([p.gender]);
 const genderClaim=genderQuestion.match(/^(?:是|是不是|是否是|是否為|為|屬於|是個)(男|女)(?:性|生|人|的)?$/);if(genderClaim)return reply([genderClaim[1]===p.gender?'是':'否']);
 if(/^(?:你|您|靈體)?(?:有(?:家人|親人|親戚)嗎|是否有(?:家人|親人)|有沒有(?:家人|親人))$/.test(q))return reply(['有',p.family],['有']);
 if(/^(?:你|您|靈體)?(?:家人(?:是誰|有誰)|(?:還有|有)哪些家人|(?:你的)?親人是誰)$/.test(q))return reply([p.family]);
 if(/^(?:你|您|靈體)?(?:最)?喜歡(?:什麼|哪種|哪個)顏色$/.test(q))return reply([p.color]);
 if(/^(?:你|您|靈體)?(?:死|去世|過世|死亡)(?:在)?(?:哪裡|何處|什麼地方)(?:的)?$|^(?:你|您)?(?:在)?(?:哪裡|何處|什麼地方)(?:死|去世|死亡)(?:的)?$/.test(q))return guarded&&!repeated&&!mem.known.has('death')&&hashText(`${p.name}|${q}|${history.length}`)%100<20?reply(['不願說']):reply([p.deathPlace]);
 if(/^(?:你|您|靈體)?(?:是誰害死|被誰害死|誰殺了你|兇手是誰|凶手是誰|是被殺的嗎|被殺了嗎|有人害死你嗎|有人害你嗎)$/.test(q))return reply(['否',p.death],['否']);
 // Known yes/no claims, including synonyms. For negated or alternative claims,
 // prefer the explicit fact to an ambiguous yes/no. Never infer unknown facts.
 if(/嗎$|是不是|是否|有沒有|對不對|還是/.test(q)){
  const gender=q.match(/^(?:你|您)(?:是|是不是|是否是|不是)(男|女)(?:性|生|人|的)?(?:嗎|對不對)?$/);if(gender)return /不是/.test(q)&&!/是不是/.test(q)?reply([p.gender]):reply([gender[1]===p.gender?'是':'否']);
  const name=q.match(/^(?:你|您)(?:叫|名叫|是不是叫|是叫)([\p{Script=Han}]{2,4})嗎$/u);if(name)return reply([name[1]===p.name?'是':'否']);
  const num=q.match(/^(?:你|您)(?:是|今年|死時|去世時)?(\d{1,4})(歲|年)(?:死的|去世|死亡)?嗎$/);if(num)return reply([Number(num[1])===(num[2]==='歲'?p.age:p.year)?'是':'否']);
  const fields=['death','job','object','relation','fear','like','place'] as const;
  const context:Record<typeof fields[number],RegExp>={death:/死|過世|身亡|去世/,job:/職業|工作|生前|從事|你是/,object:/物品|東西|遺失|找|重要/,relation:/想念|等待|重要|掛念|家人/,fear:/怕|恐懼/,like:/喜歡|愛好/,place:/住|居住/};
  const matches=fields.flatMap(k=>context[k].test(q)?[...new Set(SPIRIT_CASES.map(c=>c[k]))].filter(v=>[v,...(aliases[v]??[])].some(a=>q.includes(a))).map(v=>({k,v})):[]);
  const keys=[...new Set(matches.map(m=>m.k))];if(keys.length===1){const k=keys[0],d=disposition(k);if(d.kind==='withhold')return reply([d.value]);if(matches.length>1||/不是|不喜歡|不怕|或者|還是/.test(q.replace(/是不是/g,'')))return reply([d.value]);return reply([matches[0].v===d.value?'是':'否']);}
  if(/喜歡.*(?:紅色|藍色|白色|綠色|紫色|黃色)/.test(q)){const colors=COLOR_POOL.filter(c=>q.includes(c));if(colors.length===1)return reply([colors[0]===p.color?'是':'否']);}
 }
 // Multi-turn references use the latest meaningful topic, not just the immediately
 // preceding generic follow-up. Explicit personal references use that player's topic.
 if(followup.test(q)||/^(?:我剛才|我之前)(?:問的|說的)?(?:為什麼|後來呢|那件事呢)$/.test(q)||/^(?:那)?(?:他|她|那個人|那件東西|那件物品)(?:呢|是誰|是什麼)$/.test(q)){
  const topic=/我剛|我之前/.test(q)?mem.personal??mem.latest:mem.latest??mem.personal;
  if(/他|她|那個人/.test(q))return reply([fact('relation')]);if(/東西|物品/.test(q))return reply([fact('object')]);
  if(topic==='death')return reply(deathDetails(),[fact('death')]);
  if(topic==='wish'||topic==='object'||topic==='relation')return reply([p.relation,p.object],[p.wish]);
  if(topic)return reply([fact(topic)]);return reply(['再問一次'],['不知']);
 }
 if(/(?:剛才|剛剛|之前|上次)(?:你)?(?:回答|說)了?什麼|你剛剛說什麼/.test(q)&&mem.last)return reply(['之前說',...mem.last.answer],mem.last.answer,['記得']);
 if(/記得|剛才|之前|上次/.test(q)&&mem.last){const topic=mem.personal??mem.latest;if(topic)return reply(['記得',fact(topic)],[fact(topic)]);return reply(['記得']);}
 if(/^(?:平常|平時|生前)?(?:都)?(?:做些什麼|做什麼消遣|有什麼興趣|有什麼嗜好|興趣是什麼|嗜好是什麼|休閒活動)$/.test(address))return reply([p.pastime]);
 if(/故事|發生了什麼|發生過什麼|當時怎樣|生前經歷|死前/.test(q)){if(guarded)return reply([fact('death')]);return reply([...deathDetails(),p.object],[p.death,p.object],[p.death]);}
 if(/誰害|被殺|謀殺|兇手|凶手|有人害/.test(q))return reply(['否',p.death],['否']);
 if(/幫你|幫助你|需要什麼|怎麼幫|如何幫|救你/.test(q))return guarded?reply(['不必'],[fact('wish')]):reply(['幫我',p.wish],[p.wish],[p.object]);
 if(/想念|掛念|等待誰|等誰/.test(q))return guarded?reply([fact('relation')]):reply(['思念',p.relation],[p.relation]);
 if(/離開|安息|送仙|走嗎/.test(q)&&departure!==undefined)return departure>=65?reply(['願意'],['好']):departure>=40?reply(['還沒',p.wish],['還沒']):reply(['不願'],['還沒']);
 if(/離開|安息|送仙|走嗎/.test(q))return guarded?reply(['不願'],['還沒']):trust>=70?reply(['願意',p.wish],['願意']):reply(['還沒',p.wish],['還沒']);
 if(questionAttitude(question)==='kind'&&/謝謝|感謝|抱歉|對不起/.test(q))return guarded?reply(['不必']):reply([p.motion==='angry'?'夠了':'謝謝'],['好']);
 if(/心情|感覺|恨我們|生氣|開心|難過|害怕嗎/.test(q))return guarded?reply([p.personality.name==='膽怯型'?'害怕':'憤怒']):trust>=70?reply(['放心'],['謝謝']):tone();
 if(/^(?:你好|您好|在嗎|你在嗎|碟仙在嗎)$/.test(q))return reply(['你好'],['是']);
 if(questionAttitude(question)==='hostile')return reply([p.personality.name==='膽怯型'?'害怕':'憤怒']);
 // Unknown domains get clarification, not an arbitrary unrelated secret object.
 if(/天氣|顏色|聲音|日期|時間|現實|^我(?:的|是)/.test(q))return unknown();
 const fallback:Record<string,string[]>={溫柔型:['不好說','問別的'],憂鬱型:['不想聊','不好說'],暴躁型:['別鬧','勿問'],狡猾型:['你猜','不好說'],怨恨型:['不想回答','勿問'],膽怯型:['不敢說','不知'],傲慢型:['不關我事','不想回答'],童真型:['好有趣','你猜'],理性型:['不知','不好說'],神秘型:['無可奉告','你猜'],冷漠型:['不想聊','不關我事'],混亂型:['記不清','不知']};
 const options=fallback[p.personality.name]??['不知'];const roll=hashText(`${p.name}|${q}|${history.length}`)%100;
 // Unknown free conversation: redirect explicitly to an actual story thread rather than pretend to understand.
 if(!repeated&&roll<(strategy==='cooperate'||strategy==='hint'?0:5))return reply([options[roll%options.length]],['不知']);
 // Continue the last meaningful subject or explicitly introduce another topic.
 const thread=mem.latest??mem.personal;
 const continuation=thread==='death'?['想說',...deathDetails()]:thread==='object'?['想說',p.wish]:thread==='wish'?['想說',p.relation,p.object]:thread==='relation'?['思念',p.relation]:thread==='job'?['生前',p.job,p.pastime]:undefined;
 const topics:readonly string[][]=[['問我吧','生前',p.job],['想說',p.relation],['想說',p.wish],['想說',p.pastime],['想說',p.death]];
 const last=mem.last?.answer.join('');
 const start=hashText(`${p.name}|topic|${history.length}`)%topics.length;
 const rotated=topics.slice(start).concat(topics.slice(0,start)).filter(words=>words.join('')!==last);
 if(strategy==='hint'&&last!==['想說',p.wish].join(''))rotated.unshift(['想說',p.wish]);
 return reply(...(continuation&&continuation.join('')!==last?[continuation]:[]),...rotated,['問我吧'],['不知']);
}
