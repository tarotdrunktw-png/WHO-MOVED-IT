import {spiritStrategy} from '../../spirit-ai/src/strategy';
import {generateSpiritProfile} from '../../spirit-ai/src/profile';
import {RoomAuthority} from './authority';
import type {RandomSource} from '../../game-core/src/index';
export const TRAINING_MEMBERS=[{id:'student',name:'練習者'},...['阿晴','阿哲','阿岑'].map((name,i)=>({id:'bot'+i,name}))];
/** Offline guided zero-manipulator match. Uses the same authority and physical dwell as a real room. */
export class TrainingSession {
 private a:RoomAuthority; private mono=0;private speechWall?:number;
 constructor(random?:RandomSource,private spontaneous=false,manipulator=false){this.a=new RoomAuthority('offline-training','student',TRAINING_MEMBERS,{mode:'UNKNOWN',manipulatorWeights:manipulator?[0,1]:[1,0],maxRounds:2,sacrificeProbability:.5},manipulator?()=>.999999:random);if(manipulator){this.a.enableIntro();for(const m of TRAINING_MEMBERS){this.send(m.id,'intro-profile',{});this.send(m.id,'intro-mission',{});}}if(spontaneous)this.a.enableSpontaneous();}
 get view(){return this.a.view('student');}
 debugBrain(){const c=this.a.checkpoint(this.mono,Date.now());if(c.profileSeed===undefined)return undefined;const decision=spiritStrategy(generateSpiritProfile(c.profileSeed),this.view.publicState,c.core.rage,{tests:c.handTestState.history,speech:c.spontaneousState.history,verdicts:c.verdictMemory,shared:c.deductionState.shared});return {decision,trace:c.brainTrace,planned:c.spirit?.tokens.map(t=>t.text)??[]};}
 private send(id:string,action:string,fields:object){const v=this.a.view(id);this.a.receive(id,JSON.stringify({kind:'game-command',room:'offline-training',revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action,...fields}));}
 skill(skill:string){this.send('student','skill',{skill});}
 input(packet:unknown){this.a.saucerInput('student',packet,this.mono);}
 shareSense(serial:number){this.send('student','share-sense',{serial});}
 focus(){this.send('student','focus',{});}
 handTest(target:string){const s=this.view.publicState;if(s.phase!=='DISCUSSION')throw Error('不在討論階段');for(const p of s.players.filter(p=>p.status==='ACTIVE')){if(this.a.handTesting)break;this.send(p.id,'hand-test',{target});}}
 question(text:string){if(this.view.publicState.questionerId!=='student')throw Error('還未輪到你');this.send('student','question',{text});}
 botQuestion(){const s=this.view.publicState;if(s.phase!=='QUESTION'||!s.questionerId||s.questionerId==='student')throw Error('目前不是練習玩家的回合');const questions=['你生前的職業是什麼？','你最重要的物品是什麼？','你怎麼死的？','你最害怕什麼？','你幾歲？','你叫什麼名字？','你有家人嗎？','我們可以怎麼幫你？'];this.send(s.questionerId,'question',{text:questions[s.history.length%questions.length]});}
 step(ticks=4,wall=Date.now()){if(this.a.interrupting||this.view.deduction.focusUntil||this.spontaneous&&this.view.publicState.phase==='QUESTION')this.a.tick(wall);let result:ReturnType<RoomAuthority['stepSaucer']>;if(this.a.interrupting){const dt=Math.max(0,wall-(this.speechWall??wall));this.speechWall=wall;return this.a.stepSaucer(this.mono+=dt);}this.speechWall=undefined;const count=Math.max(1,Math.min(12,Math.floor(ticks)));for(let i=0;i<count;i++){if(this.view.publicState.phase!=='ANSWER')break;result=this.a.stepSaucer(this.mono+=16);}return result;}
 ready(){const s=this.view.publicState;if(s.phase!=='DISCUSSION')throw Error('不在討論階段');for(const p of s.players.filter(p=>p.status==='ACTIVE'))this.send(p.id,'ready',{ready:true});}
 vote(choices:string[],ritual=false){const s=this.view.publicState;if(s.phase!=='VOTE'&&s.phase!=='FINAL_JUDGEMENT')throw Error('不在公審階段');if(choices.includes('student'))throw Error('練習不放逐自己');for(const p of s.players.filter(p=>p.status==='ACTIVE'))this.send(p.id,'vote',{choices,ritual});}
}
