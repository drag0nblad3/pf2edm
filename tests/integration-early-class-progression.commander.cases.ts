import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {BANNER_ITEM_ID,WORN_BANNER_OPTION,commanderTacticChoices,defaultCommanderTacticIds,selectedCommanderFolio,commanderSquadmates,toggleCommanderSquadmate,hasWornCommanderBanner} from '../src/lib/commanderTactics';
import {ensureDailyResources} from '../src/lib/dailyResources';
import {encounterPartyDailyResources,encounterPlayerSpecials} from '../src/lib/rules/combat/encounterPartyFacts';

const ids=defaultCommanderTacticIds(1);
const alternative=commanderTacticChoices(1).find(c=>!ids.includes(c.id))!;
assert.ok(alternative);
const selected=[alternative.id,...ids.slice(1)];
assert.equal(selectedCommanderFolio(1,[ids[0],...ids.slice(0,4)]),undefined);
assert.equal(selectedCommanderFolio(1,[defaultCommanderTacticIds(7)[5],...ids.slice(1)]),undefined);
const selectedRecords=selectedCommanderFolio(1,selected)!;
assert.equal(selectedRecords.length,5);
const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Commander',1),taggedClassChoices:defaultTaggedClassChoices('Commander',1).map((choice,i)=>({...choice,value:selectedRecords[i].name})),attachCompanion:false});
assert.ok(pc.feats.some(f=>f.publishedFeatSourceId===alternative.id));
assert.ok(!pc.feats.some(f=>f.publishedFeatSourceId===ids[0]));
assert.equal(pc.daily?.folio?.length,5);
assert.equal(pc.daily?.preparedTactics?.length,3);
const d=ensureDailyResources({...pc,daily:{...pc.daily,folio:['Unowned'],preparedTactics:['Unowned',alternative.name,alternative.name]}});
assert.equal(d.folio?.length,5);
assert.deepEqual(d.preparedTactics,[alternative.name]);
assert.ok(hasWornCommanderBanner(pc));
assert.ok(encounterPlayerSpecials(pc).includes(WORN_BANNER_OPTION));
const stowed={...pc,inventory:pc.inventory?.map(i=>i.id===BANNER_ITEM_ID?{...i,carryState:'stowed' as const}:i)};
assert.ok(!hasWornCommanderBanner(stowed));
assert.ok(!encounterPlayerSpecials({...stowed,specials:[...(stowed.specials??[]),WORN_BANNER_OPTION]}).includes(WORN_BANNER_OPTION));
const party=[pc,...Array.from({length:10},(_,i)=>({...pc,id:'squad-'+i}))];
const limit=Math.max(0,2+pc.attributes.int);
assert.equal(commanderSquadmates(pc,party,d).length,Math.min(limit,10));
const explicit={...d,squadmateIds:[pc.id,'squad-1','squad-1','not-in-party']};
assert.deepEqual(commanderSquadmates(pc,party,explicit),['squad-1']);
const toggled=toggleCommanderSquadmate(pc,party,explicit,'squad-1');
assert.deepEqual(toggled.squadmateIds,[]);
assert.deepEqual(encounterPartyDailyResources({...pc,daily:toggled},party).daily?.squadmateIds,[]);
console.log('Commander source-owned folio, preparation, banner and squad selection regression passed.');


