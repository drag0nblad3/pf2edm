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
// The Gate's Threshold impulse is chosen with the threshold itself, not from this pool.
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',5)).length,5);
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
 ['Empiricism','occultism',['Expeditious Inspection']],
 ['Forensic Medicine','medicine',['Forensic Acumen','Battle Medicine']],
 ['Interrogation','diplomacy',['No Cause for Alarm']],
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
for(const name of ['Caustic Nectar','Wilderness Born']){
 const entry=lookupCompendiumFeat(name)!;
 for(const [ancestry,heritage,allowed] of [['Leshy','Leaf Leshy',true],['Human','Ardande',true],['Yaksha','Respite of Loam and Leaf',true],['Human','Respite of Loam and Leaf',false],['Human','Versatile Human',false]] as const){
  assert.equal(checkFeatEligibility(entry,{...ctx,ancestry,heritage}).status!=='blocked',allowed);
  assert.equal(auditAncestryFeatSlots({ancestryName:ancestry,heritageName:heritage,level:1,selectedFeats:[name]}).used,Number(allowed));
 }
}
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
assert.equal(leveledElfWizard.weapons.find(w=>w.id===elfRapier.id)!.attackBonus,elfRapier.attackBonus+1);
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

// Faithful Steed (PC2 champion 1): a young animal companion as a mount; it
// and its Strikes share the champion's holy or unholy trait.
{
  const {initializeCombatants}=await import('../src/lib/rules/combat/encounterInitialization');
  const {FAITHFUL_STEED_SOURCE}=await import('../src/lib/pf2eCompanions');
  const championDraft=createRecommendedDraft('Champion',1);
  const steedPc=buildCharacterSheetFromDraft({...championDraft,selectedFeats:['Faithful Steed'],attachCompanion:false,companionSubtype:'Riding Drake',companionMount:false});
  assert.equal(steedPc.companions?.length,1,'Faithful Steed grants a companion');
  const steed=steedPc.companions![0];
  assert.equal(steed.kind,'animal_companion');
  assert.equal(steed.isMount,true,'the steed is a mount');
  assert.equal(steed.companionGrantSourceId,FAITHFUL_STEED_SOURCE);
  assert.equal(buildCharacterSheetFromDraft({...championDraft,selectedFeats:['Faithful Steed'],companionSubtype:'Wolf'}).companions?.[0].subtype,'Horse','only mount-capable companions');
  assert.equal(buildCharacterSheetFromDraft({...championDraft,selectedFeats:[],attachCompanion:false}).companions?.length??0,0);
  const encounter={id:'steed',title:'Steed',subtitle:'Fixture',description:'Faithful Steed',severity:'Low',xpReward:0,gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]} as never;
  const holy=initializeCombatants([{...steedPc,sanctification:'Holy'}],encounter,[]).find(c=>c.companionKind==='animal_companion')!;
  assert.ok(holy.traits?.includes('holy'),'the steed gains holy');
  assert.ok(holy.weapons.every(w=>w.traits.includes('holy')),'its Strikes gain holy');
  const plain=initializeCombatants([{...steedPc,sanctification:undefined}],encounter,[]).find(c=>c.companionKind==='animal_companion')!;
  assert.ok(!plain.traits?.includes('holy')&&plain.weapons.every(w=>!w.traits.includes('holy')));
  console.log('Faithful Steed: mount companion grant and shared sanctification.');
}

