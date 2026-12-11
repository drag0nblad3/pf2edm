import type {CharacterSheet,Combatant,CombatEncounterData,ExplorationScene,SessionModule} from '../../types/pf2e';
import type {RandomSource,Json} from '../rules/core/contracts';
import type {RuleSnapshot} from '../rules/core/transactions';
import {equalJson} from '../rules/core/predicates';
import {STARSTONE_NOOSE_PLACEMENT as placement} from '../../data/campaigns/starstone/hazardPlacements';
import {ordinaryHazardActor} from './sideOfficeHazard';
import {defaultAncestrySize,buildTileMap} from '../rules/combat/gridGeometry';
import {dispatchCombatAction,moveRequest} from '../rules/integration/basicCombatActions';
import {executePublishedNooseReaction} from '../rules/integration/publishedNooseReaction';
import {enemyEscapeRequest,nativeEnemyEscapeChoice} from '../rules/integration/enemyEscape';
import {executeEndTurn,endTurnRequest} from '../rules/integration/nativeTurnBoundary';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceMinutes} from '../restTracking';
import {hazardPartyLevel,awardHazardResolutionXp} from './hazardRewards';
import {restoreSimpleHazardState} from '../rules/exploration/hazardState';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';

export interface NooseEncounter{scoutId:string;round:number;snapshot:RuleSnapshot<Combatant[]>}
export type NooseAction={kind:'enter';actorId:string}|{kind:'escape'|'end'};
const board={id:'culvert-noose-alcove',gridWidth:8,gridHeight:6,terrainTiles:[]} as unknown as CombatEncounterData;
const tiles=buildTileMap(board.terrainTiles);
const eq=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
const bound=(scene:ExplorationScene)=>scene.id===placement.sceneId?scene.hazardPlacements?.find(h=>h.id===placement.placementId&&h.sourceId===placement.sourceId):undefined;
const hold=(actor:Combatant)=>actor.conditions.find(c=>c.name==='Grabbed'&&c.sourceId===placement.placementId&&c.environmentalRestraint?.sourceId===placement.sourceId&&c.environmentalRestraint.suspension);
function project(p:SavedSessionProgress,pc:CharacterSheet){
 const a=ordinaryHazardActor(p,pc),size=defaultAncestrySize(pc.ancestry);
 if(!a||pc.companions?.length||!['Tiny','Small','Medium'].includes(size))return;
 return {...a.actor,size,x:2,y:3,zFt:0,diagonalStepsThisTurn:0,skillRanks:Object.fromEntries(Object.entries(pc.skills).map(([id,s])=>[id,s.profRank]))};
}
export function nooseChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const choices:{action:NooseAction;label:string}[]=[];
 if(!bound(scene)||scene.id!==p.currentNodeId||!p.restClock||hazardPartyLevel(p,party)===undefined||p.frozenEncounter||p.complexHazardEncounter||p.pitEncounter&&!p.pitEncounter.resolved||
 Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||Object.values(p.squeezeProgress??{}).some(s=>s.stuck))return choices;
 if(p.nooseEncounter){
  const e=p.nooseEncounter,actor=e.snapshot.state[0];
  if(!actor||actor.defeated||actor.currentHp<=0||!hold(actor))return choices;
  if(actor.actionsRemaining>0&&nativeEnemyEscapeChoice(e.snapshot.state,actor.id))choices.push({action:{kind:'escape'},label:'Escape DC 22 (1 action)'});
  choices.push({action:{kind:'end'},label:'End turn'});
  return choices;
 }
 const raw=p.simpleHazardStates?.[placement.placementId],state=raw&&restoreSimpleHazardState(placement,raw);
 if(raw&&(!state||state.phase!=='hidden'&&state.phase!=='discovered')||p.simpleHazardReceipts?.[placement.placementId])return choices;
 for(const pc of party)if(project(p,pc))choices.push({action:{kind:'enter',actorId:pc.id},label:pc.name+' · Enter culvert alcove'});
 return choices;
}
export function nooseCheckpointIssue(session:SessionModule,p:SavedSessionProgress,ids:readonly string[]){
 const e=p.nooseEncounter;if(!e)return;
 const scene=session.nodes[p.currentNodeId],s=e.snapshot,actor=s?.state?.[0],h=p.simpleHazardStates?.[placement.placementId],r=p.simpleHazardReceipts?.[placement.placementId];
 if(scene?.type!=='exploration'||!bound(scene)||!p.restClock||!ids.includes(e.scoutId)||!Number.isSafeInteger(e.round)||e.round<1||!s||s.pending||
 !Array.isArray(s.receipts)||s.revision!==s.receipts.length||!Array.isArray(s.state)||s.state.length!==1||!actor||actor.id!=='comb-pc-'+e.scoutId||actor.sourceCharacterId!==e.scoutId||
 actor.currentHp!==p.partyHp[e.scoutId]||!eq(actor.conditions,p.partyConditions?.[e.scoutId]??[])||!hold(actor)||h?.phase!=='spent'||h.targetId!==actor.id||!r||h.transactionId!==r.request.id||
 !s.receipts.some(x=>eq(x,r))||r.request.actionId!==placement.triggerId)return 'Invalid noose checkpoint';
}
export function planNooseAction(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],action:NooseAction,tx:string,random:RandomSource){
 const scene=session.nodes[progress.currentNodeId],definition=scene?.type==='exploration'?bound(scene):undefined;
 if(scene?.type!=='exploration'||!definition||!tx||tx.length>200||nooseCheckpointIssue(session,progress,party.map(p=>p.id))||!nooseChoices(scene,progress,party).some(c=>eq(c.action,action)))return;
 const p=structuredClone(progress);
 let e=p.nooseEncounter;
 if(action.kind==='enter'){
  const pc=party.find(c=>c.id===action.actorId)!,actor=project(p,pc);if(!actor)return;
  const initial:RuleSnapshot<Combatant[]>={revision:0,receipts:[],state:[actor]};
  const native=dispatchCombatAction(initial,moveRequest(tx,actor.id,'step',3,3,['2,3','3,3']),0,{encounter:board,tileMap:tiles},random);
  if(native.route.route!=='resolver'||native.route.result.status!=='completed'||native.snapshot.pending)return;
  const hit=executePublishedNooseReaction(native.snapshot,placement.placementId,actor.id,board,tx+':hazard',random);if(!hit)return;
  e={scoutId:pc.id,round:1,snapshot:hit.snapshot};
  p.simpleHazardStates={...p.simpleHazardStates,[placement.placementId]:{placementId:placement.placementId,sourceId:placement.sourceId,phase:'spent',targetId:actor.id,transactionId:hit.receipt.request.id}};
  p.simpleHazardReceipts={...p.simpleHazardReceipts,[placement.placementId]:hit.receipt};
 }else{
  if(!e||e.snapshot.receipts.some(r=>r.request.id===tx))return;
  const actor=e.snapshot.state[0],geometry={encounter:board,tileMap:tiles,strike:{encounter:board,tileMap:tiles,lightSources:[],darknessZones:[],round:e.round,turnOwnerId:actor.id}};
  if(action.kind==='escape'){
   const escape=dispatchCombatAction(e.snapshot,enemyEscapeRequest(tx,actor.id),e.snapshot.revision,geometry,random);
   if(escape.route.route!=='resolver'||escape.route.result.status!=='completed'||escape.snapshot.pending)return;
   e.snapshot=escape.snapshot;
  }else{
   const end=executeEndTurn(e.snapshot,endTurnRequest(tx,actor.id),{turnOwnerId:actor.id,round:e.round,encounterId:board.id},e.snapshot.revision,random);
   if(end.status!=='completed')return;
   e.snapshot=end.snapshot;e.round++;
   p.restClock=advanceMinutes(p.restClock!,.1,'Caught in the noose');
  }
 }
 if(!e)return;
 const actor=e.snapshot.state[0],v=settledEncounterVitality(actor),active=!!hold(actor);
 p.partyHp={...p.partyHp,[e.scoutId]:v.hp};
 p.partyConditions={...p.partyConditions,[e.scoutId]:active||actor.currentHp>0&&!actor.defeated?actor.conditions:v.conditions};
 if(active){p.nooseEncounter=e;return p;}
 p.nooseEncounter=undefined;
 return awardHazardResolutionXp(p,definition,party);
}
export async function commitNooseAction(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],action:NooseAction,tx:string,random:RandomSource){
 let result:ReturnType<typeof planNooseAction>;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!eq(live,expected))throw Error('Stale noose checkpoint');
  result=planNooseAction(session,live,party,action,tx,random);
  if(!result)throw Error('Noose action unavailable');
  saveSessionProgress(campaignId,session,result,draft);
 });
 return result!;
}
