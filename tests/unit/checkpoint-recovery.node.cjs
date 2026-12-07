// Compiled TypeScript modules are supplied by scripts/test-recovery.mjs.
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const load=p=>require(path.join(process.env.WMI_RECOVERY_BUILD,p));
const {RoomAuthority}=load('game-host/src/authority.js');
const {GameCore}=load('game-core/src/index.js');
const {NetworkSaucer}=load('physics/src/network-saucer.js');
const {AuthorityRuntime}=load('game-host/src/worker-runtime.js');
const {buildBoard,navigationBank}=load('physics/src/board.js');
const {TABLE}=load('physics/src/saucer.js');
const {setAutomaticTurn,clearAutomaticTurn,roomIceServers}=load('network-webrtc/src/ice-config.js');
const members=Array.from({length:4},(_,i)=>({id:'p'+i,name:'玩家'+i}));
const rules={mode:'UNKNOWN',manipulatorWeights:[1,0],maxRounds:2,sacrificeProbability:.5};
const create=(w=rules)=>new RoomAuthority('room','p0',members,w,()=>.1);
const action=(a,id,action,extra={})=>{const v=a.view(id);a.receive(id,JSON.stringify({kind:'game-command',room:a.room,revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action,...extra}));};
const restore=(a,now=10000,host='p1')=>RoomAuthority.restore(a.checkpoint(100,1000),500,now,{room:'new-room',hostId:host},()=>.1);
const round=(a)=>{for(const p of members){action(a,p.id,'question',{text:'謝謝'});a.finishTestAnswer();}for(const p of members)action(a,p.id,'ready',{ready:true});};
test('QUESTION checkpoint: role, fate, private state and hidden rage preserved for all players; revision advanced',()=>{const a=create({...rules,manipulatorWeights:[0,1]});const b=restore(a);assert.equal(b.room,'new-room');assert.equal(b.hostId,'p1');assert.equal(b.revision,a.revision+1);for(const p of members)assert.deepEqual(b.view(p.id).privateState,a.view(p.id).privateState);assert.deepEqual(b.checkpoint(500,10000).core,a.checkpoint(100,1000).core);assert(!('rage' in b.view('p1').publicState));assert(!('core' in b.view('p1')));});
test('ANSWER checkpoint: autonomous spirit resumes with original plan and completes',()=>{const a=create();action(a,'p0','question',{text:'你是誰'});for(let i=0;i<10;i++)a.stepSaucer(i*10);const before=a.checkpoint(100,1000);const b=restore(a);assert.deepEqual(b.checkpoint(500,10000).spirit.tokens,before.spirit.tokens);for(let i=0;i<10000&&b.view('p1').publicState.phase==='ANSWER';i++)b.stepSaucer(500+i*16);assert.equal(b.view('p1').publicState.phase,'QUESTION');assert.equal(b.view('p1').publicState.history.length,1);assert(b.view('p1').publicState.history[0].answer.length>0);});
test('DISCUSSION restores remaining time without counting handoff outage',()=>{const a=create();for(const p of members){action(a,p.id,'question',{text:'Q'});a.finishTestAnswer();}const c=a.checkpoint(100,Date.now());const b=RoomAuthority.restore(c,500,c.capturedAt+10000);assert.equal(b.view('p0').publicState.discussionDeadline-c.core.deadline,10000);});
test('VOTE preserves already cast ballot and rejects duplicate; unanimous ritual can finish',()=>{const a=create();round(a);action(a,'p0','vote',{choices:[],ritual:true});const b=restore(a);assert.equal(b.view('p1').vote.count,1);assert.equal(b.view('p0').vote.submitted,true);assert.throws(()=>action(b,'p0','vote',{choices:[],ritual:true}));for(const p of members.slice(1))action(b,p.id,'vote',{choices:[],ritual:true});assert.equal(b.view('p1').publicState.outcome,'SEEKERS_WIN');});
test('FINAL_JUDGEMENT and RESULT preserve vote and outcome across two local restores',()=>{const a=create();round(a);for(const p of members)action(a,p.id,'vote',{choices:[]});round(a);assert.equal(a.view('p0').publicState.phase,'FINAL_JUDGEMENT');action(a,'p0','vote',{choices:[]});const b=restore(a);for(const p of members.slice(1))action(b,p.id,'vote',{choices:[]});const c=RoomAuthority.restore(b.checkpoint(800,20000),900,21000,{room:'third',hostId:'p2'});assert.equal(c.view('p2').publicState.outcome,'SEEKERS_WIN');assert.deepEqual(c.view('p2').reveal,b.view('p1').reveal);});
test('bad checkpoint rejected without re-dealing',()=>{const a=create();const cp=a.checkpoint(100,1000);cp.core.players[1].id=cp.core.players[0].id;assert.throws(()=>RoomAuthority.restore(cp,100,2000));assert.throws(()=>GameCore.restore({schema:999}));const b=a.checkpoint(100,1000);b.ballots=[['unknown',[]]];assert.throws(()=>RoomAuthority.restore(b,100,2000));});
test('confirmed dwell is not counted twice after restore; old input epoch ignored',()=>{const players=members.map(p=>({name:p.name,missing:false}));const a=new NetworkSaucer('room',1,players,0);const cell=buildBoard(players)[0];a.position={x:cell.x+cell.width/2,y:cell.y+cell.height/2+TABLE.tipOffset};a.step(0,()=>true);assert(a.step(1500,()=>true).confirmed===undefined); // gap protection resets incomplete dwell
 a.step(2200,()=>true);a.step(2900,()=>true);assert(a.step(3100,()=>true).confirmed);const c=a.checkpoint(3100);const b=NetworkSaucer.restore('new',2,players,10,c);const pos={...b.position};b.input('p0',{kind:'saucer-input',room:'new',epoch:1,seq:999,held:true,x:300,y:300},10);assert.deepEqual(b.step(10,()=>true).frame.position,pos);assert.equal(b.step(1700,()=>true).confirmed,undefined);});
test('runtime restore emits per-player private views without leaking checkpoint to guests',()=>{let mono=0;const events=[];const a=new AuthorityRuntime(e=>events.push(e),{mono:()=>mono,wall:()=>1000+mono,origin:1000});a.receive({kind:'start',room:'room',hostId:'p0',members,rules,revision:0,briefingMs:0});a.receive({kind:'checkpoint',request:1});const cp=events.at(-1).snapshot;assert(cp);const out=[];const b=new AuthorityRuntime(e=>out.push(e),{mono:()=>500,wall:()=>2000,origin:1500});b.receive({kind:'restore',snapshot:cp,room:'new',hostId:'p1'});assert.equal(out[0].kind,'views');assert.equal(out[0].views[0].room,'new');assert(!('snapshot' in out[0]));for(const v of out[0].views){assert(!('rage' in v.publicState));assert.equal(v.reveal,null);}});
test('automatic TURN is memory-only, filtered, copied, expires, and requires public STUN enabled',()=>{setAutomaticTurn({expiresAt:Date.now()+120000,iceServers:[{urls:['turn:turn.cloudflare.com:3478?transport=udp','https://evil.example'],username:'u',credential:'c'}]});assert.equal(roomIceServers(false).length,0);const servers=roomIceServers(true);assert.equal(servers.length,2);assert.equal(servers[1].urls.length,1);servers[1].urls[0]='bad';assert.match(roomIceServers(true)[1].urls[0],/^turn:/);clearAutomaticTurn();assert.equal(roomIceServers(true).length,1);assert.throws(()=>setAutomaticTurn({expiresAt:1,iceServers:[]}));});
test('durable worker withholds initial view, question, and queued commands until matching commit ACK',()=>{let mono=0;const events=[];const a=new AuthorityRuntime(e=>events.push(e),{mono:()=>mono,wall:()=>1000+mono,origin:1000});a.receive({kind:'start',room:'room',hostId:'p0',members,rules,revision:0,briefingMs:0,durable:true});assert.equal(events[0].kind,'commit');assert(!events.some(e=>e.kind==='views'));a.receive({kind:'commit-ack',serial:999,ok:true});assert.equal(events.length,1);a.receive({kind:'commit-ack',serial:events[0].serial,ok:true});assert.equal(events.at(-1).kind,'views');a.receive({kind:'command',id:'p0',raw:JSON.stringify({kind:'game-command',room:'room',revision:0,action:'question',text:'你是誰'})});const commit=events.at(-1);assert.equal(commit.kind,'commit');assert.equal(commit.snapshot.authority.core.phase,'ANSWER');const n=events.length;mono+=1000;a.step();assert.equal(events.length,n);a.receive({kind:'checkpoint',request:12});assert.equal(events.at(-1).snapshot,undefined);a.receive({kind:'commit-ack',serial:commit.serial,ok:true});assert.equal(events.at(-1).views[0].publicState.phase,'ANSWER');// Page navigation must now dwell physically; pre-confirmation frames are allowed,
 // but a changed layout cannot be published until its durable ACK.
 mono+=16;a.step();const initialPlan=events.at(-1);assert.equal(initialPlan.kind,'commit');assert.equal(initialPlan.snapshot.authority.saucer.layoutRevision,0);assert(initialPlan.snapshot.authority.spirit.tokens.length);assert.equal(initialPlan.snapshot.authority.brainTrace.at(-1).kind,'answer');a.receive({kind:'commit-ack',serial:initialPlan.serial,ok:true});
 let pageCommit;for(let i=0;i<2000;i++){mono+=16;a.step();if(events.at(-1).kind==='commit'){pageCommit=events.at(-1);break;}}assert(pageCommit);assert(pageCommit.snapshot.authority.saucer.layoutRevision>0);assert(events.filter(e=>e.kind==='frame').every(e=>e.frame.layoutRevision===0));const previousFrame=events.filter(e=>e.kind==='frame').at(-1);if(previousFrame)a.receive({kind:'ack',serial:previousFrame.serial});a.receive({kind:'commit-ack',serial:pageCommit.serial,ok:true});mono+=16;a.step();assert(events.some(e=>e.kind==='frame'&&e.frame.layoutRevision>0));});
test('failed durable commit stops the authority rather than exposing uncommitted state',()=>{const events=[];const a=new AuthorityRuntime(e=>events.push(e),{mono:()=>0,wall:()=>1000,origin:1000});a.receive({kind:'start',room:'room',hostId:'p0',members,rules,revision:0,briefingMs:0,durable:true});a.receive({kind:'commit-ack',serial:events[0].serial,ok:false});assert.equal(events.at(-1).kind,'fatal');assert(!events.some(e=>e.kind==='views'));const n=events.length;a.step();assert.equal(events.length,n);});

// Phase 18-A–C: all modes generate one fictional case; the public view never carries the seed.
const {generateSpiritProfile,publicSpiritProfile,PERSONAS,SPIRIT_CASES}=load('spirit-ai/src/profile.js');
test('Phase18 profile generation is deterministic and all twelve personas/cases are reachable',()=>{
 const people=new Set(),jobs=new Set(),events=new Set(),groups=new Map();for(let i=0;i<2000;i++){const seed=Math.imul(i,2654435761)>>>0;const p=generateSpiritProfile(seed);assert.deepEqual(p,generateSpiritProfile(seed));assert(p.event.includes(p.job)&&p.event.includes(p.object)&&p.event.includes(p.wish));assert(p.age>=22&&p.age<=55);people.add(p.personality.name);jobs.add(p.job);events.add(p.event);const k=p.clue;const g=groups.get(k)??new Set();g.add(p.job+'|'+p.death+'|'+p.object);groups.set(k,g);}
 assert.equal(people.size,PERSONAS.length);assert.equal(jobs.size,SPIRIT_CASES.length);assert(events.size>1000);assert.equal(groups.size,4);assert([...groups.values()].every(g=>g.size>100));assert.throws(()=>generateSpiritProfile(-1));assert.throws(()=>generateSpiritProfile(2**32));
});
test('Phase18 zero and nonzero manipulator modes use identical public clue schemas and private permissions',()=>{
 for(const [mode,w] of [['UNKNOWN',[1,0]],['UNKNOWN',[0,1]],['CLASSIC',[0,1]]]){const a=create({...rules,mode,manipulatorWeights:w});const cp=a.checkpoint(100,1000);const full=generateSpiritProfile(cp.profileSeed);for(const m of members){const v=a.view(m.id);assert.deepEqual(v.spiritClues,publicSpiritProfile(full));assert.equal('profileSeed' in v,false);assert(!('name' in v.spiritClues));assert(!('death' in v.spiritClues));assert(!('personality' in v.spiritClues));if(v.privateState.faction==='MANIPULATOR')assert.deepEqual(v.spiritBriefing,full);else assert.equal(v.spiritBriefing,undefined);}}
});
test('Phase18 two manipulators receive identical case files and seekers cannot read them',()=>{
 const six=Array.from({length:6},(_,i)=>({id:'p'+i,name:'玩家'+i}));const a=new RoomAuthority('room','p0',six,{...rules,manipulatorWeights:[0,0,1]},()=>.1);const views=six.map(p=>a.view(p.id));const briefs=views.filter(v=>v.spiritBriefing);assert.equal(briefs.length,2);assert.deepEqual(briefs[0].spiritBriefing,briefs[1].spiritBriefing);assert.equal(views.filter(v=>!v.spiritBriefing).length,4);briefs[0].spiritBriefing.name='changed';assert.notEqual(a.view(briefs[0].privateState.id).spiritBriefing.name,'changed');
});
test('Phase18 case and personality persist through host migration and result reveal',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const cp=a.checkpoint(100,1000);const b=RoomAuthority.restore(cp,200,2000,{room:'new',hostId:'p1'});assert.equal(b.checkpoint(200,2000).profileSeed,cp.profileSeed);for(const m of members){assert.deepEqual(b.view(m.id).spiritClues,a.view(m.id).spiritClues);assert.deepEqual(b.view(m.id).spiritBriefing,a.view(m.id).spiritBriefing);}b.abort();for(const m of members)assert.deepEqual(b.view(m.id).spiritBriefing,generateSpiritProfile(cp.profileSeed));
});
test('Phase18 invalid seed or mismatched personality rejected; legacy checkpoints are not re-dealt',()=>{
 const cp=create().checkpoint(100,1000);assert.throws(()=>RoomAuthority.restore({...cp,profileSeed:-1},200,2000));const wrong=cp.spiritStyle==='friendly'?'angry':'friendly';assert.throws(()=>RoomAuthority.restore({...cp,spiritStyle:wrong},200,2000));delete cp.profileSeed;const restored=RoomAuthority.restore(cp,200,2000);assert.equal(restored.view('p0').spiritClues,undefined);assert.equal(restored.checkpoint(200,2000).profileSeed,undefined);
});
test('Phase18 runtime broadcasts only recipient-specific case views after durable ACK',()=>{
 const events=[];const r=new AuthorityRuntime(e=>events.push(e),{mono:()=>0,wall:()=>1000,origin:1000});r.receive({kind:'start',room:'room',hostId:'p0',members,rules:{...rules,manipulatorWeights:[0,1]},revision:0,briefingMs:0,durable:true});assert.equal(events[0].kind,'commit');assert(Number.isInteger(events[0].snapshot.authority.profileSeed));assert.equal(events.filter(e=>e.kind==='views').length,0);r.receive({kind:'commit-ack',serial:events[0].serial,ok:true});const vs=events.at(-1).views;assert.equal(vs.filter(v=>v.spiritBriefing).length,1);for(const v of vs)assert(!JSON.stringify(v).includes('profileSeed'));
});

