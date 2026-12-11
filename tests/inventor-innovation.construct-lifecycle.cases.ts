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
import {actor} from './inventor-innovation.weapon-armor.cases';
const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Inventor',1),primaryWeaponId:'longsword',secondaryWeaponId:'mace'});
{
 const choice={sourceId:CONSTRUCT_INNOVATION,size:'Medium',secondary:'piercing',modification:'projectile-launcher-b'} as const;
 const prototype=createPrototypeConstruct('prototype','Test',1,choice);
 assert.equal(prototype.kind,'minion');assert.equal(prototype.maxHp,18);
 assert.equal(prototype.ac,16);assert.deepEqual(prototype.saves,{fortitude:5,reflex:6,will:4});
 assert.equal(prototype.weapons[0].damageDie,8);assert.equal(prototype.weapons[1].damageDie,6);
 assert.equal(prototype.weapons[2].damageBonus,1);
 assert.equal(prototype.weapons[2].rangeIncrementFt,30);
 assert.equal(prototype.supportEffectKey,undefined);
 const damaged={...prototype,currentHp:10};
 assert.equal(recoverOwnedCompanion(damaged,1).currentHp,10);
 const leveled=rescaleCompanionToLevel(damaged,2,30,18);
 assert.equal(leveled.id,prototype.id);assert.equal(leveled.maxHp,26);assert.equal(leveled.currentHp,18);
 assert.deepEqual(leveled.constructPrototype,choice);
 const minion={...actor,id:'comb-comp-'+prototype.id,masterCombatantId:actor.id,companionKind:'minion',constructPrototype:choice,weapons:prototype.weapons,currentHp:10,maxHp:18,conditions:[]} as Combatant;
 assert.ok(prototypeProjectile(minion,prototype.weapons[2]));
 assert.equal(prototypeProjectile(minion,{...prototype.weapons[2],damageBonus:2}),false);
 assert.equal(applyCombatHealing([minion],minion.id,5).restored,0);
 assert.deepEqual(constructCombatFacts(pc,prototype),{}); // weapon innovator does not own construct
 for(const modification of ['accelerated-mobility','increased-size','wonder-gears'] as const){
  const built=createPrototypeConstruct('prototype','Test',1,{...choice,modification});
  if(modification==='accelerated-mobility')assert.equal(built.speedFt,40);
  if(modification==='increased-size')assert.equal(built.size,'Large');
  if(modification==='wonder-gears')assert.equal(built.skills.stealth,6);
 }
}

{
 const prototype=createPrototypeConstruct('broken','Test',1,{sourceId:CONSTRUCT_INNOVATION,size:'Medium',secondary:'slashing',modification:'accelerated-mobility'});
 const minion={...actor,id:'comb-comp-'+prototype.id,masterCombatantId:actor.id,companionKind:'minion',constructPrototype:prototype.constructPrototype,weapons:prototype.weapons,currentHp:18,maxHp:18,tempHp:0,conditions:[],defeated:false,actionsRemaining:2} as Combatant;
 const broken=settleConstructZeroHp(minion,false);
 assert.equal(broken.currentHp,0);assert.equal(broken.defeated,false);assert.ok(cannotAct(broken));
 assert.equal(constructSparking(broken),1);assert.deepEqual(broken.constructBreakage?.breakRounds,[100]);
 assert.ok(!broken.conditions.some(c=>['Dying','Wounded','Unconscious'].includes(c.name)));
 assert.equal(constructSparking(settleConstructZeroHp(broken,true)),3);
 const stable=settleConstructRecovery(broken,'success');
 assert.equal(constructSparking(stable),0);assert.equal(stable.currentHp,0);assert.ok(cannotAct(stable));
 assert.equal(constructSparking(settleConstructStabilization(broken,'criticalFailure')),2);
 assert.equal(constructSparking(settleConstructStabilization(broken,'success')),0);
 assert.equal(settleConstructRecovery(settleConstructZeroHp(broken,true),'failure').defeated,true);
 const repaired=restoreConstructHp(stable,10);
 assert.equal(repaired.currentHp,10);assert.equal(repaired.defeated,false);assert.equal(cannotAct(repaired),false);
 const again=settleConstructZeroHp(repaired,false);
 const third=settleConstructZeroHp(restoreConstructHp(again,10),false);
 assert.equal(third.defeated,true);assert.equal(restoreConstructHp(third,10).currentHp,0);
 assert.equal(settleConstructZeroHp(advanceConstructBreakage(restoreConstructHp(again,10),100),false).defeated,false);
}