// Class companion selection works both in a fresh build and a later class
// feat slot. Encounter projection preserves the exact granted companion.
{
 const {COMMANDERS_COMPANION_SOURCE}=await import('../src/lib/pf2eCompanions');
 const {initializeCombatants}=await import('../src/lib/rules/combat/encounterInitialization');
 const {acquireAdvancementFeat,advancementFeatSlots}=await import('../src/lib/advancementFeatChoices');
 const draft=createRecommendedDraft('Commander',1);
 const pc=buildCharacterSheetFromDraft({...draft,selectedFeats:["Commander's Companion"],attachCompanion:false,companionSubtype:'Wolf'});
 assert.equal(pc.companions?.[0]?.companionGrantSourceId,COMMANDERS_COMPANION_SOURCE);
 const encounter={id:'commander-companion',title:'Companion',subtitle:'Fixture',description:'Companion',severity:'Low',xpReward:0,gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]} as never;
 assert.equal(initializeCombatants([pc],encounter,[]).find(c=>c.companionKind==='animal_companion')?.companionGrantSourceId,COMMANDERS_COMPANION_SOURCE);
 const base=buildCharacterSheetFromDraft({...draft,selectedFeats:[],attachCompanion:false});
 const advanced={...base,level:2};
 const slotIndex=advancementFeatSlots('Commander',2)!.findIndex(s=>s.kind==='class');
 assert.ok(slotIndex>=0);
 const result=acquireAdvancementFeat(advanced,{slotIndex,sourceId:COMMANDERS_COMPANION_SOURCE,extra:'Wolf'});
 assert.ok(result.ok,JSON.stringify(result));
 assert.equal(result.character.companions?.[0]?.subtype,'Wolf');
 assert.equal(result.character.companions?.[0]?.companionGrantSourceId,COMMANDERS_COMPANION_SOURCE);
 assert.equal(acquireAdvancementFeat(advanced,{slotIndex,sourceId:COMMANDERS_COMPANION_SOURCE,extra:'Invalid animal'}).ok,false);
 console.log("Commander's Companion: builder, encounter and advancement acquisition.");
}
// Directed Audience (PC1 bard 2): a composition emanation may become a cone
// 10 feet larger, aimed where the player chooses.
{
  const {directedAudienceConeFt,directedAudienceAims}=await import('../src/lib/rules/integration/bardComposition');
  const {getConeCells}=await import('../src/lib/rules/combat/areaGeometry');
  const bard=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),selectedFeats:['Directed Audience']});
  const owner={side:'pc',className:'Bard',level:2,feats:bard.feats,x:5,y:5,size:'Medium' as const};
  const anthem={name:'Courageous Anthem',traits:['composition','cantrip'],targetType:'emanation' as const};
  assert.ok(bard.feats.some(f=>f.name==='Directed Audience'),'feat acquired');
  assert.equal(directedAudienceConeFt(owner,anthem,60),70,'60-ft emanation becomes a 70-ft cone');
  assert.equal(directedAudienceConeFt(owner,anthem,5),15);
  assert.equal(directedAudienceConeFt({...owner,feats:[]},anthem,60),undefined,'needs the feat');
  assert.equal(directedAudienceConeFt(owner,{...anthem,targetType:'singleAlly'},60),undefined,'emanations only');
  assert.equal(directedAudienceConeFt(owner,{name:'Fear',traits:['mental'],targetType:'emanation'},60),undefined,'compositions only');
  const aims=directedAudienceAims(owner);
  assert.equal(aims.length,8,'the player picks one of eight directions');
  const east=aims.find(a=>a.label==='east')!;
  const cells=getConeCells(5,5,east.aim.x,east.aim.y,15,{gridWidth:20,gridHeight:20} as never);
  assert.ok(cells.has('8,5')&&!cells.has('3,5')&&!cells.has('5,5'),'the cone reaches 15 ft east, not west or the caster');
  console.log('Directed Audience: composition emanation becomes a chosen 10-ft-larger cone.');
}
const favoredRanger=buildCharacterSheetFromDraft({...ranger,selectedFeats:['Favored Terrain'],rangerFavoredTerrain:'forest'});
assert.equal(favoredRanger.rangerFavoredTerrain,'forest');
assert.equal(buildCharacterSheetFromDraft({...ranger,selectedFeats:[],rangerFavoredTerrain:'forest'}).rangerFavoredTerrain,undefined);
assert.equal(buildCharacterSheetFromDraft({...ranger,level:1,selectedFeats:['Favored Terrain'],rangerFavoredTerrain:'forest'}).rangerFavoredTerrain,undefined);
for(const [muse,grant] of [['Maestro Muse','Soothe'],['Enigma Muse','Sure Strike'],['Polymath Muse','Phantasmal Minion'],['Warrior Muse','Fear'],['Trickster Muse','Biting Words']] as const){
  for(const level of [1,2,3]){
    const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',level),subclassName:muse,selectedFeats:[],selectedRank1Spells:[grant,'Force Barrage','Fear','Soothe','Sure Strike','Phantom Pain'],selectedRank2Spells:['Noise Blast','Dispel Magic','Invisibility'],bardSignatureChoices:{1:grant,2:'Noise Blast'}});
    const sc=pc.spellcasters[0];
    assert.equal(sc.slotsMax[1],level===1?2:3);
    assert.equal(sc.spells.filter(s=>s.rank===1).length,level===1?3:4);
    assert.equal(sc.spells.filter(s=>s.name===grant).length,1);
    assert.equal(pc.focusPointsMax,muse==='Maestro Muse'?2:1);
    const options=buildCastOptions({...pc,focusPointsCurrent:0});
    assert.equal(options.find(o=>o.spell.name==='Courageous Anthem')?.kind,'cantrip');
    assert.equal(options.find(o=>o.spell.name==='Courageous Anthem')?.usable,true);
    assert.equal(options.find(o=>o.spell.name==='Counter Performance')?.usable,false);
    assert.equal(pc.focusSpells.some(s=>s.name==='Lingering Composition'),muse==='Maestro Muse');
    assert.equal(pc.lores.some(l=>l.name==='Bardic Lore'),muse==='Enigma Muse');
    assert.equal(sc.signatureSpells?.includes(grant)??false,level===3);
    if(level===3){
      assert.equal(sc.slotsMax[2],2);
      assert.equal(sc.spells.filter(s=>s.rank===2).length,2);
      assert.ok(options.find(o=>o.spell.name===grant)?.ranks.some(r=>r.rank===2));
    }
  }
}
// A native Trickster owns the published grant and uses the ordinary skill adapter.
import {ownsBamboozlingPerformance,bestBamboozlingSkill} from '../src/lib/rules/integration/bardFeatures';
const tricksterSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',1),subclassName:'Trickster Muse',selectedFeats:[]});
const tricksterGrant=tricksterSheet.feats.find(f=>f.name==='Bamboozling Performance');
assert.equal(tricksterGrant?.publishedFeatSourceId,'feats:3z786H8IQzEqtSpq');
assert.equal(tricksterGrant?.category,'Feature');
const nativeTrickster={side:'pc' as const,className:'Bard',level:1,playerSubclass:tricksterSheet.subclass,feats:tricksterSheet.feats,skills:{performance:8,deception:2},skillRanks:{performance:2 as const,deception:2 as const}};
assert.equal(ownsBamboozlingPerformance(nativeTrickster),true);
assert.equal(bestBamboozlingSkill(nativeTrickster,'feint','deception'),'performance');
assert.equal(bestBamboozlingSkill(nativeTrickster,'create-a-diversion','deception'),'performance');
assert.equal(bestBamboozlingSkill(nativeTrickster,'demoralize','intimidation'),'intimidation');
assert.equal(ownsBamboozlingPerformance({...nativeTrickster,feats:[]}),false);
assert.equal(ownsBamboozlingPerformance({...nativeTrickster,playerSubclass:'Polymath Muse'}),false);
console.log('Bard muse, composition resource and signature acquisition regressions passed.');

