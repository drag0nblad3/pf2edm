// Explicit snapshot refresh only; normal application builds never fetch upstream.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {revision} from './build-pf2e-bestiary.mjs';
import {preserveDocument} from './build-pf2e-rule-sources.mjs';

export const runtimeSelectors=new Set(['initiative','land-speed']);
// Explicit runtime bindings, including actions with no source rule elements.
const scopedSources=new Set(['onde0SxLoxLBTnvm','dNH8OHEvx3vI9NBQ','jM72TjJ965jocBV8','c3b7DhnDBC7YEgRG','Gw0wGXikhAhiGoud']);
function walk(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
  const p=path.join(dir,e.name);
  return e.isDirectory()?walk(p):e.isFile()&&e.name.endsWith('.json')&&!e.name.startsWith('_')?[p]:[];
 });
}
/** Include every passive feat with a currently recognized selector, not
 * just the ones translated today. Preserve unsupported sibling elements
 * for audit; they never become permission to automate an entire feat. */
export function buildRuntimeFeatRules(root,sourceRevision){
 if(sourceRevision!==revision)throw Error('Unpinned Foundry revision');
 const records=[],diagnostics=[];
 for(const file of walk(path.join(root,'feats'))){
   const d=JSON.parse(fs.readFileSync(file,'utf8'));
   if(d.type!=='feat'||!Array.isArray(d.system?.rules))continue;
   if(!scopedSources.has(d._id)&&(d.system?.actionType?.value!=='passive'||!d.system.rules.some(r=>r&&[r.selector].flat().some(s=>runtimeSelectors.has(s)))))continue;
   const record=preserveDocument(d,'feats',path.relative(root,file).split(path.sep).join('/'),diagnostics);
   if(!record)continue;
   const {id,name,type,parentId,publication}=record;
   records.push({id,name,type,file:record.file,parentId,publication,system:{actionType:record.system.actionType,rules:record.system.rules}});
 }
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(new Set(records.map(r=>r.id)).size!==records.length)throw Error('Duplicate runtime feat source');
 if(!records.length)throw Error('No runtime rule sources found');
 return {schemaVersion:1,upstream:'foundryvtt/pf2e',revision:sourceRevision,records};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [root,out]=process.argv.slice(2);
 if(!root||!out)throw Error('Usage: node scripts/build-runtime-feat-rules.mjs <packs/pf2e> <output>');
 const actual=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const data=buildRuntimeFeatRules(root,actual);
 fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n');
 console.log('Runtime feat rule documents: '+data.records.length);
}