// Phase 18-D–F: categorized, randomized public board; progressive discoveries.
const {CATEGORIES,CATEGORY_WORDS,categoryPage,categoryBank,decodeCategoryBank,pageCount,visibleWordCount,makePublicDeck,bankForWord}=load('semantic-engine/src/categories.js');
const {CLUE_FIELDS,discoverClue,clueValue}=load('spirit-ai/src/discovery.js');
const {planFactualReply}=load('spirit-ai/src/factual-reply.js');
const {WORD_BANKS}=load('semantic-engine/src/lexicon.js');
const {validFrame}=load('physics/src/network-saucer.js');
const {hitCell}=load('physics/src/dwell.js');
const factQuestions=['你叫什麼名字？','你幾歲？','你哪一年死的？','你生前的職業是什麼？','你生前住在哪裡？','你怎麼死的？','你最重要的物品是什麼？','你最想念的人是誰？','你最害怕什麼？','你最喜歡什麼？','你的執念是什麼？','你是什麼個性？'];
const profileOf=a=>generateSpiritProfile(a.checkpoint(0,1000).profileSeed);
const visible=(d,cat)=>Array.from({length:pageCount(cat)},(_,p)=>categoryPage(d,categoryBank(cat,p))).flat();
const boardPlayers=members.map(m=>({name:m.name,missing:false}));
test('Phase18 D-F: 17 category pools, >5750 unique Han words, bounded and nonduplicate sampled pages',()=>{
 assert.equal(CATEGORIES.length,17);assert(new Set(CATEGORY_WORDS.flat()).size>=5750);
 const d=makePublicDeck('你最喜歡什麼？',PERSONAS[0].traits,'turn1');
 for(let cat=0;cat<CATEGORIES.length;cat++){assert(CATEGORY_WORDS[cat].every(w=>/^[\p{Script=Han}]{1,4}$/u.test(w)&&!['重述','續言','止語','送仙'].includes(w)));assert(pageCount(cat)>=1&&pageCount(cat)<=3);const v=visible(d,cat);assert.equal(v.length,visibleWordCount(cat));assert.equal(new Set(v).size,v.length);assert(v.every(w=>CATEGORY_WORDS[cat].includes(w)));for(let p=0;p<pageCount(cat);p++){const bank=categoryBank(cat,p);assert(categoryPage(d,bank).length<=48);assert.deepEqual(decodeCategoryBank(bank),{cat,page:p});const cells=buildBoard(boardPlayers,bank,d);for(const cell of cells){assert(cell.x>=104&&cell.x+cell.width<=696);assert(cell.y>=70&&cell.y+cell.height<=622);assert(cell.width>0&&cell.height>0);assert.equal(hitCell(cells,{x:cell.x+cell.width/2,y:cell.y+cell.height/2}).id,cell.id);}assert(!cells.some(c=>c.text==='續言'));}}
});
test('Phase18 D-F: deterministic across peers, randomized membership between turns; all legacy fallback tokens available',()=>{
 const d=makePublicDeck('你最喜歡什麼？',PERSONAS[3].traits,'turn1'),same=makePublicDeck('你最喜歡什麼？',PERSONAS[3].traits,'turn1'),next=makePublicDeck('你最喜歡什麼？',PERSONAS[3].traits,'turn2');assert.deepEqual(d,same);let changed=0;
 for(let c=0;c<CATEGORIES.length;c++){assert.deepEqual(visible(d,c),visible(same,c));if(JSON.stringify([...visible(d,c)].sort())!==JSON.stringify([...visible(next,c)].sort()))changed++;}assert(changed>=15);for(const word of WORD_BANKS.flat())assert.notEqual(bankForWord(d,word),undefined,word);assert(!('profileSeed' in d));
});
test('Phase18 D-F: direct factual plans unlock all 12 fields across 200 generated profiles; no unselectable token',()=>{
 for(let i=0;i<200;i++){const p=generateSpiritProfile(Math.imul(i,2654435761)>>>0);for(let k=0;k<factQuestions.length;k++){const q=factQuestions[k],d=makePublicDeck(q,p.personality.traits,'case:'+i),ts=planFactualReply(q,p,d);assert(ts?.length,`${p.name}:${q}`);assert.equal(discoverClue(p,q,ts.map(t=>t.text))?.key,CLUE_FIELDS[k][0]);for(const t of ts){const bank=t.bank??categoryBank(0,0);assert(buildBoard(boardPlayers,bank,d).some(c=>c.kind===t.kind&&c.text===t.text),t.text);}}}
});
test('Phase18 D-F: aliases and numeric answers accepted; leading/ambiguous questions, contradictions and guesses rejected',()=>{
 let p;for(let i=0;i<10000;i++){const x=generateSpiritProfile(Math.imul(i,2654435761)>>>0);if(x.death==='溺水'&&x.age===24){p=x;break;}}assert(p);
 assert.equal(discoverClue(p,'你怎麼死的？',['落水溺亡'])?.value,'溺水');assert.equal(discoverClue(p,'你幾歲？',['二','十','四','歲'])?.value,'24');assert.equal(discoverClue(p,'請問你叫什麼名字嗎？',['我叫',p.name])?.key,'name');
 for(const [q,ans] of [['你是溺水死的嗎？',['是']],['你怎麼死的？',['不是','溺水']],['你怎麼死的？',['可能','溺水']],['你怎麼死的？',['溺水','火災']],['你幾歲又叫什麼名字？',['24']],['你怎麼死的？',[]],['你怎麼死的？',['不知']],['你喜歡什麼？',['玉佩']]])assert.equal(discoverClue(p,q,ans),undefined,`${q} ${ans}`);
});
function manualAnswer(a,word,{undo=false,stop=true}={}){const p=profileOf(a),view=a.view('p0'),asker=view.publicState.questionerId;action(a,asker,'question',{text:'你怎麼死的？'});let now=0,frame=a.stepSaucer(now).frame;const manip=members.find(m=>a.view(m.id).privateState.faction==='MANIPULATOR').id,bank=bankForWord(frame.deck,word);assert.notEqual(bank,undefined,word);let seq=0;assert.throws(()=>action(a,manip,'board-page',{bank}));
 function dwell(text,id){const c=buildBoard(boardPlayers,frame.bank,frame.deck).find(c=>id?c.id===id:c.kind!=='control'&&c.text===text||c.kind==='control'&&c.text===text&&!c.id.startsWith('control-cat-')); assert(c,text);a.saucerInput(manip,{kind:'saucer-input',room:a.room,epoch:frame.epoch,seq:++seq,layoutRevision:frame.layoutRevision,held:false,commit:true,x:c.x+c.width/2,y:c.y+c.height/2+TABLE.tipOffset},now);for(let i=0;i<17;i++){const r=a.stepSaucer(now+=100);if(r)frame=r.frame;}}
 const dest=decodeCategoryBank(bank),cur=decodeCategoryBank(frame.bank);if(cur.cat!==dest.cat)dwell(CATEGORIES[dest.cat],'control-cat-'+dest.cat);if(frame.bank!==bank)dwell('第'+(dest.page+1)+'頁');assert.equal(frame.bank,bank);assert.deepEqual(a.view('p0').publicState.answer,[]);
 dwell(word);assert.deepEqual(a.view('p0').spiritDiscoveries,[]);if(undo)dwell('重述');if(stop)dwell('止語');return {p,now};}
test('Phase18 D-F: actual human dwell + stop unlocks once for all peers and survives host migration',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const p=profileOf(a);const {now}=manualAnswer(a,p.death);assert.equal(a.view('p0').publicState.phase,'QUESTION');for(const m of members){const v=a.view(m.id);assert.deepEqual(v.spiritDiscoveries,[{key:'death',label:'死亡原因',value:p.death}]);if(v.privateState.faction!=='MANIPULATOR')assert.equal(v.spiritBriefing,undefined);}
 const b=RoomAuthority.restore(a.checkpoint(now,1000),500,2000,{room:'new',hostId:'p1'});assert.deepEqual(b.view('p1').spiritDiscoveries,a.view('p0').spiritDiscoveries);const bad=a.checkpoint(now,1000);bad.discovered.push('name');assert.throws(()=>RoomAuthority.restore(bad,500,2000));
});
test('Phase18 D-F: human incorrect, undone or incomplete answers do not unlock',()=>{
 for(const variant of ['wrong','undo','incomplete']){const a=create({...rules,manipulatorWeights:[0,1]});const p=profileOf(a),word=variant==='wrong'?(p.death==='溺水'?'火災':'溺水'):p.death;manualAnswer(a,word,{undo:variant==='undo',stop:variant!=='incomplete'});assert.deepEqual(a.view('p0').spiritDiscoveries,[],variant);}
});
test('Phase18 D-F: autonomous real dwell unlocks the same clue, next question keeps it, restore retains public board',()=>{
 const a=create();const p=profileOf(a);action(a,'p0','question',{text:'你怎麼死的？'});let now=0;for(;now<120000&&a.view('p0').publicState.phase==='ANSWER';now+=16){const r=a.stepSaucer(now);if(r){assert(validFrame(r.frame));if(r.frame.locked&&a.view('p0').publicState.phase==='ANSWER')assert.equal(a.view('p0').spiritDiscoveries.length,0);}}
 assert.equal(a.view('p0').publicState.phase,'QUESTION');assert.equal(a.view('p1').spiritDiscoveries[0].value,p.death);action(a,'p1','question',{text:'你叫什麼名字？'});a.stepSaucer(now+=16);const cp=a.checkpoint(now,1000);const b=RoomAuthority.restore(cp,100,2000,{room:'new',hostId:'p1'});assert.deepEqual(b.checkpoint(100,2000).saucer.deck,cp.saucer.deck);assert.equal(b.checkpoint(100,2000).saucer.bank,cp.saucer.bank);assert.deepEqual(b.view('p1').spiritDiscoveries,a.view('p0').spiritDiscoveries);for(let i=0;i<8000&&b.view('p1').publicState.phase==='ANSWER';i++)b.stepSaucer(100+i*16);assert.equal(b.view('p1').publicState.phase,'QUESTION');assert.equal(b.view('p1').spiritDiscoveries.length,2);
});
test('Phase18 D-F: page change fences stale drag and resets partial dwell; frame and old checkpoint validation',()=>{
 const d=makePublicDeck('Q',PERSONAS[0].traits,'turn'),s=new NetworkSaucer('room',1,boardPlayers,0,d),first=s.step(0,()=>true).frame,old=buildBoard(boardPlayers,first.bank,d).find(x=>x.kind==='dynamic');assert(validFrame(first));assert(!validFrame({...first,deck:undefined}));assert(!validFrame({...first,layoutRevision:-1}));
 s.input('p0',{kind:'saucer-input',room:'room',epoch:1,seq:1,layoutRevision:0,held:true,x:old.x+old.width/2,y:old.y+old.height/2+TABLE.tipOffset},100);s.step(100,()=>true);s.step(800,()=>true);assert(s.switchBank(categoryBank(3,0)));const pos={...s.position};s.input('p0',{kind:'saucer-input',room:'room',epoch:1,seq:2,layoutRevision:0,held:true,x:300,y:300},850);const r=s.step(850,()=>true);assert.deepEqual(r.frame.position,pos);assert.equal(r.frame.elapsed,0);assert.equal(r.confirmed,undefined);assert.equal(r.frame.layoutRevision,1);assert.equal(r.frame.target,null);const restore=NetworkSaucer.restore('new',2,boardPlayers,100,s.checkpoint(850));assert.deepEqual(restore.deck,d);assert.equal(restore.bank,s.bank);const legacy=new NetworkSaucer('old',3,boardPlayers,0).checkpoint(0);delete legacy.deck;delete legacy.layoutRevision;assert.equal(NetworkSaucer.restore('old',4,boardPlayers,0,legacy).deck,undefined);
});

const {planDialogue}=load('spirit-ai/src/dialogue.js');
const dialogue=(p,q,h=[],id='p0')=>planDialogue(q,p,makePublicDeck(q,p.personality.traits,'dialogue-test'),h,id);
test('Phase18 G-I: factual, binary and follow-up replies stay grounded in the same case',()=>{
 let p;for(let i=0;i<10000;i++){const x=generateSpiritProfile(Math.imul(i,2654435761)>>>0);if(x.death==='溺水'){p=x;break;}}assert(p);
 const q='你怎麼死的？',first=dialogue(p,q);assert.equal(first.map(t=>t.text).join(''),'溺水');
 assert.equal(dialogue(p,'你是溺水死的嗎？').map(t=>t.text).join(''),'是');assert.equal(dialogue(p,'你是火災死的嗎？').map(t=>t.text).join(''),'否');
 const next=dialogue(p,'為什麼？',[{playerId:'p0',question:q,answer:['火災']}]).map(t=>t.text).join('');assert(next.includes('溺水'));assert(!next.includes('火災'));
 assert.equal(dialogue(p,'明天股票會漲嗎？')[0].text,'不知');
});
test('Phase18 G-I: all personalities and case story replies are physically selectable',()=>{
 const seen=new Set();for(let i=0;i<36;i++){const p=generateSpiritProfile(Math.imul(i,2654435761)>>>0);seen.add(p.personality.name);for(const q of ['你心情如何？','我們可以幫你嗎？','說說你的故事','你願意離開嗎？']){const d=makePublicDeck(q,p.personality.traits,'dialogue-test');const tokens=planDialogue(q,p,d,[],'p0');assert(tokens.length>0&&tokens.length<=12);assert.notEqual(tokens.map(t=>t.text).join(''),'不知',q);for(const t of tokens)assert(buildBoard(boardPlayers,t.bank??categoryBank(0,0),d).some(c=>c.kind===t.kind&&c.text===t.text),t.text);}}assert.equal(seen.size,12);
});
test('Phase18 G-I: actual autonomous follow-up and in-flight plan survive restore',()=>{
 const a=create();let now=0;action(a,'p0','question',{text:'你怎麼死的？'});for(;now<120000&&a.view('p0').publicState.phase==='ANSWER';now+=16)a.stepSaucer(now);assert.equal(a.view('p0').publicState.phase,'QUESTION');const first=a.view('p0').publicState.history[0];assert.equal(first.answer.join(''),profileOf(a).death);
 action(a,'p1','question',{text:'為什麼？'});a.stepSaucer(now+=16);const cp=a.checkpoint(now,1000);assert(cp.spirit.tokens.length);const b=RoomAuthority.restore(cp,100,2000,{room:'new',hostId:'p1'});assert.deepEqual(b.checkpoint(100,2000).spirit.tokens,cp.spirit.tokens);for(let t=116;t<120000&&b.view('p1').publicState.phase==='ANSWER';t+=16)b.stepSaucer(t);assert.equal(b.view('p1').publicState.phase,'QUESTION');assert(b.view('p1').publicState.history[1].answer.join('').includes(profileOf(a).death));assert.deepEqual(b.view('p1').spiritDiscoveries,a.view('p0').spiritDiscoveries);
});

