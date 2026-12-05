import assert from 'node:assert/strict';
import { dedicationCantripProfile, dedicationCantripSelections, projectDedicationCantrips, dedicationPoolValid, DEDICATION_CANTRIP_PROFILES } from '../src/lib/dedicationSpellcasting';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { buildCastOptions, ensurePreparedSlots, preparesFromFullList } from '../src/lib/spellcasting';
import { applyPf2eLevelUp } from '../src/lib/campaigns/characterAdvancement';
import type { ArchetypePick } from '../src/lib/archetypeFeatSlots';
const pick=(name:string,verified=true):ArchetypePick=>({name,index:0,route:'free',level:2,label:'Free Archetype 2',verified});
const attrs={str:4,dex:2,con:2,int:2,wis:2,cha:2};
for(const name of Object.keys(DEDICATION_CANTRIP_PROFILES)){
 const p=dedicationCantripProfile(name);assert.ok(p,name);
 const selection=dedicationCantripSelections([pick(name)])[0];
 assert.ok(selection.options.length>=p.known,name);
 const choices={[selection.key]:selection.options.slice(0,p.known)};
 const [caster]=projectDedicationCantrips([pick(name)],choices,2,attrs,2);
 assert.ok(caster,name);assert.ok(dedicationPoolValid(caster),name);
 assert.equal(caster.attackBonus,6);assert.equal(caster.spellDC,16);
 assert.deepEqual(caster.slotsMax,{});
 assert.equal(buildCastOptions({level:2,spellcasters:[caster]}).length,p.prepared??p.known,name);
 assert.equal(projectDedicationCantrips([pick(name,false)],choices,2,attrs,2).length,0);
 assert.equal(projectDedicationCantrips([pick(name)],{[selection.key]:Array(p.known).fill(selection.options[0])},2,attrs,2).length,0);
 assert.equal(buildCastOptions({level:2,spellcasters:[{...caster,slotsMax:{1:1}}]}).length,0);
 if(p.prepared){
   assert.equal(ensurePreparedSlots({...caster,preparedCantrips:undefined}).preparedCantrips?.length,p.prepared);
   assert.equal(preparesFromFullList(caster,'Cleric'),!!p.fullList);
 }
}
const wizard=dedicationCantripSelections([pick('Wizard Dedication')])[0];
const draft={...createRecommendedDraft('Fighter',2),selectedFeats:[],freeBoostsLvl1:['str','dex','int','wis'] as const,ancestryFreeBoosts:['str','int'] as const,freeArchetypeFeats:['Wizard Dedication'],dedicationCantripChoices:{[wizard.key]:wizard.options.slice(0,4)}};
const pc=buildCharacterSheetFromDraft({...draft,freeBoostsLvl1:[...draft.freeBoostsLvl1],ancestryFreeBoosts:[...draft.ancestryFreeBoosts]});
assert.equal(pc.spellcasters.length,1);
const sc=pc.spellcasters[0];
assert.equal(sc.ability,'int');assert.equal(sc.preparedCantrips?.length,2);
const next=applyPf2eLevelUp(pc);
assert.equal(next.spellcasters[0].attackBonus,sc.attackBonus+1);
assert.deepEqual(next.spellcasters[0].slotsMax,{});
assert.equal(next.spellcasters[0].spells.length,4);
console.log('Dedication cantrip pools, preparation, casting and advancement passed.');
