import {challengeFlag,reserveChallengeCompletion} from '../src/lib/campaigns/challengeSettlement';
import {commitHotspotResult} from '../src/lib/campaignExploration';
import {sessionLaunchIssue,partyForSessionLaunch} from '../src/lib/campaigns/sessionLaunch';
import {usesMilestoneAdvancement} from '../src/lib/campaigns/milestoneAdvancement';
import {campaignRoadmap} from '../src/data/campaigns/definitions';
import {resolveSceneRoute,combatCompletionFlag,combatVictoryRecorded,authoredSceneTargets,sceneExitIssue} from '../src/lib/campaigns/sceneRoutes';
import {challengeReward,challengeMinutes,infiltrationMinutes} from '../src/lib/campaigns/challengeRewards';
import {hubSegmentsSpent,hubLeadAvailable} from '../src/lib/campaigns/hubProgress';
import {inlineDialogueKey,inlineDialogueSpeakers,resolveInlineDialogue} from '../src/lib/campaigns/inlineDialogue';
import assert from 'node:assert/strict';
import type {CampaignState,SessionModule,SessionNode} from '../src/types/pf2e';
import {validateSessionModule} from '../src/lib/campaigns/sessionValidation';
export function checkCampaignTraversal(campaign:CampaignState){
 for(const session of campaign.sessions){
  const report=validateSessionModule(session);
  assert.ok(report.stats.debriefFound,session.id+' has no reachable debrief');
  assert.deepEqual(report.errors.filter(e=>e.startsWith('No route to debrief:')),[],session.id);
  // Exercise actual authored gates with an abstract resolved-attempt state.
  // This deliberately does not assert that every party can execute every check.
  for(const node of Object.values(session.nodes)){
   const state={flags:[],visitedLeadIds:[],discoveredMarkerIds:[],hotspotResults:{}} as import('../src/lib/campaigns/sceneRoutes').SceneExitState;
   assert.ok(sceneExitIssue(session,node.id,'not-an-authored-node',state),node.id);
   if(node.type==='exploration'){
    let attempted:Record<string,string>={};
    for(const hotspot of node.hotspots)attempted=commitHotspotResult(node,attempted,hotspot,'Failed investigation');
    if((node.minHotspotsRequired??0)>0||node.requiredAttemptGroups?.length)assert.ok(sceneExitIssue(session,node.id,node.nextNodeId,state),node.id+' required investigation');
    assert.equal(sceneExitIssue(session,node.id,node.nextNodeId,{...state,hotspotResults:attempted}),undefined,node.id+' resolved approach exit');
   }else if(node.type==='combat'){
    assert.ok(sceneExitIssue(session,node.id,node.nextNodeId,state),node.id+' uncleared combat');
    assert.ok(sceneExitIssue(session,node.id,node.nextNodeId,{...state,flags:[node.victoryFlag]}),node.id+' shared story flag');
    assert.equal(sceneExitIssue(session,node.id,node.nextNodeId,{...state,flags:[combatCompletionFlag(session.id,node.id)]}),undefined);
    assert.equal(sceneExitIssue(session,node.id,node.nextNodeId,{...state,xpLedger:[{id:'xp-combat-'+node.id,category:'combat'}]}),undefined);
   }else if(node.type==='hub'){
    if((node.minTimeSegmentsRequired??0)>0)assert.ok(sceneExitIssue(session,node.id,node.climaxNodeId,state),node.id+' locked climax');
    for(const lead of node.leads){
     if(lead.targetNodeId===node.climaxNodeId||lead.targetNodeId===node.id)continue;
     const flags=[lead.requiresFlag,lead.hiddenUntilFlag].filter((f):f is string=>!!f);
     assert.ok(sceneExitIssue(session,node.id,lead.targetNodeId,{...state,flags}),node.id+' unreserved lead');
     if(lead.timeCostSegments<=node.maxTimeSegments)assert.equal(sceneExitIssue(session,node.id,lead.targetNodeId,{...state,flags},lead.id),undefined,node.id+' authorized lead');
    }
   }else if(node.type==='infiltration'||node.type==='influence'||node.type==='chase'){
    const targets=node.type==='infiltration'?[node.cleanNextNodeId,node.blownNextNodeId]:[node.nextNodeId];
    for(const target of targets)assert.ok(sceneExitIssue(session,node.id,target,state),node.id+' unresolved challenge');
    const receipt=reserveChallengeCompletion(node,node.id,state.flags,true)!;
    assert.ok(receipt.includes(challengeFlag(node.id)));
    assert.equal(reserveChallengeCompletion(node,node.id,receipt,true),undefined);
    assert.equal(reserveChallengeCompletion(node,'other',[],true),undefined);
    assert.equal(sceneExitIssue(session,node.id,targets[0],{...state,flags:receipt}),undefined);
    if(node.type==='infiltration'){
      assert.equal(sceneExitIssue(session,node.id,node.blownNextNodeId,{...state,flags:reserveChallengeCompletion(node,node.id,[],false)!}),undefined);
      if(targets[0]!==targets[1])assert.ok(sceneExitIssue(session,node.id,targets[1],{...state,flags:receipt}));
    }
   }
  }
 }
 const firstChapter=campaign.sessions[0];
 const party=campaign.roster.slice(0,4).map(p=>({...p,level:firstChapter.levelRange.min}));
 const open={...campaign,activeSessionId:null,completedSessions:[]};
 assert.equal(sessionLaunchIssue({...open,activeSessionId:firstChapter.id},firstChapter,[]),undefined);
 assert.ok(sessionLaunchIssue({...open,activeSessionId:'other'},firstChapter,party));
 assert.ok(sessionLaunchIssue(open,firstChapter,[]));
 assert.ok(sessionLaunchIssue({...open,completedSessions:[{sessionId:firstChapter.id,sessionNumber:firstChapter.sessionNumber} as CampaignState['completedSessions'][number]]},firstChapter,party));
 if(usesMilestoneAdvancement(open)){
  // Launch, including the post-debrief continue path, must not even call the
  // legacy auto-advance function. It receives the actual character records.
  const lower=party.map(p=>({...p,level:firstChapter.levelRange.min-1,pendingLevelUp:true}));
  const result=partyForSessionLaunch(open,lower,()=>{throw Error('Implicit level-up');});
  assert.deepEqual(result,lower);
  assert.equal(result[0],lower[0]);
  assert.match(sessionLaunchIssue(open,firstChapter,result)??'',/required level-up/);
  assert.equal(sessionLaunchIssue(open,firstChapter,party),undefined);
  const numbers=[...new Set([...campaignRoadmap(open).flatMap(a=>a.chapters.map(c=>c.sessionNumber)),...open.sessions.map(s=>s.sessionNumber)])];
  const finished={...open,completedSessions:numbers.map(sessionNumber=>({sessionId:'complete-'+sessionNumber,sessionNumber} as CampaignState['completedSessions'][number]))};
  const imaginary={...firstChapter,id:'after-finale',sessionNumber:Math.max(...numbers)+1};
  assert.match(sessionLaunchIssue(finished,imaginary,party)??'',/campaign is complete/);
 }else{
  let calls=0;
  assert.deepEqual(partyForSessionLaunch(open,party,p=>{calls++;return p;}),party);
  assert.equal(calls,party.length);
 }
 const actor=campaign.roster[0];
 const opt={id:'topic',label:'Question',outcomes:{success:'Answer'}};
 assert.notEqual(inlineDialogueKey('a','m',opt,actor),inlineDialogueKey('b','m',opt,actor));
 assert.notEqual(inlineDialogueKey('a','m',opt,actor),inlineDialogueKey('a','n',opt,actor));
 assert.equal(resolveInlineDialogue(opt,[{...actor,currentHp:0}],'auto',()=>{throw Error('invalid roll');}),undefined);
 assert.equal(resolveInlineDialogue(opt,[{...actor,currentHp:1,persistentConditions:[]}],'auto',()=>{throw Error('no roll');})?.text,'Answer');
 const individual={...opt,choice:{id:'individual',value:'yes',summary:'Answered',scope:'character' as const}};
 const another={...actor,id:'another',currentHp:1,persistentConditions:[]};
 const ready={...actor,currentHp:1,persistentConditions:[]};
 const resultKey=inlineDialogueKey('scene','marker',individual,ready);
 const answered={[resultKey]:{sceneId:'scene',markerId:'marker',speaker:'NPC',question:'Question',pcName:ready.name,text:'Answer'}};
 assert.deepEqual(inlineDialogueSpeakers('scene','marker',individual,[ready,another],answered,[]).map(p=>p.id),['another']);
 assert.equal(inlineDialogueSpeakers('scene','other',individual,[ready,another],answered,[]).length,2);
 const session=campaign.sessions[0];
 const node=(id:string,nextNodeId:string)=>({id,type:'exploration',title:id,location:id,narration:'',hotspots:[],nextNodeId} as unknown as SessionNode);
 const debrief=Object.values(session.nodes).find(n=>n.type==='debrief')!;
 const sample={...session,startNodeId:'start',alternateRoutes:[{fromNodeId:'start',defaultTargetId:debrief.id,targetNodeId:'loop',requiresFlag:'test'}],nodes:{start:node('start',debrief.id),loop:node('loop','loop'),[debrief.id]:debrief}} as unknown as SessionModule;
 const report=validateSessionModule(sample);
 assert.equal(report.stats.debriefFound,true);
 assert.ok(report.errors.some(e=>e==='No route to debrief: loop.'));
 assert.equal(report.valid,false);
 const start={...sample.nodes.start,derivedFlags:[{requiresAll:['second'],setsFlag:'test'},{requiresAll:['first'],setsFlag:'second'}]} as SessionNode;
 const routed={...sample,nodes:{...sample.nodes,start}};
 assert.equal(resolveSceneRoute(routed,'start',debrief.id,[]).targetId,debrief.id);
 assert.equal(resolveSceneRoute(routed,'start',debrief.id,['first']).targetId,'loop');
 assert.deepEqual(resolveSceneRoute(routed,'start',debrief.id,['first']).earned,['second','test']);
 assert.deepEqual(resolveSceneRoute(routed,'start','loop',['first']).earned,[]);
 const impossible={...sample,nodes:{...sample.nodes,start:{...sample.nodes.start,minHotspotsRequired:1}}} as SessionModule;
 assert.ok(validateSessionModule(impossible).errors.some(e=>e.startsWith('Impossible investigation minimum:')));
}

