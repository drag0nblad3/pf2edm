import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {projectWeaponInnovation,innovationWeaponTraits,wieldedInnovation,isInnovationStartingGrant} from '../src/lib/rules/integration/inventorInnovation';
import {classCriticalEligibility} from '../src/lib/rules/integration/classCriticalPredicates';
import {criticalSpecializationActive,criticalSpecializationSupported} from '../src/lib/rules/integration/criticalSpecialization';
import type {Combatant} from '../src/types/pf2e';
const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Inventor',1),primaryWeaponId:'longsword',secondaryWeaponId:'mace'});
const i=projectWeaponInnovation(pc);assert.ok(i);
const weapon=pc.weapons.find(w=>w.id===i.weaponId)!;
for(const t of ['Disarm','Grapple','Trip'])assert.ok(weapon.traits.includes(t));
const other=pc.weapons.find(w=>w.id!==i.weaponId)!;
assert.equal(innovationWeaponTraits(pc,other),other);
assert.ok(isInnovationStartingGrant(pc,pc.inventory!.find(row=>row.id===i.itemId)!));
const actor={id:'comb-pc-'+pc.id,side:'pc',className:'Inventor',level:1,feats:pc.feats,weapons:pc.weapons,weaponInnovation:i,heldWeaponHands:{[i.weaponId]:1}} as Combatant;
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

import {replaceExclusiveScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
import {auditStartingGear} from '../src/lib/startingGearBudget';
import {ownedArmorInnovation,innovationArmorResistances} from '../src/lib/rules/integration/inventorArmorInnovation';
import {activeInnovationItemId,retuneInnovation,activeConstructInnovation,constructInnovationResourceId,planInnovationRetuning} from '../src/lib/rules/integration/inventorInnovation';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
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
}

import {innovationConstructionIssue,innovationWeaponDieStep,weaponModificationChoices,DYNAMIC_WEIGHTING,COMPLEX_SIMPLICITY} from '../src/lib/rules/integration/inventorInnovation';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
import {resolveWeaponDice} from '../src/lib/rules/resolution/weaponDamage';
import {normalizeTraits} from '../src/lib/rules/traits/traitRegistry';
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

import {CONSTRUCT_INNOVATION,createPrototypeConstruct,constructCombatFacts,prototypeProjectile} from '../src/lib/rules/integration/constructCompanion';
import {rescaleCompanionToLevel,recoverOwnedCompanion} from '../src/lib/pf2eCompanions';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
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

import {settleConstructZeroHp,constructSparking,settleConstructRecovery,settleConstructStabilization,restoreConstructHp,advanceConstructBreakage} from '../src/lib/rules/integration/constructVitality';
import {cannotAct} from '../src/lib/rules/combat/conditionState';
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

import {classLevelFeatureRequirements as constructClassEdges} from '../src/lib/characterSourceFacts';
import {companionVitality,companionVitalityIssue,projectCompanionVitality,collectCompanionVitality,agedConstructVitality,type ConstructCompanionVitality} from '../src/lib/campaigns/companionVitality';
import {repairConstructVitality,rebuildConstruct} from '../src/lib/campaigns/constructMaintenance';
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

import {constructChoiceOptions,ownedPrototype,selectedConstructChoice} from '../src/lib/rules/integration/constructCompanion';
import {planConstructEmergencyRound} from '../src/lib/campaigns/constructEmergencyRecovery';
import {constructCheckpointIssue} from '../src/lib/campaigns/companionVitality';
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

