import './campaign-armored-stealth.cases';
import './campaign-combat-objectives.cases';
import './campaign-exploration-upkeep.cases';
import './campaign-scene-traps.cases';
import './campaign-gifts-and-contests.cases';
import './campaign-sustained-objective.cases';
import './campaign-crafting.cases';
import {explorationPartyTravelSpeed,mapTravelMinutes as scoutMapTravelMinutes} from '../src/lib/campaigns/explorationTime';
import './campaign-skill-retraining.cases';
import './campaign-learn-spell.cases';
import './campaign-authored-skill-actions.cases';
import './campaign-skill-substitutions.cases';
import { strict as assert } from 'node:assert';
import { resolveExplorationCheck, explorationLock, commitHotspotResult, APPROACH_UNAVAILABLE } from '../src/lib/campaignExploration';
import { getDowntimeBudget } from '../src/lib/campaignDowntime';
import type { CharacterSheet, ExplorationHotspot, ExplorationScene, CampaignState } from '../src/types/pf2e';
const a = {id:'a',skills:{arcana:{modifier:8}},lores:[]} as unknown as CharacterSheet;
const b = {id:'b',skills:{arcana:{modifier:3}},lores:[{name:'Azlanti Lore',modifier:7,profRank:2}]} as unknown as CharacterSheet;
const h: ExplorationHotspot={id:'x',label:'glyph',description:'',skill:'arcana',dc:18,alternateLore:{names:['Azlanti'],dc:15},exclusiveGroup:'read',outcomes:{success:'yes'}};
assert.equal(resolveExplorationCheck(h,[a,b],'auto')?.actor.id,'b');
assert.equal(resolveExplorationCheck(h,[a,b],'a')?.modifier,8);
assert.equal(resolveExplorationCheck(h,[a,b],'b')?.dc,15);
const other={...h,id:'y'};
const ground={...h,id:'z',exclusiveGroup:'ground'};
const scene={hotspots:[h,other,ground],requiredAttemptGroups:['read','ground'],minHotspotsRequired:2} as ExplorationScene;
const result=commitHotspotResult(scene,{},h,'failed');
assert.equal(result.y,APPROACH_UNAVAILABLE);
assert.ok(explorationLock(scene,result));
assert.equal(explorationLock(scene,commitHotspotResult(scene,result,ground,'success')),null);
const campaign={completedSessions:[{sessionNumber:4}],sessions:[{sessionNumber:4,downtimeDays:12}]} as CampaignState;
assert.equal(getDowntimeBudget(campaign,{...a,downtimeUsage:{sessionNumber:4,days:5}}).remaining,7);
assert.equal(getDowntimeBudget(campaign,{...a,downtimeCompletedSession:4}).remaining,0);
assert.equal(getDowntimeBudget(campaign,{...a,downtimeUsage:{sessionNumber:3,days:8}}).remaining,12);
console.log('Campaign exploration and downtime assertions passed');

import {resolveSqueeze,squeezeEligibility} from '../src/lib/rules/exploration/squeeze';
const gymnast={...a,ancestry:'Human',size:'Medium',skills:{acrobatics:{modifier:10,profRank:2}}} as unknown as CharacterSheet;
const narrow={distanceFt:15,dc:20,minimumRank:2 as const,fitsWithoutCheckAtOrBelow:'Small' as const,largestSqueezableSize:'Medium' as const};
assert.deepEqual(resolveSqueeze(gymnast,narrow,undefined,10),{ok:true,crossed:true,stuck:false,minutes:3,degree:'success',total:20});
assert.deepEqual(resolveSqueeze(gymnast,narrow,undefined,20),{ok:true,crossed:true,stuck:false,minutes:2,degree:'criticalSuccess',total:30});
assert.equal(resolveSqueeze(gymnast,narrow,undefined,1).ok,true);
const stuck={actorId:gymnast.id,stuck:true,message:'Stuck'};
assert.deepEqual(resolveSqueeze(gymnast,narrow,stuck,1),{ok:true,crossed:false,stuck:true,minutes:1,degree:'criticalFailure',total:11});
assert.deepEqual(resolveSqueeze(gymnast,narrow,stuck,10),{ok:true,crossed:false,stuck:false,minutes:1,degree:'success',total:20});
assert.equal(resolveSqueeze({...gymnast,id:'another'},narrow,stuck,20).ok,false);
assert.deepEqual(resolveSqueeze({...gymnast,size:'Small'},narrow,undefined),{ok:true,crossed:true,stuck:false,minutes:0});
assert.equal(squeezeEligibility({...gymnast,size:'Large'},narrow).ok,false);
assert.equal(squeezeEligibility(gymnast,{...narrow,minimumRank:6}).ok,false);
assert.equal(explorationLock(scene,result,{x:stuck}),'Free the stuck Pathfinder before leaving this scene.');
console.log('Authored Squeeze passage, skill gates, crossing time, and stuck recovery passed');

import {hasRangerAnimalEmpathy} from '../src/lib/campaignExploration';
const animalHotspot:ExplorationHotspot={id:'heron',label:'Heron',description:'Simple request',skill:'diplomacy',dc:21,animalEmpathy:{action:'simple-request',minutes:1},alternateLore:{names:['Azlanti'],dc:1},outcomes:{success:'The heron returns to its perch.',failure:'The heron flies away.'}};
const empathic={...a,level:2,className:'Ranger',skills:{...a.skills,diplomacy:{modifier:5}},feats:[{id:'animal-empathy',name:'Animal Empathy (Ranger)',category:'Class',level:2}]} as unknown as CharacterSheet;
const charismatic={...b,level:3,className:'Fighter',skills:{...b.skills,diplomacy:{modifier:20}}} as CharacterSheet;
assert.equal(hasRangerAnimalEmpathy(empathic),true);
assert.equal(resolveExplorationCheck(animalHotspot,[empathic,charismatic],'auto')?.actor.id,empathic.id);
assert.equal(resolveExplorationCheck(animalHotspot,[empathic,charismatic],charismatic.id),undefined);
assert.equal(resolveExplorationCheck(animalHotspot,[{...empathic,level:1}],'auto'),undefined);
assert.equal(resolveExplorationCheck({...animalHotspot,animalEmpathy:{action:'simple-request',minutes:0}},[empathic],'auto'),undefined);
assert.equal(resolveExplorationCheck({...animalHotspot,skill:'nature'},[empathic],'auto'),undefined);

import {hasDruidEmpathy} from '../src/lib/campaignExploration';
const voiced=(name:string,className='Druid')=>({...a,level:1,className,skills:{...a.skills,diplomacy:{modifier:5}},feats:[{id:'voice',name,category:'Feature',level:1,slot:'Voice of Nature grant'}]} as unknown as CharacterSheet);
const grove:ExplorationHotspot={...animalHotspot,id:'grove',targetTraits:['plant'],animalEmpathy:{kind:'plant',action:'simple-request',minutes:1}};
assert.equal(resolveExplorationCheck(animalHotspot,[voiced('Animal Empathy')],'auto')?.actor.id,a.id);
assert.equal(resolveExplorationCheck(animalHotspot,[voiced('Plant Empathy')],'auto'),undefined);
assert.equal(resolveExplorationCheck(grove,[voiced('Plant Empathy')],'auto')?.actor.id,a.id);
assert.equal(resolveExplorationCheck(grove,[voiced('Animal Empathy')],'auto'),undefined);
assert.equal(hasDruidEmpathy(voiced('Animal Empathy','Fighter'),'animal'),false);

