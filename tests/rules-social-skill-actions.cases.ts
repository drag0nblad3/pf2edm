import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {buildTileMap} from '../src/lib/combatEngine';
const base={id:'hero',name:'Hero',side:'pc',actionsRemaining:3,reactionAvailable:true,conditions:[],shieldHeld:true,shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},quickenedAction:true} as unknown as Combatant;
const geometry={encounter:{id:'social',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData,tileMap:buildTileMap([])};

import {bonMotRequest} from '../src/lib/rules/integration/socialSkillActions';
import {classifyImportedFeat as socialFeat} from '../src/lib/pf2eCompendium';
import {getEffectiveSave as socialSave,getEffectivePerception as socialPerception} from '../src/lib/rules/combat/statistics';
const bonActor={...base,id:'bon-actor',level:2,x:1,y:1,zFt:0,skills:{diplomacy:10},skillRanks:{diplomacy:2},languages:['Common'],
 feats:[socialFeat('Bon Mot','Skill',1)],weapons:[],currentHp:20,maxHp:20,attacksThisTurn:0} as unknown as Combatant;
const bonTarget={...base,id:'bon-target',side:'enemy',level:2,x:2,y:1,zFt:0,conditions:[],languages:['Common'],
 saves:{will:6,reflex:6,fortitude:6},perception:6,weapons:[],currentHp:20,maxHp:20,attacksThisTurn:0} as unknown as Combatant;
const bonGeometry={...geometry,strike:{...geometry,lightSources:[],darknessZones:[],round:1,turnOwnerId:bonActor.id,defensiveWindows:true,outcomeWindows:true}};
const bonInitial=initialCombatantSnapshot([bonActor,bonTarget]);
const bonResult=dispatchCombatAction(bonInitial,bonMotRequest('bon-success',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>.45});
assert.equal(bonResult.route.route,'resolver');
assert.equal(bonResult.snapshot.state[0].actionsRemaining,2);
assert.equal(socialSave(bonResult.snapshot.state[1],'will'),4);
assert.equal(socialPerception(bonResult.snapshot.state[1]),4);
const bonCritical=dispatchCombatAction(bonInitial,bonMotRequest('bon-critical',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>.99});
assert.equal(socialSave(bonCritical.snapshot.state[1],'will'),3);
assert.equal(bonCritical.snapshot.state[1].conditions.find(c=>c.name==='Bon Mot')?.durationRounds,10);
const unownedBon=initialCombatantSnapshot([{...bonActor,feats:[]},bonTarget]);
assert.equal(dispatchCombatAction(unownedBon,bonMotRequest('bon-unowned',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>.99}).snapshot.state[0].actionsRemaining,3);

const bonFailure=dispatchCombatAction(bonInitial,bonMotRequest('bon-failure',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>0});
assert.equal(bonFailure.snapshot.state[0].conditions.find(c=>c.name==='Bon Mot')?.value,2);
const bonRecovery=dispatchCombatAction(bonFailure.snapshot,bonMotRequest('bon-recovery',bonActor.id,bonTarget.id),bonFailure.snapshot.revision,bonGeometry,{next:()=>.99});
assert.equal(bonRecovery.snapshot.state[0].conditions.some(c=>c.name==='Bon Mot'),false);

// Squawk! waits on a critically failed Bon Mot, then keeps the dice already rolled.
import {resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
const crowing=initialCombatantSnapshot([{...bonActor,sourceCharacterId:'sheet',playerAncestry:'Tengu',playerHeritage:'Other',feats:[...bonActor.feats!,{...socialFeat('Squawk!','Ancestry',1),slot:'Test'}]} as Combatant,bonTarget]);
const squawkEncounter={...bonGeometry.encounter,id:'enc'},squawkGeometry={...bonGeometry,encounter:squawkEncounter,strike:{...bonGeometry.strike,encounter:squawkEncounter}};
const outburst=dispatchCombatAction(crowing,bonMotRequest('bon-squawk',bonActor.id,bonTarget.id),0,squawkGeometry,{next:()=>0}),squawkPrompt=pendingCombatPrompt(outburst.snapshot)!;
assert.deepEqual(squawkPrompt.choices.map(c=>c.label),['Squawk! (reaction) — a failure instead of a critical failure']);
const noDice={next:()=>{throw Error('no new dice');}};
const [covered,exposed]=[squawkPrompt.choices[0].id,null].map(id=>resumeCombatAction(outburst.snapshot,combatPromptDecision(squawkPrompt,id),outburst.snapshot.revision,squawkGeometry,noDice).snapshot.state);
assert.deepEqual([covered,exposed].map(s=>[s[0].conditions.some(c=>c.name==='Bon Mot'),s[0].reactionAvailable,s[0].actionsRemaining]),[[false,false,2],[true,true,2]]);
assert.ok(covered[1].sourceScopedEffects?.length,'the witness is immune for a day');
assert.ok(!pendingCombatPrompt(dispatchCombatAction(crowing,bonMotRequest('bon-fine',bonActor.id,bonTarget.id),0,squawkGeometry,{next:()=>.45}).snapshot));

import {fascinatingPerformanceRequest} from '../src/lib/rules/integration/socialSkillActions';
const performer={...bonActor,skills:{performance:10},skillRanks:{performance:4},feats:[socialFeat('Fascinating Performance','Skill',1)]} as Combatant;
const observer={...bonTarget,id:'observer'};
const performanceStart=initialCombatantSnapshot([performer,bonTarget,observer]);
const perform=(snapshot:typeof performanceStart,die:number,ids=[bonTarget.id])=>dispatchCombatAction(snapshot,fascinatingPerformanceRequest('perform-'+die,performer.id,ids),snapshot.revision,bonGeometry,{next:()=>die});
const applause=perform(performanceStart,.99,[bonTarget.id,observer.id]);
assert.equal(applause.snapshot.state[0].actionsRemaining,2);
assert.ok(applause.snapshot.state.slice(1).every(c=>c.conditions.some(k=>k.name==='Fascinated'&&k.sourceId===performer.id)));
assert.equal(perform(performanceStart,.45).snapshot.state[1].conditions.some(k=>k.name==='Fascinated'),false);
const stronger=initialCombatantSnapshot([performer,{...bonTarget,level:3}]);
assert.equal(perform(stronger,.99).snapshot.state[1].conditions.some(k=>k.name==='Fascinated'),false);
const focused=initialCombatantSnapshot([{...performer,feats:[...performer.feats!,socialFeat('Focused Fascination','Class',1)]},bonTarget]);
assert.equal(perform(focused,.45).snapshot.state[1].conditions.some(k=>k.name==='Fascinated'),true);

// Shared roll and independent observer/history effects, through the real resolver.
import {createDiversionRequest,diversionAlertDC,distractingPerformanceRequest} from '../src/lib/rules/integration/createDiversion';
import {detectionFor} from '../src/lib/rules/combat/stealthDetection';
const trickster={...bonActor,skills:{deception:10},skillRanks:{deception:2},feats:[]} as Combatant;
const sharp={...bonTarget,id:'sharp',perception:15};
const uninvolved={...bonTarget,id:'uninvolved',perception:6};
const diversionStart=initialCombatantSnapshot([trickster,bonTarget,sharp,uninvolved]);
let draws=0;
const diverted=dispatchCombatAction(diversionStart,createDiversionRequest('diversion',trickster.id,[bonTarget.id,sharp.id]),0,bonGeometry,{next:()=>{draws++;return .45;}});
assert.equal(diverted.route.route,'resolver');
assert.equal(diverted.snapshot.state[0].actionsRemaining,2);
assert.equal(draws,1,'one roll shared by all observers');
const diversionChecks=diverted.snapshot.receipts[0].events.filter(e=>e.type==='check.after'&&e.data.kind==='skill');
assert.equal(diversionChecks.length,2);
assert.deepEqual(diversionChecks.map(e=>[e.data.total,e.data.dc]),[[20,16],[20,25]]);
assert.equal(detectionFor(diverted.snapshot.state[0].conditions,bonTarget.id),'hidden');
assert.equal(detectionFor(diverted.snapshot.state[0].conditions,sharp.id),'observed');
assert.equal(detectionFor(diverted.snapshot.state[0].conditions,uninvolved.id),'observed');
assert.equal(diverted.snapshot.state[0].conditions.find(c=>c.name==='Hidden')?.expiresAt,'end');
for(const target of diverted.snapshot.state.slice(1,3))assert.equal(target.conditions.find(c=>c.name==='Diversion Alert'&&c.vsId===trickster.id)?.durationRounds,10);
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trickster.id),20);
assert.equal(diversionAlertDC(diverted.snapshot.state[1],'another-actor'),16);
assert.equal(diverted.snapshot.state[3].conditions.some(c=>c.name==='Diversion Alert'),false);
const retry=dispatchCombatAction(diverted.snapshot,createDiversionRequest('diversion-retry',trickster.id,[bonTarget.id]),diverted.snapshot.revision,bonGeometry,{next:()=>.4});
assert.equal(retry.snapshot.state[0].actionsRemaining,1);
assert.equal(detectionFor(retry.snapshot.state[0].conditions,bonTarget.id),'observed');
const invalid=initialCombatantSnapshot([trickster,{...bonTarget,languages:['Elven']}]);
const rejected=dispatchCombatAction(invalid,createDiversionRequest('diversion-invalid',trickster.id,[bonTarget.id]),0,bonGeometry,{next:()=>{throw Error('invalid target must not roll');}});
assert.equal(rejected.snapshot.state[0].actionsRemaining,3);

