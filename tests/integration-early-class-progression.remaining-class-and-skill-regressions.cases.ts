import assert from 'node:assert/strict';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {recordMastermindIdentification,mastermindOffGuard} from '../src/lib/playerRules';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {applyDistractingFeint} from '../src/lib/playerRules';
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveEffectiveSave} from '../src/lib/rules/combat/statistics';
import {scoundrelCanStepAfterFeint} from '../src/lib/playerRules';
import {scoundrelStepOptions,settleScoundrelStep} from '../src/lib/rules/integration/groundMovement';
import {recordBasicFeint,recordTumbleBehind,feintAttackOffGuard,consumeFeintAttackEffects} from '../src/lib/rules/integration/feintAttackEffects';
import {ownsOverextendingFeint,recordOverextendingFeint,overextendingFeintPenalty,consumeOverextendingFeint} from '../src/lib/rules/integration/feintAttackEffects';
import { speedEncounter, speedTiles } from './integration-early-class-progression.ranks-speed-and-initiative.cases';
import { mind, mindTarget } from './integration-early-class-progression.skill-and-class-feat-edges.cases';


 // Scoundrel Feint is source and target scoped, only for melee attacks, and
 // expires at the owner's next end turn (not the target's or an ally's).
 import {recordScoundrelFeint} from '../src/lib/playerRules';
 const scoundrel:Combatant={...mind,id:'scoundrel',playerSubclass:'Scoundrel',sourceScopedEffects:[]};
 const feintTarget:Combatant={...mindTarget,x:7,y:7};
 const feintAlly:Combatant={...scoundrel,id:'feint-ally',playerSubclass:'Thief'};
 const feintSuccess=recordScoundrelFeint(scoundrel,feintTarget.id,'success');
 const feintAC=(owner:Combatant,attacker:Combatant,ranged:boolean,t:Combatant=feintTarget)=>getEffectiveAC(t,attacker,[t,owner,feintAlly],speedTiles,{ranged}).isOffGuard;
 assert.equal(feintAC(feintSuccess,feintSuccess,false),true);
 assert.equal(feintAC(feintSuccess,feintSuccess,true),false);
 assert.equal(feintAC(feintSuccess,feintAlly,false),false);
 assert.equal(feintAC(feintSuccess,feintSuccess,false,{...feintTarget,id:'different'}),false);
 assert.equal(recordScoundrelFeint(scoundrel,feintTarget.id,'failure'),scoundrel);
 assert.equal(recordScoundrelFeint(feintAlly,feintTarget.id,'success'),feintAlly);
 let feintCrit=recordScoundrelFeint(scoundrel,feintTarget.id,'criticalSuccess');
 feintCrit=recordScoundrelFeint(feintCrit,feintTarget.id,'success');
 feintCrit=JSON.parse(JSON.stringify(feintCrit));
 assert.equal(feintAC(feintCrit,feintAlly,false),true);
 assert.equal(feintAC(feintCrit,feintAlly,true),false);
 feintCrit=tickConditionDurations([feintCrit],[feintAlly.id],'end').combatants[0];
 assert.equal(feintAC(feintCrit,feintAlly,false),true);
 feintCrit=tickConditionDurations([feintCrit],[scoundrel.id],'end').combatants[0];
 assert.equal(feintAC(feintCrit,feintAlly,false),true);
 feintCrit=tickConditionDurations([feintCrit],[scoundrel.id],'end').combatants[0];
 assert.equal(feintAC(feintCrit,feintAlly,false),false);
 console.log('Scoundrel Feint: melee-only, independent source/target clocks and critical ally coverage passed.');

 // Regression using actual native builder racket labels and combat initialization.
 import {rogueSneakAttackWeaponEligible} from '../src/lib/rules/integration/sneakAttack';
 for(const level of [1,2,3]){
  const nativeRogue=(racket:string,armorId='breastplate')=>{
   const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',level),subclassName:racket,primaryWeaponId:'scimitar',armorId,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
   const actor=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc');
   assert.ok(actor);return {sheet,actor};
  };
  const nativeRuffian=nativeRogue('Ruffian Racket'),nativeThief=nativeRogue('Thief Racket');
  const scimitar=nativeRuffian.actor.weapons[0];
  assert.equal(scimitar.weaponCategory,'martial');
  assert.equal(rogueSneakAttackWeaponEligible(nativeRuffian.actor,scimitar,6),true);
  assert.equal(rogueSneakAttackWeaponEligible(nativeThief.actor,scimitar,6),false);
  assert.equal(nativeRuffian.sheet.ac-nativeThief.sheet.ac,level+2);
  assert.equal(nativeRogue('Ruffian Racket','full_plate').sheet.ac,nativeRogue('Thief Racket','full_plate').sheet.ac);
  const nativeMind=nativeRogue('Mastermind Racket').actor;
  assert.equal(mastermindOffGuard(recordMastermindIdentification(nativeMind,feintTarget.id,'success'),feintTarget.id),true);
  const nativeScoundrel=nativeRogue('Scoundrel Racket').actor;
  assert.notEqual(recordScoundrelFeint(nativeScoundrel,feintTarget.id,'success'),nativeScoundrel);
 }
 console.log('Native Rogue racket labels, category projection, medium armor and scoped feature activation passed.');

 // Native Rogue skill grants and explicit increase history (not arbitrary
 // expert ranks from the generic class-auto-skill shortcut).
 import {builderLockedSkills,builderFreeSkillBudget,rogueKeyAbilities} from '../src/lib/pf2eBuilderData';
 const rogueDraft={...createRecommendedDraft('Rogue',3),trainedSkills:[] as import('../src/types/pf2e').SkillKey[],rogueSkillIncreases:[] as import('../src/types/pf2e').SkillKey[],selectedFeats:[]};
 for(const [racket,grants] of [['Thief Racket',['thievery']],['Ruffian Racket',['intimidation']],['Scoundrel Racket',['deception','diplomacy']],['Mastermind Racket',['society','religion']]] as const){
  const draft={...rogueDraft,subclassName:racket,rogueMastermindSkill:'religion' as const};
  const sheet=buildCharacterSheetFromDraft(draft);
  assert.equal(sheet.skills.stealth.profRank,2);
  for(const skill of grants)assert.equal(sheet.skills[skill].profRank,2);
  assert.ok(grants.every(skill=>builderLockedSkills(draft).has(skill)));
 }
 const chosen={...rogueDraft,subclassName:'Thief Racket',rogueSkillIncreases:['stealth','stealth'] as const};
 const oneUpgrade=buildCharacterSheetFromDraft({...chosen,rogueSkillIncreases:[...chosen.rogueSkillIncreases]});
 assert.equal(oneUpgrade.skills.stealth.profRank,4);
 assert.equal(oneUpgrade.skills.thievery.profRank,2);
 const twoUpgrades=buildCharacterSheetFromDraft({...chosen,rogueSkillIncreases:['stealth','thievery']});
 assert.equal(twoUpgrades.skills.stealth.profRank,4);
 assert.equal(twoUpgrades.skills.thievery.profRank,4);
 const untrainedUpgrade=buildCharacterSheetFromDraft({...rogueDraft,subclassName:'Thief Racket',rogueSkillIncreases:['occultism','occultism']});
 assert.equal(untrainedUpgrade.skills.occultism.profRank,4);
 assert.deepEqual(rogueKeyAbilities('Thief Racket'),['dex']);
 assert.deepEqual(rogueKeyAbilities('Ruffian Racket'),['dex','str']);
 assert.deepEqual(rogueKeyAbilities('Scoundrel Racket'),['dex','cha']);
 assert.deepEqual(rogueKeyAbilities('Mastermind Racket'),['dex','int']);
 assert.equal(buildCharacterSheetFromDraft({...rogueDraft,keyAbility:'str',subclassName:'Thief Racket'}).keyAbility,'dex');
 assert.equal(builderFreeSkillBudget(rogueDraft,0)-builderFreeSkillBudget(rogueDraft,-1),1);
 console.log('Native Rogue key ability, racket skill training and explicit skill increases passed.');

