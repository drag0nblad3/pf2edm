import {vialMax,ensureDailyResources} from '../src/lib/dailyResources';
import {formulaGrantPools,grantedFormulaOptions} from '../src/lib/campaigns/formulas';
import {ALCHEMICAL_SCIENCES} from '../src/lib/alchemistClass';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {projectNamedLoreRankFloor,projectClassFeatLores,advanceAdditionalLores} from '../src/lib/rules/exploration/skillTrainingFeats';
import {classStanceState} from '../src/lib/earlyClassFeatures';
import {courageAuraReaches,classFeatSpatialSaveModifiers,ownsAuraOfCourage} from '../src/lib/rules/combat/classFeatPassives';
import {applyCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {classFeatHazardSearch,classFeatRecallModifiers,classFeatTrapDisableRank,classFeatRangedStrikeTargetDC} from '../src/lib/rules/combat/classFeatPassives';
import {classFeatSkillGrantRecords,classFeatSkillRankFloors} from '../src/lib/classFeatSkillGrants';
import {classFeatSpellAttackDefense,classFeatOpposedAttackDegree} from '../src/lib/rules/combat/classFeatPassives';
import {swimCheckDegree} from '../src/lib/rules/combat/skillActionContributions';
import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {familiarAbilityCountFor} from '../src/lib/restTracking';
import {classFeatSaveModifiers,ignoresClassFeatTerrain,classFeatSwimSpeed,supernaturalSensesActive,shieldedStrideActive} from '../src/lib/rules/combat/classFeatPassives';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {longJumpDC,horizontalLeapDistance,longJumpDistance} from '../src/lib/rules/combat/jumping';
import {classFeatMovementReactionDefense,classFeatSwimEqualsLand} from '../src/lib/rules/combat/classFeatPassives';
import {movementSuppressesReactions} from '../src/lib/rules/integration/legacyReactiveStrike';
import {inheritedResistance} from '../src/lib/rules/imports/inheritedResistance';
import {druidPoisonResistance} from '../src/lib/playerRules';
import {reconcileClassFeatFocusGrants} from '../src/lib/rules/spellcasting/classFeatFocusGrants';
import {applyFamiliarStats,familiarOwnerStatistics} from '../src/lib/characterCompanionStats';
import {reconcileClassFamiliarGrant,nativeEidolonEvolutionStats,rescaleCompanionToLevel} from '../src/lib/pf2eCompanions';
import {applySaveFeatures as applyPassiveSaveFeatures,getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {persistentRecoveryDC as passiveRecoveryDC,settlePersistentRecovery as settlePassiveRecovery} from '../src/lib/rules/integration/persistentDamage';
import {planPreparedAid as planClassFeatAid} from '../src/lib/rules/integration/preparedAid';
import {wieldedParryWeapon,weaponParryAC,reconcileWeaponParry,weaponParrySplashImmune} from '../src/lib/rules/traits/weaponParry';
import {weaponParryRequest} from '../src/lib/rules/integration/weaponParryAction';
import {classFeatGroundDefense,classFeatHarderFall} from '../src/lib/rules/combat/classFeatPassives';
import {ordinaryTripDamageProfile} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {appendClassFeatFocusGrants} from '../src/lib/rules/spellcasting/classFeatFocusGrants';
import type {SpellEntry} from '../src/types/pf2e';

export function runEarlyClassFeatGrantCases(fixtures: {base:Combatant;magusC:Combatant;weapon:WeaponAttack;target:Combatant;engineEncounter:import('../src/types/pf2e').CombatEncounterData;engineGeometry:Parameters<typeof dispatchCombatAction>[3]}){
const {base,magusC,weapon,target,engineEncounter,engineGeometry}=fixtures;
// Shared Familiar feat: normal builder acquisition grants a familiar even when
// the optional companion form is off, including ordinary level-2 caster slots.
for(const className of ['Magus','Sorcerer','Thaumaturge','Wizard']){
 const draft=createRecommendedDraft(className,2);
 const base={...draft,attachCompanion:false,selectedFeats:[]};
 const without=buildCharacterSheetFromDraft(base);
 assert.equal(without.companions?.some(c=>c.kind==='familiar'),false,className+' without grant');
 const withFeat=buildCharacterSheetFromDraft({...base,selectedFeats:['Familiar']});
 assert.ok(withFeat.feats.some(f=>f.publishedFeatSourceId==='feats:bcxIg7wi8ZAhvhOD'&&f.slot),className+' acquired exact source');
 assert.equal(withFeat.companions?.filter(c=>c.kind==='familiar').length,1,className+' familiar grant');
 assert.equal(familiarAbilityCountFor(withFeat),2);
 const improved=buildCharacterSheetFromDraft({...base,level:4,selectedFeats:['Familiar','Enhanced Familiar']});
 assert.equal(improved.companions?.filter(c=>c.kind==='familiar').length,1);
 assert.equal(familiarAbilityCountFor(improved),4);
}

// Source-owned specialized familiar acquisition, fixed forms, and ordinary
// daily prep/rescaling all use the shared familiar profile and stat projection.
for(const [className,feat,subtype,choices] of [
 ['Necromancer','Undead Familiar','Undead',1],
 ['Runesmith','Glyph Familiar','Glyph',1],
 ['Alchemist','Alchemical Familiar','Alchemical',2],
] as const){
 const draft={...createRecommendedDraft(className,2),attachCompanion:false,selectedFeats:[feat]};
 const sheet=buildCharacterSheetFromDraft(draft);
 assert.ok(sheet.feats.some(f=>f.name===feat),className+' feat acquisition');
 const familiar=sheet.companions?.find(c=>c.kind==='familiar');
 assert.ok(familiar,className+' native familiar');
 assert.equal(familiar.subtype,subtype);
 assert.equal(familiarAbilityCountFor(sheet),choices);
 assert.equal(reconcileClassFamiliarGrant(sheet).companions?.filter(c=>c.kind==='familiar').length,1);
 const stats=familiarOwnerStatistics({...familiar,dailyAbilities:['Dragon']},sheet);
 assert.ok(stats.traits.includes(subtype==='Undead'?'undead':'construct'));
 assert.ok(!stats.traits.includes('dragon'));
 if(subtype==='Undead'){
  assert.ok(stats.voidHealing);
  for(const type of ['bleed','death-effects','disease','mental','poison'])assert.ok(stats.immunities?.includes(type));
 }else if(subtype==='Glyph'){
  assert.equal(stats.alternateSpeeds.fly,25);
  assert.equal(familiar.maxHp,14);
  assert.equal(applyFamiliarStats({...familiar,dailyAbilities:['Tough']},2).maxHp,14);
  assert.equal(rescaleCompanionToLevel(familiar,3,sheet.maxHp,sheet.ac).maxHp,21);
 }else{
  assert.ok(stats.immunities?.includes('poison'));
  assert.equal(familiar.maxHp,10);
 }
}

// Exact feat-granted focus acquisitions use the ordinary native focus list.
// Test representative normal builder routes; individual spell effects are
// owned and verified separately by their spell runtime workstreams.
for(const name of ['Triple Time','Rallying Anthem']){
 const draft=createRecommendedDraft('Bard',4);
 const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:[name]});
 const option=buildCastOptions(sheet).find(o=>o.spell.name===name);
 assert.ok(option&&option.kind==='cantrip'&&option.remaining===Infinity,name);
 const without=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
 assert.equal(sheet.focusPointsMax,without.focusPointsMax);
}
const summonerFeatDraft=createRecommendedDraft('Summoner',4);
const summonerGrants=buildCharacterSheetFromDraft({...summonerFeatDraft,selectedFeats:['Reinforce Eidolon','Lifelink Surge']});
assert.ok(summonerGrants.focusSpells.some(s=>s.name==='Reinforce Eidolon'&&s.isCantrip));
assert.ok(summonerGrants.focusSpells.some(s=>s.name==='Lifelink Surge'&&!s.isCantrip));
assert.equal(summonerGrants.focusPointsMax,2);
// Native advanced choices and level-up choice ownership use the same Warden grant table.
const advancedRanger=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:['Initiate Warden','Advanced Warden'],rangerWardenSpells:['Gravity Weapon'],rangerAdvancedWardenSpells:['Soothing Mist']});
assert.ok(advancedRanger.focusSpells.some(s=>s.name==='Gravity Weapon'));
assert.ok(advancedRanger.focusSpells.some(s=>s.name==='Soothing Mist'&&s.publishedSpellSourceId==='spells:RGBZrVRIEDb2G48h'));
assert.equal(advancedRanger.focusPointsMax,2);
assert.ok(advancedRanger.spellcasters.some(sc=>sc.name==='Warden Spells (Primal)'));
const noInitiate=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:['Advanced Warden'],rangerAdvancedWardenSpells:['Soothing Mist']});
assert.ok(!noInitiate.focusSpells.some(s=>s.name==='Soothing Mist'));
const rangerFeatDraft=createRecommendedDraft('Ranger',4);
const rangerGrants=buildCharacterSheetFromDraft({...rangerFeatDraft,rangerWardenSpells:[],selectedFeats:['Animal Companion (Ranger)','Heal Companion','Magic Hide']});
assert.ok(rangerGrants.focusSpells.some(s=>s.name==='Heal Companion'));
assert.ok(rangerGrants.focusSpells.some(s=>s.name==='Magic Hide'));
assert.equal(rangerGrants.focusPointsMax,2);
const noCompanion=buildCharacterSheetFromDraft({...rangerFeatDraft,attachCompanion:false,rangerWardenSpells:[],selectedFeats:['Heal Companion','Magic Hide']});
assert.ok(!noCompanion.focusSpells.some(s=>['Heal Companion','Magic Hide'].includes(s.name)));

