const assert=require('node:assert/strict'),path=require('node:path');
if(!process.env.WMI_PHASE18_UI_BUILD)throw Error('Use node scripts/test-phase18-ui.mjs');
const load=p=>require(path.join(process.env.WMI_PHASE18_UI_BUILD,p));
let drawn=[];const ctx=new Proxy({}, {get:(o,k)=>k==='measureText'?s=>({width:String(s).length*10}):k==='fillText'?(s)=>drawn.push(String(s)):k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
class El{
 constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.style={};this.dataset={};this.value='';this.checked=true;this.hidden=false;this.textContent='';this.classList={toggle:()=>false,remove(){}};}
 set innerHTML(s){this.children=[];for(const m of s.matchAll(/<([a-z]+)([^>]*)>/gi)){const [_,tag,attrs]=m;const id=attrs.match(/\bid="([^"]+)"/);if(id||tag==='canvas'){const e=new El(tag);if(id)e.id=id[1];this.children.push(e);}}}
 append(...a){this.children.push(...a);} prepend(...a){this.children.unshift(...a);} replaceChildren(...a){this.children=a;} remove(){} setAttribute(k,v){this.attrs[k]=v;} getContext(){return ctx;} addEventListener(){} removeEventListener(){} getBoundingClientRect(){return {left:0,top:0,width:800,height:760};} scrollBy(){}
 querySelector(s){if(s==='canvas'&&this.tag==='canvas'||s[0]==='#'&&this.id===s.slice(1))return this;for(const c of this.children){const r=c.querySelector?.(s);if(r)return r;}return null;}
 find(fn){if(fn(this))return this;for(const c of this.children){const r=c.find?.(fn);if(r)return r;}}
}
let raf;global.requestAnimationFrame=fn=>{raf=fn;return 1};global.cancelAnimationFrame=()=>{};global.document={hidden:false,createElement:t=>new El(t),createTextNode:s=>({textContent:s}),addEventListener(){},removeEventListener(){}};global.window={addEventListener(){},removeEventListener(){}};
const root=new El();const {mountSaucerTest}=load('apps/web/src/saucer-test.js');const cleanup=mountSaucerTest(root,'玩家甲');
const nav=root.querySelector('#practice-categories');assert(nav);assert(!nav.find(x=>x.className==='category-board-tabs'));assert(!nav.find(x=>x.className==='category-board-pages'));assert(!nav.find(x=>x.type==='search'));assert(drawn.length>70);assert(drawn.includes('物件'));assert(!drawn.includes('續言'));assert(nav.find(x=>x.textContent==='放大詞盤'));cleanup();console.log('PASS practice UI mount: physical category navigation only, no external vocabulary preview');
// Real multiplayer board component, fed a frame from the actual authority.
const {mountNetworkBoard}=load('apps/web/src/network-board.js');const {RoomAuthority}=load('packages/game-host/src/authority.js');
const roster=Array.from({length:4},(_,i)=>({id:'p'+i,name:'玩家'+i}));const a=new RoomAuthority('room','p0',roster,{mode:'CLASSIC',manipulatorWeights:[0,1],maxRounds:2,sacrificeProbability:.5},()=>.1);const panel=new El();let requested;const board=mountNetworkBoard(panel,()=> 'room',()=>{},false,()=>[],bank=>{requested=bank;});board.waiting(roster,4);const preview=panel.find(x=>x.className==='category-board-nav');assert(preview.find(x=>x.className==='category-board-title').hidden);assert(!preview.find(x=>x.className==='category-board-tabs'));assert(!preview.find(x=>x.className==='category-board-pages'));assert(!preview.find(x=>x.type==='search'));let v=a.view('p0');board.update(v.publicState,true);const command={kind:'game-command',room:'room',revision:v.revision,action:'question',text:'你最重要的物品是什麼？'};a.receive('p0',JSON.stringify(command));v=a.view('p0');board.update(v.publicState,true);const f=a.stepSaucer(0).frame;board.snapshot(f);const mainNav=panel.find(x=>x.className==='category-board-nav');assert(!mainNav.hidden);assert(!mainNav.find(x=>x.className==='category-board-tabs'));assert(!mainNav.find(x=>x.className==='category-board-pages'));assert(!mainNav.find(x=>x.type==='search'));assert(!mainNav.find(x=>x.className==='category-board-title').hidden);assert.equal(requested,undefined);assert.throws(()=>a.receive('p0',JSON.stringify({kind:'game-command',room:'room',revision:a.revision,action:'board-page',bank:115})));const updated=a.stepSaucer(16).frame;assert.equal(updated.bank,f.bank);board.snapshot(updated);board.dispose();console.log('PASS multiplayer UI mount: no preview or external controls, authoritative board only (DOM/canvas stub)');

// HF04: actual authority views drive the native dialog's local lifecycle.
// DOM stub intentionally models showModal/close, but does not measure CSS layout.
El.prototype.showModal=function(){assert(!this.open);this.open=true;this.opens=(this.opens??0)+1;};
El.prototype.close=function(){this.open=false;this.listeners?.close?.();};
El.prototype.focus=function(){this.focused=true;};
El.prototype.addEventListener=function(kind,fn){(this.listeners??={})[kind]=fn;};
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
