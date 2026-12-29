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

import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
{
 const magus={...hero,className:'Magus',level:1,playerSubclass:'Inexorable Iron',stanceState:classStanceState('Arcane Cascade'),resistances:[],weaknesses:[],immunities:[]};
 const spell={targetId:magus.id,rawDamage:10,damageType:'fire',extra:{spell:true,attackerId:enemy.id}};
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,spell).total,9);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],{...magus,resistances:[{type:'fire',value:3}]},spell).total,7);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],{...magus,resistances:[{type:'all',value:3}]},spell).total,7);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,{...spell,extra:{attackerId:enemy.id}}).total,10);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,{...spell,extra:{attackerId:enemy.id,damageSource:{directEffectTraits:['fire','impulse']}}}).total,9);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,{...spell,extra:{...spell.extra,packets:[{amount:5,type:'fire'},{amount:5,type:'fire'}]}}).total,9);
 const mixed={...spell,extra:{...spell.extra,packets:[{amount:5,type:'fire'},{amount:5,type:'cold'}]}};
 assert.equal(resolveCombatDamageMitigation([magus,enemy],{...magus,resistances:[{type:'fire',value:3}]},mixed).total,6);
 const target={...enemy,currentHp:40,maxHp:40};
 const damage=planStrikeDamage(magus,target,sword,[magus,target],1,false,false,false,undefined,()=>4);
 assert.equal(damage.cascadeOnly,true);
 assert.equal(damage.weaponComponentPackets,1);
 assert.deepEqual(damage.extraPackets,[{amount:1,type:'force'}]);
 assert.equal(strikeDamageSource(magus,sword,{mixed:damage.extraPackets.length>damage.weaponComponentPackets})?.magical,true);
 const lethalTarget={...enemy,ac:5,currentHp:1,maxHp:20};
 const weapon={...sword,traits:['Nonlethal']};
 const nonlethalMagus={...magus,weapons:[weapon]};
 const result=dispatchCombatAction(initialCombatantSnapshot([nonlethalMagus,lethalTarget]),strikeRequest('cascade-nonlethal',magus.id,lethalTarget.id,weapon.id),0,geometry,new SeededRandom(42));
 assert.equal(result.route.route,'resolver');
 assert.equal(result.snapshot.state.find(a=>a.id===lethalTarget.id)?.defeated,true);
 assert.ok(result.snapshot.state.find(a=>a.id===lethalTarget.id)?.conditions.some(k=>k.name==='Unconscious'));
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
 const veteran={...investigator,level:8,feats:[...investigator.feats!,{...classifyImportedFeat('Clue Them All In','Class',8),slot:'Class Feat 8'}]};
 const shared=spendClueIn(veteran,ally,target,clock,tiles);
 const other={...ally,id:'other-ally'};
 assert.equal(shared.reactionAvailable,false);
 assert.equal(clueInBonus(shared,other,target,{...clock,nowSeconds:105},tiles),1);
 assert.equal(spendClueIn(shared,other,target,{...clock,nowSeconds:105},tiles),shared,'no second reaction or cooldown payment');
 assert.equal(clueInBonus(shared,other,target,{...clock,nowSeconds:106},tiles),0);
 assert.equal(clueInBonus(shared,other,target,clock,tiles,'seek'),0);
 assert.equal(clueInBonus(shared,other,target,{...clock,encounterId:'different'},tiles),0);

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
import {activeClassStance} from '../src/lib/earlyClassFeatures';
import {RELOADING_CASCADE,volatileSparkFirearm} from '../src/lib/rules/integration/magusVolatileSpark';
import {equipmentRequest,initialCombatantSnapshot,dispatchCombatAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
{
 const source=searchEquipment({type:'weapon',query:'pistol'}).find(e=>e.group==='firearm'&&e.usage==='held-in-one-hand');
 assert.ok(source);
 const pistol={...sword,id:'pistol',name:source.n,equipmentSourceId:source.id,group:'firearm' as const,isRanged:true,rangeIncrementFt:30,traits:[],loaded:false,reload:1,handsRequired:1 as const,attackHands:1 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Volatile Spark',feats:[classifyImportedFeat('Arcane Cascade','Feature',1)],weapons:[pistol],heldWeaponHands:{pistol:1},freeHands:1,shieldHeld:false,stanceTurnSequence:1};
 const g={...geometry,encounter:{...geometry.encounter,ammunitionTracking:false},strike:{...geometry.strike,encounter:{...geometry.strike.encounter,ammunitionTracking:false}}};
 assert.equal(volatileSparkFirearm(magus,pistol),true);
 const req=equipmentRequest('reloading-cascade',magus.id,RELOADING_CASCADE,{kind:'weapon',weaponId:pistol.id});
 const init=initialCombatantSnapshot([magus,enemy]);
 const preview=previewBasicAction(init,req,g);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const action=dispatchCombatAction(init,req,0,g,new SeededRandom(42));
 assert.ok(action.route.route==='resolver'&&action.route.result.status==='completed',JSON.stringify(action.route));
 const owner=action.snapshot.state.find(a=>a.id===magus.id)!;
 assert.equal(activeClassStance(owner),'Arcane Cascade');
 assert.equal(owner.weapons[0].loaded,true);
 assert.equal(owner.actionsRemaining,magus.actionsRemaining-1);
 assert.equal(owner.attacksThisTurn,magus.attacksThisTurn);
 for(const invalid of [{...magus,playerSubclass:'Starlit Span'},{...magus,heldWeaponHands:{}},{...magus,weapons:[{...pistol,group:'crossbow' as const}]},{...magus,weapons:[{...pistol,loaded:true}]},{...magus,weapons:[{...pistol,reload:2}]},{...magus,stanceState:{lastEnteredTurn:1}},{...magus,actionsRemaining:0}]){
  const before=initialCombatantSnapshot([invalid,enemy]);
  const rejected=dispatchCombatAction(before,req,0,g,new SeededRandom(42));
  assert.equal(rejected.snapshot.revision,0);
 }
}

import {volatileSparkSpellstrike,volatileSparkSpellDefense} from '../src/lib/rules/integration/magusVolatileSpark';
import {groupDamage,resolveDamagePackets} from '../src/lib/damagePackets';
import {mitigateDamage} from '../src/lib/rules/resolution/damage';
{
 const source=searchEquipment({type:'weapon',query:'pistol'}).find(e=>e.group==='firearm'&&e.usage==='held-in-one-hand'&&e.t.some(t=>t.toLowerCase()==='concussive'));
 assert.ok(source);
 const pistol={...sword,id:'spark-pistol',name:source.n,equipmentSourceId:source.id,group:'firearm' as const,isRanged:true,rangeIncrementFt:30,damageType:'piercing',traits:['Concussive'],loaded:true,reload:1,handsRequired:1 as const,attackHands:1 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Volatile Spark',weapons:[pistol],heldWeaponHands:{[pistol.id]:1},freeHands:1,shieldHeld:false};
 const target={...enemy,x:6,y:0};
 assert.equal(volatileSparkSpellstrike(magus,target,pistol),true);
 assert.equal(volatileSparkSpellstrike(magus,{...target,x:7},pistol),false);
 assert.equal(volatileSparkSpellstrike({...magus,playerSubclass:'Twofold Tine'},target,pistol),false);
 assert.equal(volatileSparkSpellstrike(magus,target,{...pistol,loaded:false}),false);
 assert.equal(volatileSparkSpellstrike({...magus,heldWeaponHands:{}},target,pistol),false);
 assert.equal(volatileSparkSpellstrike(magus,target,{...pistol,equipmentSourceId:undefined}),false);
 const alt=volatileSparkSpellDefense(magus,target,pistol)!;
 assert.deepEqual(alt,{types:['piercing','bludgeoning']});
 assert.equal(volatileSparkSpellDefense(magus,target,{...pistol,traits:[]}),undefined);
 const plan=planStrikeDamage(magus,target,pistol,[magus,target],1,false,false,false,{firearmSpellstrike:true,extraSpellDamage:{formula:'1d6',type:'fire'}},()=>6);
 const spell=plan.extraPackets.find(p=>p.type==='fire')!;
 assert.equal(spell.amount,6);assert.deepEqual(spell.defenseAlternative,alt);
 const weaponPacket={type:'piercing',amount:10,defenseAlternative:{...alt,includesImmunity:true as const}};
 const spellPacket={type:'fire',amount:10,defenseAlternative:alt};
 const defenses={resistances:[{type:'piercing',value:5},{type:'bludgeoning',value:2},{type:'fire',value:8}]};
 assert.equal(resolveDamagePackets(defenses,[spellPacket]).total,8);
 assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8},{type:'piercing',value:5}]},[spellPacket]).total,10);
 assert.equal(resolveDamagePackets({...defenses,immunities:['fire']},[spellPacket]).total,0);
 assert.equal(resolveDamagePackets({...defenses,immunities:['bludgeoning']},[spellPacket]).total,8);
 assert.equal(resolveDamagePackets({...defenses,weaknesses:[{type:'fire',value:4},{type:'bludgeoning',value:10}]},[spellPacket]).total,12);
 assert.equal(resolveDamagePackets({...defenses,immunities:['piercing']},[weaponPacket]).total,8);
 // Distinct source policies survive same-type grouping, with one ordinary
 // IWR pass; the spell bypass never extends to the unrelated fire packet.
 const same=groupDamage([spellPacket,{type:'fire',amount:10}]);
 assert.equal(same.length,2);
 assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}]},same).total,12);
 const resolved=mitigateDamage({components:[{source:'spell',type:'fire',amount:10,defenseAlternative:alt}]},{resistances:[{id:'all',require:['all-damage'],value:3},{id:'fire',require:['fire'],value:8},{id:'physical',require:['physical'],value:5}]});
 assert.equal(resolved.total,5);
 assert.equal(resolved.byType[0].type,'fire');
}

