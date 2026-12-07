const assert=require('node:assert/strict'),path=require('node:path');
if(!process.env.WMI_PHASE18_UI_BUILD)throw Error('Use node scripts/test-phase18-ui.mjs');
const load=p=>require(path.join(process.env.WMI_PHASE18_UI_BUILD,p));
let drawn=[],failBlit=false,contextLost=false;const ctx=new Proxy({}, {get:(o,k)=>k==='drawImage'?()=>{if(failBlit)throw Error('simulated bitmap failure');}:k==='isContextLost'?()=>contextLost:k==='measureText'?s=>({width:String(s).length*10}):k==='fillText'?(s)=>drawn.push(String(s)):k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
class El{
 constructor(tag='div'){this.tag=tag;this.children=[];this.events=new Map();this.attrs={};this.style={};this.dataset={};this.value='';this.checked=true;this.hidden=false;this.textContent='';this.classList={toggle:()=>false,remove(){}};}
 set innerHTML(s){this.children=[];for(const m of s.matchAll(/<([a-z]+)([^>]*)>/gi)){const [_,tag,attrs]=m;const id=attrs.match(/\bid="([^"]+)"/);if(id||tag==='canvas'){const e=new El(tag);if(id)e.id=id[1];this.children.push(e);}}}
 append(...a){this.children.push(...a);} prepend(...a){this.children.unshift(...a);} replaceChildren(...a){this.children=a;} remove(){} setAttribute(k,v){this.attrs[k]=v;} getContext(){return ctx;} addEventListener(k,fn){this.events.set(k,fn);} removeEventListener(k){this.events.delete(k);} fire(k){this.events.get(k)?.();} getBoundingClientRect(){return {left:0,top:0,width:800,height:760};} scrollBy(){}
 querySelector(s){if(s==='canvas'&&this.tag==='canvas'||s[0]==='#'&&this.id===s.slice(1))return this;for(const c of this.children){const r=c.querySelector?.(s);if(r)return r;}return null;}
 find(fn){if(fn(this))return this;for(const c of this.children){const r=c.find?.(fn);if(r)return r;}}
}
let raf;global.requestAnimationFrame=fn=>{raf=fn;return 1};global.cancelAnimationFrame=()=>{};global.document={hidden:false,createElement:t=>new El(t),createTextNode:s=>({textContent:s}),addEventListener(){},removeEventListener(){}};global.window={addEventListener(){},removeEventListener(){}};
const root=new El();const {mountSaucerTest}=load('apps/web/src/saucer-test.js');const cleanup=mountSaucerTest(root,'玩家甲');
const nav=root.querySelector('#practice-categories');assert(nav);assert(!nav.find(x=>x.className==='category-board-tabs'));assert(!nav.find(x=>x.className==='category-board-pages'));assert(!nav.find(x=>x.type==='search'));assert(drawn.length>70);assert(drawn.includes('物件'));assert(!drawn.includes('續言'));assert(nav.find(x=>x.textContent==='放大詞盤'));cleanup();console.log('PASS practice UI mount: physical category navigation only, no external vocabulary preview');
// Real multiplayer board component, fed a frame from the actual authority.
const {mountNetworkBoard}=load('apps/web/src/network-board.js');const {RoomAuthority}=load('packages/game-host/src/authority.js');
const roster=Array.from({length:4},(_,i)=>({id:'p'+i,name:'玩家'+i}));const a=new RoomAuthority('room','p0',roster,{mode:'CLASSIC',manipulatorWeights:[0,1],maxRounds:2,sacrificeProbability:.5},()=>.1);const panel=new El();let requested;const board=mountNetworkBoard(panel,()=> 'room',()=>{},false,()=>[],bank=>{requested=bank;});const {makePublicDeck,categoryBank}=load('packages/semantic-engine/src/categories.js');const {buildBoard}=load('packages/physics/src/board.js');const idleWords=buildBoard(roster.map(p=>({name:p.name,missing:false})),categoryBank(0,0),makePublicDeck('','','idle-board')).filter(c=>c.kind==='dynamic').map(c=>c.text);assert(idleWords.length>0);drawn=[];board.waiting(roster,4);assert(idleWords.every(w=>drawn.includes(w)), 'waiting board must draw all idle words');const preview=panel.find(x=>x.className==='category-board-nav');assert(preview.find(x=>x.className==='category-board-title').hidden);assert(!preview.find(x=>x.className==='category-board-tabs'));assert(!preview.find(x=>x.className==='category-board-pages'));assert(!preview.find(x=>x.type==='search'));let v=a.view('p0');drawn=[];board.update(v.publicState,true);assert(idleWords.every(w=>drawn.includes(w)), 'question board must draw all idle words');const command={kind:'game-command',room:'room',revision:v.revision,action:'question',text:'你最重要的物品是什麼？'};a.receive('p0',JSON.stringify(command));v=a.view('p0');board.update(v.publicState,true);const f=a.stepSaucer(0).frame;board.snapshot(f);const mainNav=panel.find(x=>x.className==='category-board-nav');assert(!mainNav.hidden);assert(!mainNav.find(x=>x.className==='category-board-tabs'));assert(!mainNav.find(x=>x.className==='category-board-pages'));assert(!mainNav.find(x=>x.type==='search'));assert(!mainNav.find(x=>x.className==='category-board-title').hidden);assert.equal(requested,undefined);assert.throws(()=>a.receive('p0',JSON.stringify({kind:'game-command',room:'room',revision:a.revision,action:'board-page',bank:115})));const updated=a.stepSaucer(16).frame;assert.equal(updated.bank,f.bank);board.snapshot(updated);board.dispose();console.log('PASS multiplayer UI mount: visible idle words, no external controls, authoritative answer board (DOM/canvas stub)');

// HF04: actual authority views drive the native dialog's local lifecycle.
// DOM stub intentionally models showModal/close, but does not measure CSS layout.
El.prototype.showModal=function(){assert(!this.open);this.open=true;this.opens=(this.opens??0)+1;};
El.prototype.close=function(){this.open=false;this.fire('close');};
El.prototype.focus=function(){this.focused=true;};

const {mountSpiritProfile}=load('apps/web/src/spirit-profile-ui.js');
const all=roster.map(p=>a.view(p.id));const seeker=all.find(x=>x.privateState.faction==='SEEKER');const manip=all.find(x=>x.privateState.faction==='MANIPULATOR');assert(seeker&&manip);assert(!seeker.spiritBriefing);assert(manip.spiritBriefing);
const header=new El(),modalHost=new El(),profile=mountSpiritProfile(header,modalHost);const launch=header.find(x=>x.className==='spirit-profile-open'),modal=modalHost.find(x=>x.tag==='dialog'),close=modal.find(x=>x.className==='spirit-profile-close');
assert(launch.hidden);assert(!header.find(x=>x.tag==='dialog'));assert(modal);
profile.update({...seeker,briefingUntil:1});assert(!modal.open);assert(!launch.hidden);
profile.update({...seeker,briefingUntil:0});assert(modal.open);assert.equal(modal.opens,1);assert(!modal.find(x=>x.className==='spirit-profile-full'));
close.onclick();assert(!modal.open);assert(launch.focused);profile.update({...seeker,briefingUntil:0,revision:seeker.revision+1});assert(!modal.open);assert.equal(modal.opens,1);
const discovery={key:'name',label:'姓名',value:manip.spiritBriefing.name};const discovered={...seeker,briefingUntil:0,spiritDiscoveries:[discovery]};profile.update(discovered);assert(!modal.open);assert(launch.textContent.includes('1/12'));launch.onclick();assert(modal.open);assert(modal.find(x=>x.textContent===discovery.value));assert(!modal.find(x=>x.className==='spirit-profile-full'));
profile.update({...manip,briefingUntil:0});assert(modal.open);assert(modal.find(x=>x.className==='spirit-profile-full'));close.onclick();assert(!modal.open);
profile.update({...seeker,publicState:{...seeker.publicState,phase:'RESULT'}});assert(launch.hidden);assert(!modal.open);assert(!modal.find(x=>x.className==='spirit-profile-full'));
profile.update({...seeker,briefingUntil:0});assert(modal.open);assert.equal(modal.opens,3);profile.dispose();assert(!modal.open);assert(launch.hidden);
console.log('PASS HF04 profile dialog: initial open after briefing, close/reopen, live discoveries, private-data filtering, new match and disposal (DOM stub)');
// HF03 modal yields to the brief speech opportunity; no new popup on return.
const extraHeader=new El(),extraHost=new El(),extraProfile=mountSpiritProfile(extraHeader,extraHost);const launch2=extraHeader.find(x=>x.className==='spirit-profile-open'),modal2=extraHost.find(x=>x.tag==='dialog');extraProfile.update({...manip,briefingUntil:0});assert(modal2.open);extraProfile.update({...manip,briefingUntil:0,spontaneous:{id:7,until:Date.now()+10000,words:[],stopped:false}});assert(!modal2.open);assert(launch2.disabled);launch2.onclick();assert(!modal2.open);extraProfile.update({...manip,briefingUntil:0});assert(!launch2.disabled);assert(!modal2.open);launch2.onclick();assert(modal2.open);extraProfile.dispose();console.log('PASS HF03 dialog yields during 10-second speech, stays closed and can be reopened after');

// HF05: failure to blit the cached bitmap must not leave an empty board.
const recoverPanel=new El(),recoverBoard=mountNetworkBoard(recoverPanel,()=> 'room',()=>{});
failBlit=true;drawn=[];recoverBoard.waiting(roster,4);assert(idleWords.every(w=>drawn.includes(w)));failBlit=false;
const canvas=recoverPanel.find(x=>x.tag==='canvas');contextLost=true;drawn=[];canvas.fire('contextlost');raf(performance.now()+300);assert.equal(drawn.length,0);contextLost=false;canvas.fire('contextrestored');assert(idleWords.every(w=>drawn.includes(w)));
for(const phase of ['VOTE','QUESTION','DISCUSSION','QUESTION']){drawn=[];recoverBoard.update({...a.view('p0').publicState,phase},false);assert(idleWords.every(w=>drawn.includes(w)),phase);}
recoverBoard.dispose();console.log('PASS HF05 bitmap failure, context recovery and phase transitions keep idle vocabulary visible (DOM/canvas stub)');

// Phase23: actual mounted board with a controllable render scheduler and page events.
{
 const oldRaf=global.requestAnimationFrame,oldCancel=global.cancelAnimationFrame,oldDoc=global.document,oldWindow=global.window;
 const tasks=new Map(),docEvents=new Map(),winEvents=new Map();let rid=0;
 global.requestAnimationFrame=fn=>{tasks.set(++rid,fn);return rid;};global.cancelAnimationFrame=id=>tasks.delete(id);
 global.document={...oldDoc,hidden:false,addEventListener:(k,f)=>docEvents.set(k,f),removeEventListener:k=>docEvents.delete(k)};
 global.window={...oldWindow,addEventListener:(k,f)=>winEvents.set(k,f),removeEventListener:k=>winEvents.delete(k)};
 const inputs=[],motion=[],root=new El(),b=mountNetworkBoard(root,()=> 'room',p=>inputs.push(p),true,()=>[],()=>{},f=>motion.push(f));
 const tick=()=>{const list=[...tasks];tasks.clear();for(const [,fn] of list)fn(performance.now()+40);};
 try{
  assert.equal(tasks.size,0,'unmounted/hidden board should not render');b.waiting(roster,4);assert.equal(tasks.size,0,'idle board should not animate');
  const question={...v.publicState,phase:'QUESTION'};b.update(question,false);drawn=[];b.update(question,false);assert.equal(drawn.length,0,'unchanged idle state should not rebuild board');assert.equal(tasks.size,0);
  b.update(v.publicState,true,true);b.snapshot(updated);assert.equal(tasks.size,1);const canvas=root.find(x=>x.tag==='canvas');canvas.setPointerCapture=()=>{};canvas.hasPointerCapture=()=>true;canvas.releasePointerCapture=()=>{};
  const e={pointerId:1,isPrimary:true,pointerType:'mouse',button:0,clientX:updated.position.x,clientY:updated.position.y,preventDefault(){}};canvas.onpointerdown(e);assert(inputs.at(-1)?.held);
  document.hidden=true;docEvents.get('visibilitychange')();assert.equal(inputs.at(-1).held,false);assert.equal(tasks.size,0);const releaseCount=inputs.length;const incoming={...updated,seq:updated.seq+1,position:{x:401,y:381}};const motions=motion.length;drawn=[];b.snapshot(incoming);assert.equal(motion.length,motions);assert.equal(tasks.size,0);assert.equal(drawn.length,0);
  document.hidden=false;docEvents.get('visibilitychange')();assert.equal(tasks.size,1);assert.equal(inputs.length,releaseCount);b.snapshot(updated);assert.equal(motion.length,motions,'stale snapshot must remain rejected after foreground');tick();
  winEvents.get('pagehide')();assert.equal(tasks.size,0);b.snapshot({...incoming,seq:incoming.seq+1});assert.equal(tasks.size,0);winEvents.get('pageshow')();assert.equal(tasks.size,1);b.reset();assert.equal(tasks.size,0);b.dispose();assert.equal(docEvents.size,0);assert.equal(winEvents.size,0);
  console.log('PASS Phase23 actual board: idle/hidden RAF suspension, release on hide, latest-state recovery, stale-frame fence, pagehide/pageshow and listener cleanup');
 }finally{b.dispose();global.requestAnimationFrame=oldRaf;global.cancelAnimationFrame=oldCancel;global.document=oldDoc;global.window=oldWindow;}
}
