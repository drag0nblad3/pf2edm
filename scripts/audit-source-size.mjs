import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const budget=24000;
const baseline=JSON.parse(fs.readFileSync(path.join(root,'scripts/source-size-baseline.json'),'utf8'));
const rows=[];
function walk(dir){
 for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
  const p=dir+'/'+e.name;
  if(e.isDirectory())walk(p);
  else if(e.isFile()&&/\.(tsx?|mjs|js|css)$/.test(p)){
   const bytes=fs.statSync(path.join(root,p)).size;
   const lines=fs.readFileSync(path.join(root,p),'utf8').split('\n').length;
   rows.push({path:p,bytes,lines,estimatedTokens:Math.ceil(bytes/4),budget:Math.max(budget,baseline[p]??0)});
  }
 }
}
for(const d of ['src','tests','scripts'])walk(d);
rows.sort((a,b)=>b.bytes-a.bytes);
const violations=rows.filter(r=>r.bytes>r.budget);
if(process.argv.includes('--json'))console.log(JSON.stringify({budget,violations,files:rows},null,2));
else{
 console.table(rows.slice(0,30));
 if(violations.length)console.error('Source size regressions:',violations.map(r=>r.path+' '+r.bytes+' > '+r.budget).join('\n'));
}
if(process.argv.includes('--check')&&violations.length)process.exitCode=1;
