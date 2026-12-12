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
import {constructClimbSpeed,constructSpellDefense,constructRevolutionOptions,acquiredConstructRevolution,REVOLUTIONARY_INNOVATION,isOwnedConstructInnovation} from '../src/lib/rules/integration/constructCompanion';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {movementTraversalStep,movementTraversalProfile} from '../src/lib/rules/combat/movementTraversal';
import {actor} from './inventor-innovation.weapon-armor.cases';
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


{
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:wonder-gears')!;
 const starting=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:starting});
 const original=sheet.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const options=taggedClassChoiceOptions('Inventor',7,sheet.feats).find(o=>o.sourceId===BREAKTHROUGH_INNOVATION)!;
 assert.ok(options);assert.deepEqual(options.options,['Durable Construction','Marvelous Gears','Climbing Limbs','Antimagic Construction','Advanced Weaponry — primary attack (Entangling Form)','Advanced Weaponry — secondary attack (Entangling Form)','Accelerated Mobility','Increased Size','Projectile Launcher (B)','Projectile Launcher (P)','Amphibious Construction','Sensory Array']);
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

{
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!.choice;
 const p=createPrototypeConstruct('climb-test','Climber',7,choice,1,'climbing-limbs');
 const a={...actor,level:7,id:'comb-comp-'+p.id,companionKind:'minion',masterCombatantId:'test-owner',constructPrototype:p.constructPrototype,constructAdvanced:true,constructBreakthrough:p.constructBreakthrough,speedFt:p.speedFt,conditions:[],x:0,y:0,zFt:0} as Combatant;
 assert.equal(constructClimbSpeed(a),20);
 assert.equal(movementAllowanceFt(a,[a],'climb'),20);
 assert.equal(constructClimbSpeed({...a,constructPrototype:{...choice,modification:'wonder-gears'}}),12);
 assert.equal(constructClimbSpeed({...a,constructBreakthrough:undefined}),undefined);
 const tiles=new Map([['1,0',{x:1,y:0,elevationFt:15,terrain:'open' as const}]]) as Parameters<typeof movementTraversalStep>[3];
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
  for(const p of [createPrototypeConstruct('advanced-weaponry','Test',7,choice,1,selected),createPrototypeConstruct('advanced-weaponry','Test',15,choice,1,'durable-construction',true,selected)]){
   for(const trait of ['Disarm','Grapple','Trip']){
    assert.ok(p.weapons[index].traits.includes(trait));
    assert.ok(!p.weapons[1-index].traits.includes(trait));
    assert.ok(!p.weapons[2].traits.includes(trait));
   }
  }
  assert.ok(constructRevolutionOptions(choice,'durable-construction').some(o=>o.value===selected));
  assert.ok(!constructRevolutionOptions(choice,selected).some(o=>o.value.startsWith('advanced-weaponry-')));
 }
}