import {resolveExplorationAssurance} from '../src/lib/campaignExploration';
const assured={...a,level:3,currentHp:12,skills:{arcana:{modifier:99,profRank:2}},feats:[{name:'Assurance (Arcana)'}]} as unknown as CharacterSheet;
const expert={...assured,id:'expert',skills:{arcana:{modifier:-10,profRank:4}}} as unknown as CharacterSheet;
assert.equal(resolveExplorationAssurance(h,[assured,expert],'auto')?.actor.id,'expert');
assert.equal(resolveExplorationAssurance(h,[assured,expert],'a')?.fixedTotal,15);
assert.equal(resolveExplorationAssurance(h,[expert],'a'),undefined);
assert.equal(resolveExplorationAssurance({...h,isSecret:true},[expert],'auto')?.fixedTotal,17);
assert.equal(resolveExplorationAssurance(h,[{...expert,currentHp:0}],'auto'),undefined);
assert.equal(resolveExplorationAssurance(h,[{...expert,feats:[]}],'auto'),undefined);
const assuredGymnast={...gymnast,level:3,feats:[{name:'Assurance (Acrobatics)'}],skills:{acrobatics:{modifier:99,profRank:4}}} as unknown as CharacterSheet;
assert.deepEqual(resolveSqueeze(assuredGymnast,{...narrow,dc:17},undefined,undefined,true),{ok:true,crossed:true,stuck:false,minutes:3,degree:'success',total:17});
assert.deepEqual(resolveSqueeze(assuredGymnast,{...narrow,dc:27},undefined,undefined,true),{ok:true,crossed:false,stuck:true,minutes:1,degree:'criticalFailure',total:17});
assert.equal(resolveSqueeze(gymnast,narrow,undefined,undefined,true).ok,false);
assert.equal(resolveSqueeze(assuredGymnast,{...narrow,minimumRank:6},undefined,undefined,true).ok,false);
assert.equal(resolveSqueeze(assuredGymnast,{...narrow,dc:17},stuck,undefined,true).ok,true);
console.log('Exploration and Squeeze Assurance: explicit choices, fixed totals, no training bypass or secret DC disclosure passed.');

import {loreAssuranceResult} from '../src/lib/rules/exploration/skillTrainingFeats';
const loreActor={...expert,id:'lore',lores:[{name:'Sailing Lore',profRank:4,modifier:99}],feats:[{name:'Assurance (Sailing Lore)'}]} as unknown as CharacterSheet;
assert.equal(loreAssuranceResult(loreActor,'sailing'),17);
assert.equal(loreAssuranceResult(loreActor,'Warfare Lore'),undefined);
assert.equal(loreAssuranceResult({...loreActor,lores:[...loreActor.lores,...loreActor.lores]},'Sailing Lore'),undefined);
const loreHotspot={...h,alternateLore:{names:['Sailing'],dc:13}};
assert.equal(resolveExplorationAssurance(loreHotspot,[loreActor,expert],'auto')?.actor.id,'lore');
assert.equal(resolveExplorationAssurance(loreHotspot,[loreActor],'auto')?.label,'Sailing Lore');
assert.equal(resolveExplorationAssurance({...loreHotspot,isSecret:true,alternateLore:{names:['Sailing'],dc:1}},[expert,loreActor],'auto')?.actor.id,'expert');
assert.equal(resolveExplorationAssurance({...loreHotspot,isSecret:true,alternateLore:{names:['Sailing'],dc:100}},[expert,loreActor],'auto')?.actor.id,'expert');
assert.equal(resolveExplorationAssurance({...loreHotspot,alternateLore:{names:['Warfare'],dc:13}},[loreActor],'auto'),undefined);
console.log('Specific Lore Assurance and secret-check candidate independence passed.');

import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const improviser={...a,level:3,attributes:{int:2},skills:{arcana:{modifier:2,profRank:0}},feats:[classifyImportedFeat('Untrained Improvisation','General',3)]} as unknown as CharacterSheet;
assert.equal(explorationSkillModifier(improviser,'arcana'),3);
assert.equal(resolveExplorationCheck(h,[improviser],'a')?.modifier,3);
assert.equal(explorationSkillModifier({...improviser,level:5},'arcana'),6);
assert.equal(explorationSkillModifier({...improviser,level:7},'arcana'),9);
assert.equal(explorationSkillModifier({...improviser,skills:{...improviser.skills,arcana:{modifier:3,profRank:0}}},'arcana'),3);
assert.equal(explorationSkillModifier({...improviser,skills:{...improviser.skills,arcana:{modifier:7,profRank:2}}},'arcana'),7);
assert.equal(improviser.skills.arcana.profRank,0);
console.log('Exploration Untrained Improvisation check-only proficiency passed.');

const fastGymnast={...assuredGymnast,feats:[...assuredGymnast.feats,classifyImportedFeat('Quick Squeeze','Skill',1)]} as CharacterSheet;
assert.deepEqual(resolveSqueeze(fastGymnast,narrow,undefined,10),{ok:true,crossed:true,stuck:false,rounds:2,minutes:.2,degree:'criticalSuccess',total:109});
assert.deepEqual(resolveSqueeze(fastGymnast,{...narrow,distanceFt:65,dc:17},undefined,undefined,true),{ok:true,crossed:true,stuck:false,rounds:13,minutes:1.3,degree:'success',total:17});
assert.deepEqual(resolveSqueeze(fastGymnast,{...narrow,dc:27},undefined,undefined,true),{ok:true,crossed:false,stuck:true,minutes:1,degree:'criticalFailure',total:17});
assert.deepEqual(resolveSqueeze(fastGymnast,{...narrow,dc:17},stuck,undefined,true),{ok:true,crossed:false,stuck:false,minutes:1,degree:'success',total:17});
const legendaryGymnast={...fastGymnast,level:15,speedFt:30,skills:{...fastGymnast.skills,acrobatics:{modifier:99,profRank:8 as const}}};
assert.deepEqual(resolveSqueeze(legendaryGymnast,{...narrow,distanceFt:65,dc:33},undefined,undefined,true),{ok:true,crossed:true,stuck:false,rounds:3,minutes:.3,degree:'success',total:33});
assert.deepEqual(resolveSqueeze(legendaryGymnast,{...narrow,distanceFt:65,dc:23},undefined,undefined,true),{ok:true,crossed:true,stuck:false,rounds:3,minutes:.3,degree:'criticalSuccess',total:33});
const fakeQuick={...fastGymnast,feats:[...assuredGymnast.feats,{name:'Quick Squeeze'}]} as CharacterSheet;
assert.deepEqual(resolveSqueeze(fakeQuick,narrow,undefined,10),{ok:true,crossed:true,stuck:false,minutes:2,degree:'criticalSuccess',total:109});
assert.equal(resolveSqueeze({...legendaryGymnast,speedFt:0},narrow,undefined,10).ok,false);
console.log('Quick Squeeze: exact six-second clock, legendary Speed, source ownership and unchanged stuck checks passed.');

const hiddenA={...h,isSecret:true,dc:30,alternateLore:{names:['Azlanti'],dc:1}};
const hiddenB={...hiddenA,dc:1,alternateLore:{names:['Azlanti'],dc:30}};
assert.equal(resolveExplorationCheck(hiddenA,[a,b],'auto')?.actor.id,'a');
assert.equal(resolveExplorationCheck(hiddenB,[a,b],'auto')?.actor.id,'a');
assert.equal(resolveExplorationAssurance(animalHotspot,[assured,empathic],'auto'),undefined);