// Campaign-owned class passives accept old sheets without source stamps.
const passiveOwner=(className:string,name:string,level:number,extra:Partial<Combatant>={})=>({...magusC,className,level,side:'pc',masterCombatantId:undefined,feats:[{id:'campaign:'+name,name,level,category:'Class'}],conditions:[],...extra} as Combatant);
// Low-level movement feat clauses use the same preview, resolution and typed AC paths.
// Trap Finder uses source hazard traits and the actual Thievery rank.
const trapDefender=passiveOwner('Rogue','Trap Finder',1,{skillRanks:{thievery:2}});
const masterTrapDefender={...trapDefender,level:7,skillRanks:{thievery:6 as const}};
assert.equal(classFeatSaveModifiers(trapDefender,['fire'],['trap'])[0]?.value,1);
assert.equal(classFeatSaveModifiers(masterTrapDefender,['fire'],['trap'])[0]?.value,2);
assert.deepEqual(classFeatSaveModifiers(trapDefender,['trap'],['haunt']),[]);
assert.deepEqual(classFeatSaveModifiers({...trapDefender,feats:[]},['fire'],['trap']),[]);
const trapAc=(a:Combatant,trapAttack:boolean,extraCircumstanceAC=0)=>getEffectiveAC(a,null,[a],new Map(),{trapAttack,extraCircumstanceAC}).ac;
const masterWithoutFeat={...masterTrapDefender,feats:[]};
assert.equal(trapAc(masterTrapDefender,true),trapAc(masterWithoutFeat,true)+2);
assert.equal(trapAc(masterTrapDefender,false),trapAc(masterWithoutFeat,false));
assert.equal(trapAc(masterTrapDefender,true,4),trapAc(masterWithoutFeat,true,4));
assert.equal(classFeatTrapDisableRank(masterTrapDefender,['trap'],6),8);
assert.equal(classFeatTrapDisableRank(masterTrapDefender,['haunt'],6),6);
assert.equal(classFeatTrapDisableRank(trapDefender,['trap'],2),2);
assert.equal(classFeatTrapDisableRank({...masterTrapDefender,feats:[]},['trap'],6),6);
const leaf=passiveOwner('Monk','Dancing Leaf',2,{speedFt:25});
assert.equal(horizontalLeapDistance(leaf),horizontalLeapDistance({...leaf,feats:[]})+5);
assert.equal(longJumpDistance(leaf,20,'success'),longJumpDistance({...leaf,feats:[]},20,'success')+5);
assert.equal(classFeatMovementReactionDefense(passiveOwner('Monk','Guarded Movement',4),true)[0]?.value,4);
assert.deepEqual(classFeatMovementReactionDefense(passiveOwner('Monk','Guarded Movement',4),false),[]);
assert.deepEqual(classFeatMovementReactionDefense(passiveOwner('Fighter','Guarded Movement',4),true),[]);
assert.equal(classFeatSwimEqualsLand(passiveOwner('Inventor','Diving Armor',4,{armorCheck:undefined})),false);
const mobile=passiveOwner('Rogue','Mobility',2);
assert.equal(movementSuppressesReactions(mobile,'swim',10,20,true),true);
assert.equal(movementSuppressesReactions(mobile,'swim',10,20,false),false);
assert.equal(movementSuppressesReactions(mobile,'climb',15,20,true),false);
const shieldMover=passiveOwner('Fighter','Shielded Stride',4,{shieldHeld:true,conditions:[{name:'Shield Raised'}]});
assert.equal(movementSuppressesReactions(shieldMover,'fly',10,20,true),true);
assert.equal(movementSuppressesReactions(shieldMover,'climb',10,20,true),false);
const harderFall=passiveOwner('Rogue','The Harder They Fall',4,{sneakAttackDice:1,sneakAttackDie:6});
assert.equal(classFeatHarderFall(harderFall,true),true);
assert.equal(classFeatHarderFall(harderFall,false),false);
assert.equal(classFeatHarderFall({...harderFall,feats:[]},true),false);
assert.deepEqual(ordinaryTripDamageProfile(harderFall,'success',false,true),{baseDie:6,precisionDice:0,precisionSides:6});
assert.deepEqual(ordinaryTripDamageProfile(harderFall,'criticalSuccess',false,true),{baseDie:6,precisionDice:1,precisionSides:6});
assert.equal(ordinaryTripDamageProfile(harderFall,'success',false,false).baseDie,0);
assert.equal(ordinaryTripDamageProfile(harderFall,'criticalSuccess',false,false).precisionDice,0);
assert.equal(ordinaryTripDamageProfile(harderFall,'failure',false,true).baseDie,0);
const sunFeat={...classifyImportedFeat('Sun Blade','Class',4),slot:'Class Feat 4'};
const sunSpells:SpellEntry[]=[];
appendClassFeatFocusGrants('Champion',4,[sunFeat],sunSpells);
assert.ok(sunSpells.some(s=>s.publishedSpellSourceId==='spells:pMTltbI3S3UIuFaR'&&s.isFocus&&!s.isCantrip));
appendClassFeatFocusGrants('Champion',4,[sunFeat],sunSpells);
assert.equal(sunSpells.length,1);
const prematureSun:SpellEntry[]=[];
appendClassFeatFocusGrants('Champion',2,[sunFeat],prematureSun);
assert.equal(prematureSun.length,0);
const resilient=passiveOwner('Cleric','Resilient Mind',2);
assert.equal(classFeatSaveModifiers(resilient,['mental'],['undead'])[0]?.value,2);
assert.equal(classFeatSaveModifiers(resilient,['mental'],['human'])[0]?.value,1);
assert.deepEqual(classFeatSaveModifiers(resilient,['fire'],['undead']),[]);
assert.equal(ignoresClassFeatTerrain(passiveOwner('Druid','Forest Passage',4),{terrain:'difficult',ancestryTerrainCause:'foliage'} as any),true);
assert.equal(ignoresClassFeatTerrain(passiveOwner('Druid','Shore Step',1),{terrain:'water',shallowWater:true} as any),true);
assert.equal(classFeatSwimSpeed(passiveOwner('Druid','Natural Swimmer',4)),15);
assert.equal(supernaturalSensesActive(passiveOwner('Barbarian','Supernatural Senses',4,{conditions:[{name:'Raging'}]})),true);
assert.equal(shieldedStrideActive(passiveOwner('Fighter','Shielded Stride',4,{shieldHeld:true,conditions:[{name:'Shield Raised'}]})),true);