{
 const proto=createPrototypeConstruct('maintenance','Prototype',1,{sourceId:CONSTRUCT_INNOVATION,size:'Medium',secondary:'slashing',modification:'accelerated-mobility'});
 const edge=constructClassEdges('Inventor',1)?.find(e=>e.sourceId==='class-features:jIAgXe2FetAKBwt7');assert.ok(edge);
 const prefix='class-edge:'+edge.classId+':'+edge.edge;
 const parent=pc.feats.find(f=>f.id===prefix);assert.ok(parent);
 const owner={...pc,feats:[parent,{...parent,id:prefix+':grant:'+CONSTRUCT_INNOVATION,name:'Construct Innovation',publishedFeatSourceId:CONSTRUCT_INNOVATION,sourceLink:undefined,extra:'Medium:slashing:accelerated-mobility'}],companions:[proto]};
 const stable:ConstructCompanionVitality={hp:0,destroyed:false,breakage:{sparking:0,breakRounds:[98]},atSeconds:60};
 const saved={[owner.id]:{[proto.id]:stable}};
 assert.equal(companionVitalityIssue([owner],saved),undefined);
 assert.ok(companionVitalityIssue([owner],{[owner.id]:{[proto.id]:0}}));
 const projected=projectCompanionVitality(owner,saved[owner.id],120);
 assert.equal(projected.companions?.[0].currentHp,0);
 assert.equal(projected.companions?.[0].constructDestroyed,false);
 assert.deepEqual(projected.companions?.[0].constructBreakage?.breakRounds,[88]);
 const live:Combatant={...actor,id:'comb-comp-'+proto.id,masterCombatantId:'comb-pc-'+owner.id,companionKind:'minion',constructPrototype:proto.constructPrototype,constructBreakage:{sparking:0,breakRounds:[88]},currentHp:0,maxHp:proto.maxHp,defeated:false};
 const collected=collectCompanionVitality([owner],[live],120);
 assert.ok(collected.ok);
 if(collected.ok)assert.deepEqual(collected.value[owner.id][proto.id],{hp:0,destroyed:false,breakage:{sparking:0,breakRounds:[88]},atSeconds:120});
 const fixed=repairConstructVitality(owner,proto,stable,2,'success',0,10,60);
 assert.equal(fixed?.hp,10);assert.deepEqual(fixed?.breakage.breakRounds,[]);
 const damaged=repairConstructVitality(owner,proto,{...stable,hp:5},2,'criticalFailure',6,1,60);
 assert.equal(damaged?.hp,0);assert.equal(damaged?.breakage.sparking,1);
 const destroyed={...stable,destroyed:true};
 assert.equal(repairConstructVitality(owner,proto,destroyed,2,'success',0,10,60),undefined);
 const destroyedProto={...proto,currentHp:0,constructDestroyed:true};
 assert.equal(rebuildConstruct(owner,destroyedProto,'failure'),destroyedProto);
 const rebuilt=rebuildConstruct(owner,destroyedProto,'success',1000);
 assert.equal(rebuilt?.currentHp,proto.maxHp);assert.equal(rebuilt?.constructDestroyed,false);
 assert.deepEqual(agedConstructVitality(stable,660).breakage.breakRounds,[]);
 assert.deepEqual(companionVitality([owner])[owner.id][proto.id],{hp:proto.maxHp,destroyed:false,breakage:{sparking:0,breakRounds:[]}});
}

