import {HORROR_CATALOG,HORROR_DURATION,RITUAL_HORROR_DURATION,HORROR_COOLDOWN,copyHorrorCue,validHorrorCue,ritualCue,type HorrorCue,type HorrorKind,type HorrorLevel} from '../../shared-protocol/src/horror';
import type {PublicGame} from '../../shared-protocol/src/game';
import type {SpiritProfile} from '../../spirit-ai/src/profile';
import type {spiritStrategy} from '../../spirit-ai/src/strategy';
export type HorrorDecision=Pick<ReturnType<typeof spiritStrategy>,'anger'|'playfulness'|'strategy'|'relations'>;
export type HorrorSource='answer'|'speech'|'ritual';
export type HorrorState={cue:HorrorCue;recipient?:string};
const kinds=(Object.keys(HORROR_CATALOG) as HorrorKind[]).filter(k=>!ritualCue(k));
/** Every persona has a nonexclusive weighted repertoire; no event identifies a faction. */
export const HORROR_PERSONAS:Record<SpiritProfile['motion'],readonly HorrorKind[]>={
 friendly:['whisper','candle','sigh'],quiet:['sigh','cry','cold'],angry:['knock','vibration','extinguish'],deceptive:['shadow','whisper','knock'],vengeful:['extinguish','shadow','cold','vibration'],timid:['breath','cold','whisper'],proud:['knock','silence','whisper'],playful:['chuckle','knock','shadow'],rational:['candle','knock','silence'],mysterious:['whisper','shadow','cold'],distant:['silence','cold','candle'],chaotic:['vibration','shadow','chuckle','knock'],
};
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
export function horrorRandom(key:string){let h=2166136261;for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);let s=h>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function choose<T>(items:readonly T[],weights:readonly number[],random:()=>number):T{let n=clamp(random(),0,.999999999)*weights.reduce((a,b)=>a+b,0);for(let i=0;i<items.length;i++){n-=weights[i];if(n<0)return items[i];}return items[items.length-1];}
export function horrorChance(decision:HorrorDecision){return clamp(.22+decision.anger*.0048+decision.playfulness*.0008+(decision.strategy==='guard'||decision.strategy==='misdirect'?.05:0),.22,.74);}
/** One bounded cosmetic cue per eligible transition, on an independent random stream. */
export function planHorror(g:PublicGame,style:SpiritProfile['motion'],decision:HorrorDecision,source:HorrorSource,revision:number,now:number,previous:HorrorState|undefined,random:()=>number,motifs:readonly HorrorKind[]=[]):HorrorState|undefined{
 if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(revision)||revision<0||g.round<1)return;
 let kind:HorrorKind,level:HorrorLevel=decision.anger>=70?3:decision.anger>=40?2:1;
 if(source==='ritual'){
  if(!g.ritual?.attempted)return;
  if(g.outcome==='SPIRIT_WIN'){kind='collapse';level=3;}
  else if(g.outcome==='SEEKERS_WIN'){kind='release';level=1;}
  else if(g.ritual.failed){kind='fracture';level=2;}
  else return;
 }else{
  if(g.phase==='RESULT'||source==='answer'&&g.history.length<1||previous&&now<previous.cue.until+HORROR_COOLDOWN||random()>=horrorChance(decision))return;
  const weights=kinds.map(k=>{
   let w=1+(HORROR_PERSONAS[style].includes(k)?4:0)+(motifs.includes(k)?4:0);
   if(decision.strategy==='guard'&&['silence','extinguish','cold','knock'].includes(k))w+=2;
   if(decision.strategy==='misdirect'&&HORROR_CATALOG[k].scope==='private')w+=2;
   if(decision.strategy==='hint'&&['whisper','sigh','candle'].includes(k))w+=2;
   if(decision.strategy==='cooperate'&&['candle','sigh','whisper'].includes(k))w+=1;
   if(level===1&&['extinguish','vibration'].includes(k))w*=.25;
   if(level===3&&['extinguish','vibration','knock','shadow','cold'].includes(k))w+=2;
   return w;
  });
  kind=choose(kinds,weights,random);
 }
 const scope=HORROR_CATALOG[kind].scope;
 const audience=g.players.filter(p=>p.status==='ACTIVE');
 if(scope==='private'&&!audience.length)return;
 let recipient:string|undefined;
 if(scope==='private'){
  const weights=audience.map(p=>{const rel=decision.relations.find(r=>r.id===p.id);const trust=rel?.trust??50,hostility=rel?.hostility??0;return 1+(decision.strategy==='guard'||decision.strategy==='misdirect'?hostility/100:(trust/100));});
  recipient=choose(audience,weights,random).id;
 }
 const cue:HorrorCue={id:`h-${g.round}-${g.history.length}-${revision}-${source}`,round:g.round,kind,scope,level,direction:Math.floor(clamp(random(),0,.999999999)*12),startedAt:now,until:now+(source==='ritual'?RITUAL_HORROR_DURATION:HORROR_DURATION)};
 return recipient===undefined?{cue}:{cue,recipient};
}
/** Trusted checkpoint only. Absolute expiration survives handoff and does not restart. */
export function restoreHorror(raw:unknown,g:PublicGame,revision:number):HorrorState{
 const r=raw as HorrorState;if(!r||!validHorrorCue(r.cue))throw Error('Invalid horror checkpoint');
 const c=r.cue;const [,round,turn,rev,source]=c.id.split('-');
 if(+round!==c.round||c.round>g.round||+turn>g.history.length||+rev>revision||ritualCue(c.kind)!==(source==='ritual')||c.scope==='private'&&(typeof r.recipient!=='string'||!g.players.some(p=>p.id===r.recipient))||c.scope==='shared'&&r.recipient!==undefined)throw Error('Invalid horror checkpoint audience');
 return c.scope==='private'?{cue:copyHorrorCue(c),recipient:r.recipient}:{cue:copyHorrorCue(c)};
}
export function horrorView(state:HorrorState|undefined,g:PublicGame,id:string,now:number):HorrorCue|undefined{
 const c=state?.cue;if(!c||now<c.startedAt||now>=c.until||c.round!==g.round||!g.players.some(p=>p.id===id)||c.scope==='private'&&state.recipient!==id)return;
 if(g.phase==='RESULT'&&!['collapse','release'].includes(c.kind))return;
 return copyHorrorCue(c);
}
