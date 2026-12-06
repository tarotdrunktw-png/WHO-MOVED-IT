import type {AuthorityView} from '../../../packages/game-host/src/worker-runtime';
/** Explicit allowlist: no role, audit, private mission or unrevealed profile is read. */
export function publicInvestigation(v:AuthorityView):string[]{
 const s=v.publicState;const name=(id:string)=>s.players.find(p=>p.id===id)?.name??'未知座位';
 const rows:string[]=[];
 for(const [i,q] of s.history.entries())rows.push(`第${i+1}題 · ${name(q.playerId)}：${q.question} → ${q.answer.join(' ')||'無回答'}`);
 for(const r of v.spontaneousHistory??[])rows.push(`第${r.round}輪 · 第${r.after}題後突發靈語：${r.answer.join(' ')}`);
 for(const r of v.handTest?.history??[])rows.push(`第${r.round}輪 · ${name(r.target)} 離手：${r.cancelled?'中斷（不列入證據）':r.moved?'觀察到移動':'未觀察到明確移動'}`);
 for(const r of v.deduction?.shared??[])rows.push(`第${r.sharedRound}輪 · ${name(r.by)} 自願分享第${r.round}輪感知：${r.candidates.map(name).join(" 或 ")}（非身分證明）`);
 return rows;
}
/** Counts are descriptive, not probabilities of guilt. Each clue is counted once. */
export function privateEvidence(v:AuthorityView){
 const seen=new Set<number>();const counts=new Map(v.publicState.players.map(p=>[p.id,0]));let usable=0,empty=0;
 for(const r of v.deduction?.clues??[]){if(seen.has(r.serial))continue;seen.add(r.serial);const candidates=[...new Set(r.candidates)].filter(id=>counts.has(id));if(candidates.length!==2){empty++;continue;}usable++;for(const id of candidates)counts.set(id,counts.get(id)!+1);}
 return {usable,empty,seats:v.publicState.players.map((p,i)=>({seat:i+1,name:p.name,count:counts.get(p.id)??0}))};
}