export function checkHubBudget(){
 const lead={id:'one',timeCostSegments:2,requiresFlag:'found'} as import('../src/types/pf2e').HubLead;
 const hub={type:'hub',maxTimeSegments:2,leads:[lead]} as import('../src/types/pf2e').HubScene;
 assert.equal(hubSegmentsSpent(hub,['other']),0);
 assert.equal(hubSegmentsSpent(hub,['one','one']),2);
 assert.equal(hubLeadAvailable(hub,lead,[],[]),false);
 assert.equal(hubLeadAvailable(hub,lead,[],['found']),true);
 assert.equal(hubLeadAvailable(hub,{...lead,id:'two'},['one'],['found']),false);
 assert.equal(hubLeadAvailable(hub,lead,['one'],['found']),true);
 assert.equal(hubLeadAvailable(hub,{...lead,hiddenUntilFlag:'secret'},[],['found']),false);
}
checkHubBudget();

const influence={type:'influence',id:'node-s3-dock-influence',title:'Parley'} as import('../src/types/pf2e').InfluenceScene;
assert.equal(challengeReward({campaignDefinitionId:'starstone-echoes'},influence).xp,80);
assert.equal(challengeReward({campaignDefinitionId:'custom'},influence).xp,30);
assert.equal(challengeReward({campaignDefinitionId:'custom'},{...influence,xpReward:0}).xp,0);
assert.equal(challengeMinutes({...influence,durationMinutes:1.5}),1.5);
const infil={type:'infiltration',id:'test',title:'Test',beatMinutes:2,cleanXpReward:75,blownXpReward:15} as import('../src/types/pf2e').InfiltrationScene;
assert.equal(challengeReward({campaignDefinitionId:'custom'},infil,true).xp,75);
assert.equal(challengeReward({campaignDefinitionId:'custom'},infil,false).xp,15);
assert.equal(infiltrationMinutes(infil,2),4);