// The same source-ranked previous-attempt modifier feeds ordinary Diversion
// and Crossbow Ace. Owning the source and qualifying rank are both required.
const confabulator={...trickster,level:2,skillRanks:{deception:4},feats:[socialFeat('Confabulator','Skill',2)]} as Combatant;
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trickster.id,confabulator),18);
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trickster.id,{...confabulator,level:7,skillRanks:{deception:6}}),17);
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trickster.id,{...confabulator,level:15,skillRanks:{deception:8}}),16);
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trickster.id,{...confabulator,feats:[]}),20);
const expertStart=initialCombatantSnapshot([confabulator,...diverted.snapshot.state.slice(1,2)]);
const expertAttempt=dispatchCombatAction(expertStart,createDiversionRequest('confabulator-retry',confabulator.id,[bonTarget.id]),0,bonGeometry,{next:()=>.4});
assert.equal(detectionFor(expertAttempt.snapshot.state[0].conditions,bonTarget.id),'hidden');
assert.equal(expertAttempt.snapshot.receipts[0].events.find(e=>e.type==='check.after')?.data.dc,18);

import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
const ordinaryHidden={name:'Hidden' as const,vsId:uninvolved.id};
const legacyStart=diverted.snapshot.state.map(c=>c.id===trickster.id?{...c,conditions:[...c.conditions,ordinaryHidden]}:c);
const legacyOrdinary=applyCombatActionDebit(legacyStart,planCombatActionDebit(legacyStart,trickster.id,1)!);
assert.equal(legacyOrdinary[0].actionsRemaining,1);
assert.equal(detectionFor(legacyOrdinary[0].conditions,bonTarget.id),'observed');
assert.equal(detectionFor(legacyOrdinary[0].conditions,uninvolved.id),'hidden');
const legacyStep=applyCombatActionDebit(legacyStart,planCombatActionDebit(legacyStart,trickster.id,1,0,'step')!);
assert.equal(detectionFor(legacyStep[0].conditions,bonTarget.id),'hidden');
const legacyHide=applyCombatActionDebit(legacyStart,planCombatActionDebit(legacyStart,trickster.id,1,0,'hide')!);
assert.equal(detectionFor(legacyHide[0].conditions,bonTarget.id),'hidden');

