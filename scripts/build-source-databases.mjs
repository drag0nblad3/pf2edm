// Source-faithful dedicated databases for categories not covered by the compact
// creature, equipment, feat and spell supplements. Never infer execution.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
export const packs=['classes','class-features','ancestries','ancestry-features','heritages','backgrounds','deities','actions','adventure-specific-actions','familiar-abilities','conditions','spell-effects','feat-effects','equipment-effects','bestiary-effects','campaign-effects','other-effects','boons-and-curses','bestiary-ability-glossary-srd','bestiary-family-ability-glossary','hazards','vehicles','kingmaker-features','pathfinder-society-boons'];
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function buildDatabases(archive,output,{check=false}={}){
 const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
 const rows=readSourcePacks(archive,manifest,packs);
 const seen=new Set(),index={};
 for(const r of rows){if(seen.has(r.id))throw Error('Duplicate source '+r.id);seen.add(r.id);}
 if(!check)fs.mkdirSync(output,{recursive:true});
 function write(name,value){
  const dest=path.join(output,name),bytes=JSON.stringify(value)+'\n';
  if(check){if(fs.readFileSync(dest,'utf8')!==bytes)throw Error('Stale database '+name);}
  else fs.writeFileSync(dest,bytes);
 }
 for(const pack of packs){
  const records=Object.fromEntries(rows.filter(r=>r.pack===pack).sort((a,b)=>cmp(a.id,b.id)).map(r=>[r.id,r]));
  const filename=pack+'.json';
  index[pack]={file:filename,count:Object.keys(records).length};
  write(filename,{revision:manifest.revision,pack,records});
 }
 write('index.json',{revision:manifest.revision,databases:index});
 return index;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const index=buildDatabases(path.join(root,'data/pf2e-source'),path.join(root,'src/data/compendium/source-databases'),{check:process.argv.includes('--check')});
 console.log(JSON.stringify(index,null,2));
}