import type {Combatant} from '../src/types/pf2e';
import {defaultTaggedClassChoices} from '../src/lib/taggedClassChoices';
import {projectCommanderBanner} from '../src/lib/rules/integration/commanderBanner';
import {commanderTacticRequest,commanderTacticIssue,commanderPrepared,NAVAL_TRAINING,MOUNTAINEERING_TRAINING} from '../src/lib/rules/integration/commanderTactics';
import {commanderTrainingSpeed,commanderTrainingCheckpointIssue} from '../src/lib/rules/integration/commanderTacticAuthority';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Both training tactics are source-acquired, paid once by the Commander,
// require consenting squadmates, and expire on the commander's next end.
{
 const draft=createRecommendedDraft('Commander',1);
 const choices=defaultTaggedClassChoices('Commander',1);
 const names=['Naval Training','Mountaineering Training','Gather to Me!','Shields Up!','Strike Hard!'];
 draft.taggedClassChoices=choices.map((choice,i)=>({...choice,value:names[i]}));
 const sheet=buildCharacterSheetFromDraft(draft);
 const commander:Combatant={...hero,className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),daily:{...sheet.daily,preparedTactics:names.slice(0,3),commanderSquadmateIds:['ally-character']}};
 const ally:Combatant={...hero,id:'trained-ally',sourceCharacterId:'ally-character',x:0,y:1};
 const stranger:Combatant={...ally,id:'stranger',sourceCharacterId:'stranger-character',x:0,y:2};
 const encounter={...geometry.encounter,id:'commander-training'};
 const g={...geometry,encounter,strike:{...geometry.strike,encounter}};
 assert.ok(commanderPrepared(commander,NAVAL_TRAINING));
 assert.ok(commanderPrepared(commander,MOUNTAINEERING_TRAINING));
 let snapshot=initialCombatantSnapshot([commander,ally,stranger,{...enemy,x:7,y:7}]);
 for(const actionId of [NAVAL_TRAINING,MOUNTAINEERING_TRAINING]){
  const selection={commanderId:commander.id,actionId,bannerConfirmed:true,recipients:[{recipientId:commander.id},{recipientId:ally.id}]};
  assert.equal(commanderTacticIssue(snapshot.state,selection,g.strike),undefined);
  assert.ok(commanderTacticIssue(snapshot.state,{...selection,recipients:[...selection.recipients,{recipientId:stranger.id}]},g.strike));
  const req=commanderTacticRequest('train:'+actionId,selection);
  const out=dispatchCombatAction(snapshot,req,snapshot.revision,g,{next:()=>{throw Error('Training does not roll');}});
  assert.equal(out.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(out.route));
  snapshot=out.snapshot;
  assert.equal(commanderTrainingSpeed(snapshot.state[0],actionId),20);
  assert.equal(commanderTrainingSpeed(snapshot.state[1],actionId),20);
  assert.equal(commanderTrainingSpeed(snapshot.state[2],actionId),undefined);
  assert.equal(commanderTrainingCheckpointIssue(snapshot.state,snapshot.state[1]),undefined);
 }
 assert.equal(snapshot.state[0].actionsRemaining,1);
 assert.equal(snapshot.state[1].actionsRemaining,3);
 assert.equal(snapshot.state[1].reactionAvailable,true);
 assert.equal(reviewedSwimSpeed(snapshot.state[1]),20);
 assert.equal(movementAllowanceFt(snapshot.state[1],snapshot.state,'climb'),20);
 const end=(actor:Combatant)=>advanceCombatOwnedEffects(actor,{kind:'turn',actorId:commander.id,boundary:'end'});
 const afterEnd=end(snapshot.state[1]);
 assert.equal(reviewedSwimSpeed(afterEnd),20);
 assert.equal(reviewedSwimSpeed(end(afterEnd)),undefined);
 assert.equal(commanderTrainingSpeed(end(afterEnd),MOUNTAINEERING_TRAINING),undefined);
 assert.ok(commanderTrainingCheckpointIssue([ {...snapshot.state[0],feats:[]},...snapshot.state.slice(1)],snapshot.state[1]));
}


import {COORDINATING_MANEUVERS} from '../src/lib/rules/integration/commanderTactics';
import {COMMANDER_BANNER_ITEM} from '../src/lib/rules/integration/commanderBanner';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';

