import {questionAttitude} from './spirit-attitude';
import { GAME, maxManipulators } from '../../shared-protocol/src/constants';
import type { Faction, Fate, FinalVerdict, MatchRules, Outcome, PrivatePlayer, PublicGame, QuestionRecord, Phase } from '../../shared-protocol/src/game';
interface Player { id: string; name: string; faction: Faction; fate: Fate; }
export type RandomSource = () => number;
export function secureRandom(): number { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; }
function requireThat(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
function normalizeName(name: string): string {
  const n = name.trim().normalize('NFC');
  requireThat(n && !/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(n), 'Invalid name');
  requireThat([...new Intl.Segmenter('zh-Hant', {granularity:'grapheme'}).segment(n)].length <= GAME.nameMaxGraphemes, 'Name too long');
  return n;
}
/** Authority-only state. Never serialize this instance to a peer. */
export class GameCore {
  #players: Player[] = [];
  #phase: Phase = 'LOBBY'; #round = 0; #rules: MatchRules | null = null;
  #queue: string[] = []; #question: string | null = null; #answer: string[] = [];
  #history: QuestionRecord[] = []; #ready = new Set<string>(); #deadline: number | null = null;
  #outcome: Outcome | null = null;
  #rage=25; #ritualAttempted=false; #ritualFailed=false;
  #adjustRage(delta:number){this.#rage=Math.max(0,Math.min(100,this.#rage+delta));}
  constructor(private readonly random: RandomSource = secureRandom) {}
  #draw(): number { const v=this.random(); requireThat(Number.isFinite(v)&&v>=0&&v<1,'Invalid RNG'); return v; }
  #expect(phase: Phase) { requireThat(this.#phase===phase, `Expected ${phase}, got ${this.#phase}`); }
  #active() { return this.#players.filter(p=>p.fate==='ACTIVE'); }
  #player(id: string) { const p=this.#players.find(p=>p.id===id); requireThat(p,'Unknown player'); return p; }
  #activePlayer(id:string) { const p=this.#player(id); requireThat(p.fate==='ACTIVE','Player missing'); return p; }
  addPlayer(id:string,name:string) {
    this.#expect('LOBBY'); const n=normalizeName(name);
    requireThat(id.trim() && !this.#players.some(p=>p.id===id||p.name.toLocaleLowerCase()===n.toLocaleLowerCase()),'Duplicate or invalid player');
    requireThat(this.#players.length<GAME.maxPlayers,'Room full');
    this.#players.push({id,name:n,faction:'SEEKER',fate:'ACTIVE'});
  }
  start(rules:MatchRules) {
    this.#expect('LOBBY'); const max=maxManipulators(this.#players.length); const w=[...rules.manipulatorWeights];
    requireThat(w.length===max+1 && w.every(v=>Number.isFinite(v)&&v>=0)&&Number.isFinite(w.reduce((a,b)=>a+b,0))&&w.some(v=>v>0),'Invalid weights');
    requireThat(rules.mode==='UNKNOWN'||rules.mode==='CLASSIC','Invalid mode');
    requireThat(rules.mode!=='CLASSIC'||w[0]===0,'Classic requires manipulator');
    requireThat(Number.isInteger(rules.maxRounds)&&rules.maxRounds>0,'Invalid round cap');
    requireThat(rules.sacrificeProbability>=0&&rules.sacrificeProbability<=1,'Invalid sacrifice probability');
    let r=this.#draw()*w.reduce((a,b)=>a+b,0); let count=w.length-1;
    for(let i=0;i<w.length;i++){r-=w[i];if(r<0){count=i;break;}}
    const shuffled=[...this.#players];
    for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(this.#draw()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
    for(const p of shuffled.slice(0,count))p.faction='MANIPULATOR';
    this.#rules={...rules,manipulatorWeights:w}; this.#rage=15+Math.floor(this.#draw()*21); this.#nextRound();
  }
  #nextRound(){this.#round++;this.#ritualAttempted=false;this.#ritualFailed=false;this.#queue=this.#active().map(p=>p.id);this.#question=null;this.#answer=[];this.#ready.clear();this.#deadline=null;this.#phase='QUESTION';}
  submitQuestion(id:string,text:string){this.#expect('QUESTION');this.#activePlayer(id);requireThat(id===this.#queue[0],'Not your turn');requireThat(text.trim(),'Empty question');this.#question=text.trim();const attitude=questionAttitude(this.#question);if(attitude==='hostile')this.#adjustRage(10);else if(attitude==='kind')this.#adjustRage(-10);this.#answer=[];this.#phase='ANSWER';}
  // Called only by future authoritative dwell engine; never directly by remote peer.
  appendConfirmedWord(word:string,literal=false){this.#expect('ANSWER');requireThat(word.trim()&&(literal||(!GAME.answerControls.some(c=>c===word)&&word!=='送仙')),'Invalid word');this.#answer.push(word);}
  undoWord(){this.#expect('ANSWER');this.#answer.pop();}
  finishAnswer(now:number){this.#expect('ANSWER');requireThat(Number.isFinite(now),'Invalid time');this.#history.push({playerId:this.#queue.shift()!,question:this.#question!,answer:[...this.#answer]});this.#question=null;this.#answer=[];if(this.#queue.length){this.#phase='QUESTION';}else{this.#phase='DISCUSSION';this.#deadline=now+GAME.discussionMs;}}
  setReady(id:string,ready:boolean){this.#expect('DISCUSSION');this.#activePlayer(id);if(ready)this.#ready.add(id);else this.#ready.delete(id);if(this.#active().every(p=>this.#ready.has(p.id)))this.#openVote();}
  tick(now:number){requireThat(Number.isFinite(now),'Invalid time');if(this.#phase==='DISCUSSION'&&this.#deadline!==null&&now>=this.#deadline)this.#openVote();}
  #openVote(){this.#deadline=null;this.#ready.clear();this.#phase=this.#round===this.#rules!.maxRounds?'FINAL_JUDGEMENT':'VOTE';}
  // Aggregation policy is pending: only an already validated host decision enters here.
  applyVoteDecision(id:string|null){this.#expect('VOTE');if(id!==null){const p=this.#activePlayer(id);p.fate=this.#draw()<this.#rules!.sacrificeProbability?'SACRIFICED':'BANISHED';this.#adjustRage(15);}
    if(this.#active().length<2){this.#phase='FINAL_JUDGEMENT';return;}
    if(this.#rules!.mode==='CLASSIC'&&!this.#active().some(p=>p.faction==='MANIPULATOR')){this.#end('SEEKERS_WIN');return;}
    this.#nextRound();
  }
  /** Sensitive authority-only checkpoint. Never include in public/peer views. */
  checkpoint(){return structuredClone({schema:1 as const,players:this.#players,phase:this.#phase,round:this.#round,rules:this.#rules,queue:this.#queue,question:this.#question,answer:this.#answer,history:this.#history,ready:[...this.#ready],deadline:this.#deadline,outcome:this.#outcome,rage:this.#rage,ritualAttempted:this.#ritualAttempted,ritualFailed:this.#ritualFailed});}
  /** Restore a trusted authority checkpoint without re-dealing roles or replaying votes. */
  static restore(input:unknown,random:RandomSource=secureRandom,shiftMs=0):GameCore {
    const c=structuredClone(input) as ReturnType<GameCore['checkpoint']>;
    const integer=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
    const str=(v:unknown,n:number)=>typeof v==='string'&&v.length>0&&v.length<=n;
    requireThat(c?.schema===1&&Array.isArray(c.players)&&c.players.length>=4&&c.players.length<=6&&Number.isFinite(shiftMs),'Invalid checkpoint');
    const ids=new Set<string>(), names=new Set<string>();
    for(const p of c.players){requireThat(str(p.id,128)&&str(p.name,256)&&normalizeName(p.name)===p.name&&!ids.has(p.id)&&!names.has(p.name.toLocaleLowerCase())&&['SEEKER','MANIPULATOR'].includes(p.faction)&&['ACTIVE','BANISHED','SACRIFICED'].includes(p.fate),'Invalid checkpoint player');ids.add(p.id);names.add(p.name.toLocaleLowerCase());}
    const r=c.rules,max=maxManipulators(c.players.length);
    requireThat(r&&['CLASSIC','UNKNOWN'].includes(r.mode)&&Array.isArray(r.manipulatorWeights)&&r.manipulatorWeights.length===max+1&&r.manipulatorWeights.every(x=>Number.isFinite(x)&&x>=0)&&r.manipulatorWeights.some(x=>x>0)&&Number.isFinite(r.manipulatorWeights.reduce((a,b)=>a+b,0))&&(r.mode!=='CLASSIC'||r.manipulatorWeights[0]===0)&&integer(r.maxRounds,1,100)&&Number.isFinite(r.sacrificeProbability)&&r.sacrificeProbability>=0&&r.sacrificeProbability<=1,'Invalid checkpoint rules');
    const count=c.players.filter(p=>p.faction==='MANIPULATOR').length;
    requireThat(count<=max&&r.manipulatorWeights[count]>0,'Invalid checkpoint roles');
    const idList=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=ids.size&&new Set(v).size===v.length&&v.every(x=>ids.has(x));
    const words=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=4096&&v.every(x=>str(x,256));
    requireThat(['QUESTION','ANSWER','DISCUSSION','VOTE','FINAL_JUDGEMENT','RESULT'].includes(c.phase)&&integer(c.round,1,r.maxRounds)&&idList(c.queue)&&idList(c.ready)&&words(c.answer)&&Array.isArray(c.history)&&c.history.length<=r.maxRounds*c.players.length&&c.history.every(q=>ids.has(q.playerId)&&str(q.question,300)&&words(q.answer)),'Invalid checkpoint game state');
    requireThat((c.phase==='ANSWER'?str(c.question,300)&&c.queue.length>0:c.question===null)&& (c.phase==='QUESTION'?c.queue.length>0:true)&& (c.phase==='DISCUSSION'?typeof c.deadline==='number'&&Number.isFinite(c.deadline):c.deadline===null)&& (c.phase==='RESULT'?['SEEKERS_WIN','MANIPULATORS_WIN','ALL_LOSE','SPIRIT_WIN','EXTINCTION','ABORTED'].includes(c.outcome??''):c.outcome===null)&&integer(c.rage,0,100)&&typeof c.ritualAttempted==='boolean'&&typeof c.ritualFailed==='boolean'&&(!c.ritualFailed||c.ritualAttempted),'Invalid checkpoint phase');
    const g=new GameCore(random);g.#players=c.players;g.#phase=c.phase;g.#round=c.round;g.#rules=r;g.#queue=c.queue;g.#question=c.question;g.#answer=c.answer;g.#history=c.history;g.#ready=new Set(c.ready);g.#deadline=c.deadline===null?null:c.deadline+shiftMs;g.#outcome=c.outcome;g.#rage=c.rage;g.#ritualAttempted=c.ritualAttempted;g.#ritualFailed=c.ritualFailed;return g;
  }
  get ritualAttempted(){return this.#ritualAttempted;}
  /** Only RoomAuthority may call after unanimous, authenticated ballots. */
  attemptRitual(willingness?:number){
    requireThat(this.#phase==='VOTE'||this.#phase==='FINAL_JUDGEMENT','Invalid ritual phase');
    requireThat(!this.#ritualAttempted,'Ritual already attempted');
    this.#ritualAttempted=true;
    const roll=this.#draw();
    const danger=this.#rage>=70?Math.min(.45,(this.#rage-60)/100):0;
    if(roll<danger){for(const p of this.#active())p.fate='SACRIFICED';this.#end('SPIRIT_WIN');return;}
    const adjustment=willingness===undefined||!Number.isFinite(willingness)?0:(Math.max(0,Math.min(100,willingness))-50)*.003;
    const success=Math.min(.95,Math.max(.05,1-this.#rage/100+adjustment));
    if(!this.hasActiveManipulator()&&roll<danger+(1-danger)*success){this.#end('SEEKERS_WIN');return;}
    this.#ritualFailed=true;this.#adjustRage(15);
  }
  // Provisional exact active-set verdict; historical count is intentionally not required.
  resolveFinal(verdict:FinalVerdict|null){this.#expect('FINAL_JUDGEMENT');const ids=verdict?.activeManipulatorIds; if(ids){requireThat(new Set(ids).size===ids.length,'Duplicate verdict');for(const id of ids)this.#activePlayer(id);requireThat(ids.length<=maxManipulators(this.#players.length),'Too many suspects');}
    const active=this.#active().filter(p=>p.faction==='MANIPULATOR');const correct=!!ids&&ids.length===active.length&&active.every(p=>ids.includes(p.id));this.#end(correct?'SEEKERS_WIN':this.#players.some(p=>p.faction==='MANIPULATOR')?'MANIPULATORS_WIN':'ALL_LOSE');
  }
  depart(ids:readonly string[],now:number,fatal=false){
    if(this.#phase==='RESULT'||this.#phase==='LOBBY')return;
    const current=this.#queue[0];const lost=new Set(ids);
    for(const id of ids){const p=this.#player(id);if(p.fate==='ACTIVE')p.fate='SACRIFICED';this.#ready.delete(id);}
    if(fatal)return;
    if(this.#phase==='ANSWER'&&current&&lost.has(current))this.finishAnswer(now);
    this.#queue=this.#queue.filter(id=>!lost.has(id));
    if(this.#phase==='QUESTION'&&!this.#queue.length){this.#phase='DISCUSSION';this.#deadline=now+GAME.discussionMs;}
    if(this.#phase==='DISCUSSION'&&this.#active().every(p=>this.#ready.has(p.id)))this.#openVote();
  }
  delayDiscussion(ms:number){if(this.#deadline!==null)this.#deadline+=ms;}
  endExtinction(){requireThat(this.#phase!=='LOBBY'&&this.#phase!=='RESULT','Invalid extinction');for(const p of this.#active())p.fate='SACRIFICED';this.#end('EXTINCTION');}
  abort(){requireThat(this.#phase!=='RESULT','Already finished');this.#end('ABORTED');}
  #end(outcome:Outcome){this.#phase='RESULT';this.#outcome=outcome;this.#deadline=null;this.#ready.clear();this.#queue=[];this.#question=null;this.#answer=[];}
  canManipulate(id:string){const p=this.#player(id);return this.#phase==='ANSWER'&&p.fate==='ACTIVE'&&p.faction==='MANIPULATOR';}
  // Lightweight authority-only hot-path access; do not clone accumulated Q&A at 60 Hz.
  /** Authority-only; never include in peer views. */
  get spiritRage(){return this.#rage;}
  get phase(){return this.#phase;}
  get completedQuestions(){return this.#history.length;}
  hasActiveManipulator(){return this.#players.some(p=>p.fate==='ACTIVE'&&p.faction==='MANIPULATOR');}
  publicView():PublicGame{return {phase:this.#phase,round:this.#round,players:this.#players.map(p=>({id:p.id,name:p.name,status:p.fate==='ACTIVE'?'ACTIVE':'MISSING'})),questionerId:this.#phase==='QUESTION'||this.#phase==='ANSWER'?this.#queue[0]??null:null,history:this.#history.map(q=>({...q,answer:[...q.answer]})),currentQuestion:this.#question,answer:[...this.#answer],readyIds:[...this.#ready],discussionDeadline:this.#deadline,outcome:this.#outcome,ritual:{attempted:this.#ritualAttempted,failed:this.#ritualFailed,atmosphere:this.#rage>=70?'ominous':this.#rage>=40?'uneasy':'quiet'}};}
  privateView(id:string):PrivatePlayer{requireThat(this.#phase!=='LOBBY','Not started');const p=this.#player(id);return {id:p.id,faction:p.faction,fate:p.fate};}
  reveal():PrivatePlayer[]{this.#expect('RESULT');return this.#players.map(p=>({id:p.id,faction:p.faction,fate:p.fate}));}
}
