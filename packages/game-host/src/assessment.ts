import type { PublicGame, PrivatePlayer } from '../../shared-protocol/src/game';
export type Evidence={observer:string;turn:number;kind:'focus'|'passive';candidates:readonly string[]};
export type HandEvidence={target:string;round:number;moved:boolean;cancelled:boolean};
/** Evidence-only hypothesis ranking; no private roles, actual movement, or RNG seed. Not a probability of guilt. */
export function rankEvidence(active:readonly string[],self:string,evidence:readonly Evidence[],maxSuspects=active.length>=6?2:1,handTests:readonly HandEvidence[]=[]){
 const pool=active.filter(id=>id!==self),sets:string[][]=[[]];for(const id of pool)sets.push([id]);if(maxSuspects>=2)for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++)sets.push([pool[i],pool[j]]);
 const seen=new Set<string>();const rows=evidence.filter(e=>{const key=`${e.observer}:${e.turn}`;if(!active.includes(e.observer)||e.candidates.length!==2||new Set(e.candidates).size!==2||e.candidates.some(x=>x===e.observer||!active.includes(x))||seen.has(key))return false;seen.add(key);return true;});
 // Correlated observations of one movement must not count as independent full-strength votes.
 const multiplicity=new Map<number,number>();for(const e of rows)multiplicity.set(e.turn,(multiplicity.get(e.turn)??0)+1);
 const tested=new Set<number>();const tests=handTests.filter(t=>{if(t.cancelled||!active.includes(t.target)||tested.has(t.round))return false;tested.add(t.round);return true;});
 const ranked=sets.map(ids=>{let score=-.55*ids.length;for(const e of rows){const n=active.length-1;if(n<2)continue;const possible=ids.filter(x=>x!==e.observer),hit=possible.filter(x=>e.candidates.includes(x)).length;const uniform=2/(n*(n-1));const bias=e.kind==='focus'?.54:.40;const likelihood=possible.length?(1-bias)*uniform+bias*hit/possible.length/(n-1):uniform;score+=Math.log(likelihood/uniform)/Math.sqrt(multiplicity.get(e.turn)!);}for(const t of tests){if(ids.length===1&&ids[0]===t.target){const baseline=t.moved?.65:.35,likelihood=t.moved?.15:.85;score+=.75*Math.log(likelihood/baseline);}}return {ids,score};}).sort((a,b)=>b.score-a.score||a.ids.length-b.ids.length||a.ids.join().localeCompare(b.ids.join()));
 return {samples:rows.length,ranked,verdict:rows.length>=3&&ranked.length>1&&ranked[0].score-ranked[1].score>=.25?ranked[0].ids:null};
}
export function individualScore(g:PublicGame,p:PrivatePlayer,stats:{valid:number;shared:number;mission?:boolean;ballot?:boolean;contributed:number}){
 if(g.phase!=='RESULT'||g.outcome==='ABORTED'||g.outcome==='EXTINCTION')return undefined;
 const win=p.faction==='SEEKER'?g.outcome==='SEEKERS_WIN':g.outcome==='MANIPULATORS_WIN';
 const asked=g.history.filter(q=>q.playerId===p.id).length;
 const parts=p.faction==='SEEKER'?{team:win?30:0,participation:Math.min(20,asked*10),investigation:Math.min(20,stats.valid*5),cooperation:Math.min(10,stats.shared*5),judgement:stats.ballot===true||win&&p.fate==='ACTIVE'&&g.ritual?.attempted&&!g.ritual.failed?20:0}:{team:win?30:0,participation:Math.min(20,asked*10),investigation:Math.min(20,stats.contributed*5),cooperation:p.fate==='ACTIVE'?10:0,judgement:stats.mission?20:0};
 const total=Object.values(parts).reduce((a,b)=>a+b,0),grade=total>=90?'S':total>=75?'A':total>=60?'B':total>=40?'C':'D';return {total,grade,parts,title:p.faction==='SEEKER'?(grade==='S'?'敏銳的通靈調查者':grade==='A'?'沉著的觀察者':'靈異探索者'):(grade==='S'?'無形的操盤者':grade==='A'?'幕後策士':'暗影學徒'),asked};
}
