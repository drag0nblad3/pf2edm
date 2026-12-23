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

// Domain spells come from Foundry's Domains journal. The feats that give one
// offer only the character's deity's domains, and an advanced spell only for a
// domain whose initial spell the character has.
{
 const {DOMAIN_INITIAL_SPELLS,DOMAIN_ADVANCED_SPELLS}=await import('../src/lib/rules/progression/domainSpells');
 const {advancementParameterOptions,validateAdvancementParameter,applyAdvancementParameter}=await import('../src/lib/advancementFeatParameters');
 const {championDevotionStatistic}=await import('../src/lib/rules/progression/champion');
 const {lookupCompendiumFeat,lookupCompendiumSpell}=await import('../src/lib/pf2eRulesCompendium');
 const {classifyImportedFeat,resolveSpellEntry}=await import('../src/lib/pf2eCompendium');
 const {default:inventory}=await import('../src/data/compendium/owned-rule-inventory.json');
 for(const d of inventory.deities)for(const domain of [...d.domains,...d.alternateDomains]){
  assert(DOMAIN_INITIAL_SPELLS[domain]&&DOMAIN_ADVANCED_SPELLS[domain],d.name+': '+domain);
 }
 for(const spell of [...Object.values(DOMAIN_INITIAL_SPELLS),...Object.values(DOMAIN_ADVANCED_SPELLS)])assert.equal(lookupCompendiumSpell(spell.name)?.sourceId,spell.sourceId,spell.name);
 assert.equal(DOMAIN_INITIAL_SPELLS.disorientation.name,'Clouded Focus');
 assert.equal(DOMAIN_INITIAL_SPELLS.secrecy.name,'Whispering Quiet');
 const champion=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',1),championDeity:{deityId:'deities:eErEiVmBqltYXFJ6',sanctification:'Holy' as const},selectedFeats:["Deity's Domain"],championDomain:'might'});
 const eighth={...champion,level:8},advanced=lookupCompendiumFeat("Advanced Deity's Domain")!;
 const label='Might: '+DOMAIN_ADVANCED_SPELLS.might.name;
 assert.deepEqual(advancementParameterOptions(eighth,advanced)?.options,[label],'only the domain already chosen');
 assert.deepEqual(advancementParameterOptions({...champion,level:7},advanced)?.options,[]);
 assert(!validateAdvancementParameter(eighth,advanced,'Zeal: '+DOMAIN_ADVANCED_SPELLS.zeal.name).ok);
 const record={...classifyImportedFeat(advanced.n,'Class',8,label),slot:'Class 8'};
 const grown=applyAdvancementParameter({...eighth,feats:[...eighth.feats,record]},advanced,record)!;
 assert.equal(grown.focusSpells.at(-1)!.publishedSpellSourceId,DOMAIN_ADVANCED_SPELLS.might.sourceId);
 assert.equal(grown.focusPointsMax,eighth.focusPointsMax+1);
 assert.equal(grown.focusPointsCurrent,eighth.focusPointsCurrent,'a new spell does not refill the pool');
 assert.equal(championDevotionStatistic('Champion',DOMAIN_ADVANCED_SPELLS.might.name,true,8,4)?.ability,'cha');
 assert.deepEqual(advancementParameterOptions(grown,advanced)?.options,[],'the same spell is not offered twice');
 // A cleric's further domains: the deity's own, then its alternates.
 const cleric={...champion,className:'Cleric',level:4,specials:['Deity: Iomedae'],focusSpells:[resolveSpellEntry('Athletic Rush',1,'divine',4,true)]};
 assert.deepEqual(advancementParameterOptions(cleric,lookupCompendiumFeat('Domain Initiate')!)?.options.map(o=>o.split(':')[0]),['Confidence','Truth','Zeal']);
 const iomedae=inventory.deities.find(d=>d.name==='Iomedae')!;
 assert.deepEqual(advancementParameterOptions(cleric,lookupCompendiumFeat('Expanded Domain Initiate')!)?.options.map(o=>o.split(':')[0].toLowerCase()),iomedae.alternateDomains);
 console.log('Domain feats offer the published initial and advanced spells of the deity.');
}