const {spiritRelationship,questionAttitude}=load('game-core/src/spirit-attitude.js');
test('Phase18 J: individual relationships are deterministic, bounded and isolated by player',()=>{
 const h=Array.from({length:20},()=>({playerId:'p0',question:'騙子'}));
 assert.deepEqual(spiritRelationship(h,'p0'),{trust:0,hostility:100});
 assert.deepEqual(spiritRelationship(h,'p1'),{trust:50,hostility:0});
 assert.deepEqual(spiritRelationship(h,'p0','謝謝'),{trust:10,hostility:90});
 assert.equal(questionAttitude('謝謝，滾開'),'hostile');
});
test('Phase18 J-K: identical attitude/rage updates across factions, restored history and no private score in views',()=>{
 for(const w of [[1,0],[0,1]]){const a=create({...rules,manipulatorWeights:w});const initial=a.checkpoint(100,1000).core.rage;action(a,'p0','question',{text:'騙子'});assert.equal(a.checkpoint(100,1000).core.rage,initial+10);a.finishTestAnswer();action(a,'p1','question',{text:'謝謝'});const b=restore(a);const cp=b.checkpoint(500,10000);assert.equal(cp.core.rage,initial);assert.deepEqual(spiritRelationship(cp.core.history,'p0'),{trust:35,hostility:20});assert.deepEqual(spiritRelationship(cp.core.history,'p1',cp.core.question),{trust:60,hostility:0});for(const m of members){const v=b.view(m.id);assert(!('rage' in v.publicState));assert(!('trust' in v.publicState));assert(!('hostility' in v.publicState));assert(!('profileSeed' in v));}}
});

test('Phase18 HF02: actual new-match frame exposes the full categorized board in every mode and every supported player count',()=>{
 const {validFrame}=load('physics/src/network-saucer.js');
 const {CATEGORIES,CATEGORY_WORDS,categoryPage,categoryBank,pageCount,visibleWordCount}=load('semantic-engine/src/categories.js');
 assert.equal(CATEGORIES.length,17);assert(new Set(CATEGORY_WORDS.flat()).size>=9095);
 for(const n of [4,5,6])for(const [mode,count] of [['UNKNOWN',0],['UNKNOWN',1],['CLASSIC',1]]){
  const roster=Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i}));const w=Array(n===6?3:2).fill(0);w[count]=1;
  const a=new RoomAuthority('room','p0',roster,{...rules,mode,manipulatorWeights:w},()=>.1);
  action(a,'p0','question',{text:'你最重要的物品是什麼？'});const {frame}=a.stepSaucer(0);assert(validFrame(frame));assert(frame.deck);assert(Number.isSafeInteger(frame.layoutRevision)&&frame.layoutRevision>=0);
  const sample=buildBoard(roster.map(p=>({name:p.name,missing:false})),frame.bank,frame.deck);assert(sample.filter(c=>c.kind==='dynamic').length<=48);assert(!sample.some(c=>c.text==='續言'));
  let total=0;for(let c=0;c<17;c++)for(let pg=0;pg<pageCount(c);pg++)total+=categoryPage(frame.deck,categoryBank(c,pg)).length;assert.equal(total,CATEGORIES.reduce((n,_,i)=>n+visibleWordCount(i),0));
  const cp=a.checkpoint(0,1000);const b=RoomAuthority.restore(cp,20,2000);assert.deepEqual(b.checkpoint(20,2000).saucer.deck,frame.deck);
 }
});
test('HF03 rejects self, leading, wrong object and compound clue questions',()=>{const {discoverClue}=load('spirit-ai/src/discovery.js');const p=generateSpiritProfile(12345);for(const [q,a] of [['我幾歲？',[String(p.age)]],['我叫什麼名字？',[p.name]],['你喜歡什麼顏色？',[p.like]],['你怎麼死的，是'+p.death+'？',[p.death]],['你叫什麼名字和幾歲？',[p.name,String(p.age)]],['你不是'+p.death+'死的嗎？',[p.death]]])assert.equal(discoverClue(p,q,a),undefined,q);assert(discoverClue(p,'你叫什麼名字？',[p.name]));});
test('HF03 twelve unique motion profiles, influence of temperament, old profile checkpoint fenced',()=>{const {SPIRIT_PERSONALITIES,spiritMotion,spiritTemper}=load('game-host/src/spirit-driver.js');assert.equal(new Set(SPIRIT_PERSONALITIES.map(s=>JSON.stringify(spiritMotion(s,1234)))).size,12);assert(spiritTemper(0,100,100)>spiritTemper(100,0,0));const cp=create().checkpoint(0,1000);delete cp.profileVersion;assert.throws(()=>RoomAuthority.restore(cp,0,2000));});
test('HF03 normal runtime refuses direct finish and abort',()=>{const events=[];const a=new AuthorityRuntime(e=>events.push(e),{mono:()=>0,wall:()=>1000,origin:1000});a.receive({kind:'start',room:'room',hostId:'p0',members,rules,revision:0,briefingMs:0});a.receive({kind:'command',id:'p0',raw:JSON.stringify({kind:'game-command',room:'room',revision:0,action:'question',text:'你是誰'})});for(const kind of ['finish','abort']){a.receive({kind});assert.equal(events.at(-1).kind,'command-error');}a.receive({kind:'checkpoint',request:1});assert.equal(events.at(-1).snapshot.authority.core.phase,'ANSWER');});
test('HF03 guided offline session plays two complete rounds with real dwell and final judgement',()=>{const {TrainingSession}=load('game-host/src/training.js');const t=new TrainingSession(()=>.1);for(let i=0;i<8;i++){if(t.view.publicState.questionerId==='student')t.question('你幾歲？');else t.botQuestion();for(let j=0;j<2000&&t.view.publicState.phase==='ANSWER';j++)t.step(12);assert.notEqual(t.view.publicState.phase,'ANSWER');if(t.view.publicState.phase==='DISCUSSION'){t.ready();t.vote([]);}}assert.equal(t.view.publicState.phase,'RESULT');assert.equal(t.view.publicState.outcome,'SEEKERS_WIN');assert.equal(t.view.publicState.history.length,8);assert(t.view.publicState.history.every(h=>h.answer.length));});
test('HF03 dialogue answers gender, family, color, weather without unrelated object fallback',()=>{const {planDialogue}=load('spirit-ai/src/dialogue.js');const {makePublicDeck}=load('semantic-engine/src/categories.js');const p=generateSpiritProfile(1234),d=makePublicDeck('','', 'test');const reply=q=>planDialogue(q,p,d,[],'p0').map(t=>t.text).join('');assert(reply('你是什麼性別？').includes(p.gender));assert(reply('你有家人嗎？').includes('有'));assert(reply('你喜歡什麼顏色？').includes(p.color));assert.equal(reply('今天天氣如何？'),'不知');assert(!reply('你是個什麼星座？').includes(p.object));});

test('Phase19 HF01: gender phrasing answers actual gender in every profile',()=>{for(let i=0;i<24;i++){const p=generateSpiritProfile(Math.imul(i,2654435761)>>>0);for(const q of ['你的性別是什麼？','請問你是什麼性別嗎？','碟仙，你是男生還是女生？','你是女生還是男生？','性別？','你是男生嗎？','你是女的嗎？']){const d=makePublicDeck(q,p.personality.traits,'gender:'+i);const actual=planDialogue(q,p,d,[],'p0').map(t=>t.text).join('');const expected=q==='你是男生嗎？'?(p.gender==='男'?'是':'否'):q==='你是女的嗎？'?(p.gender==='女'?'是':'否'):p.gender;assert.equal(actual,expected,q);}}});
test('Phase19 HF01: autonomous category and page navigation is physically confirmed and not an answer',()=>{const a=create();const p=profileOf(a);action(a,'p0','question',{text:'你怎麼死的？'});let previous,seen=false,layoutChanged=false;for(let now=0;now<120000&&a.view('p0').publicState.phase==='ANSWER';now+=16){const {frame}=a.stepSaucer(now);if(frame.target?.startsWith('control-cat-')&&frame.elapsed>0)seen=true;if(previous&&frame.bank!==previous.bank){assert(seen);assert.equal(frame.layoutRevision,previous.layoutRevision+1);assert.deepEqual(a.view('p0').publicState.answer,[]);assert.equal(frame.target,null);layoutChanged=true;}previous=frame;}assert(seen&&layoutChanged);assert.equal(a.view('p0').publicState.history[0].answer.join(''),p.death);});

test('Phase19 HF02: screenshot social questions, player preferences and fallback use selectable words without generic clarification',()=>{
 const roster=Array.from({length:4},(_,i)=>({id:'p'+i,name:'訪客'+(i+1),status:'ACTIVE'}));const board=roster.map(x=>({name:x.name,missing:false}));let count=0;
 for(let i=0;i<24;i++){const p=generateSpiritProfile(Math.imul(i,2654435761)>>>0);for(const q of ['你覺得我們之中誰比較帥？','你是不是不想理會訪客3？','你喜歡我們嗎？','你最相信哪位玩家？','你想聊天嗎？','你覺得這個笑話好笑嗎？','你有沒有看過外星人？']){const d=makePublicDeck(q,p.personality.traits,'social:'+i);const tokens=planDialogue(q,p,d,[],'p3',25,roster);const answer=tokens.map(t=>t.text).join('');assert(answer.length>0);assert(!answer.includes('請說清楚'));if(q.includes('不想理會'))assert.equal(answer,'否');for(const t of tokens)assert(buildBoard(board,t.bank??categoryBank(0,0),d).some(c=>c.kind===t.kind&&c.text===t.text),`${q}: ${t.text}`);count++;}}
 assert.equal(count,168);
 const p=generateSpiritProfile(1234),q='你是不是不想理會訪客3？',d=makePublicDeck(q,p.personality.traits,'hostile');const h=Array.from({length:3},()=>({playerId:'p2',question:'你這個騙子，閉嘴',answer:['勿問']}));assert.equal(planDialogue(q,p,d,h,'p3',25,roster).map(t=>t.text).join(''),'是');
});
test('Phase19 HF02: fictional player preference is physically selected and checkpoint safe',()=>{
 const a=create(),q='你最相信哪位玩家？';action(a,'p0','question',{text:q});a.stepSaucer(0);const cp=a.checkpoint(0,1000);assert.equal(cp.spirit.tokens[0].kind,'player');assert.equal(cp.saucer.deck.version,6);const expected=cp.spirit.tokens[0].text;assert(members.some(m=>m.name===expected));const b=RoomAuthority.restore(cp,100,2000,{room:'new',hostId:'p1'});for(let i=0;i<8000&&b.view('p1').publicState.phase==='ANSWER';i++)b.stepSaucer(100+i*16);assert.equal(b.view('p1').publicState.phase,'QUESTION');assert.equal(b.view('p1').publicState.history[0].answer.join(''),expected);assert.equal(b.view('p1').spiritDiscoveries.length,0);const stale=structuredClone(cp);stale.saucer.deck.version=4;assert.throws(()=>RoomAuthority.restore(stale,100,2000));
});