// Conditional athlete speeds share the native movement budget and the
// ordinary jump check DC. The feat is inert without its live condition.
const rageAthlete=passiveOwner('Barbarian','Raging Athlete',4,{speedFt:25,skillRanks:{athletics:4},conditions:[{name:'Raging'}]});
assert.equal(movementAllowanceFt(rageAthlete,[rageAthlete],'climb'),movementAllowanceFt(rageAthlete,[rageAthlete],'stride'));
assert.equal(movementAllowanceFt(rageAthlete,[rageAthlete],'swim'),movementAllowanceFt(rageAthlete,[rageAthlete],'stride'));
assert.equal(longJumpDC(rageAthlete),5);
assert.equal(horizontalLeapDistance(rageAthlete),15);
assert.equal(longJumpDC({...rageAthlete,conditions:[]}),15);
const flairAthlete=passiveOwner('Swashbuckler','Flamboyant Athlete',4,{speedFt:25,skillRanks:{athletics:4},conditions:[{name:'Panache'}]});
assert.equal(movementAllowanceFt(flairAthlete,[flairAthlete],'climb'),Math.floor(movementAllowanceFt(flairAthlete,[flairAthlete],'stride')/2));
assert.equal(longJumpDC(flairAthlete),5);
assert.equal(longJumpDC({...flairAthlete,skillRanks:{athletics:2}}),15);
assert.equal(classFeatSaveModifiers(passiveOwner('Bard','Well-Versed',1),['sonic'])[0]?.value,1);
assert.equal(classFeatSaveModifiers(passiveOwner('Druid','Fire Resistance',4),['fire'])[0]?.value,1);
assert.equal(classFeatSaveModifiers(passiveOwner('Alchemist','Poison Resistance',2),['poison'])[0]?.value,1);

// Resistance is resolved from the same acquired feat on a legacy campaign sheet.
assert.equal(druidPoisonResistance(passiveOwner('Alchemist','Poison Resistance',4)),2);
assert.equal(druidPoisonResistance(passiveOwner('Druid','Poison Resistance',2)),1);
assert.equal(inheritedResistance(passiveOwner('Druid','Fire Resistance',4),'feats:qbH9ns3HMYBxIvEQ'),2);
assert.equal(inheritedResistance(passiveOwner('Psychic','Mental Buffer',3),'feats:UtRW3hYBTFG8HQLh'),1);
assert.equal(druidPoisonResistance(passiveOwner('Fighter','Poison Resistance',4)),0);

