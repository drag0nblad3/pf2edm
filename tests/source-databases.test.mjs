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
