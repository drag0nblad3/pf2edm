import test from 'node:test';
import assert from 'node:assert/strict';
import {dialogueMinutes,hotspotMinutes} from '../src/lib/campaigns/explorationTime';
import {classifyImportedFeat as classifyTimingFeat} from '../src/lib/pf2eCompendium';
import type {CharacterSheet as TimingCharacter,ExplorationHotspot as TimingHotspot} from '../src/types/pf2e';
test('owned skill feats reduce authored activity clock costs only in their action context',()=>{
 const actor={id:'social',level:3,skills:{diplomacy:{profRank:2,modifier:7},intimidation:{profRank:2,modifier:7}},feats:[classifyTimingFeat('Hobnobber','Skill',1),classifyTimingFeat('Quick Coercion','Skill',1)]} as unknown as TimingCharacter;
 const gather={checkAction:'gather-information',skill:'diplomacy'} as const;
 const coerce={checkAction:'coerce',skill:'intimidation'} as const;
 assert.equal(dialogueMinutes(gather),120);
 assert.equal(dialogueMinutes(gather,actor),60);
 assert.equal(dialogueMinutes({...gather,timeMinutes:30},actor),15);
 assert.equal(hotspotMinutes({...gather,label:'Find rumors'} as TimingHotspot,actor),60);
 assert.equal(dialogueMinutes(coerce),1);
 assert.equal(dialogueMinutes(coerce,actor),.1);
 assert.equal(dialogueMinutes({...coerce,checkAction:'request'},actor),.5);
 assert.equal(dialogueMinutes(gather,{...actor,feats:[]}),120);
 assert.equal(dialogueMinutes(gather,{...actor,skills:{...actor.skills,diplomacy:{profRank:0,modifier:1}}}),120);
});

// Fresh wilderness ingredients contribute only to owned, rolled Nature treatment.
import {naturalMedicineIngredientDelta} from '../src/lib/rules/exploration/medicineFeats';
import {classifyImportedFeat as naturalMedicineFeat} from '../src/lib/pf2eCompendium';
import type {CharacterSheet as NaturalMedicineSheet} from '../src/types/pf2e';
const herbalist={level:1,feats:[naturalMedicineFeat('Natural Medicine','Skill',1)]} as NaturalMedicineSheet;
assert.equal(naturalMedicineIngredientDelta(herbalist,2,'nature',true,[]),2);
assert.equal(naturalMedicineIngredientDelta(herbalist,2,'nature',false,[]),0);
assert.equal(naturalMedicineIngredientDelta(herbalist,2,'nature-assurance',true,[]),0);
assert.equal(naturalMedicineIngredientDelta(herbalist,2,'normal',true,[]),0);
assert.equal(naturalMedicineIngredientDelta({...herbalist,feats:[]},2,'nature',true,[]),0);
assert.equal(naturalMedicineIngredientDelta(herbalist,2,'nature',true,[{source:'other',type:'circumstance',value:1}]),1);
assert.equal(naturalMedicineIngredientDelta(herbalist,2,'nature',true,[{source:'other',type:'circumstance',value:3}]),0);
