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

import {rankedAncestryGrants,rankedAncestryInnateCasters} from '../src/lib/ancestryFeatMagic';
import {buildCastOptions,innateResourceKey} from '../src/lib/rules/spellcasting/castOptions';
for(const row of rankedAncestryGrants){
 const root={...classifyImportedFeat(row.feat,'Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(root.publishedFeatSourceId,row.sourceId);
 const [pool]=rankedAncestryInnateCasters([root],5,2,2);
 assert.ok(pool,row.feat);
 assert.equal(pool.tradition,row.tradition);
 assert.equal(pool.spellDC,19);
 assert.equal(pool.spells[0].publishedSpellSourceId,row.spellId);
 assert.equal(pool.spells[0].rank,1);
 assert.equal(pool.spells[0].innateUsesPerDay,1);
 assert.equal(rankedAncestryInnateCasters([root],4,2,2).length,0);
 assert.equal(rankedAncestryInnateCasters([{...root,publishedFeatSourceId:undefined}],5,2,2).length,0);
}
const android={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Android',heritageName:'Artisan Android',attachCompanion:false}),level:5};
const androidSlot=advancementFeatSlots(android.className,5)!.findIndex(s=>s.kind==='ancestry');
const targeting=acquireAdvancementFeat(android,{slotIndex:androidSlot,sourceId:'feats:ThqMksZRxNB18ivs'});
assert.ok(targeting.ok,targeting.ok?'':targeting.reason);
if(targeting.ok){
 const pc=targeting.character;
 const index=pc.spellcasters.findIndex(sc=>sc.name==='Advanced Targeting System (Innate)');
 assert.ok(index>=0);
 const spell=pc.spellcasters[index].spells[0];
 const key=innateResourceKey(index,spell.id);
 const option=buildCastOptions(pc).find(o=>o.key===key);
 assert.ok(option?.usable);
 assert.equal(option.remaining,1);
 const exhausted=buildCastOptions({...pc,daily:{...pc.daily,innateUsed:{[key]:1}}}).find(o=>o.key===key);
 assert.equal(exhausted?.remaining,0);
 assert.equal(exhausted?.usable,false);
}
console.log('Ranked ancestry innate acquisition and daily resource admission passed');

import {projectOwnedAncestryVision} from '../src/lib/ancestryFeatSlots';
const eye={...classifyImportedFeat('Nightvision Adaptation','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(projectOwnedAncestryVision('Android','Artisan Android',[eye],1,'normal'),'darkvision');
assert.equal(projectOwnedAncestryVision('Android','Artisan Android',[{...eye,publishedFeatSourceId:undefined,sourceLink:undefined}],1,'normal'),'normal');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[eye],1,'normal'),'normal');
const gloom={...classifyImportedFeat('Gloomseer','Ancestry',1),slot:'Ancestry Feat 1'};
const dark={...classifyImportedFeat('Darkseer','Ancestry',5),slot:'Ancestry Feat 5'};
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[gloom,dark],4,'normal'),'low-light');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[gloom,dark],5,'normal'),'darkvision');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[dark],5,'normal'),'normal');

for(const [feat,at7,at11] of [['Labyrinthine Echoes',2,2],['Fey Disguise',2,4]] as const){
 const root={...classifyImportedFeat(feat,'Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(rankedAncestryInnateCasters([root],7,2,2)[0]?.spells[0].rank,at7,feat);
 assert.equal(rankedAncestryInnateCasters([root],11,2,2)[0]?.spells[0].rank,at11,feat);
}