{
 const draft=createRecommendedDraft('Commander',1);
 const names=['Coordinating Maneuvers','Gather to Me!','Shields Up!','Strike Hard!','Reload!'];
 draft.taggedClassChoices=defaultTaggedClassChoices('Commander',1).map((c,i)=>({...c,value:names[i]}));
 const pc=buildCharacterSheetFromDraft(draft);
 const held={...pc,inventory:pc.inventory?.map(i=>i.id===COMMANDER_BANNER_ITEM?{...i,carryState:'held' as const}:i)};
 const commander:Combatant={...hero,className:'Commander',feats:pc.feats,commanderBanner:projectCommanderBanner(held),carriedItems:ordinaryCombatItems(held),heldItemHands:{[COMMANDER_BANNER_ITEM]:1},daily:{...pc.daily,preparedTactics:names.slice(0,3),commanderSquadmateIds:['ally']}};
 const ally:Combatant={...hero,id:'ally',sourceCharacterId:'ally',x:0,y:1,actionsRemaining:0,reactionAvailable:false};
 const encounter={...geometry.encounter,id:'coordinating-maneuvers'};
 const g={...geometry,encounter,strike:{...geometry.strike,encounter}};
 const state=[commander,ally,{...enemy,x:7,y:7}];
 const selection={commanderId:commander.id,actionId:COORDINATING_MANEUVERS,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:1,y:1}]};
 assert.equal(commanderTacticIssue(state,selection,g.strike),undefined);
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('coordinating-step',selection),0,g,{next:()=>0.5}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[1].x,1);
 assert.equal(result.state[1].actionsRemaining,0);
 assert.equal(result.state[1].reactionAvailable,false);
 assert.ok(commanderTacticIssue(state,{...selection,recipients:[{...selection.recipients[0],drilled:true}]},g.strike));
 assert.ok(commanderTacticIssue(state,{...selection,recipients:[...selection.recipients,{recipientId:commander.id,x:1,y:0}]},g.strike));
}


import {PASSAGE_OF_LINES,projectAdjacentSwap} from '../src/lib/rules/integration/commanderTactics';
{
 const draft=createRecommendedDraft('Commander',1),names=['Passage of Lines','Gather to Me!','Shields Up!','Strike Hard!','Reload!'];
 draft.taggedClassChoices=defaultTaggedClassChoices('Commander',1).map((c,i)=>({...c,value:names[i]}));
 const pc=buildCharacterSheetFromDraft(draft);
 const commander:Combatant={...hero,className:'Commander',feats:pc.feats,commanderBanner:projectCommanderBanner(pc),daily:{...pc.daily,preparedTactics:names.slice(0,3),commanderSquadmateIds:['first']}};
 const first:Combatant={...hero,id:'first',sourceCharacterId:'first',x:0,y:1,conditions:[{name:'Prone'},{name:'Taking Cover'}]};
 const second:Combatant={...hero,id:'second',sourceCharacterId:'second',x:1,y:1};
 const encounter={...geometry.encounter,id:'passage-of-lines'},g={...geometry,encounter,strike:{...geometry.strike,encounter}};
 const state=[commander,first,second,{...enemy,x:7,y:7}];
 const selection={commanderId:commander.id,actionId:PASSAGE_OF_LINES,bannerConfirmed:true,recipients:[{recipientId:first.id,swapWithId:second.id}]};
 assert.equal(commanderTacticIssue(state,selection,g.strike),undefined);
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('swap-allies',selection),0,g,{next:()=>0.5}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[1].x,1);assert.equal(result.state[2].x,0);
 assert.equal(result.state[1].actionsRemaining,3);assert.equal(result.state[2].reactionAvailable,true);
 assert.ok(result.state[1].conditions.some(c=>c.name==='Prone'));
 assert.ok(!result.state[1].conditions.some(c=>c.name==='Taking Cover'));
 assert.equal(projectAdjacentSwap([commander,{...first,conditions:[{name:'Immobilized'}]},second],first.id,second.id,g.strike),undefined);
 assert.ok(commanderTacticIssue(state,{...selection,recipients:[{recipientId:second.id,swapWithId:first.id}]},g.strike));
 assert.ok(commanderTacticIssue(state,{...selection,recipients:[...selection.recipients,{recipientId:commander.id,swapWithId:first.id}]},g.strike));
}