import {settleDowntimeActivity} from '../src/lib/campaignDowntime';
const budgetCampaign={...campaign,roster:[{...a,currentHp:1}],treasuryGp:0,downtimeLog:[]};
const firedJob={id:'job-1',timestamp:'2026-01-01T00:00:00Z',afterSessionNumber:4,characterId:a.id,characterName:'A',activityType:'earn_income' as const,daysSpent:1,summary:'Fired',goldDeltaGp:0};
const unconsciousBudget={...budgetCampaign,roster:[{...a,currentHp:0}]};
assert.equal(settleDowntimeActivity(unconsciousBudget,firedJob,0),unconsciousBudget);
const afterJob=settleDowntimeActivity(budgetCampaign,firedJob,0);
assert.equal(getDowntimeBudget(afterJob,afterJob.roster[0]).remaining,11);
assert.equal(afterJob.roster[0].downtimeCompletedSession,undefined);
assert.equal(settleDowntimeActivity(afterJob,firedJob,1),afterJob);
assert.equal(settleDowntimeActivity(afterJob,{...firedJob,id:'job-2',daysSpent:12},1),afterJob);
const laterJob={...firedJob,id:'job-3',daysSpent:3,goldDeltaGp:1.2};
assert.equal(settleDowntimeActivity(afterJob,laterJob,0),afterJob);
const afterLaterJob=settleDowntimeActivity(afterJob,laterJob,1);
assert.equal(afterLaterJob.treasuryGp,1.2);
assert.equal(getDowntimeBudget(afterLaterJob,afterLaterJob.roster[0]).remaining,8);
const project={...firedJob,id:'project',activityType:'downtime_project' as const,daysSpent:8};
const exhausted=settleDowntimeActivity(afterLaterJob,project,4);
assert.equal(exhausted.roster[0].downtimeCompletedSession,4);
assert.equal(getDowntimeBudget(exhausted,exhausted.roster[0]).remaining,0);

import {resolveExplorationAttempt,requiresExplorationCheck} from '../src/lib/campaignExploration';
assert.equal(requiresExplorationCheck(h),true);
assert.equal(resolveExplorationAttempt(h,undefined,()=>{throw Error('Missing check rolled');}),undefined);
const downActor={...a,currentHp:0};
assert.equal(resolveExplorationCheck(h,[downActor],'auto'),undefined);
const check=resolveExplorationCheck(h,[a],'auto')!;
const failedAttempt=resolveExplorationAttempt(h,check,()=>1)!;
assert.equal(failedAttempt.succeeded,false);
assert.notEqual(failedAttempt.narrative,h.outcomes.success);
const successAttempt=resolveExplorationAttempt(h,check,()=>20)!;
assert.equal(successAttempt.succeeded,true);
assert.equal(successAttempt.narrative,h.outcomes.success);
const fixedAttempt=resolveExplorationAttempt(h,check,()=>{throw Error('Fixed check rolled');},18)!;
assert.equal(fixedAttempt.succeeded,true);
assert.equal(fixedAttempt.check?.total,18);
assert.equal(commitHotspotResult(scene,result,h,'overwrite'),result);
assert.equal(commitHotspotResult(scene,result,other,'bypass'),result);

// A real published action-scoped source uses the same default-on registry in
// campaign exploration as it does in combat. The bonus must not leak to
// ordinary Athletics or to Assurance.
const climbHotspot:ExplorationHotspot={id:'hs-s5-reckon-rigging',label:'Climb the Mainmast',description:'Scale the wet shrouds',skill:'athletics',checkAction:'climb',dc:20,outcomes:{success:'Pennant raised',failure:'Use the deck halyard'}};
const naturalClimber={...a,id:'climber',level:3,currentHp:12,skills:{athletics:{modifier:8,profRank:2}},feats:[{id:'climber-feature',name:'Natural Climber',level:0,actions:'passive',publishedFeatSourceId:'ancestry-features:gZvgt5n5OYO3av2V'},{name:'Assurance (Athletics)'}]} as unknown as CharacterSheet;
const ordinaryClimber={...naturalClimber,id:'ordinary',feats:[],skills:{athletics:{modifier:9,profRank:2}}} as unknown as CharacterSheet;
const climbingCheck=resolveExplorationCheck(climbHotspot,[ordinaryClimber,naturalClimber],'auto')!;
assert.equal(climbingCheck.actor.id,'climber');
assert.equal(climbingCheck.modifier,10);
assert.equal(resolveExplorationAttempt(climbHotspot,climbingCheck,()=>10)?.succeeded,true);
assert.equal(resolveExplorationAttempt(climbHotspot,resolveExplorationCheck(climbHotspot,[ordinaryClimber],'auto'),()=>10)?.succeeded,false);
assert.equal(resolveExplorationCheck({...climbHotspot,checkAction:undefined},[naturalClimber],'auto')?.modifier,8);
assert.equal(resolveExplorationAssurance(climbHotspot,[naturalClimber],'auto')?.fixedTotal,15);
assert.equal(resolveExplorationCheck(climbHotspot,[{...naturalClimber,feats:[]}],'auto')?.modifier,8);
assert.equal(resolveExplorationCheck(climbHotspot,[{...naturalClimber,currentHp:0}],'auto'),undefined);
const malformedClimb={...climbHotspot,skill:'acrobatics' as const};
assert.equal(resolveExplorationCheck(malformedClimb,[naturalClimber],'auto'),undefined);
assert.equal(resolveExplorationAssurance(malformedClimb,[naturalClimber],'auto'),undefined);
assert.equal(resolveExplorationAttempt(malformedClimb,climbingCheck,()=>{throw Error('Invalid context rolled');}),undefined);
console.log('Campaign Climb: default-on action modifier, auto-selection, check resolution, scope and Assurance passed');

import {puzzleBypassChoices,resolvePuzzleBypass} from '../src/lib/campaignExploration';
import {bypassOutcome} from '../src/lib/optionalPuzzleMechanics';
import type {OptionalPuzzle} from '../src/types/pf2e';
const puzzle:OptionalPuzzle={id:'test-puzzle',title:'Glyph',prompt:'Read',dials:[],bypassSkill:'arcana',bypassDc:21,failureHint:'clue',setsFlagOnSolve:'solved',solveNarration:'Opened'};
const improvisingPuzzleActor={...improviser,currentHp:10};
const weakerPuzzleActor={...improvisingPuzzleActor,id:'weaker',feats:[]};
assert.equal(puzzleBypassChoices(puzzle,[weakerPuzzleActor,improvisingPuzzleActor]).rolled?.actor.id,improvisingPuzzleActor.id);
assert.equal(puzzleBypassChoices(puzzle,[{...improvisingPuzzleActor,currentHp:0},weakerPuzzleActor]).rolled?.actor.id,'weaker');
assert.equal(puzzleBypassChoices(puzzle,[{...improvisingPuzzleActor,currentHp:0}]).rolled,undefined);
assert.equal(resolvePuzzleBypass(puzzle,[{...improvisingPuzzleActor,currentHp:0}],()=>{throw Error('Incapacitated actor rolled');}),undefined);
assert.equal(resolvePuzzleBypass({...puzzle,bypassDc:undefined},[improvisingPuzzleActor],()=>{throw Error('Missing DC rolled');}),undefined);
assert.equal(resolvePuzzleBypass(puzzle,[improvisingPuzzleActor],()=>18)?.check.degree,'success');
assert.equal(resolvePuzzleBypass(puzzle,[weakerPuzzleActor],()=>18)?.check.degree,'failure');
const fixedPuzzle=resolvePuzzleBypass(puzzle,[assured],()=>{throw Error('Assurance rolled');},true)!;
assert.equal(fixedPuzzle.check.total,15);
assert.deepEqual(bypassOutcome(fixedPuzzle.check.degree,puzzle.failureHint),{solved:false,hint:'clue'});
assert.equal(resolvePuzzleBypass(puzzle,[weakerPuzzleActor],()=>{throw Error('Unowned Assurance rolled');},true),undefined);
assert.deepEqual(bypassOutcome(resolvePuzzleBypass(puzzle,[weakerPuzzleActor],()=>1)!.check.degree,puzzle.failureHint),{solved:false,hint:undefined});
console.log('Campaign puzzle bypass: native checks, live HP, check-only proficiency, Assurance and hint policy');