const cleared=combatCompletionFlag('session-a','encounter-a');
assert.equal(combatVictoryRecorded('session-a','encounter-a',[cleared],[]),true);
assert.equal(combatVictoryRecorded('session-b','encounter-a',[cleared],[]),false);
assert.equal(combatVictoryRecorded('session-a','encounter-b',[cleared,'shared_story_flag'],[]),false);
assert.equal(combatVictoryRecorded('session-a','encounter-a',[],[{id:'xp-combat-encounter-a',category:'combat'}]),true);
assert.equal(combatVictoryRecorded('session-a','encounter-a',[],[{id:'xp-combat-encounter-a',category:'accomplishment'}]),false);

import {dialogueAttemptKey,dialogueOptionAsked,availableDialogueSpeakers} from '../src/lib/storyChoices';
import type {StoryChoiceRecord} from '../src/types/pf2e';
const decision={id:'oath',choice:{id:'oath-choice',value:'accept',summary:'Accepted',scope:'character' as const}};
const speakers=[{id:'one'},{id:'two'}];
const attempts=[dialogueAttemptKey(decision,'one')];
assert.equal(dialogueOptionAsked(decision,attempts,'one'),true);
assert.equal(dialogueOptionAsked(decision,attempts,'two'),false);
assert.deepEqual(availableDialogueSpeakers(decision,speakers,attempts,[]),[speakers[1]]);
const recorded=[{choiceId:'oath-choice',characterId:'one'} as StoryChoiceRecord];
assert.deepEqual(availableDialogueSpeakers(decision,speakers,['oath'],recorded),[speakers[1]]);
assert.deepEqual(availableDialogueSpeakers({...decision,choice:{...decision.choice,scope:'party'}},speakers,[],recorded),[]);
assert.deepEqual(availableDialogueSpeakers({id:'oath'},speakers,['oath'],[]),[]);

