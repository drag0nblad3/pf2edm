import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classStanceState,arcaneCascadeStrikeDamage} from '../src/lib/earlyClassFeatures';
import {resolveRolledEffectSave,getEffectiveSave} from '../src/lib/rules/combat/statistics';
import {explorationSkillModifier,keenRecollectionProficiency} from '../src/lib/rules/exploration/untrainedImprovisation';
import {keenRecollectionBonus} from '../src/lib/rules/combat/recallKnowledge';
import {hero,blocker,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import type {Combatant} from '../src/types/pf2e';
{
 const actor:Combatant={...blocker,className:'Magus',playerSubclass:'Sparkling Targe',stanceState:classStanceState('Arcane Cascade'),saves:{fortitude:5,reflex:5,will:5}};
 const roll=(a:Combatant,magical:boolean,extra:Parameters<typeof resolveRolledEffectSave>[5]=[])=>resolveRolledEffectSave(a,'reflex',10,15,[],extra,undefined,{magical}).total;
 assert.equal(roll(actor,true),7);
 assert.equal(roll(actor,false),5);
 assert.equal(getEffectiveSave(actor,'reflex'),5);
 assert.equal(roll({...actor,stanceState:undefined},true),5);
 assert.equal(roll({...actor,shieldHeld:false},true),5);
 assert.equal(roll({...actor,shield:{...actor.shield!,currentHp:0}},true),5);
 assert.equal(roll({...actor,playerSubclass:'Laughing Shadow'},true),5);
 assert.equal(roll(actor,true,[{source:'cover',type:'circumstance',value:3}]),8);
 assert.equal(roll({...actor,shield:undefined,shieldHeld:false,conditions:[{name:'Magic Shield'}]},true),6);
 const shadow:Combatant={...hero,className:'Magus',playerSubclass:'Laughing Shadow',stanceState:classStanceState('Arcane Cascade'),heldWeaponHands:{[sword.id]:1},shieldHeld:false,freeHands:1};
 assert.equal(arcaneCascadeStrikeDamage(shadow,sword,true)?.amount,3);
 assert.equal(arcaneCascadeStrikeDamage({...shadow,heldItemHands:{potion:1}},sword,true)?.amount,1);
 assert.equal(arcaneCascadeStrikeDamage({...shadow,combatGrabHands:1},sword,true)?.amount,1);
}
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Investigator',3));
 const base={...pc,skills:{...pc.skills,arcana:{profRank:0 as const,modifier:pc.attributes.int}},feats:[]};
 assert.equal(keenRecollectionProficiency(base,'arcana',0,pc.attributes.int,pc.attributes),3);
 assert.equal(explorationSkillModifier(base,'arcana','recall-knowledge-ancient-history'),pc.attributes.int+3);
 assert.equal(explorationSkillModifier(base,'arcana','identify-magic'),pc.attributes.int);
 assert.equal(explorationSkillModifier({...base,level:2},'arcana','recall-knowledge'),pc.attributes.int);
 assert.equal(explorationSkillModifier({...base,className:'Rogue'},'arcana','recall-knowledge'),pc.attributes.int);
 assert.equal(keenRecollectionProficiency(base,'arcana',2,pc.attributes.int,pc.attributes),0);
 assert.equal(keenRecollectionProficiency(base,'arcana',0,pc.attributes.int+1,pc.attributes),0);
 const actor:Combatant={...hero,className:'Investigator',level:3,playerAttributes:pc.attributes,skillRanks:{arcana:0},skills:{...hero.skills,arcana:pc.attributes.int}};
 assert.equal(keenRecollectionBonus(actor,'arcana'),3);
}