const lengthy={...trickster,feats:[socialFeat('Lengthy Diversion','Skill',1)]};
const extended=dispatchCombatAction(initialCombatantSnapshot([lengthy,bonTarget,sharp]),createDiversionRequest('lengthy',lengthy.id,[bonTarget.id,sharp.id]),0,bonGeometry,{next:()=>.99}).snapshot;
assert.equal(extended.state[0].conditions.find(c=>c.name==='Hidden'&&c.vsId===bonTarget.id)?.durationRounds,2);
assert.equal(extended.state[0].conditions.find(c=>c.name==='Hidden'&&c.vsId===sharp.id)?.durationRounds,2);
const extendedBreak=applyCombatActionDebit(extended.state,planCombatActionDebit(extended.state,lengthy.id,1)!);
assert.equal(detectionFor(extendedBreak[0].conditions,bonTarget.id),'observed');
const dancing={...performer,feats:[socialFeat('Distracting Performance','Skill',2)]};
const ally={...trickster,id:'ally',x:1,y:2};
const allyStart=initialCombatantSnapshot([dancing,ally,bonTarget,sharp]);
const allyRequest=distractingPerformanceRequest('distract-ally',dancing.id,ally.id,[bonTarget.id,sharp.id]);
const allyDone=dispatchCombatAction(allyStart,allyRequest,0,bonGeometry,{next:()=>.45}).snapshot;
assert.equal(allyDone.state[0].actionsRemaining,2);
assert.equal(allyDone.state[1].actionsRemaining,3);
assert.equal(detectionFor(allyDone.state[0].conditions,bonTarget.id),'observed');
assert.equal(detectionFor(allyDone.state[1].conditions,bonTarget.id),'hidden');
assert.equal(detectionFor(allyDone.state[1].conditions,sharp.id),'observed');
assert.equal(allyDone.state[1].conditions.find(c=>c.name==='Hidden')?.expiresOnId,ally.id);
assert.equal(allyDone.state[2].conditions.find(c=>c.name==='Diversion Alert')?.vsId,dancing.id);
const afterAllyAction=applyCombatActionDebit(allyDone.state,planCombatActionDebit(allyDone.state,ally.id,1)!);
assert.equal(detectionFor(afterAllyAction[1].conditions,bonTarget.id),'observed');
const noAlly=dispatchCombatAction(allyStart,distractingPerformanceRequest('invalid-recipient',dancing.id,bonTarget.id,[sharp.id]),0,bonGeometry,{next:()=>{throw Error('invalid recipient must not roll');}}).snapshot;
assert.equal(noAlly.state[0].actionsRemaining,3);

 // Staged mutagen choices must affect the actual opposed-check resolver, not
 // just the displayed modifier. This fixture does not bypass the drink gate.
import {prepareTemporaryMutagenGrant,effectiveCombatSkillRank} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {timedConsumableGrant} from '../src/lib/rules/integration/timedConsumableEffects';
import {fascinatingPerformanceLimit} from '../src/lib/rules/integration/socialSkillActions';
const silverDose={id:'social-silver-dose',name:'Silvertongue Mutagen (Lesser)',equipmentSourceId:'equipment:YwRAHWW8yUI07sy9',category:'elixir' as const,quantity:1,usedThisSession:0};
const silverActor:Combatant={...bonActor,sourceCharacterId:'silver-character',playerAttributes:{str:0,dex:0,con:0,int:3,wis:0,cha:3},skills:{diplomacy:7,arcana:7,performance:9},skillRanks:{diplomacy:2,arcana:2,performance:4}};
const silverGrant=prepareTemporaryMutagenGrant(silverDose,silverActor,'arcana')!;
assert.ok(silverGrant);
const silverEffect=timedConsumableGrant(silverDose,120,silverActor.id,silverGrant)!;
assert.ok(silverEffect);
const silverGeometry={...bonGeometry,strike:{...bonGeometry.strike,nowSeconds:120}};
const silverStart=initialCombatantSnapshot([{...silverActor,conditions:[silverEffect]},bonTarget]);
const silverBon=dispatchCombatAction(silverStart,bonMotRequest('silver-bon',silverActor.id,bonTarget.id),0,silverGeometry,{next:()=>0});
assert.equal(silverBon.snapshot.state[0].actionsRemaining,2);
const silverCheck=silverBon.snapshot.receipts[0].events.find(e=>e.type==='check.after');
assert.equal(silverCheck?.data.degree,'failure');
assert.equal(silverBon.snapshot.state[0].conditions.some(c=>c.name==='Bon Mot'),false);
const plainBon=dispatchCombatAction(initialCombatantSnapshot([silverActor,bonTarget]),bonMotRequest('plain-bon',silverActor.id,bonTarget.id),0,silverGeometry,{next:()=>0});
assert.equal(plainBon.snapshot.state[0].conditions.some(c=>c.name==='Bon Mot'),true);
const lostDiplomacy=timedConsumableGrant(silverDose,120,silverActor.id,prepareTemporaryMutagenGrant(silverDose,silverActor,'diplomacy'))!;
const untrainedSocial={...silverActor,conditions:[lostDiplomacy]};
assert.equal(effectiveCombatSkillRank(untrainedSocial,'diplomacy'),0);
const rankRejected=dispatchCombatAction(initialCombatantSnapshot([untrainedSocial,bonTarget]),bonMotRequest('silver-rank',silverActor.id,bonTarget.id),0,silverGeometry,{next:()=>{throw Error('Lost trained rank must not roll');}});
assert.equal(rankRejected.snapshot.state[0].actionsRemaining,3);
const lostPerformance=timedConsumableGrant(silverDose,120,silverActor.id,prepareTemporaryMutagenGrant(silverDose,silverActor,'performance'))!;
assert.equal(fascinatingPerformanceLimit({...silverActor,conditions:[lostPerformance]}),1);
assert.equal(fascinatingPerformanceLimit(silverActor),4);


