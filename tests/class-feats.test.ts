import assert from 'node:assert/strict';
import { checkFeatEligibility, featKind, isRepeatableFeat, type CharacterFilterContext } from '../src/lib/rulesFilter';
import { listCompendiumFeats, lookupCompendiumFeat, type CompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';

const ctx: CharacterFilterContext = {
  level: 4, className: 'Fighter', ancestry: 'Human', heritage: 'Versatile Heritage',
  owned: new Set(['power attack']), skills: { athletics: 2, arcana: 4 },
  lores: [{name: 'shipbuilding lore', rank: 2}], attributes: {str: 4},
  hasFocusPool: false, hasSpellSlots: false,
};
const feat = (pre?: string, extra: Partial<CompendiumFeat> = {}): CompendiumFeat => ({
  n: 'Audit fixture', l: 2, c: 'class', a: 'p', t: ['fighter'], d: '', src: 'Test', rm: 1, pre, ...extra,
});
assert.equal(checkFeatEligibility(feat('trained in Athletics and Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics and Arcana'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('expert in Athletics or Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics or a special skill'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('trained in Building Lore'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('trained in Shipbuilding Lore'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('trained in Athletics, Arcana'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('Vicious Swing'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('Vicious Swing or unknown class feature'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat(undefined,{n:'Vicious Swing'}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{t:['rogue']}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{l:6}),ctx).status,'blocked');
assert.equal(isRepeatableFeat(feat(undefined,{d:'You may take this feat again.'})),true);

const draft = createRecommendedDraft('Fighter', 2);
const low = buildCharacterSheetFromDraft({...draft, selectedFeats: ['Slam Down', 'Nimble Dodge', 'Vicious Swing']});
assert.equal(low.feats.some(f=>f.name==='Slam Down'), false);
assert.equal(low.feats.some(f=>f.name==='Nimble Dodge'), false);
assert.equal(low.feats.some(f=>f.name==='Bravery'), false);
assert.equal(low.feats.find(f=>f.name==='Vicious Swing')?.level, lookupCompendiumFeat('Vicious Swing')?.l);
const high = buildCharacterSheetFromDraft({...draft, level:4, selectedFeats:['Slam Down']});
assert.equal(high.feats.find(f=>f.name==='Slam Down')?.level,4);
assert.equal(high.feats.find(f=>f.name==='Bravery')?.level,3);
assert.ok(high.feats.some(f=>f.category==='Skill'));

// Inventory declared automation, not proven behavior. Generic custom actions
// and passives need separate behavioral tests before they count as complete.
const counts: Record<string,{total:number,automated:number,resolved:number,custom:number}> = {};
for (const f of listCompendiumFeats(f => f.l <= 4 && featKind(f) === 'class')) {
  const entry = classifyImportedFeat(f.n,'Class',f.l);
  for (const t of f.t.filter(t => t === ctx.className.toLowerCase() || /^[a-z]+$/.test(t))) {
    if (!['alchemist','animist','barbarian','bard','champion','cleric','commander','druid','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','magus','monk','necromancer','oracle','psychic','ranger','rogue','runesmith','sorcerer','summoner','swashbuckler','thaumaturge','witch','wizard'].includes(t)) continue;
    const row = counts[t] ??= {total:0,automated:0,resolved:0,custom:0};
    row.total++; row[entry.ruleStatus]++;
  }
}
assert.ok(counts.fighter?.total > 0);
console.table(counts);
console.log('Class feat eligibility, classification and builder regressions passed.');

import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants } from '../src/lib/classFeatSlots';
const fighter = {...createRecommendedDraft('Fighter',4),selectedFeats:['Vicious Swing','Double Slice','Slam Down']};
assert.deepEqual(classFeatSlots(fighter).map(s=>s.level),[1,2,4]);
const allocation = auditClassFeatSlots(fighter);
assert.equal(allocation.used,3);
assert.equal(allocation.assigned.get(2)?.level,4);
assert.deepEqual(allocation.unmatched,[]);
assert.equal(auditClassFeatSlots({...fighter,level:1}).unmatched.length,2);
const casterDraft = createRecommendedDraft('Wizard',1);
assert.equal(classFeatSlots(casterDraft).length,0);
assert.equal(classFeatSlots({...casterDraft,subclassName:'School of Unified Magical Theory'}).length,1);
assert.equal(classFeatSlots({...casterDraft,ancestryName:'Human',selectedFeats:['Natural Ambition']}).length,1);
assert.equal(classFeatSlots(createRecommendedDraft('Barbarian',1)).length,2);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',1)).length,3);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',5)).length,6);
assert.deepEqual(subclassFeatGrants('Druid','Animal Order'),['Animal Companion']);
assert.deepEqual(subclassFeatGrants('Bard','Maestro Muse'),['Lingering Composition']);
const druid = buildCharacterSheetFromDraft({...createRecommendedDraft('Druid',1),selectedFeats:[]});
assert.equal(druid.feats.find(f=>f.name==='Animal Companion')?.slot,'Subclass grant');
const cleric = buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',1),subclassName:'Cloistered Cleric',selectedFeats:[]});
assert.ok(cleric.feats.some(f=>f.name==='Domain Initiate'));
assert.ok(!cleric.feats.some(f=>f.name==='Shield Block'));
assert.equal(isRepeatableFeat(feat(undefined,{d:'You can take this feat up to three times.'})),true);
console.log('Class feat slot and fixed subclass grant regressions passed.');

// Player Core 2 Investigator methodology grants do not consume the ordinary class slots.
const investigatorDraft=createRecommendedDraft('Investigator',3);
for(const [method,skill,grants] of [
 ['Empiricism','occultism',["That's Odd",'Expeditious Inspection']],
 ['Forensic Medicine','medicine',['Forensic Acumen','Battle Medicine']],
 ['Interrogation','diplomacy',['No Cause for Alarm','Pointed Question']],
 ['Alchemical Sciences','crafting',['Alchemical Crafting','Quick Tincture']],
] as const){
 const d={...investigatorDraft,subclassName:method,investigatorMethodologySkill:'occultism' as const,selectedFeats:[...grants],trainedSkills:[]};
 const sheet=buildCharacterSheetFromDraft(d);
 assert.ok(sheet.skills[skill].profRank>=2);
 assert.ok(sheet.skills.society.profRank>=2);
 for(const name of [...grants,'On the Case','Devise a Stratagem','Strategic Strike','Keen Recollection','Skillful Lessons'])assert.ok(sheet.feats.some(f=>f.name===name),method+': '+name);
 assert.equal(auditClassFeatSlots(d).used,0);
 assert.equal(classFeatSlots(d).length,2);
}
const earlyInvestigator=buildCharacterSheetFromDraft({...investigatorDraft,level:1,subclassName:'Interrogation',trainedSkills:[],selectedFeats:[]});
assert.ok(!earlyInvestigator.feats.some(f=>f.name==='Keen Recollection'||f.name==='Skillful Lessons'));
assert.equal(earlyInvestigator.skills.diplomacy.profRank,2);

import { styleBravado, swashbucklerStyle, swashbucklerStyleSkill, panacheAfterBravado, swashbucklerBravado, raisedShieldACBonus } from '../src/lib/playerRules';
const styleCases = [
 ['Braggart','intimidation',['demoralize'],undefined],
 ['Fencer','deception',['feint','create-diversion'],undefined],
 ['Gymnast','athletics',['grapple','reposition','shove','trip'],undefined],
 ['Wit','diplomacy',['bon-mot'],'Bon Mot'],
 ['Battledancer','performance',['perform'],'Fascinating Performance'],
 ['Rascal','thievery',['dirty-trick'],'Dirty Trick'],
] as const;
for(const [style,skill,actions,featName] of styleCases) {
 const draft={...createRecommendedDraft('Swashbuckler',1),subclassName:style,selectedFeats:[],trainedSkills:[]};
 const sheet=buildCharacterSheetFromDraft(draft);
 assert.equal(sheet.skills[skill].profRank,2);
 assert.equal(sheet.skills.acrobatics.profRank,2);
 assert.equal(swashbucklerStyle(style)?.skill,skill);
 assert.ok(styleBravado(style,'tumble'));
 for(const action of actions) assert.ok(styleBravado(style,action));
 assert.equal(styleBravado(style,'disarm'),false);
 if(featName) assert.equal(sheet.feats.find(f=>f.name===featName)?.slot,'Subclass grant');
 assert.ok(!sheet.feats.some(f=>f.name==='Opportune Riposte'));
 const level3=buildCharacterSheetFromDraft({...draft,level:3});
 for(const name of ['Opportune Riposte','Vivacious Speed','Stylish Tricks','Fortitude Expertise'])
   assert.equal(level3.feats.find(f=>f.name===name)?.level,3);
}
assert.deepEqual(swashbucklerStyleSkill('Fighter','Gymnast'),[]);
assert.equal(styleBravado('Braggart','feint'),false);
assert.equal(styleBravado('Gymnast Fencer','trip'),false);
assert.equal(styleBravado('Fencer','create diversion'),true);
const tempPanache=panacheAfterBravado([],'failure','swash');
assert.equal(tempPanache[0].expiresOnId,'swash');
assert.equal(tempPanache[0].durationRounds,2);
const fullPanache=panacheAfterBravado(tempPanache,'success','swash');
assert.equal(fullPanache[0].durationRounds,undefined);
assert.deepEqual(panacheAfterBravado(fullPanache,'failure','swash'),fullPanache);
assert.deepEqual(panacheAfterBravado([],'criticalFailure','swash'),[]);
console.log('Swashbuckler style acquisition and Bravado membership regressions passed.');

const swashActor={side:'pc' as const,className:'Swashbuckler',level:1,playerSubclass:'Fencer',playerSpecials:[],
 feats:[classifyImportedFeat('Disarming Flair','Class',1),classifyImportedFeat('Elegant Buckler','Class',1)],
 shield:{name:'Buckler',acBonus:1,hardness:3,maxHp:6,currentHp:6}};
assert.equal(swashbucklerBravado(swashActor,'disarm'),true);
assert.equal(swashbucklerBravado({...swashActor,feats:[]},'disarm'),false);
assert.equal(swashbucklerBravado({...swashActor,className:'Fighter'},'disarm'),false);
assert.equal(swashbucklerBravado({...swashActor,level:0},'disarm'),false);
assert.equal(swashbucklerBravado(swashActor,'feint'),true);
assert.equal(raisedShieldACBonus(swashActor),2);
assert.equal(raisedShieldACBonus({...swashActor,feats:[]}),1);
assert.equal(raisedShieldACBonus({...swashActor,className:'Fighter'}),1);
assert.equal(raisedShieldACBonus({...swashActor,shield:{...swashActor.shield,name:'Wooden Shield'}}),1);
assert.equal(raisedShieldACBonus({...swashActor,shield:undefined}),0);
console.log('Disarming Flair and Elegant Buckler regressions passed.');

import { ancestryFeatSlots, auditAncestryFeatSlots, matchesAncestryFeat } from '../src/lib/ancestryFeatSlots';
assert.deepEqual(ancestryFeatSlots(3).map(s=>s.level),[1]);
assert.deepEqual(ancestryFeatSlots(3,true).map(s=>s.level),[1,3]);
assert.deepEqual(ancestryFeatSlots(17).map(s=>s.level),[1,5,9,13,17]);
assert.equal(matchesAncestryFeat(['elf'],'Human','Aiuvarin (Half-Elf)'),true);
assert.equal(matchesAncestryFeat(['orc'],'Human','Dromaar (Half-Orc)'),true);
assert.equal(matchesAncestryFeat(['elf'],'Human','Versatile Human'),false);
assert.equal(matchesAncestryFeat(['elf'],'Human','Not an elf heritage'),false);
assert.equal(matchesAncestryFeat(['gnoll'],'Kholo',''),true);
assert.equal(matchesAncestryFeat(['changeling'],'Dwarf','Changeling'),true);
assert.equal(checkFeatEligibility(feat(undefined,{c:'ancestry',l:1,t:['elf']}),{...ctx,heritage:'Not an elf heritage'}).status,'blocked');
const ancestryDraft={...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Nimble Elf','Natural Ambition']};
assert.equal(auditAncestryFeatSlots(ancestryDraft).assigned.get(0)?.level,1);
assert.deepEqual(auditAncestryFeatSlots(ancestryDraft).unmatched,['Natural Ambition']);
const ancestrySheet=buildCharacterSheetFromDraft(ancestryDraft);
assert.equal(ancestrySheet.feats.find(f=>f.name==='Nimble Elf')?.slot,'Ancestry Feat 1');
assert.equal(ancestrySheet.feats.some(f=>f.name==='Natural Ambition'),false);
const humanPicks={...createRecommendedDraft('Fighter',3),ancestryName:'Human',heritageName:'Skilled Human',selectedFeats:['Natural Ambition','Cooperative Nature']};
assert.equal(auditAncestryFeatSlots(humanPicks).used,1);
assert.equal(auditAncestryFeatSlots(humanPicks,true).assigned.get(1)?.level,3);
assert.equal(auditAncestryFeatSlots({...humanPicks,selectedFeats:['Natural Ambition','Natural Ambition']},true).used,1);
assert.equal(buildCharacterSheetFromDraft({...humanPicks,selectedFeats:[...humanPicks.selectedFeats,'Ancestral Paragon']}).feats.find(f=>f.name==='Cooperative Nature')?.slot,'Ancestral Paragon');
console.log('Ancestry feat access and acquisition regressions passed.');

import { ancestryStartingLanguages, resolveAncestryVision, validAncestryBoosts } from '../src/lib/ancestryFeatSlots';
import { inferAncestryVision } from '../src/lib/pf2eCompendium';
assert.equal(inferAncestryVision('Human','Versatile Human',['Goblin Lore','Orc Weapon Familiarity']),'normal');
assert.equal(resolveAncestryVision('Elf','Cavern Elf'),'darkvision');
assert.equal(resolveAncestryVision('Human','Cavern Elf'),'normal');
assert.equal(resolveAncestryVision('Human','Dromaar (Half-Orc)'),'low-light');
assert.equal(resolveAncestryVision('Human','Nephilim'),'low-light');
assert.equal(resolveAncestryVision('Elf','Nephilim'),'darkvision');
assert.equal(resolveAncestryVision('Dwarf','Aiuvarin'),'darkvision');
assert.equal(resolveAncestryVision('Skeleton',''),'normal');
assert.equal(resolveAncestryVision('Poppet',''),'darkvision');
assert.equal(resolveAncestryVision('Halfling','Twilight Halfling'),'low-light');
assert.equal(resolveAncestryVision('Human','',['Darkvision']),'darkvision');
assert.deepEqual(ancestryStartingLanguages('Gnome'),['Common','Fey','Gnomish']);
assert.deepEqual(ancestryStartingLanguages('Kobold'),['Common','Sakvroth']);
assert.deepEqual(ancestryStartingLanguages('Kholo'),ancestryStartingLanguages('Gnoll'));
assert.deepEqual(validAncestryBoosts(['dex','dex','con'],['dex'],1),['con']);
assert.deepEqual(validAncestryBoosts(['str','str','cha'],[],2),['str','cha']);
const gnomeSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Gnome',heritageName:'Umbral Gnome',selectedFeats:[]});
assert.equal(gnomeSheet.vision,'darkvision');
assert.equal(gnomeSheet.size,'Small');
assert.deepEqual(gnomeSheet.languages,['Common','Fey','Gnomish']);
console.log('Ancestry base facts and sight regressions passed.');

import { heritageAncestryHp, fixedHeritageFeats, fixedHeritageSkills } from '../src/lib/ancestryHeritageRules';
assert.equal(heritageAncestryHp('Kobold','Dragonscaled Kobold',6),10);
assert.equal(heritageAncestryHp('Human','Dragonscaled Kobold',8),8);
assert.deepEqual(fixedHeritageFeats('Orc','Battle-Ready Orc'),['Intimidating Glare']);
assert.deepEqual(fixedHeritageSkills('Orc','Winter Orc'),['survival']);
const battleOrc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Orc',heritageName:'Battle-Ready Orc',selectedFeats:[]});
assert.ok((battleOrc.skills.intimidation?.profRank??0)>=2);
assert.equal(battleOrc.feats.find(f=>f.name==='Intimidating Glare')?.slot,'Heritage grant');
const scarred=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Orc',heritageName:'Hold-Scarred Orc',selectedFeats:[]});
assert.equal(scarred.feats.find(f=>f.name==='Diehard')?.slot,'Heritage grant');
for(const [ancestryName,heritageName,weaponName,type] of [['Goblin','Razortooth Goblin','Jaws','piercing'],['Catfolk','Clawed Catfolk','Claw','slashing'],['Leshy','Cactus Leshy','Spine','piercing'],['Kobold','Strongjaw Kobold','Jaws','piercing']]){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName,heritageName,selectedFeats:[]});
 const w=sheet.weapons.find(w=>w.id.startsWith('ancestry-heritage-'))!;
 assert.equal(w.name,weaponName);assert.equal(w.damageType,type);assert.equal(w.damageDice,1);assert.equal(w.damageDie,6);assert.equal(w.potency,0);
 assert.equal(w.attackBonus,Math.max(sheet.attributes.dex,sheet.attributes.str)+3+4);
 assert.equal(w.attackHands,0);assert.ok(w.traits.includes('unarmed'));assert.ok(!sheet.equipment.includes(weaponName));
}
console.log('Heritage HP, fixed grants and natural Strike regressions passed.');

import { resolveHeritageMagic } from '../src/lib/ancestryHeritageRules';
import { buildCastOptions } from '../src/lib/spellcasting';
import { effectiveSpellRank } from '../src/lib/rules/integration/spellChecks';
assert.equal(resolveHeritageMagic('Gnome','Fey-Touched Gnome').complete,false);
assert.equal(resolveHeritageMagic('Gnome','Wellspring Gnome',{tradition:'primal',cantrip:'Detect Magic'}).complete,false);
assert.equal(resolveHeritageMagic('Gnome','Wellspring Gnome',{tradition:'arcane',cantrip:'Fireball'}).complete,false);
const seer=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Seer Elf',selectedFeats:[]});
const innate=seer.spellcasters.find(s=>s.castingType==='innate')!;
assert.equal(innate.ability,'cha');assert.equal(innate.attackBonus,3+2+seer.attributes.cha);assert.deepEqual(innate.slotsMax,{});
const cast=buildCastOptions(seer).find(o=>o.spell.name==='Detect Magic')!;
assert.equal(cast.remaining,Infinity);assert.equal(effectiveSpellRank(cast.spell,seer.level),2);assert.ok(cast.spell.isInnate);
const spellhorn=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Kobold',heritageName:'Spellhorn Kobold',heritageMagic:{cantrip:'Electric Arc'},selectedFeats:[]});
assert.ok(buildCastOptions(spellhorn).some(o=>o.spell.name==='Electric Arc'&&o.usable));
const invalidMagic=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Kobold',heritageName:'Spellhorn Kobold',heritageMagic:{cantrip:'Fireball'},selectedFeats:[]});
assert.equal(invalidMagic.spellcasters.some(s=>s.castingType==='innate'),false);
console.log('Heritage innate spell choice and cast option regressions passed.');

const nimbleElf=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Nimble Elf','Fleet']});
assert.equal(nimbleElf.speedFt,40);
const notElf=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:['Nimble Elf']});
assert.equal(notElf.speedFt,25);
const halfElf=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Aiuvarin (Half-Elf)',selectedFeats:['Nimble Elf']});
assert.equal(halfElf.speedFt,30);

import { ancestryLoreGrants, ancestryTrainingPlan } from '../src/lib/ancestryFeatEffects';
const elfLore=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Elven Lore']});
assert.ok(elfLore.skills.arcana.profRank>=2);assert.ok(elfLore.skills.nature.profRank>=2);
assert.equal(elfLore.lores.find(l=>l.name==='Elf Lore')?.profRank,4);
assert.equal(ancestryLoreGrants(elfLore.feats,1,0)[0].profRank,2);
assert.equal(ancestryTrainingPlan(['arcana'],[],elfLore.feats).replacements,1);
const seed=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Leshy',heritageName:'Leaf Leshy',selectedFeats:['Seedpod']});
const pod=seed.weapons.find(w=>w.id==='ancestry-feat-seedpod')!;
assert.equal(pod.damageDie,4);assert.equal(pod.rangeIncrementFt,30);assert.equal(pod.attackBonus,seed.attributes.dex+7);assert.equal(pod.potency,0);assert.equal(pod.attackHands,0);
console.log('Ancestry Lore and native natural attack regressions passed.');

const trainingHuman=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Skilled Human',selectedFeats:['General Training'],generalTrainingChoice:'Fleet'});
assert.equal(trainingHuman.feats.find(f=>f.name==='Fleet')?.slot,'General Training grant');
assert.equal(trainingHuman.speedFt,30);
const noTraining=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Skilled Human',selectedFeats:[],generalTrainingChoice:'Fleet'});
assert.equal(noTraining.feats.some(f=>f.name==='Fleet'),false);
const elfMagic=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Otherworldly Magic'],ancestryMagicChoices:{'Otherworldly Magic':'Electric Arc'}});
assert.ok(buildCastOptions(elfMagic).some(o=>o.spell.name==='Electric Arc'&&o.spell.isInnate&&o.remaining===Infinity));
const wrongMagic=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Otherworldly Magic'],ancestryMagicChoices:{'Otherworldly Magic':'Fireball'}});
assert.equal(wrongMagic.spellcasters.some(s=>s.castingType==='innate'),false);

import { applyPf2eLevelUp } from '../src/lib/campaigns/characterAdvancement';
const youngLore=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Elven Lore']});
const grownLore=applyPf2eLevelUp(youngLore);
assert.equal(grownLore.level,3);assert.equal(grownLore.lores.find(l=>l.name==='Elf Lore')?.profRank,4);
const youngClaw=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Catfolk',heritageName:'Clawed Catfolk',selectedFeats:[]});
const oldClaw=youngClaw.weapons.find(w=>w.id==='ancestry-heritage-catfolk-claw')!;
const nextClaw=applyPf2eLevelUp(youngClaw).weapons.find(w=>w.id===oldClaw.id)!;
assert.equal(nextClaw.attackBonus,oldClaw.attackBonus+1);assert.equal(nextClaw.potency,0);assert.equal(nextClaw.damageDice,1);
const youngMagic=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',2),ancestryName:'Elf',heritageName:'Seer Elf',selectedFeats:[]});
const grownMagic=applyPf2eLevelUp(youngMagic);
const grownInnate=grownMagic.spellcasters.find(s=>s.castingType==='innate')!;
assert.deepEqual(grownInnate.slotsMax,{});assert.equal(grownInnate.spells.length,1);
assert.equal(effectiveSpellRank(grownInnate.spells[0],grownMagic.level),2);
console.log('Ancestry native advancement regressions passed.');

import {nativeFamiliarCategory,nativeAncestryWeaponRank} from '../src/lib/ancestryFeatEffects';
const elfWizardDraft={...createRecommendedDraft('Wizard',1),ancestryName:'Elf',heritageName:'Cavern Elf',primaryWeaponId:'rapier',secondaryWeaponId:'',selectedFeats:['Elven Weapon Familiarity']};
const elfWizard=buildCharacterSheetFromDraft(elfWizardDraft);
const elfRapier=elfWizard.weapons.find(w=>w.id==='wpn-b-rapier')!;
assert.equal(elfRapier.attackBonus,Math.max(elfWizard.attributes.str,elfWizard.attributes.dex)+3);
const ordinaryWizard=buildCharacterSheetFromDraft({...elfWizardDraft,selectedFeats:[]});
assert.equal(ordinaryWizard.weapons.find(w=>w.id==='wpn-b-rapier')!.attackBonus,Math.max(ordinaryWizard.attributes.str,ordinaryWizard.attributes.dex));
const familiarAdvanced={name:'Test elf blade',category:'advanced' as const,group:'sword' as const,traits:['elf']};
assert.equal(nativeFamiliarCategory(familiarAdvanced,elfWizard.feats),'martial');
assert.equal(nativeAncestryWeaponRank('Fighter',1,familiarAdvanced,elfWizard.feats),4);
assert.equal(nativeFamiliarCategory({...familiarAdvanced,traits:['elflike']},elfWizard.feats),'advanced');
assert.equal(nativeFamiliarCategory(familiarAdvanced,ordinaryWizard.feats),'advanced');
const leveledElfWizard=applyPf2eLevelUp(elfWizard);
assert.equal(leveledElfWizard.weapons.find(w=>w.id===elfRapier.id)!.attackBonus,elfRapier.attackBonus+2);
console.log('Native ancestry familiarity regressions passed.');

import {resolveAncestrySkillChoices} from '../src/lib/ancestryFeatEffects';
const skilledDraft={...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Skilled Human',backgroundName:'Warrior',selectedFeats:['Natural Skill'],heritageSkillChoice:'arcana' as const,naturalSkillChoices:['occultism','society'] as import('../src/types/pf2e').SkillKey[],trainedSkills:[]};
const skilledHuman=buildCharacterSheetFromDraft(skilledDraft);
assert.equal(skilledHuman.skills.arcana.profRank,2);
assert.equal(skilledHuman.skills.occultism.profRank,2);
assert.equal(skilledHuman.skills.society.profRank,2);
assert.equal(skilledHuman.feats.find(f=>f.name==='Natural Skill')?.extra,'occultism, society');
assert.ok(skilledHuman.specials.includes('Skilled Human: arcana'));
const badNatural=resolveAncestrySkillChoices('Human','Skilled Human',new Set(['arcana']),skilledHuman.feats,{heritageSkillChoice:'arcana',naturalSkillChoices:['society','society']});
assert.equal(badNatural.complete,false);assert.deepEqual(badNatural.naturalChoices,['society']);
assert.equal(resolveAncestrySkillChoices('Human','Skilled Human',new Set(),skilledHuman.feats,skilledDraft).complete,true);
console.log('Explicit ancestry skill grant choices passed.');

import {ancestryLanguagePlan} from '../src/lib/ancestryFeatSlots';
assert.deepEqual(ancestryLanguagePlan('Elf','Cavern Elf',2,['elven','orcish','draconic','Draconic','goblin']).languages,['Common','Elven','Orcish','Draconic']);
assert.equal(ancestryLanguagePlan('Human','Versatile Human',0).maximum,1);
assert.equal(ancestryLanguagePlan('Halfling','Nomadic Halfling',1).maximum,3);
assert.equal(ancestryLanguagePlan('Elf','Nomadic Halfling',1).maximum,1);
assert.equal(ancestryLanguagePlan('Dwarf','Forge Dwarf',-1).maximum,0);
const linguist=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:[],additionalLanguages:['Draconic','Fey','Gnomish','Orcish']});
assert.ok(linguist.languages.includes('Draconic'));
assert.equal(new Set(linguist.languages).size,linguist.languages.length);
console.log('Additional ancestry language selection passed.');