const baseBardGrant=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',4),selectedFeats:[]});
const laterBardGrant={...baseBardGrant,feats:[...baseBardGrant.feats,{...classifyImportedFeat('Triple Time','Class',4),slot:'Class Feat 4'}]};
const laterBard=reconcileClassFeatFocusGrants(laterBardGrant);
assert.ok(buildCastOptions(laterBard).some(o=>o.spell.name==='Triple Time'&&o.kind==='cantrip'));
assert.equal(laterBard.focusPointsMax,baseBardGrant.focusPointsMax);
assert.deepEqual(reconcileClassFeatFocusGrants(laterBard),laterBard);
const baseMagusGrant=buildCharacterSheetFromDraft({...createRecommendedDraft('Magus',2),attachCompanion:false,selectedFeats:[]});
const laterMagus=reconcileClassFamiliarGrant({...baseMagusGrant,feats:[...baseMagusGrant.feats,{...classifyImportedFeat('Familiar','Class',2),slot:'Class Feat 2'}]});
assert.equal(laterMagus.companions?.filter(c=>c.kind==='familiar').length,1);
assert.deepEqual(reconcileClassFamiliarGrant(laterMagus),laterMagus);
const evolved=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',2),attachCompanion:true,companionKind:'eidolon',selectedFeats:['Expanded Senses','Alacritous Action']});
const eidolon=evolved.companions?.find(c=>c.kind==='eidolon');
assert.ok(eidolon);
assert.equal(nativeEidolonEvolutionStats(evolved,eidolon!).speedFt,eidolon!.speedFt+10);
assert.equal(nativeEidolonEvolutionStats(evolved,eidolon!).vision,'darkvision');
assert.equal(nativeEidolonEvolutionStats(evolved,eidolon!).senseRanges?.scent,30);
{
 const feat=(name:string,id:string,level:number)=>({id,name,category:'Class' as const,level,summary:'',ruleStatus:'custom' as const,publishedFeatSourceId:id,slot:'Class Feat '+level});
 const amphibious=feat('Amphibious Form','feats:U6lS758rtYGR6aw9',2);
 const vibration=feat('Vibration Sense','feats:TgYs2m9scSyEJwdr',4);
 const owner={...evolved,level:4,feats:[...evolved.feats,amphibious,vibration]};
 const stats=nativeEidolonEvolutionStats(owner,eidolon!);
 assert.equal(stats.alternateSpeeds?.swim,Math.min(stats.speedFt,25));
 assert.equal(stats.aquaticBreathing,'amphibious');
 assert.ok(stats.traits?.includes('amphibious'));
 assert.equal(stats.senseRanges?.tremorsense,30);
 assert.equal(stats.senseRanges?.wavesense,30);
 const land=nativeEidolonEvolutionStats({...owner,feats:[vibration]},eidolon!);
 assert.equal(land.senseRanges?.tremorsense,30);
 assert.equal(land.senseRanges?.wavesense,undefined);
 assert.equal(land.alternateSpeeds?.swim,undefined);
 assert.equal(nativeEidolonEvolutionStats({...owner,feats:[{...amphibious,publishedFeatSourceId:'feats:wrong'}]},eidolon!).alternateSpeeds?.swim,undefined);
 assert.equal(nativeEidolonEvolutionStats({...owner,level:2},eidolon!).senseRanges?.tremorsense,undefined);
}
// Evolutions that change the eidolon's attacks, with the player's saved choice.
{
 const evolve=(name:string,level:number,extra?:string)=>({...classifyImportedFeat(name,'Class',level),slot:'Class Feat '+level,...(extra?{extra}:{})});
 const owner={...evolved,level:4,feats:[evolve('Energy Heart',1,'Secondary attack: Fire'),evolve('Dual Energy Heart',4,'Cold'),evolve('Ranged Combatant',2,'Spirit'),evolve('Bloodletting Claws',4)]};
 const stats=nativeEidolonEvolutionStats(owner,eidolon!),[first,second,ranged]=stats.weapons!;
 assert.deepEqual([first.damageType,first.critPersistentDamage],[eidolon!.weapons[0].damageType,['slashing','piercing'].includes(first.damageType)?{formula:'1d6+1',type:'bleed'}:undefined]);
 assert.deepEqual([second.damageType,second.traits.at(-1),second.critPersistentDamage],['fire','Versatile cold',undefined]);
 assert.deepEqual([ranged.isRanged,ranged.rangeIncrementFt,ranged.damageDie,ranged.damageType],[true,30,4,'spirit']);
 assert.deepEqual(stats.resistances,[{type:'fire',value:2},{type:'cold',value:2}]);
 const resistance=evolve('Energy Resistance',8);
 const advanced={...owner,level:8,feats:[...owner.feats,resistance]};
 assert.deepEqual(nativeEidolonEvolutionStats(advanced,eidolon!).resistances,[{type:'fire',value:8},{type:'cold',value:8}]);
 assert.deepEqual(nativeEidolonEvolutionStats({...advanced,level:7},eidolon!).resistances,[{type:'fire',value:3},{type:'cold',value:3}]);
 assert.equal(nativeEidolonEvolutionStats({...advanced,feats:[resistance]},eidolon!).resistances,undefined);
 const hulking=evolve('Hulking Size',8), large=nativeEidolonEvolutionStats({...advanced,feats:[...advanced.feats,hulking]},eidolon!);
 assert.equal(large.size,'Large');
 assert.ok(large.weapons!.filter(w=>!w.isRanged).every(w=>w.reachFt>=10));
 assert.equal(large.weapons!.find(w=>w.isRanged)?.reachFt,ranged.reachFt);
 assert.equal(nativeEidolonEvolutionStats({...advanced,level:7,feats:[hulking]},eidolon!).size,undefined);
 assert.equal(nativeEidolonEvolutionStats({...advanced,feats:[{...hulking,publishedFeatSourceId:'feats:wrong'}]},eidolon!).size,undefined);

 assert.equal(nativeEidolonEvolutionStats({...owner,feats:[evolve('Energy Heart',1)]},eidolon!).weapons,undefined,'nothing without a choice');
}
assert.equal(nativeEidolonEvolutionStats({...evolved,feats:[]},eidolon!).speedFt,eidolon!.speedFt);