import { clearBardComposition, applyBardCompositionCondition, isBardComposition } from '../src/lib/rules/integration/bardComposition';
import { tickConditionDurations } from '../src/lib/rules/combat/conditionState';
import { combatStatusBonus } from '../src/lib/rules/integration/combatConditionModifiers';
import type { Combatant, ConditionInstance } from '../src/types/pf2e';
const composition:ConditionInstance={name:'Courageous',durationRounds:1};
const allied=applyBardCompositionCondition(applyBardCompositionCondition([],'bard-a',composition),'bard-b',composition);
const ally={id:'ally',conditions:allied} as Combatant;
assert.equal(allied.length,2);
assert.equal(combatStatusBonus(ally,'attack'),1);
assert.equal(combatStatusBonus(ally,'damage'),1);
assert.equal(combatStatusBonus(ally,'save-fear'),1);
assert.equal(tickConditionDurations([ally],['ally'],'end').combatants[0].conditions.length,2);
assert.equal(tickConditionDurations([ally],['bard-a'],'start').combatants[0].conditions[0].sourceId,'bard-b');
assert.equal(clearBardComposition([ally],'bard-a')[0].conditions[0].sourceId,'bard-b');
assert.equal(isBardComposition({name:'Courageous Anthem'}),true);
assert.equal(isBardComposition({name:'Song of Strength',traits:['composition']}),true);
assert.equal(isBardComposition({name:'Soothe',traits:['mental']}),false);
console.log('Bard composition source clocks and typed stacking regressions passed.');

import { lingeringCompositionOutcome, supportsLingeringComposition } from '../src/lib/rules/integration/bardComposition';
assert.deepEqual([lingeringCompositionOutcome(20,10,[1,3],1).rounds,lingeringCompositionOutcome(12,10,[3],1).rounds,lingeringCompositionOutcome(2,1,[3],1).rounds],[4,3,1]);
assert.equal(lingeringCompositionOutcome(2,1,[3],1).refund,true);
assert.equal(lingeringCompositionOutcome(20,10,[1,3],1).refund,false);
const maestro=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',1),subclassName:'Maestro Muse'});
assert.equal(supportsLingeringComposition(buildCastOptions(maestro).find(o=>o.spell.name==='Courageous Anthem')!.spell),true);
assert.equal(supportsLingeringComposition(buildCastOptions(maestro).find(o=>o.spell.name==='Lingering Composition')!.spell),false);

for(const level of [1,2,3]){
  const recommended=buildCharacterSheetFromDraft(createRecommendedDraft('Bard',level));
  assert.equal(recommended.spellcasters[0].spells.filter(s=>s.rank===1).length,level===1?3:4);
}

import { songOfStrengthModifiers } from '../src/lib/rules/combat/statistics';
const strength=applyBardCompositionCondition([],'bard-a',{name:'Song of Strength',durationRounds:1});
assert.deepEqual(songOfStrengthModifiers({conditions:[...strength,...strength]}),[{source:'song-of-strength',type:'status',value:1}]);
assert.equal(songOfStrengthModifiers({conditions:allied}).length,0);
assert.equal(clearBardComposition([{...ally,conditions:[...strength,...allied]}],'bard-a')[0].conditions.length,1);
const warrior=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Warrior Muse',selectedFeats:['Song of Strength']});
const song=buildCastOptions(warrior).find(o=>o.spell.name==='Song of Strength');
assert.equal(song?.kind,'cantrip');
assert.equal(song?.spell.conditionApplied?.name,'Song of Strength');
assert.equal(supportsLingeringComposition(song!.spell),true);

