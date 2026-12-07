import {storyEventMotifs} from '../../spirit-ai/src/narrative';
import {individualScore} from './assessment';
import {planHorror,horrorRandom,horrorView,restoreHorror,type HorrorState,type HorrorSource} from './horror';
import {spiritStrategy,validateDecisionTrace,validateVerdictMemory,type DecisionTrace,type DecisionKind,type VerdictMemory} from '../../spirit-ai/src/strategy';
import {HandTest,HAND_TEST_MS} from './hand-test';
import {Deduction} from './deduction';
import {navigationBank} from '../../physics/src/board';
import {discoverClue,discoveredView,CLUE_FIELDS,type ClueKey} from '../../spirit-ai/src/discovery';
import {planDialogue} from '../../spirit-ai/src/dialogue';
import {makePublicDeck,decodeCategoryBank} from '../../semantic-engine/src/categories';
import {generateSpiritProfile,publicSpiritProfile,validProfileSeed,PROFILE_VERSION,type SpiritProfile} from '../../spirit-ai/src/profile';
import {SpiritDriver,SPIRIT_PERSONALITIES,spiritTemper} from './spirit-driver';
import {NetworkSaucer,validInput} from '../../physics/src/network-saucer';
import {spiritRelationship} from '../../game-core/src/spirit-attitude';
import {SPONTANEOUS_MS,SPONTANEOUS_CHANCE,SPONTANEOUS_DELAY_MIN,SPONTANEOUS_DELAY_MAX,planSpontaneous,type SpontaneousSpeech,type SpontaneousRecord} from './spontaneous';
import { GameCore, secureRandom, type RandomSource } from '../../game-core/src/index';
import { viewForAuthenticatedPeer } from './index';
import { maxManipulators } from '../../shared-protocol/src/constants';
import type { MatchRules } from '../../shared-protocol/src/game';
import type { Member } from '../../network-webrtc/src/room';
export class RoomAuthority {
  private core: GameCore;
  private archiveId:string|undefined=crypto.getRandomValues(new Uint32Array(4)).join("-");
  private deduction=new Deduction();
  private handTest=new HandTest();
  get handTesting(){return !!this.handTest.active;}
  private endHandTest(cancelled=false){if(!this.handTest.finish(cancelled))return false;this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;this.revision++;this.phaseRevision=this.revision;return true;}
  private spontaneousEnabled=false;
  private spontaneousRandom:RandomSource=secureRandom;
  private spontaneousDue?:number;
  private spontaneousUsed=false;
  private spontaneous?:SpontaneousSpeech;
  private spontaneousHistory:SpontaneousRecord[]=[];
  /** Enabled in actual multiplayer sessions; explicit opt-in for deterministic core tests. */
  enableSpontaneous(random:RandomSource=secureRandom){this.spontaneousEnabled=true;this.spontaneousRandom=random;}
  get interrupting(){return !!this.spontaneous||this.handTesting;}
  private endSpontaneous(cosmetic=false,wall=Date.now()){const e=this.spontaneous;if(!e)return false;const s=this.core.publicView();this.deduction.finish(s,'speech',this.decision()?.senseSpread);this.spontaneousHistory.push({id:e.id,after:s.history.length,round:s.round,answer:[...e.words,'...']});if(cosmetic&&!this.paused&&s.phase==='QUESTION')this.planHorrorEvent('speech',wall);this.spontaneous=undefined;this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;this.revision++;this.phaseRevision=this.revision;return true;}
  private tickSpontaneous(now:number){
    if(this.spontaneous){if(now>=this.spontaneous.until||this.core.phase!=='QUESTION')return this.endSpontaneous(now>=this.spontaneous.until,now);return false;}
    if(!this.spontaneousEnabled||this.paused||this.core.phase!=='QUESTION'||this.spontaneousUsed)return false;
    if(this.spontaneousDue===undefined){if(this.spontaneousRandom()>=(this.decision()?.speechChance??SPONTANEOUS_CHANCE)){this.spontaneousUsed=true;return false;}this.spontaneousDue=now+SPONTANEOUS_DELAY_MIN+Math.floor(this.spontaneousRandom()*(SPONTANEOUS_DELAY_MAX-SPONTANEOUS_DELAY_MIN));return false;}
    if(now<this.spontaneousDue)return false;
    this.spontaneousUsed=true;this.spontaneousDue=undefined;this.deduction.resetMotion();this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;
    this.revision++;this.phaseRevision=this.revision;this.spontaneous={id:this.revision,until:now+SPONTANEOUS_MS,words:[],stopped:false};return true;
  }
  private canMove(id:string){if(this.handTest.active){const p=this.core.privateView(id);return id!==this.handTest.active.target&&p.fate==='ACTIVE'&&p.faction==='MANIPULATOR';}if(!this.spontaneous)return !this.deduction.ghostAt(this.core.phase,this.core.completedQuestions)&&this.core.canManipulate(id);const p=this.core.privateView(id);return !this.spontaneous.stopped&&p.fate==='ACTIVE'&&p.faction==='MANIPULATOR';}