// Caveclimber grants the feat without prerequisites or a feat slot.
const caveclimber=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Kobold',heritageName:'Caveclimber Kobold',selectedFeats:[]});
assert.equal(caveclimber.feats.find(f=>f.name==='Combat Climber')?.slot,'Heritage grant');
assert.deepEqual(fixedHeritageFeats('Human','Caveclimber Kobold'),[]);
console.log('Caveclimber heritage acquisition passed.');

import {gnomeObsessionAssurance,normalizeObsessionLore} from '../src/lib/ancestryFeatEffects';
const obsessionDraft={...createRecommendedDraft('Fighter',2),ancestryName:'Gnome',heritageName:'Umbral Gnome',selectedFeats:['Gnome Obsession'],gnomeObsessionLore:'Clockwork'};
const obsessed=buildCharacterSheetFromDraft(obsessionDraft);
assert.equal(obsessed.feats.find(f=>f.name==='Gnome Obsession')?.extra,'Clockwork Lore');
assert.deepEqual(obsessed.feats.filter(f=>f.slot==='Gnome Obsession grant').map(f=>[f.name,f.extra]),[['Additional Lore','Clockwork Lore'],['Assurance','Clockwork Lore']]);
assert.equal(obsessed.lores.find(l=>l.name==='Clockwork Lore')?.profRank,2);
assert.equal(gnomeObsessionAssurance(obsessed.feats,obsessed.lores,2,'Clockwork'),14);
assert.equal(gnomeObsessionAssurance(obsessed.feats,obsessed.lores,2,'Other'),undefined);
const grownObsession=applyPf2eLevelUp(obsessed);
assert.equal(grownObsession.lores.find(l=>l.name==='Clockwork Lore')?.profRank,4);
assert.equal(gnomeObsessionAssurance(grownObsession.feats,grownObsession.lores,3,'Clockwork Lore'),17);
assert.equal(normalizeObsessionLore('Athletics'),undefined);
assert.equal(normalizeObsessionLore('Lore'),undefined);
assert.equal(normalizeObsessionLore('  Clockwork  Lore '),'Clockwork Lore');
for(const draft of [{...obsessionDraft,gnomeObsessionLore:undefined},{...obsessionDraft,selectedFeats:[]},{...obsessionDraft,ancestryName:'Human',heritageName:'Versatile Human'}]){
 const sheet=buildCharacterSheetFromDraft(draft);
 assert.equal(sheet.feats.some(f=>f.slot==='Gnome Obsession grant'),false);
 assert.equal(sheet.lores.some(l=>l.name==='Clockwork Lore'),false);
}
const backgroundLore=obsessed.lores.find(l=>l.name!=='Clockwork Lore')!.name;
assert.equal(buildCharacterSheetFromDraft({...obsessionDraft,gnomeObsessionLore:backgroundLore}).feats.some(f=>f.slot==='Gnome Obsession grant'),false);
console.log('Gnome Obsession choice, grants, Assurance and level advancement passed.');
// Initiate Warden: allocated, distinct focus choices, Wisdom casting, no rank slots.
const ranger = createRecommendedDraft('Ranger', 3);
const warden = buildCharacterSheetFromDraft({...ranger,selectedFeats:['Initiate Warden','Initiate Warden'],rangerWardenSpells:['Gravity Weapon','Magic Hide','Gravity Weapon','Fireball']});
assert.deepEqual(warden.focusSpells.map(sp=>sp.name),['Gravity Weapon','Magic Hide']);
assert.equal(warden.focusPointsMax,2);
assert.equal(warden.focusPointsCurrent,2);
assert.equal(warden.spellcasters[0]?.ability,'wis');
assert.equal(warden.spellcasters[0]?.spellDC,10+warden.attributes.wis+3+2);
assert.deepEqual(warden.spellcasters[0]?.slotsMax,{});
assert.ok(warden.focusSpells.every(sp=>sp.isFocus&&sp.rank===2));
assert.equal(warden.focusSpells.find(sp=>sp.name==='Gravity Weapon')?.ruleStatus,'automated');
assert.equal(warden.focusSpells.find(sp=>sp.name==='Magic Hide')?.ruleStatus,'automated');
assert.equal(warden.feats.filter(f=>f.name==='Initiate Warden').length,2);
const unownedWarden=buildCharacterSheetFromDraft({...ranger,selectedFeats:[],rangerWardenSpells:['Gravity Weapon']});
assert.equal(unownedWarden.focusSpells.length,0);
const firstWarden=buildCharacterSheetFromDraft({...ranger,level:1,selectedFeats:['Initiate Warden','Initiate Warden'],rangerWardenSpells:['Gravity Weapon','Magic Hide']});
assert.equal(firstWarden.focusPointsMax,1);
assert.equal(firstWarden.feats.filter(f=>f.name==='Initiate Warden').length,1);
console.log('Ranger warden focus acquisition regressions passed.');

