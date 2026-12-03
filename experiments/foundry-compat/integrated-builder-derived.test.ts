import assert from 'node:assert/strict';
import type {ImportedFeat} from '../../src/types/pf2e';
import {resolveFreshBuilderDerived,cannyAcumenChoices} from '../../src/lib/rules/imports/foundryBuilderDerived';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../../src/lib/pf2eBuilderData';
const feat=(name:string,extra:Partial<ImportedFeat>={}):ImportedFeat=>({id:name,name,category:'General',level:1,summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:'Pathfinder Player Core',...extra});
const tough=feat('Toughness'),canny=feat('Canny Acumen');
let cases=0;
for(let level=1;level<=20;level++)for(const choice of cannyAcumenChoices)for(const rank of [0,2,4,6,8] as const){
 const bases={hp:10+8*level,ranks:{perception:rank,fortitude:rank,reflex:rank,will:rank}};
 const result=resolveFreshBuilderDerived(bases,[tough,tough,canny,canny],level,choice,'translated');
 assert.equal(result.hp,bases.hp+level);assert.equal(result.hpTranslated,true);
 assert.equal(result.cannyApplied,true,JSON.stringify(result.issues));
 for(const k of cannyAcumenChoices)assert.equal(result.ranks[k],k===choice?Math.max(rank,level>=17?6:4):rank);
 assert.equal(bases.ranks[choice],rank);
 const native=resolveFreshBuilderDerived(bases,[tough,canny],level,choice,'native');
 assert.equal(native.hp,result.hp);assert.deepEqual(native.ranks,bases.ranks);
 cases++;
}
const base={hp:20,ranks:{perception:2,fortitude:2,reflex:2,will:2} as const};
assert.equal(resolveFreshBuilderDerived(base,[canny],1,undefined,'translated').cannyApplied,false);
assert.equal(resolveFreshBuilderDerived(base,[feat('Canny Acumen',{sourceBook:'Homebrew'})],1,'perception','translated').cannyApplied,false);
assert.equal(resolveFreshBuilderDerived(base,[feat('Canny Acumen',{ruleStatus:'custom'})],1,'perception','translated').cannyApplied,false);
assert.deepEqual(resolveFreshBuilderDerived(base,[],1,'perception','translated').ranks,base.ranks);
// Real character builder, no imported sheet or post-build rank mutation.
let builderCases=0;
for(const level of [3,5,16,17,20])for(const choice of cannyAcumenChoices){
 const draft={...createRecommendedDraft('Wizard',level),selectedFeats:['Toughness','Canny Acumen'],cannyAcumenChoice:choice};
 const native=buildCharacterSheetFromDraft(draft,'native'),pilot=buildCharacterSheetFromDraft(draft,'translated');
 const none=buildCharacterSheetFromDraft({...draft,selectedFeats:[]},'translated');
 assert.equal(pilot.maxHp,native.maxHp);assert.equal(pilot.maxHp-none.maxHp,level);
 const applied=pilot.feats.find(f=>f.name.toLowerCase()==='canny acumen');
 assert.equal(applied?.extra,choice,JSON.stringify({level,choice,feat:applied}));
 for(const key of cannyAcumenChoices){
   const a=key==='perception'?native.perception:native.saves[key];
   const b=key==='perception'?pilot.perception:pilot.saves[key];
   const attribute=key==='fortitude'?'con':key==='reflex'?'dex':'wis';
   const rank=a-native.attributes[attribute]-level;
   assert.equal(b,a+(key===choice?Math.max(0,(level>=17?6:4)-rank):0),JSON.stringify({level,choice,key,a,b,rank}));
 }
 const removed=buildCharacterSheetFromDraft({...draft,selectedFeats:['Toughness']},'translated');
 assert.deepEqual(removed.saves,native.saves);assert.equal(removed.perception,native.perception);
 builderCases++;
}
console.log(JSON.stringify({scope:'fresh builder HP, selected proficiency, class progression and no double counting',cases,builderCases}));