import {ADVANCED_CONSTRUCT_COMPANION,ownsAdvancedConstruct} from '../src/lib/rules/integration/constructCompanion';
{
 const draft=createRecommendedDraft('Inventor',1);
 const value=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:wonder-gears')!.label;
 const base=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value}:c)});
 const proto=base.companions?.find(c=>c.constructPrototype);assert.ok(proto);
 const feat={...base.feats[0],id:'test:advanced-construct',name:'Advanced Construct Companion',level:4,actions:'passive' as const,publishedFeatSourceId:ADVANCED_CONSTRUCT_COMPANION,sourceLink:undefined};
 const owner={...base,level:4,feats:[...base.feats,feat]};
 assert.equal(ownsAdvancedConstruct(owner),true);
 assert.equal(ownsAdvancedConstruct({...owner,level:3}),false);
 assert.equal(ownsAdvancedConstruct({...owner,feats:[...base.feats,{...feat,publishedFeatSourceId:undefined}]}),false);
 const ordinary=rescaleCompanionToLevel(proto,4,owner.maxHp,owner.ac,false);
 assert.equal(ordinary.constructAdvanced,undefined);
 assert.equal(ordinary.maxHp,42);
 const advanced=rescaleCompanionToLevel({...ordinary,currentHp:30},4,owner.maxHp,owner.ac,false,true);
 assert.equal(advanced.id,proto.id);
 assert.equal(advanced.maxHp,46);
 assert.equal(advanced.ac,20);
 assert.deepEqual(advanced.saves,{fortitude:11,reflex:12,will:10});
 assert.equal(advanced.perception,10);
 assert.equal(advanced.skills.athletics,10);
 assert.equal(advanced.skills.intimidation,8);
 assert.equal(advanced.skills.stealth,12);
 assert.equal(advanced.skills.survival,10);
 assert.equal(advanced.weapons[0].damageDice,2);
 assert.equal(advanced.weapons[0].attackBonus,10);
 assert.equal(advanced.weapons[0].damageBonus,4);
 assert.equal(advanced.weapons[0].striking,0);
 const sheet={...owner,companions:[advanced]};
 const facts=constructCombatFacts(sheet,advanced);
 assert.deepEqual(facts.playerAttributes,{str:4,dex:4,con:3,int:-4,wis:2,cha:0});
 assert.equal(facts.skillRanks?.stealth,4);
 assert.equal(facts.constructAdvanced,true);
 assert.equal(rescaleCompanionToLevel(advanced,5,owner.maxHp,owner.ac).weapons[0].damageDice,2);
 const broken=rescaleCompanionToLevel({...ordinary,currentHp:0,constructDestroyed:true},4,owner.maxHp,owner.ac,false,true);
 assert.equal(broken.currentHp,0);
 assert.equal(broken.constructDestroyed,true);
 const projectile=createPrototypeConstruct('test-projectile','Launcher',4,{sourceId:CONSTRUCT_INNOVATION,size:'Medium',secondary:'piercing',modification:'projectile-launcher-p'},true);
 const ranged=projectile.weapons.find(w=>w.isRanged)!;
 const unit={...actor,id:'comb-comp-'+projectile.id,level:4,masterCombatantId:'owner',companionKind:'minion' as const,constructPrototype:projectile.constructPrototype,constructAdvanced:true,weapons:projectile.weapons};
 assert.equal(ranged.damageDice,2);
 assert.ok(prototypeProjectile(unit,ranged));
 assert.equal(prototypeProjectile(unit,{...ranged,damageDice:3}),false);
}

