// Default-on creature save abilities (AGENTS.md plan step 3, reader part 3).
// Every action item of every playable bestiary creature that the generic
// reader (monster-save-reader.mjs) can read completely is projected here,
// keyed by its pinned compendium occurrence. No reviewed allowlist; an item
// the reader cannot consume in full stays manual.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {readMonsterSaveAbility} from './monster-save-reader.mjs';

export function buildMonsterSaveAbilityCatalog(manifest,actors,creatures){
 const playable=new Map(creatures.map(c=>[c.id,c]));
 const records=[],rejected={};
 for(const actor of actors){
  const c=playable.get(actor.id);
  if(!c||actor.type!=='npc'||actor.parentId!==null||actor.publication?.license!==c.license)continue;
  const names=new Map();
  for(const item of actor.items??[])names.set(item.name,(names.get(item.name)??0)+1);
  for(const item of actor.items??[]){
   if(item.type!=='action'||!/@Check\[(?:type:)?(?:fortitude|reflex|will)\b/.test(item.system?.description?.value??''))continue;
   const read=names.get(item.name)!==1?{reason:'duplicate-name'}:readMonsterSaveAbility(item);
   if(read.reason){rejected[read.reason]=(rejected[read.reason]??0)+1;continue;}
   records.push({id:actor.id+'/item:'+item.sourceId,parentId:actor.id,name:item.name,slug:item.system?.slug??null,level:c.level,mechanics:read.mechanics});
  }
 }
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(new Set(records.map(r=>r.id)).size!==records.length)throw Error('Duplicate creature save occurrence');
 return {schemaVersion:2,upstream:manifest.upstream,revision:manifest.revision,reader:'scripts/monster-save-reader.mjs',
  rejected:Object.fromEntries(Object.entries(rejected).sort((a,b)=>b[1]-a[1])),records};
}

if(import.meta.url===`file://${process.argv[1]}`){
 const archive=new URL('../data/pf2e-source/',import.meta.url);
 const output=new URL('../src/data/compendium/runtime-monster-save-abilities.json',import.meta.url);
 const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',archive),'utf8'));
 if(manifest.schemaVersion!==1||manifest.upstream!=='foundryvtt/pf2e'||!(/^[0-9a-f]{40}$/).test(manifest.revision))throw Error('Invalid archive manifest');
 const creatures=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8'));
 const packs=new Set(creatures.map(c=>c.id.split(':')[0]));
 const actors=[];
 for(const p of manifest.packs.filter(p=>packs.has(p.pack))){
  for(const f of p.source.files){
   const bytes=fs.readFileSync(new URL(f.file,archive));
   if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive checksum mismatch '+f.file);
   actors.push(...bytes.toString('utf8').trim().split('\n').map(JSON.parse).filter(r=>r.parentId===null));
  }
 }
 const catalog=buildMonsterSaveAbilityCatalog(manifest,actors,creatures);
 const json=JSON.stringify(catalog)+'\n';
 if(process.argv.includes('--check')){
  if(fs.readFileSync(output,'utf8')!==json)throw Error('Monster save ability catalog is stale; regenerate from the pinned archive');
 }else fs.writeFileSync(output,json);
 console.log(catalog.records.length+' default-on creature save abilities from '+new Set(catalog.records.map(r=>r.parentId)).size+' creatures');
}