// Phase19 HF03: the scheduler is deterministic in these tests, but production uses secure randomness.
function beginSpeech(a,random=()=>0){a.enableSpontaneous(random);assert.equal(a.tick(1000),false);assert.equal(a.tick(5999),false);assert.equal(a.tick(6000),true);assert.equal(a.view('p0').spontaneous.until,16000);return a;}
function selectSpeechCell(a,id,cell,from){const frame=a.stepSaucer(from).frame;const input={kind:'saucer-input',room:a.room,epoch:frame.epoch,layoutRevision:frame.layoutRevision,seq:1000+from,held:true,x:cell.x+cell.width/2,y:cell.y+cell.height/2+TABLE.tipOffset};a.saucerInput(id,input,from);a.stepSaucer(from+1);for(let t=from+101;t<=from+1601;t+=100){a.stepSaucer(t);}return a.view(id);}
test('HF03 spontaneous speech: same public event for all factions and player counts, one opportunity per question, no accidental turn advance',()=>{
 for(const n of [4,5,6])for(const count of [0,1,...(n===6?[2]:[])]){
  const ms=Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i}));const weights=Array.from({length:n===6?3:2},(_,i)=>Number(i===count));const a=new RoomAuthority('r','p0',ms,{...rules,mode:count?'CLASSIC':'UNKNOWN',manipulatorWeights:weights},()=>.1);
  beginSpeech(a);const v=a.view('p0');assert.equal(v.publicState.phase,'QUESTION');assert.equal(v.publicState.questionerId,'p0');assert.equal(v.publicState.history.length,0);assert.equal(v.spontaneous.words.length,0);assert.equal(v.spontaneousHistory.length,0);for(const m of ms){const w=a.view(m.id);assert.deepEqual(w.spontaneous,v.spontaneous);assert.deepEqual(w.publicState,v.publicState);assert(!('spontaneousState' in w));assert(!('source' in w.spontaneous));assert.throws(()=>action(a,m.id,'question',{text:'測試'}));}
  assert.equal(a.tick(15999),false);assert.equal(a.tick(16000),true);assert(!a.view('p0').spontaneous);assert.deepEqual(a.view('p0').spontaneousHistory[0].answer,['...']);assert.equal(a.view('p0').publicState.questionerId,'p0');assert.equal(a.view('p0').publicState.history.length,0);assert.equal(a.view('p0').spiritDiscoveries.length,0);a.tick(50000);assert(!a.view('p0').spontaneous);action(a,'p0','question',{text:'你幾歲？'});assert.equal(a.view('p0').publicState.phase,'ANSWER');a.finishTestAnswer();assert.equal(a.view('p0').publicState.questionerId,'p1');
 }
});
test('HF03 human spontaneous speech: seeker movement rejected, stop freezes speech but does not unlock input before 10 seconds, record ends with ellipsis',()=>{
 const a=beginSpeech(create({...rules,manipulatorWeights:[0,1]}));const views=members.map(p=>a.view(p.id));const manip=views.find(v=>v.privateState.faction==='MANIPULATOR').privateState.id,seeker=views.find(v=>v.privateState.faction==='SEEKER').privateState.id;const f=a.stepSaucer(0).frame;const players=members.map(p=>({name:p.name,missing:false}));const cells=buildBoard(players,f.bank,f.deck),word=cells.find(c=>c.kind==='base'&&c.text==='是');a.saucerInput(seeker,{kind:'saucer-input',room:a.room,epoch:f.epoch,layoutRevision:f.layoutRevision,seq:1,held:true,x:word.x+word.width/2,y:word.y+word.height/2+TABLE.tipOffset},0);assert.deepEqual(a.stepSaucer(16).frame.position,f.position);assert.equal(a.view('p0').spontaneous.words.length,0);
 selectSpeechCell(a,manip,word,100);assert.deepEqual(a.view('p0').spontaneous.words,['是']);const stop=cells.find(c=>c.kind==='control'&&c.text==='止語');selectSpeechCell(a,manip,stop,1800);assert.equal(a.view('p0').spontaneous.stopped,true);assert.equal(a.stepSaucer(4000),undefined);assert.throws(()=>action(a,'p0','question',{text:'你是誰'}));assert.equal(a.tick(15999),false);a.tick(16000);assert.deepEqual(a.view('p0').spontaneousHistory[0].answer,['是','...']);assert.equal(a.view('p0').publicState.history.length,0);assert.equal(a.view('p0').spiritDiscoveries.length,0);action(a,'p0','question',{text:'你是誰'});const next=a.stepSaucer(4100).frame;assert(next.epoch>f.epoch);a.saucerInput(manip,{kind:'saucer-input',room:a.room,epoch:f.epoch,layoutRevision:f.layoutRevision,seq:999999,held:true,x:150,y:170},4100);assert.deepEqual(a.stepSaucer(4116).frame.position,next.position);
});
test('HF03 autonomous spontaneous speech: coherent and chaotic plans use physical dwell, never unlock clues, always end with ellipsis',()=>{
 const {planSpontaneous}=load('game-host/src/spontaneous.js');let reached=0;const seen=new Set();for(let i=0;i<24;i++){
  const a=create(),p=generateSpiritProfile(i),d=makePublicDeck('',p.personality.traits,'speech-'+i,p.clue);let state=(i+1)*987654321>>>0;const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);let n=0;const eventRandom=()=>n++<2?0:rnd();const plan=planSpontaneous(d,rnd);assert(plan.length>0);seen.add(plan.map(t=>t.text).join('|'));for(const t of plan)assert(buildBoard(members.map(p=>({name:p.name,missing:false})),t.bank??categoryBank(0,0),d).some(c=>c.kind===t.kind&&c.text===t.text));
  beginSpeech(a,eventRandom);for(let t=0;t<10000;t+=16){a.tick(6000+t);a.stepSaucer(t);}const words=a.view('p0').spontaneous.words;assert(words.length<=6);if(words.length)reached++;a.tick(16000);const record=a.view('p0').spontaneousHistory[0];assert.equal(record.answer.at(-1),'...');assert.deepEqual(record.answer.slice(0,-1),words);assert.equal(a.view('p0').spiritDiscoveries.length,0);assert.equal(a.view('p0').publicState.history.length,0);
 }assert(seen.size>=8);assert(reached>=20,`Only ${reached}/24 AI utterances selected a word in time`);
});
test('HF03 spontaneous speech survives host handoff without gaining time or replaying records; expired speech closes immediately',()=>{
 const a=beginSpeech(create());for(let t=0;t<3600;t+=16){a.tick(6000+t);a.stepSaucer(t);}const cp=a.checkpoint(3600,9600);assert(cp.spontaneousState.active);assert(cp.spirit);const b=RoomAuthority.restore(cp,500,10600,{room:'new',hostId:'p1'});assert.equal(b.view('p1').spontaneous.until,16000);assert.deepEqual(b.view('p1').spontaneous.words,a.view('p0').spontaneous.words);assert.deepEqual(b.checkpoint(500,10600).spirit.tokens,cp.spirit.tokens);for(let t=0;t<5400;t+=16){b.tick(10600+t);b.stepSaucer(500+t);}b.tick(16000);assert.equal(b.view('p1').spontaneousHistory.length,1);assert.equal(b.view('p1').spontaneousHistory[0].answer.at(-1),'...');const c=RoomAuthority.restore(cp,500,17000,{room:'new',hostId:'p1'});assert(!c.view('p1').spontaneous);assert.equal(c.view('p1').spontaneousHistory.length,1);assert.deepEqual(c.view('p1').spontaneousHistory[0].answer,[...cp.spontaneousState.active.words,'...']);c.tick(18000);assert.equal(c.view('p1').spontaneousHistory.length,1);const invalid=structuredClone(cp);invalid.spontaneousState.active.until+=10000;assert.throws(()=>RoomAuthority.restore(invalid,500,10600));
});
test('HF03 scheduler suppresses events during briefing, normal answer and skipped turns',()=>{
 const briefing=new RoomAuthority('r','p0',members,rules,()=>.1,5000);briefing.enableSpontaneous(()=>0);const end=briefing.view('p0').briefingUntil;assert.equal(briefing.tick(end-1),false);assert.equal(briefing.tick(end),true);assert(!briefing.view('p0').spontaneous);briefing.tick(end+1);assert.equal(briefing.tick(end+5000),false);assert.equal(briefing.tick(end+5001),true);
 const a=create();a.enableSpontaneous(()=>.9);a.tick(1000);a.tick(50000);assert(!a.view('p0').spontaneous);action(a,'p0','question',{text:'問題'});a.enableSpontaneous(()=>0);a.tick(100000);assert(!a.view('p0').spontaneous);a.finishTestAnswer();a.tick(100100);assert.equal(a.tick(105100),true);assert.equal(a.view('p0').publicState.questionerId,'p1');a.setReconnect(['p2'],130000,106000);assert.equal(a.stepSaucer(0),undefined);assert.equal(a.tick(115100),true);assert(!a.view('p0').spontaneous);assert.equal(a.view('p0').spontaneousHistory.length,1);assert(a.paused);
});
test('HF03 durable ACK arriving after deadline commits speech closure before exposing any expired opportunity',()=>{
 const a=beginSpeech(create());a.stepSaucer(0);const snapshot={schema:1,authority:a.checkpoint(0,6000),chatRateLimits:[],chatHistory:[]};let wall=7000;const events=[];const runtime=new AuthorityRuntime(e=>events.push(e),{mono:()=>wall-7000,wall:()=>wall,origin:7000});runtime.receive({kind:'restore',snapshot,room:'new',hostId:'p1',durable:true});const first=events.at(-1);assert.equal(first.kind,'commit');assert(first.snapshot.authority.spontaneousState.active);wall=17000;runtime.receive({kind:'commit-ack',serial:first.serial,ok:true});const closed=events.at(-1);assert.equal(closed.kind,'commit');assert(!closed.snapshot.authority.spontaneousState.active);assert.equal(closed.snapshot.authority.spontaneousState.history.length,1);assert(!events.some(e=>e.kind==='views'));runtime.receive({kind:'commit-ack',serial:closed.serial,ok:true});assert.equal(events.at(-1).kind,'views');assert(!events.at(-1).views[0].spontaneous);assert.deepEqual(events.at(-1).views[0].spontaneousHistory[0].answer,['...']);runtime.stop();
});

test('HF05 colloquial identity, surname and relationship questions across 24 fictional profiles',()=>{
 for(let i=0;i<24;i++){const p=generateSpiritProfile(Math.imul(i+1,2654435761)>>>0);const d=makePublicDeck('','',`hf05:${i}`);const ask=q=>planDialogue(q,p,d,[],'p0').map(t=>t.text).join('');
 for(const q of ['你好～怎麼稱呼呀？','問你名字','你叫啥名字？','怎麼稱呼你？','你的名字叫什麼？','名字？','你叫什麼名字？'])assert.equal(ask(q),p.name,q);
 for(const q of ['你幾歲了？','年紀多大？','你多大了？'])assert.equal(ask(q),String(p.age),q);
 for(const surname of ['王','林','陳'])assert.equal(ask(`姓${surname}嗎？`),(surname===p.name[0]?'是':'否')+p.name[0]);
 assert.equal(ask('你有另一半嗎？'),p.relationship==='單身'?'沒有':'有');assert.equal(ask('你結婚了嗎？'),p.relationship==='已婚'?'有':'沒有');
 assert.equal(ask('你是什麼性別？'),p.gender);assert.equal(ask('今天天氣如何？'),'不知');
 }
});
test('HF05 recent spontaneous speech supports grounded follow-ups and does not unlock guessed facts',()=>{
 const p=generateSpiritProfile(1234),d=makePublicDeck('','','hf05-speech');const speech=[{after:0,answer:['可能','還沒結束','...']}];const ask=(q,h=[])=>planDialogue(q,p,d,h,'p0',25,[],speech).map(t=>t.text).join('');
 assert(ask('什麼東西還沒結束').includes(p.wish));assert.equal(ask('跟誰的約定？'),p.relation);assert.equal(ask('你答應她什麼？'),p.wish);assert(!discoverClue(p,'什麼東西還沒結束',[p.wish]));
 const history=[{playerId:'p0',question:'聊聊天',answer:['不好說']},{playerId:'p1',question:'說點話',answer:['不想聊']}];
 const response=planDialogue('你一問三不知欸',p,d,history,'p0').map(t=>t.text).join('');assert(response.includes(p.wish));
 for(const q of ['聊聊吧','想跟你說說話','你可以說點別的嗎','你有什麼想告訴我的','有趣嗎']){const tokens=planDialogue(q,p,d,history,'p0');assert(!['不知','不好說','不想聊','請說清楚'].includes(tokens.map(t=>t.text).join('')),q);for(const t of tokens)assert(buildBoard(boardPlayers,t.bank??categoryBank(0,0),d).some(c=>c.kind===t.kind&&c.text===t.text),t.text);}
});

test('HF05 24 profiles: polite and abbreviated facts, everyday life, guarded basic facts and selectable tokens',()=>{
 for(let i=0;i<24;i++){
  const p=generateSpiritProfile(Math.imul(i+101,2654435761)>>>0);
  const cases=[['我可以怎麼稱呼你？',p.name],['你好～怎麼稱呼呀？',p.name],['問你名字',p.name],['你死的時候幾歲？',String(p.age)],['你做哪一行？',p.job],['以前是做什麼工作的？',p.job],['你以前住哪？',p.place],['怎麼走的？',p.death],['什麼時候過世的？',String(p.year)],['最重要的東西？',p.object],['你最想見誰？',p.relation],['你為什麼還在這裡？',p.wish],['你喜歡吃什麼？',p.favoriteFood],['你喜歡什麼動物？',p.favoriteAnimal],['你有什麼興趣？',p.pastime],['你生前有什麼嗜好？',p.pastime],['你是什麼星座？','不知'],['我叫什麼名字？','不知'],['你有另一半嗎？',p.relationship==='單身'?'沒有':'有'],['你結婚了嗎？',p.relationship==='已婚'?'有':'沒有'],['你是什麼性別？',p.gender]];
  for(const [q,expected] of cases){const d=makePublicDeck(q,p.personality.traits,`hf05-casual:${i}:${q}`);const tokens=planDialogue(q,p,d,[],'p0');assert.equal(tokens.map(t=>t.text).join(''),expected,q);for(const t of tokens)assert(buildBoard(boardPlayers,t.bank??categoryBank(0,0),d).some(c=>c.kind===t.kind&&c.text===t.text),`${q}: ${t.text}`);}
  const hostile=Array.from({length:4},()=>({playerId:'p0',question:'你這個騙子，閉嘴',answer:['勿問']}));
  for(const [q,value] of [['你叫什麼名字？',p.name],['你幾歲？',String(p.age)],['你哪一年死的？',String(p.year)],['你生前的職業是什麼？',p.job]]){const d=makePublicDeck(q,p.personality.traits,`guarded:${i}`);assert.equal(planDialogue(q,p,d,hostile,'p0',95).map(t=>t.text).join(''),value,q);}
  assert.equal(discoverClue(p,'你好～怎麼稱呼呀？',[p.name])?.key,'name');assert.equal(discoverClue(p,'問你名字',[p.name])?.key,'name');assert(!discoverClue(p,`姓${p.name[0]}嗎？`,['是',p.name[0]]));
 }
});
test('HF05 actual zero-manipulator round: spoken name unlocks; surname and life answers remain consistent across migration',()=>{
 let a=create(),p=profileOf(a),mono=0;
 const answer=(id,q)=>{action(a,id,'question',{text:q});for(let i=0;i<8000&&a.view(id).publicState.phase==='ANSWER';i++){a.stepSaucer(mono);mono+=16;}assert.notEqual(a.view(id).publicState.phase,'ANSWER',q);return a.view(id).publicState.history.at(-1).answer.join('');};
 assert.equal(answer('p0','你好～怎麼稱呼呀？'),p.name);assert.equal(a.view('p1').spiritDiscoveries.find(c=>c.key==='name')?.value,p.name);
 assert.equal(answer('p1',`姓${p.name[0]}嗎？`),'是'+p.name[0]);
 const cp=a.checkpoint(mono,10000);a=RoomAuthority.restore(cp,mono,11000,{room:'new',hostId:'p1'});assert.equal(profileOf(a).favoriteFood,p.favoriteFood);
 assert.equal(answer('p2','你喜歡吃什麼？'),p.favoriteFood);assert.equal(answer('p3','你有什麼興趣？'),p.pastime);assert.equal(a.view('p1').publicState.phase,'DISCUSSION');
});
test('HF05 spontaneous utterance is available to the real answer driver after handoff',()=>{
 let i=0;const rnd=()=>[0,0,0,.61][i++]??0;const fixed=create().checkpoint(0,1000);let seed=0;while(generateSpiritProfile(seed).motion!=='angry')seed++;fixed.profileSeed=seed;fixed.spiritStyle=generateSpiritProfile(seed).motion;let a=beginSpeech(RoomAuthority.restore(fixed,0,1000,{room:'room',hostId:'p0'}),rnd);for(let t=0;t<10000;t+=16){a.tick(6000+t);a.stepSaucer(t);}a.tick(16000);
 const spoken=a.view('p0').spontaneousHistory[0].answer.join('');assert(spoken.includes('還沒結束'),spoken);
 const cp=a.checkpoint(10000,16000),p=generateSpiritProfile(cp.profileSeed);a=RoomAuthority.restore(cp,10000,17000,{room:'new',hostId:'p1'});
 action(a,'p0','question',{text:'什麼東西還沒結束'});for(let i=0;i<8000&&a.view('p0').publicState.phase==='ANSWER';i++)a.stepSaucer(10000+i*16);
 const answer=a.view('p0').publicState.history.at(-1).answer.join('');assert(answer.includes(p.wish),answer);assert.equal(a.view('p0').spiritDiscoveries.length,0);
});

