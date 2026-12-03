import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildPriorityIndex,readPriorityIndex} from '../scripts/foundry-rules-priority.mjs';

const doc=(id,type,level,rules,items=[])=>({id,type,system:{...(level===null?{}:{level:{value:level}}),...(rules===undefined?{}:{rules})},items});
const rule=key=>({key});
const record=r=>({pack:'test',record:r});
test('separates repeated elements, distinct roots, embedded documents and level bands',()=>{
  const input=[
    record(doc('feat:a','feat',1,[rule('FlatModifier'),rule('FlatModifier'),rule('RollOption')],[doc('feat:a/item:b','effect',1,[rule('FlatModifier')])])),
    record(doc('feat:c','feat',5,[rule('FlatModifier')])),
    record(doc('feat:d','feat',6,[rule('FlatModifier')])),
    record(doc('feat:e','feat',null,[rule('RollOption')])),
    record(doc('spell:f','spell',3,[])),
    record(doc('spell:g','spell',4,undefined)),
    record(doc('npc:h','npc',-1,[rule('Resistance')])),
    record(doc('feat:i','feat',1,{key:'FlatModifier'})),
  ];
  const result=buildPriorityIndex(input,'fixture');
  assert.deepEqual(result.totals,{rootDocuments:8,documents:9,occurrences:8});
  assert.deepEqual(result.families.find(f=>f.key==='FlatModifier'),{key:'FlatModifier',occurrences:5,documents:4,roots:3,lowRoots:2,embeddedDocuments:1,soleFamilyRoots:2,lowSoleFamilyRoots:1});
  assert.equal(result.rows.find(r=>r.id==='feat:e').band,'unknown');
  assert.equal(result.rows.find(r=>r.id==='npc:h').band,'low');
  assert.equal(result.rows.find(r=>r.id==='spell:g').band,'other');
  assert.equal(result.rows.find(r=>r.id==='feat:i').malformedList,true);
  assert.equal(result.rows.find(r=>r.id==='feat:a/item:b').parentId,'feat:a');
  assert.equal(result.groups.filter(g=>g.withoutRules).reduce((n,g)=>n+g.withoutRules,0),2);
  assert.deepEqual(buildPriorityIndex([...input].reverse(),'fixture'),result);
  assert.throws(()=>buildPriorityIndex([...input,input[0]],'fixture'),/duplicate source identity/);
});

test('validates archive shard integrity and aggregate counts',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rules-priority-'));
  try{
    const raw=JSON.stringify(doc('feat:a','feat',1,[rule('FlatModifier')]))+'\n';
    const manifest={schemaVersion:1,revision:'fixture',totals:{rootDocuments:1,documents:1,ruleElements:1},ruleKeys:{FlatModifier:1},packs:[{pack:'feats',rootDocuments:1,source:{files:[{file:'one.jsonl',records:1,sha256:createHash('sha256').update(raw).digest('hex')}]}}]};
    fs.writeFileSync(path.join(dir,'one.jsonl'),raw);
    fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));
    assert.equal(readPriorityIndex(dir).families[0].lowRoots,1);
    fs.appendFileSync(path.join(dir,'one.jsonl'),' ');
    assert.throws(()=>readPriorityIndex(dir),/checksum mismatch/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('checked-in pinned archive produces a complete reproducible opportunity census',()=>{
  const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  const result=readPriorityIndex(dir);
  assert.equal(result.revision,manifest.revision);
  assert.equal(result.rows.length,manifest.totals.documents);
  assert.equal(result.families.reduce((n,f)=>n+f.occurrences,0),manifest.totals.ruleElements);
  assert.ok(result.families.every(f=>f.lowRoots<=f.roots&&f.roots+f.embeddedDocuments===f.documents));
  assert.ok(result.families.some(f=>f.key==='FlatModifier'&&f.lowRoots>0));
});