/** A later slot can add an earlier passive modification without losing its
 * original physical construct. Both the level and actual owned prerequisite
 * govern the composed profile. */
{
 const draft=createRecommendedDraft('Inventor',1);
 const initial=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:projectile-launcher-p')!;
 const picks=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:initial.label}:c);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:picks});
 const original=sheet.companions!.find(c=>c.constructPrototype)!;
 const boostOption=taggedClassChoiceOptions('Inventor',9,sheet.feats).find(o=>o.flag==='offensiveBoostDamage')!;
 const boost={sourceId:boostOption.sourceId,flag:boostOption.flag,value:'Ignition (fire)'};
 const selected=(b:string,r:string)=>[...picks,{sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value:b},boost,{sourceId:REVOLUTIONARY_INNOVATION,flag:'revolutionaryModification',value:r}];
 for(const [b,r,breakthrough,revolution] of [
  ['Accelerated Mobility','Climbing Limbs','accelerated-mobility','climbing-limbs'],
  ['Climbing Limbs','Accelerated Mobility','climbing-limbs','accelerated-mobility'],
  ['Wonder Gears','Marvelous Gears','wonder-gears','marvelous-gears'],
  ['Increased Size','Durable Construction','increased-size','durable-construction'],
  ['Durable Construction','Antimagic Construction','durable-construction','antimagic-construction']
 ] as const){
  const choices=selected(b,r);
  assert.ok(validTaggedConstructionChoices('Inventor',15,choices));
  const feats=directClassFeatureRecords('Inventor',15,choices).records;
  const comp=createPrototypeConstruct(original.id,original.name,15,initial.choice,0,breakthrough,true,revolution);
  const owner={...sheet,level:15,feats,companions:[comp]};
  assert.equal(acquiredConstructBreakthrough(owner),breakthrough);
  assert.equal(acquiredConstructRevolution(owner),revolution);
  const master:Combatant={...actor,id:'comb-pc-'+owner.id,className:'Inventor',level:15,feats,masterCombatantId:undefined};
  const live:Combatant={...actor,...constructCombatFacts(owner,comp),id:'comb-comp-'+comp.id,level:15,masterCombatantId:master.id,companionKind:'minion',weapons:comp.weapons,speedFt:comp.speedFt,conditions:[],x:0,y:0,zFt:0};
  assert.ok(isOwnedConstructInnovation([master,live],master,live));
  assert.ok(!isOwnedConstructInnovation([master,{...live,constructRevolution:'flight-chassis'}],master,{...live,constructRevolution:'flight-chassis'}));
  assert.ok(prototypeProjectile(live,comp.weapons[2]));
  if(b==='Accelerated Mobility'||r==='Accelerated Mobility'){
   assert.equal(comp.speedFt,40);assert.equal(constructClimbSpeed(live),20);
   assert.equal(movementAllowanceFt(live,[live],'climb'),20);
  }
  if(b==='Wonder Gears')assert.equal(live.skillRanks?.stealth,6);
  if(b==='Increased Size')assert.equal(comp.size,'Large');
  if(r==='Durable Construction'||b==='Durable Construction')assert.equal(comp.maxHp,145);
  if(r==='Antimagic Construction'){
   assert.equal(constructSpellDefense(live,true)[0]?.value,2);
   assert.deepEqual(constructSpellDefense({...live,level:14},true),[]);
   assert.deepEqual(constructSpellDefense(live,false),[]);
  }
  const grant=feats.find(f=>f.publishedFeatSourceId===REVOLUTIONARY_INNOVATION)!;
  assert.equal(acquiredConstructRevolution({...owner,feats:[...feats,grant]}),undefined);
 }
 assert.ok(!validTaggedConstructionChoices('Inventor',15,selected('Durable Construction','Durable Construction')));
 assert.ok(!validTaggedConstructionChoices('Inventor',15,selected('Durable Construction','Marvelous Gears')));
 assert.ok(!constructRevolutionOptions(initial.choice,'accelerated-mobility').some(o=>o.value==='accelerated-mobility'));
 assert.throws(()=>createPrototypeConstruct(original.id,original.name,15,initial.choice,0,'durable-construction',true,'durable-construction'));
}

/** Projectile Launcher remains one modification with two damage choices,
 * even when learned through a later class feature. */
{
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!.choice;
 for(const [type,mod] of [['bludgeoning','projectile-launcher-b'],['piercing','projectile-launcher-p']] as const){
  const early=createPrototypeConstruct('late-projectile','Test',7,choice,1,mod);
  const late=createPrototypeConstruct('late-projectile','Test',15,choice,3,'durable-construction',true,mod);
  for(const [p,level] of [[early,7],[late,15]] as const){
   const live:Combatant={...actor,id:'comb-comp-'+p.id,level,companionKind:'minion',masterCombatantId:'owner',constructPrototype:p.constructPrototype,constructAdvanced:p.constructAdvanced,constructStage:p.constructStage,constructBreakthrough:p.constructBreakthrough,constructRevolutionary:p.constructRevolutionary,constructRevolution:p.constructRevolution,weapons:p.weapons};
   assert.equal(p.weapons.length,3);
   const w=p.weapons[2];
   assert.equal(w.damageType,type);assert.equal(w.rangeIncrementFt,30);
   assert.ok(prototypeProjectile(live,w));
   assert.equal(prototypeProjectile(live,{...w,rangeIncrementFt:60}),false);
   assert.equal(prototypeProjectile({...live,constructRevolution:'projectile-launcher-b',constructRevolutionary:true,level:7},w),false);
  }
  assert.ok(!constructRevolutionOptions(choice,mod).some(o=>o.value.startsWith('projectile-launcher-')));
 }
 const launcher=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:projectile-launcher-p')!.choice;
 assert.ok(!constructBreakthroughOptions(launcher).some(o=>o.value.startsWith('projectile-launcher-')));
 assert.ok(!constructRevolutionOptions(launcher,'durable-construction').some(o=>o.value.startsWith('projectile-launcher-')));
}
