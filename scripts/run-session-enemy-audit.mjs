// Bundle the real session graph (not a regex approximation), replacing artwork only.
import {build} from 'esbuild';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'session-enemy-audit-'));
try{
 const {outputFiles}=await build({
  absWorkingDir:root,bundle:true,platform:'node',format:'esm',write:false,
  stdin:{resolveDir:root,sourcefile:'session-audit-entry.ts',loader:'ts',contents:`
    import {INITIAL_SESSION_ONE} from './src/data/initialCampaign';
    import {INITIAL_SESSION_TWO} from './src/data/sessionTwo';
    import {INITIAL_SESSION_THREE} from './src/data/sessionThree';
    import {INITIAL_SESSION_FOUR} from './src/data/sessionFour';
    import {INITIAL_SESSION_FIVE} from './src/data/sessionFive';
    import {INITIAL_SESSION_SIX} from './src/data/sessionSix';
    import creatures from './src/data/compendium/creatures.json';
    import saves from './src/data/compendium/runtime-monster-save-rules.json';
    import {auditSessionEnemies} from './scripts/session-enemy-inventory.mjs';
    export const report=auditSessionEnemies([INITIAL_SESSION_ONE,INITIAL_SESSION_TWO,INITIAL_SESSION_THREE,INITIAL_SESSION_FOUR,INITIAL_SESSION_FIVE,INITIAL_SESSION_SIX],creatures,saves.records);
  `},
  define:{'import.meta.env':'{}','import.meta.glob':'__auditAssetGlob'},
  banner:{js:'const __auditAssetGlob=()=>({});'},
  plugins:[{name:'audit-art-only',setup(b){
   b.onResolve({filter:/\.(png|jpe?g|webp|gif|svg)(\?url)?$/i},args=>({path:args.path,namespace:'audit-art'}));
   b.onLoad({filter:/.*/,namespace:'audit-art'},args=>({contents:'export default '+JSON.stringify('audit-art:'+args.path),loader:'js'}));
  }}]
 });
 const output=join(temp,'audit.mjs');
 writeFileSync(output,outputFiles[0].text);
 const {report}=await import(pathToFileURL(output).href);
 const dest=process.argv[2];
 if(dest)writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({counts:report.counts,statuses:report.statuses,priorities:report.priorities,worklist:report.worklist.map(({requirements,...summary})=>summary),findings:report.findings},null,2));
 if(report.findings.length||report.counts.sessions!==6||!report.counts.encounters)process.exitCode=1;
}finally{rmSync(temp,{recursive:true,force:true});}
