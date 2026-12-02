// Maintainer-only importer. Preserve source rule elements, not an executable rules interpreter.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {revision} from './build-pf2e-bestiary.mjs';

function walk(dir) {
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):e.name.endsWith('.json')&&!e.name.startsWith('_')?[path.join(dir,e.name)]:[]);
}
export function generateAncestrySource(dir) {
 const entries={}, excluded=[];
 for(const pack of ['ancestries','heritages']) for(const file of walk(path.join(dir,pack))){
  const key=path.relative(dir,file).split(path.sep).join('/').replace(/\.json$/,'');
  const d=JSON.parse(fs.readFileSync(file,'utf8')),s=d.system;
  const expected=pack==='ancestries'?'ancestry':'heritage';
  if(d.type!==expected||!d._id||!d.name||!s||!s.publication?.license)throw Error('Invalid ancestry source: '+key);
  if(s.publication.license!=='ORC'){excluded.push({key,license:s.publication.license});continue;}
  if(!Array.isArray(s.rules)||!s.traits||!s.description)throw Error('Missing source rules: '+key);
  if(expected==='ancestry'&&(!Number.isFinite(s.hp)||!Number.isFinite(s.speed)||!s.boosts||!s.flaws||!s.languages))throw Error('Incomplete ancestry: '+key);
  if(expected==='heritage'&&!Object.hasOwn(s,'ancestry'))throw Error('Missing heritage ancestry linkage: '+key);
  entries[key]={id:d._id,name:d.name,type:d.type,system:s};
 }
 const ordered=Object.fromEntries(Object.entries(entries).sort(([a],[b])=>a<b?-1:a>b?1:0));
 if(Object.values(ordered).filter(e=>e.type==='ancestry').length<20||Object.values(ordered).filter(e=>e.type==='heritage').length<100)throw Error('Incomplete ORC ancestry/heritage packs');
 return {format:1,revision,coverage:'complete-orc',entries:ordered,excluded:excluded.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=process.argv[2];if(!dir)throw Error('Pass pinned Foundry packs/pf2e directory');
 const data=generateAncestrySource(dir);
 fs.writeFileSync(fileURLToPath(new URL('../src/data/compendium/ancestry-source.json',import.meta.url)),JSON.stringify(data)+'\n');
 console.log('Ancestry source: '+Object.keys(data.entries).length+' ORC entries, '+data.excluded.length+' non-ORC entries excluded');
}
