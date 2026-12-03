import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildRuntimeFeatRules} from '../scripts/build-runtime-feat-rules.mjs';
import {revision} from '../scripts/build-pf2e-bestiary.mjs';
test('runtime catalog generator preserves selected raw rules, licenses and source identity',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'runtime-feat-rules-'));
 try{
   fs.mkdirSync(path.join(root,'feats','general'),{recursive:true});
   const put=(id,name,rules,opts={})=>fs.writeFileSync(path.join(root,'feats','general',id+'.json'),JSON.stringify({_id:id,type:'feat',name,system:{publication:{license:'ORC',title:'Test',remaster:true},actionType:{value:'passive'},rules,...opts}}));
   put('b','Fleet',[{key:'FlatModifier',selector:'land-speed',value:5},{key:'GrantItem',uuid:'test'}]);
   put('a','Initiative',[{key:'FlatModifier',selector:['initiative','other'],value:2,predicate:[{not:'unmapped'}]}]);
   put('c','Other',[{key:'FlatModifier',selector:'ac',value:2}]);
   put('d','Active',[{key:'FlatModifier',selector:'initiative',value:4}],{actionType:{value:'action'}});
   put('e','Closed',[{key:'FlatModifier',selector:'initiative',value:4}],{publication:{license:'closed'}});
   const data=buildRuntimeFeatRules(root,revision);
   assert.deepEqual(data.records.map(r=>r.id),['feats:a','feats:b']);
   assert.equal(data.records[1].system.rules[1].key,'GrantItem');
   assert.deepEqual(data.records[0].system.rules[0].predicate,[{not:'unmapped'}]);
   assert.equal(data.records[0].file,'feats/general/a.json');
   assert.deepEqual(buildRuntimeFeatRules(root,revision),data);
   assert.throws(()=>buildRuntimeFeatRules(root,'wrong'));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
