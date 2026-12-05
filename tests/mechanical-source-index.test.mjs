import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {buildMechanicalSourceIndex,readIndexedSource} from '../scripts/build-mechanical-source-index.mjs';
test('stable indexed lookup preserves full nested source and byte offsets for non-ASCII records',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mechanical-index-'));
 try{
  const base=(id,sourceId,parentId)=>({id,sourceId,parentId,pack:'test',type:'action',license:'ORC',name:'Éclair',system:{rules:[{key:'GrantItem',uuid:'Compendium.pf2e.test.Item.Target',predicate:[{not:'x'}]}]}});
  const first=base('test:first','first',null),second=base('test:second','second',null);
  second.items=[base('test:second/item:child','child',second.id)];
  const bytes=Buffer.from([first,second].map(x=>JSON.stringify(x)+'\n').join(''));
  fs.writeFileSync(path.join(root,'test-001.jsonl'),bytes);
  const file={file:'test-001.jsonl',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),records:2};
  fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify({schemaVersion:1,upstream:'foundryvtt/pf2e',revision:'rev',totals:{rootDocuments:2,documents:3,ruleElements:3},packs:[{pack:'test',rootDocuments:2,documents:3,ruleElements:3,source:{count:2,files:[file]}}]}));
  const index=buildMechanicalSourceIndex(root);
  assert.equal(index.documents,3);
  assert.deepEqual(readIndexedSource(root,index,second.id),second);
  assert.deepEqual(readIndexedSource(root,index,second.items[0].id),second.items[0]);
  assert.equal(readIndexedSource(root,index,'missing'),null);
  fs.appendFileSync(path.join(root,file.file),' ');
  assert.throws(()=>readIndexedSource(root,index,first.id),/integrity/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