const gateModule={nodes:{
 hub:{id:'hub',type:'hub',minTimeSegmentsRequired:1,maxTimeSegments:2,leads:[{id:'lead',targetNodeId:'search',timeCostSegments:1,requiresFlag:'permission'}],climaxNodeId:'finish'},
 search:{id:'search',type:'exploration',nextNodeId:'hub',hotspots:[],mapConfig:{markers:[{id:'secret',kind:'exit',targetNodeId:'finish',hiddenUntilAnyFlag:['secret-found']}]}},
 finish:{id:'finish',type:'debrief'},unrelated:{id:'unrelated',type:'debrief'}
}} as unknown as SessionModule;
const gateState={flags:[],visitedLeadIds:[],discoveredMarkerIds:[],hotspotResults:{}};
assert.ok(sceneExitIssue(gateModule,'hub','finish',gateState));
assert.ok(sceneExitIssue(gateModule,'hub','search',gateState,'lead'));
assert.ok(sceneExitIssue(gateModule,'hub','search',{...gateState,flags:['permission']}));
assert.equal(sceneExitIssue(gateModule,'hub','search',{...gateState,flags:['permission']},'lead'),undefined);
assert.equal(sceneExitIssue(gateModule,'hub','finish',{...gateState,visitedLeadIds:['lead']}),undefined);
assert.ok(sceneExitIssue(gateModule,'search','finish',gateState));
assert.equal(sceneExitIssue(gateModule,'search','finish',{...gateState,flags:['secret-found']}),undefined);
assert.ok(sceneExitIssue(gateModule,'search','unrelated',gateState));
assert.deepEqual(authoredSceneTargets(gateModule.nodes.search),['hub','finish']);