// Existing Bard feat spell grants must also work when acquired in campaign
// advancement rather than only when rebuilding the whole character.
for(const [muse,name,isCantrip] of [
 ['Warrior Muse','Hymn of Healing',false],
 ['Enigma Muse',"Loremaster's Etude",false],
 ['Warrior Muse','Song of Strength',true],
 ['Maestro Muse','Uplifting Overture',true],
] as const){
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:muse,selectedFeats:[]});
 const acquired={...base,feats:[...base.feats,{...classifyImportedFeat(name,'Class',2),slot:'Class Feat 2'}]};
 const result=reconcileClassFeatFocusGrants(acquired);
 assert.ok(result.focusSpells.some(s=>s.name===name&&Boolean(s.isCantrip)===isCantrip),name);
 assert.equal(result.focusPointsMax,Math.min(3,base.focusPointsMax+(isCantrip?0:1)));
 assert.equal(result.focusPointsCurrent,base.focusPointsCurrent);
 assert.deepEqual(reconcileClassFeatFocusGrants(result),result);
 if(name!=='Hymn of Healing'){
  const wrongMuse=reconcileClassFeatFocusGrants({...acquired,subclass:'Polymath Muse'});
  assert.ok(!wrongMuse.focusSpells.some(s=>s.name===name),name);
 }
}
const bardLingeringBase=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),subclassName:'Warrior Muse',selectedFeats:[]});
const bardLingeringFeat={...classifyImportedFeat('Lingering Composition','Class',1),slot:'Class Feat 1'};
const bardAdditionalMuseFeat={...classifyImportedFeat('Multifarious Muse','Class',2),slot:'Class Feat 2'};
const bardLingeringCandidate={...bardLingeringBase,feats:[...bardLingeringBase.feats,bardLingeringFeat,bardAdditionalMuseFeat],creationRecord:{...bardLingeringBase.creationRecord!,classChoices:{...bardLingeringBase.creationRecord?.classChoices,'Multifarious Muse':'Maestro Muse'}}};
assert.ok(reconcileClassFeatFocusGrants(bardLingeringCandidate).focusSpells.some(s=>s.name==='Lingering Composition'));
assert.ok(!reconcileClassFeatFocusGrants({...bardLingeringCandidate,feats:bardLingeringCandidate.feats.filter(f=>f.name!=='Multifarious Muse')}).focusSpells.some(s=>s.name==='Lingering Composition'));

// Published passive class feats feed existing typed modifiers and outcome
// settlement, rather than granting new actions or a parallel save executor.
const eyes=passiveOwner('Guardian','Shield Your Eyes',2,{shieldHeld:true,shield:{currentHp:20,maxHp:20,brokenThreshold:10} as Combatant['shield'],conditions:[{name:'Shield Raised'}]});
assert.equal(classFeatSaveModifiers(eyes,['visual'])[0]?.value,2);
assert.equal(applyPassiveSaveFeatures(eyes,'will','criticalFailure',{traits:['light']}),'failure');
assert.equal(applyPassiveSaveFeatures(eyes,'will','success',{traits:['light']}),'success');
assert.deepEqual(classFeatSaveModifiers({...eyes,conditions:[]},['visual']),[]);
assert.deepEqual(classFeatSaveModifiers({...eyes,shield:{...eyes.shield!,currentHp:10}},['visual']),[]);
assert.equal(classFeatSpellAttackDefense(eyes,['visual'])[0]?.value,2);
assert.equal(classFeatOpposedAttackDegree(eyes,'criticalSuccess',['light']),'success');
assert.equal(classFeatOpposedAttackDegree(eyes,'criticalSuccess',['fire']),'criticalSuccess');
assert.deepEqual(classFeatSpellAttackDefense({...eyes,conditions:[]},['light']),[]);
assert.equal(classFeatOpposedAttackDegree({...eyes,feats:[]},'criticalSuccess',['light']),'criticalSuccess');
const shoreSwimmer=passiveOwner('Druid','Shore Step',1);
assert.equal(swimCheckDegree(shoreSwimmer,'success'),'criticalSuccess');
assert.equal(swimCheckDegree(shoreSwimmer,'failure'),'failure');
assert.equal(swimCheckDegree({...shoreSwimmer,feats:[]},'success'),'success');
const divine=passiveOwner('Champion','Divine Health',2,{conditions:[{name:'Persistent Damage',damageType:'poison',damageFormula:'1d6'}]});
assert.equal(classFeatSaveModifiers(divine,['disease'])[0]?.value,2);
assert.equal(applyPassiveSaveFeatures(divine,'fortitude','success',{traits:['poison']}),'criticalSuccess');
assert.equal(passiveRecoveryDC(divine,'poison'),13);
assert.equal(passiveRecoveryDC(divine,'fire'),15);
assert.equal(settlePassiveRecovery(divine,divine.conditions,()=>13).actor.conditions.length,0);
const helpedSquire={...base,id:'helped-squire',name:'Helped Squire'};
const aidingSquire=passiveOwner('Bard','Reliable Squire',2,{id:'aiding-squire',preparedAidForId:helpedSquire.id,skills:{athletics:3},skillRanks:{athletics:2}});
const ordinarySquire={...aidingSquire,feats:[]};
assert.equal(planClassFeatAid([aidingSquire,helpedSquire],helpedSquire,()=>10,'athletics')?.value,1);
assert.equal(planClassFeatAid([ordinarySquire,helpedSquire],helpedSquire,()=>10,'athletics')?.value,0);
assert.equal(planClassFeatAid([aidingSquire,helpedSquire],helpedSquire,()=>1,'athletics')?.degree,'failure');

