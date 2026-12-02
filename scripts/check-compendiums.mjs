import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {revision,packs} from './build-pf2e-bestiary.mjs';
const dir=fileURLToPath(new URL('../src/data/compendium/',import.meta.url));
const manifestPath=path.join(dir,'snapshots.json');
const rules=['feats.json','spells.json','familiar-abilities.json','staves.json','tactics.json'];
const files=[...rules,'creatures.json','equipment.json','ancestry-source.json'];
const min={'feats.json':5000,'spells.json':1500,'familiar-abilities.json':20,'staves.json':20,'tactics.json':10,'creatures.json':1205,'equipment.json':1000,'ancestry-source.json':29};
const previous=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath,'utf8')):null;
const record=process.argv[2];
if(record&&!['--record-rules','--record-creatures','--record-equipment','--record-new','--record-all','--record-ancestries'].includes(record))throw Error('Unexpected snapshot check argument.');
const datasets={};
for(const name of files){
 const bytes=fs.readFileSync(path.join(dir,name));
 const data=JSON.parse(bytes);
 const count=name==='ancestry-source.json'?Object.keys(data.entries??{}).length:Array.isArray(data)?data.length:Object.keys(data??{}).length;
 if(count<min[name])throw Error(name+' is incomplete: '+count+' < '+min[name]);
 if(name==='ancestry-source.json'){
  if(data.format!==1||!['bootstrap','complete-orc'].includes(data.coverage)||typeof data.revision!=='string')throw Error('Invalid ancestry snapshot metadata');
  const rows=Object.entries(data.entries??{});
  if(new Set(rows.map(([,e])=>e.id)).size!==count||rows.some(([key,e])=>!e.id||!e.name||!['ancestry','heritage'].includes(e.type)||!key.startsWith(e.type==='ancestry'?'ancestries/':'heritages/')||e.system?.publication?.license!=='ORC'||!Array.isArray(e.system.rules)))throw Error('Invalid ancestry source entries');
  if(data.coverage==='complete-orc'&&(rows.filter(([,e])=>e.type==='ancestry').length<20||rows.filter(([,e])=>e.type==='heritage').length<100))throw Error('Incomplete full ancestry source');
  if((record==='--record-ancestries'||record==='--record-all')&&(data.coverage!=='complete-orc'||data.revision!==revision))throw Error('Ancestry refresh must produce a complete pinned ORC snapshot');
  console.log('Ancestry source coverage: '+data.coverage);
 }else if(name==='creatures.json'||name==='equipment.json'){
  if(!Array.isArray(data)||new Set(data.map(c=>c.id)).size!==count||data.some(c=>!c.id||c.license!=='ORC'))throw Error('Invalid or duplicate IDs in '+name);
  if(name==='creatures.json'){
   for(const pack of packs)if(!data.some(c=>c.id.startsWith(pack+':')))throw Error('Missing creature pack '+pack);
   for(const c of data)if(!c.name||![c.level,c.hp,c.ac,c.speed,c.perception,c.saves?.fortitude,c.saves?.reflex,c.saves?.will].every(Number.isFinite))throw Error('Invalid creature: '+c.id);
  }else{
   for(const type of ['weapon','armor','shield','consumable','equipment'])if(!data.some(c=>c.type===type))throw Error('Missing gear category '+type);
   for(const c of data)if(!c.n||!Number.isFinite(c.l))throw Error('Invalid equipment: '+c.id);
  }
 }else if(!data||Array.isArray(data)||typeof data!=='object'||Object.values(data).some(v=>!v||typeof v.n!=='string'))throw Error('Invalid rules snapshot '+name);
 const hash=createHash('sha256').update(bytes).digest('hex'),prior=previous?.datasets?.[name];
 const refreshed=record==='--record-all'||(record==='--record-new'&&['creatures.json','equipment.json'].includes(name))||(record==='--record-ancestries'&&name==='ancestry-source.json')||(record==='--record-creatures'&&name==='creatures.json')||(record==='--record-equipment'&&name==='equipment.json')||(record==='--record-rules'&&rules.includes(name));
 if(!record||(!refreshed&&prior)){
  if(!prior||prior.sha256!==hash||prior.count!==count)throw Error('Snapshot integrity mismatch: '+name+'; use the explicit refresh command.');
 }
 datasets[name]={count,sha256:hash,upstreamRevision:refreshed?revision:prior?.upstreamRevision??null};
 console.log(name+': '+count+' entries');
}
if(record)fs.writeFileSync(manifestPath,JSON.stringify({format:1,source:'https://github.com/foundryvtt/pf2e',datasets},null,2)+'\n');
else console.log('All committed compendium snapshots verified; no network used.');