// Phase 19-X: real authority evidence is private; no contact required from observers.
const {Deduction,MISSION_WORDS}=load('game-host/src/deduction.js');
const {HandTest}=load('game-host/src/hand-test.js');
const cmdAt=(a,id,action,extra,wall,view=a.view(id))=>a.receive(id,JSON.stringify({kind:'game-command',room:a.room,revision:view.revision,phaseRevision:view.phaseRevision,phase:view.publicState.phase,action,...extra}),wall);
function discussionFor(a){for(const p of a.view(a.hostId).publicState.players){action(a,p.id,'question',{text:'你是誰？'});a.finishTestAnswer();}assert.equal(a.view(a.hostId).publicState.phase,'DISCUSSION');}
function drag(a,id,frame,seq,x,y,now){a.saucerInput(id,{kind:'saucer-input',room:a.room,epoch:frame.epoch,layoutRevision:frame.layoutRevision,seq,held:true,x,y},now);}
test('Phase19 X: actual accepted motion only; ordinary/stale drags never produce private attribution or public source fields',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const m=members.find(p=>a.view(p.id).privateState.faction==='MANIPULATOR').id,q=members.find(p=>p.id!==m).id;
 action(a,'p0','question',{text:'Q'});let f=a.stepSaucer(0).frame;drag(a,q,f,1,600,400,10);let r=a.stepSaucer(10);assert.equal(a.checkpoint(10,1000).deductionState.motion.distance,0);drag(a,m,{...f,epoch:f.epoch-1},2,600,400,20);r=a.stepSaucer(20);assert.equal(a.checkpoint(20,1000).deductionState.motion.distance,0);drag(a,m,f,3,600,400,30);r=a.stepSaucer(30);const motion=a.checkpoint(30,1000).deductionState.motion;assert(motion.human[m]>0);assert.deepEqual(Object.keys(motion.human),[m]);assert(!('contributors' in r.frame));assert(!('human' in r.frame));assert.equal(a.view(q).deduction.mission,undefined);assert(a.view(m).deduction.mission);assert.equal(a.view(q).deduction.audit,undefined);assert.equal(a.view(q).deduction.missions,undefined);
});
test('Phase19 X: one-click focus once per round, simultaneous requests, private clues and migration',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const m=members.find(p=>a.view(p.id).privateState.faction==='MANIPULATOR').id,[q1,q2,q3]=members.filter(p=>p.id!==m).map(p=>p.id);action(a,'p0','question',{text:'Q'});const f=a.stepSaucer(0).frame;const v=a.view(q1);cmdAt(a,q1,'focus',{},1000,v);cmdAt(a,q2,'focus',{},1000,v);assert.throws(()=>cmdAt(a,q1,'focus',{},1100));assert.equal(a.view(q3).deduction.focusUntil,undefined);drag(a,m,f,1,650,420,100);a.stepSaucer(100);const b=RoomAuthority.restore(a.checkpoint(100,2000),100,3000,{room:'new',hostId:q1});assert.equal(b.view(q1).deduction.focusUntil,7000);assert.equal(b.view(q1).deduction.available,false);assert.equal(b.tick(6999),false);assert(b.tick(7000));for(const id of [q1,q2]){const clues=b.view(id).deduction.clues;assert.equal(clues.length,1);assert.equal(clues[0].kind,'focus');assert([0,2].includes(clues[0].candidates.length));assert(!clues[0].candidates.includes(id));}assert.deepEqual(b.view(q3).deduction.clues,[]);assert.equal(b.view(q3).deduction.audit,undefined);
});
test('Phase19 X: zero, one and two contributors all yield noisy pair-or-none clues, no-motion focus cannot accuse',()=>{
 for(const n of [4,5,6])for(const count of n===6?[0,1,2]:[0,1]){const roster=Array.from({length:n},(_,i)=>({id:'x'+i,name:'玩家'+i}));const weights=Array(n===6?3:2).fill(0);weights[count]=1;const a=new RoomAuthority('room','x0',roster,{...rules,manipulatorWeights:weights},()=>.1);action(a,'x0','question',{text:'Q'});const g=a.view('x0').publicState,ids=roster.filter(p=>a.view(p.id).privateState.faction==='MANIPULATOR').map(p=>p.id);let pair=0,none=0,wrong=0;for(let i=0;i<80;i++){const d=new Deduction(Math.imul(i+1,2654435761)>>>0);d.assign(ids);const observer=roster.find(p=>!ids.includes(p.id)).id;d.start(observer,g,1000);d.observe(500,ids,!count);d.tick(g,6000);const r=d.view(observer,g).clues[0];if(r.candidates.length){pair++;assert.equal(r.candidates.length,2);assert(!r.candidates.includes(observer));if(count&&!r.candidates.some(p=>ids.includes(p)))wrong++;}else none++;assert.equal(d.view(observer,g).mission,undefined);assert.equal(d.view(observer,g).audit,undefined);}assert(pair>0&&none>0);if(count===1)assert(wrong>0);const d=new Deduction(1);d.start('x0',g,1000);d.tick(g,6000);assert.deepEqual(d.view('x0',g).clues[0].candidates,[]);}
});
test('Phase19 X: secret mission real dwell and undo semantics, bounded fatigue, result only reveal',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const m=members.find(p=>a.view(p.id).privateState.faction==='MANIPULATOR').id,other=members.find(p=>p.id!==m).id,target=a.view(m).deduction.mission.target;assert(MISSION_WORDS.includes(target));manualAnswer(a,target,{undo:true});assert.equal(a.view(m).deduction.mission.done,false);assert.equal(a.view(other).deduction.mission,undefined);const b=create({...rules,manipulatorWeights:[0,1]});const bm=members.find(p=>b.view(p.id).privateState.faction==='MANIPULATOR').id,bt=b.view(bm).deduction.mission.target;manualAnswer(b,bt);assert.equal(b.view(bm).deduction.mission.done,true);assert(b.view(bm).deduction.mission.fatigue>=0&&b.view(bm).deduction.mission.fatigue<=100);const c=RoomAuthority.restore(b.checkpoint(10000,1000),50,2000);assert.deepEqual(c.view(bm).deduction.mission,b.view(bm).deduction.mission);assert.equal(c.view(other).deduction.audit,undefined);c.abort();assert(c.view(other).deduction.audit.some(r=>r.human.includes(bm)));assert.equal(c.view(other).deduction.missions[bm].done,true);
});
test('Phase19 X: majority hand test fences target and non-manipulators, real-time stop, no answer or extra vote',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const m=members.find(p=>a.view(p.id).privateState.faction==='MANIPULATOR').id,others=members.filter(p=>p.id!==m).map(p=>p.id);discussionFor(a);const before=a.view(m).publicState;const v=a.view(m);cmdAt(a,others[0],'hand-test',{target:m},1000,v);cmdAt(a,others[1],'hand-test',{target:m},1000,v);assert(!a.handTesting);cmdAt(a,others[2],'hand-test',{target:m},1000,v);assert(a.handTesting);assert.equal(a.view(m).handTest.active.until,11000);assert(!('autoMoves' in a.view(m).handTest.active));assert.throws(()=>action(a,others[0],'ready',{ready:true}));let f=a.stepSaucer(0).frame;drag(a,m,f,1,650,400,20);drag(a,others[0],f,1,550,350,20);let r=a.stepSaucer(20);assert.deepEqual(r.frame.position,f.position);assert.equal(r.frame.target,null);assert.equal(a.tick(10999),false);assert(a.tick(11000));assert(!a.handTesting);assert.equal(a.view(m).publicState.phase,'DISCUSSION');assert.deepEqual(a.view(m).publicState.history,before.history);assert.equal(a.view(m).publicState.discussionDeadline,before.discussionDeadline+10000);assert.deepEqual(a.view(others[0]).handTest.history,[{target:m,round:1,moved:false,cancelled:false}]);assert.equal(a.view(others[0]).handTest.truth,undefined);assert.throws(()=>action(a,others[0],'hand-test',{target:m}));
});
test('Phase19 X: six-player hand test allows another manipulator; interrupted handoff is not a negative clue',()=>{
 const roster=Array.from({length:6},(_,i)=>({id:'x'+i,name:'玩家'+i}));const a=new RoomAuthority('room','x0',roster,{...rules,manipulatorWeights:[0,0,1]},()=>.1);const [target,other]=roster.filter(p=>a.view(p.id).privateState.faction==='MANIPULATOR').map(p=>p.id);discussionFor(a);for(const p of roster.slice(0,4))cmdAt(a,p.id,'hand-test',{target},1000);assert(a.handTesting);let f=a.stepSaucer(0).frame;drag(a,target,f,1,200,200,20);drag(a,other,f,1,620,420,20);const r=a.stepSaucer(20);assert.equal(r.frame.position.x,620);assert.equal(r.frame.position.y,420);const b=RoomAuthority.restore(a.checkpoint(20,2000),100,12000,{room:'new',hostId:'x1'});assert(!b.handTesting);assert.equal(b.view('x0').handTest.history[0].cancelled,true);assert.equal(b.view('x0').handTest.truth,undefined);b.abort();const truth=b.view('x0').handTest.truth[0];assert(truth.human.includes(other));assert(!truth.human.includes(target));
});
test('Phase19 X: autonomous hand test can move or remain silent, and interrupted reconnection cancels',()=>{
 const a=create();discussionFor(a);for(const p of members.slice(0,3))cmdAt(a,p.id,'hand-test',{target:'p2'},1000);const cp=a.checkpoint(0,1000);for(const autoMoves of [true,false]){const c=structuredClone(cp);c.handTestState.active.autoMoves=autoMoves;const b=RoomAuthority.restore(c,0,1000);for(let t=0;t<10000;t+=20)b.stepSaucer(t);b.tick(11000);assert.equal(b.view('p0').handTest.history[0].moved,autoMoves);assert.equal(b.view('p0').handTest.truth,undefined);}a.setReconnect(['p2'],100000,1200);assert(!a.handTesting);assert(a.view('p0').handTest.history[0].cancelled);
});
test('Phase19 X: guided offline focus and hand test require no held pointer; full snapshot budget',()=>{
 const {TrainingSession}=load('game-host/src/training.js');const t=new TrainingSession(()=>.1,false);t.question('你是誰？');t.focus();for(let i=0;i<2000&&t.view.publicState.phase==='ANSWER';i++)t.step(12);assert(t.view.deduction.clues.some(c=>c.kind==='focus'));while(t.view.publicState.phase==='QUESTION'){t.botQuestion();for(let i=0;i<2000&&t.view.publicState.phase==='ANSWER';i++)t.step(12);}assert.equal(t.view.publicState.phase,'DISCUSSION');t.handTest('bot0');assert(t.view.handTest.active);const until=t.view.handTest.active.until;t.step(1,until);assert(!t.view.handTest.active);const a=create();assert(Buffer.byteLength(JSON.stringify(a.checkpoint(0,1000)))<100000);
});
test('Phase19 X: late durable acknowledgement cannot publish an expired hand trial as negative evidence',()=>{
 let mono=0;const events=[];const runtime=new AuthorityRuntime(e=>events.push(e),{mono:()=>mono,wall:()=>1000+mono,origin:1000});runtime.receive({kind:'start',room:'room',hostId:'p0',members,rules,revision:0,briefingMs:0,testControls:true,durable:true});
 function ack(){const e=events.at(-1);assert.equal(e.kind,'commit');runtime.receive({kind:'commit-ack',serial:e.serial,ok:true});}
 ack();function send(id,action,extra){const v=events.filter(e=>e.kind==='views').at(-1).views.find(v=>v.privateState.id===id);runtime.receive({kind:'command',id,raw:JSON.stringify({kind:'game-command',room:'room',revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action,...extra})});}
 for(const p of members){send(p.id,'question',{text:'Q'});ack();runtime.receive({kind:'finish'});ack();}
 for(const p of members.slice(0,2)){send(p.id,'hand-test',{target:'p2'});ack();}send('p2','hand-test',{target:'p2'});const c=events.at(-1);assert.equal(c.kind,'commit');assert(c.snapshot.authority.handTestState.active);mono=11000;runtime.receive({kind:'commit-ack',serial:c.serial,ok:true});assert.equal(events.at(-1).kind,'commit');assert.equal(events.at(-1).snapshot.authority.handTestState.history[0].cancelled,true);ack();const v=events.at(-1).views[0];assert(!v.handTest.active);assert(v.handTest.history[0].cancelled);assert.equal(v.handTest.truth,undefined);
});

test('Phase19 X HF01: all 4–6 seats confirm profile and mission before any normal gameplay; identical gate schema in all modes',()=>{
 for(const n of [4,5,6])for(const count of [0,1,...(n===6?[2]:[])]){
  const ms=Array.from({length:n},(_,i)=>({id:'p'+i,name:'玩家'+i}));const a=new RoomAuthority('room','p0',ms,{...rules,mode:count?'CLASSIC':'UNKNOWN',manipulatorWeights:Array.from({length:n===6?3:2},(_,i)=>Number(i===count))},()=>.1);a.enableIntro();a.enableSpontaneous(()=>0);
  assert(a.paused);for(const p of ms){const v=a.view(p.id);assert.deepEqual(v.intro,{stage:'profile',confirmed:0,total:n});assert.equal(!!v.deduction.mission,v.privateState.faction==='MANIPULATOR');assert.throws(()=>action(a,p.id,'intro-mission'));assert.throws(()=>action(a,p.id,'question',{text:'姓名'}));assert.throws(()=>action(a,p.id,'focus'));}
  a.tick(1000);a.tick(100000);assert(!a.view('p0').spontaneous);assert.equal(a.stepSaucer(1000),undefined);
  const v=a.view('p0');for(const p of ms)a.receive(p.id,JSON.stringify({kind:'game-command',room:a.room,revision:v.revision,phaseRevision:v.phaseRevision,phase:'QUESTION',action:'intro-profile'}));
  for(const p of ms)assert.equal(a.view(p.id).intro.stage,'mission');for(const p of ms.slice(0,-1))action(a,p.id,'intro-mission');assert.equal(a.view('p0').intro.confirmed,n-1);assert.equal(a.view('p0').intro.stage,'waiting');assert(a.paused);assert.throws(()=>action(a,'p0','question',{text:'姓名'}));action(a,ms.at(-1).id,'intro-mission');assert(!a.paused);assert(!a.view('p0').intro);action(a,'p0','question',{text:'姓名'});assert.equal(a.view('p0').publicState.phase,'ANSWER');
 }
});
test('Phase19 X HF01: pending intro confirmation survives checkpoint and rejects old phase, reconnect and malformed data',()=>{
 const a=create();a.enableIntro();action(a,'p0','intro-profile');action(a,'p0','intro-mission');action(a,'p1','intro-profile');const cp=a.checkpoint(100,1000);const b=RoomAuthority.restore(cp,500,2000,{room:'new',hostId:'p1'});assert.equal(b.view('p0').intro.stage,'waiting');assert.equal(b.view('p1').intro.stage,'mission');assert.equal(b.view('p2').intro.stage,'profile');assert.throws(()=>b.receive('p1',JSON.stringify({kind:'game-command',room:'new',revision:cp.revision,phaseRevision:cp.phaseRevision,phase:'QUESTION',action:'intro-mission'})));b.setReconnect(['p2'],10000,2000);assert.throws(()=>action(b,'p1','intro-mission'));b.setReconnect([],0,3000);action(b,'p1','intro-mission');assert.equal(b.view('p0').intro.confirmed,2);const bad=structuredClone(cp);bad.intro.mission.push('p3');assert.throws(()=>RoomAuthority.restore(bad,500,2000));for(const id of ['p2','p3']){action(b,id,'intro-profile');action(b,id,'intro-mission');}assert(!b.paused);assert(!b.view('p0').intro);
});

test('Phase19 X HF01: durable runtime publishes completed intro only after final acknowledgement is persisted',()=>{
 const events=[];let mono=0;const runtime=new AuthorityRuntime(e=>events.push(e),{mono:()=>mono,wall:()=>1000+mono,origin:1000});
 runtime.receive({kind:'start',room:'room',hostId:'p0',members,rules,revision:0,briefingMs:0,introGate:true,durable:true});
 const ack=()=>{const commit=events.at(-1);assert.equal(commit.kind,'commit');runtime.receive({kind:'commit-ack',serial:commit.serial,ok:true});return events.at(-1);};
 let view=ack();assert(view.paused);assert(view.views.every(v=>v.intro.stage==='profile'));
 const command=(id,action)=>{const v=view.views.find(v=>v.privateState.id===id);runtime.receive({kind:'command',id,raw:JSON.stringify({kind:'game-command',room:'room',revision:v.revision,phaseRevision:v.phaseRevision,phase:v.publicState.phase,action})});};
 for(const p of members){command(p.id,'intro-profile');view=ack();assert(view.paused);}
 for(const p of members.slice(0,-1)){command(p.id,'intro-mission');view=ack();assert(view.paused);}
 command(members.at(-1).id,'intro-mission');const pending=events.at(-1);assert.equal(pending.kind,'commit');assert.equal(pending.snapshot.authority.intro.mission.length,4);const count=events.length;mono+=20000;runtime.step();assert.equal(events.length,count);view=ack();assert(!view.paused);assert(view.views.every(v=>!v.intro));runtime.stop();
});

