import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge} from '../src/lib/rules/combat/recallKnowledge';
const actor={id:'pc',name:'Hero',side:'pc',level:3,skills:{society:99,arcana:4},skillRanks:{society:2,arcana:0},conditions:[],lores:[{name:'Warfare Lore',modifier:55,profRank:4}],feats:[{name:'Assurance (Society)'},{name:'Assurance (Warfare Lore)'}],rangerEdge:'outwit',huntedPreyId:'foe'} as unknown as Combatant;
const target={id:'foe',name:'Bandit',subtitle:'Humanoid',traits:['humanoid'],recallKnowledgeSkills:['society','arcana'],recallKnowledgeDC:15,recallLoreSubjects:{unspecific:['Warfare']},saves:{fortitude:8,reflex:5,will:3},level:1} as unknown as Combatant;
const opts=getRecallSkillOptions(actor,target);
const fixed=opts.find(o=>o.id==='assurance:skill:society')!;
assert.equal(fixed.fixedTotal,15);
assert.equal(fixed.modifier,0);
assert.equal(opts.find(o=>o.id==='assurance:lore:Warfare Lore')?.fixedTotal,17);
assert.equal(opts.find(o=>o.id==='assurance:lore:Warfare Lore')?.dcAdjustment,-2);
assert.equal(opts.some(o=>o.id==='assurance:skill:arcana'),false);
assert.equal(getRecallSkillOptions({...actor,lores:[{name:'Warfare Lore',modifier:55}]},target).some(o=>o.id==='assurance:lore:Warfare Lore'),false);
const result=resolveOrganizedPlayRecallKnowledge(actor,target,'lowest_save',null,{...fixed,fixedTotal:100,dcAdjustment:-5});
assert.ok(result.gmDetail?.includes('fixed 15 vs DC 15'));
assert.ok(result.gmDetail?.includes('success'));
assert.equal(result.entriesAdded.length,1);
assert.ok(!result.logText.includes('fixed 15'));
assert.ok(!result.logText.includes('DC 15'));
const invalid=resolveOrganizedPlayRecallKnowledge({...actor,feats:[]},target,'lowest_save',null,fixed);
assert.equal(invalid.entriesAdded.length,0);
assert.match(invalid.gmDetail!,/invalid or stale/);
import {classifyImportedFeat as acquireSkillFeat} from '../src/lib/pf2eCompendium';
const unmistakable={...actor,level:7,feats:[acquireSkillFeat('Unmistakable Lore','Skill',2)],
  lores:[{name:'Warfare Lore',modifier:8,profRank:6 as const}]};
assert.equal(unmistakable.feats[0].publishedFeatSourceId,'feats:XvX1EyxWbbBF32NV');
const difficult={...target,recallKnowledgeDC:30};
const attempt=(owner:Combatant,enemy:Combatant,id:string,die:number)=>{
 const option=getRecallSkillOptions(owner,enemy).find(o=>o.id===id)!;
 return resolveOrganizedPlayRecallKnowledge(owner,enemy,'lowest_save','highest_save',option,false,
   {roll:()=>die,next:()=>.5,factId:i=>'fact-'+i});
};
const protectedRecall=attempt(unmistakable,difficult,'lore:Warfare Lore',1);
assert.equal(protectedRecall.settledDegree,'failure');
assert.equal(protectedRecall.entriesAdded.length,0);
assert.equal(attempt({...unmistakable,feats:[]},difficult,'lore:Warfare Lore',1).settledDegree,'criticalFailure');
assert.equal(attempt(unmistakable,difficult,'skill:arcana',1).settledDegree,'criticalFailure');
const knowledgeable={...unmistakable,lores:[{name:'Warfare Lore',modifier:30,profRank:6 as const}]};
assert.equal(attempt(knowledgeable,target,'lore:Warfare Lore',15).entriesAdded.length,3);
assert.equal(attempt({...knowledgeable,lores:[{...knowledgeable.lores[0],profRank:4}]},target,'lore:Warfare Lore',15).entriesAdded.length,2);
const frightened={...unmistakable,conditions:[{name:'Frightened' as const,value:2}]};
assert.equal(getRecallSkillOptions(frightened,target).find(o=>o.id==='lore:Warfare Lore')!.modifier,
 getRecallSkillOptions(unmistakable,target).find(o=>o.id==='lore:Warfare Lore')!.modifier-2);
