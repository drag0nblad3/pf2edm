import assert from 'node:assert/strict';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson, sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
import {isFlankedBy,isOffGuardAgainst,getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {getRecallSkillOptions,keenRecollectionBonus} from '../src/lib/rules/combat/recallKnowledge';
import {getEffectiveSkill} from '../src/lib/rules/combat/statistics';
import {recordMastermindIdentification,mastermindOffGuard} from '../src/lib/playerRules';
import {outwitSkillBonus} from '../src/lib/playerRules';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {getClassFistDie} from '../src/lib/pf2eClassProgression';
import {canDemoralizeWhileRaging,demoralizeHasIntimidatingGlare,ragingIntimidationGrantsGlare} from '../src/lib/playerRules';
import {monkFlurryWeaponEligible} from '../src/lib/playerRules';
import {duelingParryWeapon,duelingParryBonus} from '../src/lib/playerRules';
import {duelingParryRequest,initialCombatantSnapshot,executeBasicAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {applyEquipmentChange} from '../src/lib/rules/integration/equipmentActions';
import {sorcerousPotency,addSorcerousPotency,scaleBasicPackets,scaleSpellAttackPackets} from '../src/lib/spellEffects';
import {cantripExpansionBonus,cantripLimit,buildCastOptions} from '../src/lib/spellcasting';
import {SPELL_POOL_BY_TRADITION} from '../src/lib/pf2eBuilderData';
import { rank, speedEncounter, speedTiles, speedActor, monk, fist, left } from './integration-early-class-progression.ranks-speed-and-initiative.cases';


 
// Keen Recollection: exact untrained skill rank and base; actual creature
// Recall Knowledge option includes the replacement proficiency.
const investigator2=speedActor('Investigator',2),investigator3=speedActor('Investigator',3);
assert.equal(investigator2.sheet.feats.some(f=>f.name==='Keen Recollection'),false);
assert.equal(investigator3.sheet.feats.some(f=>f.name==='Keen Recollection'),true);
const subject:Combatant={...left,name:'Recall fixture',subtitle:'Creature',recallKnowledgeSkills:['arcana']};
const scholar:Combatant={...investigator3.actor,conditions:[],skills:{...investigator3.actor.skills,arcana:2},skillRanks:{...investigator3.actor.skillRanks,arcana:0},playerAttributes:{...investigator3.sheet.attributes,int:2}};
const recallArcana=(c:Combatant)=>getRecallSkillOptions(c,subject).find(o=>o.id==='skill:arcana')?.modifier;
assert.equal(keenRecollectionBonus(scholar,'arcana'),3);
assert.equal(recallArcana(scholar),5);
assert.equal(getEffectiveSkill(scholar,'arcana'),2);
assert.equal(recallArcana({...scholar,level:2}),2);
assert.equal(recallArcana({...scholar,className:'Rogue'}),2);
assert.equal(recallArcana({...scholar,skillRanks:{arcana:2}}),2);
assert.equal(recallArcana({...scholar,skillRanks:undefined}),2);
assert.equal(recallArcana({...scholar,skills:{arcana:5}}),5);
console.log('Keen Recollection: native acquisition and scoped untrained Recall Knowledge regressions passed.');
export const mind:Combatant={...scholar,className:'Rogue',playerSubclass:'Mastermind',firstRoundActive:false};
export const mindTarget={...subject,id:'mastermind-target',conditions:[],firstRoundActive:false};
const mark=recordMastermindIdentification(mind,mindTarget.id,'success');
assert.equal(mastermindOffGuard(mark,mindTarget.id),true);
assert.equal(isOffGuardAgainst(mindTarget,mark,[mindTarget,mark]).offGuard,true);
assert.equal(mastermindOffGuard(mark,'another-target'),false);
assert.equal(mastermindOffGuard({...mark,playerSubclass:'Thief'},mindTarget.id),false);
assert.equal(recordMastermindIdentification(mind,mindTarget.id,'failure'),mind);
assert.equal(recordMastermindIdentification(mind,mindTarget.id,'criticalFailure'),mind);
assert.equal(recordMastermindIdentification(mind,mindTarget.id,undefined),mind);
assert.equal(mastermindOffGuard(tickConditionDurations([mark],[mind.id],'end').combatants[0],mindTarget.id),true);
assert.equal(mastermindOffGuard(tickConditionDurations([mark],[mind.id],'start').combatants[0],mindTarget.id),false);
let critMind=recordMastermindIdentification(mind,mindTarget.id,'criticalSuccess');
critMind=recordMastermindIdentification(critMind,mindTarget.id,'success');
critMind=JSON.parse(JSON.stringify(critMind));
for(let i=0;i<10;i++){
 assert.equal(mastermindOffGuard(critMind,mindTarget.id),true);
 critMind=tickConditionDurations([critMind],[mind.id],'start').combatants[0];
}
assert.equal(mastermindOffGuard(critMind,mindTarget.id),false);
console.log('Mastermind identification: scoped off-guard, duration and negative outcomes passed.');
const outwit:Combatant={...scholar,id:'outwit-ranger',className:'Ranger',rangerEdge:'outwit',huntedPreyId:mindTarget.id,ac:18,conditions:[]};
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'deception'),2);
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'intimidation'),2);
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'stealth'),2);
assert.equal(outwitSkillBonus(outwit,mindTarget.id,'athletics'),0);
assert.equal(outwitSkillBonus(outwit,'other','deception'),0);
assert.equal(outwitSkillBonus({...outwit,className:'Rogue'},mindTarget.id,'deception'),0);
assert.equal(getEffectiveAC(outwit,mindTarget,[outwit,mindTarget],speedTiles).circumstanceBonus,1);
assert.equal(getEffectiveAC(outwit,{...mindTarget,id:'other'},[outwit,mindTarget],speedTiles).modifierTrace.some(t=>t.applied&&t.modifier.source==='Outwit'),false);
assert.equal(getEffectiveAC(outwit,mindTarget,[outwit,mindTarget],speedTiles,{extraCircumstanceAC:2}).circumstanceBonus,2);
assert.equal(getRecallSkillOptions(outwit,mindTarget).find(o=>o.id==='skill:arcana')?.modifier,4);
assert.equal(getRecallSkillOptions(outwit,{...mindTarget,id:'other'}).find(o=>o.id==='skill:arcana')?.modifier,2);
assert.equal(resolveCombatSkillCheck(outwit,'arcana',[{source:'Outwit',type:'circumstance',value:2},{source:'Aid',type:'circumstance',value:3}]).total,5);
console.log('Outwit: prey-specific AC, skill and Recall Knowledge typed stacking passed.');

 
// Powerful Fist: correct native and synthesized import dice; explicit
// imported weapon records retain their own damage data.
assert.equal(getClassFistDie('Monk'),6);
assert.equal(getClassFistDie('Fighter'),4);
for(const level of [1,2,3]){
 const draft=createRecommendedDraft('Monk',level);
 const monk=buildCharacterSheetFromDraft({...draft,primaryWeaponId:'fist',secondaryWeaponId:'',attachCompanion:false});
 assert.ok(monk.feats.some(f=>f.name==='Powerful Fist'&&f.level===1));
 assert.equal(monk.weapons[0].damageDie,6);
 const ordinary=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),primaryWeaponId:'fist',secondaryWeaponId:'',attachCompanion:false});
 assert.equal(ordinary.weapons[0].damageDie,4);
 assert.ok(ordinary.weapons[0].traits.includes('Nonlethal'));
 for(const [cls,die] of [['Monk',6],['Fighter',4]] as const){
   const sheet=parsePathbuilderJson({build:{name:cls+' fist fixture',class:cls,level,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},proficiencies:{unarmed:2},weapons:[]}});
   assert.equal(sheet.weapons.find(w=>w.id==='wpn-fist')?.damageDie,die);
 }
}
console.log('Powerful Fist: class-specific baseline weapon die and native/import regressions passed.');

 
// Raging Intimidation: acquired class feat, trained grant and live action
// legality. Training is not required for the rage trait itself.
const rageDraft=createRecommendedDraft('Barbarian',1);
const rageSheet=buildCharacterSheetFromDraft({...rageDraft,selectedFeats:['Raging Intimidation'],trainedSkills:['intimidation'],freeArchetypeFeats:[],attachCompanion:false});
assert.ok(rageSheet.feats.some(f=>f.name==='Raging Intimidation'));
assert.ok(rageSheet.feats.some(f=>f.name==='Intimidating Glare'));
const rageActor=initializeCombatants([rageSheet],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(rageActor);
const angry:Combatant={...rageActor,conditions:[{name:'Raging'}]};
assert.equal(canDemoralizeWhileRaging(angry),true);
assert.equal(ragingIntimidationGrantsGlare(angry),true);
assert.equal(demoralizeHasIntimidatingGlare(angry),true);
const noGlare={...angry,feats:angry.feats?.filter(f=>f.name!=='Intimidating Glare'),skillRanks:{...angry.skillRanks,intimidation:0 as const}};
assert.equal(canDemoralizeWhileRaging(noGlare),true);
assert.equal(demoralizeHasIntimidatingGlare(noGlare),false);
const noFeat={...angry,feats:[]};
assert.equal(canDemoralizeWhileRaging(noFeat),false);
assert.equal(canDemoralizeWhileRaging({...noFeat,conditions:[]}),true);
assert.equal(canDemoralizeWhileRaging({...angry,className:'Fighter'}),false);
console.log('Raging Intimidation: conditional Intimidating Glare and Demoralize eligibility regressions passed.');

 
// Monastic Weaponry: generic Flurry requirement only. Source-backed Staff
// trait is preserved in the native weapon catalog; other martial access and
// rank changes are not claimed by this scoped activity binding.
const staffMonk=buildCharacterSheetFromDraft({...createRecommendedDraft('Monk',1),selectedFeats:['Monastic Weaponry'],primaryWeaponId:'staff',secondaryWeaponId:'',attachCompanion:false});
const staffActor=initializeCombatants([staffMonk],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(staffActor);
export const staff=staffActor.weapons[0];
assert.ok(staff.traits.some(t=>t.toLowerCase()==='monk'));
assert.equal(monkFlurryWeaponEligible(staffActor,staff),true);
assert.equal(monkFlurryWeaponEligible({...staffActor,feats:staffActor.feats?.filter(f=>f.name!=='Monastic Weaponry')},staff),false);
assert.equal(monkFlurryWeaponEligible(staffActor,{...staff,isRanged:true}),false);
assert.equal(monkFlurryWeaponEligible(staffActor,{...staff,traits:['finesse']}),false);
assert.equal(monkFlurryWeaponEligible(staffActor,{...staff,traits:['Unarmed']}),true);
assert.equal(monkFlurryWeaponEligible({...staffActor,className:'Fighter'},staff),false);
console.log('Monastic Weaponry: acquired feat and generic Flurry weapon eligibility regressions passed.');

// Dueling Parry: transactional activation, typed AC and hand loss.
const parrySheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),selectedFeats:['Dueling Parry'],primaryWeaponId:'rapier',secondaryWeaponId:'',shieldId:'none',attachCompanion:false});
const parrier=initializeCombatants([parrySheet],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(parrier);
assert.ok(duelingParryWeapon(parrier));
const parryStart=initialCombatantSnapshot([parrier]);
const parryReq=duelingParryRequest('test-parry',parrier.id);
const parried=executeBasicAction(parryStart,parryReq,0).state[0];
assert.equal(parried.actionsRemaining,parrier.actionsRemaining-1);
assert.equal(duelingParryBonus(parried),2);
assert.equal(getEffectiveAC(parried,null,[parried],speedTiles,{extraCircumstanceAC:2}).ac,getEffectiveAC(parrier,null,[parrier],speedTiles).ac+2);
assert.equal(duelingParryBonus(tickConditionDurations([parried],[parrier.id],'start').combatants[0]),0);
export const stowed=applyEquipmentChange([parried],{id:'stow',type:'equipment.change',entityId:parrier.id,source:{id:'test',kind:'basic',name:'test'},data:{actionId:'basic:stow',kind:'weapon',weaponId:parrier.weapons[0].id}})[0];
assert.equal(duelingParryBonus(stowed),0);
assert.equal(stowed.conditions.some(c=>c.name==='Dueling Parry'),false);
for(const patch of [{shieldHeld:true},{heldWeaponHands:undefined},{feats:[]},{level:1}]){
 const p=previewBasicAction(initialCombatantSnapshot([{...parrier,...patch}]),parryReq);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
console.log('Dueling Parry: activation, typed AC stacking, expiry and equipment invalidation regressions passed.');

// Sorcerous Potency: actual slot provenance, rank, single-type damage,
// degree scaling and non-duplication across packet components.
const sorcerer=speedActor('Sorcerer',3);
assert.ok(sorcerer.sheet.feats.some(f=>f.name==='Sorcerous Potency'&&f.level===1));
assert.equal(sorcerousPotency(sorcerer.actor,'spontaneous',2),2);
assert.equal(sorcerousPotency(sorcerer.actor,'prepared',1),1);
for(const kind of ['cantrip','focus','innate','staff',undefined])assert.equal(sorcerousPotency(sorcerer.actor,kind,2),0);
assert.equal(sorcerousPotency({...sorcerer.actor,className:'Wizard'},'prepared',2),0);
export const fire=[{type:'fire',amount:5},{type:'fire',amount:3}];
const empowered=addSorcerousPotency(fire,2);
assert.equal(empowered.reduce((n,p)=>n+p.amount,0),10);
assert.equal(fire.reduce((n,p)=>n+p.amount,0),8);
assert.equal(scaleSpellAttackPackets(empowered,'criticalSuccess').reduce((n,p)=>n+p.amount,0),20);
assert.deepEqual(scaleBasicPackets([{type:'fire',amount:10}],'success'),[{type:'fire',amount:5}]);
assert.deepEqual(addSorcerousPotency([{type:'fire',amount:5},{type:'cold',amount:3}],2),[{type:'fire',amount:5},{type:'cold',amount:3}]);
assert.deepEqual(addSorcerousPotency([{type:'fire',amount:3,precision:3}],2),[{type:'fire',amount:3,precision:3}]);
console.log('Sorcerous Potency: slot provenance, rank, initial damage and degree scaling regressions passed.');

// Cantrip Expansion: both native prepared and spontaneous profiles retain
// actual selected cantrips, not fabricated spell entries or a UI-only count.
for(const cls of ['Wizard','Sorcerer']){
 const draft=createRecommendedDraft(cls,2);
 const choices=SPELL_POOL_BY_TRADITION.arcane.cantrips.slice(0,7);
 // Choose the arcane Sorcerer bloodline when present; Wizard is always arcane.
 const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:['Cantrip Expansion'],selectedCantrips:choices,attachCompanion:false});
 assert.equal(cantripExpansionBonus(sheet),2);
 assert.equal(cantripLimit(sheet),7);
 assert.equal(buildCastOptions(sheet).filter(o=>o.kind==='cantrip').length,7);
 const ordinary=buildCharacterSheetFromDraft({...draft,selectedFeats:[],selectedCantrips:choices,attachCompanion:false});
 assert.equal(buildCastOptions(ordinary).filter(o=>o.kind==='cantrip').length,5);
 assert.equal(cantripExpansionBonus({...sheet,level:1}),0);
}
console.log('Cantrip Expansion: acquired feat capacity and prepared/spontaneous cast option regressions passed.');
