import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const archive=new URL('../data/pf2e-source/',import.meta.url);
const runtime=new URL('../src/data/compendium/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',archive),'utf8'));
const names=['runtime-feat-rules','runtime-contextual-feat-rules','runtime-check-feat-rules','runtime-strike-feat-rules','runtime-strike-rider-rules'];
test('all reviewed runtime feat catalogs preserve exact archived rule occurrences',()=>{
 const pack=manifest.packs.find(p=>p.pack==='feats');
 assert.ok(pack);
 const index=new Map();
 for(const entry of pack.source.files){
   const bytes=readFileSync(new URL(entry.file,archive));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.file);
   const records=bytes.toString('utf8').trim().split('\n').map(JSON.parse);
   assert.equal(records.length,entry.records,entry.file);
   for(const record of records){
     assert.ok(!index.has(record.id),'duplicate archived source '+record.id);
     index.set(record.id,record);
   }
 }
 assert.equal(index.size,pack.source.count);
 for(const name of names){
   const catalog=JSON.parse(readFileSync(new URL(name+'.json',runtime),'utf8'));
   assert.equal(catalog.schemaVersion,1,name);
   assert.equal(catalog.upstream,manifest.upstream,name);
   assert.equal(catalog.revision,manifest.revision,name);
   assert.ok(catalog.records.length>0,name);
   const seen=new Set();
   for(const record of catalog.records){
     assert.ok(!seen.has(record.id),'duplicate runtime source '+record.id);
     seen.add(record.id);
     const source=index.get(record.id);
     assert.ok(source,'unarchived runtime source '+record.id);
     for(const key of ['name','type','file','parentId','publication'])
       assert.deepEqual(record[key],source[key],record.id+':'+key);
     for(const key of ['actionType','rules'])
       assert.deepEqual(record.system[key],source.system[key],record.id+':system.'+key);
   }
 }
});