import { ownsBardFeat, bardSkillForAction, wellVersedModifiers, bardicLoreModifier } from '../src/lib/rules/integration/bardFeatures';
import { getRecallSkillOptions } from '../src/lib/rules/combat/recallKnowledge';
const poly=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Polymath Muse',selectedFeats:[]});
assert.equal(ownsBardFeat(poly,'Versatile Performance'),true);
assert.equal(bardSkillForAction(poly,'demoralize','intimidation',true),'performance');
assert.equal(bardSkillForAction(poly,'demoralize','intimidation',false),'intimidation');
assert.equal(bardSkillForAction(poly,'feint','deception',true),'deception');
const well=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),selectedFeats:['Well-Versed']});
assert.deepEqual(wellVersedModifiers(well,['auditory','sonic']),[{source:'bard:well-versed',type:'circumstance',value:1}]);
assert.deepEqual(wellVersedModifiers(well,['fear']),[]);
assert.deepEqual(wellVersedModifiers({...well,className:'Fighter'},['auditory']),[]);
const enigma=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',1),subclassName:'Enigma Muse'});
const bardActor={id:enigma.id,side:'pc',className:'Bard',level:1,feats:enigma.feats,lores:enigma.lores,conditions:[],skills:Object.fromEntries(Object.entries(enigma.skills).map(([k,v])=>[k,v.modifier]))} as unknown as Combatant;
const recallTarget={id:'beast',name:'Wolf',subtitle:'Animal',traits:['animal'],recallKnowledgeSkills:['nature']} as Combatant;
assert.equal(bardicLoreModifier(bardActor),enigma.lores.find(l=>l.name==='Bardic Lore')?.modifier);
const bardLoreOption=getRecallSkillOptions(bardActor,recallTarget).find(o=>o.id==='lore:Bardic Lore');
assert.equal(bardLoreOption?.dcAdjustment,0);
assert.equal(bardLoreOption?.modifier,bardicLoreModifier(bardActor));
assert.equal(getRecallSkillOptions({...bardActor,feats:[]},recallTarget).some(o=>o.id==='lore:Bardic Lore'),false);
const versatileCtx={...ctx,className:'Bard',owned:new Set(['versatile performance']),skills:{performance:4 as const,intimidation:0 as const}};
assert.equal(checkFeatEligibility(feat('expert in Intimidation',{c:'skill',t:['skill']}),versatileCtx).status,'ok');
assert.equal(checkFeatEligibility(feat('expert in Intimidation',{c:'class',t:['bard']}),versatileCtx).status,'blocked');

import { extendMartialPerformance } from '../src/lib/rules/integration/bardComposition';
const warriorActor={...ally,id:'warrior',side:'pc',level:2,className:'Bard',feats:warrior.feats,conditions:applyBardCompositionCondition([],'warrior',{name:'Courageous',durationRounds:1})} as Combatant;
const warriorAlly={...ally,id:'warrior-ally',side:'pc',conditions:applyBardCompositionCondition(allied,'warrior',{name:'Courageous',durationRounds:1})} as Combatant;
const foe={...ally,id:'enemy',side:'enemy',conditions:[]} as Combatant;
const formation=[warriorActor,warriorAlly,foe];
assert.equal(extendMartialPerformance(formation,'warrior','enemy',0),formation);
assert.equal(extendMartialPerformance(formation,'warrior','warrior-ally',4),formation);
const extended=extendMartialPerformance(formation,'warrior','enemy',4);
assert.equal(extended[0].conditions[0].durationRounds,2);
assert.equal(extended[1].conditions.find(c=>c.sourceId==='warrior')?.durationRounds,2);
assert.equal(extended[1].conditions.find(c=>c.sourceId==='bard-b')?.durationRounds,1);
assert.equal(extendMartialPerformance(extended,'warrior','enemy',4),extended);
const recast=extended.map(c=>c.id==='warrior'?{...c,conditions:applyBardCompositionCondition(c.conditions,'warrior',{name:'Song of Strength',durationRounds:1})}:c);
const cleanRecast=clearBardComposition(recast,'warrior').map(c=>c.id==='warrior'?{...c,conditions:applyBardCompositionCondition(c.conditions,'warrior',{name:'Song of Strength',durationRounds:1})}:c);
assert.equal(extendMartialPerformance(cleanRecast,'warrior','enemy',4)[0].conditions[0].durationRounds,2);

import { planCastResources } from '../src/lib/rules/integration/spellCastResources';
const signatureBard=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',3),subclassName:'Enigma Muse',selectedRank1Spells:['Fear','Force Barrage','Phantom Pain'],selectedRank2Spells:['Soothe','Noise Blast'],bardSignatureChoices:{1:'Fear',2:'Soothe'}});
const sootheOption=buildCastOptions(signatureBard).find(o=>o.spell.name==='Soothe')!;
assert.deepEqual(sootheOption.ranks.map(r=>r.rank),[1,2]);
assert.equal(sootheOption.spell.rank,1);
assert.equal(sootheOption.spell.healFormula,resolveSpellEntry('Soothe',1,'occult',3).healFormula);
const highSoothe=planCastResources(signatureBard,{actorId:signatureBard.id,optionKey:sootheOption.key,rank:2});
assert.equal(highSoothe.ok,true);
if(highSoothe.ok){
 assert.equal(highSoothe.spell.healFormula,resolveSpellEntry('Soothe',2,'occult',3).healFormula);
 assert.equal(highSoothe.resources.spellcasters?.[0].slotsUsed[2],1);
 assert.equal(highSoothe.resources.spellcasters?.[0].slotsUsed[1],0);
}
const lowSoothe=planCastResources(signatureBard,{actorId:signatureBard.id,optionKey:sootheOption.key,rank:1});
assert.equal(lowSoothe.ok,true);
if(lowSoothe.ok){
 assert.equal(lowSoothe.resources.spellcasters?.[0].slotsUsed[1],1);
 assert.equal(lowSoothe.resources.spellcasters?.[0].slotsUsed[2],0);
}

