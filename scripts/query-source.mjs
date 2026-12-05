// Stream the pinned archive, emit only matching summaries unless --full is explicit.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const argv=process.argv.slice(2);
const allowed=new Set(['id','name','pack','type','trait','level','rule','reference','limit','full']);
const flags={};
for(let i=0;i<argv.length;i++){
 const key=argv[i].slice(2);
 if(!argv[i].startsWith('--')||!allowed.has(key))throw Error('Unknown argument '+argv[i]);
 if(key==='full')flags.full=true;
 else {if(!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Missing value '+key);flags[key]=argv[++i];}
}
if(!['id','name','pack','type','trait','level','rule','reference'].some(k=>flags[k]))throw Error('Provide a filter: --id, --name, --pack, --type, --trait, --level, --rule, --reference');
const limit=Number(flags.limit??25);
if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw Error('Limit must be 1–500');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
let count=0;
function matches(r){
 const s=r.system??{};
 return (!flags.id||r.id===flags.id)&&(!flags.name||r.name.toLowerCase().includes(flags.name.toLowerCase()))&&(!flags.type||r.type===flags.type)&&(!flags.trait||(s.traits?.value??[]).includes(flags.trait))&&(!flags.level||Number(s.level?.value??s.details?.level?.value)===Number(flags.level))&&(!flags.rule||(s.rules??[]).some(x=>x.key===flags.rule))&&(!flags.reference||JSON.stringify(s).includes(flags.reference));
}
function visit(r){
 if(count>=limit)return;
 if(matches(r)){
  const s=r.system??{};
  console.log(JSON.stringify(flags.full?r:{id:r.id,name:r.name,type:r.type,pack:r.pack,parentId:r.parentId,level:s.level?.value??s.details?.level?.value,traits:s.traits?.value,rules:(s.rules??[]).map(x=>x.key)}));
  count++;
 }
 for(const child of r.items??[])visit(child);
}
for(const p of manifest.packs){
 if(flags.pack&&p.pack!==flags.pack||flags.id&&!flags.id.startsWith(p.pack+':'))continue;
 for(const f of p.source.files){
  if(count>=limit)break;
  if(path.basename(f.file)!==f.file)throw Error('Invalid source shard');
  const lines=readline.createInterface({input:fs.createReadStream(path.join(root,f.file)),crlfDelay:Infinity});
  for await(const line of lines){if(line.trim())visit(JSON.parse(line));if(count>=limit){lines.close();break;}}
 }
}
