import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildCompleteArchive} from '../scripts/build-complete-rule-archive.mjs';
import {verifyCompleteArchive} from '../scripts/verify-complete-rule-archive.mjs';
import {revision} from '../scripts/build-pf2e-bestiary.mjs';
test('complete archive preserves raw documents, embedded items, real UUIDs and excludes restricted sources',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'complete-rules-'));
 try{
  const packs=path.join(root,'packs'),out=path.join(root,'archive');
  for(const p of ['feats','creatures','conditions'])fs.mkdirSync(path.join(packs,p),{recursive:true});
  const pub={license:'ORC',title:'Test',remaster:true};
  const put=(pack,name,d)=>fs.writeFileSync(path.join(packs,pack,name+'.json'),JSON.stringify(d));
  put('feats','one',{_id:'one',name:'Grant',type:'feat',system:{publication:pub,actionType:{value:'passive'},level:{value:1},rules:[{key:'GrantItem',uuid:'Compendium.pf2e.conditionitems.Item.cond'},{key:'FlatModifier',selector:'initiative',value:2},{key:'Unknown',value:{brackets:[{start:0,value:false}]}}]}});
  put('feats','restricted',{_id:'closed',name:'Closed',type:'feat',system:{publication:{license:'closed'},rules:[]}});
  put('conditions','cond',{_id:'cond',name:'Condition',type:'condition',system:{publication:pub,rules:[]}});
  put('creatures','npc',{_id:'npc',type:'npc',name:'Creature',system:{details:{publication:pub,level:{value:2}},abilities:{int:{mod:-2}}},items:[{_id:'attack',type:'melee',name:'Attack',system:{rules:[{key:'Unknown',ignored:true}]}}]});
  const manifest={id:'pf2e',packs:[{name:'feats-srd',path:'packs/feats',type:'Item'},{name:'conditionitems',path:'packs/conditions',type:'Item'},{name:'creatures',path:'packs/creatures',type:'Actor'},{name:'macros',path:'packs/macros',type:'Macro'}]};
  const summary=buildCompleteArchive(packs,manifest,out,revision);
  assert.deepEqual(summary.totals,{packs:3,rootDocuments:3,documents:4,ruleElements:4,exclusions:1});
  assert.equal(summary.grants.counts.resolvedSource,1);
  assert.equal(summary.statuses['translation-candidate'],1);
  assert.equal(summary.statuses.disabled,1);
  assert.equal(summary.excludedPacks.length,1);
  assert.deepEqual(verifyCompleteArchive(out),summary.totals);
  const featFile=summary.packs.find(p=>p.pack==='feats').source.files[0].file;
  const raw=JSON.parse(fs.readFileSync(path.join(out,featFile),'utf8'));
  assert.equal(raw.system.rules[2].value.brackets[0].value,false);
  fs.appendFileSync(path.join(out,featFile),' ');
  assert.throws(()=>verifyCompleteArchive(out),/checksum/);
  assert.throws(()=>buildCompleteArchive(packs,manifest,path.join(root,'other'),'wrong'));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