const rangerSkills=buildCharacterSheetFromDraft({...ranger,rangerLevelThreeSkill:'nature'});
assert.equal(rangerSkills.skills.nature.profRank,4);
assert.equal(rangerSkills.skills.survival.profRank,2);
const trainedNew=buildCharacterSheetFromDraft({...ranger,trainedSkills:[],rangerLevelThreeSkill:'arcana'});
assert.equal(trainedNew.skills.arcana.profRank,2);
assert.equal(trainedNew.skills.nature.profRank,2);
const levelOneSkills=buildCharacterSheetFromDraft({...ranger,level:1,rangerLevelThreeSkill:'nature'});
assert.equal(levelOneSkills.skills.nature.profRank,2);

import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {resolveCastVariant,availableCastCosts} from '../src/lib/rules/integration/spellCastVariants';
const healCompanion=resolveSpellEntry('Heal Companion',1,'primal',3,true);
assert.deepEqual(availableCastCosts(healCompanion,3),[1,2]);
const touchCompanion=resolveCastVariant(healCompanion,1,3);
const rangedCompanion=resolveCastVariant(healCompanion,2,3);
assert.ok(touchCompanion.ok&&touchCompanion.spell.healFormula==='2d10'&&touchCompanion.spell.rangeFt===5);
assert.ok(rangedCompanion.ok&&rangedCompanion.spell.healFormula==='2d10+16'&&rangedCompanion.spell.rangeFt===30);
assert.ok(touchCompanion.ok&&!touchCompanion.spell.traits?.includes('concentrate'));
assert.ok(rangedCompanion.ok&&rangedCompanion.spell.traits?.includes('concentrate'));
assert.equal(resolveCastVariant(healCompanion,3,3).ok,false);

