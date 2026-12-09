import {hubSegmentsSpent,hubLeadAvailable} from '../src/lib/campaigns/hubProgress';
import {inlineDialogueKey,resolveInlineDialogue} from '../src/lib/campaigns/inlineDialogue';
import assert from 'node:assert/strict';
import type {CampaignState,SessionModule,SessionNode} from '../src/types/pf2e';
import {validateSessionModule} from '../src/lib/campaigns/sessionValidation';
export function checkCampaignTraversal(campaign:CampaignState){
 for(const session of campaign.sessions){
  const report=validateSessionModule(session);
  assert.ok(report.stats.debriefFound,session.id+' has no reachable debrief');
  assert.deepEqual(report.errors.filter(e=>e.startsWith('No route to debrief:')),[],session.id);
 }
 const actor=campaign.roster[0];
 const opt={id:'topic',label:'Question',outcomes:{success:'Answer'}};
 assert.notEqual(inlineDialogueKey('a','m',opt,actor),inlineDialogueKey('b','m',opt,actor));
 assert.notEqual(inlineDialogueKey('a','m',opt,actor),inlineDialogueKey('a','n',opt,actor));
 assert.equal(resolveInlineDialogue(opt,[{...actor,currentHp:0}],'auto',()=>{throw Error('invalid roll');}),undefined);
 assert.equal(resolveInlineDialogue(opt,[{...actor,currentHp:1,persistentConditions:[]}],'auto',()=>{throw Error('no roll');})?.text,'Answer');
 const session=campaign.sessions[0];
 const node=(id:string,nextNodeId:string)=>({id,type:'exploration',title:id,location:id,narration:'',hotspots:[],nextNodeId} as unknown as SessionNode);
 const debrief=Object.values(session.nodes).find(n=>n.type==='debrief')!;
 const sample={...session,startNodeId:'start',alternateRoutes:[{fromNodeId:'start',defaultTargetId:debrief.id,targetNodeId:'loop',requiresFlag:'test'}],nodes:{start:node('start',debrief.id),loop:node('loop','loop'),[debrief.id]:debrief}} as unknown as SessionModule;
 const report=validateSessionModule(sample);
 assert.equal(report.stats.debriefFound,true);
 assert.ok(report.errors.some(e=>e==='No route to debrief: loop.'));
 assert.equal(report.valid,false);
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