// Deceptive Tactics uses Warfare Lore for the existing paid Diversion and
// Feint check; no new action, no broader Deception bonus, no fake rank.
import {resolveCombatSkillCheck,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {rollSpokenDiversion} from '../src/lib/rules/integration/createDiversion';
import {deceptiveTacticsFeatRank} from '../src/lib/rules/integration/commanderWarfareLore';
const tacticsFeat=socialFeat('Deceptive Tactics','Class',1);
assert.equal(tacticsFeat.publishedFeatSourceId,'feats:MuhskZsUcN6g8QK6');
const deceptive:Combatant={...trickster,className:'Commander',level:1,skills:{deception:1},skillRanks:{deception:0},lores:[{name:'Warfare Lore',modifier:7,profRank:2}],feats:[tacticsFeat,socialFeat('Lengthy Diversion','Feature',1)]};
const decNormal=resolveCombatSkillCheck(deceptive,'deception').total;
assert.equal(decNormal,1);
assert.equal(resolveCombatSkillCheck(deceptive,'deception',[],'rolled-skill','lie').total,decNormal);
assert.equal(resolveCombatSkillCheck(deceptive,'deception',[],'rolled-skill','feint').total,7);
assert.equal(resolveTargetedCombatSkillCheck({...deceptive,skillRanks:{deception:2}},'deception',bonTarget,'feint',[{source:'aid',type:'circumstance',value:2}]).total,9);
assert.equal(resolveCombatSkillCheck({...deceptive,skills:{deception:10},skillRanks:{deception:2}},'deception',[],'rolled-skill','feint').total,10);
assert.equal(resolveCombatSkillCheck({...deceptive,feats:[]},'deception',[],'rolled-skill','feint').total,1);
assert.equal(resolveCombatSkillCheck({...deceptive,className:'Fighter'},'deception',[],'rolled-skill','feint').total,1);
assert.equal(resolveCombatSkillCheck({...deceptive,lores:[]},'deception',[],'rolled-skill','feint').total,1);
assert.equal(deceptiveTacticsFeatRank(deceptive,'create-a-diversion',0),2);
assert.equal(deceptiveTacticsFeatRank(deceptive,'lie',0),0);
const decRoll=rollSpokenDiversion(deceptive,bonTarget,()=>10);
assert.ok(!decRoll.disrupted);assert.equal(decRoll.total,17);
let decDraws=0;
const decAction=dispatchCombatAction(initialCombatantSnapshot([deceptive,bonTarget,sharp]),createDiversionRequest('deceptive-tactics',deceptive.id,[bonTarget.id,sharp.id]),0,bonGeometry,{next:()=>{decDraws++;return .99;}}).snapshot;
assert.equal(decAction.receipts[0]?.status,'completed');
assert.equal(decDraws,1);
assert.equal(decAction.state[0].actionsRemaining,2);
assert.deepEqual(decAction.receipts[0].events.filter(e=>e.type==='check.after').map(e=>e.data.total),[27,27]);
assert.equal(decAction.state[0].conditions.find(c=>c.name==='Hidden'&&c.vsId===bonTarget.id)?.durationRounds,2);
assert.equal(decAction.state[0].skillRanks?.deception,0);

import {tacticalSkillTrainingAllows} from '../src/lib/rules/exploration/skillTrainingFeats';
import {checkFeatEligibility,contextFromCharacter} from '../src/lib/rulesFilter';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
assert.equal(tacticalSkillTrainingAllows(deceptive,'feint'),true);
assert.equal(tacticalSkillTrainingAllows({...deceptive,feats:[]},'feint'),false);
assert.equal(tacticalSkillTrainingAllows({...deceptive,lores:[]},'feint'),false);
assert.equal(resolveCombatSkillCheck({...deceptive,skills:{deception:10}},'deception',[],'rolled-skill','feint').total,7);
const commanderSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Commander',2),selectedFeats:['Deceptive Tactics']});
const eligibilitySheet={...commanderSheet,level:2,feats:[tacticsFeat],skills:{...commanderSheet.skills,deception:{profRank:0 as const,modifier:0}},lores:[{name:'Warfare Lore',profRank:4 as const,modifier:8}]};
const ctx=contextFromCharacter(eligibilitySheet);
const confab=lookupCompendiumFeat('Confabulator')!;
assert.equal(confab.sourceId,'feats:6Z4e3B9vePYpibcy');
assert.equal(ctx.skills.deception,0);
assert.equal(checkFeatEligibility(confab,ctx).status,'ok');
assert.equal(checkFeatEligibility(confab,contextFromCharacter({...eligibilitySheet,feats:[]})).status,'blocked');
assert.equal(checkFeatEligibility(lookupCompendiumFeat('Charming Liar')!,ctx).status,'blocked');
const trainedLore={...deceptive,level:2,lores:[{name:'Warfare Lore',profRank:4 as const,modifier:8}],feats:[...deceptive.feats!,socialFeat('Confabulator','Skill',2)]};
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trainedLore.id,trainedLore),18);
assert.equal(diversionAlertDC(diverted.snapshot.state[1],trainedLore.id,{...trainedLore,level:7,lores:[{name:'Warfare Lore',profRank:6,modifier:12}]}),18);

