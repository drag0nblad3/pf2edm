import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {packs} from '../scripts/build-source-databases.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.join(root,'data/pf2e-source'),output=path.join(root,'src/data/compendium/source-databases');
test('full source databases preserve every selected root, field and identity',()=>{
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

// CI regenerates databases before this suite, so reading the working tree
// alone cannot detect stale or missing checked-in projections.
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
 const generated=parse(fs.readFileSync(path.join(output,'index.json')));
 assert.equal(committed.revision,manifest.revision);
 assert.equal(generated.revision,manifest.revision);
 const tracked=new Set(execFileSync('git',['ls-tree','-r','--name-only','HEAD','--',databasePath],{
  cwd:root,encoding:'utf8'
 }).trim().split('\n').map(f=>path.basename(f)).filter(f=>f.endsWith('.json')));
 const expectedFiles=new Set(['index.json']);
 const missing=Object.keys(generated.databases).filter(pack=>!Object.hasOwn(committed.databases,pack)).sort();
 const extra=Object.keys(committed.databases).filter(pack=>!Object.hasOwn(generated.databases,pack)).sort();
 assert.deepEqual(extra,[],'Unexpected committed packs');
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