import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planBoomingBlast,boomingBlastSaves,applyBoomingBlastFear,isBoomingBlast} from '../src/lib/rules/integration/magusBoomingBlast';
{
 const source=searchEquipment({type:'weapon',query:'pistol'}).find(e=>e.group==='firearm'&&e.usage==='held-in-one-hand');
 assert.ok(source);
 const firearm={...sword,id:'booming-pistol',name:source.n,equipmentSourceId:source.id,group:'firearm' as const,isRanged:true,rangeIncrementFt:30,traits:[],loaded:true,reload:1,handsRequired:1 as const,attackHands:1 as const};
 const focus=resolveSpellEntry('Booming Blast',1,'arcane',1,true);
 assert.ok(isBoomingBlast(focus));
 const caster:Combatant={...hero,className:'Magus',playerSubclass:'Volatile Spark',focusPointsCurrent:1,spellstrikeSpent:true,
  focusSpells:[focus],spellcasters:[{name:'Magus',castingSource:'class',tradition:'arcane',castingType:'prepared',ability:'int',spellDC:17,attackBonus:7,slotsMax:{},slotsUsed:{},spells:[]}],
  weapons:[firearm],heldWeaponHands:{[firearm.id]:1},freeHands:1,shieldHeld:false};
 const option=buildCastOptions(caster).find(o=>isBoomingBlast(o.spell))!;
 assert.ok(option);
 const choice={actorId:caster.id,optionKey:option.key,rank:option.spell.rank};
 const target={...enemy,x:3,y:0,saves:{fortitude:5,reflex:5,will:5}};
 const ally={...hero,id:'ally',x:1,y:1};
 const immune={...target,id:'immune',x:2,y:0,immunities:['mental']};
 const far={...target,id:'far',x:7,y:7};
 const state=[caster,target,ally,immune,far];
 const planned=planBoomingBlast(caster,target,choice,state,geometry.encounter,geometry.tileMap);
 assert.ok(planned);
 assert.equal(planned.resources.focusPointsCurrent,0);
 assert.equal(planned.resources.spellstrikeSpent,false);
 assert.equal(planned.weapon.id,firearm.id);
 assert.equal(planBoomingBlast({...caster,focusPointsCurrent:0},target,choice,state,geometry.encounter,geometry.tileMap),undefined);
 assert.equal(planBoomingBlast({...caster,weapons:[{...firearm,loaded:false}]},target,choice,state,geometry.encounter,geometry.tileMap),undefined);
 for(const [natural,value] of [[1,2],[7,1],[15,0],[20,0]]){
  const results=boomingBlastSaves(caster,planned.spell,planned.dc,state,geometry.encounter,geometry.tileMap,()=>natural);
  assert.equal(results.find(r=>r.id===target.id)?.value,value);
  assert.equal(results.find(r=>r.id===immune.id)?.value,0);
  assert.ok(!results.some(r=>r.id===ally.id||r.id===far.id||r.id===caster.id));
  const settled=applyBoomingBlastFear(state,caster.id,results);
  assert.equal(settled.find(c=>c.id===target.id)?.conditions.find(c=>c.name==='Frightened')?.value??0,value);
 }
 const already={...target,conditions:[{name:'Frightened' as const,value:3}]};
 const results=boomingBlastSaves(caster,planned.spell,planned.dc,[caster,already],geometry.encounter,geometry.tileMap,()=>1);
 assert.equal(applyBoomingBlastFear([caster,already],caster.id,results)[1].conditions[0].value,3);
}