import {bestBamboozlingSkill} from '../src/lib/rules/integration/bardFeatures';
const bamboozlingBard:Combatant={...trickster,className:'Bard',playerSubclass:'Trickster Muse',level:1,skills:{deception:1,performance:10},skillRanks:{deception:0,performance:2},feats:[{...socialFeat('Bamboozling Performance','Class',1),publishedFeatSourceId:'feats:3z786H8IQzEqtSpq'}]};
assert.equal(bestBamboozlingSkill(bamboozlingBard,'feint','deception'),'performance');
assert.equal(tacticalSkillTrainingAllows(bamboozlingBard,'feint'),true);
assert.equal(bestBamboozlingSkill(bamboozlingBard,'lie','deception'),'deception');
assert.equal(bestBamboozlingSkill({...bamboozlingBard,feats:[]},'feint','deception'),'deception');
const bamboozled=dispatchCombatAction(initialCombatantSnapshot([bamboozlingBard,bonTarget]),createDiversionRequest('bamboozle',bamboozlingBard.id,[bonTarget.id]),0,bonGeometry,{next:()=>.45}).snapshot;
assert.equal(bamboozled.state[0].actionsRemaining,2);
assert.equal(bamboozled.receipts[0].events.find(e=>e.type==='check.after')?.data.skill,'performance');
assert.equal(bamboozled.state[1].conditions.find(c=>c.name==='Diversion Alert')?.applicationId,'bamboozling-performance');
const bamboozledRetry=dispatchCombatAction(bamboozled,createDiversionRequest('bamboozle-retry',bamboozlingBard.id,[bonTarget.id]),bamboozled.revision,bonGeometry,{next:()=>.45}).snapshot;
assert.equal(bamboozledRetry.receipts.at(-1)?.events.find(e=>e.type==='check.after')?.data.dc,18);
assert.equal(bamboozledRetry.state[0].actionsRemaining,1);

import {dirtyTrickRequest} from '../src/lib/rules/integration/socialSkillActions';
import {conditionInteractChoices,conditionInteractRequest} from '../src/lib/rules/integration/conditionInteractRecovery';
const trickActor={...bonActor,shieldHeld:false,shield:undefined,freeHands:2,skills:{thievery:10},skillRanks:{thievery:2},feats:[socialFeat('Dirty Trick','Skill',1)]} as Combatant;
const trickTarget={...bonTarget,shieldHeld:false,shield:undefined};
const trickStart=initialCombatantSnapshot([trickActor,trickTarget]);
const trick=(die:number,snapshot=trickStart)=>dispatchCombatAction(snapshot,dirtyTrickRequest('trick-'+die+'-'+snapshot.revision,trickActor.id,trickTarget.id),snapshot.revision,bonGeometry,{next:()=>die});
const tangled=trick(.45);
assert.equal(tangled.snapshot.state[0].actionsRemaining,2);
assert.equal(tangled.snapshot.state[0].attacksThisTurn,1);
assert.equal(tangled.snapshot.state[1].conditions.find(c=>c.name==='Clumsy')?.durationRounds,1);
const criticalTrick=trick(.99);
const persistentTrick=conditionInteractChoices(criticalTrick.snapshot.state[1]).find(c=>c.name==='Clumsy')!;
assert.ok(persistentTrick);
assert.equal(persistentTrick.durationRounds,undefined);
const undoTrick=dispatchCombatAction(criticalTrick.snapshot,conditionInteractRequest('undo-trick',trickTarget.id,persistentTrick.applicationId!),criticalTrick.snapshot.revision,{...bonGeometry,strike:{...bonGeometry.strike,turnOwnerId:trickTarget.id}},{next:()=>.99});
assert.equal(undoTrick.snapshot.state[1].conditions.some(c=>c.name==='Clumsy'),false);
assert.equal(undoTrick.snapshot.state[1].actionsRemaining,2);
const badTrick=trick(0);
assert.ok(badTrick.snapshot.state[0].conditions.some(c=>c.name==='Prone'&&c.durationRounds===undefined));
const repeatTrick=trick(.45,tangled.snapshot);
const check=repeatTrick.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.after'&&e.data.kind==='skill');
assert.equal(check?.data.total,15);
assert.equal(repeatTrick.snapshot.state[0].attacksThisTurn,2);
const noTrick=trick(.99,initialCombatantSnapshot([{...trickActor,feats:[]},trickTarget]));
assert.equal(noTrick.snapshot.state[0].actionsRemaining,3);

