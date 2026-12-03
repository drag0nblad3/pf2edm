// Check every selected runtime source against the pinned archive, including
// all rule siblings. Retain only verification counts, not compendium prose.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readProfile} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
export function verifyRuntimeCatalog(directory,catalog){
 assert.equal(catalog.schemaVersion,1);assert.equal(catalog.upstream,'foundryvtt/pf2e');
 assert.ok(Array.isArray(catalog.records)&&catalog.records.length>0);
 const expected=new Map(catalog.records.map(r=>[r.id,r]));
 assert.equal(expected.size,catalog.records.length);
 let count=0;
 const verified=readProfile(directory,translateRule,r=>{
   const target=expected.get(r.id);
   if(!target)return;
   const project=r=>({id:r.id,name:r.name,type:r.type,file:r.file,parentId:r.parentId??null,publication:r.publication,system:{actionType:r.system.actionType,rules:r.system.rules}});
   assert.deepEqual(project(target),project(r),'Source fidelity: '+r.id);
   if(Object.hasOwn(target.system,'ancestry'))assert.deepEqual(target.system.ancestry,r.system.ancestry,'Heritage ancestry fidelity: '+r.id);
   assert.equal(target.parentId,null);assert.ok(['ORC','OGL'].includes(target.publication.license));
   expected.delete(r.id);count++;
 });
 assert.equal(verified.revision,catalog.revision);assert.equal(expected.size,0,'Missing runtime catalog records');
 return {revision:verified.revision,verifiedRecords:count};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [directory,file]=process.argv.slice(2);
 if(!directory||!file)throw Error('Usage: node experiments/foundry-compat/runtime-catalog-fidelity.mjs <archive-dir> <catalog>');
 console.log(JSON.stringify(verifyRuntimeCatalog(directory,JSON.parse(readFileSync(file,'utf8')))));
}