import {hasAlchemicalSciences,ALCHEMICAL_SCIENCES,bestTinctureForFormula} from '../src/lib/alchemistClass';
import {vialMax} from '../src/lib/dailyResources';
import {formulaGrantPools} from '../src/lib/campaigns/formulas';
import {planQuickAlchemy,expireQuickAlchemy} from '../src/lib/rules/integration/alchemistActions';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',3),subclassName:'Alchemical Sciences'});
 assert.ok(hasAlchemicalSciences(sheet));
 assert.equal(vialMax(sheet),Math.max(0,sheet.attributes.int));
 const pools=formulaGrantPools(sheet).filter(p=>p.key.startsWith(ALCHEMICAL_SCIENCES+'#'));
 assert.deepEqual(pools.map(p=>p.count),[2,1,1]);
 assert.ok(sheet.formulaBook);
 const item=bestTinctureForFormula('Elixir of Life',3);
 assert.ok(item?.healFormula);
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Alchemical Sciences',level:3,shieldHeld:false,formulaBook:['Elixir of Life'],daily:{vials:{current:2,max:2}},heldWeaponHands:{},heldItemHands:{},freeHands:2,carriedItems:[{id:'kit',name:"Alchemist's Toolkit",hands:1,drawAllowed:false,toolkit:{kind:'alchemy',sourceId:'fixture',bonus:0,worn:true,nativeBaseVerified:false}}]};
 const made=planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:'Elixir of Life'},1);
 assert.ok(made.ok,JSON.stringify(made));
 if(made.ok){
  assert.equal(made.state[0].daily?.vials?.current,1);
  assert.equal(made.state[0].actionsRemaining,2);
  assert.equal(made.item.quickAlchemyExpiry,'end-turn');
  assert.ok(made.state[0].heldItemHands?.['quick-dose:'+made.item.id]);
  assert.equal(expireQuickAlchemy(made.state[0],'end',1).consumables?.length,0);
 }
 assert.equal(planQuickAlchemy([actor],actor.id,actor.id,{mode:'quick-vial'},1).ok,false);
 assert.equal(planQuickAlchemy([{...actor,carriedItems:[]}],actor.id,actor.id,{mode:'tincture',formula:'Elixir of Life'},1).ok,false);
 assert.equal(planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:'Frost Vial'},1).ok,false);
}

import {inspectionAvailable,spendInspection} from '../src/lib/rules/integration/investigatorInspection';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),subclassName:'Empiricism'});
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Empiricism',feats:sheet.feats};
 const clock={encounterId:'inspection',round:1};
 assert.equal(inspectionAvailable(actor,clock),true);
 const spent=spendInspection(actor,clock);
 assert.equal(spent.actionsRemaining,actor.actionsRemaining);
 assert.equal(inspectionAvailable(spent,clock),false);
 assert.equal(inspectionAvailable(spent,{...clock,round:100}),false);
 assert.equal(inspectionAvailable(spent,{...clock,round:101}),true);
 assert.equal(inspectionAvailable({...actor,playerSubclass:'Forensic Medicine'},clock),false);
 assert.equal(inspectionAvailable({...actor,feats:[]},clock),false);
 assert.throws(()=>spendInspection(spent,clock));
}

// Campaign elapsed time survives new encounter initiative and round counters.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),subclassName:'Empiricism'});
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Empiricism',feats:sheet.feats};
 const spent=spendInspection(actor,{encounterId:'first',round:1,nowSeconds:120});
 const next={...actor,daily:spent.daily};
 assert.equal(inspectionAvailable(next,{encounterId:'second',round:1,nowSeconds:719}),false);
 assert.equal(inspectionAvailable(next,{encounterId:'second',round:1,nowSeconds:720}),true);
 assert.equal(inspectionAvailable(next,{encounterId:'second',round:1}),false);
 assert.equal(inspectionAvailable(next,{encounterId:'second',round:1,nowSeconds:NaN}),false);
 assert.equal(inspectionAvailable(next,{encounterId:'second',round:1,nowSeconds:0}),false);
}