// Prepared tactic special permissions are independent of activation, and
// use the actual acquired Warfare Lore instead of granting a bonus.
import {preparedCommanderLoreSource,SHADOWS_IN_MOONLIGHT} from '../src/lib/rules/integration/commanderTacticAuthority';
import {bestCommanderWarfareCheck} from '../src/lib/rules/integration/commanderWarfareLore';
import {resolveExplorationCheck} from '../src/lib/campaignExploration';
import type {ExplorationHotspot} from '../src/types/pf2e';
import {resolveCombatHide} from '../src/lib/rules/integration/combatHide';
{
 const draft=createRecommendedDraft('Commander',1);
 const names=['Naval Training','Mountaineering Training','Shadows in the Moonlight','Shields Up!','Strike Hard!'];
 draft.taggedClassChoices=defaultTaggedClassChoices('Commander',1).map((choice,i)=>({...choice,value:names[i]}));
 const sheet=buildCharacterSheetFromDraft(draft);
 const prepared={...sheet,daily:{...sheet.daily,preparedTactics:names.slice(0,3)},lores:[{name:'Warfare Lore',modifier:12,profRank:2 as const}],skills:{...sheet.skills,athletics:{modifier:2,profRank:0 as const}}};
 const actor:Combatant={...hero,className:'Commander',feats:prepared.feats,daily:prepared.daily,lores:prepared.lores,skills:{...hero.skills,athletics:2,stealth:2},conditions:[],playerAttributes:prepared.attributes};
 assert.equal(preparedCommanderLoreSource(actor,'climb'),MOUNTAINEERING_TRAINING);
 assert.equal(preparedCommanderLoreSource(actor,'swim'),NAVAL_TRAINING);
 assert.equal(preparedCommanderLoreSource(actor,'hide'),SHADOWS_IN_MOONLIGHT);
 assert.equal(preparedCommanderLoreSource(actor,'sneak'),SHADOWS_IN_MOONLIGHT);
 assert.equal(preparedCommanderLoreSource(actor,'trip'),undefined);
 assert.deepEqual(bestCommanderWarfareCheck(actor,'climb',{skill:'athletics',total:2}),{skill:'Warfare Lore',total:12});
 assert.deepEqual(bestCommanderWarfareCheck(actor,'climb',{skill:'athletics',total:20}),{skill:'athletics',total:20});
 assert.deepEqual(bestCommanderWarfareCheck({...actor,feats:[]},'climb',{skill:'athletics',total:2}),{skill:'athletics',total:2});
 assert.deepEqual(bestCommanderWarfareCheck({...actor,daily:{...actor.daily,preparedTactics:[]}},'climb',{skill:'athletics',total:2}),{skill:'athletics',total:2});
 assert.equal(bestCommanderWarfareCheck(actor,'hide',{skill:'stealth',total:2},[{source:'cover',type:'circumstance',value:2}]).total,14);
 const hidden=resolveCombatHide([actor,enemy],actor,()=>({cover:2,concealed:false}),10);
 assert.equal(hidden.checks[0]?.modifier,14);
 const hotspot:ExplorationHotspot={id:'commander-climb',label:'Climb wall',description:'A rough wall',skill:'athletics',checkAction:'climb',dc:15,outcomes:{success:'Climbed',failure:'Blocked'}};
 assert.equal(resolveExplorationCheck(hotspot,[prepared],'auto')?.label,'Warfare Lore');
 assert.notEqual(resolveExplorationCheck(hotspot,[{...prepared,daily:{...prepared.daily,preparedTactics:[]}}],'auto')?.label,'Warfare Lore');
}