import { rollSecretCheck } from '../src/lib/pf2eRules';
import { planLoremasterEtude } from '../src/lib/rules/integration/bardReactions';
const etudeSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Enigma Muse',selectedFeats:["Loremaster's Etude"]});
const etudeActor={...bardActor,id:'etude',className:'Bard',side:'pc',level:2,focusSpells:etudeSheet.focusSpells,focusPointsCurrent:etudeSheet.focusPointsCurrent,feats:etudeSheet.feats,reactionAvailable:true,defeated:false,x:0,y:0,zFt:0,weapons:[]} as Combatant;
const etudePlan=planLoremasterEtude(etudeActor,etudeActor,[etudeActor],new Map());
assert.equal(etudePlan?.resources.focusPointsCurrent,(etudeActor.focusPointsCurrent??0)-1);
assert.ok(planLoremasterEtude({...etudeActor,reactionAvailable:false},etudeActor,[etudeActor],new Map()));
assert.equal(etudePlan?.spell.actions,'free');
assert.equal(planLoremasterEtude({...etudeActor,compositionUsedThisTurn:true},etudeActor,[etudeActor],new Map()),undefined);
const fortuneDice=[3,17];
assert.equal(rollSecretCheck(5,20,true,()=>fortuneDice.shift()!).natural,17);
assert.equal(fortuneDice.length,0);

import { overtureForSkill, overtureAidDegree } from '../src/lib/rules/integration/bardComposition';
const overtureCaster={...warriorActor,conditions:applyBardCompositionCondition([],'warrior',{name:'Uplifting Overture',durationRounds:1,aidSkill:'athletics',affectedIds:['warrior-ally']})};
assert.ok(overtureForSkill(overtureCaster,'warrior-ally','athletics'));
assert.equal(overtureForSkill(overtureCaster,'warrior-ally','deception'),undefined);
assert.equal(overtureForSkill(overtureCaster,'enemy','athletics'),undefined);
assert.equal(overtureForSkill(overtureCaster,'warrior-ally'),undefined);
assert.equal(overtureAidDegree('failure',2),'success');
assert.equal(overtureAidDegree('criticalFailure',2),'criticalFailure');
assert.equal(overtureAidDegree('criticalFailure',8),'criticalSuccess');
assert.equal(extendMartialPerformance([overtureCaster,foe],'warrior','enemy',4)[0].conditions[0].durationRounds,1);
const overtureMaestro=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Maestro Muse',selectedFeats:['Uplifting Overture']});
assert.equal(buildCastOptions(overtureMaestro).find(o=>o.spell.name==='Uplifting Overture')?.kind,'cantrip');

import { beginHymn, sustainHymn, hymnSustainTarget, startHymnTurn } from '../src/lib/rules/integration/bardHymn';
const hymnSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',3),selectedFeats:['Hymn of Healing']});
assert.equal(buildCastOptions(hymnSheet).find(o=>o.spell.name==='Hymn of Healing')?.spell.rank,2);
const hymnCaster={...warriorActor,id:'singer',conditions:[],currentHp:15,maxHp:20,tempHp:0,defeated:false} as Combatant;
const hymnTarget={...warriorAlly,level:2,conditions:[],currentHp:5,maxHp:20,tempHp:0,defeated:false} as Combatant;
const hymnStart=beginHymn([hymnCaster,hymnTarget],'singer',hymnTarget.id,2);
assert.equal(hymnStart[1].currentHp,5);
assert.equal(hymnStart[1].tempHp,4);
assert.equal(hymnSustainTarget(hymnStart,'singer'),undefined);
const afterHymnCast=tickConditionDurations(hymnStart,['singer'],'end').combatants;
const recipientTurn=startHymnTurn(afterHymnCast,[hymnTarget.id]);
assert.equal(recipientTurn[1].currentHp,9);
const nextSingerTurn=startHymnTurn(tickConditionDurations(recipientTurn,['singer'],'start').combatants,['singer']);
assert.equal(nextSingerTurn[1].tempHp,0);
assert.ok(hymnSustainTarget(nextSingerTurn,'singer'));
const sustained=sustainHymn(nextSingerTurn,'singer');
assert.equal(sustained[1].tempHp,4);
assert.equal(hymnSustainTarget(sustained,'singer'),undefined);
assert.equal(clearBardComposition(sustained,'singer')[1].tempHp,0);
const priorPool=beginHymn([hymnCaster,{...hymnTarget,tempHp:8,rageTempHp:true}],'singer',hymnTarget.id,1);
assert.equal(priorPool[1].tempHp,8);
assert.equal(priorPool[1].rageTempHp,true);
assert.equal(clearBardComposition(priorPool,'singer')[1].tempHp,8);
const undeadHymn=beginHymn([hymnCaster,{...hymnTarget,voidHealing:true}],'singer',hymnTarget.id,1);
assert.equal(undeadHymn[1].conditions.length,0);

