import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(readFileSync('docs/PHASE20-ART-FOUNDATION-MANIFEST.json','utf8'));
let failed=0;
for(const [name,expected] of Object.entries(manifest.files)){
 try{const actual=createHash('sha256').update(readFileSync(name)).digest('hex');if(actual!==expected){console.error('MISMATCH',name);failed++;}}
 catch{console.error('MISSING',name);failed++;}
}
console.log(`${manifest.version}: ${Object.keys(manifest.files).length-failed}/${Object.keys(manifest.files).length} matched; ${failed} mismatches or missing files`);
if(failed)process.exitCode=1;