// Officer's Medical Training changes the rolled ability, not rank or Assurance.
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {challengeModifier} from '../src/lib/campaigns/challengeChecks';
import {combatToolkitCheck} from '../src/lib/rules/integration/combatToolkits';
import {assuranceResult} from '../src/lib/rules/exploration/medicineFeats';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
{
 const acquired=buildCharacterSheetFromDraft({...createRecommendedDraft('Commander',1),selectedFeats:["Officer's Medical Training"]});
 assert.ok(acquired.feats.some(f=>f.publishedFeatSourceId==='feats:YgVl3kHqhavaqcEw'));
 assert.equal(acquired.skills.medicine.profRank,2);
 assert.ok(acquired.feats.some(f=>f.publishedFeatSourceId==='feats:wYerMk6F1RZb0Fwt'&&f.combatActionKey==='battle_medicine'));
 const sheet={...acquired,attributes:{...acquired.attributes,int:4,wis:1},skills:{...acquired.skills,medicine:{profRank:2 as const,modifier:4}},persistentConditions:[],passiveItemBase:undefined};
 const plain={...sheet,feats:sheet.feats.filter(f=>f.publishedFeatSourceId!=='feats:YgVl3kHqhavaqcEw')};
 assert.equal(challengeModifier(sheet,'medicine'),challengeModifier(plain,'medicine')+3);
 assert.equal(challengeModifier({...sheet,attributes:{...sheet.attributes,int:0}},'medicine'),challengeModifier(plain,'medicine'));
 assert.equal(challengeModifier({...sheet,skills:{...sheet.skills,medicine:{profRank:2,modifier:7}}},'medicine'),challengeModifier(plain,'medicine')+3);
 const actor:Combatant={...hero,side:'pc',className:'Commander',level:1,conditions:[],feats:sheet.feats,playerAttributes:sheet.attributes,skills:{medicine:4},skillRanks:{medicine:2},wornSkillState:undefined,masterCombatantId:undefined};
 const ordinary={...actor,feats:plain.feats};
 assert.equal(resolveCombatSkillCheck(actor,'medicine').total,resolveCombatSkillCheck(ordinary,'medicine').total+3);
 const kit={kind:'healing' as const,sourceId:'equipment:SGkOHFyBbzWdBk8D',bonus:1,worn:true,nativeBaseVerified:true};
 assert.equal(combatToolkitCheck(actor,'medicine',kit),resolveCombatSkillCheck(ordinary,'medicine').total+4);
 assert.equal(resolveCombatSkillCheck({...actor,className:'Fighter'},'medicine').total,resolveCombatSkillCheck(ordinary,'medicine').total);
 const assured={...actor,feats:[...(actor.feats??[]),classifyImportedFeat('Assurance (Medicine)','Skill',1)]};
 assert.equal(assuranceResult(assured,'medicine',1,2),13);
}

// Warfare Expertise extends actual acquired Lore, not the creature taxonomy.
import {getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge} from '../src/lib/rules/combat/recallKnowledge';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',3));
 const source='class-features:WXATTZWhe3QpyrYR';
 assert.ok(sheet.feats.some(f=>f.publishedFeatSourceId===source));
 const actor:Combatant={...hero,className:'Commander',level:3,feats:sheet.feats,lores:[{name:'Warfare Lore',modifier:12,profRank:4}],conditions:[],skills:Object.fromEntries(Object.entries(sheet.skills).map(([skill,row])=>[skill,row.modifier])),skillRanks:Object.fromEntries(Object.entries(sheet.skills).map(([skill,row])=>[skill,row.profRank]))};
 const target:Combatant={...enemy,traits:['animal'],recallLoreSubjects:undefined,recallKnowledgeDC:16,saves:{fortitude:8,reflex:6,will:3}};
 const option=getRecallSkillOptions(actor,target).find(o=>o.id==='lore:Warfare Lore');
 assert.ok(option);
 assert.equal(option.dcAdjustment,0);
 assert.deepEqual(option.allowedQuestions,['lowest_save','special_abilities','attacks_tactics']);
 assert.ok(!getRecallSkillOptions({...actor,level:2},target).some(o=>o.id===option.id));
 assert.ok(!getRecallSkillOptions({...actor,feats:[]},target).some(o=>o.id===option.id));
 const random={roll:()=>{throw Error('Invalid scoped question must not roll');},next:()=>0.5,factId:(i:number)=>'warfare-'+i};
 const rejected=resolveOrganizedPlayRecallKnowledge(actor,target,'weaknesses',null,option,false,random);
 assert.equal(rejected.entriesAdded.length,0);
 assert.equal(rejected.settledDegree,undefined);
 const critical=resolveOrganizedPlayRecallKnowledge(actor,target,'lowest_save','weaknesses',option,false,{...random,roll:()=>20});
 assert.equal(critical.settledDegree,'criticalSuccess');
 assert.equal(critical.entriesAdded.length,2);
 assert.ok(critical.entriesAdded.every(e=>option.allowedQuestions!.includes(e.question)));
}