import { counterPerformanceModes, planCounterPerformance, betterCounterResult } from '../src/lib/rules/integration/bardReactions';
assert.deepEqual(counterPerformanceModes(['mental','sonic']),[]);
assert.deepEqual(counterPerformanceModes(['Auditory','visual']),['auditory','visual']);
const counterActor={...etudeActor,focusSpells:maestro.focusSpells,focusPointsCurrent:1,conditions:[]};
const counterPlan=planCounterPerformance(counterActor,[counterActor],[counterActor],new Map(),'auditory');
assert.equal(counterPlan?.resources.focusPointsCurrent,0);
assert.deepEqual(counterPlan?.recipientIds,[counterActor.id]);
assert.equal(planCounterPerformance({...counterActor,focusPointsCurrent:0},[counterActor],[counterActor],new Map(),'auditory'),undefined);
const saved={degree:'failure' as const,rollTotal:12,natural:5};
assert.equal(betterCounterResult(saved,{natural:14,total:21},(nat,total)=>evaluateDegreeOfSuccess(nat,total,20)).degree,'success');
assert.equal(betterCounterResult({...saved,degree:'success' as const},{natural:1,total:11},(nat,total)=>evaluateDegreeOfSuccess(nat,total,20)).degree,'success');

import { evaluateDegreeOfSuccess } from '../src/lib/pf2eRules';

const multiDraft={...createRecommendedDraft('Bard',2),subclassName:'Warrior Muse',selectedFeats:['Multifarious Muse'],bardAdditionalMuse:'Maestro Muse',selectedRank1Spells:['Force Barrage','Phantom Pain','Sure Strike']};
const multi=buildCharacterSheetFromDraft(multiDraft);
assert.ok(multi.feats.some(f=>f.name==='Lingering Composition'&&f.slot==='Multifarious Muse grant'));
assert.ok(multi.specials.includes('Maestro Muse'));
assert.ok(multi.focusSpells.some(s=>s.name==='Lingering Composition'));
assert.equal(multi.focusPointsMax,2);
assert.ok(multi.spellcasters[0].spells.some(s=>s.name==='Fear'));
assert.ok(!multi.spellcasters[0].spells.some(s=>s.name==='Soothe'));
const multiEnigma=buildCharacterSheetFromDraft({...multiDraft,bardAdditionalMuse:'Enigma Muse'});
assert.ok(multiEnigma.lores.some(l=>l.name==='Bardic Lore'));
assert.ok(multiEnigma.feats.some(f=>f.name==='Bardic Lore'));
const invalidMulti=buildCharacterSheetFromDraft({...multiDraft,selectedFeats:[]});
assert.ok(!invalidMulti.specials.includes('Maestro Muse'));
assert.ok(!invalidMulti.focusSpells.some(s=>s.name==='Lingering Composition'));

import { recordPolymathLearned, preparePolymathSpell, projectPolymathSpell } from '../src/lib/rules/spellcasting/bardPolymath';
const polyDaily=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',3),subclassName:'Polymath Muse',selectedFeats:['Esoteric Polymath'],selectedRank1Spells:['Fear','Soothe','Sure Strike'],selectedRank2Spells:['Noise Blast','Dispel Magic'],bardSignatureChoices:{1:'Fear',2:'Noise Blast'}});
const polySc=polyDaily.spellcasters[0];
const extraSignature=preparePolymathSpell(polyDaily,polySc,'Soothe',1);
assert.deepEqual(extraSignature.signatureSpells,polySc.signatureSpells);
assert.ok(projectPolymathSpell(polyDaily,extraSignature).signatureSpells?.includes('Soothe'));
const extraBook=recordPolymathLearned(polyDaily,polySc,'Invisibility');
const preparedBook=preparePolymathSpell(polyDaily,extraBook,'Invisibility',2);
const bookActor={...polyDaily,spellcasters:[preparedBook]};
const bookOption=buildCastOptions(bookActor).find(o=>o.spell.name==='Invisibility');
assert.equal(bookOption?.kind,'spontaneous');
assert.deepEqual(bookOption?.ranks.map(r=>r.rank),[2]);
assert.equal(preparedBook.spells.some(s=>s.name==='Invisibility'),false);
assert.equal(buildCastOptions({...bookActor,feats:[]}).some(o=>o.spell.name==='Invisibility'),false);
assert.equal(buildCastOptions({...bookActor,spellcasters:[preparePolymathSpell(polyDaily,preparedBook,'',0)]}).some(o=>o.spell.name==='Invisibility'),false);
if(bookOption){
 const cast=planCastResources(bookActor,{actorId:bookActor.id,optionKey:bookOption.key,rank:2});
 assert.equal(cast.ok,true);
 if(cast.ok)assert.equal(cast.resources.spellcasters?.[0].slotsUsed[2],1);
}