import {INCREDIBLE_CONSTRUCT_COMPANION,PARAGON_CONSTRUCT_COMPANION,acquiredConstructStage,projectedConstructStage,constructStrikeIsMagical} from '../src/lib/rules/integration/constructCompanion';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
{
 const draft=createRecommendedDraft('Inventor',1);
 const option=constructChoiceOptions.find(o=>o.extra==='Medium:piercing:projectile-launcher-p')!;
 const base=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:option.label}:c)});
 const original=base.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const feat=(id:string,name:string,level:number)=>({...base.feats[0],id:'test:'+id,name,level,actions:'passive' as const,publishedFeatSourceId:id,sourceLink:undefined});
 const advanced=feat(ADVANCED_CONSTRUCT_COMPANION,'Advanced Construct Companion',4);
 const incredible=feat(INCREDIBLE_CONSTRUCT_COMPANION,'Incredible Construct Companion',8);
 const paragon=feat(PARAGON_CONSTRUCT_COMPANION,'Paragon Companion',14);
 const owner={...base,level:14,feats:[...base.feats,advanced,incredible,paragon]};
 assert.equal(acquiredConstructStage(owner),3);
 const prerequisites=[ADVANCED_CONSTRUCT_COMPANION,INCREDIBLE_CONSTRUCT_COMPANION,PARAGON_CONSTRUCT_COMPANION].map(id=>listCompendiumFeats().find(f=>f.sourceId===id)!);
 assert.ok(prerequisites.every(Boolean));
 for(let i=0;i<3;i++){
  const stageOwner={...owner,feats:[...base.feats,...[advanced,incredible,paragon].slice(0,i)]};
  assert.equal(checkFeatEligibility(prerequisites[i],contextFromCharacter(stageOwner)).status,'ok');
  if(i>0)assert.equal(checkFeatEligibility(prerequisites[i],contextFromCharacter({...stageOwner,feats:base.feats})).status,'blocked');
 }
 assert.equal(acquiredConstructStage({...owner,level:8}),2);
 assert.equal(acquiredConstructStage({...owner,feats:[...base.feats,advanced,paragon]}),1);
 assert.equal(acquiredConstructStage({...owner,feats:[...base.feats,incredible,paragon]}),0);
 const i=createPrototypeConstruct(original.id,original.name,8,option.choice,2);
 const p=createPrototypeConstruct(original.id,original.name,14,option.choice,3);
 assert.equal(i.maxHp,98);assert.equal(i.ac,26);
 assert.deepEqual(i.saves,{fortitude:17,reflex:18,will:16});
 assert.equal(i.skills.athletics,18);assert.equal(i.perception,16);
 assert.equal(i.weapons[0].attackBonus,16);assert.equal(i.weapons[0].damageBonus,8);assert.equal(i.weapons[0].damageDice,2);
 assert.equal(p.maxHp,178);assert.equal(p.ac,35);
 assert.deepEqual(p.saves,{fortitude:26,reflex:27,will:25});
 assert.equal(p.skills.athletics,27);assert.equal(p.perception,25);
 assert.equal(p.weapons[0].attackBonus,25);assert.equal(p.weapons[0].damageBonus,11);assert.equal(p.weapons[0].damageDice,3);
 const rebuilt=rescaleCompanionToLevel({...p,currentHp:0,constructDestroyed:true},15,100,30);
 assert.equal(projectedConstructStage(rebuilt),3);assert.equal(rebuilt.id,p.id);assert.equal(rebuilt.currentHp,0);assert.equal(rebuilt.constructDestroyed,true);
 const live={...actor,id:'comb-comp-'+p.id,side:'pc' as const,level:14,masterCombatantId:'comb-pc-'+owner.id,companionKind:'minion' as const,constructPrototype:p.constructPrototype,constructAdvanced:true,constructStage:3 as const,weapons:p.weapons,conditions:[]};
 for(const w of p.weapons){
  assert.equal(w.potency,0);assert.equal(w.striking,0);assert.equal(constructStrikeIsMagical(live,w),true);
  assert.equal(strikeDamageSource(live,w)?.magical,true);
  assert.equal(constructStrikeIsMagical(live,{...w,damageDice:4}),false);
 }
 assert.ok(prototypeProjectile(live,p.weapons[2]));
 assert.equal(constructStrikeIsMagical({...live,constructStage:undefined},p.weapons[0]),false);
 assert.throws(()=>createPrototypeConstruct(original.id,original.name,7,option.choice,2));
}

import {listCompendiumFeats} from '../src/lib/pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter} from '../src/lib/rulesFilter';

