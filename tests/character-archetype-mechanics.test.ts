import {buildCharacterSheetFromDraft,createRecommendedDraft,type CharacterBuilderDraft} from '../src/lib/pf2eBuilderData';
import {runArchetypeWeaponLoreCases} from './archetype-weapon-lore.cases';
import {runArchetypeAdvancementActions} from './archetype-advancement-actions.cases';
import {runMedicAcquisitionCases} from './medic-acquisition.cases';
import {runArchetypeLevelFourExistingCases} from './archetype-level4-existing.cases';

const build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>)=>buildCharacterSheetFromDraft({
 ...createRecommendedDraft(cls,level),selectedFeats:[],freeArchetypeFeats:[],...patch,
});
runArchetypeWeaponLoreCases(build);
runArchetypeAdvancementActions(build('Fighter',2,{}),build('Wizard',2,{}));
runMedicAcquisitionCases(build('Fighter',2,{trainedSkills:['medicine']}));
runArchetypeLevelFourExistingCases(build);
console.log('Native archetype acquisition, Lore and weapon behavior passed');

import assert from 'node:assert/strict';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {featArchetype} from '../src/lib/compendium/featFiltering';
import {ONE_SHOT,TEN_PACES,ownsGunslingerInitialDeed} from '../src/lib/rules/integration/gunslingerInitiativeDeeds';

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
assert.equal(featArchetype(lookupCompendiumFeat('Advanced Shooting')!),'Gunslinger');
assert.equal(featArchetype(lookupCompendiumFeat('Incredible Mount')!),'Cavalier');
const root=classifyImportedFeat('Gunslinger Dedication','Archetype',2,'Way: Way of the Sniper');
const ready=classifyImportedFeat("Slinger's Readiness",'Archetype',6);
const owner={id:'owner',side:'pc',level:6,feats:[root,ready]};
assert.ok(ownsGunslingerInitialDeed(owner,ONE_SHOT));
assert.ok(!ownsGunslingerInitialDeed(owner,TEN_PACES));
assert.ok(!ownsGunslingerInitialDeed({...owner,feats:[root]},ONE_SHOT));
const fixture=build('Wizard',2,{trainedSkills:['occultism']});
const slotIndex=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype');
const sourceId='feats:yWawboNWFoJMVl0g';
const grant=acquireAdvancementFeat(fixture,{slotIndex,sourceId,extra:'I worship Pharasma'},true);
assert.ok(grant.ok,JSON.stringify(grant.ok?'':grant.reason));
assert.ok(grant.character.spellcasters.some(c=>c.ability==='wis'&&c.spells.some(s=>s.publishedSpellSourceId==='spells:kcelf6IHl3L9VXXg')));
assert.ok(!acquireAdvancementFeat(fixture,{slotIndex,sourceId},true).ok);
