import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {ancestryTrainingPlan} from '../src/lib/ancestryFeatEffects';
import type {SkillKey} from '../src/types/pf2e';
for(const [name,...skills] of [["Fascinated by Society","society"],["Knowledge of the Realm Before","nature","stealth"],["Nagaji Lore","crafting","occultism"],["Folk Healer","medicine","occultism"],["Traveler's Counsel","diplomacy"],["Progenitor Lore","deception","occultism"],["Lizardfolk Lore","survival"]] as const){
 const root={...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'};
 const keys:readonly SkillKey[]=skills;
 assert.ok(keys.every(k=>ancestryTrainingPlan([],[],[root]).locked.has(k)),name);
 assert.equal(ancestryTrainingPlan(keys,[],[root,root]).replacements,keys.length,name);
 assert.equal(ancestryTrainingPlan([],[],[{...root,publishedFeatSourceId:undefined,sourceLink:undefined}]).locked.size,0,name);
}
