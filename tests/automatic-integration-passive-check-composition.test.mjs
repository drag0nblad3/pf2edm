import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {checkBinding,checkTraitDomain} from '../scripts/foundry-passive-check-review.mjs';
import {effectTraitScope} from '../src/lib/rules/imports/effectTraitScope';
import {evaluateRuntimePredicate,projectOwnedModifiers} from '../src/lib/rules/core/runtimeOwnership';
import {inheritedEffectSaveModifiers,inheritedEffectSaveDegree,inheritedActionCheckDegree} from '../src/lib/rules/imports/inheritedCheckEffects';
import {applyDegreeAdjustments} from '../src/lib/rules/resolution/checks';
const {composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(dir);
const raw=new Map(readPack(dir,archive,'feats').map(r=>[r.id,r]));
const degrees=['criticalFailure','failure','success','criticalSuccess'];
const saves=['fortitude','reflex','will'];
const knownSave=new Set(['1RygexXEjCKuR3Ps','AogIo1gHLdz7DyHx','CWt2iIVRra0K3vT7','arR15QoJH3xokw12','eEVZ19G2BAnHQZpa','g3oJlWGHc74qX2z5','gJDTS7eeIxZws5Lr','ojykhaQkT8IU7ouc','aJUXbe9HJVvv0Mxa'].map(id=>'feats:'+id));
const knownAction=new Set(['feats:cT18roxM5P5MWDRT','feats:eSP2938INGUG9b3w']);
const truth=(p,active)=>typeof p==='string'?active.includes(p):p.and?p.and.every(x=>truth(x,active)):p.or.some(x=>truth(x,active));
const selectorMatch=(r,selector,save)=>[r.selector].flat().some(s=>s===selector||save&&s==='saving-throw'||!save&&(s==='check'||s==='skill-check'&&selector!=='attack'||s==='attack-roll'&&selector==='attack'));
let cases=0,parity=0,unknown=0,notes=0;
const traits=[[],...checkTraitDomain.map(t=>[t]),checkTraitDomain];
for(const n of c.nodes){
 const r=raw.get(n.id),owner='fixture:'+n.id;
 const source={id:n.id,kind:'feat',name:n.name,origin:'foundryvtt/pf2e@'+c.revision+':'+r.file,edition:r.publication.remaster?'remaster':'legacy'};
 const acquisition={ownerId:owner,documentId:n.id,instanceId:'fixture',kind:'intrinsic',activation:'active'};
 const feat={id:'feat-fixture',publishedFeatSourceId:n.id,name:n.name,sourceBook:r.publication.title,level:n.level,actions:'passive'};
 const actor={id:owner,feats:[feat]};
 const ops=n.operations.filter(o=>o.scope==='effect-save'||o.scope==='action-degree');
 for(const o of ops){
  const row=r.system.rules[Number(o.id.split(':').at(-1))];assert.ok(checkBinding(row));
  const save=o.scope==='effect-save';
  const selectors=save?saves:[...new Set(o.selectors??[])];
  for(const selector of selectors)for(const active of (save?traits:[['action:aid'],['action:escape']])){
   const sourceOptions=save?active.flatMap(t=>[t,'item:trait:'+t]):active;
   const scopeOptions=save?effectTraitScope(active,checkTraitDomain):{activeOptions:active,options:new Map([['action:aid','action:aid'],['action:escape','action:escape']])};
   const scope={context:{actorId:owner,targetIds:[],source,actionId:'fixture:check',traits:{},options:scopeOptions.activeOptions,facts:{},roll:{id:'fixture',kind:save?'save':selector==='attack'?'attack':'skill',selector,subjectId:owner}},selectors:[selector],knownOptions:[...new Set(scopeOptions.options.values())],completeTraits:[]};
   const wanted=selectorMatch(row,selector,save)&&(row.predicate??[]).every(p=>truth(p,sourceOptions));
   if(o.kind==='modifier'){
    const owned=o.handoffs.filter(h=>h.modifier.selector===selector).map(h=>({occurrence:h.occurrence,modifier:h.modifier,acquisition,ownership:'disjoint'}));
    const projected=projectOwnedModifiers(scope,owned);
    assert.deepEqual(projected.issues,[]);assert.deepEqual(projected.candidates.map(m=>[m.type,m.value]),wanted?[[row.type??'untyped',row.value]]:[]);
    if(owned.length){const incomplete=projectOwnedModifiers({...scope,knownOptions:[],context:{...scope.context,options:[]}},owned);assert.ok(incomplete.issues.length);unknown++;}
    if(knownSave.has(n.id)&&n.operations.filter(x=>x.scope==='effect-save'&&x.kind==='modifier').length===1){
     const native=inheritedEffectSaveModifiers(actor,selector,active);
     assert.deepEqual(native.issues,[]);assert.deepEqual(native.candidates.filter(m=>m.applicable!==false).map(m=>[m.type,m.value]),projected.candidates.map(m=>[m.type,m.value]));parity++;
    }
   }else{
    const bound=evaluateRuntimePredicate(o.predicate,scope);assert.equal(bound,(row.predicate??[]).every(p=>truth(p,sourceOptions)));
    assert.equal(evaluateRuntimePredicate(o.predicate,{...scope,knownOptions:[],context:{...scope.context,options:[]}}),undefined);unknown++;
    if(o.kind==='degree'){
     for(const initial of degrees){
      const adjustments=wanted&&o.selectors.includes(selector)?o.adjustments.filter(a=>a.from===initial).map(a=>({...a,source:o.id})):[];
      const result=applyDegreeAdjustments(initial,adjustments);
      const expected=wanted&&Object.hasOwn(row.adjustment,initial)?degrees[Math.min(3,degrees.indexOf(initial)+1)]:initial;
      assert.equal(result.degree,expected);cases++;
      // Compare individual roots only where every native degree occurrence
      // on this selector is represented by this one operation.
      const relevant=r.system.rules.filter(q=>q.key==='AdjustDegreeOfSuccess'&&selectorMatch(q,selector,save));
      if(relevant.length===1&&(save?knownSave.has(n.id):knownAction.has(n.id))){
       const native=save?inheritedEffectSaveDegree(actor,selector,initial,active):inheritedActionCheckDegree(actor,active[0].slice(7),selector,initial);
       assert.deepEqual(native.issues,[]);assert.equal(native.degree,result.degree);parity++;
      }
     }
    }else if(o.kind==='note'){assert.equal(o.text,row.text);notes++;}
   }
   cases++;
  }
 }
}
assert.ok(cases>0&&parity>0&&unknown>0&&notes>0);
assert.equal(checkBinding({key:'FlatModifier',selector:'saving-throw',value:1,predicate:['unknown']}),null);
assert.equal(checkBinding({key:'AdjustDegreeOfSuccess',selector:'saving-throw',predicate:[{not:'emotion'}],adjustment:{success:'one-degree-better'}}),null);
assert.equal(checkBinding({key:'FlatModifier',selector:'saving-throw',value:1}),null);
console.log(JSON.stringify({checkFixtureCases:cases,nativeParityCases:parity,unknownContextRejections:unknown,opaqueNoteCases:notes,readinessPromotion:false}));