// Fighter feat extends the ordinary native Dirty Trick action, not a second
// attack or a free-hand exemption for any other maneuver.
{
 const feat=socialFeat('Cheaters Always Prosper','Class',4);
 const sword:Combatant['weapons'][number]={id:'trick-sword',name:'Longsword',group:'sword',weaponCategory:'martial',attackBonus:8,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',propertyRunes:[],handsRequired:1,attackHands:1,traits:[],isRanged:false,reachFt:5,reload:0};
 const fighter:Combatant={...trickActor,className:'Fighter',level:4,feats:[...trickActor.feats!,feat],
  weapons:[sword],heldWeaponHands:{[sword.id]:1},shieldHeld:true,shield:base.shield,freeHands:0};
 const native=(a:Combatant,die=.45)=>trick(die,initialCombatantSnapshot([a,trickTarget]));
 const result=native(fighter);
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Clumsy')?.durationRounds,1);
 assert.equal(result.snapshot.state[0].heldWeaponHands?.[sword.id],1);
 assert.equal(native({...fighter,feats:trickActor.feats}).snapshot.state[0].actionsRemaining,3);
 assert.equal(native({...fighter,className:'Rogue'}).snapshot.state[0].actionsRemaining,3);
 assert.equal(native({...fighter,level:3}).snapshot.state[0].actionsRemaining,3);
 assert.equal(native({...fighter,weapons:[{...sword,isRanged:true}]}).snapshot.state[0].actionsRemaining,3);
 const failed=native(fighter,0);
 assert.ok(failed.snapshot.state[0].conditions.some(c=>c.name==='Prone'));
 assert.equal(failed.snapshot.state[0].heldWeaponHands?.[sword.id],1);
}



// Native paid opposed checks carry the registered action and actual target
// traits into the existing worn-item and creature-context modifier stack.
import {projectWornSkillState as socialWornState} from '../src/lib/rules/imports/wornItemModifiers';
import {createStarterRoster as socialRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {creatureContextFeatBindings as socialCreatureSources} from '../src/lib/rules/combat/creatureContextClassFeats';
{
 const sheet=socialRoster(1)[0];
 const wear=(name:string,id:string)=>socialWornState({...sheet,equipment:[name],wornItemRules:[{sourceId:'equipment:'+id,invested:true}],passiveItemBase:'pathbuilder-skill-perception-v1'})!;
 const equippedBon={...bonActor,wornSkillState:wear('Silverspine Stud','l3oTBn5sVpkVhrWB')};
 const checkTotal=(state:Combatant[],request:ReturnType<typeof bonMotRequest>)=>{
  const result=dispatchCombatAction(initialCombatantSnapshot(state),request,0,bonGeometry,{next:()=>.45});
  assert.equal(result.snapshot.state[0].actionsRemaining,2);
  return result.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='skill')?.data.total;
 };
 assert.equal(checkTotal([equippedBon,bonTarget],bonMotRequest('worn-bon',bonActor.id,bonTarget.id)),22);
 assert.equal(checkTotal([bonActor,bonTarget],bonMotRequest('plain-worn-bon',bonActor.id,bonTarget.id)),20);
 const hat={...trickster,wornSkillState:wear("Illusionist's Hat",'27huDHK9waL4V3jA')};
 assert.equal(checkTotal([hat,bonTarget],createDiversionRequest('worn-diversion',hat.id,[bonTarget.id])),21);
 const garland={...trickster,wornSkillState:wear('Graverose Garland','FeTIulA91s33rExI')};
 const undead={...bonTarget,id:'undead-observer',traits:['undead']};
 const human={...sharp,traits:['human']};
 const result=dispatchCombatAction(initialCombatantSnapshot([garland,undead,human]),createDiversionRequest('target-scoped-diversion',garland.id,[undead.id,human.id]),0,bonGeometry,{next:()=>.45});
 assert.deepEqual(result.snapshot.receipts[0].events.filter(e=>e.type==='check.after'&&e.data.kind==='skill').map(e=>e.data.total),[21,20]);
 const sorc={...bonActor,className:'Sorcerer',playerSubclass:'Aberrant Bloodline',feats:[...bonActor.feats!,socialFeat('Entreat with Forebears','Class',2)]};
 assert.equal(checkTotal([sorc,{...bonTarget,traits:['aberration']}],bonMotRequest('forebear-bon',sorc.id,bonTarget.id)),21);
 assert.equal(checkTotal([sorc,{...bonTarget,traits:['human']}],bonMotRequest('ordinary-bon',sorc.id,bonTarget.id)),20);
 const feat=(row:{id:string;name:string;level:number})=>({...socialFeat(row.name,'Class',row.level),id:row.id,publishedFeatSourceId:row.id});
 const tracker={...bonTarget,side:'pc' as const,className:'Ranger',level:6,feats:[feat(socialCreatureSources.tracker),feat(socialCreatureSources.greenwatch)]};
 const fey={...trickster,traits:['fey'],side:'enemy' as const};
 const trackResult=dispatchCombatAction(initialCombatantSnapshot([fey,tracker]),createDiversionRequest('fey-diversion',fey.id,[tracker.id]),0,bonGeometry,{next:()=>.45});
 assert.equal(trackResult.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='skill')?.data.dc,18);
}


