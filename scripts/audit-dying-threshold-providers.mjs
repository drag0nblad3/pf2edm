// Review-only inventory of native dying threshold consumers. No activation.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);
const records=[];
for(const file of files(path.join(root,'src')).filter(f=>/\.(ts|tsx)$/.test(f))){
 const lines=fs.readFileSync(file,'utf8').split('\n');
 for(const [i,line] of lines.entries()){
  const kind=/\b4\s*-\s*getConditionValue\([^\n]*['"]Doomed['"]/.test(line)?'hardcoded-doomed-threshold':/\bdeathAt\b/.test(line)?'death-threshold-consumer':/Diehard|Nine Lives Catfolk|Hold-Scarred Orc/i.test(line)?'source-or-heritage-reference':null;
  if(kind)records.push({file:path.relative(root,file),line:i+1,kind,code:line.trim()});
 }
}
const hardcoded=records.filter(r=>r.kind==='hardcoded-doomed-threshold');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'src/data/compendium/runtime-feat-rules.json'),'utf8'));
const source=catalog.records.filter(r=>r.id==='feats:I0BhPWqYf1bbzEYg');
console.log(JSON.stringify({status:'review-only',hardcoded,records,exactRuntimeCatalogMatches:source.length,readinessPromotion:false},null,2));