import {resolveDialogueCheck,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import type {DialogueOption} from '../src/types/pf2e';
const dialogue:DialogueOption={id:'test-dialogue',label:'Read the glyph',skill:'arcana',dc:21,isSecret:true,outcomes:{success:'True',failure:'Unclear',criticalFailure:'Misleading'}};
assert.equal(resolveDialogueCheck(dialogue,[weakerPuzzleActor,improvisingPuzzleActor],'auto')?.actor.id,improvisingPuzzleActor.id);
assert.equal(resolveDialogueCheck({...dialogue,dc:99},[weakerPuzzleActor,improvisingPuzzleActor],'auto')?.actor.id,improvisingPuzzleActor.id);
assert.equal(resolveDialogueAttempt(dialogue,[weakerPuzzleActor,improvisingPuzzleActor],'auto',()=>18)?.succeeded,true);
assert.equal(resolveDialogueAttempt(dialogue,[weakerPuzzleActor,improvisingPuzzleActor],'weaker',()=>18)?.succeeded,false);
assert.equal(resolveDialogueAttempt(dialogue,[weakerPuzzleActor],'auto',()=>1)?.narrative,'Misleading');
assert.equal(resolveDialogueAttempt({...dialogue,outcomes:{success:'Never reveal this'}},[weakerPuzzleActor],'auto',()=>1)?.narrative,'The investigation reveals nothing conclusive.');
assert.equal(resolveDialogueAttempt(dialogue,[{...improvisingPuzzleActor,currentHp:0}],'auto',()=>{throw Error('Downed speaker rolled');}),undefined);
assert.equal(resolveDialogueAttempt({...dialogue,dc:undefined},[improvisingPuzzleActor],'auto',()=>{throw Error('Missing DC rolled');}),undefined);
assert.equal(resolveDialogueAttempt({...dialogue,skill:undefined},[improvisingPuzzleActor],'auto',()=>{throw Error('Missing skill rolled');}),undefined);
console.log('Dialogue checks: native proficiency, speaker choice, secret DC independence and fail-closed outcomes');

const improvisingGymnast={...gymnast,id:'improvising-gymnast',level:5,currentHp:20,
 attributes:{dex:2},skills:{acrobatics:{modifier:2,profRank:0}},
 feats:[classifyImportedFeat('Clever Improviser','Ancestry',5)]} as unknown as CharacterSheet;
assert.deepEqual(squeezeEligibility(improvisingGymnast,narrow),{ok:true,requiresCheck:true,modifier:6});
assert.deepEqual(resolveSqueeze(improvisingGymnast,narrow,undefined,14),{ok:true,crossed:true,stuck:false,minutes:3,degree:'success',total:20});
assert.equal(squeezeEligibility(improvisingGymnast,{...narrow,minimumRank:6}).ok,false);
assert.equal(squeezeEligibility({...improvisingGymnast,feats:[]},narrow).ok,false);
assert.equal(resolveSqueeze(improvisingGymnast,narrow,undefined,undefined,true).ok,false);
assert.deepEqual(resolveSqueeze({...improvisingGymnast,size:'Small'},narrow,undefined),{ok:true,crossed:true,stuck:false,minutes:0});
console.log('Source-owned trained-only Squeeze permission, actual-rank limits, and projected check modifier passed');

import {canParticipate,bestChallengeActor,resolveChallengeCheck} from '../src/lib/campaigns/challengeChecks';
assert.equal(canParticipate({...a,currentHp:0}),false);
assert.equal(canParticipate({...a,persistentConditions:[{name:'Paralyzed'}]}),false);
assert.equal(bestChallengeActor([{...b,currentHp:0},{...a,currentHp:10}],'arcana')?.id,a.id);
assert.equal(resolveChallengeCheck({...a,currentHp:0},'athletics',15,()=>{throw Error('ineligible actor rolled')}),undefined);

const afflicted={...a,currentHp:10,persistentConditions:[{name:'Frightened' as const,value:1},{name:'Sickened' as const,value:2}]};
assert.equal(resolveExplorationCheck(h,[afflicted],'auto')?.modifier,6);
assert.equal(resolveChallengeCheck(afflicted,'arcana',18,()=>12)?.degree,'success');
assert.equal(resolveExplorationCheck(h,[{...afflicted,persistentConditions:[{name:'Paralyzed'}]}],'auto'),undefined);


import './session-illumination.cases';
import './session-oils.cases';
import './lock-shots.cases';

const contortRoot=classifyImportedFeat('Acrobat Dedication','Archetype',2);
const contortFeat=classifyImportedFeat('Contortionist','Archetype',4);
const contortChild={...classifyImportedFeat('Quick Squeeze','Feature',4),slot:'Granted by Contortionist'};
const contortExpert={...gymnast,level:4,speedFt:25,skills:{...gymnast.skills,acrobatics:{modifier:10,profRank:4 as const}},feats:[contortRoot,contortFeat,contortChild]};
const contortMaster={...contortExpert,level:7,skills:{...contortExpert.skills,acrobatics:{modifier:10,profRank:6 as const}}};
assert.deepEqual(resolveSqueeze(contortExpert,{...narrow,distanceFt:65},undefined,10),{ok:true,crossed:true,stuck:false,rounds:13,minutes:1.3,degree:'success',total:20});
assert.deepEqual(resolveSqueeze(contortMaster,{...narrow,distanceFt:65},undefined,10),{ok:true,crossed:true,stuck:false,rounds:3,minutes:.3,degree:'success',total:20});
assert.deepEqual(resolveSqueeze({...contortMaster,feats:[contortFeat,contortChild]},narrow,undefined,10),{ok:true,crossed:true,stuck:false,minutes:3,degree:'success',total:20});
assert.equal(resolveSqueeze({...contortMaster,speedFt:0},narrow,undefined,10).ok,false);
{
 const root=classifyImportedFeat('Scout Dedication','Archetype',2),speed=classifyImportedFeat("Scout's Speed",'Archetype',6);
 const scout={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',6)),source:'builder' as const,level:6,feats:[root,speed],speedFt:25,inventory:[],equipment:[],weapons:[],consumables:[]};
 const ally={...scout,feats:[]};
 assert.equal(explorationPartyTravelSpeed([scout]),45);
 assert.equal(explorationPartyTravelSpeed([scout,ally]),25);
 assert.equal(explorationPartyTravelSpeed([{...scout,level:5}]),25);
 assert.equal(explorationPartyTravelSpeed([{...scout,feats:[speed]}]),25);
 assert.equal(explorationPartyTravelSpeed([{...scout,source:'pathbuilder'}]),25);
 assert.equal(scoutMapTravelMinutes({x:0,y:0},{x:100,y:0},{widthFt:450},explorationPartyTravelSpeed([scout])),2);
}

import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
// Armored Regiment Training: source-owned travel relief applies to the party, not combat.
{
 const commander={...buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1)),speedFt:25,inventory:[],equipment:[],weapons:[],consumables:[],feats:[classifyImportedFeat('Armored Regiment Training','Class',1)]};
 const fighter={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2)),speedFt:25,attributes:{...commander.attributes,str:4},inventory:[{id:'plate',name:'Full Plate',category:'armor' as const,carryState:'worn' as const,quantity:1,bulk:4,equipmentSourceId:'equipment:Gq1cZWSKOtJhKd2p',bulkVerified:true}],equipment:[],weapons:[],consumables:[]};
 assert.equal(explorationPartyTravelSpeed([fighter]),20);
 assert.equal(explorationPartyTravelSpeed([commander,fighter]),25);
 assert.equal(explorationPartyTravelSpeed([{...commander,feats:[]},fighter]),20);
 assert.equal(explorationPartyTravelSpeed([{...commander,className:'Fighter'},fighter]),20);
 assert.equal(explorationPartyTravelSpeed([commander,{...fighter,speedFt:15}]),15);
 assert.equal(explorationPartyTravelSpeed([commander,{...fighter,persistentConditions:[{name:'Encumbered'}]}]),15);
 assert.equal(explorationPartyTravelSpeed([{...fighter,source:'pathbuilder',speedFt:20}]),20);
}