import {assignDefaultInvestigation,investigationCheckModifier} from '../src/lib/rules/integration/investigatorLead';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Investigator',1));
 const actor:Combatant={...hero,className:'Investigator',level:1,feats:sheet.feats};
 const low:Combatant={...blocker,id:'low',side:'enemy',level:1,currentHp:10,defeated:false};
 const high:Combatant={...low,id:'high',level:5};
 const tie:Combatant={...high,id:'tie'};
 const dead:Combatant={...high,id:'dead',level:9,currentHp:0,defeated:true};
 const state=[actor,low,tie,high,dead];
 const lead=assignDefaultInvestigation(state,false)[0];
 assert.equal(lead.investigationTargetId,'high');
 assert.equal(investigationCheckModifier(lead,'high'),1);
 assert.equal(investigationCheckModifier(lead,'tie'),0);
 assert.equal(assignDefaultInvestigation(state,true)[0].investigationTargetId,undefined);
 assert.equal(assignDefaultInvestigation([actor],false)[0].investigationTargetId,undefined);
 assert.equal(assignDefaultInvestigation([{...actor,feats:[]},high],false)[0].investigationTargetId,undefined);
 assert.equal(assignDefaultInvestigation([{...actor,className:'Fighter'},high],false)[0].investigationTargetId,undefined);
 assert.equal(assignDefaultInvestigation([{...actor,masterCombatantId:'owner'},high],false)[0].investigationTargetId,undefined);
}

import {clueInBonus,spendClueIn} from '../src/lib/rules/integration/investigatorLead';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Investigator',1));
 const inv:Combatant={...hero,id:'investigator',className:'Investigator',level:1,feats:sheet.feats,reactionAvailable:true,conditions:[],languages:['Common']};
 const ally:Combatant={...hero,id:'ally',className:'Fighter',conditions:[],languages:['Common']};
 const target:Combatant={...blocker,id:'case',side:'enemy',level:3,defeated:false,currentHp:10};
 const investigator=assignDefaultInvestigation([inv,ally,target],false)[0];
 const clock={encounterId:'clue',round:1,nowSeconds:100};
 const tiles=new Map();
 assert.equal(clueInBonus(investigator,ally,target,clock,tiles),1);
 assert.equal(clueInBonus(investigator,investigator,target,clock,tiles),0);
 assert.equal(clueInBonus(investigator,ally,{...target,id:'other'},clock,tiles),0);
 assert.equal(clueInBonus(investigator,{...ally,languages:['Elven']},target,clock,tiles),0);
 assert.equal(clueInBonus({...investigator,reactionAvailable:false},ally,target,clock,tiles),0);
 const spent=spendClueIn(investigator,ally,target,clock,tiles);
 assert.equal(spent.reactionAvailable,false);
 assert.equal(spent.actionsRemaining,investigator.actionsRemaining);
 const reset={...investigator,daily:spent.daily};
 assert.equal(clueInBonus(reset,ally,target,{encounterId:'next',round:1,nowSeconds:699},tiles),0);
 assert.equal(clueInBonus(reset,ally,target,{encounterId:'next',round:1,nowSeconds:700},tiles),1);
}

import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {reviewedPreventiveTincture,isReviewedTemporaryTincture} from '../src/lib/rules/integration/tinctureStock';
import {itemFor,isNativeDrinkConsumable,healingDoseReadiness} from '../src/lib/rules/integration/healingConsumableAdmission';
import {timedConsumableGrant} from '../src/lib/rules/integration/timedConsumableEffects';
{
 const source=lookupEquipment('equipment:ktjFOp3U0wQD9t0Z')!;
 const base=reviewedPreventiveTincture(source);
 assert.ok(base,'reviewed lesser antidote');
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Alchemical Sciences',level:3,formulaBook:[source.n],daily:{vials:{current:2,max:2}},heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,carriedItems:[{id:'kit',name:"Alchemist's Toolkit",hands:1,drawAllowed:false,toolkit:{kind:'alchemy',sourceId:'fixture',bonus:0,worn:true,nativeBaseVerified:false}}]};
 const made=planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:source.n},1);
 assert.ok(made.ok,JSON.stringify(made));
 if(made.ok){
  const owner=made.state[0],item=made.item;
  assert.ok(isReviewedTemporaryTincture(item));
  assert.ok(isNativeDrinkConsumable(item));
  assert.equal(itemFor(owner,item.id),item);
  assert.ok(healingDoseReadiness(owner,item).held);
  assert.equal(timedConsumableGrant(item,120,actor.id)?.expiresAtSeconds,21720);
  assert.equal(owner.daily?.vials?.current,1);
  assert.equal(isReviewedTemporaryTincture({...item,name:'Counterfeit'}),false);
  assert.equal(isReviewedTemporaryTincture({...item,quickAlchemyExpiry:'start-next-turn'}),false);
  assert.equal(itemFor({...owner,className:'Fighter'},item.id),undefined);
  assert.equal(expireQuickAlchemy(owner,'end',1).carriedItems?.some(i=>i.consumableId===item.id),false);
 }
}