{
 const feat={id:'distracting-feint',name:'Distracting Feint',level:2,category:'Class' as const,summary:'',ruleStatus:'resolved' as const};
 const owner:Combatant={...mind,level:2,playerSubclass:'Scoundrel',feats:[feat]};
 const target:Combatant={...mindTarget,conditions:[]};
 const affected=applyDistractingFeint(owner,target,'success');
 const perception=(c:Combatant)=>resolveCombatPerceptionCheck(c,{}).total;
 const reflex=(c:Combatant)=>resolveEffectiveSave(c,'reflex').total;
 assert.equal(perception(affected),perception(target)-2);
 assert.equal(reflex(affected),reflex(target)-2);
 assert.equal(resolveCombatPerceptionDC(affected).dc,resolveCombatPerceptionDC(target).dc);
 assert.equal(resolveEffectiveSave(affected,'will').total,resolveEffectiveSave(target,'will').total);
 assert.equal(resolveEffectiveSave(affected,'reflex',[{source:'test',type:'circumstance',value:-3}]).total,reflex(target)-3);
 assert.equal(applyDistractingFeint(owner,target,'failure'),target);
 assert.equal(applyDistractingFeint({...owner,level:1},target,'success'),target);
 assert.equal(applyDistractingFeint({...owner,feats:[]},target,'success'),target);
 assert.equal(applyDistractingFeint({...owner,playerSubclass:'Thief'},target,'success'),target);
 const other={...owner,id:'second-scoundrel'};
 let overlap=applyDistractingFeint(other,affected,'criticalSuccess');
 assert.equal(reflex(overlap),reflex(target)-2);
 for(let i=0;i<2;i++)overlap=tickConditionDurations([overlap],[owner.id],'end').combatants[0];
 assert.equal(reflex(overlap),reflex(target)-2);
 for(let i=0;i<2;i++)overlap=tickConditionDurations([overlap],[other.id],'end').combatants[0];
 assert.equal(reflex(overlap),reflex(target));
 console.log('Distracting Feint: typed penalties, ownership, expiry, overlap and unaffected DCs passed.');
}

