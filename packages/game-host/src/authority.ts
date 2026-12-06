import {SpiritDriver,SPIRIT_PERSONALITIES} from './spirit-driver';
import {NetworkSaucer,validInput} from '../../physics/src/network-saucer';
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
  private transition(before:string){if(this.core.publicView().phase!==before){this.phaseRevision=this.revision;this.ballots.clear();}}
  private cast(id:string,choices:unknown){
    const s=this.core.publicView(),final=s.phase==='FINAL_JUDGEMENT';
    if((!final&&s.phase!=='VOTE')||this.core.privateView(id).fate!=='ACTIVE'||this.ballots.has(id)||!Array.isArray(choices)||choices.length>(final?maxManipulators(s.players.length):1)||new Set(choices).size!==choices.length||!choices.every(c=>typeof c==='string'&&s.players.some(p=>p.id===c&&p.status==='ACTIVE')))throw Error('Invalid ballot');
    this.ballots.set(id,[...choices].sort());
    this.resolveBallots();
  }
  private resolveBallots(){const s=this.core.publicView(),final=s.phase==='FINAL_JUDGEMENT';if(!final&&s.phase!=='VOTE')return;
    const active=s.players.filter(p=>p.status==='ACTIVE');if(!active.every(p=>this.ballots.has(p.id)))return;
    const counts=new Map<string,number>();for(const b of this.ballots.values()){const k=JSON.stringify(b);counts.set(k,(counts.get(k)??0)+1);}
    const winner=[...counts].find(([,n])=>n>active.length/2);const selected=winner?JSON.parse(winner[0]) as string[]:null;
    if(final)this.core.resolveFinal(selected===null?null:{activeManipulatorIds:selected});else this.core.applyVoteDecision(selected?.[0]??null);
  }
  private saucer?:NetworkSaucer;
  private spirit?:SpiritDriver;
  private spiritSaucer?:NetworkSaucer;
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
    if(!fatal){this.core.depart(fresh,now);for(const [id,choices] of this.ballots)if(this.departed.has(id)||choices.some(c=>this.departed.has(c)))this.ballots.delete(id);}
    else { this.core.depart(fresh,now,true);this.ballots.clear(); }
    this.saucer=undefined;this.revision++;this.transition(before);
    const until=now+5000;this.core.delayDiscussion(Math.max(0,until-(this.departure?.until??now)));
    this.departure={id:this.revision,until,fatal};return true;
  }
  private finishDeparture(now:number){if(!this.departure||now<this.departure.until)return false;const fatal=this.departure.fatal;this.departure=undefined;const before=this.core.publicView().phase;if(fatal)this.core.endExtinction();else if(before==='VOTE'||before==='FINAL_JUDGEMENT')this.resolveBallots();this.revision++;this.transition(before);this.phaseRevision=this.revision;return true;}

  constructor(readonly room:string, readonly hostId:string, members:Member[], rules:MatchRules, random?:RandomSource, briefingMs=0){
    this.briefingUntil=briefingMs>0?Date.now()+briefingMs:0;
    if(members[0]?.id!==hostId)throw Error('Invalid host');
    this.core=new GameCore(random); this.ids=new Set(members.map(m=>m.id));
    for(const m of members)this.core.addPlayer(m.id,m.name);this.core.start(rules);
  }
  view(id:string){return {kind:'game-view' as const,room:this.room,revision:this.revision,...viewForAuthenticatedPeer(this.core,id),phaseRevision:this.phaseRevision,hostTime:Date.now(),departure:this.departure,reconnect:this.reconnect?{...this.reconnect,ids:[...this.reconnect.ids]}:undefined,briefingUntil:this.briefingUntil,vote:{submitted:this.ballots.has(id),count:this.ballots.size}};}
  receive(id:string,raw:unknown){
    if(this.paused||this.departed.has(id)||!this.ids.has(id)||typeof raw!=='string'||raw.length>2048)throw Error('Invalid command');
    const p=JSON.parse(raw);const before=this.core.publicView().phase;
    if(!p||p.kind!=='game-command'||p.room!==this.room||'playerId' in p||!Number.isSafeInteger(p.revision))throw Error('Invalid command');
    const scoped=(p.action==='ready'||p.action==='vote')&&p.phaseRevision===this.phaseRevision&&p.phase===before&&p.revision>=this.phaseRevision&&p.revision<=this.revision;
    if(p.revision!==this.revision&&!scoped||p.phaseRevision!==undefined&&(p.action==='ready'||p.action==='vote')&&!scoped||p.action==='vote'&&!scoped)throw Error('Invalid or stale command');
    if(p.action==='question'&&typeof p.text==='string'&&p.text.length<=300)this.core.submitQuestion(id,p.text);
    else if(p.action==='ready'&&typeof p.ready==='boolean')this.core.setReady(id,p.ready);
    else if(p.action==='vote')this.cast(id,p.choices);
    else throw Error('Unsupported command');
    this.revision++;this.transition(before);
    if(p.action==='question')this.saucer=undefined;
  }
  private ensureSaucer(now:number){if(this.core.phase!=='ANSWER'){this.saucer=undefined;this.spirit=undefined;this.spiritSaucer=undefined;return;}if(this.saucer)return this.saucer;const s=this.core.publicView();return this.saucer=new NetworkSaucer(this.room,this.revision,s.players.map(p=>({name:p.name,missing:p.status==='MISSING'})),now);}
  saucerInput(id:string,p:unknown,now:number){if(this.paused||this.departed.has(id)||!this.ids.has(id)||!validInput(p)||!this.core.canManipulate(id))return;this.ensureSaucer(now)?.input(id,p,now);}
  stepSaucer(now:number){if(this.paused)return;const saucer=this.ensureSaucer(now);if(!saucer)return;const autonomous=!this.core.hasActiveManipulator();if(autonomous){if(this.spiritSaucer!==saucer){const state=this.core.publicView();this.spiritSaucer=saucer;this.spirit=new SpiritDriver(state.currentQuestion??'',state.players.map(p=>({name:p.name,missing:p.status==='MISSING'})),this.spiritStyle,now,Math.random,state.answer.length>0);}this.spirit!.drive(saucer,now);}else{this.spirit=undefined;this.spiritSaucer=undefined;}const {frame,confirmed}=saucer.step(now,id=>this.core.canManipulate(id));let changed=false;if(confirmed&&(!autonomous||this.spirit!.confirm(confirmed))){const word=confirmed.text;if(confirmed.id.startsWith('control-')){if(word==='續言')saucer.nextBank();else if(word==='重述'){this.core.undoWord();changed=true;}else if(word==='止語'){this.finishTestAnswer();changed=true;}}else {this.core.appendConfirmedWord(word,confirmed.id.startsWith('player-'));changed=true;}if(changed&&word!=='止語')this.revision++;}return {frame:{...frame,bank:saucer.bank},changed};}
  finishTestAnswer(){if(this.paused)throw Error('Ritual paused');const before=this.core.publicView().phase;this.core.finishAnswer(Date.now());this.saucer=undefined;this.revision++;this.transition(before);}
  tick(now:number){if(this.reconnect)return false;if(this.departure)return this.finishDeparture(now);if(this.briefingUntil){if(now<this.briefingUntil)return false;this.briefingUntil=0;this.revision++;this.phaseRevision=this.revision;return true;}const before=this.core.publicView().phase;this.core.tick(now);if(before!==this.core.publicView().phase){this.revision++;this.transition(before);return true;}return false;}
  abort(){if(this.core.publicView().phase!=='RESULT'){this.departure=undefined;this.reconnect=undefined;this.briefingUntil=0;const before=this.core.publicView().phase;this.core.abort();this.revision++;this.transition(before);}}
}
