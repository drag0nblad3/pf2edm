import {runBrightsoulCases} from './ancestry-brightsoul.cases';
import {finalizeEncounterInitiative} from '../src/lib/rules/combat/encounterEnemies';
import {ancestryInitiativeTiePriority} from '../src/lib/ancestryFeatEffects';
import {ancestrySwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {projectOwnedAncestrySize} from '../src/lib/ancestryMovement';
import {handyPawsRepairModifiers} from '../src/lib/rules/exploration/repairFeats';
import {ancestryScentRange,ancestryFrightenedGrantReduction,ancestryObjectHardnessReduction} from '../src/lib/ancestryCombatPassives';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {applyCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {resolveObjectDamage} from '../src/lib/rules/resolution/objectDurability';
import {characterAquaticPhysiology} from '../src/lib/rules/combat/aquaticPhysiology';
import {effectiveRageVision} from '../src/lib/playerBarbarianRules';
import {heritagePersistentRecoveryDC,heritageAssistedPersistentRecoveryDC} from '../src/lib/ancestryHeritageRules';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat} from '../src/types/pf2e';
import {ancestryAllSpeedModifiers,ancestryAidCheckModifiers,ancestryEscapeModifiers,ancestryTargetDamage,chosenAncestryResistances} from '../src/lib/ancestryCombatPassives';
import {characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
import {preparedAncestryResistances,validAncestryPreparationChoices,refreshAncestryPreparationChoices} from '../src/lib/ancestryPreparedChoices';
import {settleAncestryRecallRewards,recallSubjectCheckModifiers,kinHunterDamageModifiers,kinHunterSaveModifiers,avowedInsightSubject,avowedInsightDefenseModifiers} from '../src/lib/rules/integration/ancestryRecallRewards';
import {RESILIENT_CHASSIS,resilientChassisAmount,resilientChassisEligible,payResilientChassis} from '../src/lib/rules/integration/ancestryDamageReactions';
import {createDamageWindows,NativeDamageWindow} from '../src/lib/rules/integration/nativeDamageWindows';
import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
export function runChosenAncestryResistanceCases(acquired:(name:string,level:number)=>ImportedFeat,earth:Combatant){
for(const [ancestry,heritage,name,options] of [
 ['Human','Nephilim','Nephilim Resistance',['acid','cold','electricity','fire','sonic']],
 ['Automaton','Mage Automaton','Magical Resistance',['cold','electricity','sonic']],
] as const){
 const root=acquired(name,5);
 const sheet={ancestry,heritage,level:5,feats:[root],versatileChoices:undefined};
 for(const extra of options){
  const pc={...sheet,feats:[{...root,extra}]};
  assert.deepEqual(chosenAncestryResistances(pc),[{type:extra,value:5}]);
  assert.ok(characterAncestryResistances(pc).some(r=>r.type===extra&&r.value===5));
  assert.deepEqual(chosenAncestryResistances({...pc,level:4}),[]);
  assert.deepEqual(chosenAncestryResistances({...pc,ancestry:'Human',heritage:'Versatile Human'}),[]);
  assert.deepEqual(chosenAncestryResistances({...pc,feats:[{...root,extra,sourceLink:undefined,publishedFeatSourceId:undefined}]}),[]);
  assert.deepEqual(chosenAncestryResistances({...pc,feats:[...pc.feats,...pc.feats]}),[]);
 }
 assert.deepEqual(chosenAncestryResistances(sheet),[]);
 assert.deepEqual(chosenAncestryResistances({...sheet,feats:[{...root,extra:'physical'}]}),[]);
}
assert.equal(resolveRolledEffectSave(earth,'reflex',10,15,[],[],undefined,{movement:{forcedMovement:true}}).total,7);
assert.equal(resolveRolledEffectSave(earth,'reflex',10,15,[],[],undefined,{movement:{inflictsProne:true}}).total,5);
assert.equal(resolveRolledEffectSave({...earth,feats:[]},'reflex',10,15,[],[],undefined,{movement:{forcedMovement:true}}).total,5);

const planar=acquired('Planar Resilience',5);
const key='feats:29lo48f8TrU5kdwh';
const prepared={ancestry:'Jotunborn',heritage:'Other',level:5,feats:[planar],versatileChoices:undefined};
const cold={...prepared,daily:{ancestryPreparationChoices:{[key]:'cold'}}};
const fire={...cold,daily:{ancestryPreparationChoices:{[key]:'fire'}}};
assert.deepEqual(preparedAncestryResistances(cold),[{type:'cold',value:2}]);
assert.deepEqual(preparedAncestryResistances(fire),[{type:'fire',value:2}]);
assert.ok(characterAncestryResistances(fire).some(r=>r.type==='fire'&&r.value===2));
assert.deepEqual(preparedAncestryResistances({...fire,level:8}),[{type:'fire',value:4}]);
assert.deepEqual(preparedAncestryResistances({...fire,level:4}),[]);
assert.deepEqual(preparedAncestryResistances({...fire,feats:[]}),[]);
assert.deepEqual(preparedAncestryResistances(prepared),[]);
assert.deepEqual(validAncestryPreparationChoices(prepared,{[key]:'acid',unknown:'fire'}),{});
const chaos={...prepared,ancestry:'Human',heritage:'Nephilim',level:1,feats:[acquired('Proteankin',1)]};
const chaosKey='feats:gNFPwTHDygxdf9pw';
for(const [roll,type] of [[0,'acid'],[0.5,'electricity'],[0.999,'sonic']] as const){
 const choices=refreshAncestryPreparationChoices(chaos,undefined,()=>roll);
 assert.equal(choices[chaosKey],type);
 assert.deepEqual(preparedAncestryResistances({...chaos,daily:{ancestryPreparationChoices:choices}}),[{type,value:1}]);
 assert.deepEqual(validAncestryPreparationChoices(chaos,choices),choices);
}
assert.deepEqual(refreshAncestryPreparationChoices({...chaos,feats:[]},{[chaosKey]:'acid'},()=>{throw Error('Unowned random draw')}),{});
assert.deepEqual(refreshAncestryPreparationChoices(prepared,{[key]:'cold'},()=>{throw Error('Manual resistance must not roll')}),{[key]:'cold'});
const owner=(ancestry:string,heritage:string,name:string,level=1):Combatant=>({...earth,side:'pc',playerAncestry:ancestry,playerHeritage:heritage,level,feats:[acquired(name,level)],perception:5});
const disciple={...owner('Dwarf','Other','Rivethun Disciple'),skills:{...earth.skills,crafting:5,athletics:5},conditions:[{name:'Clumsy' as const,value:1}]};
assert.equal(resolveCombatSkillCheck(disciple,'crafting',[],'rolled-skill').total,resolveCombatSkillCheck({...disciple,feats:[]},'crafting',[],'rolled-skill').total+1);
assert.equal(resolveCombatSkillCheck(disciple,'athletics',[],'rolled-skill').total,resolveCombatSkillCheck({...disciple,feats:[]},'athletics',[],'rolled-skill').total);
const treasure={...owner('Dwarf','Other','Eye for Treasure'),skills:{...earth.skills,crafting:5},conditions:[]};
assert.equal(resolveCombatSkillCheck(treasure,'crafting',[],'recall-knowledge').total,resolveCombatSkillCheck({...treasure,feats:[]},'crafting',[],'recall-knowledge').total+1);
assert.equal(resolveCombatSkillCheck(treasure,'crafting',[],'identify-magic').total,resolveCombatSkillCheck({...treasure,feats:[]},'crafting',[],'identify-magic').total);
assert.equal(resolveCombatSkillCheck({...treasure,playerAncestry:'Human'},'crafting',[],'recall-knowledge').total,resolveCombatSkillCheck({...treasure,feats:[]},'crafting',[],'recall-knowledge').total);
const morph={...owner('Human','Reflection','Morph-Risen'),conditions:[],saves:{fortitude:5,reflex:5,will:5}};
const morphSpell={rank:1,isCantrip:false,isFocus:false,traits:['polymorph']};
const hostileMorph=resolveSpellSave({level:1,side:'enemy'},morph,morphSpell,'fortitude',10,15);
assert.equal(hostileMorph.rawDegree,'success');
assert.equal(hostileMorph.degree,'criticalSuccess');
assert.equal(resolveSpellSave({level:1,side:'pc'},morph,morphSpell,'fortitude',10,15).degree,'success');
assert.equal(resolveSpellSave({level:1},morph,morphSpell,'fortitude',10,15).degree,'success');
assert.equal(resolveSpellSave({level:1,side:'enemy'},{...morph,feats:[]},morphSpell,'fortitude',10,15).degree,'success');
assert.equal(resolveSpellSave({level:1,side:'enemy'},morph,{...morphSpell,traits:['mental']},'fortitude',10,15).degree,'success');
const paws=owner('Shoony','Other','Handy with your Paws');
const mundane={id:'equipment:test-mundane',t:[]};
assert.equal(handyPawsRepairModifiers(paws,mundane,mundane.id)[0]?.value,1);
assert.deepEqual(handyPawsRepairModifiers(paws,{...mundane,t:['magical']},mundane.id),[]);
assert.deepEqual(handyPawsRepairModifiers(paws,mundane,undefined),[]);
assert.deepEqual(handyPawsRepairModifiers({...paws,feats:[]},mundane,mundane.id),[]);
assert.deepEqual(handyPawsRepairModifiers({...paws,playerAncestry:'Human'},mundane,mundane.id),[]);
const slayer=owner('Human','Dhampir','Undead Slayer',5);
assert.equal(ancestryTargetDamage(slayer,{traits:['undead']},2)[0]?.value,2);
assert.equal(ancestryTargetDamage(slayer,{traits:['undead','vampire']},2)[0]?.value,4);
assert.equal(ancestryTargetDamage(slayer,{traits:['humanoid']},2).length,0);
const amorphous=owner('Human','Nephilim','Amorphous Aspect',5);
assert.equal(ancestryEscapeModifiers(amorphous,'escape')[0]?.value,1);
assert.equal(ancestryEscapeModifiers(amorphous,'trip').length,0);
const village=owner('Nagaji','Other','It Takes a Village');
const pack=owner('Kholo','Other','Pack Hunter');
const plain={...village,feats:[]};
assert.equal(ancestryAidCheckModifiers(village,plain)[0]?.value,4);
assert.equal(ancestryAidCheckModifiers(pack,plain)[0]?.value,2);
assert.equal(ancestryAidCheckModifiers(plain,pack)[0]?.value,2);
assert.equal(ancestryAidCheckModifiers(plain,village).length,0);
for(const actor of [owner('Human','Dhampir','Straveika'),owner('Athamaru','Other','Community-Minded')]){
 assert.equal(resolveCombatPerceptionCheck(actor,{action:'sense-motive'}).total,6);
 assert.equal(resolveCombatPerceptionCheck(actor,{action:'seek'}).total,5);
 assert.equal(resolveCombatPerceptionCheck(actor,{action:'sense-motive',initiative:true}).total,5);
 assert.equal(resolveCombatPerceptionCheck({...actor,feats:[]},{action:'sense-motive'}).total,5);
}

const subject={...earth,id:'subject-a',recallCreatureId:'creature:example',side:'enemy' as const};
const peer={...subject,id:'subject-b'};
const stranger={...subject,id:'subject-c',recallCreatureId:'creature:different'};
const solver={...owner('Minotaur','Other','Puzzle Solver',5),skills:{occultism:10},skillRanks:{occultism:6 as const},conditions:[],daily:undefined};
const clock={encounterId:'test',round:1,nowSeconds:100};
const learned=settleAncestryRecallRewards(solver,subject,'skill:occultism','failure',clock);
assert.equal(recallSubjectCheckModifiers(learned,subject.id)[0]?.value,2);
assert.equal(recallSubjectCheckModifiers(learned,peer.id).length,0);
assert.equal(recallSubjectCheckModifiers({...learned,feats:[]},subject.id).length,0);
assert.equal(recallSubjectCheckModifiers(settleAncestryRecallRewards(learned,subject,'skill:occultism','success',{...clock,nowSeconds:101}),subject.id).length,0);
assert.equal(recallSubjectCheckModifiers(settleAncestryRecallRewards(solver,subject,'skill:occultism','failure',undefined),subject.id).length,0);
assert.equal(recallSubjectCheckModifiers(settleAncestryRecallRewards(learned,peer,'skill:occultism','failure',{...clock,nowSeconds:3700}),peer.id)[0]?.value,2);
const kin={...owner('Yaoguai','Other','Kin Hunter',5),conditions:[],daily:undefined};
assert.equal(kinHunterDamageModifiers(settleAncestryRecallRewards(kin,subject,'skill:occultism','failure',clock),subject,2).length,0);
const studied=settleAncestryRecallRewards(kin,subject,'skill:occultism','success',clock);
assert.equal(kinHunterDamageModifiers(studied,subject,2)[0]?.value,2);
assert.equal(kinHunterDamageModifiers(studied,peer,3)[0]?.value,3);
assert.equal(kinHunterDamageModifiers(studied,stranger,2).length,0);
assert.equal(kinHunterDamageModifiers({...studied,conditions:[]},subject,2).length,0);
assert.equal(kinHunterSaveModifiers(studied,subject)[0]?.value,1);
assert.equal(kinHunterSaveModifiers(studied,peer)[0]?.value,1);
assert.equal(kinHunterSaveModifiers(studied,stranger).length,0);
assert.equal(kinHunterSaveModifiers(studied,undefined).length,0);
assert.equal(kinHunterSaveModifiers({...studied,conditions:[]},subject).length,0);
const vowed={...owner('Yaksha','Deny the Firstborn Pursuit','Avowed Insight'),conditions:[]};
const fey={...subject,traits:['fey']};
const secondFey={...peer,traits:['fey']};
assert.equal(avowedInsightSubject(vowed),'fey');
const warned=settleAncestryRecallRewards(vowed,fey,'skill:nature','success',clock);
assert.equal(avowedInsightDefenseModifiers(warned,fey)[0]?.value,1);
assert.equal(avowedInsightDefenseModifiers(warned,secondFey).length,0);
assert.equal(avowedInsightDefenseModifiers({...warned,feats:[]},fey).length,0);
assert.equal(avowedInsightDefenseModifiers(settleAncestryRecallRewards(vowed,fey,'skill:nature','failure',clock),fey).length,0);
assert.equal(avowedInsightSubject({...vowed,playerHeritage:'Respite of Loam and Leaf'}),undefined);
const dual={...vowed,playerHeritage:"Deny the Traitor's Rebirth",feats:[{...vowed.feats![0],extra:'Rakshasa Lore'}]};
assert.equal(avowedInsightSubject(dual),'rakshasa');
assert.equal(avowedInsightSubject({...dual,feats:[{...dual.feats[0],extra:undefined}]}),undefined);
const testSpell={rank:1,traits:[]};
assert.equal(resolveSpellSave(fey,warned,testSpell,'reflex',10,15).total,resolveSpellSave(secondFey,warned,testSpell,'reflex',10,15).total+1);
const raw=resolveSpellSave(stranger,studied,testSpell,'reflex',10,15);
const matched=resolveSpellSave(peer,studied,testSpell,'reflex',10,15);
assert.equal(matched.total,raw.total+1);
assert.equal(resolveSpellSave({level:5},studied,testSpell,'reflex',10,15).total,raw.total);
const controlled=owner('Human','Nephilim','Proteankin');
assert.equal(resolveRolledEffectSave(controlled,'will',10,15,[],[],undefined).total,resolveRolledEffectSave({...controlled,feats:[]},'will',10,15,[],[],undefined,{movement:{}}).total);

const chassis={...owner('Automaton','Defensive Automaton','Resilient Chassis',5),conditions:[],daily:undefined,reactionAvailable:true,defeated:false,currentHp:20,tempHp:0,temporaryHpSource:undefined,temporaryHpTurnDuration:undefined};
assert.equal(resilientChassisAmount(chassis),4);
assert.equal(resilientChassisAmount({...chassis,level:8}),8);
assert.equal(resilientChassisAmount({...chassis,level:12}),12);
assert.equal(resilientChassisAmount({...chassis,playerHeritage:'Mage Automaton'}),0);
assert.equal(resilientChassisEligible(chassis,0),false);
assert.equal(resilientChassisEligible({...chassis,tempHp:5},6),false);
assert.equal(resilientChassisEligible({...chassis,reactionAvailable:false},6),false);
const paid=payResilientChassis(chassis,6);
assert.equal(paid.tempHp,4);
assert.equal(paid.reactionAvailable,false);
assert.equal(resilientChassisEligible({...paid,reactionAvailable:true,tempHp:0},6),false);
assert.equal(advanceCombatTemporaryHp(paid,new Set([chassis.id]),'start').tempHp,0);
const damageRequest={id:'chassis-damage',actionId:'test-damage',actorId:subject.id,targetIds:[chassis.id]};
const packets=[{type:'fire',amount:6}];
let offer:NativeDamageWindow|undefined;
try{createDamageWindows(damageRequest,[]).protect([chassis,subject],chassis.id,false,packets,'Test',()=>1,6);}catch(e){if(!(e instanceof NativeDamageWindow))throw e;offer=e;}
assert.equal(offer?.choice.actionId,RESILIENT_CHASSIS);
assert.ok(offer);
const accepted=createDamageWindows(damageRequest,[{windowId:offer.event.id,choiceId:offer.choice.id}]);
const protectedState=accepted.protect([chassis,subject],chassis.id,false,packets,'Test',()=>1,6);
accepted.finish();
assert.equal(protectedState.state.find(c=>c.id===chassis.id)?.tempHp,4);
const declined=createDamageWindows(damageRequest,[{windowId:offer.event.id,choiceId:null}]);
assert.equal(declined.protect([chassis,subject],chassis.id,false,packets,'Test',()=>1,6).state.find(c=>c.id===chassis.id)?.reactionAvailable,true);
declined.finish();
assert.equal(createDamageWindows(damageRequest,[]).protect([chassis,subject],chassis.id,false,packets,'Test',()=>1,0).state.find(c=>c.id===chassis.id)?.tempHp,0);


const blood={...owner('Human','Hungerseed','Bloodsoaked Dash',5),maxHp:40,currentHp:20,speedFt:25,conditions:[],alternateSpeeds:{fly:20}};
assert.equal(ancestryAllSpeedModifiers(blood)[0]?.value,10);
assert.equal(ancestryAllSpeedModifiers({...blood,currentHp:21}).length,0);
assert.equal(ancestryAllSpeedModifiers({...blood,feats:[]}).length,0);
assert.equal(ancestryAllSpeedModifiers({...blood,playerHeritage:'Versatile Human'}).length,0);
for(const mode of ['stride','fly'] as const){
 const speed=mode==='fly'?20:undefined;
 assert.equal(movementAllowanceFt(blood,[blood],mode,speed),movementAllowanceFt({...blood,currentHp:21},[blood],mode,speed)+10);
}


const watery=owner('Samsaran','Other','Blood Like Water',5);
assert.equal(heritagePersistentRecoveryDC(watery,'bleed'),10);
assert.equal(heritagePersistentRecoveryDC(watery,'poison'),15);
assert.equal(heritagePersistentRecoveryDC({...watery,level:4},'bleed'),15);
assert.equal(heritagePersistentRecoveryDC({...watery,feats:[]},'bleed'),15);
assert.equal(heritagePersistentRecoveryDC({...watery,playerAncestry:'Human'},'bleed'),15);
assert.equal(heritageAssistedPersistentRecoveryDC(watery,'bleed'),5);
assert.equal(heritageAssistedPersistentRecoveryDC(watery,'fire'),10);
assert.equal(heritageAssistedPersistentRecoveryDC({...watery,level:4},'bleed'),10);
assert.equal(heritageAssistedPersistentRecoveryDC({...watery,feats:[]},'bleed'),10);
assert.equal(heritageAssistedPersistentRecoveryDC({...watery,playerAncestry:'Human'},'bleed'),10);
for(const [ancestry,name,level,type] of [['Orc','Scar-Thick Skin',5,'bleed'],['Dwarf','Fire Savvy',1,'fire'],['Tanuki','Scorched on the Crackling Mountain',1,'fire']] as const){
 const recovery=owner(ancestry,'Other',name,level);
 assert.equal(heritagePersistentRecoveryDC(recovery,type),10);
 assert.equal(heritageAssistedPersistentRecoveryDC(recovery,type),5);
 assert.equal(heritageAssistedPersistentRecoveryDC(recovery,'acid'),10);
 assert.equal(heritageAssistedPersistentRecoveryDC({...recovery,feats:[]},type),10);
}
for(const [ancestry,feat] of [['Wayang','Refined Motion in Darkness'],['Fetchling','Slink'],['Hobgoblin','Sneaky'],['Goblin','Very Sneaky']]){
const refined={...owner(ancestry,'Other',feat),speedFt:25,conditions:[]};
assert.equal(movementAllowanceFt(refined,[refined],'sneak'),movementAllowanceFt({...refined,feats:[]},[refined],'sneak')+5);
assert.equal(movementAllowanceFt(refined,[refined],'stride'),movementAllowanceFt({...refined,feats:[]},[refined],'stride'));
assert.equal(movementAllowanceFt({...refined,playerAncestry:'Human'},[refined],'sneak'),movementAllowanceFt({...refined,feats:[]},[refined],'sneak'));
}
for(const [ancestry,name] of [['Samsaran','Elucidating Vision'],['Tripkee','Nocturnal Tripkee'],['Jotunborn',"Jotun's Eyes"]] as const){
 const dark={...owner(ancestry,'Other',name),vision:'normal' as const,conditions:[]};
 assert.equal(effectiveRageVision(dark),'darkvision');
 assert.equal(effectiveRageVision({...dark,level:5}),'darkvision');
 assert.equal(effectiveRageVision({...dark,level:5,feats:[{...dark.feats![0],level:5,slot:'Ancestry Feat 5'}]}),ancestry==='Tripkee'?'normal':'darkvision');
 assert.equal(effectiveRageVision({...dark,feats:[]}), 'normal');
 assert.equal(effectiveRageVision({...dark,playerAncestry:'Human'}),'normal');
 assert.equal(effectiveRageVision({...dark,feats:[{...dark.feats![0],publishedFeatSourceId:undefined,sourceLink:undefined}]}),'normal');
}

const fear={...owner('Bugbear','Other','Friend of Fear',5),conditions:[],defeated:false};
assert.equal(ancestryFrightenedGrantReduction(fear),1);
assert.equal(applyCombatConditionGrants(fear,[{name:'Frightened',value:2}]).conditions.find(c=>c.name==='Frightened')?.value,1);
assert.equal(applyCombatConditionGrants(fear,[{name:'Frightened'}]).conditions.some(c=>c.name==='Frightened'),false);
assert.equal(applyCombatConditionGrants({...fear,feats:[]},[{name:'Frightened',value:2}]).conditions.find(c=>c.name==='Frightened')?.value,2);
assert.equal(ancestryFrightenedGrantReduction({...fear,level:4}),0);
assert.equal(ancestryFrightenedGrantReduction({...fear,playerAncestry:'Human'}),0);
const sniffer={...owner('Bugbear','Other','Fearsense'),id:'sniffer',x:0,y:0,zFt:0,size:'Medium' as const,conditions:[],defeated:false};
const prey={...sniffer,id:'prey',side:'enemy' as const,x:8,traits:['animal'],conditions:[]};
const frightened={...prey,conditions:[{name:'Frightened' as const,value:1}]};
assert.equal(ancestryScentRange(sniffer,prey),30);
assert.equal(ancestryScentRange(sniffer,frightened),60);
assert.equal(impreciseArchetypeSense(sniffer,prey,new Map()),undefined);
assert.equal(impreciseArchetypeSense(sniffer,frightened,new Map()),'scent');
assert.equal(impreciseArchetypeSense({...sniffer,feats:[]},frightened,new Map()),undefined);
assert.equal(impreciseArchetypeSense(sniffer,{...frightened,traits:['construct']},new Map()),undefined);
const breaker=owner('Gremlin','Other','Break Things!',5);
for(const [level,value] of [[5,4],[9,6],[13,8],[17,12]] as const)assert.equal(ancestryObjectHardnessReduction({...breaker,level}),value);
assert.equal(ancestryObjectHardnessReduction({...breaker,level:4}),0);
assert.equal(ancestryObjectHardnessReduction({...breaker,feats:[]}),0);
const durable={hp:20,maxHp:20,hardness:6,brokenThreshold:10};
const struck=resolveObjectDamage(durable,10,{hardnessReduction:ancestryObjectHardnessReduction(breaker)});
assert.equal(struck.prevented,2);
assert.equal(struck.object.hp,12);
assert.equal(struck.object.hardness,6);

const waterweave={ancestry:'Tripkee',heritage:'Riverside Tripkee',level:1,feats:[acquired('Waterweave Tripkee',1)]};
assert.equal(characterAquaticPhysiology(waterweave),'amphibious');
assert.notEqual(characterAquaticPhysiology({...waterweave,feats:[]}), 'amphibious');
assert.notEqual(characterAquaticPhysiology({...waterweave,ancestry:'Human',heritage:'Versatile Human'}),'amphibious');
assert.notEqual(characterAquaticPhysiology({...waterweave,feats:[{...waterweave.feats[0],slot:undefined}]}),'amphibious');
assert.equal(characterAquaticPhysiology(waterweave,['construct']),'none');
const vandal=owner('Goblin','Other','Vandal',5);
assert.equal(ancestryObjectHardnessReduction(vandal),5);
assert.equal(ancestryObjectHardnessReduction({...vandal,level:4}),0);
assert.equal(ancestryObjectHardnessReduction({...vandal,feats:[]}),0);
assert.equal(resolveObjectDamage(durable,10,{hardnessReduction:ancestryObjectHardnessReduction(vandal)}).object.hp,11);

const mighty=acquired('Mighty Dragonet',1);
assert.equal(mighty.publishedFeatSourceId,'feats:txVv3rZuYyp0miFz');
assert.equal(projectOwnedAncestrySize('Dragonet',[mighty],1,'Tiny'),'Small');
assert.equal(projectOwnedAncestrySize('Dragonet',[{...mighty,level:5}],5,'Tiny'),'Small');
assert.equal(projectOwnedAncestrySize('Dragonet',[mighty],1,'Medium'),'Medium');
assert.equal(projectOwnedAncestrySize('Dragonet',[],1,'Tiny'),'Tiny');
assert.equal(projectOwnedAncestrySize('Sprite',[mighty],1,'Tiny'),'Tiny');
assert.equal(projectOwnedAncestrySize('Dragonet',[{...mighty,slot:undefined}],1,'Tiny'),'Tiny');
assert.equal(projectOwnedAncestrySize('Dragonet',[{...mighty,sourceLink:undefined,publishedFeatSourceId:undefined}],1,'Tiny'),'Tiny');

const paddler=owner('Shoony','Paddler Shoony','Practiced Paddler',5);
assert.equal(ancestrySwimSpeed(paddler),15);
assert.notEqual(ancestrySwimSpeed({...paddler,playerHeritage:'Other'}),15);
assert.notEqual(ancestrySwimSpeed({...paddler,feats:[]}),15);
assert.notEqual(ancestrySwimSpeed({...paddler,level:4}),15);

const instincts={...owner('Elf','Other','Elven Instincts',5),id:'elf',initiative:15,initiativeStatistic:'stealth' as const,defeated:false,masterCombatantId:undefined,focusSpells:[]};
const elfRival={...instincts,id:'elf-rival',side:'enemy' as const,feats:[]};
assert.equal(ancestryInitiativeTiePriority(instincts),true);
assert.equal(finalizeEncounterInitiative([elfRival,instincts])[0].id,'elf');
assert.equal(finalizeEncounterInitiative([elfRival,{...instincts,initiativeStatistic:'perception'}])[0].id,'elf');
assert.equal(finalizeEncounterInitiative([elfRival,{...instincts,level:4}])[0].id,'elf-rival');
assert.equal(finalizeEncounterInitiative([elfRival,{...instincts,feats:[]}])[0].id,'elf-rival');
assert.equal(finalizeEncounterInitiative([{...elfRival,initiative:16},instincts])[0].id,'elf-rival');

runBrightsoulCases(owner('Human','Naari','Brightsoul'));
const ambush={...owner('Goloma','Other','Ambush Awareness',5),id:'goloma',initiative:15,initiativeStatistic:'stealth' as const,defeated:false,masterCombatantId:undefined,focusSpells:[]};
const rival={...ambush,id:'rival',side:'enemy' as const,feats:[]};
assert.equal(ancestryInitiativeTiePriority(ambush),true);
assert.equal(finalizeEncounterInitiative([rival,ambush])[0].id,'goloma');
assert.equal(finalizeEncounterInitiative([ambush,rival])[0].id,'goloma');
assert.equal(finalizeEncounterInitiative([rival,{...ambush,initiativeStatistic:'perception'}])[0].id,'goloma');
assert.equal(finalizeEncounterInitiative([rival,{...ambush,feats:[]}])[0].id,'rival');
assert.equal(finalizeEncounterInitiative([rival,{...ambush,level:4}])[0].id,'rival');
assert.equal(finalizeEncounterInitiative([{...rival,initiative:16},ambush])[0].id,'rival');
}
