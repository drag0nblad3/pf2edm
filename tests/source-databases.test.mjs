import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {packs,fullPacks} from '../scripts/build-source-databases.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.join(root,'data/pf2e-source'),output=path.join(root,'src/data/compendium/source-databases');
test('committed source databases preserve every selected root, field and identity',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
 const index=JSON.parse(fs.readFileSync(path.join(output,'index.json'),'utf8'));
 assert.equal(index.revision,manifest.revision);
 assert.deepEqual(Object.keys(index.databases).sort(),[...packs].sort());
 for(const pack of packs){
  const expected=readSourcePacks(archive,manifest,[pack]);
  const entry=index.databases[pack],actual=new Map();
  for(const f of entry.files){
   const shard=JSON.parse(fs.readFileSync(path.join(output,f.file),'utf8'));
   assert.equal(shard.revision,manifest.revision);
   assert.equal(shard.pack,pack);
   assert.equal(Object.keys(shard.records).length,f.count);
   for(const [id,r] of Object.entries(shard.records)){
    assert.equal(id,r.id);assert.ok(!actual.has(id));actual.set(id,r);
   }
  }
  assert.equal(actual.size,expected.length);assert.equal(entry.count,expected.length);
  for(const r of expected)assert.deepEqual(actual.get(r.id),r,r.id);
 }
});

// Independent Git-blob verification must not depend on generated review data.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const databasePath='src/data/compendium/source-databases';
const gitRead=relative=>execFileSync('git',['show','HEAD:'+relative],{
 cwd:root,maxBuffer:64*1024*1024
});
const parse=bytes=>JSON.parse(bytes.toString('utf8'));
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
function independentArchivePack(pack,manifest){
 const p=manifest.packs.find(row=>row.pack===pack);
 assert.ok(p,'Archive pack not found: '+pack);
 const records=new Map();
 for(const shard of p.source.files){
  assert.equal(path.basename(shard.file),shard.file);
  const bytes=fs.readFileSync(path.join(archive,shard.file));
  assert.equal(bytes.length,shard.bytes,shard.file);
  assert.equal(sha256(bytes),shard.sha256,shard.file);
  const lines=bytes.toString('utf8').trimEnd().split('\n').filter(Boolean);
  assert.equal(lines.length,shard.records,shard.file);
  for(const line of lines){
   const r=JSON.parse(line);
   assert.equal(r.id,pack+':'+r.sourceId);
   assert.equal(r.pack,pack);
   assert.equal(r.parentId,null);
   assert.ok(!records.has(r.id),r.id);
   records.set(r.id,r);
  }
 }
 assert.equal(records.size,p.rootDocuments,pack);
 assert.equal(records.size,p.source.count,pack);
 return records;
}

function verifyIndexedPack(pack,entry,revision,read,expected){
 const seen=new Set(),files=new Set();
 let previous=null;
 for(const file of entry.files){
  assert.equal(path.basename(file.file),file.file);
  assert.ok(!files.has(file.file),'Repeated shard '+file.file);
  files.add(file.file);
  const shard=read(file.file);
  assert.equal(shard.revision,revision,file.file);
  assert.equal(shard.pack,pack,file.file);
  const ids=Object.keys(shard.records);
  assert.ok(ids.length>0&&ids.length<=200,file.file);
  assert.equal(ids.length,file.count,file.file);
  assert.equal(ids[0],file.firstId,file.file);
  assert.equal(ids.at(-1),file.lastId,file.file);
  for(const id of ids){
   assert.ok(previous===null||previous<id,'Unsorted or duplicate ID '+id);
   previous=id;
   assert.ok(!seen.has(id),id);
   assert.ok(expected.has(id),'Unexpected source '+id);
   assert.deepEqual(shard.records[id],expected.get(id),id);
   seen.add(id);
  }
 }
 assert.equal(seen.size,entry.count,pack);
 assert.equal(seen.size,expected.size,pack);
 return files;
}

