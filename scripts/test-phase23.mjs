import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const out=mkdtempSync(join(tmpdir(),'wmi-phase23-'));
try{
 const tsc=join(process.cwd(),'node_modules','typescript','bin','tsc');
 const r=spawnSync(process.execPath,[tsc,'--target','ES2022','--module','commonjs','--moduleResolution','node','--lib','ES2022,DOM,DOM.Iterable','--strict','--skipLibCheck','--rootDir','.','--outDir',out,'packages/network-webrtc/src/room.ts','packages/physics/src/frame-buffer.ts','apps/web/src/network-board.ts','apps/web/src/horror-audio.ts'],{stdio:'inherit'});
 if(r.status!==0)throw Error('Phase23 TypeScript compilation failed');
 const t=spawnSync(process.execPath,['--test','tests/unit/phase23-performance.node.cjs'],{stdio:'inherit',env:{...process.env,WMI_PHASE23_BUILD:out}});process.exitCode=t.status??1;
}finally{rmSync(out,{recursive:true,force:true});}