  private ids: Set<string>;
  revision=0;
  private phaseRevision=0;
  private ballots=new Map<string,string[]>();
  private ritualBallots=new Set<string>();
  private transition(before:string){if(this.core.publicView().phase!==before){this.phaseRevision=this.revision;this.deduction.finishMatch(this.core.publicView());this.ballots.clear();this.ritualBallots.clear();}}
  private cast(id:string,choices:unknown,ritual:unknown){
    const s=this.core.publicView(),final=s.phase==='FINAL_JUDGEMENT';
    if((!final&&s.phase!=='VOTE')||this.core.privateView(id).fate!=='ACTIVE'||this.ballots.has(id)||!Array.isArray(choices)||choices.length>(final?maxManipulators(s.players.length):1)||new Set(choices).size!==choices.length||!choices.every(c=>typeof c==='string'&&s.players.some(p=>p.id===c&&p.status==='ACTIVE')))throw Error('Invalid ballot');
    if(ritual!==undefined&&typeof ritual!=='boolean')throw Error('Invalid ballot');
    if(ritual===true){if(this.core.ritualAttempted||choices.length!==0)throw Error('Invalid ritual ballot');this.ritualBallots.add(id);}
    this.ballots.set(id,[...choices].sort());
    this.resolveBallots();
  }
  private resolveBallots(){const s=this.core.publicView(),final=s.phase==='FINAL_JUDGEMENT';if(!final&&s.phase!=='VOTE')return;
    const active=s.players.filter(p=>p.status==='ACTIVE');if(!active.every(p=>this.ballots.has(p.id)))return;
    if(active.length>0&&active.every(p=>this.ritualBallots.has(p.id))){const d=this.decision();this.trace('ritual',`willingness=${d?.departure??50}`);this.deduction.clearBallotScores();this.core.attemptRitual(d?.departure);this.planHorrorEvent('ritual',Date.now(),d);this.rememberVerdict({round:s.round,choices:[],ritual:true});this.ballots.clear();this.ritualBallots.clear();this.phaseRevision=this.revision+1;return;}
    const counts=new Map<string,number>();for(const [id,b] of this.ballots){if(this.ritualBallots.has(id))continue;const k=JSON.stringify(b);counts.set(k,(counts.get(k)??0)+1);}
    const winner=[...counts].find(([,n])=>n>active.length/2);const selected=winner?JSON.parse(winner[0]) as string[]:null;
    const retry=final&&selected===null&&!this.verdictMemory.some(v=>v.round===s.round&&!v.ritual&&v.choices===null);
    this.rememberVerdict({round:s.round,choices:selected,ritual:false});
    if(retry){this.ballots.clear();this.ritualBallots.clear();this.deduction.clearBallotScores();this.phaseRevision=this.revision+1;return;}
    if(final){const actual=active.filter(p=>this.core.privateView(p.id).faction==='MANIPULATOR').map(p=>p.id);for(const [id,choices] of this.ballots)if(active.some(p=>p.id===id)&&!this.ritualBallots.has(id))this.deduction.recordBallot(id,s,choices.length===actual.length&&actual.every(x=>choices.includes(x)));this.core.resolveFinal(selected===null?null:{activeManipulatorIds:selected});}else this.core.applyVoteDecision(selected?.[0]??null);
  }
  private saucer?:NetworkSaucer;
  private spirit?:SpiritDriver;
  private spiritSaucer?:NetworkSaucer;
  private profileSeed?:number;
  private profile?:SpiritProfile;
  private brainTrace:DecisionTrace[]=[];
  private horrorState?:HorrorState;
  private planHorrorEvent(source:HorrorSource,now:number,decision=this.decision()){
    if(!this.profile||!decision)return;const g=this.core.publicView();
    const next=planHorror(g,this.profile.motion,decision,source,this.revision+1,now,this.horrorState,horrorRandom(`horror-v1:${this.profileSeed}:${g.round}:${g.history.length}:${source}`),source==='answer'?storyEventMotifs(this.profile,g.history.at(-1)):[]);
    if(next)this.horrorState=next;
  }
  private verdictMemory:VerdictMemory[]=[];
  private rememberVerdict(v:VerdictMemory){this.verdictMemory.push(v);this.verdictMemory=this.verdictMemory.slice(-8);}
  private publishedSaucer?:NetworkSaucer;
  private decision(){const g=this.core.publicView();return this.profile?spiritStrategy(this.profile,g,this.core.spiritRage,{tests:this.handTest.view(this.hostId,g).history,speech:this.spontaneousHistory,verdicts:this.verdictMemory,shared:this.deduction.sharedEvidence()}):undefined;}
  private trace(kind:DecisionKind,detail:string){const d=this.decision();if(!d)return;const g=this.core.publicView();this.brainTrace.push({kind,round:g.round,turn:g.history.length,strategy:d.strategy,goal:d.goal,detail:detail.slice(0,160)});this.brainTrace=this.brainTrace.slice(-32);}

