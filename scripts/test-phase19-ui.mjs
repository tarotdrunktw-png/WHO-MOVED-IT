import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawnSync} from 'node:child_process';
const out=mkdtempSync(join(tmpdir(),'wmi-phase19-ui-'));
try{
 const tsc=join(process.cwd(),'node_modules','typescript','bin','tsc');
 const r=spawnSync(process.execPath,[tsc,'--target','ES2022','--module','ES2022','--moduleResolution','bundler','--lib','ES2022,DOM,DOM.Iterable','--strict','--skipLibCheck','--rootDir','.','--outDir',out,'apps/web/src/authority-ui.ts'],{stdio:'inherit'});if(r.status!==0)throw Error('Phase19 UI compilation failed');
 writeFileSync(join(out,'package.json'),'{"type":"module"}');
 // Source uses bundler-style extensionless relative imports. Add .js for the compiled test only.
 writeFileSync(join(out,'resolve.mjs'),`export async function resolve(specifier,context,next){if(specifier.startsWith('.')&&!/\\.[a-z]+$/i.test(specifier))return next(specifier+'.js',context);return next(specifier,context);}`);
 const test=spawnSync(process.execPath,['--disable-warning=ExperimentalWarning','--experimental-loader',pathToFileURL(join(out,'resolve.mjs')).href,'tests/unit/phase19-ui.node.mjs'],{stdio:'inherit',env:{...process.env,WMI_PHASE19_UI_BUILD:out}});process.exitCode=test.status??1;
}finally{rmSync(out,{recursive:true,force:true});}