// A prepared ordinary skill Aid now enters the same paid Bon Mot check as
// familiar Aid. Its existing exact-task reward is subsequently available to
// the aider on their own turn, with Swordmaster's first-use improvement.
import {cooperationModifiers as aidCooperationModifiers} from '../src/lib/rules/imports/archetypeGrants';
{
 const root=socialFeat('Pathfinder Agent Dedication','Archetype',2);
 const deft=socialFeat('Deft Cooperation','Archetype',4);
 const sword=socialFeat('Swordmaster Dedication','Archetype',6);
 const aider={...bonActor,id:'cooperating-aider',level:6,skills:{diplomacy:14},skillRanks:{diplomacy:4 as const},
  feats:[...bonActor.feats!,root,deft,sword],preparedAidForId:bonActor.id,reactionAvailable:true};
 const start=initialCombatantSnapshot([bonActor,bonTarget,aider]);
 let draws=0;
 const helped=dispatchCombatAction(start,bonMotRequest('prepared-bon',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>{draws++;return .99;}});
 assert.equal(helped.route.route,'resolver');
 assert.equal(draws,2);
 assert.equal(helped.snapshot.state[2].reactionAvailable,false);
 assert.equal(helped.snapshot.state[2].preparedAidForId,undefined);
 const reward=helped.snapshot.state[2].conditions.find(c=>c.name==='Deft Cooperation')!;
 assert.equal(reward.vsId,bonTarget.id);
 assert.deepEqual(reward.cooperationTask,{action:'feat:bon-mot',skill:'diplomacy',waiting:true});
 assert.equal(reward.cooperationCritical,true);
 assert.equal(aidCooperationModifiers(helped.snapshot.state[2],bonTarget.id,'feat:bon-mot','diplomacy').length,0);
 // The existing start-turn boundary activates this task; isolate the check
 // settlement here without reconstructing a full initiative round.
 const ready={...helped.snapshot.state[2],conditions:helped.snapshot.state[2].conditions.map(c=>c===reward?{...c,cooperationTask:{...reward.cooperationTask!,waiting:false}}:c)};
 const geometry={...bonGeometry,strike:{...bonGeometry.strike,turnOwnerId:ready.id}};
 const attempt=(actor:Combatant,foe:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([actor,foe]),bonMotRequest('cooperation-bon',actor.id,foe.id),0,geometry,{next:()=>.45});
 const total=(r:ReturnType<typeof attempt>)=>Number(r.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='skill')?.data.total);
 const ordinary=attempt({...ready,conditions:[]},bonTarget),matching=attempt(ready,bonTarget);
 assert.equal(total(matching),total(ordinary)+2);
 assert.equal(aidCooperationModifiers(matching.snapshot.state[0],bonTarget.id,'feat:bon-mot','diplomacy')[0]?.value,1);
 const other={...bonTarget,id:'unrelated'};
 assert.equal(total(attempt(ready,other)),total(attempt({...ready,conditions:[]},other)));
 assert.equal(aidCooperationModifiers(attempt(ready,other).snapshot.state[0],bonTarget.id,'feat:bon-mot','diplomacy')[0]?.value,2);
}


import {noCauseForAlarmRequest,noCauseForAlarmTargets} from '../src/lib/rules/integration/socialSkillActions';
import {ALARM_IMMUNITY,sourceImmunityBlocks} from '../src/lib/rules/integration/combatSourceImmunity';
{
 const calmingActor:Combatant={...bonActor,feats:[socialFeat('No Cause for Alarm','Skill',1)],conditions:[]};
 const frightened:Combatant={...bonTarget,conditions:[{name:'Frightened',value:3}]};
 const distant={...frightened,id:'far',x:7,y:7};
 const nearby={...frightened,id:'nearby-ally',side:'pc' as const,x:1,y:2};
 const encounter={...bonGeometry.encounter,id:'alarm-fixture',ambientLight:'bright' as const};
 const g={...bonGeometry,encounter,strike:{...bonGeometry.strike,encounter,nowSeconds:100}};
 const state=initialCombatantSnapshot([calmingActor,frightened,nearby,distant]);
 const ids=noCauseForAlarmTargets(state.state,calmingActor,g.strike);
 assert.deepEqual(ids,[frightened.id,nearby.id]);
 let draws=0;
 const outcome=dispatchCombatAction(state,noCauseForAlarmRequest('alarm',calmingActor.id,ids),0,g,{next:()=>{draws++;return .45;}});
 assert.equal(outcome.route.route,'resolver');
 if(outcome.route.route==='resolver')assert.equal(outcome.route.result.status,'completed',JSON.stringify(outcome.route.result));
 assert.equal(draws,1);
 assert.equal(outcome.snapshot.state[0].actionsRemaining,0);
 assert.equal(outcome.snapshot.state[1].conditions.find(c=>c.name==='Frightened')?.value,2);
 assert.equal(outcome.snapshot.state[2].conditions.find(c=>c.name==='Frightened')?.value,2);
 assert.equal(outcome.snapshot.state[3].conditions.find(c=>c.name==='Frightened')?.value,3);
 assert.equal(sourceImmunityBlocks(outcome.snapshot.state[1],ALARM_IMMUNITY,'different-caster',{encounterId:encounter.id,nowSeconds:101}),true);
 assert.equal(sourceImmunityBlocks(outcome.snapshot.state[1],ALARM_IMMUNITY,'different-caster',{encounterId:encounter.id,nowSeconds:3700}),false);
 const critical=dispatchCombatAction(state,noCauseForAlarmRequest('alarm-critical',calmingActor.id,ids),0,g,{next:()=>.99});
 assert.equal(critical.snapshot.state[1].conditions.find(c=>c.name==='Frightened')?.value,1);
 const partial=dispatchCombatAction(state,noCauseForAlarmRequest('alarm-partial',calmingActor.id,[frightened.id]),0,g,{next:()=>{throw Error('Incomplete cohort must not roll');}});
 assert.equal(partial.snapshot.state[0].actionsRemaining,3);
}