const ownedRangerCompanion=buildCharacterSheetFromDraft({...ranger,selectedFeats:['Animal Companion (Ranger)'],attachCompanion:false,companionMature:true,companionMount:true,companionSubtype:'Wolf'});
assert.equal(ownedRangerCompanion.companions?.length,1);
assert.equal(ownedRangerCompanion.companions?.[0].isMature,false);
assert.equal(ownedRangerCompanion.companions?.[0].isMount,false);
const unownedRangerCompanion=buildCharacterSheetFromDraft({...ranger,selectedFeats:[],attachCompanion:true,companionKind:'animal_companion'});
assert.equal(unownedRangerCompanion.companions?.length??0,0);

const favoredRanger=buildCharacterSheetFromDraft({...ranger,selectedFeats:['Favored Terrain'],rangerFavoredTerrain:'forest'});
assert.equal(favoredRanger.rangerFavoredTerrain,'forest');
assert.equal(buildCharacterSheetFromDraft({...ranger,selectedFeats:[],rangerFavoredTerrain:'forest'}).rangerFavoredTerrain,undefined);
assert.equal(buildCharacterSheetFromDraft({...ranger,level:1,selectedFeats:['Favored Terrain'],rangerFavoredTerrain:'forest'}).rangerFavoredTerrain,undefined);
