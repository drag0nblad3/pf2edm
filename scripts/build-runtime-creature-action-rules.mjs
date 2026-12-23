// Default-on creature rules (AGENTS.md top priority 1, applied to enemies).
// Every action item of every playable bestiary creature with a rule element of
// a type some reader plays is projected here, keyed by its pinned compendium
// occurrence ID. No reviewed allowlist. Passive abilities are read one rule at
// a time by the reader that also plays feats (imports/creatureRules.ts), which
// leaves out any rule or predicate it does not know.
import fs from 'node:fs';
import {createHash} from 'node:crypto';

export const SUPPORTED_RULE_KEYS=['FlatModifier','EphemeralEffect','RollOption','AdjustDegreeOfSuccess','DamageDice','Resistance','Weakness','FastHealing','AdjustModifier'];

export function buildCreatureActionCatalog(manifest,actors,creatures){
 const playable=new Map(creatures.map(c=>[c.id,c]));
 const supported=new Set(SUPPORTED_RULE_KEYS),records=[];
 for(const actor of actors){
  const c=playable.get(actor.id);
  if(!c||actor.type!=='npc'||actor.parentId!==null||actor.publication?.license!==c.license)continue;
  const names=new Map();
  for(const item of actor.items??[])names.set(item.name,(names.get(item.name)??0)+1);
  for(const item of actor.items??[]){
   const rules=item.system?.rules;
   if(item.type!=='action'||!Array.isArray(rules)||!rules.length)continue;
   if(rules.some(r=>!r||typeof r!=='object')||!rules.some(r=>r.key!=='RollOption'&&supported.has(r.key)))continue;
   // A duplicated name on one creature has no unique identity to bind.
   if(names.get(item.name)!==1)continue;
   records.push({id:actor.id+'/item:'+item.sourceId,parentId:actor.id,name:item.name,file:item.file??actor.file,
    publication:item.publication??actor.publication,level:c.level,slug:item.system?.slug??null,
    actionType:item.system?.actionType?.value??null,rules});
  }
 }
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(new Set(records.map(r=>r.id)).size!==records.length)throw Error('Duplicate creature action occurrence');
 return {schemaVersion:1,upstream:manifest.upstream,revision:manifest.revision,supportedRuleKeys:SUPPORTED_RULE_KEYS,records};
}

if(import.meta.url===`file://${process.argv[1]}`){
 const archive=new URL('../data/pf2e-source/',import.meta.url);
 const output=new URL('../src/data/compendium/runtime-creature-action-rules.json',import.meta.url);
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
 const catalog=buildCreatureActionCatalog(manifest,actors,creatures);
 const json=JSON.stringify(catalog)+'\n';
 if(process.argv.includes('--check')){
  if(fs.readFileSync(output,'utf8')!==json)throw Error('Creature action catalog is stale; regenerate from the pinned archive');
 }else fs.writeFileSync(output,json);
 console.log(catalog.records.length+' default-on creature action items from '+new Set(catalog.records.map(r=>r.parentId)).size+' creatures');
}
