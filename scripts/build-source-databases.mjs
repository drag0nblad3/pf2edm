// Source-faithful dedicated databases for categories not covered by the compact
// creature, equipment, feat and spell supplements. Never infer execution.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
export const packs=['feats','spells','equipment','classes','class-features','ancestries','ancestry-features','heritages','backgrounds','deities','actions','adventure-specific-actions','familiar-abilities','conditions','spell-effects','feat-effects','equipment-effects','bestiary-effects','campaign-effects','other-effects','boons-and-curses','bestiary-ability-glossary-srd','bestiary-family-ability-glossary','hazards','vehicles','kingmaker-features','pathfinder-society-boons'];
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function buildDatabases(archive,output,{check=false}={}){
 const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
 const rows=readSourcePacks(archive,manifest,packs);
 const seen=new Set(),index={},expected=new Set();
 for(const r of rows){if(seen.has(r.id))throw Error('Duplicate source '+r.id);seen.add(r.id);}
 if(!check)fs.mkdirSync(output,{recursive:true});
 function write(name,value){
  expected.add(name);
  const dest=path.join(output,name),bytes=JSON.stringify(value)+'\n';
  if(check){if(fs.readFileSync(dest,'utf8')!==bytes)throw Error('Stale database '+name);}
  else fs.writeFileSync(dest,bytes);
 }
 for(const pack of packs){
  const records=rows.filter(r=>r.pack===pack).sort((a,b)=>cmp(a.id,b.id));
  const files=[];
  for(let i=0;i<records.length;i+=200){
   const part=records.slice(i,i+200),file=pack+'-'+String(i/200+1).padStart(3,'0')+'.json';
   write(file,{revision:manifest.revision,pack,records:Object.fromEntries(part.map(r=>[r.id,r]))});
   files.push({file,count:part.length,firstId:part[0].id,lastId:part.at(-1).id});
  }
  index[pack]={files,count:records.length};
 }
 write('index.json',{revision:manifest.revision,databases:index});
 for(const file of fs.readdirSync(output))if(file.endsWith('.json')&&!expected.has(file)){
  if(check)throw Error('Unexpected stale source database '+file);
  fs.unlinkSync(path.join(output,file));
 }
 return index;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const index=buildDatabases(path.join(root,'data/pf2e-source'),path.join(root,'src/data/compendium/source-databases'),{check:process.argv.includes('--check')});
 console.log(JSON.stringify(index,null,2));
}
