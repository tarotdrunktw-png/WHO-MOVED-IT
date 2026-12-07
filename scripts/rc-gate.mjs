import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export const VERSION='1.0.0-rc.1.hf.2';
export const MANIFEST='docs/RC1-MANIFEST.json';
export const CASES=['players4','players5','players6','zero','one','two','privacy','skills','ritual','speech','horror','archive','resume','handoff','android','ios','desktop','soak','deploy','security-review','blocking-defects','balance-review'];
export const TASKS=[['integrity','scripts/verify-phase18.mjs'],['typecheck','node_modules/typescript/bin/tsc','--noEmit'],['recovery','scripts/test-recovery.mjs'],['archive','scripts/test-phase22.mjs'],['performance','scripts/test-phase23.mjs'],['qa','scripts/test-phase24.mjs'],['beta','scripts/test-phase25.mjs'],['rc','--test','tests/unit/rc-gate.node.mjs'],['signaling','--test','tests/unit/shared-room.node.mjs','tests/unit/short-invite.node.mjs'],['cloudflare','--test','cloudflare/test.mjs'],['ui18','scripts/test-phase18-ui.mjs'],['ui19','scripts/test-phase19-ui.mjs'],['vitest','node_modules/vitest/vitest.mjs','run','--config','vitest.config.ts'],['build','node_modules/vite/bin/vite.js','build']];
const hash=b=>createHash('sha256').update(b).digest('hex');
export function fingerprint(root='.'){
 const raw=readFileSync(resolve(root,MANIFEST));const m=JSON.parse(raw);if(m.version!=='Version1.0-RC1'||!m.files||!Object.keys(m.files).length)throw Error('Invalid RC manifest');
 for(const [name,expected] of Object.entries(m.files)){if(hash(readFileSync(resolve(root,name)))!==expected)throw Error('Source mismatch: '+name);}
 return hash(raw);
}
export function manualTemplate(digest){return {schema:1,version:VERSION,manifest:digest,checks:CASES.map(id=>({id,status:'pending'}))};}
export function readiness(digest,auto,manual){
 const valid=r=>r?.schema===1&&r.version===VERSION&&r.manifest===digest;
 const all=(r,key,ids)=>valid(r)&&Array.isArray(r[key])&&r[key].length===ids.length&&ids.every(id=>r[key].filter(x=>x?.id===id).length===1&&r[key].find(x=>x.id===id).status==='pass');
 const automated=all(auto,'checks',TASKS.map(t=>t[0]));const manualAccepted=all(manual,'checks',CASES);
 return {automated,manualAccepted,ready:automated&&manualAccepted};
}
function main(){
 const mode=process.argv[2];const manifest=fingerprint();
 if(mode==='template'){const path='WMI-RC1-manual.json';if(existsSync(path))throw Error('Manual file already exists; refusing overwrite');writeFileSync(path,JSON.stringify(manualTemplate(manifest),null,2)+'\n',{flag:'wx'});console.log('Manual template created; all checks pending.');return;}
 if(mode==='automated'){
 const path='WMI-RC1-automated.json';const report={schema:1,version:VERSION,manifest,checks:TASKS.map(([id])=>({id,status:'pending'}))};
 const save=()=>writeFileSync(path,JSON.stringify(report,null,2)+'\n');save();
 for(let i=0;i<TASKS.length;i++){const [id,...args]=TASKS[i];console.log('\nRC CHECK:',id);const r=spawnSync(process.execPath,args,{stdio:'inherit'});report.checks[i].status=r.status===0?'pass':'fail';save();if(r.status!==0){process.exitCode=1;return;}}
 if(fingerprint()!==manifest)throw Error('Source changed during tests');console.log('RC AUTOMATED PASS; manual acceptance still required.');return;}
 if(mode==='ready'){const read=p=>existsSync(p)?JSON.parse(readFileSync(p,'utf8')):null;const result=readiness(manifest,read('WMI-RC1-automated.json'),read('WMI-RC1-manual.json'));console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=1;return;}
 throw Error('Usage: node scripts/rc-gate.mjs automated|template|ready');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{main();}catch(e){console.error(e.message);process.exitCode=1;}}