import {starlitSpanSpellstrike,rangedSpellstrikeEligible,starlitSpanWeaponDefense} from '../src/lib/rules/integration/magusVolatileSpark';
import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
{
 const source=searchEquipment({type:'weapon',query:'shortbow'}).find(e=>e.n.toLowerCase()==='shortbow');
 assert.ok(source);
 const bow={...sword,id:'starlit-bow',name:source.n,equipmentSourceId:source.id,group:'bow' as const,isRanged:true,rangeIncrementFt:60,traits:[],reload:0,handsRequired:1 as const,attackHands:2 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Starlit Span',weapons:[bow],heldWeaponHands:{[bow.id]:1},freeHands:1,shieldHeld:false};
 const target={...enemy,x:12,y:0};
 assert.equal(starlitSpanSpellstrike(magus,target,bow),true);
 assert.equal(rangedSpellstrikeEligible(magus,target,bow),true);
 assert.equal(starlitSpanSpellstrike(magus,{...target,x:13},bow),false);
 assert.equal(rangedSpellstrikeEligible({...magus,playerSubclass:'Volatile Spark'},target,bow),false);
 assert.equal(starlitSpanSpellstrike({...magus,heldWeaponHands:{}},target,bow),false);
 assert.equal(starlitSpanSpellstrike({...magus,weapons:[bow,bow]},target,bow),false);
 assert.equal(starlitSpanSpellstrike({...magus,className:'Fighter'},target,bow),false);
 assert.equal(starlitSpanSpellstrike(magus,target,{...bow,rangeIncrementFt:undefined}),false);
 assert.equal(starlitSpanSpellstrike(magus,target,{...bow,reload:1,loaded:false}),false);
 const unarmed={...bow,id:'ranged-unarmed',equipmentSourceId:undefined,traits:['Unarmed'],rangeIncrementFt:30,handsRequired:0 as const,attackHands:0 as const};
 const natural={...magus,weapons:[unarmed],heldWeaponHands:{},freeHands:2};
 assert.equal(starlitSpanSpellstrike(natural,{...target,x:6},unarmed),true);
 assert.equal(starlitSpanSpellstrike(natural,{...target,x:7},unarmed),false);
 const pistolSource=searchEquipment({type:'weapon',query:'pistol'}).find(e=>e.group==='firearm'&&e.usage==='held-in-one-hand'&&e.t.some(t=>t.toLowerCase()==='concussive'));
 assert.ok(pistolSource);
 const pistol={...bow,id:'starlit-pistol',equipmentSourceId:pistolSource.id,group:'firearm' as const,rangeIncrementFt:30,damageType:'piercing',traits:['Concussive'],reload:1,loaded:true,attackHands:1 as const};
 const shooter={...magus,weapons:[pistol],heldWeaponHands:{[pistol.id]:1}};
 const close={...target,x:6};
 assert.ok(starlitSpanWeaponDefense(shooter,close,pistol));
 assert.equal(volatileSparkSpellDefense(shooter,close,pistol),undefined);
 const plan=planStrikeDamage(shooter,close,pistol,[shooter,close],1,false,false,false,{extraSpellDamage:{formula:'1d6',type:'fire'}},()=>6);
 assert.equal(plan.extraPackets.find(p=>p.type==='fire')?.defenseAlternative,undefined);
 const cascade={...magus,stanceState:classStanceState('Arcane Cascade')};
 const foe={...target,x:4,size:'Medium' as const};
 const ally={...hero,id:'between',x:2,y:0,size:'Medium' as const};
 const cover=(a:Combatant,c:Combatant,ranged=true)=>getEffectiveAC(foe,a,[a,foe,c],new Map(),{ranged}).coverBonus;
 assert.equal(cover(magus,ally),1);
 assert.equal(cover(cascade,ally),0);
 assert.equal(cover(cascade,ally,false),1);
 assert.equal(cover(cascade,{...ally,side:'enemy'}),1);
 assert.equal(cover({...cascade,playerSubclass:'Laughing Shadow'},ally),1);
 assert.equal(cover(cascade,{...ally,size:'Huge'}),2);
}

import {SHOOTING_STAR,isShootingStar,shootingStarWeapon,grantShootingStarTrail,shootingStarTrailActive,shootingStarIgnoresConcealment,shootingStarCover,shootingStarCheckpointIssue} from '../src/lib/rules/integration/magusShootingStar';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
{
 const source=searchEquipment({type:'weapon',query:'shortbow'}).find(e=>e.n.toLowerCase()==='shortbow');
 assert.ok(source);
 const bow={...sword,id:'star-bow',name:source.n,equipmentSourceId:source.id,group:'bow' as const,isRanged:true,rangeIncrementFt:60,traits:[],reload:0,handsRequired:1 as const,attackHands:2 as const};
 const focus=resolveSpellEntry('Shooting Star',1,'arcane',1,true);
 assert.ok(isShootingStar(focus));
 const caster:Combatant={...hero,id:'star-caster',className:'Magus',playerSubclass:'Starlit Span',focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[bow],heldWeaponHands:{[bow.id]:1},freeHands:1,shieldHeld:false,x:0,y:0};
 const foe={...enemy,x:4,y:0,size:'Medium' as const,conditions:[{name:'Concealed' as const}],currentHp:100,maxHp:100};
 const ally={...hero,id:'star-ally',x:1,y:0,size:'Medium' as const};
 const blocker={...hero,id:'star-blocker',x:2,y:0,size:'Medium' as const};
 const initial=[caster,ally,blocker,foe];
 assert.equal(shootingStarWeapon(caster,bow),true);
 assert.equal(shootingStarWeapon({...caster,focusSpells:[]},bow),false);
 assert.equal(shootingStarWeapon({...caster,heldWeaponHands:{}},bow),false);
 assert.equal(shootingStarWeapon(caster,{...bow,reload:1,loaded:false}),false);
 const cast=buildCastOptions(caster).find(o=>isShootingStar(o.spell));
 assert.ok(cast);
 const plan=planCastResources(caster,{actorId:caster.id,optionKey:cast.key,rank:cast.defaultRank??cast.spell.rank});
 assert.ok(plan.ok);
 assert.equal(plan.resources.focusPointsCurrent,0);
 assert.equal(plan.resources.spellstrikeSpent,false);
 assert.equal(shootingStarTrailActive(initial,foe.id),false);
 assert.equal(shootingStarIgnoresConcealment(initial,foe.id,{state:'concealed'},true),true);
 assert.equal(shootingStarIgnoresConcealment(initial,foe.id,{state:'hidden'},true),false);
 const marked=grantShootingStarTrail(initial,caster.id,foe.id);
 assert.ok(shootingStarTrailActive(marked,foe.id));
 assert.equal(shootingStarCheckpointIssue(marked,marked[0]),undefined);
 assert.equal(shootingStarIgnoresConcealment(marked,foe.id,{state:'concealed'}),true);
 assert.equal(shootingStarIgnoresConcealment(marked,foe.id,{state:'hidden'}),false);
 assert.equal(shootingStarIgnoresConcealment(marked,ally.id,{state:'concealed'}),false);
 assert.deepEqual([0,1,2,4].map(shootingStarCover),[0,0,1,2]);
 assert.equal(getEffectiveAC(foe,ally,initial,new Map(),{ranged:true}).coverBonus,1);
 assert.equal(getEffectiveAC(foe,ally,marked,new Map(),{ranged:true}).coverBonus,0);
 const standard={...blocker,size:'Huge' as const};
 assert.equal(getEffectiveAC(foe,ally,[caster,ally,standard,foe],new Map(),{ranged:true,shootingStar:true}).coverBonus,1);
 const expired=marked.map(a=>a.id===caster.id?{...a,sourceScopedEffects:advanceScopedEffects(a.sourceScopedEffects??[],{kind:'turn',actorId:caster.id,boundary:'start'}).active}:a);
 assert.equal(shootingStarTrailActive(expired,foe.id),false);
 assert.ok(shootingStarCheckpointIssue(marked,{...marked[0],focusSpells:[]}));
 const twice=grantShootingStarTrail(marked,caster.id,foe.id);
 assert.equal(twice[0].sourceScopedEffects?.filter(e=>e.sourceId===SHOOTING_STAR).length,1);
 const nearby={...ally,x:3,y:0,actionsRemaining:3,heroPoints:0};
 const active=[marked[0],nearby,foe];
 const g={...geometry,strike:{...geometry.strike,turnOwnerId:nearby.id}};
 const request=strikeRequest('meteor-trail-native',nearby.id,foe.id,nearby.weapons[0].id);
 const outcome=dispatchCombatAction(initialCombatantSnapshot(active),request,0,g,new SeededRandom(42));
 assert.ok(outcome.route.route==='resolver'&&outcome.route.result.status==='completed',JSON.stringify(outcome.route));
}

import {FORCE_FANG,isForceFang,forceFangDice,forceFangReach,routeForceFang} from '../src/lib/rules/integration/magusForceFang';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
{
 const focus=resolveSpellEntry('Force Fang',1,'arcane',1,true);
 assert.ok(isForceFang(focus));
 const caster:Combatant={...hero,className:'Magus',playerSubclass:'Inexorable Iron',level:1,focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[sword],heldWeaponHands:{[sword.id]:1},shieldHeld:false,freeHands:1,actionsRemaining:3,attacksThisTurn:2,x:0,y:0};
 const target={...enemy,x:1,y:0,currentHp:100,maxHp:100,conditions:[],immunities:[],weaknesses:[],resistances:[],reactionAvailable:false};
 const g={...geometry.strike,turnOwnerId:caster.id};
 const option=buildCastOptions(caster).find(o=>isForceFang(o.spell));
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank};
 assert.deepEqual([1,2,3,4,5,10].map(forceFangDice),[1,1,2,2,3,5]);
 assert.ok(forceFangReach(caster,target,g));
 assert.equal(forceFangReach(caster,{...target,x:7},g),false);
 const init=initialCombatantSnapshot([caster,target]);
 const outcome=routeForceFang(init,'force-fang',caster.id,target.id,selection,g,{next:()=>0.5});
 if(outcome.kind!=='native')throw Error(outcome.reason);
 assert.equal(outcome.result.status,'completed');
 const after=outcome.result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(after.focusPointsCurrent,0);
 assert.equal(after.spellstrikeSpent,false);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.attacksThisTurn,2);
 assert.equal(outcome.result.snapshot.state.find(c=>c.id===target.id)?.currentHp,96);
 const replay=routeNativeDamageRequest(init,{id:'force-fang',actorId:caster.id,targetIds:[target.id],actionId:FORCE_FANG,choices:{optionKey:selection.optionKey,rank:selection.rank}},g,{next:()=>0.5});
 assert.equal(replay?.route.kind,'native');
 for(const invalid of [{...caster,focusPointsCurrent:0},{...caster,focusSpells:[]},{...caster,className:'Fighter'}]){
  const result=routeForceFang(initialCombatantSnapshot([invalid,target]),'invalid-fang',invalid.id,target.id,selection,g,{next:()=>0.5});
  assert.equal(result.kind,'unsupported');
 }
 const rangedSource=searchEquipment({type:'weapon',query:'shortbow'}).find(e=>e.n.toLowerCase()==='shortbow');
 assert.ok(rangedSource);
 const bow={...sword,id:'fang-bow',equipmentSourceId:rangedSource.id,group:'bow' as const,isRanged:true,rangeIncrementFt:60,traits:[],reload:0,handsRequired:1 as const,attackHands:2 as const};
 const ranged={...caster,playerSubclass:'Starlit Span',weapons:[bow],heldWeaponHands:{[bow.id]:1}};
 assert.ok(forceFangReach(ranged,{...target,x:12},g));
 assert.equal(forceFangReach(ranged,{...target,x:13},g),false);
 assert.equal(forceFangReach({...ranged,playerSubclass:'Inexorable Iron'},{...target,x:12},g),false);
}

