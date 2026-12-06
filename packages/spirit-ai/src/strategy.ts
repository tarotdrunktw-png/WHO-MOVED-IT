import {SpiritBrain,type Strategy} from './brain';
import type {SpiritProfile} from './profile';
import type {PublicGame} from '../../shared-protocol/src/game';
import {discoverClue} from './discovery';
export type VerdictMemory={round:number;choices:string[]|null;ritual:boolean};
export type Situation={verdicts?:readonly VerdictMemory[];tests?:readonly {round:number;moved:boolean;cancelled:boolean}[];speech?:readonly {answer:readonly string[]}[]; shared?:readonly {sharedRound:number;by:string;candidates:readonly string[]}[]};
export type DecisionKind='answer'|'speech'|'hand-test'|'ritual';
export type DecisionTrace={kind:DecisionKind;round:number;turn:number;strategy:Strategy;goal:string;detail:string};
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
/** Decisions use public match history and the fictional profile, never a target's secret faction. */
export function spiritStrategy(p:SpiritProfile,g:PublicGame,rage:number,situation:Situation={}){
 const brain=new SpiritBrain(p).assess(g,rage),known=new Set(g.history.flatMap(h=>{const c=discoverClue(p,h.question,h.answer);return c?[c.key]:[];}));
 const tests=(situation.tests??[]).filter(t=>!t.cancelled),recent=tests.slice(-3),speech=situation.speech??[];
 const accusations=[...g.history.slice(-g.players.length*2).map(h=>h.question),g.currentQuestion??''].filter(q=>/操盤|內鬼|控制碟子|在騙|誰在動/.test(q)).length;
 const verdicts=(situation.verdicts??[]).slice(-3),pressure=verdicts.filter(v=>!v.ritual&&v.choices?.length).length,ritualInterest=verdicts.filter(v=>v.ritual).length;
 const shared=(situation.shared??[]).filter(r=>r.sharedRound===g.round);const collaboration=Math.min(1,new Set(shared.map(r=>r.by)).size/Math.max(1,g.players.filter(p=>p.status==='ACTIVE').length));
 const progress=known.size/12,meanTrust=brain.relations.reduce((sum,r)=>sum+r.trust,0)/Math.max(1,brain.relations.length);
 const wishKnown=known.has('wish'),scores={...brain.scores};
 if(brain.goal==='wish'&&!wishKnown)scores.hint+=14;
 if(brain.goal==='revenge'||brain.goal==='mischief')scores.misdirect+=Math.min(24,accusations*4+pressure*6);
 if(brain.goal==='understanding'&&progress<.5)scores.cooperate+=12;
 if(brain.anger>=65)scores.guard+=(brain.anger-55)*.4;
 if(brain.goal==='rest'&&ritualInterest)scores.cooperate+=8;
 // Public cooperation influences fictional temperament, never the actual roles of participants.
 if(brain.goal==='understanding'||brain.goal==='rest')scores.cooperate+=collaboration*8;
 if(brain.goal==='mischief'||brain.goal==='revenge')scores.misdirect+=collaboration*8;
 const strategy=(Object.keys(scores) as Strategy[]).reduce((a,b)=>scores[b]>scores[a]?b:a);
 const completion=brain.goal==='wish'?Number(wishKnown):brain.goal==='understanding'?progress:brain.goal==='respect'?meanTrust/100:brain.goal==='company'?Math.min(1,g.history.length/12):brain.goal==='rest'?1:brain.goal==='concealment'?1-progress:Math.min(1,accusations/4);
 const departure=clamp(Math.round(42+completion*28+(meanTrust-50)*.25-brain.anger*.35+(brain.goal==='rest'?25:0)-(brain.goal==='revenge'||brain.goal==='mischief'?18:0)-pressure*3+ritualInterest*3),10,90);
 // Keep event availability symmetric between human and autonomous rounds.
 const speechChance=clamp(.48+brain.playfulness*.002+accusations*.015+(strategy==='hint'?.08:0)-Math.min(.12,speech.slice(-2).filter(h=>h.answer.length<=1).length*.06),.36,.78);
 // Zero mode remains noisy, but repeated autonomous reactions need not implicate a single seat.
 const handMove=clamp(.66+(strategy==='cooperate'?.12:strategy==='misdirect'?-.10:strategy==='guard'?-.13:0)+(recent.length?(recent.at(-1)!.moved?-.08:.10):0),.42,.86);
 const senseSpread=clamp((brain.goal==='understanding'||brain.goal==='rest'?.85:.55)+(strategy==='misdirect'?-.2:0),.35,.9);
 return {...brain,strategy,scores,progress,accusations,pressure,collaboration,completion,departure,speechChance,handMove,senseSpread};
}
/** Bounded, authority-only decision trace. Inputs already persist in the main checkpoint. */
export function validateDecisionTrace(raw:unknown,maxRounds:number,maxTurns:number):DecisionTrace[]{
 if(!Array.isArray(raw)||raw.length>32||raw.some(r=>!r||!['answer','speech','hand-test','ritual'].includes(r.kind)||!Number.isInteger(r.round)||r.round<1||r.round>maxRounds||!Number.isInteger(r.turn)||r.turn<0||r.turn>maxTurns||!['cooperate','guard','hint','misdirect'].includes(r.strategy)||!['understanding','wish','company','rest','mischief','revenge','concealment','respect'].includes(r.goal)||typeof r.detail!=='string'||r.detail.length>160))throw Error('Invalid spirit decision trace');
 return raw.map(r=>({kind:r.kind,round:r.round,turn:r.turn,strategy:r.strategy,goal:r.goal,detail:r.detail}));
}

export function validateVerdictMemory(raw:unknown,maxRounds:number,ids:readonly string[]):VerdictMemory[]{
 if(!Array.isArray(raw)||raw.length>8||raw.some(r=>!r||!Number.isInteger(r.round)||r.round<1||r.round>maxRounds||typeof r.ritual!=='boolean'||r.choices!==null&&(!Array.isArray(r.choices)||r.choices.length>2||new Set(r.choices).size!==r.choices.length||r.choices.some((id:unknown)=>typeof id!=='string'||!ids.includes(id)))||r.ritual&&(!Array.isArray(r.choices)||r.choices.length!==0)))throw Error('Invalid verdict memory');
 return raw.map(r=>({round:r.round,choices:r.choices===null?null:[...r.choices],ritual:r.ritual}));
}