// Methodology grants use the pinned feature/action identities rather than a feat-name match.
{
 const empiric=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),subclassName:'Empiricism'});
 assert.ok(empiric.feats.some(f=>f.publishedFeatSourceId==='class-features:g3mNzNphtVxyR9Xr'));
 assert.ok(empiric.feats.some(f=>f.publishedFeatSourceId==='actions:jftNJjBNxp2cleoi'));
 const alchemical=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),subclassName:'Alchemical Sciences'});
 assert.ok(alchemical.feats.some(f=>f.publishedFeatSourceId===ALCHEMICAL_SCIENCES));
 assert.ok(alchemical.feats.some(f=>f.publishedFeatSourceId==='actions:QHFMeJGzFWj2QczA'));
}
// Fixed and activation-choice mutagens reuse reviewed native drink mechanics.
{
 for(const id of ['equipment:xE0EdDrf734l2fQH','equipment:5MKBwpE401uz4kNN','equipment:YwRAHWW8yUI07sy9']){
  const source=lookupEquipment(id)!;
  assert.ok(reviewedPreventiveTincture(source),source.n);
  const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Alchemical Sciences',level:1,formulaBook:[source.n],daily:{vials:{current:1,max:1}},heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,carriedItems:[{id:'kit',name:"Alchemist's Toolkit",hands:1,drawAllowed:false,toolkit:{kind:'alchemy',sourceId:'fixture',bonus:0,worn:true,nativeBaseVerified:false}}]};
  const made=planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:source.n},1);
  assert.ok(made.ok,JSON.stringify(made));
  if(made.ok){assert.ok(isNativeDrinkConsumable(made.item));assert.ok(healingDoseReadiness(made.state[0],made.item).held);assert.equal(made.state[0].daily?.vials?.current,0);}
 }
 assert.ok(reviewedPreventiveTincture(lookupEquipment('equipment:ZGojRKG1yYiVWemR')));
}

import {explorationInspectionAvailable,spendExplorationInspection} from '../src/lib/rules/integration/investigatorInspection';
{
 const pc={...buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),subclassName:'Empiricism'}),daily:{}};
 assert.ok(explorationInspectionAvailable(pc,'sense-motive',0.1,100));
 assert.equal(explorationInspectionAvailable(pc,'sense-motive',1,100),false);
 assert.equal(explorationInspectionAvailable(pc,'recall-knowledge-forensic',10,100),false);
 assert.equal(explorationInspectionAvailable(pc,'sense-motive',0.1,undefined),false);
 assert.equal(explorationInspectionAvailable({...pc,subclass:'Interrogation'},'sense-motive',0.1,100),false);
 const daily=spendExplorationInspection(pc,'sense-motive',0.1,100);
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Empiricism',feats:pc.feats,daily};
 assert.equal(inspectionAvailable(actor,{encounterId:'after-dialogue',round:1,nowSeconds:699}),false);
 assert.equal(inspectionAvailable(actor,{encounterId:'after-dialogue',round:1,nowSeconds:700}),true);
 const combatSpent=spendInspection(actor,{encounterId:'after-dialogue',round:1,nowSeconds:700});
 assert.equal(explorationInspectionAvailable({...pc,daily:combatSpent.daily},'sense-motive',0.1,1299),false);
 assert.equal(explorationInspectionAvailable({...pc,daily:combatSpent.daily},'recall-knowledge-oddity',0.1,1300),true);
}