import {warfareExpertiseInitiativeBase} from '../src/lib/rules/integration/commanderWarfareLore';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',3));
 const actor:Combatant={...hero,className:'Commander',level:3,feats:sheet.feats,lores:[{name:'Warfare Lore',modifier:12,profRank:4}],conditions:[]};
 const foe={...enemy,conditions:[]};
 const base=(a:Combatant,targets:Combatant[])=>warfareExpertiseInitiativeBase(a,[a,...targets],geometry.encounter,geometry.tileMap,[]);
 assert.equal(base(actor,[foe]),12);
 assert.equal(base(actor,[]),undefined);
 assert.equal(base({...actor,feats:[]},[foe]),undefined);
 assert.equal(base({...actor,level:2},[foe]),undefined);
 assert.equal(base({...actor,conditions:[{name:'Blinded'}]},[foe]),undefined);
 assert.equal(base(actor,[{...foe,defeated:true}]),undefined);
 assert.equal(base(actor,[{...foe,conditions:[{name:'Concealed'}]}]),12);
}


// Warfare initiative keeps the original die and base; acquired Lore gear
// enters the initiative stack as an item candidate rather than a second base.
import {warfareExpertiseInitiativeStatistic} from '../src/lib/rules/integration/commanderWarfareLore';
import {resolveInitiativeModifier} from '../src/lib/rules/imports/runtimeModifiers';
import {lookupEquipment as initiativeLoreEquipment} from '../src/lib/equipmentCompendium';
import type {InventoryItemEntry} from '../src/types/pf2e';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',3));
 const source=initiativeLoreEquipment('equipment:SoafdwQVWhs26qsk')!;
 assert.ok(source);
 const row:InventoryItemEntry={id:'initiative-lore-item',name:source.n,category:'worn',quantity:1,carryState:'worn',invested:true,equipmentSourceId:source.id};
 const pc={...sheet,inventory:[...(sheet.inventory??[]),row]};
 const lore={name:'Warfare Lore',modifier:sheet.attributes.int+3+4,profRank:4 as const};
 const actor:Combatant={...hero,sourceCharacterId:pc.id,className:'Commander',level:3,feats:sheet.feats,playerAttributes:sheet.attributes,lores:[lore],conditions:[],carriedItems:ordinaryCombatItems(pc)};
 const foe={...enemy,conditions:[]};
 const stat=(a:Combatant,targets:Combatant[]=[foe])=>warfareExpertiseInitiativeStatistic(a,[a,...targets],geometry.encounter,geometry.tileMap,[]);
 const result=stat(actor)!;
 assert.equal(result.base,lore.modifier);
 assert.equal(result.modifiers.find(m=>m.source===source.id+':lore')?.value,1);
 const plain=stat({...actor,carriedItems:ordinaryCombatItems({...pc,inventory:(pc.inventory??[]).filter(i=>i.id!==row.id)})})!;
 const roll=(base:number,modifiers:typeof result.modifiers)=>resolveInitiativeModifier(pc,base,modifiers,'warfare-lore').total;
 assert.equal(roll(result.base,result.modifiers),roll(plain.base,plain.modifiers)+1);
 const greater={source:'fixture:item',type:'item' as const,value:2};
 assert.equal(roll(result.base,[...result.modifiers,greater]),roll(plain.base,[...plain.modifiers,greater]));
 assert.equal(stat(actor,[]),undefined);
 assert.equal(stat({...actor,feats:[]}),undefined);
 assert.equal(stat({...actor,conditions:[{name:'Blinded'}]}),undefined);
 assert.equal(stat({...actor,carriedItems:ordinaryCombatItems({...pc,inventory:(pc.inventory??[]).map(i=>i.id===row.id?{...i,invested:false}:i)})})?.modifiers.some(m=>m.source===source.id+':lore'),false);
}