// Guardian and Gunslinger can take the ordinary paid Parry action using
// a feat-granted trait. The original weapon trait determines the bonus.
const classParryWeapon:WeaponAttack={...weapon,id:'two-handed-parry',handsRequired:2,traits:[]};
for(const [cls,feat,w] of [
 ['Guardian','Raise Haft',classParryWeapon],
 ['Gunslinger','Defensive Armaments',{...classParryWeapon,isRanged:true,group:'crossbow'}],
] as const){
 const actor=passiveOwner(cls,feat,2,{weapons:[w],heldWeaponHands:{[w.id]:2}});
 assert.ok(wieldedParryWeapon(actor,w.id));
 assert.equal(weaponParryAC(actor).length,0);
 assert.equal(weaponParrySplashImmune(actor),false);
 const encounter={...engineEncounter,id:'class-feat-parry'};
 assert.ok(engineGeometry?.strike,'Class feat parry fixture requires Strike geometry');
 const g={...engineGeometry,encounter,strike:{...engineGeometry.strike,encounter}};
 const resolved=dispatchCombatAction(initialCombatantSnapshot([actor,target]),weaponParryRequest('class-parry:'+cls,actor.id,w.id),0,g,{next:()=>0.5});
 assert.ok(resolved.route.route==='resolver'&&resolved.route.result.status==='completed',cls);
 const defended=resolved.snapshot.state[0];
 assert.equal(defended.actionsRemaining,2);
 assert.equal(weaponParryAC(defended)[0]?.value,1);
 assert.equal(weaponParrySplashImmune(defended),cls==='Gunslinger');
 assert.equal(weaponParrySplashImmune({...defended,heldWeaponHands:{}}),false);
 assert.equal(weaponParrySplashImmune({...defended,feats:[]}),false);
 assert.equal(weaponParryAC({...defended,weapons:[{...w,traits:['parry']} ]})[0]?.value,2);
 assert.equal(weaponParryAC(reconcileWeaponParry({...defended,heldWeaponHands:{}})).length,0);
 assert.equal(wieldedParryWeapon({...actor,feats:[]},w.id),undefined);
 assert.equal(wieldedParryWeapon({...actor,heldWeaponHands:{[w.id]:1}},w.id),undefined);
 assert.equal(wieldedParryWeapon({...actor,weapons:[{...w,handsRequired:1}],heldWeaponHands:{[w.id]:1}},w.id),undefined);
}
const stone=passiveOwner('Druid','Steadying Stone',1,{playerSubclass:'Stone Order',saves:{fortitude:7,reflex:5,will:6}});
assert.equal(classFeatGroundDefense(stone,'trip')[0]?.value,2);
assert.deepEqual(classFeatGroundDefense(stone,'reposition'),[]);
assert.deepEqual(classFeatGroundDefense({...stone,conditions:[{name:'Flying'}]},'trip'),[]);
assert.equal(classFeatGroundDefense({...stone,playerAncestry:'Dwarf',playerHeritage:'Rock Dwarf'},'prone-save')[0]?.value,3);

