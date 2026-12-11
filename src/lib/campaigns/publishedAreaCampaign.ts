import type {CharacterSheet,Combatant,CombatEncounterData,ExplorationScene,SessionModule} from '../../types/pf2e';
import {STARSTONE_AREA_HAZARD_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';
import {projectHazardCampaignActors} from './hazardCampaignActors';
import {initialSimpleHazardState,restoreSimpleHazardState} from '../rules/exploration/hazardState';
import {bindPublishedAreaHazard} from '../rules/exploration/publishedAreaHazard';
import {moveThroughPublishedAreaHazard} from '../rules/integration/publishedAreaMovement';
import {dispatchCombatAction,standRequest} from '../rules/integration/basicCombatActions';
import {buildTileMap} from '../rules/combat/gridGeometry';
import type {RuleSnapshot} from '../rules/core/transactions';
import type {HazardSettlementState} from '../rules/exploration/hazardSettlement';
import type {Json,RandomSource} from '../rules/core/contracts';
import {equalJson} from '../rules/core/predicates';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceMinutes,isFatiguedFromAwakeTime} from '../restTracking';
import {awardHazardResolutionXp} from './hazardRewards';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';

export type AreaApproach={actorId:string;formation:'scout'|'close'};
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
function area(scene:ExplorationScene){
 const placements=(scene.hazardPlacements??[]).filter(p=>STARSTONE_AREA_HAZARD_BINDINGS[p.id]?.sceneId===scene.id);
 if(placements.length!==1)return;
 const placement=placements[0],binding=STARSTONE_AREA_HAZARD_BINDINGS[placement.id];
 if(placement.sourceId!==binding.sourceId||placement.complex)return;
 const board={encounter:{id:binding.boardId,gridWidth:12,gridHeight:12,terrainTiles:[]} as unknown as CombatEncounterData,responsesAuthorized:true as const};
 const compiled=bindPublishedAreaHazard(binding,board);
 if(!compiled||compiled.triggerId!==binding.triggerId)return;
 return {placement,binding,board};
}
type Bound=NonNullable<ReturnType<typeof area>>;
function available(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const bound=area(scene);
 if(!bound||scene.id!==p.currentNodeId||!p.restClock||p.frozenEncounter||p.complexHazardEncounter||p.pitEncounter&&!p.pitEncounter.resolved||
 Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||Object.values(p.squeezeProgress??{}).some(s=>s.stuck)||p.simpleHazardReceipts?.[bound.placement.id])return;
 const raw=p.simpleHazardStates?.[bound.placement.id],state=raw===undefined?initialSimpleHazardState(bound.binding):restoreSimpleHazardState(bound.binding,raw);
 if(!state||state.phase!=='hidden'&&state.phase!=='discovered')return;
 if(!projectHazardCampaignActors(p,party,(_pc,i)=>({x:8,y:i+1,zFt:0})))return;
 return {bound,state};
}
export function areaApproachChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 if(!available(scene,p,party))return [];
 return party.flatMap(pc=>[{action:{actorId:pc.id,formation:'scout' as const},label:pc.name+' · Approach alone'},
  ...(party.length>1?[{action:{actorId:pc.id,formation:'close' as const},label:pc.name+' · Lead close formation'}]:[])]);
}
/** The outer ledge is always outside the widest published area. Close
 * formation is fixed map geometry, never a player-selected recipient list.
 * Only the lead creature takes the ordinary paid Step across the tripwire. */