import {isShieldingStrike,shieldingStrikeChoices,planShieldingStrike,settleShieldingStrikeDefense} from '../src/lib/rules/integration/magusShieldingStrike';
{
 const focus=resolveSpellEntry('Shielding Strike',1,'arcane',1,true);
 const shield=resolveSpellEntry('Shield',0,'arcane',1);
 assert.ok(isShieldingStrike(focus));
 const caster:Combatant={...blocker,className:'Magus',playerSubclass:'Sparkling Targe',level:1,focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[sword],heldWeaponHands:{[sword.id]:1},shieldHeld:true,actionsRemaining:3,x:0,y:0,conditions:[],spellcasters:[{name:'Magus',castingSource:'class',tradition:'arcane',castingType:'prepared',ability:'int',spellDC:17,attackBonus:7,slotsMax:{},slotsUsed:{},spells:[shield]}]};
 const target={...enemy,x:1,y:0,conditions:[]};
 const state=[caster,target],tiles=geometry.tileMap;
 const option=buildCastOptions(caster).find(o=>isShieldingStrike(o.spell));
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,programChoice:'physical'};
 assert.ok(shieldingStrikeChoices(caster,state,tiles).some(c=>c.key==='physical'));
 const physical=planShieldingStrike(caster,target,selection,state,tiles);
 assert.ok(physical);
 assert.equal(physical.resources.focusPointsCurrent,0);
 assert.equal(physical.resources.spellstrikeSpent,false);
 const raised=settleShieldingStrikeDefense(state,caster.id,physical,'shielding:physical')[0];
 assert.ok(raised.conditions.some(c=>c.name==='Shield Raised'&&c.expiresOnId===caster.id&&c.expiresAt==='start'));
 const magic=planShieldingStrike(caster,target,{...selection,programChoice:'magic'},state,tiles);
 assert.ok(magic);
 const warded=settleShieldingStrikeDefense(state,caster.id,magic,'shielding:magic')[0];
 assert.ok(warded.conditions.some(c=>c.name==='Magic Shield'&&c.value===5&&c.expiresOnId===caster.id&&c.expiresAt==='start'));
 const immune={...caster,conditions:[{name:'Shield Spell Immunity' as const}]};
 assert.equal(planShieldingStrike(immune,target,{...selection,programChoice:'magic'},[immune,target],tiles),undefined);
 const unheld={...caster,shieldHeld:false};
 assert.equal(planShieldingStrike(unheld,target,selection,[unheld,target],tiles),undefined);
 assert.equal(planShieldingStrike(caster,{...target,x:9},selection,state,tiles),undefined);
 assert.equal(planShieldingStrike({...caster,focusPointsCurrent:0},target,selection,state,tiles),undefined);
 assert.equal(planShieldingStrike(caster,target,{...selection,programChoice:'invalid'},state,tiles),undefined);
}