import {planSustainHymn} from '../src/lib/rules/integration/bardHymn';
const quickHymn=nextSingerTurn.map(c=>c.id==='singer'?{...c,actionsRemaining:0,quickenedAction:true,conditions:[{name:'Quickened' as const,extraActions:['sustain']}]}:c);
const paidHymn=planSustainHymn(quickHymn,'singer','singer');
assert.ok(paidHymn);
assert.equal(paidHymn[0].quickenedAction,false);
assert.equal(paidHymn[0].actionsRemaining,0);
assert.equal(paidHymn[1].tempHp,4);
assert.equal(planSustainHymn(paidHymn,'singer','singer'),null);
assert.equal(planSustainHymn(quickHymn,'singer','other'),null);
let cappedHymn=beginHymn([{...hymnCaster,actionsRemaining:3},hymnTarget],'singer',hymnTarget.id,1);
for(let round=1;round<=4;round++){
 if(round>1){
   cappedHymn=tickConditionDurations(cappedHymn,['singer'],'start').combatants;
   cappedHymn=startHymnTurn(cappedHymn,['singer']).map(c=>c.id==='singer'?{...c,actionsRemaining:3}:c);
   const renewedHymn=planSustainHymn(cappedHymn,'singer','singer');
   assert.ok(renewedHymn);
   cappedHymn=renewedHymn;
 }
 cappedHymn=tickConditionDurations(cappedHymn,['singer'],'end').combatants;
 cappedHymn=startHymnTurn(cappedHymn,[hymnTarget.id]);
 assert.equal(cappedHymn[1].currentHp,5+2*round);
}
cappedHymn=startHymnTurn(tickConditionDurations(cappedHymn,['singer'],'start').combatants,['singer']);
assert.equal(cappedHymn[1].conditions.some(c=>c.name==='Hymn of Healing'),false);
assert.equal(cappedHymn[1].tempHp,0);
assert.equal(startHymnTurn(cappedHymn,[hymnTarget.id])[1].currentHp,13);

// Replaced temporary HP pools cannot return on expiry.
import {planSustainCondition,sustainConditionChoices} from '../src/lib/rules/integration/combatSustain';
const hymnGeneric=sustainConditionChoices(quickHymn,'singer');
assert.equal(hymnGeneric.length,1);
assert.equal(hymnGeneric[0].name,'Hymn of Healing');
const genericHymn=planSustainCondition(quickHymn,'singer','singer',hymnGeneric[0].targetId,hymnGeneric[0].name,hymnGeneric[0].applicationId);
assert.ok(genericHymn);
assert.equal(genericHymn[1].tempHp,4);
assert.equal(genericHymn[1].temporaryHpTurnDuration?.actorId,'singer');
assert.equal(genericHymn[1].temporaryHpExpiresWith?.name,'Hymn of Healing');
assert.equal(tickConditionDurations(genericHymn,['singer'],'start').combatants[1].tempHp,0);


// Rank-three fixed class focus grants use the native acquisition path.
// The prerequisite spell must already be owned, not merely named by a feat.
import { appendClassFeatFocusGrants, reconcileClassFeatFocusGrants } from '../src/lib/rules/spellcasting/classFeatFocusGrants';
import { resolveSpellEntry as resolveGrantSpell } from '../src/lib/pf2eCompendium';
import type { SpellEntry as GrantSpellEntry } from '../src/types/pf2e';
for (const row of [
 {cls:'Magus',name:"Conjurer's Countermeasure",id:'spells:rtisvvvhkpZPdgXc',prerequisite:'Force Fang'},
 {cls:'Monk',name:'Ki Cutting Sight',id:'spells:jrlCEw9rqBi4qU6g',prerequisite:'Inner Upheaval'},
 {cls:'Ranger',name:"Ranger's Bramble",id:'spells:KktHf7zIAWOr499h',prerequisite:'Gravity Weapon'},
] as const) {
 const feat={...classifyImportedFeat(row.name,'Class',6),slot:'Class Feat 6'};
 const prerequisite=resolveGrantSpell(row.prerequisite,1,'focus',6,true);
 assert.ok(prerequisite.isFocus,row.prerequisite);
 const absent:GrantSpellEntry[]=[];
 appendClassFeatFocusGrants(row.cls,6,[feat],absent);
 assert.equal(absent.length,0,row.name+' requires prior focus spell');
 const known=[prerequisite];
 appendClassFeatFocusGrants(row.cls,5,[feat],known);
 appendClassFeatFocusGrants(row.cls,6,[],known);
 assert.equal(known.length,1);
 appendClassFeatFocusGrants(row.cls,6,[feat],known);
 assert.ok(known.some(s=>s.publishedSpellSourceId===row.id&&s.isFocus&&!s.isCantrip),row.name);
 appendClassFeatFocusGrants(row.cls,6,[feat],known);
 assert.equal(known.length,2,row.name+' does not duplicate acquisition');
 const base=buildCharacterSheetFromDraft(createRecommendedDraft(row.cls,6));
 const owned={...base,focusSpells:[prerequisite],focusPointsMax:1,focusPointsCurrent:0,feats:[feat]};
 const advanced=reconcileClassFeatFocusGrants(owned);
 assert.ok(advanced.focusSpells.some(s=>s.publishedSpellSourceId===row.id),row.name+' native reconciliation');
 assert.equal(advanced.focusPointsMax,2);
 assert.equal(advanced.focusPointsCurrent,0);
 assert.equal(reconcileClassFeatFocusGrants(advanced),advanced);
}
const wrongQi=[resolveGrantSpell('Qi Rush',1,'focus',6,true)];
appendClassFeatFocusGrants('Monk',6,[{...classifyImportedFeat('Ki Cutting Sight','Class',6),slot:'Class Feat 6'}],wrongQi);
assert.equal(wrongQi.length,1,'Qi Rush is not Inner Upheaval');