console.log('Recall Knowledge Assurance: applicable skills and Lore, fixed proficiency, trusted selection, secret results passed.');

import {tacticalSkillTrainingAllows} from '../src/lib/rules/exploration/skillTrainingFeats';
import {resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const untrained={...actor,id:'clever',level:5,skills:{athletics:2,deception:1},skillRanks:{athletics:0,deception:0},playerAttributes:{str:2,cha:1},feats:[]} as unknown as Combatant;
const clever={...untrained,feats:[classifyImportedFeat('Clever Improviser','Ancestry',5)]};
const improvised={...untrained,feats:[classifyImportedFeat('Untrained Improvisation','General',3)]};
for(const action of ['feint','disarm']){
 assert.equal(tacticalSkillTrainingAllows(untrained,action),false);
 assert.equal(tacticalSkillTrainingAllows(improvised,action),false);
 assert.equal(tacticalSkillTrainingAllows(clever,action),true);
}
assert.equal(tacticalSkillTrainingAllows({...clever,skillRanks:{}},'feint'),false);
assert.equal(resolveTargetedCombatSkillCheck(clever,'athletics',target,'disarm').total,6);
assert.equal(resolveTargetedCombatSkillCheck(clever,'deception',target,'feint').total,5);
assert.equal(clever.skillRanks?.athletics,0);
assert.equal(clever.skillRanks?.deception,0);

// Automatic Knowledge reuses the selected fixed check and the shared round ledger.
import {automaticRecallOptions,automaticRecallOption,spendAutomaticRecall} from '../src/lib/rules/combat/recallKnowledge';
const automaticActor={...actor,level:3,skillRanks:{...actor.skillRanks,society:4 as const},feats:[acquireSkillFeat('Automatic Knowledge','Skill',2,'Society'),acquireSkillFeat('Assurance','Skill',1,'Society')]};
const clock={encounterId:'test-recall',round:1};
const auto=automaticRecallOptions(automaticActor,target,clock);
assert.equal(auto.length,1);assert.equal(auto[0].id,'assurance:skill:society');assert.equal(auto[0].fixedTotal,17);
assert.equal(resolveOrganizedPlayRecallKnowledge(automaticActor,target,'lowest_save',null,auto[0],false,{roll:()=>{throw Error('Automatic Knowledge rolled');},next:()=>.5,factId:i=>'auto-'+i}).settledDegree,'success');
const spent=spendAutomaticRecall(automaticActor,auto[0],clock);
assert.equal(automaticRecallOptions(spent,target,clock).length,0);
assert.equal(automaticRecallOptions(spent,target,{...clock,round:2}).length,1);
assert.equal(automaticRecallOption({...automaticActor,skillRanks:{...automaticActor.skillRanks,society:2}},auto[0],clock),false);
assert.equal(automaticRecallOptions({...automaticActor,feats:[automaticActor.feats[1]]},target,clock).length,0);
import {createBoardSecretChecks} from "../src/lib/rules/integration/boardSecretChecks";
import {trainingAvailable,spendTraining} from '../src/lib/rules/combat/recallKnowledge';
{
 const agent={...actor,level:4,rangerEdge:undefined,playerAttributes:{str:0,dex:0,con:0,int:4,wis:0,cha:0},
  feats:[acquireSkillFeat('Pathfinder Agent Dedication','Archetype',2),acquireSkillFeat('Remember Your Training','Archetype',4)]};
 assert.ok(trainingAvailable(agent));
 const option=getRecallSkillOptions(agent,target).find(o=>o.id==='skill:arcana')!;
 assert.equal(option.modifier,8);
 const check=(pc:Combatant,n:number,training=true)=>resolveOrganizedPlayRecallKnowledge(pc,target,'lowest_save',null,option,false,{roll:()=>n,next:()=>0,factId:i=>'training-'+i},training).settledDegree;
 assert.equal(check(agent,5,false),'failure');
 assert.equal(check(agent,5),'success');
 assert.equal(check(agent,1),'criticalFailure');
 const paid=spendTraining(agent);
 assert.equal(check(paid,5),'failure');
 assert.throws(()=>spendTraining(paid));
 const foe:Combatant={...target,side:'enemy',defeated:false,conditions:[]};
 let state:Combatant[]=[{...agent,currentHp:20,actionsRemaining:3,defeated:false},foe],spent=0;
 const attempt=(visible:boolean)=>createBoardSecretChecks({activeCombatant:state[0],activeActionsRemaining:3,turnOwnerId:agent.id,
  canSeeTarget:()=>visible,recallModalTargetId:foe.id,combatants:state,tileMap:new Map(),setRecallModalTargetId:()=>{},
  spendActions:(_,cost)=>{spent+=cost;},setCombatants:update=>{state=update(state);},showResultBanner:()=>{},pushLog:()=>{},
  pendingHeroReroll:null,selectedTarget:foe}).handleConfirmRecallKnowledge('lowest_save',null,option,[],undefined,false,true);
 attempt(false);
 assert.equal(spent,0);
 attempt(true);
 assert.equal(spent,1);
 assert.equal(trainingAvailable(state[0]),false);
 attempt(true);
 assert.equal(spent,1);
}
import {knowYourEnemyAiders} from '../src/lib/rules/integration/marshalFollowups';
import {classifyImportedFeat as archetypeFeat} from '../src/lib/pf2eCompendium';
{
 // Know Your Enemy (marshal 8): in Strategist Stance an ally trained in the skill Aids the check as a reaction, unprepared.
 const marshal={...actor,id:'marshal',side:'pc',level:8,x:0,y:0,currentHp:20,defeated:false,conditions:[],rangerEdge:undefined,actionsRemaining:3,
  feats:[archetypeFeat('Marshal Dedication','Archetype',2),archetypeFeat('Know Your Enemy','Archetype',8)],stanceState:{active:{id:'feat:strategist-stance',effectIds:['feat:strategist-stance']}}} as Combatant;
 const helper={...marshal,id:'helper',x:2,feats:[],stanceState:undefined,reactionAvailable:true,skills:{...marshal.skills,arcana:30},skillRanks:{...marshal.skillRanks,arcana:2}} as Combatant;
 const foe={...target,side:'enemy',defeated:false,conditions:[],x:3,y:0} as Combatant,clear=()=>false;
 const aiders=(m:Combatant,h:Combatant,id='skill:arcana')=>knowYourEnemyAiders([m,h,foe],m,id,clear).map(c=>c.id);
 assert.deepEqual(aiders(marshal,helper),['helper']);
 for(const [m,h,id] of [[{...marshal,stanceState:undefined},helper],[{...marshal,level:7},helper],[marshal,{...helper,reactionAvailable:false}],[marshal,{...helper,skillRanks:{...helper.skillRanks,arcana:0}}],[marshal,{...helper,x:12}],[marshal,helper,'lore:dragon']] as [Combatant,Combatant,string?][])
  assert.deepEqual(aiders(m,h,id),[]);
 const option=getRecallSkillOptions(marshal,foe).find(o=>o.id==='skill:arcana')!;
 const run=(aiderId?:string,visible=true)=>{
  let state:Combatant[]=[marshal,helper,foe],spent=0;const logs:string[]=[];
  createBoardSecretChecks({activeCombatant:marshal,activeActionsRemaining:3,turnOwnerId:marshal.id,canSeeTarget:()=>visible,recallModalTargetId:foe.id,combatants:state,tileMap:new Map(),setRecallModalTargetId:()=>{},
   spendActions:(_,cost)=>{spent+=cost;},setCombatants:update=>{state=update(state);},showResultBanner:()=>{},pushLog:e=>{logs.push(e.action);},pendingHeroReroll:null,selectedTarget:foe})
   .handleConfirmRecallKnowledge('lowest_save',null,option,[],undefined,false,false,false,undefined,aiderId);
  return {reaction:state.find(c=>c.id==='helper')!.reactionAvailable,spent,aided:logs.some(l=>l.startsWith('Know Your Enemy'))};
 };
 assert.deepEqual(run('helper'),{reaction:false,spent:1,aided:true});
 assert.deepEqual(run(),{reaction:true,spent:1,aided:false},'an ordinary check asks nobody');
 assert.deepEqual(run('helper',false),{reaction:true,spent:0,aided:false},'the enemy must be observed');
}
import {applyRecallResult} from '../src/lib/rules/combat/recallKnowledge';
{
 const agent:Combatant={...actor,level:4,rangerEdge:undefined,huntedPreyId:undefined,
  feats:[acquireSkillFeat('Pathfinder Agent Dedication','Archetype',2),acquireSkillFeat('Thorough Reports','Archetype',4)]};
 const foe:Combatant={...target,side:'enemy',recallCreatureId:'creature:bandit'};
 const option=(a:Combatant,t=foe)=>getRecallSkillOptions(a,t).find(o=>o.id==='skill:arcana')!;
 const identify=(a:Combatant,n:number)=>resolveOrganizedPlayRecallKnowledge(a,foe,'lowest_save',null,option(a),false,{roll:()=>n,next:()=>0,factId:i=>'report-'+i});
 assert.equal(applyRecallResult([agent,foe],agent.id,foe,identify(agent,1))[0].daily?.reportedCreatureIds,undefined);
 const recorded=applyRecallResult([agent,foe],agent.id,foe,identify(agent,12))[0];
 assert.deepEqual(recorded.daily?.reportedCreatureIds,['creature:bandit']);
 assert.equal(option(recorded).modifier,option(agent).modifier);
 const later={...recorded,priorCreatureReports:recorded.daily?.reportedCreatureIds};
 assert.equal(option(later).modifier,option(agent).modifier+2);
 assert.equal(option(later,{...foe,recallCreatureId:'other'}).modifier,option(agent).modifier);
 assert.equal(identify(later,12).entriesAdded.length,2);
 assert.equal(identify(later,20).entriesAdded.length,3);
}

// Scrollmaster improves the same report bonus for expert or better
// proficiency in the selected statistic, never simply because another skill is expert.
{
 const root=acquireSkillFeat('Pathfinder Agent Dedication','Archetype',2);
 const reports=acquireSkillFeat('Thorough Reports','Archetype',4);
 const scroll=acquireSkillFeat('Scrollmaster Dedication','Archetype',6);
 assert.equal(scroll.publishedFeatSourceId,'feats:uhfZtjbfJ8pZIWrF');
 const foe={...target,recallCreatureId:'creature:bandit'};
 const base:Combatant={...actor,level:6,rangerEdge:undefined,huntedPreyId:undefined,
  feats:[root,reports],priorCreatureReports:['creature:bandit'],skillRanks:{arcana:4,society:2}};
 const improved={...base,feats:[root,reports,scroll]};
 const mod=(a:Combatant,id:string,t=foe)=>getRecallSkillOptions(a,t).find(o=>o.id===id)!.modifier;
 assert.equal(mod(improved,'skill:arcana'),mod(base,'skill:arcana')+2);
 assert.equal(mod(improved,'skill:society'),mod(base,'skill:society'));
 assert.equal(mod(improved,'lore:Warfare Lore'),mod(base,'lore:Warfare Lore')+2);
 assert.equal(mod({...improved,skillRanks:{society:2}},'skill:arcana'),mod({...base,skillRanks:{society:2}},'skill:arcana'));
 assert.equal(mod({...improved,lores:[{name:'Warfare Lore',modifier:55,profRank:2}]},'lore:Warfare Lore'),mod({...base,lores:[{name:'Warfare Lore',modifier:55,profRank:2}]},'lore:Warfare Lore'));
 assert.equal(mod({...improved,level:5},'skill:arcana'),mod({...base,level:5},'skill:arcana'));
 assert.equal(mod(improved,'skill:arcana',{...foe,recallCreatureId:'other'}),mod(base,'skill:arcana',{...foe,recallCreatureId:'other'}));
 assert.equal(mod({...improved,feats:[root,scroll]},'skill:arcana'),mod({...base,feats:[root]},'skill:arcana'));
 assert.equal(mod({...improved,feats:[root,reports,scroll,scroll]},'skill:arcana'),mod(base,'skill:arcana'));
}

// Familiar Foe's bonus and degree upgrade apply only to an actual undead target.
{
 const root=classifyImportedFeat('Lastwall Sentry Dedication','Archetype',2);
 const feat=classifyImportedFeat('Familiar Foe','Archetype',4);
 const pc={...actor,level:4,feats:[root,feat],huntedPreyId:undefined,rangerEdge:undefined};
 const undead={...target,traits:['undead'],recallKnowledgeDC:150};
 const ordinary={...pc,feats:[]};
 const option=(a:Combatant,t:Combatant)=>getRecallSkillOptions(a,t).find(o=>o.id==='skill:arcana')!;
 assert.equal(option(pc,undead).modifier,option(ordinary,undead).modifier+1);
 assert.equal(option(pc,target).modifier,option(ordinary,target).modifier);
 assert.equal(attempt(pc,undead,'skill:arcana',1).settledDegree,'failure');
 assert.equal(attempt({...pc,feats:[feat]},undead,'skill:arcana',1).settledDegree,'criticalFailure');
 assert.equal(attempt(pc,{...undead,traits:['humanoid']},'skill:arcana',1).settledDegree,'criticalFailure');
}

// The archetype grant uses the same check-only Keen Recollection mechanic as
// the native Investigator. It neither trains the skill nor changes Assurance.
import {keenRecollectionProficiency,explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
{
 const root=acquireSkillFeat('Investigator Dedication','Archetype',2);
 const feat=acquireSkillFeat('Keen Recollection','Archetype',6);
 assert.equal(root.publishedFeatSourceId,'feats:CZXhJS55rG5H6PpB');
 assert.equal(feat.publishedFeatSourceId,'feats:Ig431EeRy3FKMmMq');
 const pc:Combatant={...actor,className:'Wizard',level:6,rangerEdge:undefined,huntedPreyId:undefined,playerAttributes:{str:0,dex:0,con:0,int:4,wis:0,cha:0},feats:[root,feat],skillRanks:{arcana:0,society:2},skills:{arcana:4,society:12}};
 const mod=(a:Combatant,skill:string)=>getRecallSkillOptions(a,target).find(o=>o.id==='skill:'+skill)!.modifier;
 assert.equal(mod(pc,'arcana'),10);
 assert.equal(mod({...pc,className:'Investigator',feats:[]},'arcana'),10);
 assert.equal(mod(pc,'society'),12);
 for(const denied of [{...pc,feats:[root]},{...pc,feats:[feat]},{...pc,level:5},{...pc,feats:[root,{...feat,publishedFeatSourceId:'feats:wrong'}]}])assert.equal(mod(denied,'arcana'),4);
 assert.equal(keenRecollectionProficiency(pc,'arcana',0,5,pc.playerAttributes),0);
 assert.equal(getRecallSkillOptions(pc,target).some(o=>o.id==='assurance:skill:arcana'),false);
 const template=createStarterRoster(1)[0];
 const sheet={...template,className:'Wizard',level:6,attributes:{...template.attributes,int:4},skills:{...template.skills,arcana:{profRank:0 as const,modifier:4}},feats:[root,feat],persistentConditions:[],wornItemRules:[]};
 assert.equal(explorationSkillModifier(sheet,'arcana','recall-knowledge-ancient-history'),10);
 assert.equal(explorationSkillModifier(sheet,'arcana','identify-magic'),4);
 assert.equal(explorationSkillModifier({...sheet,feats:[root]},'arcana','recall-knowledge-ancient-history'),4);
}


// The same invested physical Lore source works after ordinary encounter
// initialization, without changing the stored Lore or its Assurance total.
import {ordinaryCombatItems,expectedCarriedItems,carriedItemCheckpointIssue,changeOrdinaryHeldItem,ordinaryCarrySettlement} from '../src/lib/combatCarriedItems';
import {createStarterRoster as loreRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {lookupEquipment as loreEquipment} from '../src/lib/equipmentCompendium';
import {initializeCombatants as loreInitialize} from '../src/lib/combatEngine';
import type {CharacterSheet,InventoryItemEntry,CombatEncounterData} from '../src/types/pf2e';
{
 const sheet=loreRoster(1)[0],source=loreEquipment('equipment:SoafdwQVWhs26qsk')!;
 assert.ok(source);
 const item:InventoryItemEntry={id:'warfare-worn-fixture',name:source.n,category:'worn',quantity:1,carryState:'worn',invested:true,equipmentSourceId:source.id};
 const lore={name:'Warfare Lore',modifier:sheet.attributes.int+sheet.level+2,profRank:2 as const};
 const pc:CharacterSheet={...sheet,lores:[lore],equipment:[],weapons:[],shield:undefined,consumables:[],inventory:[item],wornItemRules:[],feats:[]};
 const encounter:CombatEncounterData={id:'lore-worn-fixture',ambientLight:'bright',title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const spawn=(s:CharacterSheet)=>loreInitialize([s],encounter,[]).find(c=>c.sourceCharacterId===s.id)!;
 const worn=spawn(pc),plain=spawn({...pc,inventory:[]});
 const modifier=(a:Combatant)=>getRecallSkillOptions(a,target).find(o=>o.id==='lore:Warfare Lore')!.modifier;
 assert.equal(worn.lores?.[0].modifier,lore.modifier);
 assert.equal(modifier(worn),modifier(plain)+1);
 assert.equal(carriedItemCheckpointIssue([worn],expectedCarriedItems([pc])),undefined);
 assert.equal(changeOrdinaryHeldItem(worn,item.id,true),null);
 assert.equal(ordinaryCarrySettlement(worn)?.some(i=>i.itemId===item.id),false);
 for(const invalid of [{...item,invested:false},{...item,carryState:'stowed' as const},{...item,carryState:'dropped' as const}])assert.equal(modifier(spawn({...pc,inventory:[invalid]})),modifier(plain));
 assert.equal(modifier({...worn,lores:[{...lore,modifier:lore.modifier+5}]}),modifier(plain)+5);
 assert.equal(modifier({...worn,masterCombatantId:'other-owner'}),modifier({...plain,masterCombatantId:'other-owner'}));
 const forged={...plain,carriedItems:ordinaryCombatItems(pc)};
 assert.ok(carriedItemCheckpointIssue([forged],expectedCarriedItems([{...pc,inventory:[]}])));
}


// Secret rolled Recall consumes the existing armed Guidance once. Fixed
// Assurance or an invalid selection must leave the effect available.
{
 const guided={...actor,conditions:[{name:'Guidance' as const},{name:'Guidance Armed' as const}]};
 const option=(a:Combatant,id:string)=>getRecallSkillOptions(a,target).find(o=>o.id===id)!;
 for(const id of ['skill:society','lore:Warfare Lore'])assert.equal(option(guided,id).modifier,option(actor,id).modifier+1);
 const check=(id:string)=>resolveOrganizedPlayRecallKnowledge(guided,target,'lowest_save',null,option(guided,id),false,{roll:()=>10,next:()=>.5,factId:i=>'guidance-'+i});
 const rolled=check('skill:society'),fixed=check('assurance:skill:society');
 assert.equal(rolled.guidanceUsed,true);
 assert.equal(fixed.guidanceUsed,undefined);
 assert.equal(applyRecallResult([guided,target],guided.id,target,rolled)[0].conditions.some(c=>c.name==='Guidance'),false);
 assert.ok(applyRecallResult([guided,target],guided.id,target,fixed)[0].conditions.some(c=>c.name==='Guidance Armed'));
}


// Class feat outcomes use the same secret-check resolver and information budget.
{
 const red=classifyImportedFeat('Eliminate Red Herrings','Class',1);
 const research=classifyImportedFeat('Thorough Research','Class',6);
 const onCase={...classifyImportedFeat('On the Case','Feature',1),id:'class-features:6FasgIXUJ1X8ekRn',publishedFeatSourceId:undefined,sourceLink:undefined};
 const investigator:Combatant={...actor,className:'Investigator',level:6,feats:[red,research,onCase],
  investigationTargetId:target.id,rangerEdge:undefined,huntedPreyId:undefined,skills:{society:10,arcana:10}};
 const hard={...target,recallKnowledgeDC:30};
 assert.equal(attempt(investigator,hard,'skill:society',1).settledDegree,'failure');
 assert.equal(attempt({...investigator,investigationTargetId:'other'},hard,'skill:society',1).settledDegree,'criticalFailure');
 assert.equal(attempt({...investigator,feats:[research,onCase]},hard,'skill:society',1).settledDegree,'criticalFailure');
 assert.equal(attempt(investigator,target,'skill:society',8).settledDegree,'success');
 assert.equal(attempt(investigator,target,'skill:society',8).entriesAdded.length,2);
 assert.equal(attempt(investigator,target,'skill:society',20).entriesAdded.length,3);
 assert.equal(attempt({...investigator,feats:[red,onCase]},target,'skill:society',8).entriesAdded.length,1);
 assert.equal(attempt({...investigator,level:5},target,'skill:society',8).entriesAdded.length,1);
}
{
 const assured=classifyImportedFeat('Assured Knowledge','Class',6);
 const bard:Combatant={...actor,className:'Bard',level:6,feats:[assured],skillRanks:{society:4,arcana:0}};
 const choices=getRecallSkillOptions(bard,target);
 const fixed=choices.find(o=>o.id==='assurance:skill:society')!;
 assert.equal(fixed.fixedTotal,20);
 assert.equal(fixed.modifier,0);
 assert.equal(choices.find(o=>o.id==='assurance:skill:arcana')?.fixedTotal,10);
 assert.equal(choices.find(o=>o.id==='assurance:lore:Warfare Lore')?.fixedTotal,20);
 assert.equal(getRecallSkillOptions({...bard,level:5},target).some(o=>o.fixedTotal!==undefined),false);
 assert.equal(getRecallSkillOptions({...bard,className:'Wizard'},target).some(o=>o.fixedTotal!==undefined),false);
 assert.equal(getRecallSkillOptions({...bard,feats:[{...assured,publishedFeatSourceId:'feats:wrong'}]},target).some(o=>o.fixedTotal!==undefined),false);
 assert.equal(resolveOrganizedPlayRecallKnowledge(bard,target,'lowest_save',null,fixed,false,
  {roll:()=>{throw Error('Assured Knowledge rolled');},next:()=>.5,factId:i=>'assured-'+i}).settledDegree,'success');
 const autoBard={...bard,feats:[assured,acquireSkillFeat('Automatic Knowledge','Skill',2,'Society')]};
 assert.ok(automaticRecallOptions(autoBard,target,clock).some(o=>o.id===fixed.id));
 assert.equal(automaticRecallOptions({...autoBard,feats:[autoBard.feats[1]]},target,clock).length,0);
}
{
 const onCase={id:'class-features:6FasgIXUJ1X8ekRn',name:'On the Case',category:'Feature',level:1,publishedFeatSourceId:'class-features:6FasgIXUJ1X8ekRn'} as NonNullable<Combatant['feats']>[number];
 const red=classifyImportedFeat('Eliminate Red Herrings','Class',1);
 const investigator:Combatant={...actor,className:'Investigator',level:1,skills:{society:3,arcana:3},skillRanks:{society:2,arcana:2},lores:[],feats:[onCase,red],investigationTargetId:target.id};
 assert.equal(attempt(investigator,difficult,'skill:arcana',1).settledDegree,'failure');
 assert.equal(attempt({...investigator,investigationTargetId:'unrelated'},difficult,'skill:arcana',1).settledDegree,'criticalFailure');
 assert.equal(attempt({...investigator,feats:[onCase]},difficult,'skill:arcana',1).settledDegree,'criticalFailure');
}

import {verifyBorrowedCreatureFacts} from './rules-false-recall.cases';
verifyBorrowedCreatureFacts();
{
 const dandy=classifyImportedFeat('Dandy Dedication','Archetype',2);
 const gossip=classifyImportedFeat('Gossip Lore','Archetype',4);
 const owner:Combatant={...actor,level:4,rangerEdge:undefined,huntedPreyId:undefined,feats:[dandy,gossip],
  lores:[{name:'Gossip Lore',profRank:2,modifier:6}]};
 const option=getRecallSkillOptions(owner,target).find(o=>o.id==='lore:Gossip Lore')!;
 assert.equal(option.dcAdjustment,0);
 assert.equal(option.modifier,6);
 const failure=attempt(owner,target,'lore:Gossip Lore',5);
 assert.equal(failure.settledDegree,'failure');
 assert.equal(failure.entriesAdded.length,1);
 assert.match(failure.logText,/Dubious Knowledge/);
 assert.equal(getRecallSkillOptions({...owner,feats:[gossip]},target).some(o=>o.id==='lore:Gossip Lore'),false);
 const legendary={...owner,level:15,skillRanks:{...owner.skillRanks,society:8 as const}};
 assert.equal(getRecallSkillOptions(legendary,target).find(o=>o.id==='lore:Gossip Lore')?.modifier,8);
}

{
 // Know-It-All (8): one more question on a success and on a critical success.
 const sage=(className:string,feats:string[],level=8)=>({...actor,id:'sage',side:'pc',className,level,skills:{...actor.skills,arcana:0},feats:feats.map(n=>archetypeFeat(n,'Class',8))}) as Combatant;
 const facts=(who:Combatant,modifier:number)=>{
  const able={...who,skills:{...who.skills,arcana:modifier}},option=getRecallSkillOptions(able,target).find(o=>o.id==='skill:arcana')!;
  const r=resolveOrganizedPlayRecallKnowledge(able,target,'lowest_save','highest_save',option,false,{roll:()=>10,next:()=>.5,factId:i=>'k-'+i});
  return [r.settledDegree,r.entriesAdded.length];
 };
 const dc=target.recallKnowledgeDC??16;
 for(const className of ['Thaumaturge','Bard']){
  assert.deepEqual(facts(sage(className,['Know-It-All']),dc-8),['success',2]);
  assert.deepEqual(facts(sage(className,['Know-It-All']),dc+2),['criticalSuccess',3]);
 }
 assert.deepEqual(facts(sage('Thaumaturge',[]),dc-8),['success',1]);
 assert.deepEqual(facts(sage('Thaumaturge',['Know-It-All'],7),dc-8),['success',1]);
 assert.deepEqual(facts(sage('Thaumaturge',['Know-It-All']),dc-14),['failure',0]);
}
{
 // Additional Recollection (ranger 6): success on the hunted prey gives a free check about another creature in sight.
 const prey={...target,id:'prey',side:'enemy',defeated:false,conditions:[],x:2,y:0,recallKnowledgeDC:1} as Combatant,other={...prey,id:'other',x:3},unseen={...prey,id:'unseen',x:4};
 const hunter=(feats:string[],extra:Partial<Combatant>={})=>({...actor,id:'hunter',side:'pc',className:'Ranger',level:6,x:0,y:0,currentHp:20,defeated:false,conditions:[],rangerEdge:undefined,huntedPreyId:'prey',actionsRemaining:3,skills:{...actor.skills,arcana:40},feats:feats.map(n=>archetypeFeat(n,'Class',6)),...extra}) as Combatant;
 const play=(who:Combatant,on:Combatant=prey)=>{
  let state:Combatant[]=[who,prey,other,unseen],spent=0;const asked:string[][]=[];let pick:((i:number)=>void)|undefined;
  const step=(targetId:string|null,at:Combatant)=>{
   const now=state.find(c=>c.id===who.id)!,option=getRecallSkillOptions(now,at).find(o=>o.id==='skill:arcana')!;
   createBoardSecretChecks({activeCombatant:now,activeActionsRemaining:3,turnOwnerId:who.id,canSeeTarget:(_,t)=>t.id!=='unseen',recallModalTargetId:targetId,combatants:state,tileMap:new Map(),setRecallModalTargetId:()=>{},
    spendActions:(_,cost)=>{spent+=cost;},setCombatants:update=>{state=update(state);},showResultBanner:()=>{},pushLog:()=>{},pendingHeroReroll:null,selectedTarget:at,
    setBoardChoice:c=>{asked.push(c.options.map(o=>o.targetId!));pick=c.onPick;}}).handleConfirmRecallKnowledge('lowest_save',null,option);
  };
  step(on.id,on);
  if(pick){const choose=pick;pick=undefined;choose(0);assert.equal(state.find(c=>c.id===who.id)!.combatAssessmentOffer?.targetId,'other');step(null,other);}
  return {asked,spent,offer:state.find(c=>c.id===who.id)!.combatAssessmentOffer};
 };
 const used=play(hunter(['Additional Recollection']));
 assert.deepEqual(used.asked,[['other']],'only a creature it perceives, and only once');
 assert.equal(used.spent,1,'the second check is free');
 assert.equal(used.offer,undefined,'the free check is used up');
 assert.deepEqual(play(hunter([])).asked,[]);
 assert.deepEqual(play(hunter(['Additional Recollection'],{huntedPreyId:'other'})).asked,[],'the first check must be about the prey');
 assert.deepEqual(play(hunter(['Additional Recollection'],{level:5})).asked,[]);
 console.log('Know-It-All and Additional Recollection passed.');
}
// Know Your Own: a critical failure about an elf is only a failure.
{
 const scholar={...actor,sourceCharacterId:'pc',playerAncestry:'Elf',playerHeritage:'Woodland Elf',lores:[{name:'Warfare Lore',modifier:8,profRank:6 as const}],feats:[{...acquireSkillFeat('Know Your Own','Ancestry',1),slot:'Ancestry'}]} as Combatant;
 const learned=(owner:Combatant,traits:string[])=>attempt(owner,{...difficult,traits},'lore:Warfare Lore',1).settledDegree;
 assert.deepEqual([learned(scholar,['humanoid','elf']),learned(scholar,['humanoid']),learned({...scholar,feats:[]},['elf'])],['failure','criticalFailure','criticalFailure']);
}
