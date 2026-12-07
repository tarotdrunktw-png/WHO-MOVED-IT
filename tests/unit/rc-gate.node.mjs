import {readFileSync} from "node:fs";
import {test} from 'node:test';import assert from 'node:assert/strict';import {VERSION,CASES,TASKS,manualTemplate,readiness} from '../../scripts/rc-gate.mjs';
const d='test-digest';const auto=()=>({schema:1,version:VERSION,manifest:d,checks:TASKS.map(([id])=>({id,status:'pass'}))});const manual=()=>({...manualTemplate(d),checks:CASES.map(id=>({id,status:'pass'}))});
test('manual template never assumes a pass',()=>assert.ok(manualTemplate(d).checks.every(x=>x.status==='pending')));
test('requires both complete reports',()=>{assert.equal(readiness(d,auto(),null).ready,false);assert.equal(readiness(d,null,manual()).ready,false);assert.equal(readiness(d,auto(),manual()).ready,true);});
test('stale version or manifest cannot authorize readiness',()=>{assert.equal(readiness(d,{...auto(),manifest:'old'},manual()).ready,false);assert.equal(readiness(d,auto(),{...manual(),version:'old'}).ready,false);});
test('missing, failed, pending or duplicate checks block readiness',()=>{for(const status of ['fail','pending']){const m=manual();m.checks[0].status=status;assert.equal(readiness(d,auto(),m).ready,false);}const m=manual();m.checks[0]=m.checks[1];assert.equal(readiness(d,auto(),m).ready,false);const a=auto();a.checks.pop();assert.equal(readiness(d,a,manual()).ready,false);});

test('new room defaults to classic while keeping alternative modes and forwarding selection',()=>{
 const main=readFileSync(new URL('../../apps/web/src/main.ts',import.meta.url),'utf8');
 assert.match(main,/<label>遊戲模式<select name="mode"><option value="CLASSIC" selected>經典模式<\/option><option value="UNKNOWN">未知模式<\/option><option value="SPIRIT">/);
 assert.match(main,/let roomOptions=\{mode:'CLASSIC',zero:20\}/);
 assert.match(main,/roomOptions=\{mode:String\(d.get\('mode'\)\),zero:Number\(d.get\('zero'\)\)\}/);
 assert.match(main,/#zero-label'\)!\.hidden=mode!=='UNKNOWN'/);
 for(const file of ['room-ui.ts','room-ui-short.ts','room-ui-manual.ts'])assert.match(readFileSync(new URL('../../apps/web/src/'+file,import.meta.url),'utf8'),/options:RoomOptions=\{mode:'CLASSIC',zero:20\}/);
});

test('HF02 footer shows current release name and version and room diagnostic controls are not mounted',()=>{
 const main=readFileSync(new URL('../../apps/web/src/main.ts',import.meta.url),'utf8');
 const board=readFileSync(new URL('../../apps/web/src/network-board.ts',import.meta.url),'utf8');
 assert.match(main,/<footer>RC1-HF02 · \$\{BETA_VERSION\}<\/footer>/);
 assert.equal(VERSION,'1.0.0-rc.1.hf.2');
 assert.match(readFileSync(new URL('../../apps/web/src/beta-release.ts',import.meta.url),'utf8'),/BETA_VERSION='1\.0\.0-rc\.1\.hf\.2'/);
 assert.doesNotMatch(main,/RELEASE CANDIDATE 1/);
 assert.doesNotMatch(board,/boardWrap\.append\([^)]*diag(?:Toggle|Box)/);
 assert.match(board,/function reportDiagnostics/);
});
