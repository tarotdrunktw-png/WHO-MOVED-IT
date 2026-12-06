/** Authority-only, deterministic social signals. Hostile mixed messages take priority. */
export function questionAttitude(text:string):'hostile'|'kind'|'neutral'{
 // Ignore quoted insults and clear negations; hostile mixed direct speech still wins.
 const q=text.normalize('NFKC').replace(/[「『“][^」』”]*[」』”]/gu,'').replace(/\s/gu,'');
 const clauses=q.split(/[，,。！？!?；;、]/u).filter(Boolean);
 const hostile=/滾開|殺了你|去死|挑釁|你敢(?:傷害|殺|害)|廢物|騙子|垃圾|閉嘴/;
 const kind=/謝謝|感謝|請安息|請離開|對不起|抱歉|幫助你|幫你|別害怕|安慰你/;
 const negatedHostile=/(?:不會|不想|不要|不是|沒有|並非|不應|不能)(?:說你是|稱你為|讓你|叫你|你是|是|再)?(?:滾開|殺了你|去死|挑釁|廢物|騙子|垃圾|閉嘴)/g;
 const negatedKind=/(?:不會|不想|不要|拒絕|不用|不必|不願)(?:再|去|來)?(?:謝謝|感謝|幫助你|幫你|道歉|安慰你)/g;
 if(clauses.some(c=>hostile.test(c.replace(negatedHostile,''))))return 'hostile';
 if(clauses.some(c=>kind.test(c.replace(negatedKind,''))))return 'kind';
 return 'neutral';
}
export function spiritRelationship(history:readonly {playerId:string;question:string}[],id:string|null,current=''){
 let trust=50,hostility=0;
 const clamp=(v:number)=>Math.max(0,Math.min(100,v));
 const apply=(q:string)=>{const a=questionAttitude(q);if(a==='hostile'){trust=clamp(trust-15);hostility=clamp(hostility+20);}else if(a==='kind'){trust=clamp(trust+10);hostility=clamp(hostility-10);}};
 if(id!==null){for(const h of history)if(h.playerId===id)apply(h.question);if(current)apply(current);}
 return {trust,hostility};
}
