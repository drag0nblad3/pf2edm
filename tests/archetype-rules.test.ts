import assert from 'node:assert/strict';
import { auditArchetypeSlots } from '../src/lib/archetypeFeatSlots';
import { auditDraftArchetypes, buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { checkFeatEligibility, type CharacterFilterContext } from '../src/lib/rulesFilter';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';

const context=(level:number):CharacterFilterContext=>({level,className:'Fighter',ancestry:'Human',heritage:'Versatile Human',
  owned:new Set(),skills:{},lores:[],attributes:{str:4,dex:4,con:4,int:4,wis:4,cha:4},hasFocusPool:false,hasSpellSlots:false});
const draft={className:'Fighter',subclassName:'',ancestryName:'Human',level:2,selectedFeats:[] as string[],freeArchetypeFeats:[] as string[]};
assert.ok(lookupCompendiumFeat('Wizard Dedication'));
assert.ok(lookupCompendiumFeat('Rogue Dedication'));
const pick=auditArchetypeSlots({...draft,freeArchetypeFeats:['Wizard Dedication']},context);
assert.equal(pick.accepted.length,1);
assert.equal(pick.accepted[0].level,2);
assert.equal(auditArchetypeSlots({...draft,freeArchetypeFeats:['Fighter Dedication']},context).accepted.length,0);
assert.equal(auditArchetypeSlots({...draft,level:1,freeArchetypeFeats:['Wizard Dedication']},context).accepted.length,0);
assert.equal(auditArchetypeSlots({...draft,freeArchetypeFeats:['Fleet']},context).accepted.length,0);
assert.equal(auditArchetypeSlots({...draft,selectedFeats:['Wizard Dedication'],freeArchetypeFeats:['Rogue Dedication']},context).blocked.length,1);
assert.equal(auditArchetypeSlots({...draft,selectedFeats:['Wizard Dedication'],freeArchetypeFeats:['Wizard Dedication']},context).blocked.length,1);
assert.equal(auditArchetypeSlots({...draft,level:4,freeArchetypeFeats:['Wizard Dedication','Rogue Dedication']},context).blocked.length,1);
const fixture={...lookupCompendiumFeat('Wizard Dedication')!,pre:'Intelligence +2, Dexterity +2'};
assert.equal(checkFeatEligibility(fixture,{...context(2),attributes:{int:2,dex:1}}).status,'blocked');
assert.equal(checkFeatEligibility(fixture,{...context(2),attributes:{int:2,dex:2}}).status,'ok');
const native={...createRecommendedDraft('Fighter',2),selectedFeats:[],freeArchetypeFeats:['Fighter Dedication']};
assert.equal(auditDraftArchetypes(native).blocked.length,1);
assert.ok(!buildCharacterSheetFromDraft(native).feats.some(f=>f.name==='Fighter Dedication'));
console.log('Archetype native acquisition regressions passed.');