{
 const source=lookupEquipment('equipment:mbrwudO35tItsldq')!;
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Alchemical Sciences',level:1,formulaBook:[source.n],daily:{vials:{current:1,max:1}},heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,carriedItems:[{id:'kit',name:"Alchemist's Toolkit",hands:1,drawAllowed:false,toolkit:{kind:'alchemy',sourceId:'fixture',bonus:0,worn:true,nativeBaseVerified:false}}]};
 assert.equal(planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:source.n},1).ok,false);
 assert.equal(planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:source.n,energy:'sonic'},1).ok,false);
 const made=planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:source.n,energy:'fire'},1);
 assert.ok(made.ok,JSON.stringify(made));
 if(made.ok){
  assert.equal(made.item.mutagenEnergyChoice?.energy,'fire');
  assert.ok(isReviewedTemporaryTincture(made.item));
  assert.equal(isReviewedTemporaryTincture({...made.item,mutagenEnergyChoice:undefined}),false);
 }
}

import {planCombatLightActivation} from '../src/lib/rules/integration/combatLightActivation';
import {illuminationGrant} from '../src/lib/rules/integration/illumination';
{
 const actor:Combatant={...hero,className:'Investigator',playerSubclass:'Alchemical Sciences',level:1,formulaBook:['Glow Rod'],daily:{vials:{current:1,max:1}},heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,carriedItems:[{id:'kit',name:"Alchemist's Toolkit",hands:1,drawAllowed:false,toolkit:{kind:'alchemy',sourceId:'fixture',bonus:0,worn:true,nativeBaseVerified:false}}]};
 const made=planQuickAlchemy([actor],actor.id,actor.id,{mode:'tincture',formula:'Glow Rod'},1);
 assert.ok(made.ok,JSON.stringify(made));
 if(made.ok){
  assert.equal(made.item.category,'other');
  assert.equal(made.state[0].heldItemHands?.['quick-dose:'+made.item.id],1);
  assert.equal(planCombatLightActivation(made.state,actor.id,actor.id,made.item.id,1,undefined).ok,false);
  const activated=planCombatLightActivation(made.state,actor.id,actor.id,made.item.id,1,120);
  assert.ok(activated.ok,JSON.stringify(activated));
  if(activated.ok){
   const lit=activated.state[0],condition=lit.conditions.find(c=>illuminationGrant(c));
   assert.equal(lit.actionsRemaining,1);
   assert.equal(lit.consumables?.find(i=>i.id===made.item.id)?.usedThisSession,1);
   assert.equal(condition?.expiresAtSeconds,21720);
   assert.equal(illuminationGrant(condition!)?.brightRadiusFt,20);
   assert.equal(expireQuickAlchemy(lit,'end',1).conditions.some(c=>illuminationGrant(c)),true);
  }
 }
}

