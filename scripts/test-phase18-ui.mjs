import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const out=mkdtempSync(join(tmpdir(),'wmi-phase18-ui-'));
try{
 const tsc=join(process.cwd(),'node_modules','typescript','bin','tsc');
 const r=spawnSync(process.execPath,[tsc,'--target','ES2022','--module','commonjs','--moduleResolution','node','--lib','ES2022,DOM,DOM.Iterable','--strict','--skipLibCheck','--rootDir','.','--outDir',out,'apps/web/src/saucer-test.ts','apps/web/src/network-board.ts','apps/web/src/spirit-profile-ui.ts','packages/game-host/src/authority.ts'],{stdio:'inherit'});
 if(r.status!==0)throw Error('Phase18 UI TypeScript compilation failed');
 const test=spawnSync(process.execPath,['tests/unit/phase18-ui.node.cjs'],{stdio:'inherit',env:{...process.env,WMI_PHASE18_UI_BUILD:out}});
 process.exitCode=test.status??1;
}finally{rmSync(out,{recursive:true,force:true});}