{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',2),subclassName:'Scoundrel Racket',primaryWeaponId:'rapier',secondaryWeaponId:'',shieldId:'none',attachCompanion:false});
 const native=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 const actor:Combatant={...native,x:3,y:1,actionsRemaining:0,attacksThisTurn:2,quickenedAction:true,conditions:[{name:'Taking Cover'}]};
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{turnOwnerId:actor.id} as import('../src/lib/rules/integration/atomicStrike').StrikeGeometry};
 assert.equal(scoundrelCanStepAfterFeint(actor),true);
 const choices=scoundrelStepOptions([actor],actor.id,geometry);
 assert.ok(choices.length>0);
 const east=choices.find(p=>p.x===4&&p.y===1)!;assert.ok(east);
 assert.ok(east.suppressReactions);
 const moved=settleScoundrelStep([actor],actor.id,east.x,east.y,geometry)[0];
 assert.equal(moved.x,4);assert.equal(moved.actionsRemaining,0);assert.equal(moved.attacksThisTurn,2);assert.equal(moved.quickenedAction,true);
 assert.equal(moved.conditions.some(c=>c.name==='Taking Cover'),false);
 assert.equal(scoundrelStepOptions([{...actor,heldWeaponHands:{}}],actor.id,geometry).length,0);
 assert.equal(scoundrelStepOptions([{...actor,playerSubclass:'Thief'}],actor.id,geometry).length,0);
 assert.equal(scoundrelStepOptions([{...actor,conditions:[{name:'Immobilized'}]}],actor.id,geometry).length,0);
 assert.equal(scoundrelStepOptions([actor],actor.id,{...geometry,strike:{...geometry.strike,turnOwnerId:'other'}}).length,0);
 const hazard=new Map(speedTiles);hazard.set('4,1',{x:4,y:1,terrain:'hazard'});
 assert.equal(scoundrelStepOptions([actor],actor.id,{...geometry,tileMap:hazard}).some(p=>p.x===4&&p.y===1),false);
 console.log('Scoundrel free Step: held weapon, own turn, no resource debit, restrictions and supported destinations.');
}

{
 const rogue:Combatant={...scoundrel,id:'feint-test',playerSubclass:'Thief',sourceScopedEffects:[],feats:[{id:'tumble-behind',name:'Tumble Behind',category:'Class',level:1,summary:'',ruleStatus:'resolved'}]};
 const foe={...feintTarget,id:'feint-foe'};
 const ally={...rogue,id:'ally'};
 const basic=recordBasicFeint(rogue,foe.id,'success');
 assert.equal(feintAttackOffGuard(foe,basic,true),true);
 assert.equal(feintAttackOffGuard(foe,basic,false),false);
 assert.equal(feintAttackOffGuard(foe,ally,true),false);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(basic,'other',true),true),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(basic,foe.id,false),true),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(basic,foe.id,true),true),false);
 const crit=recordBasicFeint(basic,foe.id,'criticalSuccess');
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(crit,foe.id,true),true),true);
 const fail=recordBasicFeint(rogue,foe.id,'criticalFailure');
 assert.equal(feintAttackOffGuard(fail,foe,true),true);
 assert.equal(feintAttackOffGuard(fail,foe,false),false);
 const tumble=recordTumbleBehind(basic,foe.id,'success');
 assert.equal(feintAttackOffGuard(foe,tumble,false),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(tumble,foe.id,false),true),true);
 assert.equal(feintAttackOffGuard(foe,consumeFeintAttackEffects(tumble,'other',false),false),false);
 assert.equal(feintAttackOffGuard(foe,recordTumbleBehind({...rogue,feats:[]},foe.id,'success'),false),false);
 assert.equal(feintAttackOffGuard(foe,recordTumbleBehind(rogue,foe.id,'failure'),false),false);
 assert.equal(feintAttackOffGuard(foe,tickConditionDurations([tumble],[rogue.id],'end').combatants[0],true),false);
 console.log('Feint and Tumble Behind: distinct clocks, exact owner and target, melee versus ranged, independent consumption.');
}

