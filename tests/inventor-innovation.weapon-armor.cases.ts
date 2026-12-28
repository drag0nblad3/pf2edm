import {advancementParameterOptions} from '../src/lib/advancementFeatParameters';
import {advancementFeatSlots,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {projectWeaponInnovation,innovationWeaponTraits,wieldedInnovation,isInnovationStartingGrant} from '../src/lib/rules/integration/inventorInnovation';
import {classCriticalEligibility} from '../src/lib/rules/integration/classCriticalPredicates';
import {criticalSpecializationActive,criticalSpecializationSupported} from '../src/lib/rules/integration/criticalSpecialization';
import type {Combatant} from '../src/types/pf2e';
import {replaceExclusiveScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
import {auditStartingGear} from '../src/lib/startingGearBudget';
import {ownedArmorInnovation,innovationArmorResistances} from '../src/lib/rules/integration/inventorArmorInnovation';
import {activeInnovationItemId,retuneInnovation,activeConstructInnovation,constructInnovationResourceId,planInnovationRetuning} from '../src/lib/rules/integration/inventorInnovation';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
import {innovationConstructionIssue,innovationWeaponDieStep,weaponModificationChoices,DYNAMIC_WEIGHTING,COMPLEX_SIMPLICITY} from '../src/lib/rules/integration/inventorInnovation';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
import {resolveWeaponDice} from '../src/lib/rules/resolution/weaponDamage';
import {normalizeTraits} from '../src/lib/rules/traits/traitRegistry';
import {CONSTRUCT_INNOVATION,createPrototypeConstruct,constructCombatFacts,prototypeProjectile} from '../src/lib/rules/integration/constructCompanion';
import {rescaleCompanionToLevel,recoverOwnedCompanion} from '../src/lib/pf2eCompanions';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {settleConstructZeroHp,constructSparking,settleConstructRecovery,settleConstructStabilization,restoreConstructHp,advanceConstructBreakage} from '../src/lib/rules/integration/constructVitality';
import {cannotAct} from '../src/lib/rules/combat/conditionState';
import {classLevelFeatureRequirements as constructClassEdges} from '../src/lib/characterSourceFacts';
import {companionVitality,companionVitalityIssue,projectCompanionVitality,collectCompanionVitality,agedConstructVitality,type ConstructCompanionVitality} from '../src/lib/campaigns/companionVitality';
import {repairConstructVitality,rebuildConstruct} from '../src/lib/campaigns/constructMaintenance';
import {constructChoiceOptions,ownedPrototype,selectedConstructChoice} from '../src/lib/rules/integration/constructCompanion';
import {planConstructEmergencyRound} from '../src/lib/campaigns/constructEmergencyRecovery';
import {constructCheckpointIssue} from '../src/lib/campaigns/companionVitality';
import {ADVANCED_CONSTRUCT_COMPANION,ownsAdvancedConstruct} from '../src/lib/rules/integration/constructCompanion';
import {INCREDIBLE_CONSTRUCT_COMPANION,PARAGON_CONSTRUCT_COMPANION,acquiredConstructStage,projectedConstructStage,constructStrikeIsMagical} from '../src/lib/rules/integration/constructCompanion';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {listCompendiumFeats} from '../src/lib/pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter} from '../src/lib/rulesFilter';
import {BREAKTHROUGH_INNOVATION,acquiredConstructBreakthrough,constructBreakthroughOptions} from '../src/lib/rules/integration/constructCompanion';
import {taggedClassChoiceOptions,taggedConstructionOptions,validTaggedConstructionChoices} from '../src/lib/taggedClassChoices';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {constructClimbSpeed,constructSpellDefense} from '../src/lib/rules/integration/constructCompanion';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {movementTraversalStep,movementTraversalProfile} from '../src/lib/rules/combat/movementTraversal';

const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Inventor',1),primaryWeaponId:'longsword',secondaryWeaponId:'mace'});
const i=projectWeaponInnovation(pc);assert.ok(i);
const weapon=pc.weapons.find(w=>w.id===i.weaponId)!;
for(const t of ['Disarm','Grapple','Trip'])assert.ok(weapon.traits.includes(t));
const other=pc.weapons.find(w=>w.id!==i.weaponId)!;
assert.equal(innovationWeaponTraits(pc,other),other);
assert.ok(isInnovationStartingGrant(pc,pc.inventory!.find(row=>row.id===i.itemId)!));
export const actor={id:'comb-pc-'+pc.id,side:'pc',className:'Inventor',level:1,feats:pc.feats,weapons:pc.weapons,weaponInnovation:i,heldWeaponHands:{[i.weaponId]:1}} as Combatant;
assert.equal(wieldedInnovation(actor)?.id,i.weaponId);
assert.equal(wieldedInnovation({...actor,heldWeaponHands:{}}),undefined);
assert.equal(projectWeaponInnovation({...pc,inventory:pc.inventory?.filter(row=>row.id!==i.itemId)}),undefined);
assert.equal(projectWeaponInnovation({...pc,feats:[]}),undefined);

/** The level-five class rule grants specialization only to the tracked weapon. */
const expert=buildCharacterSheetFromDraft({...createRecommendedDraft('Inventor',5),primaryWeaponId:'longsword',secondaryWeaponId:'mace'});
const expertInnovation=projectWeaponInnovation(expert);assert.ok(expertInnovation);
const expertWeapon=expert.weapons.find(w=>w.id===expertInnovation.weaponId)!;
const backup=expert.weapons.find(w=>w.id!==expertInnovation.weaponId)!;
const expertActor:Combatant={...actor,id:'comb-pc-'+expert.id,level:5,feats:expert.feats,weapons:expert.weapons,weaponInnovation:expertInnovation,heldWeaponHands:{[expertWeapon.id]:1},conditions:[],criticalSpecializationFromClass:true,classDC:expert.classDC};
assert.equal(classCriticalEligibility(expertActor,expertWeapon),true);
assert.equal(criticalSpecializationActive(expertActor,expertWeapon),true);
assert.equal(classCriticalEligibility(expertActor,backup),false);
assert.equal(criticalSpecializationSupported(expertActor,backup),true);
assert.equal(classCriticalEligibility({...expertActor,level:4},expertWeapon),false);
assert.equal(classCriticalEligibility({...expertActor,weaponInnovation:undefined},expertWeapon),false);
assert.equal(classCriticalEligibility({...expertActor,feats:[]},expertWeapon),false);
assert.equal(classCriticalEligibility(expertActor,{...expertWeapon,id:'other-copy'}),false);

const armorOptions=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options;
for(const suit of ['Power Suit','Subterfuge Suit']){
 const draft=createRecommendedDraft('Inventor',1);
 const choice=armorOptions.find(o=>o.startsWith('Armor Innovation — '+suit))!;
 assert.ok(choice);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:choice}:c)});
 const item=ownedArmorInnovation(sheet);assert.ok(item);
 assert.equal(item.name,suit);assert.equal(sheet.weaponInnovation,undefined);
 assert.equal(item.carryState,'worn');assert.deepEqual(item.armorRunes,{potency:0,resilient:0});
 assert.equal(sheet.inventory?.filter(i=>i.category==='armor'&&i.carryState==='worn').length,1);
 assert.ok(auditStartingGear(sheet).lines.some(l=>l.name===suit&&l.grant));
 assert.equal(sheet.ac,10+Math.min(sheet.attributes.dex,suit==='Power Suit'?1:4)+(suit==='Power Suit'?5:2)+sheet.level+sheet.sheetDetails!.proficiencies!.armor!.medium!);
 const armorCheck=nativeArmorCheckProfile(sheet);assert.equal(armorCheck?.grantedItemId,item.id);
 const a:Combatant={...actor,id:'comb-pc-'+sheet.id,feats:sheet.feats,weaponInnovation:undefined,armorCheck,conditions:[],resistances:[]};
 assert.equal(activeInnovationItemId(a),item.id);
 assert.deepEqual(innovationArmorResistances(a),[{type:'force',value:3},{type:'sonic',value:3}]);
 assert.deepEqual(innovationArmorResistances(a,true),[{type:'force',value:5},{type:'sonic',value:5}]);
 const overdriven:Combatant={...a,sourceScopedEffects:replaceExclusiveScopedEffect([],a.id,'feat-effects:1XlJ9xLzL19GHoOL',{targetId:a.id,option:'success',duration:{kind:'turns',actorId:a.id,boundary:'start',remaining:10}})};
 assert.equal(resolveCombatDamageMitigation([overdriven],overdriven,{targetId:a.id,rawDamage:9,damageType:'force'}).total,4);
 assert.equal(resolveCombatDamageMitigation([a],a,{targetId:a.id,rawDamage:9,damageType:'sonic'}).total,6);
 assert.equal(resolveCombatDamageMitigation([a],{...a,resistances:[{type:'sonic',value:5}]},{targetId:a.id,rawDamage:9,damageType:'sonic'}).total,4);
 assert.equal(resolveCombatDamageMitigation([a],a,{targetId:a.id,rawDamage:9,damageType:'fire'}).total,9);
 assert.equal(activeInnovationItemId({...a,armorCheck:undefined}),undefined);
 assert.deepEqual(innovationArmorResistances({...a,feats:[]}),[]);
 assert.equal(ownedArmorInnovation({...sheet,inventory:sheet.inventory?.map(i=>i.id===item.id?{...i,id:'replacement'}:i)}),undefined);
 assert.equal(retuneInnovation(sheet,{unstableInnovationItemId:item.id})?.unstableInnovationItemId,undefined);
 // The additional armor modification remains an explicit choice in the
 // level-eight class-feat slot and only applies to the worn innovation.
 const level8={...sheet,level:8};
 const manifold=lookupCompendiumFeat('Manifold Modifications')!;
 const options=advancementParameterOptions(level8,manifold)?.options??[];
 assert.ok(options.includes('Metallic Reactance'));
 assert.ok(!options.includes('Harmonic Oscillator'));
 assert.equal(options.includes('Muscular Exoskeleton'),suit==='Power Suit');
 assert.equal(options.includes('Subtle Dampeners'),suit==='Subterfuge Suit');
 const slotIndex=advancementFeatSlots('Inventor',8)!.findIndex(s=>s.kind==='class');
 const acquired=acquireAdvancementFeat(level8,{slotIndex,sourceId:manifold.sourceId!,extra:'Metallic Reactance'});
 assert.ok(acquired.ok,acquired.ok?'':acquired.reason);
 const selected=acquired.record;
 const extraArmor={...a,level:8,feats:acquired.character.feats};
 assert.deepEqual(innovationArmorResistances(extraArmor).map(r=>r.type).sort(),['acid','electricity','force','sonic']);
 assert.equal(innovationArmorResistances(extraArmor,true).find(r=>r.type==='electricity')?.value,9);
 assert.equal(innovationArmorResistances({...extraArmor,armorCheck:undefined}).length,0);
 assert.equal(innovationArmorResistances({...extraArmor,feats:[...level8.feats,{...selected,extra:'Harmonic Oscillator'}]}).length,2);

}

