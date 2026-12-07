import type {SpiritProfile} from './profile';
import type {ClueKey,DiscoveredClue} from './discovery';
import {normalizeQuestion,discoverClue} from './discovery';
import type {QuestionRecord} from '../../shared-protocol/src/game';
import type {HorrorKind} from '../../shared-protocol/src/horror';
export type StoryChapter={id:string;title:string;text:string;unlocked:boolean;prompt:string};
/** Public chapters consume ONLY verified public fields. No profile seed, private history or faction. */
export function storyChapters(clues:readonly DiscoveredClue[]):StoryChapter[]{
 const k=new Map(clues.map(c=>[c.key,c.value]));
 const chapter=(id:string,title:string,fields:ClueKey[],prompt:string,render:()=>string):StoryChapter=>{const unlocked=fields.every(f=>k.has(f));return {id,title,unlocked,prompt,text:unlocked?render():'記憶尚未拼合。'};};
 return [chapter('life','第一章・生前的足跡',['job','place'],'你生前的職業是什麼？你生前住在哪裡？',()=>`曾在${k.get('place')}生活，從事${k.get('job')}。`),chapter('bond','第二章・牽掛之物',['object','relation'],'你最重要的物品是什麼？你最掛念誰？',()=>`${k.get('object')}是與${k.get('relation')}有關的紀念物。`),chapter('end','第三章・最後一年',['year','death'],'你哪一年去世？你的死因是什麼？',()=>`${k.get('year')}年，因${k.get('death')}離世。`),chapter('wish','第四章・未完的約定',['wish'],'你的心願是什麼？',()=>`仍有一件事未完成：${k.get('wish')}。`)];
}
const motifs:Record<SpiritProfile['death'],readonly HorrorKind[]>={溺水:['cold','breath'],火災:['candle','extinguish'],疾病:['sigh','breath'],交通意外:['knock','silence'],工安意外:['knock','vibration'],地震:['vibration','shadow'],海難:['cold','whisper'],墜落意外:['shadow','vibration']};
export function storyEventMotifs(p:SpiritProfile,record:QuestionRecord|undefined):readonly HorrorKind[]{const found=record&&discoverClue(p,record.question,record.answer);if(!found)return [];return found.key==='death'?motifs[p.death]:found.key==='wish'?['whisper','sigh','candle']:found.key==='object'||found.key==='relation'?['whisper','shadow']:[];}
/** New, narrow fictional-history questions, never unlock facts by themselves. */
export function storyReply(question:string,p:SpiritProfile):string[]|undefined{
 const q=normalizeQuestion(question).replace(/^(?:碟仙|靈體)?(?:你|您)?(?:的)?/,'');
 if(/^(?:生前的生活在哪裡|生前在哪裡工作|以前在哪裡生活)$/.test(q))return [p.place,p.job];
 if(/^(?:紀念物跟誰有關|遺物跟誰有關|重要物品跟誰有關)$/.test(q))return [p.relation];
 if(/^(?:最後的約定是什麼|未完成的約定是什麼|最後想完成什麼)$/.test(q))return [p.wish];
 if(/^(?:離世時在什麼地方|最後所在的地方是哪裡)$/.test(q))return [p.deathPlace];
 return undefined;
}
export function storyEnding(p:SpiritProfile,outcome:string|null|undefined){return `${p.event}\n${outcome==='SEEKERS_WIN'?'這場儀式已結束，往事終於被聽見。':outcome==='SPIRIT_WIN'?'儀式未能如願結束，這段記憶仍未安息。':outcome==='MANIPULATORS_WIN'?'玩家未能識破操盤，故事仍被謊言籠罩。':'這段故事隨本局儀式結束而封存。'}`;}