import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {addInventoryItem,setInventoryItemInvested,setInventoryItemCarryState} from '../src/lib/inventoryState';
import {explorationLoreModifier} from '../src/lib/rules/exploration/untrainedImprovisation';

{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',5));
 const lore=(name:string)=>({name,profRank:2 as const,modifier:base.attributes.int+7});
 const warfare=lore('Warfare Lore'),sailing=lore('Sailing Lore');
 const original={...base,lores:[warfare,sailing]};
 const equip=(pc:CharacterSheet,id:string)=>{
  const source=lookupEquipment(id)!;
  const acquired=addInventoryItem(pc,{name:source.n,equipmentSourceId:id,quantity:1,carryState:'stowed'});
  assert.ok(acquired.ok);
  const item=acquired.sheet.inventory!.find(i=>i.equipmentSourceId===id)!;
  assert.ok(item);
  const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
  assert.ok(invested.ok);
  return {pc:invested.sheet,itemId:item.id};
 };
 for(const [id,subject,other,bonus] of [
  ['equipment:SoafdwQVWhs26qsk',warfare,sailing,1],
  ['equipment:q6Wdgi5fE1zovsYh',warfare,sailing,1],
  ['equipment:KpXVjLp5JroHDz4v',sailing,warfare,1],
  ['equipment:Hrz5Uv7wG4UZCR4F',sailing,warfare,2],
 ] as const){
  const {pc,itemId}=equip(original,id);
  assert.equal(explorationLoreModifier(pc,subject),subject.modifier+bonus);
  assert.equal(explorationLoreModifier(pc,other),other.modifier);
  const stowed=setInventoryItemCarryState(pc,itemId,'stowed');
  assert.ok(stowed.ok);
  assert.equal(explorationLoreModifier(stowed.sheet,subject),subject.modifier);
  const alreadyIncluded={...subject,modifier:subject.modifier+bonus};
  assert.equal(explorationLoreModifier({...pc,lores:[alreadyIncluded,other]},alreadyIncluded),alreadyIncluded.modifier);
 }
 const epaulets=equip(original,'equipment:SoafdwQVWhs26qsk');
 const both=equip(epaulets.pc,'equipment:q6Wdgi5fE1zovsYh').pc;
 assert.equal(explorationLoreModifier(both,warfare),warfare.modifier+1);
 const loreHotspot={...h,alternateLore:{names:['Warfare'],dc:15}};
 const result=resolveExplorationCheck(loreHotspot,[both],both.id);
 assert.ok(result);
 // Direct production Lore modifier above covers the named alternative even
 // when the actor's normal skill is the better approach.
 console.log('Invested named Lore equipment: acquisition, scope, stacking, stowing and unknown base rejection.');
}

import {followExpertItemModifiers} from '../src/lib/rules/combat/encounterExplorationSetup';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
{
 const id='equipment:eRDtYkNm8lQHwo4g';
 const base={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',5)),id:'lazybones-follower',explorationActivity:'Follow the Expert' as const};
 const acquired=addInventoryItem(base,{name:'Lazybones Pendant',equipmentSourceId:id,quantity:1,carryState:'stowed'});
 assert.ok(acquired.ok);
 const item=acquired.sheet.inventory!.find(i=>i.equipmentSourceId===id)!;
 assert.ok(item);
 assert.deepEqual(followExpertItemModifiers(acquired.sheet),[]);
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const follower=invested.sheet;
 assert.deepEqual(followExpertItemModifiers(follower),[{source:id+':follow-the-expert',type:'item',value:1}]);
 const stowed=setInventoryItemCarryState(follower,item.id,'stowed');assert.ok(stowed.ok);
 assert.deepEqual(followExpertItemModifiers(stowed.sheet),[]);
 assert.deepEqual(followExpertItemModifiers({...follower,explorationActivity:'Scout'}),[]);
 assert.deepEqual(followExpertItemModifiers({...follower,source:'pathbuilder',passiveItemBase:undefined}),[]);
 assert.deepEqual(followExpertItemModifiers({...follower,inventory:[...follower.inventory!,follower.inventory!.find(i=>i.id===item.id)!]}),[]);
 const expertBase=buildCharacterSheetFromDraft(createRecommendedDraft('Rogue',5));
 const expert={...expertBase,id:'lazybones-expert',explorationActivity:'Avoid Notice' as const,skills:{...expertBase.skills,stealth:{...expertBase.skills.stealth,modifier:12,profRank:4 as const}}};
 const arena={id:'lazybones-arena',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:0}]} as never;
 const initiative=(pc:CharacterSheet,withExpert=true)=>initializeEncounterWithExploration(withExpert?[pc,expert]:[pc],arena,[],'none',[],{next:()=>.5}).combatants.find(c=>c.id==='comb-pc-'+pc.id)!.initiative;
 assert.equal(initiative(follower),initiative(stowed.sheet)+1);
 assert.equal(initiative(follower,false),initiative(stowed.sheet,false));
 // Quiet Allies uses a separate detection roll; the same legitimate item
 // contribution must reach the group check when the wearer is its lowest modifier.
 const quiet=classifyImportedFeat('Quiet Allies','Skill',2);
 const quietExpert={...expert,feats:[...expert.feats.filter(f=>f.name!=='Quiet Allies'),quiet],skills:{...expert.skills,stealth:{modifier:20,profRank:4 as const}}};
 const group=(pc:CharacterSheet)=>initializeEncounterWithExploration([pc,quietExpert],arena,[],'none',[],{next:()=>.5});
 const groupTotal=(pc:CharacterSheet)=>{
  const log=group(pc).explorationLogs.find(l=>l.summary==='Exploration · Quiet Allies');
  assert.ok(log,'owned Quiet Allies group check');
  const match=/detection \((\d+)\)/.exec(log.detail);
  assert.ok(match);
  return Number(match[1]);
 };
 assert.equal(groupTotal(follower),groupTotal(stowed.sheet)+1);
 console.log('Lazybones Pendant: physical investment, scoped Follow the Expert initiative and no-expert fallback.');
}
{
 // After You is a start-of-combat choice: the chosen swashbuckler goes last
 // with panache, recorded in the start evidence and replayed from it.
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Swashbuckler',2));
 const swash={...base,id:'after-you-swash',feats:[...base.feats,classifyImportedFeat('After You','Class',2)]};
 const other={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2)),id:'after-you-fighter'};
 const arena={id:'after-you-arena',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:0}]} as never;
 const start=(ids:string[])=>initializeEncounterWithExploration([swash,other],arena,[],'none',[],{next:()=>.99},ids).combatants;
 const chosen=start([swash.id]),plain=start([]);
 const me=chosen.find(c=>c.id==='comb-pc-'+swash.id)!,them=chosen.find(c=>c.id==='comb-pc-'+other.id)!;
 assert.ok(me.initiative<them.initiative,'After You goes last');
 assert.ok(me.conditions.some(c=>c.name==='Panache'));
 assert.ok(plain.find(c=>c.id==='comb-pc-'+swash.id)!.initiative>=them.initiative,'without the choice it rolls normally');
 assert.ok(!start([other.id]).find(c=>c.id==='comb-pc-'+other.id)!.conditions.some(c=>c.name==='Panache'),'only owners can choose it');
 console.log('After You: start-of-combat choice goes last with panache.');
}

 
// Action-scoped worn Perception bonuses must reach the actual secret
// campaign checks, not passive Perception or a different authored action.
import {challengePerceptionModifier as wornCampaignPerception} from '../src/lib/campaigns/challengeChecks';
{
 const plain={...a,level:5,currentHp:20,perception:8,equipment:[],feats:[],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]} as CharacterSheet;
 const chain={sourceId:'equipment:O6deRhRldwTqMP97',invested:false};
 const wings={sourceId:'equipment:NiO3YZ6e9RmajCS7',invested:true};
 const ring={sourceId:'equipment:hAPCk1A2a4kJDzhV',invested:true};
 const equipped=(name:string,rule:typeof chain)=>({...plain,equipment:[name],wornItemRules:[rule]});
 const chainOwner=equipped("Diviner's Nose Chain",chain);
 const wingOwner=equipped('Umbral Wings',wings);
 const ringOwner=equipped('Spiritsight Ring',ring);
 const seek:ExplorationHotspot={id:'worn-perception',label:'Inspect disguise',description:'Observe the traveler',checkAction:'detect-shapechanged-disguise',isSecret:true,dc:18,outcomes:{success:'Notice the disguise',failure:'No clue'}};
 const motive:ExplorationHotspot={...seek,checkAction:'sense-motive'};
 const check=(pc:CharacterSheet,hotspot:ExplorationHotspot)=>resolveExplorationCheck(hotspot,[pc],pc.id)?.modifier;
 assert.equal(check(chainOwner,seek),9);
 assert.equal(check(chainOwner,motive),9);
 assert.equal(check(wingOwner,seek),9);
 assert.equal(check(wingOwner,motive),8);
 assert.equal(check({...wingOwner,wornItemRules:[{...wings,invested:false}]},seek),8);
 assert.equal(check({...chainOwner,equipment:[]},motive),8);
 assert.equal(check({...chainOwner,wornItemRules:[]},seek),8);
 // Target-specific conditions cannot be invented from a generic Seek.
 assert.equal(check(ringOwner,seek),8);
 assert.equal(wornCampaignPerception(chainOwner),8);
 assert.equal(wornCampaignPerception(wingOwner),8);
 assert.equal(check({...plain,equipment:["Diviner's Nose Chain",'Umbral Wings'],wornItemRules:[chain,wings]},seek),9);
}

