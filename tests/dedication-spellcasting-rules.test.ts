import assert from 'node:assert/strict';
import { dedicationCantripProfile, dedicationCantripSelections, projectDedicationCantrips, dedicationPoolValid, DEDICATION_CANTRIP_PROFILES, SORCERER_ARCHETYPE_BLOODLINES } from '../src/lib/dedicationSpellcasting';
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
for(const name of ['Witch Dedication','Sorcerer Dedication']){
 const missing=dedicationCantripSelections([pick(name)])[0];
 assert.ok(missing,name);assert.equal(missing.complete,false);assert.deepEqual(missing.options,[]);
 assert.equal(dedicationCantripProfile(name),undefined);
 for(const origin of name==='Witch Dedication'?['arcane','divine','occult','primal']:Object.keys(SORCERER_ARCHETYPE_BLOODLINES)){
   const tradition=name==='Witch Dedication'?origin:SORCERER_ARCHETYPE_BLOODLINES[origin].tradition;
   const traditions={[missing.key]:origin};
   const selection=dedicationCantripSelections([pick(name)],{},traditions)[0];
   assert.equal(selection.profile.tradition,tradition);
   assert.ok(selection.options.length>=2);
   const choices={[selection.key]:selection.options.slice(0,2)};
   const [caster]=projectDedicationCantrips([pick(name)],choices,2,attrs,2,traditions);
   assert.ok(caster);assert.equal(caster.tradition,tradition);assert.ok(dedicationPoolValid(caster));
   assert.equal(caster.ability,name==='Witch Dedication'?'int':'cha');
   assert.equal(buildCastOptions({level:2,spellcasters:[caster]}).length,name==='Witch Dedication'?1:2);
   assert.equal(projectDedicationCantrips([pick(name)],choices,2,attrs,2).length,0);
   assert.equal(dedicationPoolValid({...caster,archetypeCantripPool:{...caster.archetypeCantripPool!,tradition:undefined}}),false);
   assert.equal(dedicationPoolValid({...caster,tradition:tradition==='arcane'?'divine':'arcane'}),false);
   if(name==='Witch Dedication')assert.equal(ensurePreparedSlots({...caster,preparedCantrips:undefined}).preparedCantrips?.length,1);
   else {
     assert.equal(caster.archetypeCantripPool?.bloodline,origin);
     assert.equal(dedicationPoolValid({...caster,archetypeCantripPool:{...caster.archetypeCantripPool!,bloodline:undefined}}),false);
     const gift=SORCERER_ARCHETYPE_BLOODLINES[origin].gift;
     assert.ok(selection.options.includes(gift),origin+' bloodline gift');
   }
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
const witchKey='witch dedication';
const witchTraditions={[witchKey]:'arcane' as const};
const witch=dedicationCantripSelections([pick('Witch Dedication')],{},witchTraditions)[0];
const witchDraft={...draft,freeBoostsLvl1:[...draft.freeBoostsLvl1],ancestryFreeBoosts:[...draft.ancestryFreeBoosts],freeArchetypeFeats:['Witch Dedication'],dedicationTraditionChoices:witchTraditions,dedicationCantripChoices:{[witch.key]:witch.options.slice(0,2)},attachCompanion:false};
const witchPc=buildCharacterSheetFromDraft(witchDraft);
assert.equal(witchPc.spellcasters[0]?.archetypeCantripPool?.dedication,'Witch Dedication');
assert.equal(witchPc.companions?.filter(c=>c.kind==='familiar').length,1);
assert.equal(witchPc.skills.arcana.profRank,2);
assert.equal(buildCharacterSheetFromDraft({...witchDraft,attachCompanion:true,companionKind:'familiar'}).companions?.filter(c=>c.kind==='familiar').length,1);
const magus=dedicationCantripSelections([pick('Magus Dedication')])[0];
const magusPc=buildCharacterSheetFromDraft({...witchDraft,freeArchetypeFeats:['Magus Dedication'],dedicationCantripChoices:{[magus.key]:magus.options.slice(0,4)}});
assert.equal(magusPc.spellcasters[0]?.archetypeCantripPool?.dedication,'Magus Dedication');
assert.equal(magusPc.skills.arcana.profRank,2);
assert.equal(magusPc.spellcasters[0]?.preparedCantrips?.length,2);
console.log('Dedication cantrip pools, preparation, casting and advancement passed.');