import {searchEquipment} from '../src/lib/equipmentCompendium';
import {TWISTING_TREE_REGRIP,TWISTING_TREE,projectTwistingTreeStaff} from '../src/lib/rules/integration/magusTwistingTree';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {wieldedParryWeapon,settleWeaponParry,weaponParryAC,reconcileWeaponParry} from '../src/lib/rules/traits/weaponParry';
import {ordinaryAthleticsAvailable} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {equipmentRequest,dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {roundUseIssue} from '../src/lib/rules/integration/abilityResources';
import {enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const source=searchEquipment({type:'weapon',query:'staff'}).find(e=>e.rm&&e.baseItem==='staff'&&e.n==='Staff'&&e.category==='simple'&&e.usage==='held-in-one-hand');
 assert.ok(source);
 const staff={...sword,id:'staff',name:'Staff',equipmentSourceId:source.id,group:'club' as const,weaponCategory:'simple' as const,damageDie:4,damageType:'bludgeoning',traits:['Two-Hand d8'],reachFt:5,handsRequired:1 as const,attackHands:1 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Twisting Tree',weapons:[staff],heldWeaponHands:{staff:1},shieldHeld:false,freeHands:1,skills:{athletics:8} as Combatant['skills']};
 const two={...magus,heldWeaponHands:{staff:2},freeHands:0};
 const target={...enemy,x:2,y:0,saves:{fortitude:5,reflex:5,will:5},reactionAvailable:false};
 assert.equal(liveWeaponTraitProfile(magus,staff,target.id).normalDie,6);
 assert.equal(liveWeaponTraitProfile(magus,staff,target.id).agile,true);
 assert.equal(liveWeaponTraitProfile(two,staff,target.id).normalDie,8);
 assert.equal(liveWeaponTraitProfile(two,staff,target.id).agile,false);
 assert.equal(getEffectiveAttackBonus(magus,staff,null,1).bonus,getEffectiveAttackBonus(two,staff,null,1).bonus+1);
 assert.equal(meleeReachFt(magus,staff),5);
 assert.equal(meleeReachFt(two,staff),10);
 assert.equal(wieldedParryWeapon(magus,staff.id),undefined);
 assert.ok(wieldedParryWeapon(two,staff.id));
 const parried=settleWeaponParry(two,staff.id,{encounterId:'staff-test',turnOwnerId:two.id});
 assert.equal(weaponParryAC(parried)[0]?.value,1);
 const released=reconcileWeaponParry({...parried,heldWeaponHands:{staff:1},freeHands:1});
 assert.equal(weaponParryAC(released).length,0);
 assert.equal(ordinaryAthleticsAvailable([two,target],two.id,target.id,'trip',false,geometry.strike),true);
 assert.equal(ordinaryAthleticsAvailable([magus,target],magus.id,target.id,'trip',false,geometry.strike),false);
 for(const other of [{...magus,className:'Fighter'},{...magus,playerSubclass:'Laughing Shadow'},{...magus,heldWeaponHands:{staff:0}},{...magus,masterCombatantId:'other'}]){
  assert.equal(projectTwistingTreeStaff(other,staff),staff);
 }
 const forged={...staff,equipmentSourceId:undefined};
 assert.equal(projectTwistingTreeStaff(magus,forged),forged);
 const g={...geometry,encounter:{...geometry.encounter,id:'staff-test'},strike:{...geometry.strike,encounter:{...geometry.strike.encounter,id:'staff-test'}}};
 const inCascade={...magus,stanceState:classStanceState('Arcane Cascade'),actionsRemaining:0};
 const req=equipmentRequest('free-grip-1',magus.id,TWISTING_TREE_REGRIP,{kind:'weapon',weaponId:staff.id});
 const snapshot=initialCombatantSnapshot([inCascade,target]);
 const available=previewBasicAction(snapshot,req,g);
 assert.ok(available.route==='resolver'&&available.result.allowed);
 const paid=dispatchCombatAction(snapshot,req,0,g,new SeededRandom(42));
 assert.ok(paid.route.route==='resolver'&&paid.route.result.status==='completed',JSON.stringify(paid.route));
 const regripped=paid.snapshot.state.find(a=>a.id===magus.id)!;
 assert.equal(regripped.heldWeaponHands?.staff,2);
 assert.equal(regripped.actionsRemaining,0);
 assert.ok(roundUseIssue(regripped,TWISTING_TREE+':regrip',{encounterId:'staff-test',round:1}));
 const release=equipmentRequest('release-grip',magus.id,'basic:release-grip',{kind:'weapon',weaponId:staff.id});
 const releasedAgain=dispatchCombatAction(paid.snapshot,release,paid.snapshot.revision,g,new SeededRandom(42));
 assert.equal(releasedAgain.snapshot.state.find(a=>a.id===magus.id)?.heldWeaponHands?.staff,1);
 const second=equipmentRequest('free-grip-2',magus.id,TWISTING_TREE_REGRIP,{kind:'weapon',weaponId:staff.id});
 const denied=previewBasicAction(releasedAgain.snapshot,second,g);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 const next=previewBasicAction(releasedAgain.snapshot,second,{...g,strike:{...g.strike,round:2}});
 assert.ok(next.route==='resolver'&&next.result.allowed);
 const noStance=previewBasicAction(initialCombatantSnapshot([magus,target]),req,g);
 assert.ok(noStance.route==='resolver'&&!noStance.result.allowed);
 assert.equal(staff.damageDie,4);
 assert.deepEqual(staff.traits,['Two-Hand d8']);
}

import {recordWeaponAttempt,weaponTurnId} from '../src/lib/rules/integration/weaponHistory';
import {twofoldTineIntensified} from '../src/lib/rules/integration/magusTwofoldTine';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
{
 const left={...sword,id:'left',handsRequired:1 as const,attackHands:1 as const};
 const right={...sword,id:'right',handsRequired:1 as const,attackHands:1 as const};
 const spare={...sword,id:'spare',handsRequired:1 as const,attackHands:1 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Twofold Tine',stanceState:classStanceState('Arcane Cascade'),
  weapons:[left,right,spare],heldWeaponHands:{left:1,right:1},shieldHeld:false,freeHands:0};
 const target={...enemy,maxHp:200,currentHp:200};
 const turnId=weaponTurnId(magus,magus.id,1)!;
 const attempt={id:'first',turnId,weaponId:left.id,targetId:enemy.id,outcome:'failure' as const};
 const history=recordWeaponAttempt(magus,attempt);
 assert.equal(history[0].twofoldTineWeaponId,right.id);
 const after={...magus,weaponAttemptsThisTurn:history};
 const damage=(actor:Combatant,w:typeof left,turn:string|undefined,crit=false)=>planStrikeDamage(actor,target,w,[actor,target],1,crit,false,false,{weaponHistoryTurnId:turn},()=>1).extraPackets.filter(p=>p.type==='force').reduce((n,p)=>n+p.amount,0);
 assert.equal(damage(magus,right,turnId),1);
 assert.equal(damage(after,left,turnId),1);
 assert.equal(damage(after,right,turnId),2);
 assert.equal(damage(after,right,turnId,true),4);
 assert.equal(damage({...after,level:7},right,turnId),4);
 assert.equal(damage({...after,level:15},right,turnId),6);
 assert.equal(damage(after,right,weaponTurnId(magus,magus.id,2)),1);
 assert.equal(damage(after,right,undefined),1);
 assert.equal(damage({...after,stanceState:undefined},right,turnId),0);
 assert.equal(damage({...after,playerSubclass:'Starlit Span'},right,turnId),1);
 assert.equal(damage({...after,heldWeaponHands:{left:1,spare:1}},spare,turnId),1);
 const replacement={...after,heldWeaponHands:{left:1,spare:1}};
 assert.equal(recordWeaponAttempt(replacement,{...attempt,outcome:'success'})[0].twofoldTineWeaponId,right.id);
 assert.equal(recordWeaponAttempt({...magus,stanceState:undefined},attempt)[0].twofoldTineWeaponId,undefined);
 assert.equal(recordWeaponAttempt({...magus,heldWeaponHands:{left:2}},attempt)[0].twofoldTineWeaponId,undefined);
 assert.equal(recordWeaponAttempt({...magus,weapons:[left,{...right,isRanged:true}]},attempt)[0].twofoldTineWeaponId,undefined);
 assert.equal(recordWeaponAttempt({...magus,heldWeaponHands:{left:1}}, {...attempt,twofoldTineWeaponId:right.id})[0].twofoldTineWeaponId,undefined);
 assert.equal(twofoldTineIntensified(JSON.parse(JSON.stringify(after)),right,turnId),true);
 const first=dispatchCombatAction(initialCombatantSnapshot([magus,target]),strikeRequest('twofold:first',magus.id,target.id,left.id),0,geometry,new SeededRandom(42));
 assert.ok(first.route.route==='resolver'&&first.route.result.status==='completed',JSON.stringify(first.route));
 const owner=first.snapshot.state.find(a=>a.id===magus.id)!;
 assert.equal(owner.weaponAttemptsThisTurn?.[0]?.twofoldTineWeaponId,right.id);
 assert.equal(twofoldTineIntensified(owner,right,turnId),true);
 const second=dispatchCombatAction(first.snapshot,strikeRequest('twofold:second',magus.id,target.id,right.id),first.snapshot.revision,geometry,new SeededRandom(42));
 assert.ok(second.route.route==='resolver'&&second.route.result.status==='completed',JSON.stringify(second.route));
 assert.equal(second.snapshot.state.find(a=>a.id===magus.id)?.weaponAttemptsThisTurn?.[1]?.twofoldTineWeaponId,left.id);
}