test('Z-A brain: all twelve personas, bounded emotions, isolated player memory and deterministic strategy',()=>{
 const {SpiritBrain}=load('spirit-ai/src/brain.js');const seen=new Set();const goals=new Set();const a=create();const base=a.view('p0').publicState;
 for(let seed=0;seed<512&&seen.size<12;seed++){const p=generateSpiritProfile(seed);if(seen.has(p.motion))continue;seen.add(p.motion);const b=new SpiritBrain(p),g={...base,questionerId:'p0',currentQuestion:'謝謝你',history:[]};const calm=b.assess(g,25);goals.add(calm.goal);assert.deepEqual(b.assess(g,25),calm);const hostile=b.assess({...g,currentQuestion:'騙子，閉嘴',history:[{playerId:'p0',question:'滾開',answer:['不知']}]},80);assert(hostile.anger>calm.anger);assert(hostile.relations[0].trust<calm.relations[0].trust);assert.deepEqual(hostile.relations[1],calm.relations[1]);for(const v of [hostile.anger,hostile.willingness,hostile.honesty])assert(v>=0&&v<=100);assert(hostile.temper>=.8&&hostile.temper<=1.3);assert.equal(hostile.scores[hostile.strategy],Math.max(...Object.values(hostile.scores)));}
 assert.equal(seen.size,12);assert(goals.size>=7);
});
test('Z-A authority uses brain motion and rebuilds identical private decision after handoff without exposing it',()=>{
 const {SpiritBrain}=load('spirit-ai/src/brain.js');const a=create();action(a,'p0','question',{text:'你好，謝謝你'});a.stepSaucer(0);const cp=a.checkpoint(0,1000),v=a.view('p0');const brain=new SpiritBrain(profileOf(a));const expected=brain.assess(v.publicState,cp.core.rage??25);assert.equal(cp.spirit.temper,expected.temper);const b=RoomAuthority.restore(cp,100,2000,{room:'next',hostId:'p1'});assert.equal(b.checkpoint(100,2000).spirit.temper,cp.spirit.temper);assert.deepEqual(brain.assess(b.view('p1').publicState,cp.core.rage??25),expected);for(const p of members){const view=b.view(p.id);assert(!('brain' in view));assert(!('strategy' in view));assert(!('relations' in view));}
});

// Z-B/C/D: deterministic strategy analysis, actual gameplay, bounded private traces.
const {spiritStrategy}=load('spirit-ai/src/strategy.js');
const {dialogueDisposition}=load('spirit-ai/src/dialogue.js');
const {planSpontaneous}=load('game-host/src/spontaneous.js');
const fixedProfile=(motion)=>{for(let i=0;i<4096;i++){const p=generateSpiritProfile(i);if(p.motion===motion)return {p,seed:i};}throw Error('unreachable persona');};
const fixedAuthority=(motion,weights=[1,0])=>{const a=create({...rules,manipulatorWeights:weights}),cp=a.checkpoint(0,1000);const {seed}=fixedProfile(motion);cp.profileSeed=seed;cp.spiritStyle=motion;return RoomAuthority.restore(cp,0,1000,undefined,()=>.1);};
test('Z-B/D: 240 seeded fictional profiles x 5 situations; all personas/strategies, bounded choices and target-independent hand policy',()=>{
 const base=create().view('p0').publicState,strategies=new Set(),goals=new Set(),personas=new Set();let decisions=0;
 const record=(question,answer=[])=>({playerId:'p0',question,answer});
 for(let i=0;i<240;i++){const p=generateSpiritProfile(Math.imul(i+1,2654435761)>>>0);personas.add(p.motion);
  for(const [rage,h,current,ctx] of [[15,[],'你好',{}],[20,[record('謝謝你'),record('心願是什麼',[p.wish])],'請安息',{}],[85,[record('閉嘴'),record('騙子')],'誰在操盤',{}],[55,Array.from({length:6},()=>record('誰在控制碟子')),'有人在操盤嗎',{tests:[{round:1,moved:true,cancelled:false}],verdicts:[{round:1,choices:['p2'],ritual:false}]}],[75,[record('你是誰',['不想聊']),record('死因',['不知'])],'再說一點',{speech:[{answer:['...']},{answer:['...']}]}]]){
   const g={...base,history:h,questionerId:'p0',currentQuestion:current},d=spiritStrategy(p,g,rage,ctx);decisions++;strategies.add(d.strategy);goals.add(d.goal);
   assert.deepEqual(d,spiritStrategy(p,g,rage,ctx));assert.equal(d.scores[d.strategy],Math.max(...Object.values(d.scores)));assert(d.departure>=10&&d.departure<=90);assert(d.speechChance>=.36&&d.speechChance<=.78);assert(d.handMove>=.42&&d.handMove<=.86);assert(d.senseSpread>=.35&&d.senseSpread<=.9);assert(d.progress>=0&&d.progress<=1);
   const t1={tests:[{round:1,moved:false,cancelled:false,target:'p1'}]},t2={tests:[{round:1,moved:false,cancelled:false,target:'p2'}]};assert.equal(spiritStrategy(p,g,rage,t1).handMove,spiritStrategy(p,g,rage,t2).handMove);
  }
 }assert.equal(decisions,1200);assert.equal(personas.size,12);assert.equal(strategies.size,4);assert.equal(goals.size,8);
});
test('Z-B: guarded strategy changes fiction odds, maintains the same lie when misdirecting and protects discovered facts',()=>{
 const {p}=fixedProfile('deceptive'),history=[{playerId:'p0',question:'閉嘴',answer:[]},{playerId:'p0',question:'騙子',answer:[]}];let cooperates=0,lies=0,cover;
 for(let i=0;i<200;i++){const q=`你怎麼死的？${i}`;const a=dialogueDisposition(p,'death',history,'p0',q,90,'cooperate'),b=dialogueDisposition(p,'death',history,'p0',q,90,'misdirect');if(a.kind==='lie')cooperates++;if(b.kind==='lie'){lies++;cover??=b.value;assert.equal(b.value,cover);assert.notEqual(b.value,p.death);}}
 assert(lies>cooperates&&cooperates>0);assert(cover);const prior=[...history,{playerId:'p0',question:'你怎麼死的？',answer:[cover]}];for(let i=0;i<40;i++)assert.deepEqual(dialogueDisposition(p,'death',prior,'p0',`死因${i}`,90,'misdirect',[2]),{kind:'lie',value:cover});
 const known=[...prior,{playerId:'p1',question:'你怎麼死的？',answer:[p.death]}];assert.deepEqual(dialogueDisposition(p,'death',known,'p0','死因',90,'misdirect',[2]),{kind:'truth',value:p.death});
 for(const q of ['你是系統靈體嗎？','有人在操盤嗎？','誰在操盤？']){const d=makePublicDeck(q,p.personality.traits,'zb-identity'),tokens=planDialogue(q,p,d,[],'p0',25,members.map(m=>({...m,status:'ACTIVE'})),[],'misdirect',50);assert(['不要相信','不確定'].includes(tokens.map(t=>t.text).join('')));assert(!tokens.some(t=>t.kind==='player'));}
});
test('Z-B: strategic spontaneous plans are physically selectable and keep the same event eligibility for same-profile human/system matches',()=>{
 const {p}=fixedProfile('deceptive'),deck=makePublicDeck('',p.personality.traits,'zb-speech'),phrases=new Set();for(const strategy of ['cooperate','guard','hint','misdirect']){const plan=planSpontaneous(deck,()=>0,strategy);phrases.add(plan.map(t=>t.text).join(''));assert(plan.length>0);for(const t of plan)assert(buildBoard(boardPlayers,t.bank??categoryBank(0,0),deck).some(c=>c.kind===t.kind&&c.text===t.text));}assert.equal(phrases.size,4);const story=planSpontaneous(deck,()=>0,'hint',p);assert(story.some(t=>t.text===p.relation));
 for(const motion of ['friendly','deceptive','angry','rational']){const a=fixedAuthority(motion),b=fixedAuthority(motion,[0,1]);const d=spiritStrategy(profileOf(a),a.view('p0').publicState,a.checkpoint(0,1000).core.rage);for(const x of [a,b]){x.enableSpontaneous(()=>d.speechChance-.0001);assert.equal(x.tick(1000),false);}const ac=a.checkpoint(0,1000).spontaneousState,bc=b.checkpoint(0,1000).spontaneousState;assert.equal(ac.due,bc.due);assert.equal(ac.used,bc.used);}
});
test('Z-C: distributed zero-mode sensing stays pair-or-none and actual human contribution stays statistically informative',()=>{
 let total=0;for(const n of [4,5,6]){const roster=Array.from({length:n},(_,i)=>({id:'s'+i,name:'座位'+i,status:'ACTIVE'})),g={...create().view('p0').publicState,phase:'ANSWER',players:roster,questionerId:'s0',currentQuestion:'測試'};let zeroPairs=0,humanPairs=0,zeroHit=0,humanHit=0;let repeats=0,possibleRepeats=0;
  for(let i=0;i<80;i++){const seed=Math.imul(i+1,2654435761)>>>0,zero=new Deduction(seed),human=new Deduction(seed);human.assign(['s1']);let previous;
   for(let round=1;round<=8;round++){const s={...g,round};for(const [d,ids,autonomous] of [[zero,[],true],[human,['s1'],false]]){d.start('s0',s,round*10000);d.observe(500,ids,autonomous);d.tick(s,round*10000+5000,.85);const r=d.view('s0',s).clues.at(-1);total++;assert([0,2].includes(r.candidates.length));assert(!r.candidates.includes('s0'));if(r.candidates.length){if(autonomous){zeroPairs++;zeroHit+=Number(r.candidates.includes('s1'));if(previous){possibleRepeats++;repeats+=Number(previous===r.candidates.join(','));}previous=r.candidates.join(',');}else{humanPairs++;humanHit+=Number(r.candidates.includes('s1'));}}assert.equal(d.view('s0',s).audit,undefined);}}
  }assert(zeroPairs>0&&humanPairs>0);assert(humanHit/humanPairs>zeroHit/zeroPairs+.08,`${n}: ${humanHit/humanPairs} vs ${zeroHit/zeroPairs}`);assert(humanHit<humanPairs);assert(repeats>0&&repeats<possibleRepeats);console.log(`Z-C sense simulation ${n} seats: zero hypothetical hit ${(zeroHit/zeroPairs*100).toFixed(1)}%; human actual hit ${(humanHit/humanPairs*100).toFixed(1)}%; zero consecutive same pair ${(repeats/possibleRepeats*100).toFixed(1)}%`);
 }assert.equal(total,3840);
});
test('Z-C: willingness modifies ritual chance without bypassing active manipulators or changing existing verdict rules',()=>{
 const a=create();round(a);const cp=a.checkpoint(0,1000).core;cp.rage=40;const low=GameCore.restore(cp,()=>.6),high=GameCore.restore(cp,()=>.6);low.attemptRitual(10);high.attemptRitual(90);assert.equal(low.publicView().outcome,null);assert.equal(low.publicView().ritual.failed,true);assert.equal(high.publicView().outcome,'SEEKERS_WIN');
 const b=create({...rules,manipulatorWeights:[0,1]});round(b);const bc=b.checkpoint(0,1000).core;bc.rage=0;const blocked=GameCore.restore(bc,()=>0);blocked.attemptRitual(100);assert.equal(blocked.publicView().outcome,null);assert(blocked.publicView().ritual.failed);
 const friendly=fixedAuthority('friendly'),vengeful=fixedAuthority('vengeful');const gs=friendly.view('p0').publicState;assert(spiritStrategy(profileOf(friendly),gs,20).departure>spiritStrategy(profileOf(vengeful),gs,80).departure);
});
test('Z-D: real decision trace, resolved collective ballot memory, nonexpired trial cancellation on handoff and no peer leakage',()=>{
 let a=fixedAuthority('mysterious');action(a,'p0','question',{text:'你是系統靈體嗎？'});a.stepSaucer(0);let cp=a.checkpoint(0,1000);assert.equal(cp.brainTrace.at(-1).kind,'answer');const plan=cp.spirit.tokens;const b=RoomAuthority.restore(cp,50,2000,{room:'new',hostId:'p1'});assert.deepEqual(b.checkpoint(50,2000).spirit.tokens,plan);assert.deepEqual(b.checkpoint(50,2000).brainTrace,cp.brainTrace);for(const p of members){assert(!('brainTrace' in b.view(p.id)));assert(!('verdictMemory' in b.view(p.id)));}
 const invalid=structuredClone(cp);invalid.brainTrace[0].strategy='cheat';assert.throws(()=>RoomAuthority.restore(invalid,50,2000));
 a=fixedAuthority('friendly');discussionFor(a);for(const p of members.slice(0,3))cmdAt(a,p.id,'hand-test',{target:'p2'},1000);assert(a.handTesting);cp=a.checkpoint(0,1000);assert.equal(cp.brainTrace.at(-1).kind,'hand-test');const hand=RoomAuthority.restore(cp,50,2000,{room:'new',hostId:'p1'});assert(!hand.handTesting);assert(hand.view('p0').handTest.history[0].cancelled);for(const p of members)action(hand,p.id,'ready',{ready:true});for(const p of members)action(hand,p.id,'vote',{choices:[]});const saved=hand.checkpoint(100,3000);assert.deepEqual(saved.verdictMemory,[{round:1,choices:[],ritual:false}]);const restored=RoomAuthority.restore(saved,100,4000,{room:'third',hostId:'p2'});assert.deepEqual(restored.checkpoint(100,4000).verdictMemory,saved.verdictMemory);const bad=structuredClone(saved);bad.verdictMemory[0].choices=['fake'];assert.throws(()=>RoomAuthority.restore(bad,100,4000));
});
test('Z-D: offline training diagnostics only expose its own simulated brain and actual planned tokens',()=>{
 const {TrainingSession}=load('game-host/src/training.js');const t=new TrainingSession(()=>.1,false);t.question('你叫什麼名字？');t.step();const d=t.debugBrain();assert(d.decision.strategy);assert(d.planned.length);assert.equal(d.trace.at(-1).kind,'answer');assert(!('brainTrace' in t.view));assert(!('decision' in t.view));
});

test('Phase23: 105 complete scripted two-round authority matches, 4–6 seats and 0–2 manipulators, real dwell and final verdict',()=>{
 let matches=0,answers=0;for(const n of [4,5,6])for(const count of n===6?[0,1,2]:[0,1])for(let run=0;run<15;run++){
  const roster=Array.from({length:n},(_,i)=>({id:'z'+i,name:'玩家'+i})),weights=Array(n===6?3:2).fill(0);weights[count]=1;
  let a=new RoomAuthority('sim','z0',roster,{...rules,mode:count?'CLASSIC':'UNKNOWN',manipulatorWeights:weights},()=>.1);const cp=a.checkpoint(0,1000);cp.profileSeed=Math.imul(matches+1,2654435761)>>>0;cp.spiritStyle=generateSpiritProfile(cp.profileSeed).motion;a=RoomAuthority.restore(cp,0,1000,undefined,()=>.1);a.enableIntro();for(const p of roster){action(a,p.id,'intro-profile');action(a,p.id,'intro-mission');}assert(!a.paused);
  const manipulators=roster.filter(p=>a.view(p.id).privateState.faction==='MANIPULATOR').map(p=>p.id);assert.equal(manipulators.length,count);let mono=0;
  for(let r=0;r<2;r++){
   for(let j=0;j<n;j++){
    const q=['你叫什麼名字？','你幾歲？','你是系統靈體嗎？','你喜歡吃什麼？','你在嗎？','你願意離開嗎？'][j];const v=a.view('z0');action(a,v.publicState.questionerId,'question',{text:q});let frame=a.stepSaucer(mono+=16).frame;
    if(count){let seq=0;for(const word of ['是','止語']){const cells=buildBoard(roster.map(p=>({name:p.name,missing:false})),frame.bank,frame.deck),cell=cells.find(c=>c.text===word&&(word==='止語'?c.kind==='control':c.kind==='base'));assert(cell);a.saucerInput(manipulators[0],{kind:'saucer-input',room:a.room,epoch:frame.epoch,layoutRevision:frame.layoutRevision,seq:++seq,held:false,commit:true,x:cell.x+cell.width/2,y:cell.y+cell.height/2+TABLE.tipOffset},mono);for(let k=0;k<17;k++){const step=a.stepSaucer(mono+=100);if(step)frame=step.frame;}}}
    else {let finished=false;for(let k=0;k<8000;k++){if(!a.stepSaucer(mono+=16)){finished=true;break;}}assert(finished,q);}
    const h=a.view('z0').publicState.history;answers++;
    assert.equal(h.length,r*n+j+1);assert(h.at(-1).answer.length>0,q);
   }
   assert.equal(a.view('z0').publicState.phase,'DISCUSSION');for(const p of roster)action(a,p.id,'ready',{ready:true});assert.equal(a.view('z0').publicState.phase,r===0?'VOTE':'FINAL_JUDGEMENT');for(const p of roster)action(a,p.id,'vote',{choices:r===0?[]:manipulators});
  }
  assert.equal(a.view('z0').publicState.outcome,'SEEKERS_WIN');assert.equal(a.view('z0').publicState.history.length,2*n);const saved=a.checkpoint(mono,1000);assert(saved.brainTrace.length<=32);assert.equal(saved.verdictMemory.length,2);assert(Buffer.byteLength(JSON.stringify(saved))<100000);matches++;
 }assert.equal(matches,105);assert.equal(answers,1080);
});