test('committed database coverage is measured before regeneration and checked against source bytes',t=>{
 const manifest=parse(fs.readFileSync(path.join(archive,'manifest.json')));
 const committed=parse(gitRead(databasePath+'/index.json'));
 const generated=parse(fs.readFileSync(path.join(process.env.PF2EDM_FULL_SOURCE_DATABASE_DIR??output,'index.json')));
 assert.equal(committed.revision,manifest.revision);
 assert.equal(generated.revision,manifest.revision);
 const tracked=new Set(execFileSync('git',['ls-tree','-r','--name-only','HEAD','--',databasePath],{
  cwd:root,encoding:'utf8'
 }).trim().split('\n').map(f=>path.basename(f)).filter(f=>f.endsWith('.json')));
 const expectedFiles=new Set(['index.json']);
 const missing=Object.keys(generated.databases).filter(pack=>!Object.hasOwn(committed.databases,pack)).sort();
 const extra=Object.keys(committed.databases).filter(pack=>!Object.hasOwn(generated.databases,pack)).sort();
 assert.deepEqual(extra,[],'Unexpected committed packs');
 assert.deepEqual(Object.keys(committed.databases).sort(),[...packs].sort());
 if(process.env.PF2EDM_FULL_SOURCE_DATABASE_DIR)assert.deepEqual(missing,['equipment','feats','spells']);
 let roots=0;
 for(const [pack,entry] of Object.entries(committed.databases)){
  const expected=independentArchivePack(pack,manifest);
  const files=verifyIndexedPack(pack,entry,manifest.revision,file=>parse(gitRead(databasePath+'/'+file)),expected);
  for(const file of files)expectedFiles.add(file);
  roots+=expected.size;
 }
 assert.deepEqual([...tracked].sort(),[...expectedFiles].sort(),'Unindexed tracked shard or missing tracked shard');
 // Missing generated packs are an explicit coverage gap, not a claim that
 // regenerated artifacts were already present in the tested checkout.
 t.diagnostic(JSON.stringify({revision:manifest.revision,committedPacks:Object.keys(committed.databases).length,
  generatedPacks:Object.keys(generated.databases).length,committedRoots:roots,missingCommittedPacks:missing,
  missingCommittedRoots:missing.reduce((sum,pack)=>sum+generated.databases[pack].count,0)}));
});

test('independent index audit rejects wrong boundaries, duplicate IDs and altered nested fields',()=>{
 const r={id:'p:a',sourceId:'a',parentId:null,pack:'p',system:{rules:[{key:'FlatModifier',value:2}]}};
 const expected=new Map([[r.id,r]]);
 const shard={revision:'fixture',pack:'p',records:{[r.id]:structuredClone(r)}};
 const file={file:'p-001.json',count:1,firstId:r.id,lastId:r.id};
 const entry={count:1,files:[file]};
 const check=e=>verifyIndexedPack('p',e,'fixture',()=>shard,expected);
 assert.equal(check(entry).size,1);
 assert.throws(()=>check({...entry,files:[{...file,lastId:'p:z'}]}));
 assert.throws(()=>check({...entry,files:[file,file]}));
 assert.throws(()=>check({...entry,files:[]}));
 shard.records[r.id].system.rules[0].value=3;
 assert.throws(()=>check(entry));
});


import {projectActorRecords} from '../scripts/build-actor-mechanics.mjs';

// Reconstruct the original tree from the projected rows without using the
// production projector to calculate expected values. Owner is the root, not
// the immediate parent; identical embedded source IDs under different actors
// remain distinct.
function verifyActorProjection(roots,projection){
 const actors=new Map(projection.actors),embedded=new Map(projection.items);
 assert.equal(actors.size,projection.actors.length,'Duplicate projected actor');
 assert.equal(embedded.size,projection.items.length,'Duplicate projected item');
 const visited=new Set();
 function reconstruct(id,owner,parent){
  assert.ok(!visited.has(id),'Duplicate or cyclic child '+id);
  visited.add(id);
  const r=(parent?embedded:actors).get(id);
  assert.ok(r,'Missing projected row '+id);
  const {childIds,ownerId,...raw}=r;
  assert.equal(raw.parentId,parent);
  assert.equal(raw.id,parent===null?raw.pack+':'+raw.sourceId:parent+'/item:'+raw.sourceId);
  if(parent===null)assert.equal(ownerId,undefined);
  else assert.equal(ownerId,owner);
  assert.ok(Array.isArray(childIds));
  return {...raw,items:childIds.map(child=>reconstruct(child,owner,id))};
 }
 // Archive roots may omit items for empty leaves. Normalize only this
 // representational difference, preserving every other nested field.
 const canonicalTree=r=>({...r,items:(r.items??[]).map(canonicalTree)});
 assert.equal(actors.size,roots.length);
 for(const raw of roots)assert.deepEqual(reconstruct(raw.id,raw.id,null),canonicalTree(raw),raw.id);
 assert.equal(visited.size,actors.size+embedded.size,'Unreachable projected records');
}

test('actor projection preserves real low-level embedded mechanics and exact root ownership',t=>{
 const manifest=parse(fs.readFileSync(path.join(archive,'manifest.json')));
 const pack='abomination-vaults-bestiary';
 const roots=[...independentArchivePack(pack,manifest).values()]
  .filter(r=>r.type==='npc'&&Number.isInteger(r.system?.details?.level?.value)&&r.system.details.level.value<=4&&r.items?.length);
 assert.ok(roots.length>0,'No low-level published actors exercised');
 const result=projectActorRecords(roots,pack);
 verifyActorProjection(roots,result);
 t.diagnostic(JSON.stringify({pack,actorRoots:roots.length,embeddedRows:result.items.length,
  scope:'source projection only; not native execution or legal encounter evidence'}));
});

