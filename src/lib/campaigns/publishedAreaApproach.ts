import type {CharacterSheet,ExplorationScene,SessionModule} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {loadSessionProgress,saveSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {areaHazardAt} from '../../data/campaigns/starstone/areaHazardPlacements';
import {projectHazardCampaignActors} from './hazardCampaignActors';
import {initialSimpleHazardState,restoreSimpleHazardState} from '../rules/exploration/hazardState';
import type {HazardSettlementState} from '../rules/exploration/hazardSettlement';
import type {RuleSnapshot} from '../rules/core/transactions';
import type {Json,RandomSource} from '../rules/core/contracts';
import {equalJson} from '../rules/core/predicates';
import {bindPublishedAreaHazard} from '../rules/exploration/publishedAreaHazard';
import {moveThroughPublishedAreaHazard} from '../rules/integration/publishedAreaMovement';
import {dispatchCombatAction,standRequest} from '../rules/integration/basicCombatActions';
import {buildTileMap} from '../rules/combat/gridGeometry';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceMinutes} from '../restTracking';
import {awardHazardResolutionXp} from './hazardRewards';
const eq=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
export type AreaApproach={actorId:string;formation:'scout'|'close'};
function bound(scene:ExplorationScene,p:SavedSessionProgress){
 const a=areaHazardAt(scene.id);
 if(!a||p.currentNodeId!==scene.id||!p.restClock||p.frozenEncounter||p.complexHazardEncounter||p.pitEncounter&&!p.pitEncounter.resolved||
    Object.values(p.squeezeProgress??{}).some(s=>s.stuck)||Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||
    !scene.hazardPlacements?.some(h=>h.id===a.placement.id&&h.sourceId===a.placement.sourceId))return;
 const saved=p.simpleHazardStates?.[a.placement.id],state=saved===undefined?initialSimpleHazardState(a.geometry):restoreSimpleHazardState(a.geometry,saved);
 if(!state||state.phase!=='hidden'&&state.phase!=='discovered'||p.simpleHazardReceipts?.[a.placement.id])return;
 const board={encounter:a.board,responsesAuthorized:true as const};
 if(!bindPublishedAreaHazard(a.geometry,board))return;
 return {a,state,board};
}
const closePositions=[[4,3],[3,4],[4,4],[2,4],[2,2],[3,2],[4,2]];
function formationActors(p:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach){
 let follower=0;
 return projectHazardCampaignActors(p,party,pc=>{
  if(pc.id===choice.actorId)return {x:2,y:3,zFt:0};
  const i=follower++,pos=choice.formation==='close'?closePositions[i]:[8,i+1];
  return {x:pos[0],y:pos[1],zFt:0};
 });
}
export function areaApproachChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const b=bound(scene,p);
 if(!b||!party.length||party.length>8)return [];
 return party.flatMap(pc=>(['scout',...(party.length>1?['close']:[])] as AreaApproach['formation'][]).flatMap(formation=>{
  const choice={actorId:pc.id,formation},actors=formationActors(p,party,choice);
  return actors?.some(a=>a.sourceCharacterId===pc.id&&a.speedFt>=5)?[{choice,label:pc.name+(formation==='scout'?' · Scout alone':' · Lead close formation'),approachLabel:b.a.approachLabel}]:[];
 }));
}
/** The isolated exploration owner performs the actual paid Step, not a
 * direct position edit. Publish HP, one-use state, native hazard receipt,
 * clock and XP in the same parent save; no intermediate click can retrigger. */
export function planAreaApproach(session:SessionModule,p:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,tx:string,random:RandomSource){
 const scene=session.nodes[p.currentNodeId];
 if(scene?.type!=='exploration'||!tx||!areaApproachChoices(scene,p,party).some(c=>eq(c.choice,choice)))return;
 const b=bound(scene,p),actors=formationActors(p,party,choice);
 if(!b||!actors)return;
 const snapshot:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:b.state,combatants:actors}};
 const actorId='comb-pc-'+choice.actorId;
 const result=moveThroughPublishedAreaHazard(snapshot,b.a.geometry,b.board,0,actorId,{transactionId:tx,actorId,x:3,y:3,mode:'step'},random);
 if(!result?.triggered||result.snapshot.state.hazard.phase!=='spent')return;
 let nextActors=result.snapshot.state.combatants,stood=false;
 // Conscious creatures newly knocked prone stand before leaving the
 // isolated passage, using the existing native action (not condition deletion).
 for(const actor of nextActors){
  if(actor.defeated||actor.currentHp<=0||!actor.conditions.some(c=>c.name==='Prone')||actors.find(a=>a.id===actor.id)?.conditions.some(c=>c.name==='Prone'))continue;
  const child={revision:0,receipts:[],state:nextActors};
  const stand=dispatchCombatAction(child,standRequest(tx+':stand:'+actor.id,actor.id),0,{encounter:b.a.board,tileMap:buildTileMap(b.a.board.terrainTiles)},random);
  if(stand.route.route!=='resolver'||stand.route.result.status!=='completed'||stand.snapshot.pending)return;
  nextActors=stand.snapshot.state;stood=true;
 }
 const next=structuredClone(p);
 for(const actor of nextActors){
  const old=actors.find(a=>a.id===actor.id),id=actor.sourceCharacterId;
  if(!id||!old||!Object.hasOwn(next.partyHp,id))return;
  const v=settledEncounterVitality(actor);
  next.partyHp[id]=v.hp;
  // Existing ordinary exploration conditions survive. The native damage
  // owner supplies new vitality effects; standing already removed Prone.
  next.partyConditions={...next.partyConditions,[id]:actor.currentHp>0&&!actor.defeated?actor.conditions:v.conditions};
 }
 next.simpleHazardStates={...next.simpleHazardStates,[b.a.placement.id]:result.snapshot.state.hazard};
 next.simpleHazardReceipts={...next.simpleHazardReceipts,[b.a.placement.id]:result.receipt};
 next.restClock=advanceMinutes(next.restClock!,stood?.2:.1,'Approach '+b.a.approachLabel);
 return awardHazardResolutionXp(next,b.a.placement,party);
}
export async function commitAreaApproach(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,tx:string,random:RandomSource){
 let result:SavedSessionProgress|undefined;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!eq(live,expected))throw Error('Stale area hazard checkpoint');
  result=planAreaApproach(session,live,party,choice,tx,random);
  if(!result)throw Error('Area approach unavailable');
  saveSessionProgress(campaignId,session,result,draft);
 });
 return result!;
}