import {BREAKTHROUGH_INNOVATION,acquiredConstructBreakthrough,constructBreakthroughOptions} from '../src/lib/rules/integration/constructCompanion';
import {taggedClassChoiceOptions,taggedConstructionOptions,validTaggedConstructionChoices} from '../src/lib/taggedClassChoices';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
{
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:wonder-gears')!;
 const starting=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:starting});
 const original=sheet.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const options=taggedClassChoiceOptions('Inventor',7,sheet.feats).find(o=>o.sourceId===BREAKTHROUGH_INNOVATION)!;
 assert.ok(options);assert.deepEqual(options.options,['Durable Construction','Marvelous Gears','Climbing Limbs','Antimagic Construction','Advanced Weaponry — primary attack (Entangling Form)','Advanced Weaponry — secondary attack (Entangling Form)']);
 const pick={sourceId:BREAKTHROUGH_INNOVATION,flag:options.flag,value:'Marvelous Gears'};
 assert.ok(taggedConstructionOptions('Inventor',7,starting).some(o=>o.sourceId===pick.sourceId));
 assert.ok(validTaggedConstructionChoices('Inventor',7,[...starting,pick]));
 const records=directClassFeatureRecords('Inventor',7,[...starting,pick]).records;
 const parent=records.filter(f=>f.publishedFeatSourceId===BREAKTHROUGH_INNOVATION);
 assert.equal(parent.length,1);assert.equal(parent[0].extra,'marvelous-gears');
 const owner={...sheet,level:7,feats:records};
 assert.equal(acquiredConstructBreakthrough(owner),'marvelous-gears');
 assert.equal(acquiredConstructBreakthrough({...owner,level:6}),undefined);
 assert.equal(acquiredConstructBreakthrough({...owner,feats:[...records,parent[0]]}),undefined);
 const normal=createPrototypeConstruct(original.id,original.name,7,choice.choice,1);
 const durable=createPrototypeConstruct(original.id,original.name,7,choice.choice,1,'durable-construction');
 assert.equal(durable.maxHp,normal.maxHp+7);
 const marvelous=createPrototypeConstruct(original.id,original.name,7,choice.choice,1,'marvelous-gears');
 assert.equal(marvelous.skills.stealth,normal.skills.stealth!+2);
 const revolution=createPrototypeConstruct(original.id,original.name,15,choice.choice,3,'marvelous-gears',true);
 assert.equal(revolution.skills.stealth,15+8+7);
 const notWonder=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 assert.equal(constructBreakthroughOptions(notWonder.choice).some(o=>o.value==='marvelous-gears'),false);
 assert.throws(()=>createPrototypeConstruct(original.id,original.name,7,notWonder.choice,1,'marvelous-gears'));
 const scaled=rescaleCompanionToLevel({...durable,currentHp:0,constructDestroyed:true},8,100,30);
 assert.equal(scaled.constructBreakthrough,'durable-construction');assert.equal(scaled.id,original.id);assert.equal(scaled.currentHp,0);
}

import {constructClimbSpeed,constructSpellDefense} from '../src/lib/rules/integration/constructCompanion';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {movementTraversalStep,movementTraversalProfile} from '../src/lib/rules/combat/movementTraversal';
{
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!.choice;
 const p=createPrototypeConstruct('climb-test','Climber',7,choice,1,'climbing-limbs');
 const a={...actor,level:7,id:'comb-comp-'+p.id,companionKind:'minion',masterCombatantId:'test-owner',constructPrototype:p.constructPrototype,constructAdvanced:true,constructBreakthrough:p.constructBreakthrough,speedFt:p.speedFt,conditions:[],x:0,y:0,zFt:0} as Combatant;
 assert.equal(constructClimbSpeed(a),20);
 assert.equal(movementAllowanceFt(a,[a],'climb'),20);
 assert.equal(constructClimbSpeed({...a,constructPrototype:{...choice,modification:'wonder-gears'}}),12);
 assert.equal(constructClimbSpeed({...a,constructBreakthrough:undefined}),undefined);
 const tiles=new Map([['1,0',{x:1,y:0,elevationFt:15,terrain:'normal'}]]) as Parameters<typeof movementTraversalStep>[3];
 const profile=movementTraversalProfile(a,'climb');
 const step=movementTraversalStep(a,{x:0,y:0},{x:1,y:0},tiles,profile,0,false);
 assert.equal(step?.cost,15);
 const descent=movementTraversalStep(a,{x:1,y:0},{x:0,y:0},tiles,profile,0,false);
 assert.equal(descent?.dropFt,0);
 assert.equal(descent?.cost,15);
 const anti={...a,constructBreakthrough:'antimagic-construction'} as Combatant;
 assert.equal(constructSpellDefense(anti,true)[0]?.value,2);
 assert.deepEqual(constructSpellDefense(anti,false),[]);
 assert.deepEqual(constructSpellDefense(a,true),[]);
 assert.deepEqual(constructSpellDefense({...anti,level:6},true),[]);
}

{
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:projectile-launcher-p')!.choice;
 assert.ok(constructBreakthroughOptions(choice).some(o=>o.value==='turret-configuration'));
 const other=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:wonder-gears')!.choice;
 assert.ok(!constructBreakthroughOptions(other).some(o=>o.value==='turret-configuration'));
 for(const [selected,index] of [['advanced-weaponry-primary-entangling',0],['advanced-weaponry-secondary-entangling',1]] as const){
  const p=createPrototypeConstruct('advanced-weaponry','Test',7,choice,1,selected);
  for(const trait of ['Disarm','Grapple','Trip']){
   assert.ok(p.weapons[index].traits.includes(trait));
   assert.ok(!p.weapons[1-index].traits.includes(trait));
   assert.ok(!p.weapons[2].traits.includes(trait));
  }
 }
}
