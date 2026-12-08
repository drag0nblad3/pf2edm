import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newRestClock,wardMedicCapacity,canTreatWoundsTargets,logTreatWounds,treatWoundsImmunityMinutes} from '../src/lib/restTracking';
import {repairCheck,repairHpDelta,repairMinutes} from '../src/lib/rules/exploration/repairFeats';

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import type {CharacterSheet} from '../src/types/pf2e';
test('Trained-only Treat Wounds permission is separate from rank and healing tiers',()=>{
 const feat=classifyImportedFeat('Clever Improviser','Ancestry',5);
 const medic={id:'improviser',level:5,skills:{medicine:{profRank:0,modifier:2}},attributes:{wis:2},feats:[feat]} as unknown as CharacterSheet;
 const clock=newRestClock();
 assert.equal(feat.publishedFeatSourceId,'feats:KcbSxOPYC5CUqbZQ');
 assert.equal(wardMedicCapacity(medic),1);
 assert.equal(canTreatWoundsTargets(clock,medic,['a']),true);
 assert.equal(canTreatWoundsTargets(clock,medic,['a','b']),false);
 assert.equal(canTreatWoundsTargets(logTreatWounds(clock,'a','treated'),medic,['a']),false);
 assert.equal(treatWoundsImmunityMinutes(medic),60);
 assert.equal(explorationSkillModifier(medic,'medicine'),6);
 assert.equal(medic.skills.medicine.profRank,0);
 assert.equal(canTreatWoundsTargets(clock,{...medic,feats:[]},['a']),false);
});

import {skillActionCandidates} from '../src/lib/rules/exploration/skillActionAccess';
test('Recovery candidates and Repair use the same modifier and actual rank as the check',()=>{
 const skilled=classifyImportedFeat('Clever Improviser','Ancestry',5);
 const novice={id:'novice',level:5,skills:{medicine:{profRank:0,modifier:2},crafting:{profRank:0,modifier:2}},attributes:{wis:2,int:2},feats:[]} as unknown as CharacterSheet;
 const clever={...novice,id:'clever',feats:[skilled]};
 const trained={...novice,id:'trained',skills:{medicine:{profRank:2,modifier:5},crafting:{profRank:2,modifier:5}}} as CharacterSheet;
 assert.deepEqual(skillActionCandidates([novice,trained,clever],'medicine',2).map(c=>c.id),['clever','trained']);
 assert.deepEqual(skillActionCandidates([novice,trained,clever],'crafting',0).map(c=>c.id),['clever','trained','novice']);
 assert.deepEqual(repairCheck(clever,15,false,10),{total:16,degree:'success',rank:0});
 assert.deepEqual(repairCheck(novice,15,false,13),{total:15,degree:'success',rank:0});
 assert.equal(repairHpDelta(0,'success',5),5);
 assert.equal(repairHpDelta(0,'criticalSuccess',5),10);
 assert.equal(repairCheck(clever,15,true),undefined);
 assert.equal(repairMinutes(clever),10);
 assert.equal(repairCheck({...clever,skills:{} as CharacterSheet['skills']},15,false,20),undefined);
});