// Emblazon Armament (PC1 cleric L2): emblazoned weapon +1 status damage,
// emblazoned shield +1 status Hardness, for the cleric who owns the feat.
import { initializeCombatants } from '../src/lib/combatEngine';
import { planStrikeDamage } from '../src/lib/rules/integration/strikeDamage';
import { effectiveShieldHardness } from '../src/lib/playerEquipmentRules';
import { emblazonArmamentOptions, emblazonEnergyKey, emblazonWeaponKey, emblazonShieldKey } from '../src/lib/rules/integration/emblazonArmament';
import { refreshDailyResources } from '../src/lib/dailyResources';
{
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Cleric', 2), selectedFeats: [], freeArchetypeFeats: [], attachCompanion: false });
  const pc = { ...sheet, feats: [...sheet.feats, classifyImportedFeat('Emblazon Armament', 'Class', 2)], shield: sheet.shield ?? { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 } };
  const options = emblazonArmamentOptions(pc);
  const weapon = pc.weapons.find(w => w.weaponCategory !== 'unarmed')!;
  assert.ok(options.some(o => o.value === emblazonWeaponKey(weapon)));
  assert.ok(options.some(o => o.value === emblazonShieldKey(pc.shield!.name)));
  assert.deepEqual(emblazonArmamentOptions(sheet), [], 'needs the feat');
  const encounter = { id: 'emblazon', title: 'e', subtitle: '', description: '', severity: 'Low' as const, xpReward: 0, gridWidth: 8, gridHeight: 8, ambientLight: 'bright' as const, terrainTiles: [], pcSpawns: [{ x: 1, y: 1 }], enemies: [] };
  const actor = (emblazoned?: string) => initializeCombatants([{ ...pc, daily: { ...pc.daily, ...(emblazoned ? { emblazonedItemId: emblazoned } : {}) } }], encounter, []).find(c => c.side === 'pc')!;
  const target = { ...actor(), id: 'foe', side: 'enemy' as const, x: 2, y: 1 };
  const dmg = (a: ReturnType<typeof actor>) => planStrikeDamage(a, target, a.weapons.find(w => w.id === weapon.id)!, [a, target], 1, false, false, false, undefined, s => 1).baseDmg;
  assert.equal(dmg(actor(emblazonWeaponKey(weapon))), dmg(actor()) + 1);
  const shielded = actor(emblazonShieldKey(pc.shield!.name));
  assert.equal(effectiveShieldHardness(shielded), effectiveShieldHardness(actor()) + 1);
  // Emblazon Energy (level 8): 1d4 of an energy, 1d6 with a domain spell of that energy, instead of the status damage.
  const energyPc = { ...pc, level: 8, feats: [...pc.feats, classifyImportedFeat('Emblazon Energy', 'Class', 8)], focusSpells: [] as typeof pc.focusSpells };
  const fireRay = resolveSpellEntry('Fire Ray', 4, 'focus', 8, true);
  const fire = emblazonEnergyKey(weapon, 'fire');
  assert.ok(!options.some(o => o.value === fire), 'needs Emblazon Energy');
  assert.ok(emblazonArmamentOptions(energyPc).some(o => o.value === fire && o.label.includes('1d4 fire')));
  assert.ok(emblazonArmamentOptions({ ...energyPc, focusSpells: [fireRay] }).some(o => o.value === fire && o.label.includes('1d6 fire')));
  const energized = (focusSpells: typeof pc.focusSpells, chosen?: string) => {
    const a = initializeCombatants([{ ...energyPc, focusSpells, daily: { ...pc.daily, ...(chosen ? { emblazonedItemId: chosen } : {}) } }], encounter, []).find(c => c.side === 'pc')!;
    return planStrikeDamage(a, target, a.weapons.find(w => w.id === weapon.id)!, [a, target], 1, false, false, false, undefined, s => s).extraPackets.filter(p => p.type === 'fire').map(p => p.amount);
  };
  assert.deepEqual(energized([]), []);
  assert.deepEqual(energized([], fire), [4]);
  assert.deepEqual(energized([fireRay], fire), [6]);
  // The emblazon persists through daily preparations.
  assert.equal(refreshDailyResources(pc, { emblazonedItemId: emblazonWeaponKey(weapon) }).emblazonedItemId, emblazonWeaponKey(weapon));
}
console.log('Emblazon Armament passed');
