import {questionAttitude,spiritRelationship} from '../../game-core/src/spirit-attitude';
import type {PublicGame} from '../../shared-protocol/src/game';
import type {SpiritProfile} from './profile';
type Goal='understanding'|'wish'|'company'|'rest'|'mischief'|'revenge'|'concealment'|'respect';
export type Strategy='cooperate'|'guard'|'hint'|'misdirect';
type Policy=readonly [Goal,number,number,number,number];
// goal, willingness, honesty, sensitivity, playfulness; fictional game parameters.
const POLICIES:Record<SpiritProfile['motion'],Policy>={friendly:['understanding',90,90,25,15],quiet:['wish',70,80,55,5],angry:['respect',60,65,90,10],deceptive:['mischief',85,35,45,80],vengeful:['revenge',65,35,85,45],timid:['concealment',60,75,80,5],proud:['respect',65,70,65,15],playful:['company',95,85,25,90],rational:['rest',80,98,15,5],mysterious:['wish',75,60,40,50],distant:['rest',45,75,35,5],chaotic:['mischief',75,45,60,70]};
const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));
export class SpiritBrain {
 constructor(private readonly profile:SpiritProfile){}
 assess(g:PublicGame,rage:number){
  const [goal,willing,honest,sensitivity,play]=POLICIES[this.profile.motion];
  const relations=g.players.map(p=>{const current=p.id===g.questionerId?g.currentQuestion??'':'';const own=g.history.filter(h=>h.playerId===p.id);const questions=[...own.map(h=>h.question),...(current?[current]:[])];return {id:p.id,...spiritRelationship(g.history,p.id,current),questions:questions.length,kind:questions.filter(q=>questionAttitude(q)==='kind').length,hostile:questions.filter(q=>questionAttitude(q)==='hostile').length};});
  const relation=relations.find(p=>p.id===g.questionerId)??{trust:50,hostility:0};
  const recent=g.history.slice(-4);const refusals=recent.filter(h=>/^(?:不知|不知道|不想聊|不想回答|不願說|不敢說|勿問|不好說|無可奉告|記不清)$/.test(h.answer.join(''))).length;
  const anger=clamp(rage+relation.hostility*sensitivity/200-(relation.trust-50)/4);
  const willingness=clamp(willing+(relation.trust-50)*.35-anger*.25+refusals*12);
  const honesty=clamp(honest+(relation.trust-50)*.2-anger*.18);
  const scores:Record<Strategy,number>={cooperate:willingness+honesty/2+refusals*15,guard:anger+sensitivity/2-willingness/3,hint:goal==='wish'||goal==='understanding'?80+relation.trust/4:45+play/4,misdirect:play+(100-honesty)/2+(goal==='revenge'?20:0)-refusals*30};
  const strategy=(Object.keys(scores) as Strategy[]).reduce((a,b)=>scores[b]>scores[a]?b:a);
  return {goal,relations,anger,willingness,honesty,playfulness:play,strategy,scores,temper:Math.max(.8,Math.min(1.3,1+(anger-25)/250+(strategy==='guard'?.035:strategy==='cooperate'?-.025:0)))};
 }
}
