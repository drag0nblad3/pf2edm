// Offline supplement identity and field evidence. Source generators remain
// authoritative for completeness; this join proves the fields actually present.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs as creaturePacks,creatureMechanicalFacts} from './build-pf2e-bestiary.mjs';
import {projectCompactFeat} from './foundry-compact-feat-projection.mjs';
import {projectCompactSpell,legacySpellHeightening} from './foundry-compact-spell-projection.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canon=x=>Array.isArray(x)?x.map(canon):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canon(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const sha=x=>createHash('sha256').update(x).digest('hex');
const fingerprint=x=>sha(JSON.stringify(canon(x)));
const read=(dir,file)=>JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
const config=[
 {kind:'feat',pack:'feats',type:'feat',pattern:/^feats-\d+\.json$/},
 {kind:'spell',pack:'spells',type:'spell',pattern:/^spells-\d+\.json$/},
 {kind:'equipment',pack:'equipment',pattern:/^equipment-\d+\.json$/},
 {kind:'creature',packs:creaturePacks,type:'npc',pattern:/^[a-z0-9-]+\.json$/}
];
function readSnapshot(dir,snapshots,kind,revision,pinned){
 const file=kind+'.json',meta=snapshots.datasets?.[file],bytes=fs.readFileSync(path.join(dir,file));
 if(!meta||sha(bytes)!==meta.sha256||(pinned&&meta.upstreamRevision!==revision))throw Error('Compiler supplement snapshot integrity '+kind);
 const value=JSON.parse(bytes);
 if(Object.keys(value).length!==meta.count)throw Error('Compiler supplement snapshot count '+kind);
 return value;
}
export function checkSupplementFields(source,record,kind){
 if(!obj(record))throw Error('Invalid supplement record '+source.id);
 if(kind==='creature'){
  if(!equal(record,creatureMechanicalFacts({system:source.system})))throw Error('Creature supplement projection '+source.id);
  return;
 }
 if(!obj(record.system)||(kind!=='equipment'&&record.name!==source.name))throw Error('Supplement shape/name '+source.id);
 for(const [key,value] of Object.entries(record.system)){
  if(!Object.hasOwn(source.system,key)||!equal(value,source.system[key]))throw Error('Supplement field mismatch '+source.id+' '+key);
 }
 // Rule arrays are critical: an omitted active rule array cannot count as a
 // usable mechanical supplement. Other omission/completeness checks remain
 // with the existing generator --check commands.
 if(source.system.rules!==undefined&&!equal(record.system.rules,source.system.rules))throw Error('Supplement rule inventory '+source.id);
}
function exactProjection(pack,source,display,correction){
 const {sourceId,...fields}=display;
 if(sourceId!==undefined&&sourceId!==source.id)return false;
 const expected=(pack==='feats'?projectCompactFeat:projectCompactSpell)(source);
 if(correction===undefined)return equal(expected,fields);
 if(pack!=='spells'||correction.sourceId!==source.id||!equal(correction.hi,expected.hi??null))return false;
 const {hi,...rest}=expected,legacy=legacySpellHeightening(source);
 return equal(legacy===undefined?rest:{...rest,hi:legacy},fields);
}
export function validateCompactLink(pack,key,id,display,links,byId,byName){
 const record=display[key],source=byId.get(id),correction=links.corrections?.[key];
 if(!record||!source||source.type!==(pack==='feats'?'feat':'spell'))throw Error('Compact link identity '+key);
 const candidates=(byName.get(record.n.trim().toLowerCase())??[]).filter(r=>r.type===source.type&&r.publication.title===record.src&&!!r.publication.remaster===!!record.rm&&(record.sourceId===undefined||record.sourceId===r.id));
 const exact=candidates.filter(r=>exactProjection(pack,r,record,undefined));
 const valid=correction===undefined?exact.length===1&&exact[0].id===id:
  exact.length===0&&candidates.length===1&&candidates[0].id===id&&exactProjection(pack,source,record,correction);
 if(!valid)throw Error('Compact link projection/ambiguity '+key);
 return {key,projectionFingerprint:fingerprint(record),heighteningCorrection:correction!==undefined};
}
export function joinSourceSupplements(archive,archiveRoot,compact){
 if(archive.integrityVerified!==true||!archiveRoot)throw Error('Supplement join requires verified archive and source root');
 const revision=archive.manifest.revision,snapshots=read(compact,'snapshots.json'),joins=new Map(),counts=[];
 for(const cfg of config){
  const {kind,type}=cfg,packs=cfg.packs??[cfg.pack];
  // Reuse the existing hash-checking archive reader, one pack group at a time.
  const sources=readSourcePacks(archiveRoot,archive.manifest,packs),byId=new Map(),byName=new Map();
  for(const source of sources){
   if(byId.has(source.id)||sha(JSON.stringify(source))!==archive.documentFingerprints.get(source.id))throw Error('Supplement archive fingerprint '+source.id);
   byId.set(source.id,source);
   const key=source.name.trim().toLowerCase(),rows=byName.get(key)??[];rows.push(source);byName.set(key,rows);
  }
  const dir=path.join(compact,kind+'-facts'),files=fs.readdirSync(dir).filter(f=>cfg.pattern.test(f)).sort(cmp);
  if(!files.length)throw Error('Missing supplement shards '+kind);
  const pinned=kind==='equipment'||kind==='creature',pack=pinned?(kind==='creature'?'creatures':'equipment'):cfg.pack;
  const display=readSnapshot(compact,snapshots,pack,revision,pinned);
  const expected=new Set(pinned?display.map(r=>r.id):sources.filter(r=>r.type===type).map(r=>r.id));
  if(pinned&&expected.size!==display.length)throw Error('Duplicate compact source ID '+kind);
  let count=0;
  for(const file of files){
   const shard=read(dir,file);
   if(shard.revision!==revision||!obj(shard.records))throw Error('Supplement revision/shape '+file);
   for(const [id,record] of Object.entries(shard.records)){
    const source=byId.get(id);
    if(!expected.delete(id)||!source||(type!==undefined&&source.type!==type)||joins.has(id))throw Error('Supplement identity/duplicate '+id);
    checkSupplementFields(source,record,kind);
    joins.set(id,{kind,file,recordFingerprint:fingerprint(record),archiveFingerprint:archive.documentFingerprints.get(id),compactLinks:[]});count++;
   }
  }
  if(expected.size)throw Error('Missing supplement IDs '+kind+' '+expected.size);
  let compactLinks=0,unlinkedDisplay=0,corrections=0;
  if(pinned){
   for(const row of display){
    const source=byId.get(row.id),entry=joins.get(row.id);
    if(!source||!entry||source.name!==(kind==='creature'?row.name:row.n)||source.type!==(kind==='creature'?'npc':row.type)||source.license!=='ORC')throw Error('Pinned compact identity '+row.id);
    entry.compactLinks.push({key:row.id,projectionFingerprint:fingerprint(row),heighteningCorrection:false});compactLinks++;
   }
  }else{
   const links=read(compact,pack+'-source-links.json');
   if(links.revision!==revision||links.evidence!=='unique-exact-compact-projection'||!obj(links.matches)||!obj(links.mismatches))throw Error('Compact source link revision/shape '+pack);
   for(const [key,id] of Object.entries(links.matches).sort(([a],[b])=>cmp(a,b))){
    const entry=joins.get(id);
    if(!entry||Object.hasOwn(links.mismatches,key))throw Error('Compact source link overlap/identity '+key);
    const link=validateCompactLink(pack,key,id,display,links,byId,byName);
    entry.compactLinks.push(link);compactLinks++;corrections+=Number(link.heighteningCorrection);
   }
   for(const key of Object.keys(links.mismatches))if(!Object.hasOwn(display,key))throw Error('Unknown compact mismatch '+key);
   for(const key of Object.keys(links.corrections??{}))if(!Object.hasOwn(links.matches,key))throw Error('Orphan compact correction '+key);
   unlinkedDisplay=Object.keys(links.mismatches).length;
   if(compactLinks+unlinkedDisplay!==Object.keys(display).length)throw Error('Compact source link census '+pack);
  }
  counts.push({kind,records:count,compactLinks,unlinkedDisplay,corrections});
 }
 return {joins,summary:{revision,scope:'exact ID, retained fields and compact identity; not full generator or runtime evidence',counts}};
}