  private discovered=new Set<ClueKey>();
  private lastPageChange=-Infinity;
  private pageHoldUntil=-Infinity;
  private spiritStyle=SPIRIT_PERSONALITIES[Math.floor(Math.random()*SPIRIT_PERSONALITIES.length)];
  private departed=new Set<string>();
  private departure?:{id:number;until:number;fatal:boolean};
  private briefingUntil:number;
  private intro?:{profile:string[];mission:string[]};
  enableIntro(){if(this.intro||this.core.phase!=='QUESTION'||this.core.publicView().history.length)throw Error('Invalid intro');this.intro={profile:[],mission:[]};this.deduction.diversify();}
  private introPending(){return !!this.intro&&this.core.phase!=='RESULT'&&[...this.ids].some(id=>!this.departed.has(id)&&!this.intro!.mission.includes(id));}
  private introView(id:string){if(!this.introPending())return undefined;const active=[...this.ids].filter(x=>!this.departed.has(x));return {stage:this.intro!.mission.includes(id)?'waiting' as const:this.intro!.profile.includes(id)?'mission' as const:'profile' as const,confirmed:active.filter(x=>this.intro!.mission.includes(x)).length,total:active.length};}

  private reconnect?:{since:number;until:number;ids:string[]};
  setReconnect(ids:readonly string[],until:number,now:number){
    const active=[...new Set(ids)].filter(id=>this.ids.has(id)&&!this.departed.has(id)).sort();
    if(this.core.publicView().phase==='RESULT')return false;
    const old=this.reconnect;if(active.length&&this.handTesting)this.endHandTest(true);
    if(!active.length){if(!old)return false;const elapsed=Math.max(0,now-old.since);if(this.spontaneousDue!==undefined)this.spontaneousDue+=elapsed;this.deduction.delay(elapsed);this.core.delayDiscussion(elapsed);if(this.briefingUntil)this.briefingUntil+=elapsed;if(this.departure)this.departure.until+=elapsed;this.saucer?.resumeAfterPause(this.revision+1);this.reconnect=undefined;}
    else {if(old&&old.until===until&&old.ids.join('|')===active.join('|'))return false;this.reconnect={since:old?.since??now,until,ids:active};}
    this.revision++;this.phaseRevision=this.revision;return true;
  }
  get paused(){return !!this.reconnect||!!this.departure||this.briefingUntil>0||this.introPending();}
  depart(ids:readonly string[],now:number){
    if(this.core.publicView().phase==='RESULT')return false;
    const fresh=ids.filter(id=>this.ids.has(id)&&!this.departed.has(id));if(!fresh.length)return false;
    this.endSpontaneous();this.endHandTest(true);
    for(const id of fresh)this.departed.add(id);
    const fatal=this.ids.size-this.departed.size<4;
    if(fatal)this.briefingUntil=0;
    const before=this.core.publicView().phase;
    if(!fatal){this.core.depart(fresh,now);for(const [id,choices] of this.ballots)if(this.departed.has(id)||choices.some(c=>this.departed.has(c))){this.ballots.delete(id);this.ritualBallots.delete(id);}}
    else { this.core.depart(fresh,now,true);this.ballots.clear();this.ritualBallots.clear(); }
    this.saucer=undefined;this.revision++;this.transition(before);
    const until=now+5000;this.core.delayDiscussion(Math.max(0,until-(this.departure?.until??now)));
    this.departure={id:this.revision,until,fatal};return true;
  }
  private finishDeparture(now:number){if(!this.departure||now<this.departure.until)return false;const fatal=this.departure.fatal;this.departure=undefined;const before=this.core.publicView().phase;if(fatal)this.core.endExtinction();else if(before==='VOTE'||before==='FINAL_JUDGEMENT')this.resolveBallots();this.revision++;this.transition(before);this.phaseRevision=this.revision;return true;}

