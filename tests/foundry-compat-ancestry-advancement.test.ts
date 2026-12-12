import assert from 'node:assert/strict';
import {higherAncestryBonusGrants,higherAncestryBonusRecords} from '../src/lib/higherAncestryBonusGrants';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {heritageAthleticsDegree} from '../src/lib/ancestryHeritageRules';
import {canAttemptSkillAction} from '../src/lib/rules/exploration/skillActionAccess';
const roots=[...new Set(higherAncestryBonusGrants.map(r=>r.feat))];
for(const name of roots){
 const rows=higherAncestryBonusGrants.filter(r=>r.feat===name);
 const root={...classifyImportedFeat(name,'Ancestry',5),slot:'Advancement 5 ancestry'};
 assert.equal(root.publishedFeatSourceId,rows[0].sourceId);
 const children=higherAncestryBonusRecords([root],5,'');
 assert.deepEqual(children.map(f=>f.publishedFeatSourceId),rows.map(r=>r.grantId));
 assert.ok(children.every(f=>f.level===5&&f.slot===name+' grant'));
 assert.equal(higherAncestryBonusRecords([root],4,'').length,0);
 assert.equal(higherAncestryBonusRecords([{...root,level:1}],5,'').length,0);
 assert.equal(higherAncestryBonusRecords([{...root,publishedFeatSourceId:undefined}],5,'').length,0);
 assert.equal(higherAncestryBonusRecords([root,...children],5,'').length,0);
}
const gecko={...classifyImportedFeat("Gecko's Grip",'Ancestry',5),slot:'Advancement 5 ancestry'};
assert.equal(higherAncestryBonusRecords([gecko],5,'Cliffscale Lizardfolk').length,0);
const climber={side:'pc' as const,sourceCharacterId:'gecko',playerAncestry:'Lizardfolk',playerHeritage:'Wetlander Lizardfolk',level:5,feats:[gecko]};
assert.equal(heritageAthleticsDegree(climber,'climb','success'),'criticalSuccess');
assert.equal(heritageAthleticsDegree({...climber,level:4},'climb','success'),'success');
assert.equal(heritageAthleticsDegree({...climber,side:'enemy'},'climb','success'),'success');
assert.equal(heritageAthleticsDegree(climber,'swim','success'),'success');
const staged={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Versatile Human',attachCompanion:false}),level:5};
const index=advancementFeatSlots(staged.className,5)!.findIndex(s=>s.kind==='ancestry');
assert.ok(index>=0);
const result=acquireAdvancementFeat(staged,{slotIndex:index,sourceId:'feats:KcbSxOPYC5CUqbZQ'});
assert.ok(result.ok,result.ok?'':result.reason);
if(result.ok){
 const child=result.character.feats.find(f=>f.name==='Untrained Improvisation');
 assert.ok(child);
 assert.equal(child.level,5);
 assert.equal(child.slot,'Clever Improviser grant');
 assert.equal(result.character.feats.filter(f=>f.slot===result.record.slot).length,1);
 assert.equal(canAttemptSkillAction(result.character,0,2),true);
 assert.equal(canAttemptSkillAction(result.character,0,4),false);
}
console.log('Level-five ancestry child grants: acquisition level, exact ownership, duplicate suppression and normal advancement passed');