const grantSkills={acrobatics:{profRank:2 as const},arcana:{profRank:2 as const},athletics:{profRank:2 as const},intimidation:{profRank:2 as const}};
for(const [cls,name,level,expected] of [
 ['Wizard','Spellbook Prodigy',1,['Magical Shorthand']],
 ['Swashbuckler','Plummeting Roll',1,['Cat Fall']],
 ['Commander','Deceptive Tactics',1,['Lengthy Diversion']],
 ['Monk','Student of Water',2,['Underwater Marauder']],
 ['Commander',"Officer's Medical Training",1,['Battle Medicine']],
 ['Gunslinger','Munitions Crafter',1,['Alchemical Crafting']],
 ['Ranger','Greenwatch Initiate',4,['Experienced Tracker','Survey Wildlife']],
 ['Barbarian','Raging Intimidation',1,['Intimidating Glare']],
] as const){
 const owned=[{...classifyImportedFeat(name,'Class',level),slot:'Class Feat '+level}];
 const children=classFeatSkillGrantRecords(cls,level,owned,grantSkills);
 assert.deepEqual(children.map(f=>f.name),[...expected],name);
 assert.deepEqual(classFeatSkillGrantRecords(cls,level,[...owned,...children],grantSkills),[]);
 assert.deepEqual(classFeatSkillGrantRecords('Fighter',level,owned,grantSkills),[]);
 assert.deepEqual(classFeatSkillGrantRecords(cls,level,[{...owned[0],publishedFeatSourceId:'feats:forged'}],grantSkills),[]);
}
{
 const acquired={...classifyImportedFeat('Bardic Lore','Class',1),publishedFeatSourceId:'feats:uVXEZblPRuCyPRua'};
 const trained=projectClassFeatLores([],[acquired],1,3,'Bard');
 assert.deepEqual(trained,[{name:'Bardic Lore',profRank:2,modifier:6}]);
 const muse={...acquired,category:'Feature' as const};
 assert.deepEqual(projectClassFeatLores(trained,[muse],1,3,'Bard'),trained);
 assert.deepEqual(projectClassFeatLores([],[muse],15,4,'Bard',8),[{name:'Bardic Lore',profRank:4,modifier:23}]);
 assert.deepEqual(projectClassFeatLores([],[{...acquired,publishedFeatSourceId:'feats:wrong'}],1,3,'Bard'),[]);
}
// Underworld Investigator is a trained Lore grant, not Additional Lore.
const underworldDraft=createRecommendedDraft('Investigator',1);
const underworldSheet=buildCharacterSheetFromDraft({...underworldDraft,selectedFeats:['Underworld Investigator']});
assert.ok(underworldSheet.feats.some(f=>f.publishedFeatSourceId==='feats:pgIrr8xrlCXbRAeo'&&f.slot));
const underworldRows=underworldSheet.lores.filter(l=>l.name.toLowerCase()==='underworld lore');
assert.equal(underworldRows.length,1);
assert.equal(underworldRows[0].profRank,2);
assert.equal(underworldRows[0].modifier,underworldSheet.attributes.int+3);
const trainedUnderworld=advanceAdditionalLores(underworldSheet,3,0).find(l=>l.name==='Underworld Lore');
assert.equal(trainedUnderworld?.profRank,2);
assert.equal(trainedUnderworld?.modifier,underworldSheet.attributes.int+5);
// Alchemical Discoveries modifies the existing daily vial pool only for an
// Investigator with the actual methodology and acquired feat.
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Investigator',4));
 const feat={...classifyImportedFeat('Alchemical Discoveries','Class',4),publishedFeatSourceId:'feats:0FNLI8APwj9NsBDa'};
 const investigator={...sheet,className:'Investigator',subclass:'Alchemical Sciences',level:4,feats:[feat],attributes:{...sheet.attributes,int:4},skills:{...sheet.skills,crafting:{...sheet.skills.crafting,profRank:4 as const}}};
 assert.equal(vialMax(investigator),5);
 assert.equal(vialMax({...investigator,feats:[]}),4);
 assert.equal(vialMax({...investigator,level:3}),4);
 assert.equal(vialMax({...investigator,subclass:'Empiricism'}),0);
 assert.equal(vialMax({...investigator,feats:[{...feat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]}),4);
 assert.equal(vialMax({...investigator,skills:{...investigator.skills,crafting:{...investigator.skills.crafting,profRank:2}}}),4);
 assert.equal(vialMax({...investigator,level:7,skills:{...investigator.skills,crafting:{...investigator.skills.crafting,profRank:6}}}),6);
 assert.equal(ensureDailyResources({...investigator,daily:{vials:{max:4,current:2}}}).vials?.current,2);
 assert.equal(ensureDailyResources({...investigator,daily:{vials:{max:4,current:2}}}).vials?.max,5);
 // The existing formula grant transaction receives the enlarged entitlement,
 // retaining previous selections and the original level-specific restrictions.
 const pools=(pc:typeof investigator)=>formulaGrantPools(pc).filter(p=>p.key.startsWith(ALCHEMICAL_SCIENCES+'#'));
 assert.deepEqual(pools({...investigator,level:6}).map(p=>p.count),[2,1,1,2,2,2]);
 assert.deepEqual(pools({...investigator,level:6,feats:[{...feat,level:6}]}).map(p=>p.count),[2,1,1,1,1,2]);
 assert.deepEqual(pools({...investigator,feats:[]}).map(p=>p.count),[2,1,1,1]);
 assert.deepEqual(pools({...investigator,feats:[{...feat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]}).map(p=>p.count),[2,1,1,1]);
 assert.deepEqual(pools({...investigator,subclass:'Empiricism'}),[]);
 const fourth=pools(investigator)[3];
 const options=grantedFormulaOptions(investigator,fourth);
 assert.ok(options.length>1);
 assert.ok(options.every(item=>item.l<=4&&item.t.includes('alchemical')));
 const chosen={...investigator,grantedFormulas:{[fourth.key]:[options[0].id]}};
 const remaining=pools(chosen)[3];
 assert.deepEqual(remaining.chosen,[options[0].id]);
 assert.equal(remaining.count,2);
 assert.ok(!grantedFormulaOptions(chosen,remaining).some(item=>item.id===options[0].id));
}
const underworldFeat={...classifyImportedFeat('Underworld Investigator','Class',1),slot:'Class Feat 1'};
const stagedUnderworld=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',2),selectedFeats:[]});
const classSlot=advancementFeatSlots('Investigator',2)!.findIndex(s=>s.kind==='class');
assert.ok(classSlot>=0);
const laterUnderworld=acquireAdvancementFeat({...stagedUnderworld,feats:stagedUnderworld.feats.filter(f=>f.publishedFeatSourceId!==underworldFeat.publishedFeatSourceId),lores:stagedUnderworld.lores.filter(l=>l.name.toLowerCase()!=='underworld lore')},{slotIndex:classSlot,sourceId:'feats:pgIrr8xrlCXbRAeo'});
assert.ok(laterUnderworld.ok);
if(laterUnderworld.ok){
 const laterLore=laterUnderworld.character.lores.find(l=>l.name==='Underworld Lore');
 assert.equal(laterLore?.profRank,2);
 assert.equal(laterLore?.modifier,stagedUnderworld.attributes.int+4);
}
const expertUnderworld={name:'Underworld Lore',profRank:4 as const,modifier:7};
const untrainedNamedLore={name:'underworld lore',profRank:0 as const,modifier:2};
assert.deepEqual(projectNamedLoreRankFloor([untrainedNamedLore],'Underworld Lore',2,3,2),[{...untrainedNamedLore,profRank:2,modifier:7}]);
assert.deepEqual(projectNamedLoreRankFloor([expertUnderworld],'Underworld Lore',2,3,0),[expertUnderworld]);
assert.deepEqual(projectNamedLoreRankFloor([untrainedNamedLore,expertUnderworld],'Underworld Lore',2,3,2),[untrainedNamedLore,expertUnderworld]);
assert.deepEqual(projectClassFeatLores([expertUnderworld],[underworldFeat],3,0,'Investigator'),[expertUnderworld]);
assert.deepEqual(projectClassFeatLores([],[],1,0,'Investigator'),[]);
assert.deepEqual(projectClassFeatLores([],[underworldFeat],1,0,'Fighter'),[]);
assert.deepEqual(projectClassFeatLores([],[{...underworldFeat,publishedFeatSourceId:'feats:forged'}],1,0,'Investigator'),[]);
{
 const parent={...classifyImportedFeat('Raging Intimidation','Class',1),slot:'Class Feat 1'};
 const earlier=classFeatSkillGrantRecords('Barbarian',15,[parent],{intimidation:{profRank:6}});
 assert.deepEqual(earlier.map(f=>f.name),['Intimidating Glare']);
 const later=classFeatSkillGrantRecords('Barbarian',15,[parent,...earlier],{intimidation:{profRank:8}});
 assert.deepEqual(later.map(f=>[f.publishedFeatSourceId,f.level]),[['feats:mZttsiWl1ql5NvrH',15]]);
 assert.deepEqual(classFeatSkillGrantRecords('Barbarian',15,[parent,...earlier,...later],{intimidation:{profRank:8}}),[]);
}
const waterStudent=[{...classifyImportedFeat('Student of Water','Class',2),slot:'Class Feat 2'}];
assert.deepEqual(classFeatSkillGrantRecords('Monk',2,waterStudent,{}),[]);
assert.deepEqual(classFeatSkillGrantRecords('Monk',7,waterStudent,{athletics:{profRank:6}}).map(f=>f.name),['Underwater Marauder','Water Sprint']);
const greenwatch=[{...classifyImportedFeat('Greenwatch Initiate','Class',4),slot:'Class Feat 4'}];
assert.deepEqual(classFeatSkillRankFloors('Ranger',4,greenwatch),{survival:4});
assert.deepEqual(classFeatSkillRankFloors('Ranger',3,greenwatch),{});

const glyphs=passiveOwner('Runesmith','Seek the Hidden Glyphs',1);
assert.equal(classFeatHazardSearch(glyphs,['trap','magical']).modifiers[0]?.value,1);
assert.equal(classFeatHazardSearch(glyphs,['trap']).automatic,false);
assert.equal(classFeatHazardSearch(glyphs,['magical','haunt']).automatic,false);
const haunt=passiveOwner('Thaumaturge','Haunt Ingenuity',1);
assert.deepEqual(classFeatHazardSearch(haunt,['haunt']),{automatic:true,modifiers:[]});
assert.equal(classFeatHazardSearch(haunt,['trap']).automatic,false);
assert.equal(classFeatTrapDisableRank(haunt,['haunt'],2),6);
assert.equal(classFeatTrapDisableRank(haunt,['haunt'],4),6);
assert.equal(classFeatTrapDisableRank(haunt,['haunt'],6),8);
assert.equal(classFeatTrapDisableRank(haunt,['haunt'],0),0);
assert.equal(classFeatTrapDisableRank(haunt,['trap'],2),2);
const star=passiveOwner('Magus','Starlit Eyes',4,{playerSubclass:'Starlit Span',stanceState:undefined});
const starCascade={...star,stanceState:classStanceState('Arcane Cascade')};
assert.equal(classFeatRangedStrikeTargetDC(starCascade,5,true,false),3);
assert.equal(classFeatRangedStrikeTargetDC(starCascade,11,true,true),9);
assert.equal(classFeatRangedStrikeTargetDC(star,5,true,false),4);
assert.equal(classFeatRangedStrikeTargetDC(star,11,true,true),10);
assert.equal(classFeatRangedStrikeTargetDC(star,3,true,false),3);
assert.equal(classFeatRangedStrikeTargetDC(star,11,false,true),11);
assert.equal(classFeatRangedStrikeTargetDC({...star,playerSubclass:'Laughing Shadow',playerSpecials:[]},11,true,true),11);
assert.equal(classFeatRangedStrikeTargetDC({...star,feats:[]},5,true,false),5);
const spotter=passiveOwner('Investigator','Undead Spotter',1);
assert.equal(classFeatRecallModifiers(spotter,['undead'])[0]?.value,1);
assert.deepEqual(classFeatRecallModifiers(spotter,['beast']),[]);
assert.deepEqual(classFeatRecallModifiers({...spotter,feats:[]},['undead']),[]);

{
 const grant=(name:string,id:string,level:number)=>({id,name,publishedFeatSourceId:id,category:'Class' as const,level,summary:'',ruleStatus:'custom' as const});
 const courage=grant('Aura of Courage','feats:TIwk07T0OxSbcOpJ',4);
 const divine=grant('Divine Health','feats:GNMy7NYfF3AQwHpN',2);
 const area=grant('Area Armor','feats:hzJl9iJzKvPcvZcI',4);
 const champ:Combatant={...base,id:'champion-aura',name:'Champion',side:'pc',level:4,className:'Champion',hasChampionsReaction:true,feats:[courage,divine],conditions:[],x:0,y:0,zFt:0,size:'Medium',currentHp:20,maxHp:20,tempHp:0,defeated:false,masterCombatantId:undefined,championAuraSuppressed:false,hasBravery:false};
 const ally={...champ,id:'aura-ally',x:1,feats:[],hasChampionsReaction:false};
 const guard={...champ,id:'area-guard',armorClassBasis:undefined,className:'Guardian',feats:[area],wornArmorCategory:'heavy' as const,hasChampionsReaction:false};
 const state=[champ,ally,guard];
 assert.equal(ownsAuraOfCourage(champ),true);
 assert.equal(courageAuraReaches(champ,ally,()=>true),true);
 assert.equal(courageAuraReaches({...champ,championAuraSuppressed:true},ally,()=>true),false);
 assert.equal(courageAuraReaches(champ,{...ally,x:4},()=>true),false);
 assert.equal(courageAuraReaches(champ,ally,()=>false),false);
 assert.equal(applyCombatConditionGrants(champ,[{name:'Frightened',value:1}]).conditions.some(c=>c.name==='Frightened'),false);
 assert.equal(classFeatSpatialSaveModifiers(state,ally,'reflex',['poison'],true,()=>true).length,2);
 assert.equal(classFeatSpatialSaveModifiers(state,ally,'reflex',[],false,()=>true).length,0);
 assert.equal(classFeatSpatialSaveModifiers(state,ally,'will',[],true,()=>true).length,0);
 assert.equal(classFeatSpatialSaveModifiers([guard],ally,'reflex',[],true,()=>true)[0]?.value,1);
 assert.equal(classFeatSpatialSaveModifiers([{...guard,wornArmorCategory:'light'}],ally,'reflex',[],true,()=>true).length,0);
}

}