import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {projectPortableExplorationEffects} from '../src/lib/rules/integration/portableCompiledEffects';
{
 const def:CompiledEffectDefinition={source:{id:'spell:campaign-skill-fixture',name:'Campaign skill fixture',kind:'spell',origin:'test'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell:campaign-skill-fixture/rule:0',selectors:['arcana'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false}]};
 const owner={...improviser,currentHp:12};
 const state=activateCompiledEffect(emptyCompiledEffects(),def,{id:'campaign-skill',originId:'comb-pc-'+owner.id,recipientId:'comb-pc-'+owner.id,clock:{kind:'elapsed',nowSeconds:100}});
 const inventory={[owner.id]:{settledAtSeconds:118,state}};
 const project=(now:number)=>projectPortableExplorationEffects(inventory,[owner],now)[owner.id];
 const live={...owner,explorationCompiledEffects:project(159)};
 assert.equal(explorationSkillModifier(live,'arcana'),explorationSkillModifier(owner,'arcana')+2);
 assert.equal(resolveExplorationCheck(h,[live],owner.id)?.modifier,resolveExplorationCheck(h,[owner],owner.id)!.modifier+2);
 assert.equal(explorationSkillModifier({...live,explorationCompiledEffects:project(160)},'arcana'),explorationSkillModifier(owner,'arcana'));
 assert.equal(resolveExplorationAssurance(h,[{...assured,explorationCompiledEffects:project(159)}],assured.id)?.fixedTotal,15);
}


import {createStarterRoster as medicalBatchRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {classifyImportedFeat as medicalBatchFeat} from '../src/lib/pf2eCompendium';
import {vasodilationItemBonus,canUseVasodilation,unusualTreatmentChoices,settleUnusualTreatment} from '../src/lib/rules/exploration/medicineFeats';
import {newRestClock as medicalClock,advanceMinutes as advanceMedicalClock,recordUnusualTreatment,unusualTreatmentAvailable} from '../src/lib/restTracking';
{
 const base=medicalBatchRoster(1)[0];
 const medic={...base,level:2,currentHp:12,skills:{...base.skills,medicine:{profRank:4 as const,modifier:8}},feats:[medicalBatchFeat('Vasodilation','Skill',2),medicalBatchFeat('Unusual Treatment','Skill',2)]};
 assert.equal(vasodilationItemBonus(medic),1);
 assert.equal(canUseVasodilation(medic,1),false);
 assert.equal(vasodilationItemBonus({...medic,feats:[]}),0);
 const conditions:import('../src/types/pf2e').ConditionInstance[]=[{name:'Clumsy',value:2},{name:'Enfeebled',value:1},{name:'Drained',value:1}];
 assert.deepEqual(unusualTreatmentChoices(medic,conditions).map(c=>c.name),['Clumsy','Enfeebled']);
 assert.equal(settleUnusualTreatment(medic,conditions,'Clumsy',15,'success',true),undefined);
 assert.equal(settleUnusualTreatment(medic,conditions,'Clumsy',20,'failure',true),undefined);
 assert.deepEqual(settleUnusualTreatment(medic,conditions,'Clumsy',20,'success',true)?.find(c=>c.name==='Clumsy')?.value,1);
 const clock=recordUnusualTreatment(medicalClock(),'patient');
 assert.equal(unusualTreatmentAvailable(clock,'patient'),false);
 assert.equal(unusualTreatmentAvailable(clock,'other'),true);
 assert.equal(unusualTreatmentAvailable(advanceMedicalClock(clock,1440),'patient'),true);
 const master={...medic,level:7,skills:{...medic.skills,medicine:{profRank:6 as const,modifier:15}}};
 assert.equal(vasodilationItemBonus(master),2);
 assert.equal(unusualTreatmentChoices(master,conditions).find(c=>c.name==='Drained')?.dc,30);
}

// One explicitly authored group Hustle journey uses the ordinary scene clock.
import {groupHustleMinutes,settleHustleTravel,sceneTravel,PICK_UP_THE_PACE_SOURCE,CARAVAN_LEADER_SOURCE} from '../src/lib/campaigns/explorationTime';
{
 const base=medicalBatchRoster(1)[0];
 const traveler=(id:string,con:number):CharacterSheet=>({...base,id,level:3,currentHp:12,speedFt:25,attributes:{...base.attributes,con},persistentConditions:[],feats:[]});
 const slow=traveler('slow',0),leader=traveler('leader',2),hardy=traveler('hardy',4);
 const feat={...medicalBatchFeat('Pick up the Pace','General',3),publishedFeatSourceId:PICK_UP_THE_PACE_SOURCE};
 const qualified={...leader,feats:[feat]};
 assert.equal(groupHustleMinutes([slow,leader,hardy]),10);
 assert.equal(groupHustleMinutes([slow,qualified,hardy]),40);
 const caravanFeat={...medicalBatchFeat('Caravan Leader','General',11),publishedFeatSourceId:CARAVAN_LEADER_SOURCE};
 const caravan={...qualified,level:11,feats:[feat,caravanFeat]};
 assert.equal(groupHustleMinutes([slow,caravan,hardy]),60);
 assert.equal(groupHustleMinutes([slow,caravan,{...hardy,level:11,feats:[feat,caravanFeat]}]),60);
 assert.equal(groupHustleMinutes([slow,{...caravan,feats:[caravanFeat]},hardy]),10);
 assert.equal(groupHustleMinutes([slow,{...caravan,level:10},hardy]),40);
 assert.deepEqual(settleHustleTravel(240,[slow,caravan,hardy]),{minutes:180,hustleMinutes:60});
 assert.equal(groupHustleMinutes([slow,{...qualified,attributes:{...qualified.attributes,con:1}},hardy]),10);
 assert.equal(groupHustleMinutes([slow,{...qualified,feats:[{...feat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]},hardy]),10);
 assert.equal(groupHustleMinutes([slow,{...qualified,currentHp:0},hardy]),0);
 assert.equal(groupHustleMinutes([]),0);
 assert.deepEqual(settleHustleTravel(240,[slow,qualified,hardy]),{minutes:200,hustleMinutes:40});
 assert.deepEqual(settleHustleTravel(15,[slow,qualified,hardy]),{minutes:7.5,hustleMinutes:7.5});
 assert.deepEqual(settleHustleTravel(.1,[slow,qualified,hardy]),{minutes:.1,hustleMinutes:0});
 const from={id:'departure',type:'exploration',title:'Departure',location:'Lodge',narration:'',hotspots:[],nextNodeId:'arrival'} as const;
 const to={id:'arrival',type:'exploration',title:'Arrival',location:'Trail',narration:'',hotspots:[],travelMinutes:240,hustleFromNodeId:'departure',nextNodeId:'end'} as const;
 assert.equal(sceneTravel({...from,hotspots:[]},{...to,hotspots:[]},false,false,[slow,qualified,hardy]).minutes,200);
 assert.equal(sceneTravel({...from,hotspots:[]},{...to,hotspots:[],hustleFromNodeId:undefined},false,false,[slow,qualified,hardy]).minutes,240);
 assert.equal(sceneTravel({...from,hotspots:[]},{...to,hotspots:[]},true,false,[slow,qualified,hardy]).hustleMinutes,undefined);
 assert.equal(sceneTravel({...from,hotspots:[]},{...to,hotspots:[],travelFromMinutes:{departure:60}},false,false,[slow,qualified,hardy]).minutes,60);
}


import {grantPilgrimToken,pilgrimTokenInitiativePriority} from '../src/lib/rules/exploration/pilgrimToken';
import {finalizeEncounterInitiative} from '../src/lib/rules/combat/encounterEnemies';
import type {Combatant} from '../src/types/pf2e';
{
 const draft=createRecommendedDraft('Fighter',2);
 const created=buildCharacterSheetFromDraft({...draft,trainedSkills:['religion',...draft.trainedSkills.filter(s=>s!=='religion').slice(0,-1)],selectedFeats:[...draft.selectedFeats,"Pilgrim's Token"]});
 assert.ok(created.feats.some(f=>f.name==="Pilgrim's Token"));
 assert.ok(pilgrimTokenInitiativePriority(created),'Builder grants the free symbol on acquisition');
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const pc={...base,skills:{...base.skills,religion:{modifier:4,profRank:2 as const}},
  feats:[...base.feats,classifyImportedFeat("Pilgrim's Token",'Skill',1)]};
 const granted=grantPilgrimToken(pc);
 const token=granted.inventory!.find(i=>i.id==='pilgrim-token:'+pc.id)!;
 assert.equal(token.equipmentSourceId,'equipment:plplsXJsqrdqNQVI');
 assert.equal(grantPilgrimToken(granted).inventory!.length,granted.inventory!.length);
 assert.equal(pilgrimTokenInitiativePriority(granted),true);
 const dropped={...granted,inventory:granted.inventory!.map(i=>i.id===token.id?{...i,carryState:'dropped' as const}:i)};
 assert.equal(pilgrimTokenInitiativePriority(dropped),false);
 assert.equal(pilgrimTokenInitiativePriority({...granted,feats:[]}),false);
 const actor={id:'pc',sourceCharacterId:pc.id,side:'pc',initiative:15,focusSpells:[]} as unknown as Combatant;
 const foe={...actor,id:'foe',side:'enemy' as const,sourceCharacterId:undefined};
 const priority=new Set([granted].filter(pilgrimTokenInitiativePriority).map(p=>p.id));
 assert.equal(finalizeEncounterInitiative([foe,actor],priority)[0].id,'pc');
 assert.equal(finalizeEncounterInitiative([foe,actor],new Set([dropped].filter(pilgrimTokenInitiativePriority).map(p=>p.id)))[0].id,'foe');
 assert.equal(finalizeEncounterInitiative([{...foe,initiative:16},actor],priority)[0].id,'foe');
 console.log("Pilgrim's Token: free exact symbol, possession and initiative tie priority.");
}

import {arcaneSenseSpell,reconcileArcaneSense} from '../src/lib/rules/spellcasting/arcaneSense';
import {authoredUtilitySpellOptions,detectMagicExplorationRank} from '../src/lib/rules/exploration/utilitySpellAccess';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
{
 const draft=createRecommendedDraft('Fighter',2);
 const created=buildCharacterSheetFromDraft({...draft,trainedSkills:['arcana',...draft.trainedSkills.filter(s=>s!=='arcana').slice(0,-1)],selectedFeats:[...draft.selectedFeats,'Arcane Sense']});
 assert.ok(created.feats.some(f=>f.name==='Arcane Sense'));
 const spec={names:['Detect Magic'],minRank:0,minutes:1};
 const options=authoredUtilitySpellOptions(created,spec);
 assert.equal(options.length,1);
 const {option,rank}=options[0];
 assert.equal(rank,1);
 assert.equal(option.kind,'innate');
 assert.equal(option.spell.innateAtWill,true);
 assert.equal(detectMagicExplorationRank(created),1);
 const debit=planCastResources(created,{actorId:created.id,optionKey:option.key,rank});
 assert.ok(debit.ok);
 assert.deepEqual(debit.resources,{});
 assert.equal(authoredUtilitySpellOptions(created,{...spec,minRank:2}).length,0);
 assert.equal(authoredUtilitySpellOptions({...created,feats:[]},spec).length,0);
 assert.equal(detectMagicExplorationRank({...created,feats:[]}),0);
 assert.equal(reconcileArcaneSense(created).spellcasters.length,created.spellcasters.length);
 const master={...created,level:7,skills:{...created.skills,arcana:{profRank:6 as const,modifier:15}}};
 assert.equal(arcaneSenseSpell(master)?.rank,3);
 assert.equal(authoredUtilitySpellOptions(master,{...spec,minRank:3})[0]?.rank,3);
 assert.equal(arcaneSenseSpell({...master,level:15,skills:{...master.skills,arcana:{profRank:8,modifier:24}}})?.rank,4);
 console.log('Arcane Sense: fixed-rank at-will Detect Magic in authored utility exploration.');
}

import {prepareRootMagicGifts,rootMagicSaveBonus} from '../src/lib/rules/exploration/rootMagic';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData} from '../src/lib/rules/integration/nativeSaveResponses';
import {refreshDailyResources} from '../src/lib/dailyResources';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const root={...base,skills:{...base.skills,occultism:{modifier:6,profRank:4 as const}},feats:[...base.feats,classifyImportedFeat('Root Magic','Skill',1)]};
 const ally={...base,id:'root-magic-ally'};
 assert.equal(prepareRootMagicGifts([root,ally],{[root.id]:{rootMagicRecipientId:root.id}}),undefined);
 assert.equal(prepareRootMagicGifts([{...root,feats:[]},ally],{[root.id]:{rootMagicRecipientId:ally.id}}),undefined);
 const prepared=prepareRootMagicGifts([root,ally],{[root.id]:{rootMagicRecipientId:ally.id}})!;
 assert.equal(prepared[root.id].rootMagicGifted,true);
 assert.equal(prepared[ally.id].rootMagicWards?.[0].bonus,2);
 assert.equal(prepareRootMagicGifts([{...root,daily:prepared[root.id]},{...ally,daily:prepared[ally.id]}],{[root.id]:{rootMagicRecipientId:ally.id}}),undefined);
 const target={id:'target',sourceCharacterId:ally.id,side:'pc',defeated:false,daily:prepared[ally.id]} as Combatant;
 const ordinary={save:'will' as const,traits:['magical'],magical:true};
 const spell={...ordinary,spell:true};
 const resolve:Parameters<typeof resolveNativeSaveResponses>[2]=(_subject,natural,extra)=>({natural,rollTotal:natural+extra.reduce((a,m)=>a+m.value,0),dc:12,degree:natural+extra.reduce((a,m)=>a+m.value,0)>=12?'success':'failure'});
 const nonSpell=resolveNativeSaveResponses(target,ordinary,resolve,()=>10,undefined,false);
 assert.equal(nonSpell.degree,'failure');
 assert.equal(nonSpell.rootMagicSpent,undefined);
 const first=resolveNativeSaveResponses(target,spell,resolve,()=>10,undefined,false);
 assert.equal(first.degree,'success');
 assert.equal(first.rootMagicSpent,true);
 const spent=applyNativeSaveResponses([target],target.id,spell,saveResponseData(first),false)[0];
 assert.equal(rootMagicSaveBonus(spent,'spell'),0);
 assert.equal(resolveNativeSaveResponses(spent,spell,resolve,()=>10,undefined,false).degree,'failure');
 assert.throws(()=>applyNativeSaveResponses([spent],target.id,spell,saveResponseData(first),false),/Invalid Root Magic/);
 assert.equal(rootMagicSaveBonus(target,'haunt'),2);
 assert.equal(refreshDailyResources(root,prepared[root.id]).rootMagicGifted,undefined);
 assert.equal(refreshDailyResources(ally,prepared[ally.id]).rootMagicWards,undefined);
 console.log('Root Magic: daily ally gift, spell/haunt-only typed defense, single-use settlement and daily expiry.');
}

// A successful-sounding chronicle entry needs a success, and promised loot survives a failed check.
import {choiceRecorded} from '../src/lib/storyChoices';
import {hotspotYieldsLoot} from '../src/lib/campaignExploration';
import {resolveSceneRoute} from '../src/lib/campaigns/sceneRoutes';
import {validateSessionModule} from '../src/lib/campaigns/sessionValidation';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
assert.equal(choiceRecorded({},false),true);
assert.equal(choiceRecorded({onSuccessOnly:true},false),false);
assert.equal(choiceRecorded({onSuccessOnly:true},true),true);
assert.equal(hotspotYieldsLoot({},false,false),false);
assert.equal(hotspotYieldsLoot({lootOnFailure:true},false,false),true);
assert.equal(hotspotYieldsLoot({lootOnFailure:true},true,true),false);
const starstone=createInitialCampaignState().sessions;
for(const s of starstone)assert.deepEqual(validateSessionModule(s).errors,[],s.id);
const starstoneSession=(n:number)=>starstone.find(s=>s.sessionNumber===n)!;
const echoes=['s4_triangulation_cache_opened','s7_ballast_equalized','s14_scarab_hymn_sung','s18_escapement_synced','s23_stabilizer_pylons_tuned'],fork='s11_tuning_fork_claimed';
const chord=(flags:string[])=>resolveSceneRoute(starstoneSession(26),'node-s26-crown-antechamber-explore','node-s26-starlight-gallery-fight',flags).targetId==='node-s26-harmonic-concordance';
assert.equal(chord(echoes),true);
for(const missing of echoes){
 const four=echoes.filter(e=>e!==missing);
 assert.equal(chord([...four,fork]),true);
 assert.equal(chord([...four,'s26_first_age_crown_attuned']),false);
}
assert.equal(chord([...echoes.slice(0,3),fork,'s26_first_age_crown_attuned']),false);
const canal=(flags:string[])=>resolveSceneRoute(starstoneSession(3),'node-s3-canal-ledger-hijack','node-s3-vault-climax',flags).earned;
assert.ok(!canal(['s3_canal_barge_manifest','choice:s1_korvyn_fate:released']).includes('s3_lira_freed_ally'));
assert.ok(canal(['s3_canal_barge_manifest','s2_lira_bond_voided']).includes('s3_lira_freed_ally'));
console.log('Starstone cross-act payoff assertions passed');

{
 // A Lore that fits the task is used even where the author listed none, at the easier DC.
 const ghoul:ExplorationHotspot={id:'bites',label:'Examine the ghoul bites',description:'',skill:'religion',dc:18,outcomes:{success:'Fresh.'}};
 const knows=(name:string,profRank:2|4=2)=>({...a,lores:[{name,modifier:9,profRank}],skills:{...a.skills,religion:{modifier:1,profRank:0 as const}}});
 const found=resolveExplorationCheck(ghoul,[knows('Ghoul Lore')],'auto');
 assert.deepEqual([found?.label,found?.dc,found?.modifier],['Ghoul Lore',16,9]);
 assert.equal(resolveExplorationCheck(ghoul,[knows('Sailing Lore')],'auto')?.dc,18);
 assert.equal(resolveExplorationCheck(ghoul,[knows('Monster Lore')],'auto')?.dc,18);
 assert.equal(resolveExplorationCheck({...ghoul,label:'Pray over the ghoul'},[knows('Ghoul Lore')],'auto')?.dc,18);
 assert.equal(resolveExplorationCheck({...ghoul,requiredRank:2},[knows('Ghoul Lore')],'auto')?.label,undefined);
 assert.equal(resolveExplorationCheck({...ghoul,requiredRank:2},[knows('Ghoul Lore',4)],'auto')?.label,'Ghoul Lore');
 // The author's own DC stands.
 assert.equal(resolveExplorationCheck({...ghoul,alternateLore:{names:['Ghoul'],dc:12}},[knows('Ghoul Lore')],'auto')?.dc,12);
}
console.log('Fitting Lore assertions passed');
