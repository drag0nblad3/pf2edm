import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {CHAMPION_DEITIES,CHAMPION_DEVOTION_SOURCES,selectedChampionDeity,championDeityOptions,selectedChampionDevotion,championDevotionSpell} from '../src/lib/rules/progression/championDeity';
import {builderLockedSkills,builderLockedSkillGrants,builderFreeSkillBudget} from '../src/lib/characterBuilderChoices';

assert(CHAMPION_DEITIES.length>200); // every pinned deity with catalogued favored weapons
const base=createRecommendedDraft('Champion',1);
const choice=(name:string)=>CHAMPION_DEITIES.find(d=>d.name===name)!;
assert.equal(selectedChampionDeity('Champion','Justice Cause',{deityId:choice('Iomedae').id,sanctification:'None'}),undefined);
assert.equal(selectedChampionDeity('Champion','Redemption Cause',{deityId:choice('Pharasma').id,sanctification:'None'}),undefined);
assert(championDeityOptions('Obedience Cause').some(d=>d.id===choice('Pharasma').id));
assert(championDeityOptions('Grandeur Cause').every(d=>d.sanctification.every(s=>s==='Holy')));
const shelyn={...base,championDeity:{deityId:choice('Shelyn').id,sanctification:'Holy' as const,skill:'performance' as const}};
assert.equal(selectedChampionDeity('Champion',shelyn.subclassName,{...shelyn.championDeity,skill:undefined}),undefined);
assert(builderLockedSkills(shelyn).has('performance'));
assert(!builderLockedSkills(shelyn).has('intimidation'));
const harm={...base,championDeity:{deityId:choice('Norgorber').id,sanctification:'None' as const},championDevotion:'Touch of the Void' as const};
assert.equal(selectedChampionDevotion({...harm,championDevotion:'Lay on Hands'}),undefined);
assert.equal(selectedChampionDevotion(harm),'Touch of the Void');
const shields={...base,championDevotion:'Shields of the Spirit' as const};
for(const d of [harm,shields,base]){
 const spell=championDevotionSpell(d,3)!;
 assert.equal(spell.publishedSpellSourceId,CHAMPION_DEVOTION_SOURCES[selectedChampionDevotion(d)!]);
 const sheet=buildCharacterSheetFromDraft({...d,level:3,selectedFeats:[],attachCompanion:false});
 assert.equal(sheet.focusPointsMax,1);
 assert.equal(sheet.focusSpells.filter(s=>s.isFocus).length,1);
 assert.equal(sheet.focusSpells[0].name,spell.name);
 assert.equal(sheet.sanctification,d.championDeity?.sanctification);
}
const grants=builderLockedSkillGrants(base);
assert.equal(builderFreeSkillBudget(base,0),2+grants.length-new Set(grants).size);
const duplicate={...base,championDeity:{deityId:choice('Iomedae').id,sanctification:'Holy' as const}};
assert(builderLockedSkillGrants(duplicate).includes('intimidation'));
console.log('Champion deity and devotion acquisition passed');

import './champion-equipment-features.cases';

// Deity's Domain: one of the deity's primary domains; its initial domain
// spell is a Charisma devotion spell and adds a Focus Point.
{
 const {championDomainOptions,championDomainSpell}=await import('../src/lib/rules/progression/championDeity');
 const {championDevotionStatistic}=await import('../src/lib/rules/progression/champion');
 const base={...createRecommendedDraft('Champion',1),championDeity:{deityId:'deities:eErEiVmBqltYXFJ6',sanctification:'Holy' as const}};
 assert.deepEqual(championDomainOptions(base).map(o=>o.domain),['confidence','might','truth','zeal']);
 const sheet=buildCharacterSheetFromDraft({...base,selectedFeats:["Deity's Domain"],championDomain:'might'});
 assert.deepEqual(sheet.focusSpells.map(s=>s.name),['Lay on Hands','Athletic Rush']);
 assert.equal(sheet.focusPointsMax,2);
 assert.equal(championDevotionStatistic('Champion','Athletic Rush',true,1,sheet.attributes.cha)?.ability,'cha');
 assert.equal(buildCharacterSheetFromDraft({...base,championDomain:'might'}).focusSpells.length,1,'requires the feat');
 assert.equal(championDomainSpell({...base,championDomain:'fire'},[{name:"Deity's Domain",category:'Class',level:1}],1),undefined,"only the deity's domains");
 console.log("Deity's Domain: deity domain choice grants a Charisma devotion spell and a Focus Point.");
}