test('actor tree checks reject wrong owner, unlinked rows, and cross-actor identity substitution',()=>{
 const pack='fixture';
 const root=(id)=>({id:pack+':'+id,sourceId:id,pack,parentId:null,type:'npc',license:'ORC',system:{},items:[
  {id:pack+':'+id+'/item:same',sourceId:'same',pack,parentId:pack+':'+id,type:'action',license:'ORC',
   system:{rules:[{key:'RollOption',option:id}]},items:[
    {id:pack+':'+id+'/item:same/item:nested',sourceId:'nested',pack,parentId:pack+':'+id+'/item:same',
     type:'effect',license:'ORC',system:{rules:[{key:'FlatModifier',value:2}]}}
   ]}
 ]});
 const roots=[root('a'),root('b')];
 const projection=projectActorRecords(roots,pack);
 verifyActorProjection(roots,projection);
 const bad=structuredClone(projection);
 bad.items.find(([id])=>id.endsWith('/item:nested'))[1].ownerId='fixture:b';
 assert.throws(()=>verifyActorProjection(roots,bad));
 const swapped=structuredClone(projection);
 swapped.actors[0][1].childIds=[roots[1].items[0].id];
 assert.throws(()=>verifyActorProjection(roots,swapped));
 const orphan=structuredClone(projection);
 orphan.items.push(['fixture:orphan',{id:'fixture:orphan'}]);
 assert.throws(()=>verifyActorProjection(roots,orphan));
 const invalid=structuredClone(roots);
 invalid[0].items[0].parentId='fixture:b';
 assert.throws(()=>projectActorRecords(invalid,pack),/Invalid actor source/);
});

test('separate full review export preserves all 27 exact raw packs and does not substitute committed data',{skip:!process.env.PF2EDM_FULL_SOURCE_DATABASE_DIR},()=>{
 const dir=fs.realpathSync(process.env.PF2EDM_FULL_SOURCE_DATABASE_DIR);
 assert.notEqual(dir,fs.realpathSync(output));
 const manifest=parse(fs.readFileSync(path.join(archive,'manifest.json')));
 const index=parse(fs.readFileSync(path.join(dir,'index.json')));
 assert.equal(index.revision,manifest.revision);
 assert.deepEqual(Object.keys(index.databases).sort(),[...fullPacks].sort());
 assert.equal(Object.keys(index.databases).length,27);
 const expectedFiles=new Set(['index.json']);
 for(const [pack,entry] of Object.entries(index.databases)){
  const expected=independentArchivePack(pack,manifest);
  for(const file of verifyIndexedPack(pack,entry,manifest.revision,f=>parse(fs.readFileSync(path.join(dir,f))),expected))expectedFiles.add(file);
 }
 assert.deepEqual(fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort(),[...expectedFiles].sort());
});
test('offline actor export reconstructs the actual published actor pack independently',{skip:!process.env.PF2EDM_ACTOR_REVIEW_DATABASE_DIR},()=>{
 const dir=fs.realpathSync(process.env.PF2EDM_ACTOR_REVIEW_DATABASE_DIR);
 assert.notEqual(dir,fs.realpathSync(output));
 const manifest=parse(fs.readFileSync(path.join(archive,'manifest.json')));
 const index=parse(fs.readFileSync(path.join(dir,'index.json')));
 assert.equal(index.revision,manifest.revision);
 const pack='abomination-vaults-bestiary',entry=index.packs[pack];
 assert.ok(entry,'Missing actual actor pack');
 const actorTypes=new Set(['npc','hazard','vehicle','character','familiar','army','loot']);
 const roots=[...independentArchivePack(pack,manifest).values()].filter(r=>actorTypes.has(r.type)||Array.isArray(r.items));
 const actors=[],items=[],seen=new Set();
 assert.ok(roots.length>0&&entry.embedded>0);
 for(const loc of entry.files){
  assert.equal(path.basename(loc.file),loc.file);
  assert.ok(!seen.has(loc.file));seen.add(loc.file);
  const shard=parse(fs.readFileSync(path.join(dir,loc.file)));
  assert.equal(shard.revision,manifest.revision);
  assert.equal(shard.pack,pack);
  assert.equal(shard.kind,loc.kind);
  assert.ok(['actors','embedded'].includes(loc.kind));
  const rows=Object.entries(shard.records);
  assert.ok(rows.length>0&&rows.length<=200);
  assert.equal(rows.length,loc.count);
  assert.equal(rows[0][0],loc.firstId);
  assert.equal(rows.at(-1)[0],loc.lastId);
  (loc.kind==='actors'?actors:items).push(...rows);
 }
 assert.equal(actors.length,entry.actors);
 assert.equal(items.length,entry.embedded);
 verifyActorProjection(roots,{actors,items});
});
test('full fidelity workflow requires both separate review directories',()=>{
 if(process.env.PF2EDM_REQUIRE_SOURCE_REVIEW==='1'){
  assert.ok(process.env.PF2EDM_FULL_SOURCE_DATABASE_DIR);
  assert.ok(process.env.PF2EDM_ACTOR_REVIEW_DATABASE_DIR);
  assert.notEqual(fs.realpathSync(process.env.PF2EDM_FULL_SOURCE_DATABASE_DIR),fs.realpathSync(process.env.PF2EDM_ACTOR_REVIEW_DATABASE_DIR));
 }
});
