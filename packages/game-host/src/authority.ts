import {navigationBank} from '../../physics/src/board';
import {discoverClue,discoveredView,CLUE_FIELDS,type ClueKey} from '../../spirit-ai/src/discovery';
import {planDialogue} from '../../spirit-ai/src/dialogue';
import {makePublicDeck,decodeCategoryBank} from '../../semantic-engine/src/categories';
import {generateSpiritProfile,publicSpiritProfile,validProfileSeed,PROFILE_VERSION,type SpiritProfile} from '../../spirit-ai/src/profile';
import {SpiritDriver,SPIRIT_PERSONALITIES,spiritTemper} from './spirit-driver';
import {NetworkSaucer,validInput} from '../../physics/src/network-saucer';
import {spiritRelationship} from '../../game-core/src/spirit-attitude';
import { GameCore, type RandomSource } from '../../game-core/src/index';
import { viewForAuthenticatedPeer } from './index';
import { maxManipulators } from '../../shared-protocol/src/constants';
import type { MatchRules } from '../../shared-protocol/src/game';
import type { Member } from '../../network-webrtc/src/room';
export class RoomAuthority {
  private core: GameCore;
  private ids: Set<string>;
  revision=0;
  private phaseRevision=0;
  private ballots=new Map<string,string[]>();
  private ritualBallots=new Set<string>();
  private transition(before:string){if(this.core.publicView().phase!==before){this.phaseRevision=this.revision;this.ballots.clear();this.ritualBallots.clear();}}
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
    if(active.length>0&&active.every(p=>this.ritualBallots.has(p.id))){this.core.attemptRitual();this.ballots.clear();this.ritualBallots.clear();this.phaseRevision=this.revision+1;return;}
    const counts=new Map<string,number>();for(const [id,b] of this.ballots){if(this.ritualBallots.has(id))continue;const k=JSON.stringify(b);counts.set(k,(counts.get(k)??0)+1);}
    const winner=[...counts].find(([,n])=>n>active.length/2);const selected=winner?JSON.parse(winner[0]) as string[]:null;
    if(final)this.core.resolveFinal(selected===null?null:{activeManipulatorIds:selected});else this.core.applyVoteDecision(selected?.[0]??null);
  }
  private saucer?:NetworkSaucer;
  private spirit?:SpiritDriver;
  private spiritSaucer?:NetworkSaucer;
  private profileSeed?:number;
  private profile?:SpiritProfile;
  private discovered=new Set<ClueKey>();
  private lastPageChange=-Infinity;
  private pageHoldUntil=-Infinity;
  private spiritStyle=SPIRIT_PERSONALITIES[Math.floor(Math.random()*SPIRIT_PERSONALITIES.length)];
  private departed=new Set<string>();
  private departure?:{id:number;until:number;fatal:boolean};
  private briefingUntil:number;
  private reconnect?:{since:number;until:number;ids:string[]};
  setReconnect(ids:readonly string[],until:number,now:number){
    const active=[...new Set(ids)].filter(id=>this.ids.has(id)&&!this.departed.has(id)).sort();
    if(this.core.publicView().phase==='RESULT')return false;
    const old=this.reconnect;
    if(!active.length){if(!old)return false;const elapsed=Math.max(0,now-old.since);this.core.delayDiscussion(elapsed);if(this.briefingUntil)this.briefingUntil+=elapsed;if(this.departure)this.departure.until+=elapsed;this.saucer?.resumeAfterPause(this.revision+1);this.reconnect=undefined;}
    else {if(old&&old.until===until&&old.ids.join('|')===active.join('|'))return false;this.reconnect={since:old?.since??now,until,ids:active};}
    this.revision++;this.phaseRevision=this.revision;return true;
  }
  get paused(){return !!this.reconnect||!!this.departure||this.briefingUntil>0;}
  depart(ids:readonly string[],now:number){
    if(this.core.publicView().phase==='RESULT')return false;
    const fresh=ids.filter(id=>this.ids.has(id)&&!this.departed.has(id));if(!fresh.length)return false;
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
    if(!restoredCore){for(const m of members)this.core.addPlayer(m.id,m.name);this.core.start(rules);this.setSpiritProfile(crypto.getRandomValues(new Uint32Array(1))[0]);}
  }
  private setSpiritProfile(seed:number){this.profileSeed=seed;this.profile=generateSpiritProfile(seed);this.spiritStyle=this.profile.motion;}
  /** Internal capture only. Restore and persistence require a separately fenced protocol. */
  checkpoint(nowMono:number,nowWall:number){return structuredClone({schema:1 as const,room:this.room,hostId:this.hostId,capturedAt:nowWall,ids:[...this.ids],revision:this.revision,phaseRevision:this.phaseRevision,core:this.core.checkpoint(),ballots:[...this.ballots.entries()],ritualBallots:[...this.ritualBallots],spiritStyle:this.spiritStyle,profileSeed:this.profileSeed,profileVersion:this.profileSeed===undefined?undefined:PROFILE_VERSION,discovered:[...this.discovered],departed:[...this.departed],departure:this.departure,reconnect:this.reconnect,briefingUntil:this.briefingUntil,saucer:this.saucer?.checkpoint(nowMono),spirit:this.spiritSaucer===this.saucer?this.spirit?.checkpoint():undefined});}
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
    a.ids=new Set(c.ids);a.revision=c.revision+1;a.phaseRevision=a.revision;a.ballots=new Map(c.ballots);a.ritualBallots=new Set(c.ritualBallots);a.spiritStyle=c.spiritStyle;if(c.profileSeed!==undefined){a.setSpiritProfile(c.profileSeed);if(a.spiritStyle!==c.spiritStyle)throw Error('Inconsistent spirit profile');}if(c.discovered?.length){if(!a.profile||c.discovered.some(k=>!s.history.some(h=>discoverClue(a.profile!,h.question,h.answer)?.key===k)))throw Error('Invalid discovery evidence');a.discovered=new Set(c.discovered);}a.departed=new Set(c.departed);a.briefingUntil=c.briefingUntil?c.briefingUntil+shift:0;
    if(c.departure)a.departure={...c.departure,until:c.departure.until+shift};
    if(c.reconnect)a.reconnect={...c.reconnect,since:c.reconnect.since+shift,until:c.reconnect.until+shift};
    if(s.phase==='ANSWER'&&c.saucer){const players=s.players.map(p=>({name:p.name,missing:p.status==='MISSING'}));a.saucer=NetworkSaucer.restore(room,a.revision,players,nowMono,c.saucer);if(c.spirit&&!core.hasActiveManipulator()){a.spirit=SpiritDriver.restore(c.spirit,players,nowMono,Math.random,a.saucer.deck);a.spiritSaucer=a.saucer;}}
    return a;
  }
  view(id:string){const peer=viewForAuthenticatedPeer(this.core,id);const profile=this.profile;const disclose=peer.publicState.phase==='RESULT'||peer.privateState?.faction==='MANIPULATOR';return {kind:'game-view' as const,room:this.room,revision:this.revision,...peer,spiritClues:profile?publicSpiritProfile(profile):undefined,spiritDiscoveries:profile?discoveredView(profile,this.discovered):undefined,spiritBriefing:profile&&disclose?structuredClone(profile):undefined,phaseRevision:this.phaseRevision,hostTime:Date.now(),departure:this.departure,reconnect:this.reconnect?{...this.reconnect,ids:[...this.reconnect.ids]}:undefined,briefingUntil:this.briefingUntil,vote:{submitted:this.ballots.has(id),count:this.ballots.size}};}
  receive(id:string,raw:unknown){
    if(this.paused||this.departed.has(id)||!this.ids.has(id)||typeof raw!=='string'||raw.length>2048)throw Error('Invalid command');
    const p=JSON.parse(raw);const before=this.core.publicView().phase;
    if(!p||p.kind!=='game-command'||p.room!==this.room||'playerId' in p||!Number.isSafeInteger(p.revision))throw Error('Invalid command');
    const scoped=(p.action==='ready'||p.action==='vote')&&p.phaseRevision===this.phaseRevision&&p.phase===before&&p.revision>=this.phaseRevision&&p.revision<=this.revision;
    if(p.revision!==this.revision&&!scoped||p.phaseRevision!==undefined&&(p.action==='ready'||p.action==='vote')&&!scoped||p.action==='vote'&&!scoped)throw Error('Invalid or stale command');
    if(p.action==='question'&&typeof p.text==='string'&&p.text.length<=300)this.core.submitQuestion(id,p.text);
    else if(p.action==='board-page')throw Error('Select category or page with the saucer');
    else if(p.action==='ready'&&typeof p.ready==='boolean')this.core.setReady(id,p.ready);
    else if(p.action==='vote')this.cast(id,p.choices,p.ritual);
    else throw Error('Unsupported command');
    this.revision++;this.transition(before);
    if(p.action==='question'){this.saucer=undefined;this.lastPageChange=this.pageHoldUntil=-Infinity;}
  }
  private ensureSaucer(now:number){if(this.core.phase!=='ANSWER'){this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;return;}if(this.saucer)return this.saucer;const s=this.core.publicView();return this.saucer=new NetworkSaucer(this.room,this.revision,s.players.map(p=>({name:p.name,missing:p.status==='MISSING'})),now,this.profile?makePublicDeck(s.currentQuestion??'',publicSpiritProfile(this.profile).traits,`${this.room}:${s.round}:${s.history.length}`,this.profile.clue):undefined);}
  saucerInput(id:string,p:unknown,now:number){if(this.paused||this.departed.has(id)||!this.ids.has(id)||!validInput(p)||!this.core.canManipulate(id))return;this.ensureSaucer(now)?.input(id,p,now);}
  stepSaucer(now:number){
    if(this.paused)return;const saucer=this.ensureSaucer(now);if(!saucer)return;
    const autonomous=!this.core.hasActiveManipulator(),beforeLayout=saucer.layoutRevision;
    if(autonomous){if(this.spiritSaucer!==saucer){const state=this.core.publicView(),relationship=spiritRelationship(state.history,state.questionerId,state.currentQuestion??'');this.spiritSaucer=saucer;this.spirit=new SpiritDriver(state.currentQuestion??'',state.players.map(p=>({name:p.name,missing:p.status==='MISSING'})),this.spiritStyle,now,Math.random,state.answer.length>0,this.profile&&saucer.deck?planDialogue(state.currentQuestion??'',this.profile,saucer.deck,state.history,state.questionerId,this.core.spiritRage,state.players):undefined,spiritTemper(relationship.trust,relationship.hostility,this.core.spiritRage));}if(now>=this.pageHoldUntil)this.spirit!.drive(saucer,now);}else{this.spirit=undefined;this.spiritSaucer=undefined;}
    const {frame,confirmed}=saucer.step(now,id=>this.core.canManipulate(id));let changed=saucer.layoutRevision!==beforeLayout,finished=false;
    if(confirmed&&(!autonomous||this.spirit!.confirm(confirmed))){const word=confirmed.text;if(confirmed.id.startsWith('control-')){const bank=navigationBank(saucer.bank,confirmed);if(bank!==undefined){if(saucer.switchBank(bank)){changed=true;this.spirit?.resetTarget();}}else if(word==='續言')saucer.nextBank();else if(word==='重述'){this.core.undoWord();changed=true;}else if(word==='止語'){this.finishTestAnswer();changed=true;finished=true;}}else{this.core.appendConfirmedWord(word,confirmed.id.startsWith('player-'));changed=true;}}
    if(changed&&!finished)this.revision++;return {frame:saucer.layoutRevision!==beforeLayout?{...frame,bank:saucer.bank,layoutRevision:saucer.layoutRevision,position:{...saucer.position},target:null,elapsed:0,locked:false}:{...frame,bank:saucer.bank},changed};
  }
  finishTestAnswer(){if(this.paused)throw Error('Ritual paused');const before=this.core.publicView().phase;this.core.finishAnswer(Date.now());const record=this.core.publicView().history.at(-1);if(this.profile&&record){const found=discoverClue(this.profile,record.question,record.answer);if(found)this.discovered.add(found.key);}this.saucer=undefined;this.revision++;this.transition(before);}
  tick(now:number){if(this.reconnect)return false;if(this.departure)return this.finishDeparture(now);if(this.briefingUntil){if(now<this.briefingUntil)return false;this.briefingUntil=0;this.revision++;this.phaseRevision=this.revision;return true;}const before=this.core.publicView().phase;this.core.tick(now);if(before!==this.core.publicView().phase){this.revision++;this.transition(before);return true;}return false;}
  abort(){if(this.core.publicView().phase!=='RESULT'){this.departure=undefined;this.reconnect=undefined;this.briefingUntil=0;const before=this.core.publicView().phase;this.core.abort();this.revision++;this.transition(before);}}
}
