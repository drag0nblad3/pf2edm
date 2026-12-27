import assert from 'node:assert/strict';
import { classifyImportedFeat, resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { heightenSpell, buildCastOptions } from '../src/lib/spellcasting';
import { listCompendiumFeats, listCompendiumSpells } from '../src/lib/pf2eRulesCompendium';
import type { SpellcasterProfile } from '../src/types/pf2e';
import {paidAuraReview} from '../src/lib/rules/integration/compiledSpellAuras';
const spell = (name:string, rank=1, level=1) => resolveSpellEntry(name,rank,'arcane',level);
assert.deepEqual(spell('Daze',0).saveOutcomes?.criticalFailure.conditions,[{name:'Stunned',value:1}]);
assert.deepEqual(spell('Daze',0).saveOutcomes?.failure.conditions,[]);
// Native Command uses the ordered compulsion program (see placed Watchmage regression).
assert.equal(spell('Command').manualOnly,false);
assert.notEqual(spell('Runic Weapon').manualOnly,true);
assert.notEqual(spell('Bane').manualOnly,true);
assert.equal(spell('Bane').areaRadiusFt,10);
assert.equal(spell('Counter Performance').actions,'reaction');
assert.equal(spell('Heal Animal').actions,'variable');
// Reinforce Eidolon is a paid native program (summoner-l4.cases.ts) rather than a legacy condition marker.
assert.equal(spell('Reinforce Eidolon',0,5).conditionApplied,undefined);
assert.equal(spell('Reinforce Eidolon',0,5).manualOnly,false);
assert.notEqual(spell('Guidance',0).manualOnly,true);
// Bless is now a paid native aura rather than a legacy condition marker.
const blessing=resolveSpellEntry('Bless',1,'divine',1);
assert.equal(blessing.conditionApplied,undefined);
const blessReview=paidAuraReview(blessing);
assert.ok(blessReview);
assert.equal(blessReview.definition.radiusFt,15);
assert.equal(blessReview.durationSeconds,60);
assert.equal(spell('Harm').actions,'variable');
assert.equal(spell('Hydraulic Push').damageFormula,'3d6');
assert.equal(spell('Caustic Blast',0,3).damageFormula,'1d8');
assert.equal(spell('Needle Darts',0,3).persistentDamage?.formula,'2');
assert.equal(spell('Thunderstrike').damageComponents?.length,2);
assert.equal(heightenSpell(spell('Heal'),2).healFormula,'2d8+16');
assert.equal(heightenSpell(spell('Force Barrage'),3).damageFormula,'2d4+2');
const arc=spell('Electric Arc',0);
const caster: SpellcasterProfile={name:'Test',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{},slotsUsed:{},spells:[arc]};
const options=buildCastOptions({level:3,spellcasters:[caster]});
assert.equal(options[0].spell.damageFormula,'3d4');
const feats=listCompendiumFeats(f=>f.l<=4);
const spells=listCompendiumSpells(s=>s.r<=2);
assert.ok(feats.length>0 && spells.length>0);
for(const f of feats){
 const entry=classifyImportedFeat(f.n,'Class',f.l);
 assert.ok(entry.name && entry.summary);
 assert.notEqual(entry.ruleStatus,'custom',f.n);
}
for(const s of spells){
 const entry=resolveSpellEntry(s.n,s.t.includes('cantrip')?0:s.r,'arcane',4,Boolean(s.fo));
 assert.ok(entry.name && entry.description);
 assert.notEqual(entry.ruleStatus,'custom',s.n);
}
console.log('Low-level import and selected execution-metadata regressions:',feats.length,'feats,',spells.length,'spells.');

import {basicDamage,scaleBasicPackets,vitalSpellMode} from '../src/lib/spellEffects';
assert.equal(basicDamage(5,'success'),2);
assert.deepEqual(scaleBasicPackets([{amount:5,type:'electricity'},{amount:3,type:'sonic'}],'success').map(p=>p.amount),[2,1]);
assert.equal(vitalSpellMode('heal',{traits:['undead']},false),'damage');
assert.equal(vitalSpellMode('harm',{traits:['undead']},true),'heal');
assert.equal(vitalSpellMode('heal',{traits:['construct']},true),'none');

import {devisedForTarget,lowerFrightened,guidanceBonus,consumeGuidance,eligibleSpellstrike} from '../src/lib/playerRules';
assert.equal(devisedForTarget({devisedTargetId:'a',devisedRoll:4},'b'),undefined);
assert.equal(devisedForTarget({devisedTargetId:'a',devisedRoll:4},'a'),4);
assert.equal(lowerFrightened([{name:'Frightened',value:3}])[0].value,2);
assert.equal(lowerFrightened([{name:'Frightened',value:1}]).length,0);
assert.equal(guidanceBonus([{name:'Guidance'},{name:'Guidance Armed'}]),1);
assert.equal(guidanceBonus([{name:'Guidance'},{name:'Guidance Armed'}],1),0);
assert.deepEqual(consumeGuidance([{name:'Guidance'},{name:'Guidance Armed'},{name:'Guidance Immunity'}]),[{name:'Guidance Immunity'}]);
assert.equal(buildCastOptions({level:3,spellcasters:[caster,{...caster,spellDC:19}]}).length,2);
assert.equal(eligibleSpellstrike({...options[0],spell:spell('Ignition',0)}),true);
assert.equal(eligibleSpellstrike(options[0]),false);
const innate={...caster,castingType:'innate' as const,spells:[{...spell('Fear'),innateUsesPerDay:1}]};
const io=buildCastOptions({level:3,spellcasters:[innate]})[0];
assert.equal(buildCastOptions({level:3,spellcasters:[innate],daily:{innateUsed:{[io.key]:1}}})[0].usable,false);

import {effectiveRunicWeapon} from '../src/lib/playerRules';
import type {WeaponAttack} from '../src/types/pf2e';
const sword:WeaponAttack={id:'sword',name:'Sword',group:'sword',attackBonus:8,potency:0,damageDice:1,damageDie:8,damageBonus:4,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[]};
assert.equal(effectiveRunicWeapon(sword,1).attackBonus,9);
assert.equal(effectiveRunicWeapon(sword,1).damageDice,2);
assert.equal(effectiveRunicWeapon({...sword,potency:2,attackBonus:10,damageDice:3},1).damageDice,3);
assert.equal(effectiveRunicWeapon({...sword,potency:2,attackBonus:10},1).attackBonus,10);
assert.equal(effectiveRunicWeapon(sword,9).damageDice,4);
assert.equal(effectiveRunicWeapon({...sword,traits:['unarmed']},1).damageDice,1);

import {playerTurnActions,playerActionPayment,combineStrikePackets,magicShieldHardness} from '../src/lib/playerRules';
assert.deepEqual(playerTurnActions(0,0,true),{regular:3,quickened:true});
assert.deepEqual(playerTurnActions(1,2,true),{regular:2,quickened:false});
assert.equal(playerActionPayment(0,true,false,1,'ordinary'),null);
assert.equal(playerActionPayment(1,true,false,2,'strike'),null);
assert.equal(playerActionPayment(0,true,false,1,'strike',['strike','stride'])?.useQuickened,true);
assert.equal(playerActionPayment(0,true,false,1,'stride',['strike','stride'])?.useQuickened,true);
assert.equal(magicShieldHardness(1),5);assert.equal(magicShieldHardness(5),10);
assert.equal(spell('Shield',0,5).conditionApplied?.name,'Magic Shield');
assert.equal(spell('Shield',0,5).conditionApplied?.value,10);
const hits=[[{amount:8,type:'slashing',precision:2}],[{amount:10,type:'slashing',precision:4}]];
assert.equal(combineStrikePackets(hits,true).reduce((n,p)=>n+p.amount,0),16);
assert.equal(combineStrikePackets(hits,false).reduce((n,p)=>n+p.amount,0),18);

import {baneAffected,withinSpellAura} from '../src/lib/playerRules';
assert.deepEqual(baneAffected(['a'],[{id:'a',failed:true},{id:'b',failed:false},{id:'c',failed:true}]),['a','c']);
assert.equal(withinSpellAura(10,10,false),true);assert.equal(withinSpellAura(10,5,true),false);

import {medicineChoices} from '../src/lib/playerRules';
assert.equal(medicineChoices(0).length,0);assert.deepEqual(medicineChoices(4).map(t=>t.dc),[15,20]);

import {investigatorWeapon,strategicDice,swashbucklerPrecision,panacheAfterBravado,rangerPrecisionDice,furyRageDamage,vulnerabilityChoices,playerClassFeatures} from '../src/lib/playerRules';
assert.equal(investigatorWeapon({...sword,traits:['finesse']}),true);assert.equal(investigatorWeapon(sword),false);
assert.equal(strategicDice(9),3);assert.equal(swashbucklerPrecision(13,true),5);
assert.equal(panacheAfterBravado([],'failure','pc')[0].durationRounds,2);assert.equal(panacheAfterBravado([{name:'Panache'}],'failure','pc')[0].durationRounds,undefined);
assert.equal(rangerPrecisionDice(11,0),2);assert.equal(rangerPrecisionDice(11,1),0);
assert.equal(furyRageDamage(1,true,true),1);assert.equal(furyRageDamage(7,false,true),7);
assert.equal(vulnerabilityChoices(3,'failure',[{type:'fire',value:5}]).length,1);assert.equal(vulnerabilityChoices(3,'success',[{type:'fire',value:5}])[1].amount,5);
assert.deepEqual(playerClassFeatures('Investigator'),['Devise a Stratagem']);

import {knownKineticElements,blastElements,blastDamageDice} from '../src/lib/playerRules';
assert.deepEqual(knownKineticElements(['Single Gate (Fire)','Weapon Infusion','Air Cushion']),['fire']);
assert.equal(blastDamageDice(5),2);assert.equal(blastElements.earth.die,8);assert.equal(blastElements.air.range,60);

import {playerRecoveryDC,panacheSpeedBonus,stylishBonus,rageDamageProfile,canQuickTemper} from '../src/lib/playerRules';
assert.equal(playerRecoveryDC(2,true),11);assert.equal(panacheSpeedBonus(3),10);assert.equal(panacheSpeedBonus(19),30);assert.equal(stylishBonus(9),2);
assert.deepEqual(rageDamageProfile(7,'Spirit Instinct',false,'spirit'),{damage:7,damageType:'spirit'});
assert.equal(rageDamageProfile(15,'Giant Instinct',false,'normal').damage,2);
assert.equal(canQuickTemper(true,[]),false);assert.equal(canQuickTemper(false,[{name:'Encumbered'}]),false);assert.equal(canQuickTemper(false,[]),true);

import {additionalCircumstanceBonus,canOfferReaction,championReactionInRange} from '../src/lib/playerRules';
assert.equal(additionalCircumstanceBonus(1,2),1);assert.equal(additionalCircumstanceBonus(4,2),0);
assert.equal(canOfferReaction({reactionAvailable:true,defeated:false,conditions:[]}),true);
assert.equal(canOfferReaction({reactionAvailable:true,defeated:false,conditions:[{name:'Dying'}]}),false);
assert.equal(championReactionInRange(15,15,false,false),true);assert.equal(championReactionInRange(15,20,false,false),false);assert.equal(championReactionInRange(5,5,true,false),false);

import {initialHeldEquipment,weaponReady,weaponHeld,availableHands,equipWeapon,equipShield,canReloadWeapon,canDualWield} from '../src/lib/playerRules';
const bow:WeaponAttack={...sword,id:'bow',name:'Shortbow',group:'bow',isRanged:true,handsRequired:1,attackHands:2};
const great:WeaponAttack={...sword,id:'great',name:'Greatsword',handsRequired:2};
const startHands=initialHeldEquipment([sword,bow],true);
assert.equal(startHands.freeHands,0);assert.equal(weaponHeld(startHands,sword),true);assert.equal(weaponReady(startHands,bow),false);
assert.equal(equipWeapon(startHands,bow,true),null);
const noShield={...startHands,...equipShield(startHands,false)};
assert.equal(availableHands(noShield),1);const bowAndSword={...noShield,...equipWeapon(noShield,bow,true)};assert.equal(weaponReady(bowAndSword,bow),false);
const bowOnly={...bowAndSword,...equipWeapon(bowAndSword,sword,false)};assert.equal(weaponReady(bowOnly,bow),true);
assert.equal(initialHeldEquipment([great],true).shieldHeld,false);assert.equal(canDualWield(great),false);assert.equal(canDualWield({...sword,traits:['two-hand d10']}),true);
assert.equal(canReloadWeapon(bowAndSword,bow),false);

// Barbarian level 1–3: explicit Rage choice and paid Moment of Clarity.
import * as barbarianRules from '../src/lib/playerRules';
assert.equal(barbarianRules.recordedDragonRageType('Dragon Instinct (Diabolic)'), 'fire');
assert.equal(barbarianRules.recordedDragonRageType('Dragon Instinct (Omen)'), 'mental');
assert.equal(barbarianRules.recordedDragonRageType('Dragon Instinct'), undefined);
assert.equal(barbarianRules.recordedDragonRageType('Dragon Instinct (Omen and Horned)'), undefined);
assert.deepEqual(barbarianRules.rageDamageProfile(1,'Dragon Instinct (Empyreal)',false,'dragon','spirit'),{damage:4,damageType:'spirit'});
assert.deepEqual(barbarianRules.rageDamageProfile(3,'Dragon Instinct (Diabolic)',true,'dragon','fire'),{damage:2,damageType:'fire'});
assert.equal(barbarianRules.canConcentrateWhileRaging({conditions:[{name:'Raging'}]},['concentrate'],'cast-a-spell'),false);
assert.equal(barbarianRules.canConcentrateWhileRaging({conditions:[{name:'Raging'}]},['concentrate'],'seek'),true);
assert.equal(barbarianRules.canConcentrateWhileRaging({conditions:[{name:'Raging'}]},['concentrate','rage'],'moment-of-clarity'),true);
assert.equal(barbarianRules.canConcentrateWhileRaging({conditions:[{name:'Raging'},{name:'Moment of Clarity'}]},['concentrate'],'cast-a-spell'),true);
assert.equal(barbarianRules.canDemoralizeWhileRaging({className:'Barbarian',level:1,conditions:[{name:'Raging'},{name:'Moment of Clarity'}],feats:[]}),true);
assert.equal(classifyImportedFeat('Moment of Clarity','Class',1).combatActionKey,'moment_of_clarity');

assert.equal(barbarianRules.recordedDragonRageType('Dragon Instinct (Rime)'), 'cold');
assert.equal(barbarianRules.recordedElementalRageType('Elemental Instinct (Air, Slashing)'), 'slashing');
assert.equal(barbarianRules.recordedElementalRageType('Elemental Instinct (Fire, Cold)'), undefined);
assert.deepEqual(barbarianRules.rageDamageProfile(3,'Elemental Instinct (Water, Cold)',true,'elemental','cold'),{damage:2,damageType:'cold'});
const barbarianActor={side:'pc' as const,className:'Barbarian',level:2,feats:[classifyImportedFeat('Acute Vision','Class',1),classifyImportedFeat('Furious Finish','Class',2)],conditions:[{name:'Raging' as const,durationRounds:7}],vision:'normal' as const};
assert.equal(barbarianRules.effectiveRageVision(barbarianActor),'darkvision');
assert.equal(barbarianRules.effectiveRageVision({...barbarianActor,conditions:[]}),'normal');
assert.equal(barbarianRules.furiousFinishBonus(barbarianActor),7);
assert.equal(classifyImportedFeat('Furious Finish','Class',2).combatActionKey,'furious_finish');

const spiritActor={side:'pc' as const,className:'Barbarian',playerSubclass:'Spirit Instinct',rageDamageMode:'spirit' as const,conditions:[{name:'Raging' as const}]};
const spiritWeapon={isRanged:false} as import('../src/types/pf2e').WeaponAttack;
assert.equal(barbarianRules.spiritRageGhostTouch(spiritActor,spiritWeapon),true);
assert.equal(barbarianRules.spiritRageGhostTouch({...spiritActor,conditions:[]},spiritWeapon),false);
assert.equal(barbarianRules.spiritRageGhostTouch(spiritActor,{...spiritWeapon,isRanged:true}),false);

const giantActor={side:'pc' as const,className:'Barbarian',playerSubclass:'Giant Instinct',playerSpecials:[]};
assert.equal(barbarianRules.titanMaulerWeapon(giantActor,{...spiritWeapon,titanMaulerOversized:true}),true);
assert.equal(barbarianRules.titanMaulerWeapon(giantActor,spiritWeapon),false);
assert.equal(barbarianRules.titanMaulerWeapon({...giantActor,playerSubclass:'Fury Instinct'},{...spiritWeapon,titanMaulerOversized:true}),false);
import {projectCombatConditions as projectBarbarianConditions} from '../src/lib/rules/integration/combatConditionProjection';
const titanWeapon={...spiritWeapon,id:'titan-weapon',titanMaulerOversized:true as const};
assert.equal(projectBarbarianConditions({...giantActor,weapons:[titanWeapon],conditions:[],heldWeaponHands:{'titan-weapon':2}}).some(c=>c.name==='clumsy'&&c.value===1),true);
assert.equal(projectBarbarianConditions({...giantActor,weapons:[titanWeapon],conditions:[],heldWeaponHands:{}}).some(c=>c.name==='clumsy'),false);

import {bestialRageWeapons,bestialWeaponAvailable,recordedAnimalInstinct} from '../src/lib/rules/integration/bestialRage';
assert.equal(recordedAnimalInstinct('Animal Instinct (Bear)'), 'bear');
assert.equal(recordedAnimalInstinct('Animal Instinct (Unknown)'), undefined);
const bestial=bestialRageWeapons({className:'Barbarian',subclass:'Animal Instinct (Bear)',specials:[],weapons:[],attributes:{str:4,dex:1,con:3,int:0,wis:0,cha:0},level:1});
assert.deepEqual(bestial.map(w=>[w.damageDie,w.damageType,w.attackBonus]),[[10,'piercing',7],[6,'slashing',7]]);
assert.equal(bestialWeaponAvailable({className:'Barbarian',playerSubclass:'Animal Instinct (Bear)',conditions:[]},bestial[0]),false);
assert.equal(bestialWeaponAvailable({className:'Barbarian',playerSubclass:'Animal Instinct (Bear)',conditions:[{name:'Raging'}]},bestial[0]),true);
assert.equal(bestialWeaponAvailable({className:'Barbarian',playerSubclass:'Animal Instinct (Bear)',conditions:[{name:'Raging'}]},{...bestial[0],bestialRageAttack:undefined,traits:[]}),false);

const windActor={...barbarianActor,conditions:[],rageTempCooldown:3,feats:[classifyImportedFeat('Second Wind','Class',2)]};
assert.equal(barbarianRules.canSecondWind(windActor),true);
assert.equal(barbarianRules.canSecondWind({...windActor,rageTempCooldown:0}),false);
assert.equal(barbarianRules.canSecondWind({...windActor,conditions:[{name:'Fatigued'}]}),false);
const rageFatigue=barbarianRules.applyRageFatigue([]);
assert.equal(rageFatigue[0].sourceId,barbarianRules.rageFatigueSource);
assert.deepEqual(barbarianRules.recoverRageFatigue(rageFatigue,false),[]);
assert.deepEqual(barbarianRules.recoverRageFatigue(rageFatigue,true),[{name:'Fatigued'}]);
assert.deepEqual(barbarianRules.recoverRageFatigue([{name:'Fatigued'}],false),[{name:'Fatigued'}]);

const dragonFeatActor={...barbarianActor,playerSubclass:'Dragon Instinct (Diabolic)',playerSpecials:[],feats:[classifyImportedFeat('Draconic Arrogance','Class',1)]};
import {inheritedEffectSaveModifiers} from '../src/lib/rules/imports/inheritedCheckEffects';
const dragonSaveOwner={id:'dragon-feat',...dragonFeatActor};
assert.equal(inheritedEffectSaveModifiers(dragonSaveOwner,'will',['emotion']).candidates[0]?.value,2);
assert.equal(inheritedEffectSaveModifiers(dragonSaveOwner,'will',['fear']).candidates.length,0);
assert.equal(inheritedEffectSaveModifiers({...dragonSaveOwner,conditions:[]},'will',['emotion']).candidates.length,0);
const superstitionActor={...dragonFeatActor,playerSubclass:'Superstition Instinct',feats:[]};
assert.equal(barbarianRules.barbarianEffectSaveBonus(superstitionActor,[],true),2);
assert.equal(barbarianRules.barbarianEffectSaveBonus(superstitionActor,[],false),0);
const adrenalineActor={...barbarianActor,feats:[classifyImportedFeat('Adrenaline Rush','Class',1)]};
assert.equal(barbarianRules.adrenalineRushBonus(adrenalineActor,'athletics','escape'),1);
assert.equal(barbarianRules.adrenalineRushBonus(adrenalineActor,'acrobatics','escape'),0);
assert.equal(barbarianRules.adrenalineRushBonus(adrenalineActor,'athletics','climb'),0);
assert.deepEqual(['criticalFailure','failure','success','criticalSuccess'].map(d=>barbarianRules.shakeItOffReduction(d as import('../src/types/pf2e').DegreeOfSuccess)),[0,1,2,3]);
assert.equal(classifyImportedFeat('Shake it Off','Class',2).combatActionKey,'shake_it_off');

assert.equal(barbarianRules.rageDamageProfile(1,'Superstition Instinct',false).damage,3);
assert.equal(barbarianRules.rageDamageProfile(3,'Superstition Instinct',false,undefined,undefined,true).damage,4);
assert.equal(barbarianRules.witnessedSpellcaster({witnessedSpellcasters:{mage:1}},'mage',600),true);
assert.equal(barbarianRules.witnessedSpellcaster({witnessedSpellcasters:{mage:1}},'mage',601),false);
assert.equal(barbarianRules.superstitionRageHealing({...superstitionActor,tempHp:0},6),6);
assert.equal(barbarianRules.superstitionRageHealing({...superstitionActor,tempHp:0,superstitionHealCooldown:1},6),0);

assert.deepEqual(barbarianRules.elementalEvolutionOptions('Elemental Instinct (Air, Slashing)'),['electricity','cold']);
assert.deepEqual(barbarianRules.elementalEvolutionOptions('Elemental Instinct (Fire, Fire)'),['cold']);
assert.deepEqual(barbarianRules.elementalRageChoices({...barbarianActor,playerSubclass:'Elemental Instinct (Air, Slashing)',feats:[{...classifyImportedFeat('Elemental Evolution','Class',2),extra:'cold'}]}),['slashing','cold']);
assert.deepEqual(barbarianRules.elementalRageChoices({...barbarianActor,playerSubclass:'Elemental Instinct (Air, Slashing)',feats:[{...classifyImportedFeat('Elemental Evolution','Class',2),extra:'acid'}]}),['slashing']);
assert.equal(barbarianRules.recordedDragonRageType('Dragon Instinct (Omen) Time Sense'),'mental');
