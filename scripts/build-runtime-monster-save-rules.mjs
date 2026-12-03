// Deterministic, offline projection of the explicitly reviewed literal trait-save subset.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const packs=["pathfinder-monster-core","pathfinder-monster-core-2","pathfinder-npc-core"];
const domain=["mental","poison","disease","fear","emotion","auditory","visual","cold","unholy","death","sleep","darkness","shadow","ingested","divine","arcane","occult","primal","vitality","water","illusion","linguistic","sonic"];
function buildMonsterSaveCatalog(manifest,actors,creatures){
 const byId=new Map(creatures.map(c=>[c.id,c])),records=[];
 const traitKeys=new Set(domain.flatMap(t=>[t,'item:trait:'+t]));
 const predicateSupported=p=>Array.isArray(p)&&p.length>0&&p.every(term=>typeof term==='string'?traitKeys.has(term):term&&typeof term==='object'&&!Array.isArray(term)&&Object.keys(term).length===1&&Array.isArray(term.or)&&term.or.length>0&&term.or.every(t=>traitKeys.has(t)));
 const cmp=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 for(const actor of actors){
  const c=byId.get(actor.id);
  if(!c||!c.strikes.length||actor.type!=='npc'||actor.publication?.license!=='ORC'||actor.publication?.title!==c.source||actor.system?.details?.level?.value!==c.level)continue;
  for(const item of actor.items??[]){
   const s=item.system,rule=s?.rules?.[0];
   if(item.type!=='action'||item.parentId!==actor.id||item.publication?.license!=='ORC'||s?.actionType?.value!=='passive'||s?.actions?.value!==null||s?.description?.value!==''||s?.rules?.length!==1||!rule||rule.key!=='FlatModifier')continue;
   if(Object.keys(rule).some(k=>!['key','predicate','selector','type','value','label'].includes(k))||rule.label!==undefined&&typeof rule.label!=='string'||!['saving-throw','fortitude','reflex','will'].includes(rule.selector)||!['status','circumstance'].includes(rule.type)||!Number.isSafeInteger(rule.value)||rule.value===0||!predicateSupported(rule.predicate))continue;
   // Exact single archived and playable ability match; the upstream generic
   // slug alone is NOT an identity and the label is not a mechanics parser.
   if((actor.items??[]).filter(i=>i.name===item.name).length!==1)continue;
   if(c.abilities.filter(a=>a.name===item.name).length!==1)continue;
   const a=c.abilities.find(a=>a.name===item.name);
   if(a.action!=='passive'||a.actions!==null||a.text!==''||(a.slug??null)!==(s.slug??null))continue;
   records.push({id:item.id,parentId:item.parentId,name:item.name,file:item.file,publication:item.publication,level:c.level,slug:s.slug??null,rule});
  }
 }
 records.sort(cmp);
 if(new Set(records.map(r=>r.id)).size!==records.length)throw Error('Duplicate monster source');
 return {schemaVersion:1,upstream:manifest.upstream,revision:manifest.revision,domain,records};
}
const archive=new URL('../data/pf2e-source/',import.meta.url);
const output=new URL('../src/data/compendium/runtime-monster-save-rules.json',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',archive),'utf8'));
if(manifest.schemaVersion!==1||manifest.upstream!=='foundryvtt/pf2e'||!(/^[0-9a-f]{40}$/).test(manifest.revision))throw Error('Invalid archive manifest');
const actors=[];
for(const pack of packs){
 const p=manifest.packs.find(p=>p.pack===pack);
 if(!p)throw Error('Missing pack '+pack);
 let count=0;
 for(const f of p.source.files){
  const bytes=fs.readFileSync(new URL(f.file,archive));
  if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive checksum mismatch '+f.file);
  const rows=bytes.toString('utf8').trim().split('\n').map(JSON.parse);
  if(rows.length!==f.records)throw Error('Archive count mismatch '+f.file);
  actors.push(...rows);count+=rows.length;
 }
 if(count!==p.rootDocuments)throw Error('Pack count mismatch '+pack);
}
const creatures=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8'));
const catalog=buildMonsterSaveCatalog(manifest,actors,creatures);
const json=JSON.stringify(catalog,null,2)+'\n';
if(process.argv.includes('--check')){
 if(fs.readFileSync(output,'utf8')!==json)throw Error('Monster save catalog is stale; review source changes before regeneration');
}else fs.writeFileSync(output,json);
console.log(catalog.records.length+' exact monster save occurrences; '+catalog.records.filter(r=>r.level<=6).length+' at level 6 and below');