import {certainStratagemDice} from '../src/lib/rules/combat/classFeatPassives';
{
 const feat={id:'feats:gyrIwJN0CTPp08em',name:'Certain Stratagem',category:'Class' as const,level:2,summary:'',ruleStatus:'custom' as const,publishedFeatSourceId:'feats:gyrIwJN0CTPp08em'};
 const investigator={side:'pc' as const,className:'Investigator',level:2,feats:[feat]} as import('../src/types/pf2e').Combatant;
 assert.equal(certainStratagemDice(investigator,true,'failure'),1);
 assert.equal(certainStratagemDice({...investigator,level:5},true,'criticalFailure'),2);
 assert.equal(certainStratagemDice(investigator,false,'failure'),0);
 assert.equal(certainStratagemDice(investigator,true,'success'),0);
 assert.equal(certainStratagemDice({...investigator,feats:[]},true,'failure'),0);
 assert.equal(certainStratagemDice({...investigator,feats:[{...feat,publishedFeatSourceId:'feats:wrong'}]},true,'failure'),0);
}


// Level-eight class-granted conflux spell is acquired only from the owned slot.
{
 const draft=createRecommendedDraft('Magus',8);
 const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:['Runic Impression']});
 assert.ok(sheet.focusSpells.some(s=>s.publishedSpellSourceId==='spells:oOaEfsdVpgTXRhrY'&&s.isFocus));
 const plain=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
 assert.ok(!plain.focusSpells.some(s=>s.publishedSpellSourceId==='spells:oOaEfsdVpgTXRhrY'));
 assert.equal(sheet.focusPointsMax,Math.min(3,plain.focusPointsMax+1));
}