function buildModifiedWeapon(primaryWeaponId:string,modification:string,types:string[]){
 const draft=createRecommendedDraft('Inventor',1);
 const value=weaponModificationChoices.find(m=>m.id===modification&&m.types.join(',')===types.join(','))?.label;
 assert.ok(value);
 return buildCharacterSheetFromDraft({...draft,primaryWeaponId,secondaryWeaponId:primaryWeaponId==='mace'?'longsword':'mace',taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value}:c)});
}
const dynamic=buildModifiedWeapon('longsword',DYNAMIC_WEIGHTING,['bludgeoning']);
const dynamicBinding=projectWeaponInnovation(dynamic);assert.ok(dynamicBinding);
assert.equal(innovationConstructionIssue(dynamic),undefined);
const weighted=dynamic.weapons.find(w=>w.id===dynamicBinding.weaponId)!;
const weightedActor:Combatant={...actor,feats:dynamic.feats,weapons:dynamic.weapons,weaponInnovation:dynamicBinding,heldWeaponHands:{[weighted.id]:1}};
assert.ok(weighted.traits.includes('Two-Hand d10'));
assert.deepEqual(normalizeTraits(weighted.traits,'weapon').conflicts,[]);
assert.equal(liveWeaponTraitProfile(weightedActor,weighted,'target').normalDie,8);
assert.equal(liveWeaponTraitProfile({...weightedActor,heldWeaponHands:{[weighted.id]:2}},weighted,'target').normalDie,10);
assert.deepEqual(liveWeaponTraitProfile(weightedActor,weighted,'target').damageTypes.sort(),['bludgeoning','piercing','slashing']);
assert.equal(projectWeaponInnovation(buildModifiedWeapon('shortsword',DYNAMIC_WEIGHTING,['bludgeoning'])),undefined);
assert.ok(innovationConstructionIssue(buildModifiedWeapon('shortsword',DYNAMIC_WEIGHTING,['bludgeoning'])));
assert.equal(projectWeaponInnovation(buildModifiedWeapon('longsword',DYNAMIC_WEIGHTING,['piercing'])),undefined);
const simple=buildModifiedWeapon('mace',COMPLEX_SIMPLICITY,['piercing','slashing']);
const simpleBinding=projectWeaponInnovation(simple);assert.ok(simpleBinding);
const simplified=simple.weapons.find(w=>w.id===simpleBinding.weaponId)!;
const simpleActor:Combatant={...actor,feats:simple.feats,weapons:simple.weapons,weaponInnovation:simpleBinding,heldWeaponHands:{[simplified.id]:1}};
assert.deepEqual(liveWeaponTraitProfile(simpleActor,simplified,'target').damageTypes.sort(),['bludgeoning','piercing','slashing']);
const steps=innovationWeaponDieStep(simpleActor,simplified);
assert.equal(resolveWeaponDice({count:1,faces:simplified.damageDie},false,steps).faces,8);
assert.equal(resolveWeaponDice({count:1,faces:simplified.damageDie},false,[...steps,{id:'test:other-upgrade',priority:0,mode:'upgrade'}]).faces,8);
assert.deepEqual(innovationWeaponDieStep(simpleActor,simple.weapons.find(w=>w.id!==simplified.id)!),[]);
assert.deepEqual(innovationWeaponDieStep({...simpleActor,feats:[]},simplified),[]);
assert.equal(projectWeaponInnovation(buildModifiedWeapon('longsword',COMPLEX_SIMPLICITY,['bludgeoning','piercing'])),undefined);
assert.equal(projectWeaponInnovation({...simple,weaponInnovation:{...simpleBinding,versatile:['bludgeoning','slashing']}}),undefined);

