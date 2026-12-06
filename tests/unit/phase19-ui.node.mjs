import assert from 'node:assert/strict';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const {mountAuthority}=await import(pathToFileURL(join(process.env.WMI_PHASE19_UI_BUILD,'apps/web/src/authority-ui.js')));
class El {
 constructor(tag='div'){this.tag=tag;this.children=[];this.parent=null;this.hidden=false;this.disabled=false;this.value='';this.textContent='';this.style={};this.dataset={};this.attrs={};}
 append(...children){for(const child of children){child.remove();child.parent=this;this.children.push(child);}}
 before(...children){if(!this.parent)return;for(const child of children){child.remove();child.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this),0,child);}}
 prepend(...children){for(const child of children.reverse()){child.remove();child.parent=this;this.children.unshift(child);}}
 replaceChildren(...children){for(const c of this.children)c.parent=null;this.children=[];this.append(...children);}
 remove(){if(this.parent){const n=this.parent.children.indexOf(this);if(n>=0)this.parent.children.splice(n,1);this.parent=null;}}
 setAttribute(k,v){this.attrs[k]=v;} addEventListener(){} focus(){} showModal(){this.open=true;} close(){this.open=false;}
 find(fn){if(fn(this))return this;for(const c of this.children){const r=c.find(fn);if(r)return r;}}
 text(){return this.hidden?'':this.textContent+' '+this.children.map(c=>c.text()).join(' ');}
}
globalThis.document={createElement:tag=>new El(tag)};
const roster=Array.from({length:4},(_,i)=>({id:'p'+i,name:'玩家'+i,status:'ACTIVE'}));const now=Date.now();
const base={kind:'game-view',room:'test',revision:1,phaseRevision:1,hostTime:now,briefingUntil:0,publicState:{phase:'QUESTION',round:1,players:roster,questionerId:'p0',currentQuestion:null,answer:[],history:[],readyIds:[],discussionDeadline:null,outcome:null},vote:{submitted:false,count:0}};
const rootA=new El(),rootB=new El(),sent=[];const make=(root,id)=>mountAuthority(root,'guest',()=> 'test',()=>id,()=>[],()=>[],()=>({send:p=>{sent.push(p);return true;}}),4,{mode:'UNKNOWN',zero:20});
const a=make(rootA,'p0'),b=make(rootB,'p1');a.setJoined();b.setJoined();
function deliver(v){for(const [client,id,faction] of [[a,'p0','SEEKER'],[b,'p1','MANIPULATOR']])client.receive('host',JSON.stringify({...v,privateState:{id,faction,fate:'ACTIVE'}}));}
try{
 deliver(base);const inputA=rootA.find(x=>x.dataset.question==='1'),inputB=rootB.find(x=>x.dataset.question==='1');assert(!inputA.disabled);assert(inputB.disabled);inputA.value='已輸入的問題';const bannerA=rootA.find(x=>x.className==='spontaneous-notice'),bannerB=rootB.find(x=>x.className==='spontaneous-notice');assert(bannerA.hidden&&bannerB.hidden);
 deliver({...base,revision:2,phaseRevision:2,spontaneous:{id:2,until:now+10000,words:[],stopped:false},spontaneousHistory:[]});assert(inputA.disabled&&inputB.disabled);assert.equal(inputA.value,'已輸入的問題');assert(!bannerA.hidden&&!bannerB.hidden);assert(!bannerA.textContent.includes('秘密機會'));assert(bannerB.textContent.includes('秘密機會'));assert(rootA.text().includes('突發靈語'));assert(rootB.text().includes('突發靈語'));rootA.find(x=>x.tag==='button'&&x.textContent==='送出問題').onclick();assert.equal(sent.length,0);
 deliver({...base,revision:3,phaseRevision:2,spontaneous:{id:2,until:now+10000,words:['有人在看'],stopped:true},spontaneousHistory:[]});assert(inputA.disabled);assert(!bannerB.textContent.includes('秘密機會'));assert(rootA.text().includes('有人在看'));
 deliver({...base,revision:4,phaseRevision:4,spontaneousHistory:[{id:2,after:0,round:1,answer:['有人在看','...']}]});assert(bannerA.hidden&&bannerB.hidden);assert(!inputA.disabled&&inputB.disabled);assert.equal(inputA.value,'已輸入的問題');assert(rootA.text().includes('有人在看...'));assert(rootB.text().includes('有人在看...'));rootA.find(x=>x.tag==='button'&&x.textContent==='送出問題').onclick();assert(sent.some(p=>p.action==='question'&&p.text==='已輸入的問題'));console.log('PASS HF03 actual multiplayer UI mount: private prompt, countdown, question lock and draft retention, early stop, ellipsis history and resume (DOM stub)');
 deliver({...base,revision:5,phaseRevision:5,publicState:{...base.publicState,phase:'VOTE',questionerId:null}});assert(inputA.disabled);const vote=rootA.find(x=>x.className==='ritual-vote-overlay'),notice=rootA.find(x=>x.className==='ritual-notice'),qa=rootA.find(x=>x.className==='qa-status');assert(!vote.hidden);assert.equal(notice.textContent,'秘密投票進行中');
 deliver({...base,revision:6,phaseRevision:6,publicState:{...base.publicState,phase:'QUESTION',round:2}});assert(vote.hidden);assert.equal(notice.textContent,'等待提問');assert.equal(qa.textContent,'輪到你提問。');assert(!inputA.disabled);console.log('PASS HF05 vote-to-question transition clears vote overlay and updates question controls (DOM stub)');
}finally{a.dispose();b.dispose();}