import {DIMENSIONAL_ASSAULT,isDimensionalAssault,dimensionalAssaultRange,dimensionalAssaultDestinations,planDimensionalAssault} from '../src/lib/rules/integration/magusDimensionalAssault';
import type {GridTile} from '../src/types/pf2e';
{
 const focus=resolveSpellEntry('Dimensional Assault',1,'arcane',1,true);
 assert.ok(isDimensionalAssault(focus));
 const caster:Combatant={...hero,className:'Magus',playerSubclass:'Laughing Shadow',focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[sword],heldWeaponHands:{[sword.id]:1},freeHands:1,shieldHeld:false,conditions:[{name:'Taking Cover'}],attacksThisTurn:1};
 const foe={...enemy,x:3,y:0};
 const state=[caster,foe],g={...geometry.strike,turnOwnerId:caster.id};
 const cast=buildCastOptions(caster).find(o=>isDimensionalAssault(o.spell));
 assert.ok(cast);
 const selection={actorId:caster.id,optionKey:cast.key,rank:cast.defaultRank??cast.spell.rank,programChoice:'2,0'};
 assert.equal(dimensionalAssaultRange(caster,state,focus),12);
 assert.equal(dimensionalAssaultRange({...caster,level:9},state,focus),25);
 const choices=dimensionalAssaultDestinations(caster,foe,focus,state,g);
 assert.ok(choices.some(c=>c.key==='2,0'));
 assert.ok(!choices.some(c=>c.key==='3,0'||c.key==='1,0'));
 const plan=planDimensionalAssault(caster,foe,selection,state,g);
 assert.ok(plan);
 assert.equal(plan.actor.x,2);
 assert.equal(plan.actor.y,0);
 assert.equal(plan.actor.attacksThisTurn,1);
 assert.equal(plan.actor.actionsRemaining,3);
 assert.ok(!plan.actor.conditions.some(c=>c.name==='Taking Cover'));
 assert.equal(plan.resources.focusPointsCurrent,0);
 assert.equal(plan.resources.spellstrikeSpent,false);
 assert.equal(caster.x,0);
 const req={id:'native-dimensional-assault',actorId:caster.id,actionId:DIMENSIONAL_ASSAULT,targetIds:[foe.id],choices:{optionKey:selection.optionKey,rank:selection.rank,weaponId:sword.id,programChoice:selection.programChoice}};
 const settled=routeForceFling(initialCombatantSnapshot(state),req,{...g,defensiveWindows:false,outcomeWindows:false},{next:()=>.5});
 assert.ok(settled.kind==='native'&&settled.result.status==='completed',JSON.stringify(settled));
 assert.equal(settled.result.snapshot.state[0].x,2);
 assert.equal(settled.result.snapshot.state[0].actionsRemaining,2);
 assert.equal(settled.result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(planDimensionalAssault(caster,foe,{...selection,programChoice:'7,7'},state,g),undefined);
 assert.equal(planDimensionalAssault(caster,foe,selection,[caster,foe,{...hero,id:'occupant',x:2}],g),undefined);
 const wall=new Map<string,GridTile>([['1,0',{x:1,y:0,terrain:'wall',elevationFt:0} as GridTile]]);
 assert.equal(planDimensionalAssault(caster,foe,selection,state,{...g,tileMap:wall}),undefined);
 const dark={...g,encounter:{...g.encounter,ambientLight:'dark' as const}};
 assert.equal(planDimensionalAssault(caster,foe,selection,state,dark),undefined);
 const darkvision={...caster,vision:'darkvision' as const};
 assert.ok(planDimensionalAssault(darkvision,foe,selection,[darkvision,foe],dark));
 const rider={...caster,mountedOnId:'mount'};
 assert.equal(planDimensionalAssault(rider,foe,selection,[rider,foe],g),undefined);
 const noFocus={...caster,focusPointsCurrent:0};
 assert.equal(planDimensionalAssault(noFocus,foe,selection,[noFocus,foe],g),undefined);
}

import {isSpinningStaff,spinningStaffChoices,spinningStaffRequest} from '../src/lib/rules/integration/magusSpinningStaff';
{
 const source=searchEquipment({type:'weapon',query:'staff'}).find(e=>e.n.toLowerCase()==='staff');
 assert.ok(source);
 const staff={...sword,id:'spinning-staff',name:source.n,equipmentSourceId:source.id,group:'club' as const,traits:[],handsRequired:1 as const,attackHands:1 as const,damageDie:4};
 const focus=resolveSpellEntry('Spinning Staff',1,'arcane',1,true);
 assert.ok(isSpinningStaff(focus));
 const caster:Combatant={...hero,className:'Magus',playerSubclass:'Twisting Tree',focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[staff],heldWeaponHands:{[staff.id]:1},freeHands:1,shieldHeld:false};
 const first={...enemy,id:'staff-first',x:1,y:0,ac:5,currentHp:100,maxHp:100};
 const second={...enemy,id:'staff-second',x:0,y:1,ac:5,currentHp:100,maxHp:100};
 const distant={...enemy,id:'staff-distant',x:7,y:7};
 const state=[caster,first,second,distant],g={...geometry,strike:{...geometry.strike,turnOwnerId:caster.id}};
 const option=buildCastOptions(caster).find(o=>isSpinningStaff(o.spell));
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank};
 assert.deepEqual(spinningStaffChoices(caster,first,state,g.strike).map(c=>c.key),[second.id]);
 const snapshot=initialCombatantSnapshot(state);
 const request=spinningStaffRequest('spinning-staff-test',selection,first.id,second.id,staff.id);
 const preview=previewBasicAction(snapshot,request,g);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const attack=dispatchCombatAction(snapshot,request,0,g,new SeededRandom(42));
 assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
 const owner=attack.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(owner.actionsRemaining,2);
 assert.equal(owner.attacksThisTurn,2);
 assert.equal(owner.focusPointsCurrent,0);
 assert.equal(owner.spellstrikeSpent,false);
 assert.equal(owner.flourishUsed,caster.flourishUsed);
 const events=attack.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(events.map(e=>e.targetIds[0]),[first.id,second.id]);
 assert.deepEqual(events.map(e=>e.data.map),[0,1]);
 for(const invalid of [spinningStaffRequest('same-target',selection,first.id,first.id,staff.id),spinningStaffRequest('distant',selection,first.id,distant.id,staff.id)]){
  assert.equal(dispatchCombatAction(snapshot,invalid,0,g,new SeededRandom(42)).snapshot.revision,0);
 }
 for(const invalid of [{...caster,focusPointsCurrent:0},{...caster,heldWeaponHands:{}},{...caster,focusSpells:[]}]){
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([invalid,first,second,distant]),request,0,g,new SeededRandom(42)).snapshot.revision,0);
 }
}