test('Y: countermeasures are authority gated, bounded, private and survive restore',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]});const m=members.find(p=>a.view(p.id).privateState.faction==='MANIPULATOR').id,q=members.find(p=>p.id!==m).id;
 assert.throws(()=>action(a,m,'skill',{skill:'conceal'}));action(a,'p0','question',{text:'Q'});
 assert.throws(()=>action(a,q,'skill',{skill:'conceal'}));assert.throws(()=>action(a,m,'skill',{skill:'unknown'}));
 action(a,m,'skill',{skill:'conceal'});assert.equal(a.view(m).deduction.skills.conceal,1);assert.equal(a.view(q).deduction.skills,undefined);assert.throws(()=>action(a,m,'skill',{skill:'conceal'}));
 action(a,m,'skill',{skill:'misdirect'});assert.throws(()=>action(a,m,'skill',{skill:'misdirect'}));action(a,m,'skill',{skill:'recover'});assert.throws(()=>action(a,m,'skill',{skill:'recover'}));
 const b=restore(a);assert.deepEqual(b.view(m).deduction.skills,a.view(m).deduction.skills);assert.equal(b.view(q).deduction.skills,undefined);assert.throws(()=>action(b,m,'skill',{skill:'misdirect'}));
 b.finishTestAnswer();assert.deepEqual(b.checkpoint(0,1000).deductionState.conceal,{});assert.deepEqual(b.checkpoint(0,1000).deductionState.misdirect,{});
 action(b,'p1','question',{text:'Q'});action(b,m,'skill',{skill:'conceal'});assert.equal(b.view(m).deduction.skills.conceal,0);
});
test('Y: sharing is opt-in, authentic, scoped to discussion, deduplicated and migrates',()=>{
 const a=create();discussionFor(a);const cp=a.checkpoint(0,1000);cp.deductionState.serial=3;cp.deductionState.clues.p0=[1,2,3].map(serial=>({serial,round:1,turn:0,kind:'focus',candidates:['p1','p2']}));const b=RoomAuthority.restore(cp,0,1000);
 assert.equal(b.view('p1').deduction.clues.length,0);assert.equal(b.view('p1').deduction.shared.length,0);assert.throws(()=>action(b,'p1','share-sense',{serial:1}));action(b,'p0','share-sense',{serial:1});assert.equal(b.view('p1').deduction.shared[0].by,'p0');assert.equal(b.view('p1').deduction.clues.length,0);assert.throws(()=>action(b,'p0','share-sense',{serial:1}));action(b,'p0','share-sense',{serial:2});assert.throws(()=>action(b,'p0','share-sense',{serial:3}));const c=restore(b);assert.deepEqual(c.view('p2').deduction.shared,b.view('p2').deduction.shared);assert.throws(()=>action(c,'p0','share-sense',{serial:3}));
});

test('Y03/Y07 ghost: authority skill hands over a full answer to Spirit Brain, fences human input and restores planned dwell',()=>{
 const a=create({...rules,manipulatorWeights:[0,1]}),m=members.find(p=>a.view(p.id).privateState.faction==='MANIPULATOR').id,q=members.find(p=>p.id!==m).id;
 action(a,'p0','question',{text:'你叫什麼名字？'});assert.throws(()=>action(a,q,'skill',{skill:'ghost'}));assert.equal(a.view(m).deduction.ghostAvailable,true);const old=a.stepSaucer(0).frame;action(a,m,'skill',{skill:'ghost'});assert.equal(a.view(m).deduction.ghostActive,true);assert.equal(a.view(q).deduction.ghostActive,false);assert.equal(a.view(m).deduction.skills.ghost,0);assert.equal(a.view(q).deduction.skills,undefined);assert.throws(()=>action(a,m,'skill',{skill:'ghost'}));assert.throws(()=>action(a,m,'skill',{skill:'conceal'}));
 let mono=0,f;for(let i=0;i<12;i++){f=a.stepSaucer(mono+=16).frame;drag(a,m,f,i+1,700,600,mono);drag(a,m,old,i+1,700,600,mono);}
 const cp=a.checkpoint(mono,1000);assert(cp.spirit.tokens.length);assert(cp.deductionState.motion.spirit>0);assert.deepEqual(cp.deductionState.motion.human,{});assert.notEqual(f.epoch,old.epoch);const b=RoomAuthority.restore(cp,mono,2000,{room:'new',hostId:q});assert.deepEqual(b.checkpoint(mono,2000).spirit.tokens,cp.spirit.tokens);assert(b.view(m).deduction.ghostActive);assert(!b.view(q).deduction.ghostActive);
 for(let i=0;i<10000&&b.view(q).publicState.phase==='ANSWER';i++){const r=b.stepSaucer(mono+=16);if(r)drag(b,m,r.frame,i+1,700,600,mono);}assert.equal(b.view(q).publicState.phase,'QUESTION');assert(b.view(q).publicState.history[0].answer.length);const saved=b.checkpoint(mono,2000);assert(saved.deductionState.audit.at(-1).spirit);assert.deepEqual(saved.deductionState.audit.at(-1).human,[]);assert(!b.view(m).deduction.ghostActive);assert.equal(b.view(q).score,undefined);action(b,'p1','question',{text:'Q'});assert.throws(()=>action(b,m,'skill',{skill:'ghost'}));const next=b.stepSaucer(mono+=16).frame;drag(b,m,next,1,650,400,mono);b.stepSaucer(mono+=16);assert(b.checkpoint(mono,2000).deductionState.motion.human[m]>0);
 const invalid=structuredClone(cp);invalid.deductionState.ghostTurn=999;assert.throws(()=>RoomAuthority.restore(invalid,mono,2000));
});
test('Y04: four seeded mission variants, actual motion, undo, distinct answers, speech-only, survival and restore',()=>{
 const g=create({...rules,manipulatorWeights:[0,1]}).view('p0').publicState,answer={...g,phase:'ANSWER',round:1};const variants=new Map();for(let i=0;i<100&&variants.size<4;i++){const d=new Deduction(Math.imul(i+1,2654435761)>>>0);d.assign(['p1']);d.diversify();const m=d.view('p1',answer).mission;variants.set(m.kind,d);}assert.equal(variants.size,4);
 for(const [kind,d] of variants){const target=d.view('p1',answer).mission.target;assert.equal(d.view('p0',answer).mission,undefined);const retained=(type,undo=false,human=true)=>{d.observe(50,human?['p1']:[],!human);d.confirm(target);if(undo)d.confirm(undefined,true);d.finish(answer,type);};
 retained('answer',true);assert.equal(d.view('p1',answer).mission.done,false);retained('answer',false,false);assert.equal(d.view('p1',answer).mission.done,false);
 if(kind==='repeat'){retained('speech');assert.equal(d.view('p1',answer).mission.progress,0);retained('answer');assert.equal(d.view('p1',answer).mission.progress,1);assert(!d.view('p1',answer).mission.done);retained('answer');}else if(kind==='speech'){retained('answer');assert(!d.view('p1',answer).mission.done);retained('speech');}else if(kind==='survive'){retained('answer');assert(!d.view('p1',answer).mission.done);d.finishMatch({...g,phase:'RESULT',outcome:'ABORTED'});assert(!d.view('p1',answer).mission.done);d.finishMatch({...g,phase:'RESULT',outcome:'MANIPULATORS_WIN'});}else retained('answer');
 assert(d.view('p1',answer).mission.done,kind);const restored=Deduction.restore(d.checkpoint(),members.map(p=>p.id),2,['p1']);assert.deepEqual(restored.view('p1',answer).mission,d.view('p1',answer).mission);assert.equal(restored.view('p0',answer).missions,undefined);
 }
});
test('Y08/Y09: identical one-time final runoff in zero and nonzero modes, stale votes fenced, final individual judgement scored privately',()=>{
 for(const count of [0,1]){const a=create({...rules,manipulatorWeights:count?[0,1]:[1,0]});round(a);for(const p of members)action(a,p.id,'vote',{choices:[]});round(a);const old=a.view('p0');const actual=members.filter(p=>a.view(p.id).privateState.faction==='MANIPULATOR').map(p=>p.id);const wrong=count?[]:['p1'];for(let i=0;i<4;i++)action(a,members[i].id,'vote',{choices:i<2?actual:wrong});assert.equal(a.view('p0').publicState.phase,'FINAL_JUDGEMENT');assert(a.view('p0').vote.runoff);assert.equal(a.view('p0').vote.count,0);assert.equal(a.view('p0').score,undefined);assert.throws(()=>cmdAt(a,'p0','vote',{choices:actual},1000,old));const b=restore(a);assert(b.view('p0').vote.runoff);const incorrect=members.find(p=>!actual.includes(p.id)).id;for(const p of members)action(b,p.id,'vote',{choices:p.id===incorrect?wrong:actual});assert.equal(b.view('p0').publicState.outcome,'SEEKERS_WIN');for(const p of members){const v=b.view(p.id);assert(v.score.total>=0&&v.score.total<=100);assert.equal(v.score.total,Object.values(v.score.parts).reduce((x,y)=>x+y,0));if(v.privateState.faction==='SEEKER')assert.equal(v.score.parts.judgement,p.id===incorrect?0:20);}const restored=RoomAuthority.restore(b.checkpoint(100,10000),200,11000);assert.deepEqual(restored.view(incorrect).score,b.view(incorrect).score);}
 const c=create();round(c);for(const p of members)action(c,p.id,'vote',{choices:[]});round(c);for(let k=0;k<2;k++)for(let i=0;i<4;i++)action(c,members[i].id,'vote',{choices:i<2?[]:['p1']});assert.equal(c.view('p0').publicState.outcome,'ALL_LOSE');const aborted=create();aborted.abort();assert.equal(aborted.view('p0').score,undefined);
});
test('Y11: offline known manipulator training executes real four skill commands and autonomous dwell',()=>{
 const {TrainingSession}=load('game-host/src/training.js');const t=new TrainingSession(undefined,false,true);assert.equal(t.view.privateState.faction,'MANIPULATOR');assert(t.view.deduction.mission.kind);assert(!t.view.intro);t.question('姓名');t.skill('conceal');t.skill('misdirect');t.skill('recover');t.skill('ghost');assert(t.view.deduction.ghostActive);assert.deepEqual(t.view.deduction.skills,{conceal:1,misdirect:0,recover:0,ghost:0});for(let i=0;i<2000&&t.view.publicState.phase==='ANSWER';i++)t.step(12);assert.equal(t.view.publicState.phase,'QUESTION');assert(t.view.publicState.history[0].answer.length);assert(t.debugBrain().trace.length);
});

test('Y02/Y12: blind evidence-only hypotheses over 1,400 seeded matches with and without countermeasures; no truth passed to voter',()=>{
 const {rankEvidence}=load('game-host/src/assessment.js');const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
 const rand=seed=>()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};const summary=[];
 for(const n of [4,5,6])for(let count=0;count<=(n===6?2:1);count++)for(const counter of [false,true]){
  let voters=0,exact=0,unknown=0,zeroFalse=0,wins=0,rounds=0,samples=0,confident=0;
  for(let run=0;run<100;run++){
   const rng=rand(Math.imul(run+1,0x9e3779b1)^Math.imul(n*7+count+1,0x85ebca6b));const ids=Array.from({length:n},(_,i)=>'b'+i),shuffle=[...ids];for(let i=n-1;i>0;i--){const j=Math.floor(rng()*(i+1));[shuffle[i],shuffle[j]]=[shuffle[j],shuffle[i]];}const hidden=shuffle.slice(0,count).sort(),d=new Deduction(Math.floor(rng()*4294967296));d.assign(hidden);const maxRounds=n===4?2:3;const g={phase:'ANSWER',round:1,players:ids.map(id=>({id,name:id,status:'ACTIVE'})),questionerId:ids[0],history:[],currentQuestion:'你是誰？',answer:[],readyIds:[],discussionDeadline:null,outcome:null};const already=new Set(),trial=new HandTest();let turn=0;
   for(let round=1;round<=maxRounds;round++){g.round=round;g.phase='ANSWER';const focusAt=new Map(ids.map(id=>[id,Math.floor(rng()*n)]));for(let t=0;t<n;t++){g.questionerId=ids[t];g.answer=[];for(const id of ids)if(focusAt.get(id)===t)d.start(id,g,turn*10000);let ghost=false;if(counter&&count){const owner=hidden[turn%count];if(!already.has(owner)&&rng()<.20){d.useSkill(owner,'ghost',g);already.add(owner);ghost=true;}else{const v=d.view(owner,g);if(v.skills.conceal&&rng()<.20)d.useSkill(owner,'conceal',g);if(v.skills.misdirect&&rng()<.20)d.useSkill(owner,'misdirect',g);if(v.skills.recover&&rng()<.25)d.useSkill(owner,'recover',g);}}
    if(rng()>=.12){const contributors=ghost?[]:hidden.filter(()=>rng()<.7);if(count&&!ghost&&!contributors.length)contributors.push(hidden[Math.floor(rng()*count)]);d.observe(200+rng()*1000,contributors,!count||ghost);}d.finish(g,'answer',.65);g.history.push({playerId:ids[t],question:'你是誰？',answer:[]});turn++;}
    g.phase='DISCUSSION';for(const id of ids){const v=d.view(id,g);const available=v.clues.filter(r=>r.round===round&&r.candidates.length===2&&!v.shared.some(x=>x.by===id&&x.serial===r.serial));for(const r of available.slice(0,2))if(rng()<.7)d.share(id,r.serial,g);}const publicRows=d.view(ids[0],g).shared;const publicCounts=ids.map(id=>({id,n:publicRows.filter(r=>r.candidates.includes(id)).length,tie:rng()})).sort((a,b)=>b.n-a.n||a.tie-b.tie);const target=publicCounts[0].id;for(const id of ids){if(trial.active)break;trial.vote(id,target,g,round*100000,rng,.65);}const eligible=hidden.filter(id=>id!==target);if(!hidden.length&&trial.active.autoMoves)trial.observe(200,[],true);else if(eligible.length&&rng()<.70)trial.observe(200,[eligible[0]],false);trial.finish(false);rounds++;
   }
   // Voters know only their own role, their own senses, and the voluntarily shared evidence.
   // No hidden role list, source attribution, seed or correct answer enters rankEvidence.
   const ballots=[];for(const id of ids){if(hidden.includes(id)){ballots.push([]);continue;}const v=d.view(id,g),rows=[...v.clues.map(r=>({...r,observer:id})),...v.shared.filter(r=>r.by!==id).map(r=>({...r,observer:r.by}))];const inference=rankEvidence(ids,id,rows,n===6?2:1,trial.view(id,g).history);assert(inference.ranked.every(x=>!x.ids.includes(id)&&x.ids.length<=(n===6?2:1)));voters++;samples+=inference.samples;if(inference.verdict===null)unknown++;else{confident++;if(same(inference.verdict,hidden))exact++;if(!count&&inference.verdict.length)zeroFalse++;}ballots.push(inference.verdict??[]);}
   const tally=new Map();for(const b of ballots){const k=JSON.stringify([...b].sort());tally.set(k,(tally.get(k)??0)+1);}const winner=[...tally].find(([,v])=>v>n/2);if(winner&&same(JSON.parse(winner[0]),hidden))wins++;
  }
  summary.push({n,count,counter,matches:100,voters,exact,unknown,zeroFalse,wins,rounds,samples,confident});
 }
 const total=summary.reduce((sum,x)=>sum+x.matches,0);assert.equal(total,1400);const zero=summary.filter(x=>x.count===0),human=summary.filter(x=>x.count>0);assert(zero.reduce((s,x)=>s+x.exact,0)>zero.reduce((s,x)=>s+x.zeroFalse,0));assert(human.reduce((s,x)=>s+x.exact,0)>0);assert(summary.some(x=>x.unknown>0));console.log('Y_BLIND_RESULTS '+JSON.stringify(summary));
 const weak=rankEvidence(['a','b','c','d'],'a',[]);assert.equal(weak.verdict,null);const e={observer:'a',turn:1,kind:'focus',candidates:['b','c']};assert.equal(rankEvidence(['a','b','c','d'],'a',[e,e,e]).samples,1);
});