/** Otherworldly Protection is an ordinary resistance projection, not an
 * Overdrive enhancement. Opposed sanctification uses the damage source tag. */
{
 const draft=createRecommendedDraft('Inventor',3);
 const value=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options.find(o=>o.includes('Power Suit (Otherworldly Protection;'))!;
 assert.ok(value);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value}:c)});
 const armorCheck=nativeArmorCheckProfile(sheet);assert.ok(armorCheck?.grantedItemId);
 const a:Combatant={...actor,id:'comb-pc-'+sheet.id,level:3,feats:sheet.feats,weaponInnovation:undefined,armorCheck,conditions:[],resistances:[]};
 assert.deepEqual(innovationArmorResistances(a),[{type:'spirit',value:4},{type:'void',value:4}]);
 assert.deepEqual(innovationArmorResistances(a,true),innovationArmorResistances(a));
 const voidHealing={...a,voidHealing:true};
 assert.deepEqual(innovationArmorResistances(voidHealing),[{type:'spirit',value:4},{type:'vitality',value:4}]);
 const damage=(target:Combatant,type:string,extra?:Parameters<typeof resolveCombatDamageMitigation>[2]['extra'])=>resolveCombatDamageMitigation([target],target,{targetId:target.id,rawDamage:10,damageType:type,extra}).total;
 assert.equal(damage(a,'spirit'),6);
 assert.equal(damage(voidHealing,'vitality'),6);
 assert.equal(damage(a,'fire'),10);
 for(const [wearer,opposite] of [['Holy','unholy'],['Unholy','holy']] as const){
  const sanctified={...a,armorCheck:nativeArmorCheckProfile({...sheet,sanctification:wearer})};
  assert.ok(sanctified.armorCheck?.grantedItemId);
  assert.equal(damage(sanctified,'fire',{damageSource:{sanctification:opposite}}),6);
  assert.equal(damage(sanctified,'fire'),10);
  assert.equal(damage(sanctified,'spirit',{damageSource:{sanctification:opposite}}),6);
 }
}