import {THUNDEROUS_STRIKE,isThunderousStrike,thunderousStrikeChoices,thunderousOutcome,routeThunderousStrike} from '../src/lib/rules/integration/magusThunderousStrike';
{
 const source=searchEquipment({type:'weapon',query:'staff'}).find(e=>e.n.toLowerCase()==='staff');
 assert.ok(source);
 const staff={...sword,id:'thunder-staff',name:source.n,equipmentSourceId:source.id,group:'club' as const,traits:[],handsRequired:1 as const,attackHands:2 as const};
 const focus=resolveSpellEntry('Thunderous Strike',1,'arcane',1,true);
 assert.ok(isThunderousStrike(focus));
 const caster:Combatant={...hero,className:'Magus',playerSubclass:'Inexorable Iron',focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[staff],heldWeaponHands:{[staff.id]:2},freeHands:0,shieldHeld:false,spellcasters:[{name:'Magus',castingSource:'class',tradition:'arcane',castingType:'prepared',ability:'int',spellDC:17,attackBonus:7,slotsMax:{},slotsUsed:{},spells:[]}],saves:{fortitude:0,reflex:0,will:0}};
 const foe={...enemy,id:'thunder-first',x:1,y:0,ac:100,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
 const ally={...hero,id:'thunder-ally',x:2,y:0,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
 const far={...enemy,id:'thunder-far',x:7,y:7,saves:{fortitude:0,reflex:0,will:0}};
 const state=[caster,foe,ally,far],g={...geometry.strike,turnOwnerId:caster.id};
 const option=buildCastOptions(caster).find(o=>isThunderousStrike(o.spell));
 assert.ok(option);
 const choices=thunderousStrikeChoices(caster,foe,state,g);
 const choice=choices.find(c=>c.sourceLabel.includes(ally.name));
 assert.ok(choice);
 assert.deepEqual(['criticalSuccess','success','failure','criticalFailure'].map(d=>thunderousOutcome(1,d).packets[0].amount),[0,1,2,4]);
 assert.equal(thunderousOutcome(3,'criticalFailure').packets[0].amount,8);
 assert.equal(thunderousOutcome(3,'criticalFailure').conditions[0].name,'Prone');
 assert.equal(thunderousOutcome(3,'failure').conditions.length,0);
 const request={id:'thunder-test',actorId:caster.id,actionId:THUNDEROUS_STRIKE,targetIds:[foe.id],choices:{optionKey:option.key,rank:option.defaultRank??option.spell.rank,weaponId:staff.id,aimX:choice.x,aimY:choice.y}};
 const snapshot=initialCombatantSnapshot(state);
 const outcome=routeThunderousStrike(snapshot,request,g,{next:()=>0.05});
 if(outcome.kind!=='native')throw Error(outcome.reason);
 assert.equal(outcome.result.status,'completed');
 const after=outcome.result.snapshot.state;
 assert.equal(after[0].actionsRemaining,2);
 assert.equal(after[0].attacksThisTurn,1);
 assert.equal(after[0].focusPointsCurrent,0);
 assert.equal(after[0].spellstrikeSpent,false);
 assert.equal(after[1].currentHp,96);
 assert.equal(after[2].currentHp,96);
 assert.ok(after[1].conditions.some(c=>c.name==='Prone'));
 assert.ok(after[2].conditions.some(c=>c.name==='Prone'));
 assert.equal(after[3].currentHp,far.currentHp);
 const invalid={...caster,heldWeaponHands:{[staff.id]:1},freeHands:1};
 assert.equal(routeThunderousStrike(initialCombatantSnapshot([invalid,foe,ally,far]),request,g,new SeededRandom(42)).kind,'unsupported');
 assert.equal(routeThunderousStrike(snapshot,{...request,choices:{...request.choices,aimX:caster.x,aimY:caster.y}},g,new SeededRandom(42)).kind,'unsupported');
}

import {FORCE_FLING,isForceFling,forceFlingWeapon,forceFlingChoices,forceFlingMapRelief,forceFlingPacket} from '../src/lib/rules/integration/magusForceFling';
import {routeForceFling} from '../src/lib/rules/integration/nativeForceFling';
{
 const source=searchEquipment({type:'weapon',query:'staff'}).find(e=>e.n.toLowerCase()==='staff');
 assert.ok(source);
 const staff={...sword,id:'fling-staff',name:source.n,equipmentSourceId:source.id,group:'club' as const,traits:[],handsRequired:1 as const,attackHands:1 as const,damageType:'bludgeoning'};
 const focus=resolveSpellEntry('Force Fling',1,'arcane',1,true);
 assert.ok(isForceFling(focus));
 const caster:Combatant={...hero,className:'Magus',playerSubclass:'Twofold Tine',focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[staff],heldWeaponHands:{[staff.id]:1},freeHands:1,shieldHeld:false};
 const target={...enemy,id:'fling-target',x:3,y:0,ac:5,currentHp:100,maxHp:100,resistances:[{type:'physical',value:100}],weaknesses:[],immunities:[]};
 const state=[caster,target],g={...geometry.strike,turnOwnerId:caster.id};
 const option=buildCastOptions(caster).find(o=>isForceFling(o.spell));
 assert.ok(option);
 assert.ok(forceFlingWeapon(caster,staff));
 assert.equal(forceFlingWeapon({...caster,freeHands:0,heldItemHands:{potion:1}},staff),false);
 assert.equal(forceFlingWeapon({...caster,heldWeaponHands:{[staff.id]:2}},staff),false);
 assert.deepEqual(forceFlingChoices(caster,target,g).map(c=>c.key),[staff.id]);
 assert.equal(forceFlingChoices(caster,{...target,x:4},g).length,0);
 const turnId=JSON.stringify([g.round,caster.id]);
 const attempt={id:'prior',turnId,weaponId:staff.id,targetId:'other',outcome:'failure' as const};
 const prior={...caster,attacksThisTurn:1,weaponAttemptsThisTurn:[attempt]};
 assert.equal(forceFlingMapRelief(prior,target,staff,g),1);
 assert.equal(forceFlingMapRelief({...prior,attacksThisTurn:2,weaponAttemptsThisTurn:[attempt,{...attempt,id:'prior2'}]},target,staff,g),2);
 assert.equal(forceFlingMapRelief({...prior,weaponAttemptsThisTurn:[{...attempt,targetId:target.id}]},target,staff,g),0);
 assert.equal(forceFlingMapRelief({...prior,weaponAttemptsThisTurn:[]},target,staff,g),0);
 assert.equal(forceFlingPacket({type:'slashing',amount:7}).type,'force');
 assert.equal(forceFlingPacket({type:'fire',amount:7}).type,'fire');
 const request={id:'fling-test',actorId:caster.id,actionId:FORCE_FLING,targetIds:[target.id],choices:{optionKey:option.key,rank:option.defaultRank??option.spell.rank,weaponId:staff.id}};
 const outcome=routeForceFling(initialCombatantSnapshot(state),request,g,{next:()=>0.5});
 if(outcome.kind!=='native')throw Error(outcome.reason);
 assert.equal(outcome.result.status,'completed');
 const after=outcome.result.snapshot.state;
 assert.equal(after[0].focusPointsCurrent,0);
 assert.equal(after[0].spellstrikeSpent,false);
 assert.equal(after[0].actionsRemaining,2);
 assert.equal(after[0].attacksThisTurn,1);
 assert.equal(after[0].weapons[0].damageType,'bludgeoning');
 assert.ok(after[1].currentHp<100);
 const damage=outcome.result.snapshot.receipts[0].events.find(e=>e.type==='damage.before');
 assert.ok(damage&&JSON.stringify(damage.data.packets).includes('"force"'));
 assert.equal(routeForceFling(initialCombatantSnapshot([caster,{...target,x:4}]),request,g,new SeededRandom(42)).kind,'unsupported');
}

import {forceFlingMapCandidate} from '../src/lib/rules/integration/magusForceFling';
import {computeMAP} from '../src/lib/pf2eRules';
{
 const source=searchEquipment({type:'weapon',query:'dagger'}).find(e=>e.n.toLowerCase()==='dagger');
 assert.ok(source);
 const weapon={...sword,id:'force-fling-dagger',name:source.n,equipmentSourceId:source.id,group:'knife' as const,handsRequired:1 as const,attackHands:1 as const,traits:['Agile'],damageType:'piercing'};
 const focus=resolveSpellEntry('Force Fling',1,'arcane',1,true);
 assert.ok(isForceFling(focus));
 const a:Combatant={...hero,className:'Magus',playerSubclass:'Twofold Tine',focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true,weapons:[weapon],heldWeaponHands:{[weapon.id]:1},freeHands:1,shieldHeld:false,attacksThisTurn:1,weaponAttemptsThisTurn:[{id:'prior',turnId:JSON.stringify([1,hero.id]),weaponId:weapon.id,targetId:'prior-target',outcome:'failure'}]};
 const t={...enemy,x:3,y:0,ac:10,currentHp:100,maxHp:100,immunities:['piercing'],resistances:[]};
 const g={...geometry.strike,turnOwnerId:a.id,round:1};
 assert.ok(forceFlingWeapon(a,weapon));
 assert.equal(forceFlingWeapon({...a,shieldHeld:true},weapon),false);
 assert.equal(forceFlingWeapon({...a,heldItemHands:{potion:1},freeHands:0},weapon),false);
 assert.deepEqual(forceFlingChoices(a,t,g).map(c=>c.key),[weapon.id]);
 assert.equal(forceFlingChoices(a,{...t,x:4},g).length,0);
 assert.equal(computeMAP(1,weapon.traits,false,forceFlingMapCandidate(a,t,weapon,g)),-3);
 assert.equal(computeMAP(2,weapon.traits,false,forceFlingMapCandidate({...a,attacksThisTurn:2,weaponAttemptsThisTurn:[...a.weaponAttemptsThisTurn!,{...a.weaponAttemptsThisTurn![0],id:'prior2'}]},t,weapon,g)),-6);
 assert.equal(computeMAP(1,[],false,forceFlingMapCandidate(a,t,{...weapon,traits:[]},g)),-4);
 assert.equal(forceFlingMapCandidate(a,{...t,id:'prior-target'},weapon,g),undefined);
 assert.equal(forceFlingMapCandidate({...a,weaponAttemptsThisTurn:[]},t,weapon,g),undefined);
 assert.deepEqual(forceFlingPacket({type:'piercing',amount:5}),{type:'force',amount:5});
 assert.deepEqual(forceFlingPacket({type:'fire',amount:2}),{type:'fire',amount:2});
 const opt=buildCastOptions(a).find(o=>isForceFling(o.spell));
 assert.ok(opt);
 const req={id:'force-fling-map',actorId:a.id,actionId:FORCE_FLING,targetIds:[t.id],choices:{optionKey:opt.key,rank:opt.defaultRank??opt.spell.rank,weaponId:weapon.id}};
 const route=routeForceFling(initialCombatantSnapshot([a,t]),req,g,{next:()=>0.75});
 if(route.kind!=='native')throw Error(route.reason);
 assert.equal(route.result.status,'completed');
 const after=route.result.snapshot.state;
 assert.equal(after[0].actionsRemaining,2);
 assert.equal(after[0].focusPointsCurrent,0);
 assert.equal(after[0].spellstrikeSpent,false);
 assert.equal(after[0].attacksThisTurn,2);
 assert.ok(after[1].currentHp<100);
 assert.equal(routeForceFling(initialCombatantSnapshot([a,{...t,x:4}]),req,g,new SeededRandom(42)).kind,'unsupported');
}

import {TWISTING_TREE_REGRIP,TWISTING_TREE,projectTwistingTreeStaff} from '../src/lib/rules/integration/magusTwistingTree';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {wieldedParryWeapon,settleWeaponParry,weaponParryAC,reconcileWeaponParry} from '../src/lib/rules/traits/weaponParry';
import {ordinaryAthleticsAvailable} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {roundUseIssue} from '../src/lib/rules/integration/abilityResources';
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
 assert.ok(available.route==='resolver'&&available.result.allowed,JSON.stringify(available));
 const wrongTurn=previewBasicAction(snapshot,req,{...g,strike:{...g.strike,turnOwnerId:target.id}});
 assert.ok(wrongTurn.route==='resolver'&&!wrongTurn.result.allowed,JSON.stringify(wrongTurn));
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

// The level-2 dedication grants the same case and Clue In machinery without
// granting the native class's later improvement or methodology features.
import {planAuthoredInvestigation,authoredInvestigationModifiers} from '../src/lib/rules/exploration/investigationCases';
{
 const dedication=classifyImportedFeat('Investigator Dedication','Archetype',2);
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const pc={...sheet,feats:[dedication],daily:undefined,currentHp:sheet.maxHp,persistentConditions:[]};
 const owner:Combatant={...hero,id:'archetype-investigator',className:'Fighter',level:2,feats:[dedication],reactionAvailable:true,conditions:[],languages:['Common']};
 const ally:Combatant={...hero,id:'archetype-ally',conditions:[],languages:['Common']};
 const foe:Combatant={...blocker,id:'archetype-case',side:'enemy',level:3,defeated:false,currentHp:10};
 const weaker:Combatant={...foe,id:'weaker-case',level:1};
 const lead=assignDefaultInvestigation([owner,ally,weaker,foe],false)[0];
 assert.equal(lead.investigationTargetId,foe.id);
 assert.equal(investigationCheckModifier(lead,foe.id),1);
 assert.equal(investigationCheckModifier({...lead,level:9},foe.id),1);
 assert.equal(investigationCheckModifier(lead,weaker.id),0);
 assert.equal(assignDefaultInvestigation([owner,foe],true)[0].investigationTargetId,undefined);
 // The player's pre-combat pick wins over the highest-level fallback.
 const pickA={...foe,id:'comb-en-case-0'},pickB={...weaker,id:'comb-en-case-1'};
 const pickOwner={...owner,id:'comb-pc-arch'};
 assert.equal(assignDefaultInvestigation([pickOwner,pickA,pickB],false,{arch:1})[0].investigationTargetId,pickB.id,'chosen lead');
 assert.equal(assignDefaultInvestigation([pickOwner,pickA,pickB],false,{arch:-1})[0].investigationTargetId,undefined,'chose no lead');
 const clock={encounterId:'archetype-clue',round:1,nowSeconds:100};
 const tiles=new Map();
 assert.equal(clueInBonus(lead,ally,foe,clock,tiles),1);
 assert.equal(spendClueIn(lead,ally,foe,clock,tiles).reactionAvailable,false);
 const topic={investigationTopicId:'authored-case',opensInvestigation:true as const,checkAction:'make-impression' as const};
 const opened=planAuthoredInvestigation(pc,topic,100,0,true)!;
 assert.ok(opened);assert.equal(opened.extraMinutes,1);
 const active={...pc,daily:opened.daily};
 assert.equal(authoredInvestigationModifiers(active,topic.investigationTopicId)[0]?.value,1);
 assert.equal(authoredInvestigationModifiers({...active,level:9},topic.investigationTopicId)[0]?.value,1);
 assert.deepEqual(authoredInvestigationModifiers(active,'unrelated-case'),[]);
 assert.equal(planAuthoredInvestigation(active,{...topic,investigationTopicId:'new-case'},101,0),undefined);
 for(const feats of [[],[{...dedication,publishedFeatSourceId:'feats:wrong'}]]){
  assert.equal(assignDefaultInvestigation([{...owner,feats},foe],false)[0].investigationTargetId,undefined);
  assert.equal(planAuthoredInvestigation({...pc,feats},topic,100,0),undefined);
 }
}

import {planReturnToSolidLead,removeSolidLead,solidLeadDesignationAvailable,investigationReplacementChoices} from '../src/lib/rules/exploration/investigationCases';
import {validEncounterStartEvidence} from '../src/lib/rules/core/transactionSupport';
// Solid Lead (PC2 investigator 2): the player names the replaced lead and may
// keep it as the solid lead, then switch back to it with a single action.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',2),selectedFeats:['Solid Lead']});
 assert.ok(sheet.feats.some(f=>f.name==='Solid Lead'),'feat acquired');
 const base={...sheet,daily:{...sheet.daily!,investigationCases:{active:['case:a','case:b'],dismissedToday:[]}},currentHp:sheet.maxHp,persistentConditions:[]};
 const topic={investigationTopicId:'case:c',opensInvestigation:true as const,checkAction:'make-impression' as const};
 assert.deepEqual(investigationReplacementChoices(base),['case:a','case:b']);
 assert.ok(solidLeadDesignationAvailable(base));
 const plan=planAuthoredInvestigation(base,topic,0,0,true,{replace:'case:b',solid:true})!;
 assert.equal(plan.replaced,'case:b');assert.equal(plan.solid,true);
 const after={...base,daily:plan.daily};
 assert.deepEqual(after.daily.investigationCases,{active:['case:a','case:c'],dismissedToday:['case:b'],solidLead:'case:b',solidLeadDesignated:true});
 assert.equal(solidLeadDesignationAvailable(after),false,'once per day');
 assert.equal(planReturnToSolidLead(after),undefined,'must name the lead it ends');
 const back=planReturnToSolidLead(after,'case:a')!;
 assert.deepEqual(back.investigationCases,{active:['case:c','case:b'],dismissedToday:['case:a'],solidLead:'case:b',solidLeadDesignated:true});
 assert.equal(planReturnToSolidLead({...after,daily:back}),undefined,'already pursuing it');
 assert.equal(removeSolidLead(after)!.investigationCases!.solidLead,undefined);
 const noFeat={...base,feats:base.feats.filter(f=>f.name!=='Solid Lead')};
 assert.equal(solidLeadDesignationAvailable(noFeat),false);
 assert.equal(planAuthoredInvestigation(noFeat,topic,0,0,true,{replace:'case:b',solid:true})!.solid,false);
 assert.ok(validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:1,leads:{pc:2}}));
 assert.ok(!validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:1,leads:{pc:-2}}));
 assert.ok(validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:1,afterYou:['a'],leads:{pc:-1}}));
 console.log('Solid Lead: player-chosen replacement, designation, single-action return; combat lead picks replay.');
}

import {classifyImportedFeat as investigatorFeatRecord} from '../src/lib/pf2eCompendium';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',4),selectedFeats:[]});
 const readiness=investigatorFeatRecord("Detective's Readiness",'Class',4);
 const investigator:Combatant={...hero,className:'Investigator',level:4,feats:[...sheet.feats,readiness],investigationTargetId:'suspect',saves:{fortitude:8,reflex:8,will:8},conditions:[]};
 const total=(a:Combatant,originId?:string,extra:Parameters<typeof resolveRolledEffectSave>[5]=[])=>resolveRolledEffectSave(a,'will',10,20,[],extra,undefined,{originId}).total;
 assert.equal(total(investigator,'suspect'),total(investigator)+1);
 assert.equal(total(investigator,'other'),total(investigator));
 assert.equal(total({...investigator,feats:sheet.feats},'suspect'),total(investigator));
 assert.equal(total(investigator,'suspect',[{source:'other circumstance',type:'circumstance',value:2}]),total(investigator)+2);
}