import {feintRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
{
 const shield={name:'Glamorous Buckler',equipmentSourceId:'equipment:IxuDS3POB6EH8TVN',acBonus:1,hardness:3,maxHp:6,currentHp:6};
 const actor={...bonActor,shield,shieldHeld:true,conditions:[{name:'Shield Raised' as const}],skills:{deception:12},skillRanks:{deception:2 as const},feats:[],heroPoints:0,daily:{}};
 const enemy={...bonTarget,reactionAvailable:false,traits:[]};
 const g={...bonGeometry,strike:{...bonGeometry.strike,turnOwnerId:actor.id}};
 const ordinary=dispatchCombatAction(initialCombatantSnapshot([actor,enemy]),feintRequest('ordinary-feint',actor.id,enemy.id),0,g,{next:()=>.5});
 assert.equal(ordinary.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'),false);
 assert.deepEqual(ordinary.snapshot.state[0].daily,actor.daily);
 const activate={raisedItemActivation:true} as const;
 const hit=dispatchCombatAction(initialCombatantSnapshot([actor,enemy]),feintRequest('dazzling',actor.id,enemy.id,activate),0,g,{next:()=>.5});
 assert.ok(hit.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'));
 assert.equal(hit.snapshot.state[0].actionsRemaining,2);
 const repeat={...hit.snapshot.state[0],actionsRemaining:3};
 const again=dispatchCombatAction(initialCombatantSnapshot([repeat,enemy]),feintRequest('spent-dazzle',actor.id,enemy.id,activate),0,g,{next:()=>.5});
 assert.equal(again.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'),false);
 assert.equal(again.snapshot.state[0].actionsRemaining,3);
 const unraised=dispatchCombatAction(initialCombatantSnapshot([{...actor,conditions:[]},enemy]),feintRequest('unraised',actor.id,enemy.id,activate),0,g,{next:()=>.5});
 assert.equal(unraised.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'),false);
 assert.equal(unraised.snapshot.state[0].actionsRemaining,3);
 const failed=dispatchCombatAction(initialCombatantSnapshot([actor,enemy]),feintRequest('failed-dazzle',actor.id,enemy.id,activate),0,g,{next:()=>0});
 assert.equal(failed.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'),false);
 assert.ok(Object.keys(failed.snapshot.state[0].daily?.actionReadyAt??{}).length);
}

import {disturbingKnowledgeRequest} from '../src/lib/rules/integration/socialSkillActions';
{
 const occultist={...bonActor,level:7,skills:{occultism:10},skillRanks:{occultism:6},feats:[socialFeat('Disturbing Knowledge','Skill',7)]} as Combatant;
 const foe={...bonTarget,languages:['Elven']},second={...foe,id:'other-foe',x:3};
 const encounter={...bonGeometry.encounter,id:'disturbing-encounter'},g={...bonGeometry,encounter,strike:{...bonGeometry.strike,encounter,nowSeconds:100}};
 const run=(a:Combatant,targets:Combatant[],ids:string[],die:number)=>dispatchCombatAction(initialCombatantSnapshot([a,...targets]),disturbingKnowledgeRequest('unsettle-'+die,a.id,ids),0,g,{next:()=>die}).snapshot;
 const success=run(occultist,[foe],[foe.id],.45);
 assert.equal(success.state[0].actionsRemaining,1);
 assert.equal(success.state[1].conditions.find(c=>c.name==='Frightened')?.value,1);
 assert.ok(!success.state[1].conditions.some(c=>c.name==='Confused'));
 assert.ok(success.state[1].sourceScopedEffects?.some(c=>c.sourceId==='feats:hkSuxXOc9qBleJbd'));
 const critical=run(occultist,[foe],[foe.id],.99);
 assert.equal(critical.state[1].conditions.find(c=>c.name==='Confused')?.durationRounds,1);
 const failed=run(occultist,[foe],[foe.id],0);
 assert.equal(failed.state[0].conditions.find(c=>c.name==='Frightened')?.value,1);
 assert.equal(run(occultist,[foe,second],[foe.id,second.id],.99).state[0].actionsRemaining,3);
 assert.equal(run({...occultist,feats:[]},[foe],[foe.id],.99).state[0].actionsRemaining,3);
 assert.equal(run(occultist,[success.state[1]],[foe.id],.99).state[0].actionsRemaining,3);
 const legend=run({...occultist,level:15,skillRanks:{occultism:8}},[foe,second],[foe.id,second.id],.99);
 assert.equal(legend.state[0].actionsRemaining,1);
 assert.ok(legend.state.slice(1).every(c=>c.conditions.some(k=>k.name==='Confused')));
}