// Tactical Expansion: pinned, distinct source choices increase folio capacity,
// not prepared capacity. Both built and advancing characters use the same projection.
import {commanderExpansionOptions,expandedCommanderTacticNames,TACTICAL_EXPANSION} from '../src/lib/commanderTactics';
import {ownsCommanderTacticGrant} from '../src/lib/rules/integration/commanderTacticAuthority';
import {advancementParameterOptions} from '../src/lib/advancementFeatParameters';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
{
 const draft=createRecommendedDraft('Commander',2);
 draft.selectedFeats=['Tactical Expansion'];
 const base=buildCharacterSheetFromDraft(draft);
 const choices=commanderExpansionOptions(base);
 assert.ok(choices.length>=2);
 const pair=choices.find(n=>n.includes('Mountaineering Training')&&n.includes('Naval Training'))??choices[0];
 const chosen=buildCharacterSheetFromDraft({...draft,commanderExpansionChoice:pair});
 const names=pair.split(' + ');
 assert.deepEqual(expandedCommanderTacticNames(chosen),names);
 assert.equal(chosen.daily?.folio?.length,7);
 assert.equal(chosen.daily?.preparedTactics?.length,3);
 const option=commanderTacticChoices(2).find(t=>t.name===names[0])!;
 const record=lookupCompendiumFeat('Tactical Expansion')!;
 assert.equal(record.sourceId,TACTICAL_EXPANSION);
 assert.equal(advancementParameterOptions(base,record)?.options.includes(pair),true);
 const a={...hero,className:'Commander',level:2,feats:chosen.feats};
 const cost=Number((await import('../src/lib/pf2eRulesCompendium')).lookupTactic(option.name)!.a);
 assert.ok(ownsCommanderTacticGrant(a,option.id,cost));
 const forged={...a,feats:a.feats.map(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION?{...f,extra:option.name+' + '+option.name}:f)};
 assert.ok(!ownsCommanderTacticGrant(forged,option.id,cost));
 const unchosen=buildCharacterSheetFromDraft({...draft,commanderExpansionChoice:'unowned + invalid'});
 assert.equal(unchosen.daily?.folio?.length,5);
}

import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
// Tactical Expansion: repeat acquisition has its own slot, two unique tactics and no new preparation slots.
{
 const draft={...createRecommendedDraft('Commander',4),selectedFeats:['Tactical Expansion','Tactical Expansion']};
 const base=buildCharacterSheetFromDraft(draft);
 const pair=commanderExpansionOptions(base)[0];
 const first=buildCharacterSheetFromDraft({...draft,commanderExpansionChoices:[pair]});
 const next=commanderExpansionOptions(first)[0];
 assert.ok(pair&&next);
 const both=buildCharacterSheetFromDraft({...draft,commanderExpansionChoices:[pair,next]});
 const records=both.feats.filter(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION);
 assert.deepEqual(records.map(f=>f.level).sort(),[2,4]);
 assert.equal(new Set(records.map(f=>f.id)).size,2);
 assert.equal(new Set(expandedCommanderTacticNames(both)).size,4);
 assert.equal(both.daily?.folio?.length,9);
 assert.equal(both.daily?.preparedTactics?.length,3);
 const staged=buildCharacterSheetFromDraft({...draft,selectedFeats:['Tactical Expansion'],commanderExpansionChoices:[pair]});
 const slotIndex=advancementFeatSlots('Commander',4)!.findIndex(s=>s.kind==='class');
 const acquired=acquireAdvancementFeat(staged,{slotIndex,sourceId:TACTICAL_EXPANSION,extra:next});
 assert.ok(acquired.ok);
 if(acquired.ok){
  assert.equal(new Set(expandedCommanderTacticNames(acquired.character)).size,4);
  assert.equal(ensureDailyResources(acquired.character).folio?.length,9);
  assert.equal(ensureDailyResources(acquired.character).preparedTactics?.length,3);
 }
 const rejected=acquireAdvancementFeat(staged,{slotIndex,sourceId:TACTICAL_EXPANSION,extra:pair});
 assert.equal(rejected.ok,false);
 const duplicate=buildCharacterSheetFromDraft({...draft,commanderExpansionChoices:[pair,pair]});
 assert.equal(expandedCommanderTacticNames(duplicate).length,2);
 const overspent=buildCharacterSheetFromDraft({...draft,selectedFeats:[...draft.selectedFeats,'Tactical Expansion'],commanderExpansionChoices:[pair,next,pair]});
 assert.equal(overspent.feats.filter(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION).length,2);
}