{
 const owner:Combatant={...scoundrel,id:'overextend',skillRanks:{...scoundrel.skillRanks,deception:2},sourceScopedEffects:[],feats:[{id:'overextend',name:'Overextending Feint',category:'Class',level:1,summary:'',ruleStatus:'resolved'}]};
 const foe={...feintTarget,id:'overextended-foe'};
 assert.equal(ownsOverextendingFeint(owner),true);
 let marked=recordOverextendingFeint(owner,foe.id,'success');
 assert.equal(overextendingFeintPenalty(foe,marked),-2);
 assert.equal(overextendingFeintPenalty({...foe,id:'other'},marked),0);
 assert.equal(overextendingFeintPenalty(foe,consumeOverextendingFeint(marked,'other')),-2);
 assert.equal(overextendingFeintPenalty(foe,consumeOverextendingFeint(marked,foe.id)),0);
 marked=recordOverextendingFeint(marked,foe.id,'criticalSuccess');
 assert.equal(overextendingFeintPenalty(foe,consumeOverextendingFeint(marked,foe.id)),-2);
 assert.equal(overextendingFeintPenalty(foe,tickConditionDurations([marked],[owner.id],'end').combatants[0]),-2);
 assert.equal(overextendingFeintPenalty(foe,tickConditionDurations([marked],[foe.id],'end').combatants[0]),0);
 assert.equal(overextendingFeintPenalty(foe,recordOverextendingFeint({...owner,skillRanks:{...owner.skillRanks,deception:0}},foe.id,'success')),0);
 assert.equal(feintAttackOffGuard(foe,marked,true),false);
 console.log('Overextending Feint: alternate outcome, scoped typed attack penalty, opponent clock, consumption and ownership.');
}


// Trap Finder must not leak into generic saves, passive DCs, initiative or hazards.
{
 const feat={id:'trap-finder',name:'Trap Finder',level:1,category:'Class' as const,summary:'',ruleStatus:'resolved' as const};
 const base:Combatant={...mind,className:'Rogue',conditions:[],feats:[],skillRanks:{thievery:2}};
 const finder:Combatant={...base,feats:[feat]};
 assert.equal(resolveCombatPerceptionCheck(finder,{findingTrap:true}).total,resolveCombatPerceptionCheck(base,{}).total+1);
 assert.equal(resolveCombatPerceptionCheck(finder,{findingTrap:true,initiative:true}).total,resolveCombatPerceptionCheck(base,{initiative:true}).total);
 assert.equal(resolveCombatPerceptionCheck(finder,{}).total,resolveCombatPerceptionCheck(base,{}).total);
 assert.equal(resolveCombatPerceptionDC(finder).dc,resolveCombatPerceptionDC(base).dc);
 assert.equal(resolveEffectiveSave(finder,'reflex',[],['trap']).total,resolveEffectiveSave(base,'reflex').total+1);
 assert.equal(resolveEffectiveSave(finder,'reflex',[],['environmental']).total,resolveEffectiveSave(base,'reflex').total);
 assert.equal(resolveEffectiveSave(finder,'reflex',[{source:'cover',type:'circumstance',value:2}],['trap']).total,resolveEffectiveSave(base,'reflex').total+2);
 assert.equal(resolveEffectiveSave({...finder,level:0},'reflex',[],['trap']).total,resolveEffectiveSave({...base,level:0},'reflex').total);
 const master:Combatant={...finder,level:7,skillRanks:{thievery:6}};
 const masterBase:Combatant={...master,feats:[]};
 assert.equal(resolveEffectiveSave(master,'reflex',[],['trap']).total,resolveEffectiveSave(masterBase,'reflex').total+2);
 assert.equal(resolveEffectiveSave(master,'reflex',[{source:'cover',type:'circumstance',value:4}],['trap']).total,resolveEffectiveSave(masterBase,'reflex').total+4);
 assert.equal(resolveCombatPerceptionCheck(master,{findingTrap:true}).total,resolveCombatPerceptionCheck(masterBase,{}).total+2);
 assert.equal(resolveEffectiveSave({...finder,className:'Psychic'},'reflex',[],['trap']).total,resolveEffectiveSave({...base,className:'Psychic'},'reflex').total);
 console.log('Trap Finder: contextual checks, trap saves, stacking and ownership passed.');
}