// Phase19 C–H: cosmetic decisions and recipient-specific views are independent of actual factions.
const {planHorror,horrorRandom,horrorChance,horrorView,restoreHorror,HORROR_PERSONAS}=load('game-host/src/horror.js');
const {HORROR_CATALOG,HORROR_DURATION,HORROR_COOLDOWN,RITUAL_HORROR_DURATION,validHorrorCue,horrorPan}=load('shared-protocol/src/horror.js');
const horrorDecision=(anger=30,strategy='cooperate',playfulness=30)=>({anger,strategy,playfulness,relations:members.map(m=>({id:m.id,trust:50,hostility:0,questions:0,kind:0,hostile:0}))});
const horrorGame=()=>{const a=create();action(a,'p0','question',{text:'你好'});a.finishTestAnswer();return a.view('p0').publicState;};
test('C-H: 12 weighted persona repertoires, bounded intensity/chance, 12 ordinary kinds and stable random stream',()=>{
 const g=horrorGame(),now=1700000000000,seen=new Set();assert.equal(Object.keys(HORROR_PERSONAS).length,12);
 assert(horrorChance(horrorDecision(90,'guard'))>horrorChance(horrorDecision(10)));assert(horrorChance(horrorDecision(100,'misdirect',100))<=.74);
 for(const style of Object.keys(HORROR_PERSONAS)){
  const counts=new Map();let triggered=0,preferred=0;for(let i=0;i<1000;i++){
   const key=`${style}:${i}`,d=horrorDecision(55,'hint');const p=planHorror(g,style,d,'answer',42,now,undefined,horrorRandom(key));
   assert.deepEqual(p,planHorror(g,style,d,'answer',42,now,undefined,horrorRandom(key)));
   if(!p)continue;triggered++;const c=p.cue;assert(validHorrorCue(c));assert.equal(c.level,2);assert.equal(c.until-now,HORROR_DURATION);assert.equal(c.scope,HORROR_CATALOG[c.kind].scope);if(c.scope==='private')assert(members.some(m=>m.id===p.recipient));else assert.equal(p.recipient,undefined);
   seen.add(c.kind);counts.set(c.kind,(counts.get(c.kind)??0)+1);if(HORROR_PERSONAS[style].includes(c.kind))preferred++;
  }
  assert(triggered>300&&triggered<800,style);assert(preferred/triggered>HORROR_PERSONAS[style].length/12+.12,style);assert(counts.size>=9,style);
 }
 assert.equal(seen.size,12);for(const [anger,level] of [[0,1],[45,2],[100,3]]){const p=planHorror(g,'angry',horrorDecision(anger),'answer',42,now,undefined,()=>0);assert.equal(p.cue.level,level);}
 for(let direction=0;direction<12;direction++)for(let seat=0;seat<6;seat++)assert(Math.abs(horrorPan(direction,seat,6))<=.78);
});
test('C-H: cooldown, scope, active-seat weighting, deadline and malformed checkpoint validation',()=>{
 const g=horrorGame(),now=1700000000000,d=horrorDecision(60,'misdirect');let p;
 for(let i=0;i<1000;i++){const t=planHorror(g,'deceptive',d,'answer',42,now,undefined,horrorRandom('private'+i));if(t?.recipient){p=t;break;}}
 assert(p);const who=p.recipient,other=members.find(m=>m.id!==who).id;
 assert.deepEqual(horrorView(p,g,who,now),p.cue);assert.equal(horrorView(p,g,other,now),undefined);assert.equal(horrorView(p,g,who,now-1),undefined);assert.equal(horrorView(p,g,who,p.cue.until),undefined);
 assert(!('recipient' in horrorView(p,g,who,now)));assert.equal(planHorror(g,'angry',d,'answer',43,p.cue.until+HORROR_COOLDOWN-1,p,()=>0),undefined);assert(planHorror(g,'angry',d,'answer',43,p.cue.until+HORROR_COOLDOWN,p,()=>0));
 assert.deepEqual(restoreHorror(p,g,42),p);for(const mutate of [x=>x.recipient='outsider',x=>x.cue.scope='shared',x=>x.cue.until+=1,x=>x.cue.direction=100,x=>x.cue.id='h-1-1-43-answer',x=>x.cue.kind='__proto__']){const b=structuredClone(p);mutate(b);assert.throws(()=>restoreHorror(b,g,42));}
 const noAudience={...g,players:g.players.map(x=>({...x,status:'MISSING'}))};let shared;for(let i=0;i<1000;i++){const x=planHorror(noAudience,'deceptive',d,'answer',42,now,undefined,horrorRandom('no'+i));if(x){assert.equal(x.cue.scope,'shared');shared=x;}}
 assert(shared);assert.deepEqual(horrorView(shared,g,'p0',now),horrorView(shared,g,'p3',now));
});
test('C-H: actual RoomAuthority answer cues private/shared, zero/human parity, persisted handoff, expiry and legacy checkpoint',()=>{
 const original=Date.now;let wall=1700000000000;Date.now=()=>wall;
 try{
  let shared,privateCase;
  for(let seed=0;seed<200&&(!shared||!privateCase);seed++){
   const a=create(),cp=a.checkpoint(0,wall),profile=generateSpiritProfile(seed);cp.profileSeed=seed;cp.spiritStyle=profile.motion;
   const zero=RoomAuthority.restore(cp,0,wall,undefined,()=>.1);const humanSource=create({...rules,manipulatorWeights:[0,1]}).checkpoint(0,wall);humanSource.profileSeed=seed;humanSource.spiritStyle=profile.motion;
   const human=RoomAuthority.restore(humanSource,0,wall,undefined,()=>.1);
   for(const x of [zero,human]){action(x,'p0','question',{text:'你是誰？'});x.finishTestAnswer();}
   assert.deepEqual(zero.checkpoint(0,wall).horrorState,human.checkpoint(0,wall).horrorState);
   const state=zero.checkpoint(0,wall).horrorState;if(!state)continue;
   const views=members.map(m=>zero.view(m.id)),heard=views.filter(v=>v.horrorEvent);assert.equal(heard.length,state.cue.scope==='private'?1:4);
   for(const v of views){assert(!('horrorState' in v));if(v.horrorEvent){assert.deepEqual(v.horrorEvent,state.cue);assert(!('recipient' in v.horrorEvent));}}
   if(state.cue.scope==='private'){assert.equal(heard[0].privateState.id,state.recipient);privateCase=zero;}else shared=zero;
  }
  assert(shared&&privateCase);
  for(const a of [shared,privateCase]){const cp=a.checkpoint(0,wall),state=cp.horrorState,recipient=state.recipient??'p0';const after=RoomAuthority.restore(cp,10,wall,{room:'new-room',hostId:'p1'},()=>.1);assert.deepEqual(after.view(recipient).horrorEvent,state.cue);assert.equal(after.checkpoint(10,wall).horrorState.cue.until,state.cue.until);wall=state.cue.until;assert.equal(after.view(recipient).horrorEvent,undefined);wall=1700000000000;const bad=structuredClone(cp);bad.horrorState.cue.level=99;assert.throws(()=>RoomAuthority.restore(bad,10,wall));const legacy=structuredClone(cp);delete legacy.horrorState;assert.equal(RoomAuthority.restore(legacy,10,wall).view(recipient).horrorEvent,undefined);}
 }finally{Date.now=original;}
});
test('C-H: actual completed spontaneous speech can issue a cue but no cue is issued during its active interval',()=>{
 const original=Date.now;let wall=1700000000000;Date.now=()=>wall;
 try{let found=false;for(let seed=0;seed<80&&!found;seed++){
  const cp=create().checkpoint(0,wall),p=generateSpiritProfile(seed);cp.profileSeed=seed;cp.spiritStyle=p.motion;const a=RoomAuthority.restore(cp,0,wall,undefined,()=>.1);a.enableSpontaneous(()=>0);a.tick(wall);wall+=5000;a.tick(wall);assert(a.view('p0').spontaneous);assert.equal(a.checkpoint(0,wall).horrorState,undefined);wall+=10000;a.tick(wall);const x=a.checkpoint(0,wall).horrorState;if(x){assert(x.cue.id.endsWith('-speech'));assert.equal(x.cue.startedAt,wall);found=true;}
 }assert(found);}finally{Date.now=original;}
});
test('C-H: real ritual success, failure, collapse cues match outcomes, reach all four seats and bypass cosmetic cooldown',()=>{
 const original=Date.now;const wall=1700000000000;Date.now=()=>wall;
 try{for(const [weights,rage,roll,kind,outcome] of [[[1,0],10,.01,'release','SEEKERS_WIN'],[[0,1],20,.99,'fracture',null],[[1,0],95,.01,'collapse','SPIRIT_WIN']]){
  const a=create({...rules,manipulatorWeights:weights});round(a);const cp=a.checkpoint(0,wall);cp.core.rage=rage;const b=RoomAuthority.restore(cp,0,wall,undefined,()=>roll);for(const p of members)action(b,p.id,'vote',{choices:[],ritual:true});const cues=members.map(p=>b.view(p.id).horrorEvent);assert(cues.every(c=>c&&c.kind===kind&&c.until-c.startedAt===RITUAL_HORROR_DURATION));assert(cues.every(c=>JSON.stringify(c)===JSON.stringify(cues[0])));assert.equal(b.view('p0').publicState.outcome,outcome);assert.equal(b.checkpoint(0,wall).horrorState.recipient,undefined);
 }}finally{Date.now=original;}
});

const {storyChapters,storyEventMotifs,storyReply,storyEnding}=load('spirit-ai/src/narrative.js');
test('Phase21: public chapters reveal only confirmed fields, in any discovery order, with no new secret payload',()=>{
 const p=generateSpiritProfile(9345),clues=CLUE_FIELDS.map(([key,label])=>({key,label,value:key==='personality'?p.personality.name:String(p[key])}));
 assert.equal(storyChapters([]).filter(x=>x.unlocked).length,0);
 const partial=storyChapters(clues.filter(x=>x.key==='job'));assert.equal(partial.filter(x=>x.unlocked).length,0);
 const bond=storyChapters(clues.filter(x=>['object','relation'].includes(x.key)));assert.equal(bond.filter(x=>x.unlocked).length,1);assert(bond[1].text.includes(p.object)&&bond[1].text.includes(p.relation));
 const complete=storyChapters(clues);assert.equal(complete.filter(x=>x.unlocked).length,4);assert.deepEqual(complete,storyChapters([...clues].reverse()));assert(storyEnding(p,'SEEKERS_WIN').includes(p.event));
 const a=create();const b=restore(a);assert.deepEqual(storyChapters(a.view('p0').spiritDiscoveries),storyChapters(b.view('p1').spiritDiscoveries));
});
test('Phase21: all new fictional narrative questions match canonical facts and physically selectable tokens across 120 profiles',()=>{
 const seen=new Set();for(let i=0;i<120;i++){const p=generateSpiritProfile(Math.imul(i+1,2654435761)>>>0);seen.add(p.death);for(const [q,expected] of [['你生前在哪裡工作？',p.place+p.job],['你的紀念物跟誰有關？',p.relation],['你最後的約定是什麼？',p.wish],['你離世時在什麼地方？',p.deathPlace]]){const d=makePublicDeck(q,p.personality.traits,'story:'+i);assert.equal(storyReply(q,p).join(''),expected);const ts=planDialogue(q,p,d,[],'p0');assert.equal(ts.map(t=>t.text).join(''),expected,q);for(const t of ts)assert(buildBoard(boardPlayers,t.bank??categoryBank(0,0),d).some(c=>c.kind===t.kind&&c.text===t.text));}}
 assert.equal(seen.size,8);
});
test('Phase21: story horror motifs use confirmed facts only; incorrect and leading claims do not bias events',()=>{
 const g=horrorGame(),d=horrorDecision(40),now=1700000000000;const p=generateSpiritProfile(1),r={playerId:'p0',question:'你怎麼死的？',answer:[p.death]};const motifs=storyEventMotifs(p,r);assert.equal(motifs.length,2);assert.deepEqual(storyEventMotifs(p,{...r,answer:['不知']}),[]);assert.deepEqual(storyEventMotifs(p,{...r,question:`你是${p.death}的嗎？`}),[]);assert.deepEqual(storyEventMotifs(p,undefined),[]);
 let before=0,after=0;for(let i=0;i<500;i++){const key='story-motif:'+i;const a=planHorror(g,p.motion,d,'answer',42,now,undefined,horrorRandom(key)),b=planHorror(g,p.motion,d,'answer',42,now,undefined,horrorRandom(key),motifs);assert.equal(!!a,!!b);if(a&&motifs.includes(a.cue.kind))before++;if(b&&motifs.includes(b.cue.kind))after++;}assert(after>before,`${before}/${after}`);
});
test('Phase22 result archive token is result-only, stable across host transfer and distinct between matches',()=>{const a=create();assert.equal(a.view('p0').resultArchiveId,undefined);const token=a.checkpoint(100,1000).archiveId;assert(token);assert.notEqual(create().checkpoint(100,1000).archiveId,token);const b=restore(a);round(b);for(const p of members)action(b,p.id,'vote',{choices:[]});round(b);for(const p of members)action(b,p.id,'vote',{choices:[]});assert.equal(b.view('p0').publicState.phase,'RESULT');assert.equal(b.view('p0').resultArchiveId,token);assert.equal(restore(b).view('p1').resultArchiveId,token);const bad=a.checkpoint(100,1000);bad.archiveId='invalid';assert.throws(()=>RoomAuthority.restore(bad,100,2000));delete bad.archiveId;const legacy=RoomAuthority.restore(bad,100,2000);assert.doesNotThrow(()=>restore(legacy));const aborted=create();aborted.abort();assert.equal(aborted.view('p0').resultArchiveId,undefined);});
