import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const out=mkdtempSync(join(tmpdir(),'wmi-phase25-'));
try{
 const r=spawnSync(process.execPath,[join(process.cwd(),'node_modules','typescript','bin','tsc'),'--target','ES2022','--module','commonjs','--moduleResolution','node','--lib','ES2022,DOM,DOM.Iterable','--strict','--skipLibCheck','--rootDir','.','--outDir',out,'apps/web/src/beta-release.ts'],{stdio:'inherit'});
 if(r.status!==0)throw Error('Phase25 TypeScript compilation failed');
 const t=spawnSync(process.execPath,['--test','tests/unit/phase25-beta.node.cjs'],{stdio:'inherit',env:{...process.env,WMI_BETA_BUILD:out}});process.exitCode=t.status??1;
}finally{rmSync(out,{recursive:true,force:true});}