{
 const draft=createRecommendedDraft('Inventor',1);
 const value=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!.label;
 const owner=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value}:c)});
 const construct=owner.companions?.find(c=>c.constructPrototype);assert.ok(construct);
 assert.equal(innovationConstructionIssue(owner),undefined);
 assert.ok(ownedPrototype(owner,construct));assert.equal(selectedConstructChoice(owner)?.modification,'accelerated-mobility');
 assert.equal(construct.speedFt,40);assert.equal(construct.maxHp,18);assert.equal(owner.weaponInnovation,undefined);
 assert.ok(innovationConstructionIssue({...owner,companions:[]}));
 const badChoice={...construct,constructPrototype:{...construct.constructPrototype!,modification:'wonder-gears' as const}};
 assert.equal(ownedPrototype({...owner,companions:[badChoice]},badChoice),false);
 const ledger={[owner.id]:{[construct.id]:{hp:0,destroyed:false,breakage:{sparking:1,breakRounds:[100]},atSeconds:0}}};
 const stabilized=planConstructEmergencyRound([owner],ledger,[],()=>20,0);assert.ok(stabilized);
 assert.deepEqual(stabilized.entries[owner.id][construct.id],{hp:0,destroyed:false,breakage:{sparking:0,breakRounds:[99]},atSeconds:6});
 const destroyed=planConstructEmergencyRound([owner],{[owner.id]:{[construct.id]:{...ledger[owner.id][construct.id],breakage:{sparking:3,breakRounds:[100]}}}},[],()=>1,0);
 assert.deepEqual(destroyed?.entries[owner.id][construct.id],{hp:0,destroyed:true,breakage:{sparking:0,breakRounds:[99]},atSeconds:6});
 const unit={...actor,id:'comb-comp-'+construct.id,masterCombatantId:'comb-pc-'+owner.id,companionKind:'minion',constructPrototype:construct.constructPrototype,constructBreakage:{sparking:1,breakRounds:[100]},maxHp:construct.maxHp,currentHp:0,defeated:false,actionsRemaining:0} as Combatant;
 assert.equal(constructCheckpointIssue([owner],[unit]),undefined);
 assert.ok(constructCheckpointIssue([owner],[{...unit,actionsRemaining:1}]));
 assert.ok(constructCheckpointIssue([owner],[]));
 // A construct uses the same owner ledger as equipment, with its own stable ID.
 const ownerUnit:Combatant={...actor,id:'comb-pc-'+owner.id,feats:owner.feats,weaponInnovation:undefined,defeated:false};
 const healthy={...unit,currentHp:construct.maxHp,constructBreakage:undefined,actionsRemaining:2,commandedThisTurn:true};
 const resourceId=constructInnovationResourceId(construct.id);
 assert.equal(activeConstructInnovation([ownerUnit,healthy],ownerUnit)?.itemId,resourceId);
 assert.equal(activeConstructInnovation([ownerUnit,unit],ownerUnit),undefined);
 assert.equal(activeConstructInnovation([ownerUnit,{...healthy,masterCombatantId:'other'}],ownerUnit),undefined);
 assert.equal(activeConstructInnovation([ownerUnit,healthy,{...healthy,id:'comb-comp-other'}],ownerUnit),undefined);
 const locked={unstableInnovationItemId:resourceId};
 assert.deepEqual(retuneInnovation(owner,locked),{});
 assert.equal(retuneInnovation(owner,{unstableInnovationItemId:'construct:other'})?.unstableInnovationItemId,'construct:other');
 assert.equal(retuneInnovation({...owner,companions:[{...construct,currentHp:0}]},locked),locked);
 assert.equal(retuneInnovation({...owner,companions:[{...construct,constructDestroyed:true}]},locked),locked);
 const recovery=planInnovationRetuning([owner],{[owner.id]:locked});
 assert.ok(recovery.ids.has(owner.id));
 assert.deepEqual(recovery.apply({[owner.id]:locked})[owner.id],{});
 assert.equal(planInnovationRetuning([owner],{[owner.id]:locked},owner.id).ids.size,0);
}