function approachActors(p:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,bound:Bound){
 const other=party.filter(pc=>pc.id!==choice.actorId).map(pc=>pc.id);
 const near=[[4,3],[3,4],[4,4],[5,3],[5,4],[3,5],[4,5]];
 return projectHazardCampaignActors(p,party,pc=>{
  if(pc.id===choice.actorId)return {x:2,y:3,zFt:0};
  const i=other.indexOf(pc.id),position=choice.formation==='close'?near[i]:[8,i+1];
  return {x:position[0],y:position[1],zFt:0};
 });
}
export function planAreaApproach(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,tx:string,random:RandomSource){
 const scene=session.nodes[progress.currentNodeId];
 if(scene?.type!=='exploration'||typeof tx!=='string'||!tx||tx.length>200||!areaApproachChoices(scene,progress,party).some(c=>equal(c.action,choice)))return;
 const ready=available(scene,progress,party);
 if(!ready)return;
 const {bound,state}=ready,actors=approachActors(progress,party,choice,bound);
 if(!actors)return;
 const targetId='comb-pc-'+choice.actorId;
 const snapshot:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:state,combatants:actors}};
 const result=moveThroughPublishedAreaHazard(snapshot,bound.binding,bound.board,0,targetId,{transactionId:tx,actorId:targetId,x:3,y:3,mode:'step'},random);
 if(!result?.triggered||result.snapshot.state.hazard.phase!=='spent'||result.receipt.request.id!==tx+':hazard')return;
 // End the isolated one-shot chamber, not an ongoing combat. If Steam Vents
 // left a conscious PC Prone, use the ordinary Stand action before leaving
 // the chamber. Downed actors retain the native vitality consequences.
 let native={revision:result.snapshot.revision,receipts:result.snapshot.receipts,state:result.snapshot.state.combatants};
 const geometry={encounter:bound.board.encounter,tileMap:buildTileMap(bound.board.encounter.terrainTiles)};
 for(const a of native.state){
  if(a.defeated||a.currentHp<=0||!a.conditions.some(c=>c.name==='Prone'))continue;
  const stand=dispatchCombatAction(native,standRequest(tx+':stand:'+a.id,a.id),native.revision,geometry,random);
  if(stand.route.route!=='resolver'||stand.route.result.status!=='completed'||stand.snapshot.pending||stand.snapshot.state.find(c=>c.id===a.id)?.conditions.some(c=>c.name==='Prone'))return;
  native=stand.snapshot;
 }
 const hp={...progress.partyHp},conditions={...progress.partyConditions};
 const clock=advanceMinutes(progress.restClock!,.1,'Optional hazard approach');
 for(const actor of native.state){
  const id=actor.sourceCharacterId,original=actors.find(a=>a.id===actor.id);
  if(!id||!original||!Object.hasOwn(hp,id)||actor.tempHp!==0)return;
  const v=settledEncounterVitality(actor);
  hp[id]=v.hp;
  // Preserve the existing exploration conditions, including unrelated
  // penalties that normal encounter-exit filtering would otherwise drop.
  conditions[id]=actor.currentHp>0&&!actor.defeated?structuredClone(actor.conditions):
   [...original.conditions.filter(c=>!v.conditions.some(k=>k.name===c.name)),...v.conditions];
  if(!isFatiguedFromAwakeTime(progress.restClock!,id)&&isFatiguedFromAwakeTime(clock,id)&&!conditions[id].some(c=>c.name==='Fatigued'))conditions[id].push({name:'Fatigued'});
 }
 const next:SavedSessionProgress={...progress,partyHp:hp,partyConditions:conditions,restClock:clock,
  simpleHazardStates:{...progress.simpleHazardStates,[bound.placement.id]:result.snapshot.state.hazard},
  simpleHazardReceipts:{...progress.simpleHazardReceipts,[bound.placement.id]:result.receipt}};
 const rewarded=awardHazardResolutionXp(next,bound.placement,party);
 if(!rewarded)return;
 return {progress:rewarded,receipt:result.receipt,receipts:native.receipts};
}
export async function commitAreaApproach(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,tx:string,random:RandomSource){
 let result:ReturnType<typeof planAreaApproach>;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!equal(live,expected))throw Error('Stale area hazard checkpoint');
  result=planAreaApproach(session,live,party,choice,tx,random);
  if(!result)throw Error('Area approach unavailable');
  saveSessionProgress(campaignId,session,result.progress,draft);
 });
 return result!;
}