  constructor(readonly room:string, readonly hostId:string, members:Member[], rules:MatchRules, random?:RandomSource, briefingMs=0,restoredCore?:GameCore){
    this.briefingUntil=briefingMs>0?Date.now()+briefingMs:0;
    if(members[0]?.id!==hostId)throw Error('Invalid host');
    this.core=restoredCore??new GameCore(random); this.ids=new Set(members.map(m=>m.id));
    if(!restoredCore){for(const m of members)this.core.addPlayer(m.id,m.name);this.core.start(rules);this.deduction.assign(members.filter(m=>this.core.privateView(m.id).faction==='MANIPULATOR').map(m=>m.id));this.setSpiritProfile(crypto.getRandomValues(new Uint32Array(1))[0]);}
  }
  private setSpiritProfile(seed:number){this.profileSeed=seed;this.profile=generateSpiritProfile(seed);this.spiritStyle=this.profile.motion;}
  /** Internal capture only. Restore and persistence require a separately fenced protocol. */
  checkpoint(nowMono:number,nowWall:number){return structuredClone({schema:1 as const,archiveId:this.archiveId,room:this.room,hostId:this.hostId,capturedAt:nowWall,ids:[...this.ids],revision:this.revision,phaseRevision:this.phaseRevision,core:this.core.checkpoint(),ballots:[...this.ballots.entries()],ritualBallots:[...this.ritualBallots],spiritStyle:this.spiritStyle,brainTrace:structuredClone(this.brainTrace),verdictMemory:structuredClone(this.verdictMemory),horrorState:this.horrorState,deductionState:this.deduction.checkpoint(),handTestState:this.handTest.checkpoint(),spontaneousState:{enabled:this.spontaneousEnabled,used:this.spontaneousUsed,due:this.spontaneousDue,active:this.spontaneous,history:this.spontaneousHistory},profileSeed:this.profileSeed,profileVersion:this.profileSeed===undefined?undefined:PROFILE_VERSION,discovered:[...this.discovered],departed:[...this.departed],departure:this.departure,reconnect:this.reconnect,briefingUntil:this.briefingUntil,intro:this.intro,saucer:this.saucer?.checkpoint(nowMono),spirit:this.spiritSaucer===this.saucer?this.spirit?.checkpoint():undefined});}
  /** Server- or trusted-host-only restore. Does not itself grant authority or migrate network peers. */
  static restore(input:unknown,nowMono:number,nowWall:number,newHost?:{room:string;hostId:string},random?:RandomSource){
    const c=structuredClone(input) as ReturnType<RoomAuthority['checkpoint']>;
    const nonneg=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
    if(c?.schema!==1||typeof c.room!=='string'||!c.room||!nonneg(c.revision)||!nonneg(c.phaseRevision)||c.phaseRevision>c.revision||!Number.isFinite(c.capturedAt)||!Number.isFinite(nowMono)||!Number.isFinite(nowWall)||!nonneg(c.briefingUntil)||!SPIRIT_PERSONALITIES.includes(c.spiritStyle))throw Error('Invalid authority checkpoint');
    if(c.profileSeed!==undefined&&(!validProfileSeed(c.profileSeed)||c.profileVersion!==PROFILE_VERSION))throw Error('Invalid spirit profile seed');
    if(c.discovered!==undefined&&(!Array.isArray(c.discovered)||c.discovered.length>CLUE_FIELDS.length||new Set(c.discovered).size!==c.discovered.length||c.discovered.some(k=>!CLUE_FIELDS.some(([key])=>key===k))))throw Error('Invalid discovered clues');
    const shift=nowWall-c.capturedAt,core=GameCore.restore(c.core,random,shift),s=core.publicView();
    const ids=s.players.map(p=>p.id),idList=(a:unknown):a is string[]=>Array.isArray(a)&&a.length<=ids.length&&new Set(a).size===a.length&&a.every(x=>ids.includes(x));
    if(!idList(c.ids)||c.ids.length!==ids.length||!ids.includes(c.hostId)||!idList(c.departed)||!idList(c.ritualBallots)||!Array.isArray(c.ballots)||c.ballots.length>ids.length||c.ballots.some(b=>!Array.isArray(b)||b.length!==2||!ids.includes(b[0])||!idList(b[1])||b[1].length>maxManipulators(ids.length))||new Set(c.ballots.map(b=>b[0])).size!==c.ballots.length||c.ritualBallots.some(id=>!c.ballots.some(b=>b[0]===id&&b[1].length===0)))throw Error('Invalid authority roster or ballots');
    if(c.reconnect&&(!idList(c.reconnect.ids)||!nonneg(c.reconnect.since)||!nonneg(c.reconnect.until)||c.reconnect.until<c.reconnect.since))throw Error('Invalid reconnect checkpoint');
    if(c.departure&&(!nonneg(c.departure.id)||!nonneg(c.departure.until)||typeof c.departure.fatal!=='boolean'))throw Error('Invalid departure checkpoint');
    const hostId=newHost?.hostId??c.hostId,room=newHost?.room??c.room;
    if(!ids.includes(hostId)||typeof room!=='string'||!room)throw Error('Invalid restored host');
    const members=[...s.players].sort((a,b)=>Number(b.id===hostId)-Number(a.id===hostId)).map(p=>({id:p.id,name:p.name}));
    const a=new RoomAuthority(room,hostId,members,c.core.rules!,random,0,core);
    if(c.archiveId!==undefined&&(!/^\d{1,10}(?:-\d{1,10}){3}$/.test(c.archiveId)))throw Error("Invalid archive id");
    a.archiveId=c.archiveId;a.ids=new Set(c.ids);a.revision=c.revision+1;a.phaseRevision=a.revision;a.ballots=new Map(c.ballots);a.ritualBallots=new Set(c.ritualBallots);a.spiritStyle=c.spiritStyle;if(c.profileSeed!==undefined){a.setSpiritProfile(c.profileSeed);if(a.spiritStyle!==c.spiritStyle)throw Error('Inconsistent spirit profile');}if(c.discovered?.length){if(!a.profile||c.discovered.some(k=>!s.history.some(h=>discoverClue(a.profile!,h.question,h.answer)?.key===k)))throw Error('Invalid discovery evidence');a.discovered=new Set(c.discovered);}a.departed=new Set(c.departed);a.briefingUntil=c.briefingUntil?c.briefingUntil+shift:0;
    if(c.intro!==undefined){if(!idList(c.intro.profile)||!idList(c.intro.mission)||c.intro.mission.some(id=>!c.intro!.profile.includes(id))||s.phase!=='QUESTION'&&s.phase!=='RESULT'&&ids.some(id=>!c.departed.includes(id)&&!c.intro!.mission.includes(id)))throw Error('Invalid intro checkpoint');a.intro=c.intro;}
    if(c.departure)a.departure={...c.departure,until:c.departure.until+shift};
    if(c.reconnect)a.reconnect={...c.reconnect,since:c.reconnect.since+shift,until:c.reconnect.until+shift};
    if(c.verdictMemory!==undefined)a.verdictMemory=validateVerdictMemory(c.verdictMemory,c.core.rules!.maxRounds,ids);
    if(c.horrorState!==undefined)a.horrorState=restoreHorror(c.horrorState,s,c.revision);
    if(c.brainTrace!==undefined)a.brainTrace=validateDecisionTrace(c.brainTrace,c.core.rules!.maxRounds,c.core.rules!.maxRounds*ids.length);
    if(c.deductionState!==undefined)a.deduction=Deduction.restore(c.deductionState,ids,c.core.rules!.maxRounds,ids.filter(id=>core.privateView(id).faction==='MANIPULATOR'));else a.deduction.assign(ids.filter(id=>core.privateView(id).faction==='MANIPULATOR'));
    if(shift>0)a.deduction.delay(shift);
    if(c.handTestState!==undefined){a.handTest=HandTest.restore(c.handTestState,s,ids,c.core.rules!.maxRounds);if(a.handTest.active&&(nowWall>=a.handTest.active.until||newHost&&(newHost.hostId!==c.hostId||newHost.room!==c.room)))a.endHandTest(true);}
    const x=c.spontaneousState;
    if(x!==undefined){
      const validWords=(words:unknown):words is string[]=>Array.isArray(words)&&words.length<=8&&words.every(w=>typeof w==='string'&&w.length>0&&w.length<=256&&w!=='...');
      if(typeof x.enabled!=='boolean'||typeof x.used!=='boolean'||x.due!==undefined&&(!nonneg(x.due)||x.used)||!Array.isArray(x.history)||x.history.length>c.core.rules!.maxRounds*ids.length||x.history.some((h,i)=>!h||!nonneg(h.id)||h.id>c.revision||i>0&&(h.id<=x.history[i-1].id||h.after<x.history[i-1].after)||!nonneg(h.after)||h.after>s.history.length||!nonneg(h.round)||h.round<1||h.round>s.round||!Array.isArray(h.answer)||h.answer.at(-1)!=='...'||!validWords(h.answer.slice(0,-1)))||x.active&&(!x.enabled||!x.used||x.due!==undefined||s.phase!=='QUESTION'||!nonneg(x.active.id)||x.active.id>c.revision||x.active.id<=(x.history.at(-1)?.id??-1)||!nonneg(x.active.until)||x.active.until>c.capturedAt+SPONTANEOUS_MS||typeof x.active.stopped!=='boolean'||!validWords(x.active.words)))throw Error('Invalid spontaneous speech checkpoint');
      a.spontaneousEnabled=x.enabled;a.spontaneousUsed=x.used;a.spontaneousDue=x.due===undefined?undefined:x.due+shift;a.spontaneous=x.active;a.spontaneousHistory=x.history;
      // Real-time deadline: do not grant extra speaking time after a host handoff.
      if(a.spontaneous&&nowWall>=a.spontaneous.until)a.endSpontaneous();
    }
    if((s.phase==='ANSWER'||a.spontaneous||a.handTesting)&&c.saucer){const players=s.players.map(p=>({name:p.name,missing:p.status==='MISSING'}));a.saucer=NetworkSaucer.restore(room,a.revision,players,nowMono,c.saucer);a.publishedSaucer=a.saucer;if(c.spirit&&(!core.hasActiveManipulator()||a.deduction.ghost(s))){a.spirit=SpiritDriver.restore(c.spirit,players,nowMono,Math.random,a.saucer.deck);a.spiritSaucer=a.saucer;}}
    return a;
  }
  view(id:string){const peer=viewForAuthenticatedPeer(this.core,id);const profile=this.profile;const d=this.deduction.view(id,peer.publicState);const score=peer.privateState?individualScore(peer.publicState,peer.privateState,{valid:d.clues.filter(r=>r.candidates.length===2).length,shared:d.shared.filter(r=>r.by===id).length,mission:d.mission?.done,ballot:d.ballotCorrect,contributed:(d.audit??[]).filter(r=>r.human.includes(id)).length}):undefined;const disclose=peer.publicState.phase==='RESULT'||peer.privateState?.faction==='MANIPULATOR';return {kind:'game-view' as const,room:this.room,revision:this.revision,...peer,resultArchiveId:peer.publicState.phase==='RESULT'&&score?this.archiveId:undefined,deduction:d,score,handTest:this.handTest.view(id,peer.publicState),...(this.spontaneousEnabled?{spontaneous:this.spontaneous?structuredClone(this.spontaneous):undefined,spontaneousHistory:structuredClone(this.spontaneousHistory)}:{}),spiritClues:profile?publicSpiritProfile(profile):undefined,spiritDiscoveries:profile?discoveredView(profile,this.discovered):undefined,spiritBriefing:profile&&disclose?structuredClone(profile):undefined,phaseRevision:this.phaseRevision,hostTime:Date.now(),horrorEvent:horrorView(this.horrorState,peer.publicState,id,Date.now()),departure:this.departure,reconnect:this.reconnect?{...this.reconnect,ids:[...this.reconnect.ids]}:undefined,briefingUntil:this.briefingUntil,intro:this.introView(id),vote:{submitted:this.ballots.has(id),count:this.ballots.size,...(peer.publicState.phase==='FINAL_JUDGEMENT'&&this.verdictMemory.some(v=>v.round===peer.publicState.round&&!v.ritual&&v.choices===null)?{runoff:true}:{})}};}
  receive(id:string,raw:unknown,wall=Date.now()){
    if(this.spontaneous||this.handTesting||this.departed.has(id)||!this.ids.has(id)||typeof raw!=='string'||raw.length>2048)throw Error('Invalid command');
    const p=JSON.parse(raw);const before=this.core.publicView().phase;
    if(!p||p.kind!=='game-command'||p.room!==this.room||'playerId' in p||!Number.isSafeInteger(p.revision))throw Error('Invalid command');
    if(p.action==='intro-profile'||p.action==='intro-mission'){
      if(!this.introPending()||this.briefingUntil||this.reconnect||this.departure||p.phase!=='QUESTION'||before!=='QUESTION'||p.phaseRevision!==this.phaseRevision||p.revision<this.phaseRevision||p.revision>this.revision)throw Error('Invalid intro confirmation');
      const list=p.action==='intro-profile'?this.intro!.profile:this.intro!.mission;
      if(p.action==='intro-mission'&&!this.intro!.profile.includes(id))throw Error('Read spirit profile first');
      if(list.includes(id))return;list.push(id);this.revision++;if(!this.introPending())this.phaseRevision=this.revision;return;
    }
    if(this.paused)throw Error('Ritual paused');
    const scoped=(p.action==='ready'||p.action==='vote'||p.action==='focus'||p.action==='hand-test'||p.action==='skill'||p.action==='share-sense')&&p.phaseRevision===this.phaseRevision&&p.phase===before&&p.revision>=this.phaseRevision&&p.revision<=this.revision;
    if(p.revision!==this.revision&&!scoped||p.phaseRevision!==undefined&&(p.action==='ready'||p.action==='vote'||p.action==='focus'||p.action==='hand-test'||p.action==='skill'||p.action==='share-sense')&&!scoped||p.action==='vote'&&!scoped)throw Error('Invalid or stale command');
    if(p.action==='question'&&typeof p.text==='string'&&p.text.length<=300)this.core.submitQuestion(id,p.text);
    else if(p.action==='skill'&&this.core.privateView(id).fate==='ACTIVE'){this.deduction.useSkill(id,p.skill,this.core.publicView());if(p.skill==='ghost'){this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;}}
    else if(p.action==='share-sense'&&Number.isSafeInteger(p.serial)&&this.core.privateView(id).fate==='ACTIVE')this.deduction.share(id,p.serial,this.core.publicView());
    else if(p.action==='focus'&&this.core.privateView(id).fate==='ACTIVE')this.deduction.start(id,this.core.publicView(),wall);
    else if(p.action==='hand-test'&&typeof p.target==='string'&&this.core.privateView(id).fate==='ACTIVE'){if(this.handTest.vote(id,p.target,this.core.publicView(),wall,secureRandom,this.decision()?.handMove)){this.trace('hand-test',`moveProbability=${this.decision()?.handMove??.7}`);this.core.delayDiscussion(HAND_TEST_MS);this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;this.phaseRevision=this.revision+1;}}
    else if(p.action==='board-page')throw Error('Select category or page with the saucer');
    else if(p.action==='ready'&&typeof p.ready==='boolean')this.core.setReady(id,p.ready);
    else if(p.action==='vote')this.cast(id,p.choices,p.ritual);
    else throw Error('Unsupported command');
    this.revision++;this.transition(before);
    if(p.action==='question'){this.deduction.resetMotion();this.spontaneousUsed=false;this.spontaneousDue=undefined;this.saucer=undefined;this.lastPageChange=this.pageHoldUntil=-Infinity;}
  }
  private ensureSaucer(now:number){if(this.core.phase!=='ANSWER'&&!this.spontaneous&&!this.handTesting){this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;return;}if(this.saucer)return this.saucer;const s=this.core.publicView();return this.saucer=new NetworkSaucer(this.room,this.revision,s.players.map(p=>({name:p.name,missing:p.status==='MISSING'})),now,this.profile?makePublicDeck(this.spontaneous?'':s.currentQuestion??'',publicSpiritProfile(this.profile).traits,`${this.room}:${s.round}:${s.history.length}${this.spontaneous?':speech:'+this.spontaneous.id:this.handTesting?':hand-test:'+s.round:''}`,this.profile.clue):undefined);}
  saucerInput(id:string,p:unknown,now:number){if(this.paused||this.departed.has(id)||!this.ids.has(id)||!validInput(p)||!this.canMove(id))return;this.ensureSaucer(now)?.input(id,p,now);}
  stepSaucer(now:number){
    if(this.paused||this.spontaneous?.stopped)return;const saucer=this.ensureSaucer(now);if(!saucer)return;
    const initial=this.publishedSaucer!==saucer;this.publishedSaucer=saucer;
    const autonomous=!this.core.hasActiveManipulator()||this.deduction.ghostAt(this.core.phase,this.core.completedQuestions),beforeLayout=saucer.layoutRevision,previous={...saucer.position};
    if(this.handTest.active){const dt=Math.max(0,Math.min(50,now-saucer.lastStepTime));if(autonomous)saucer.position=this.handTest.moveAuto(saucer.position,dt);const {frame,contributors}=saucer.step(now,id=>this.canMove(id));if(dt>0&&(autonomous||contributors.length))this.handTest.observe(Math.hypot(frame.position.x-previous.x,frame.position.y-previous.y),contributors,autonomous);return {frame:{...frame,target:null,elapsed:0,locked:false},changed:false};}

    if(autonomous){if(this.spiritSaucer!==saucer){const state=this.core.publicView(),relationship=spiritRelationship(state.history,state.questionerId,state.currentQuestion??''),decision=this.decision();this.spiritSaucer=saucer;this.trace(this.spontaneous?'speech':'answer',`temper=${decision?.temper??1}; willingness=${decision?.departure??50}`);this.spirit=new SpiritDriver(state.currentQuestion??'',state.players.map(p=>({name:p.name,missing:p.status==='MISSING'})),this.spiritStyle,now,Math.random,state.answer.length>0,this.spontaneous&&saucer.deck?planSpontaneous(saucer.deck,this.spontaneousRandom,decision?.strategy,this.profile):this.profile&&saucer.deck?planDialogue(state.currentQuestion??'',this.profile,saucer.deck,state.history,state.questionerId,this.core.spiritRage,state.players,this.spontaneousHistory,decision?.strategy,decision?.departure,this.deduction.autonomousAnswerTurns()):undefined,decision?.temper??spiritTemper(relationship.trust,relationship.hostility,this.core.spiritRage));}if(now>=this.pageHoldUntil)this.spirit!.drive(saucer,now);}else{this.spirit=undefined;this.spiritSaucer=undefined;}
    const {frame,confirmed,contributors}=saucer.step(now,id=>this.canMove(id));if(autonomous||contributors.length)this.deduction.observe(Math.hypot(frame.position.x-previous.x,frame.position.y-previous.y),contributors,autonomous);let changed=initial||saucer.layoutRevision!==beforeLayout,finished=false;
    if(confirmed&&(!autonomous||this.spirit!.confirm(confirmed))){const word=confirmed.text;if(confirmed.id.startsWith('control-')){const bank=navigationBank(saucer.bank,confirmed);if(bank!==undefined){this.deduction.confirm();if(saucer.switchBank(bank)){changed=true;this.spirit?.resetTarget();}}else if(word==='續言')saucer.nextBank();else if(word==='重述'){this.deduction.confirm(undefined,true);if(this.spontaneous)this.spontaneous.words.pop();else this.core.undoWord();changed=true;}else if(word==='止語'){this.deduction.confirm();if(this.spontaneous){this.spontaneous.stopped=true;saucer.resumeAfterPause(this.revision+1);changed=true;}else{this.finishTestAnswer();changed=true;finished=true;}}}else{if(this.spontaneous){if(this.spontaneous.words.length<8){this.spontaneous.words.push(word);this.deduction.confirm(word);}}else{this.core.appendConfirmedWord(word,confirmed.id.startsWith('player-'));this.deduction.confirm(word);}changed=true;}}
    if(changed&&!finished)this.revision++;return {frame:saucer.layoutRevision!==beforeLayout?{...frame,bank:saucer.bank,layoutRevision:saucer.layoutRevision,position:{...saucer.position},target:null,elapsed:0,locked:false}:{...frame,bank:saucer.bank},changed};
  }
  finishTestAnswer(){if(this.paused||this.spontaneous||this.handTesting||this.core.phase!=='ANSWER')throw Error('Ritual paused');const before=this.core.publicView().phase;const decision=this.decision(),wall=Date.now();this.deduction.finish(this.core.publicView(),'answer',decision?.senseSpread);this.core.finishAnswer(wall);this.planHorrorEvent('answer',wall,decision);const record=this.core.publicView().history.at(-1);if(this.profile&&record){const found=discoverClue(this.profile,record.question,record.answer);if(found)this.discovered.add(found.key);}this.saucer=undefined;this.revision++;this.transition(before);}
  tick(now:number,afterCommit=false){if(this.handTest.active){if(now>=this.handTest.active.until)return this.endHandTest(afterCommit);return false;}if(this.tickSpontaneous(now))return true;if(this.reconnect)return false;if(!this.paused&&this.deduction.tick(this.core.publicView(),now,()=>this.decision()?.senseSpread??.65)){this.revision++;return true;}if(this.departure)return this.finishDeparture(now);if(this.briefingUntil){if(now<this.briefingUntil)return false;this.briefingUntil=0;this.revision++;this.phaseRevision=this.revision;return true;}if(this.introPending())return false;const before=this.core.publicView().phase;this.core.tick(now);if(before!==this.core.publicView().phase){this.revision++;this.transition(before);return true;}return false;}
  abort(){if(this.core.publicView().phase!=='RESULT'){this.endSpontaneous();this.endHandTest(true);this.departure=undefined;this.reconnect=undefined;this.briefingUntil=0;const before=this.core.publicView().phase;this.core.abort();this.revision++;this.transition(before);}}
}
