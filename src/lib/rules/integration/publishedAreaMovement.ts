import type {HazardArea} from '../exploration/hazardSaveEffects';
import type {RandomSource} from '../core/contracts';
import {findReceipt,type RuleSnapshot} from '../core/transactions';
import {buildTileMap,tileKey,footprintsOverlap} from '../combat/gridGeometry';
import {dispatchCombatAction,moveRequest} from './basicCombatActions';
import {planGroundMovement} from './groundMovement';
import {flatHazardBoardValid,type HazardBoard} from '../exploration/hazardBoardGeometry';
import {restoreSimpleHazardState} from '../exploration/hazardState';
import type {HazardSettlementState} from '../exploration/hazardSettlement';
import {bindPublishedAreaHazard,publishedAreaEntry,publishedAreaRecipients,type AreaHazardPlacement} from '../exploration/publishedAreaHazard';
import {reservePublishedAreaEntry,settlePublishedAreaEntry} from '../exploration/publishedAreaHazardTransactions';

export interface AreaMovementRequest {transactionId:string;actorId:string;x:number;y:number;mode:'step'|'stride'|'crawl'}
/** Native one-step movement in a reviewed isolated hazard chamber. A longer
 * path, jump, enemy reaction, or secondary terrain consequence requires the
 * full phased board integration, not a second movement/damage implementation.
 * The owner commits only the returned whole envelope (including both receipts).
 * It must never publish the intermediate movement-only or reservation state. */
export function moveThroughPublishedAreaHazard(snapshot:RuleSnapshot<HazardSettlementState>,placement:AreaHazardPlacement,board:HazardBoard,expectedRevision:number,turnOwnerId:string,move:AreaMovementRequest,random:RandomSource,chooseReaction?:HazardArea['chooseReaction']){
 const state=restoreSimpleHazardState(placement,snapshot.state.hazard),bound=bindPublishedAreaHazard(placement,board),actors=snapshot.state.combatants;
 if(!state||!bound||state.phase==='trigger-pending'||state.phase==='cooldown'||snapshot.pending||!move.transactionId||move.transactionId.length>240||
    move.actorId!==turnOwnerId||!['step','stride','crawl'].includes(move.mode)||!Number.isSafeInteger(move.x)||!Number.isSafeInteger(move.y)||
    !flatHazardBoardValid(board,actors)||actors.some(a=>a.side!=='pc'||a.mountedOnId||a.mountedRiderId||a.companionKind||a.masterCombatantId||a.regenerationState)||
    board.encounter.terrainTiles.some(t=>t.terrain==='hazard'||t.terrain==='water'||(t.elevationFt??0)!==0))return;
 const prior=snapshot.receipts.find(r=>r.request.id===move.transactionId);
 if(prior){
  const path=prior.request.choices?.path;
  if(!Array.isArray(path)||path.length!==2||typeof path[0]!=='string'||path[1]!==tileKey(move.x,move.y))return;
  const request=moveRequest(move.transactionId,move.actorId,move.mode,move.x,move.y,[path[0],path[1]]);
  const receipt=findReceipt(snapshot,request);
  return receipt?.status==='completed'?{snapshot,receipt,triggered:false,replayed:true as const}:undefined;
 }
 if(snapshot.revision!==expectedRevision)return;
 const actor=actors.find(a=>a.id===move.actorId);
 if(!actor||actor.defeated||actor.currentHp<=0||Math.max(Math.abs(actor.x-move.x),Math.abs(actor.y-move.y))!==1)return;
 const from={x:actor.x,y:actor.y,zFt:actor.zFt??0},to={x:move.x,y:move.y,zFt:0};
 const path=[tileKey(from.x,from.y),tileKey(to.x,to.y)],geometry={encounter:board.encounter,tileMap:buildTileMap(board.encounter.terrainTiles),nowSeconds:board.nowSeconds};
 const plan=planGroundMovement(actors,actor.id,move.mode,move.x,move.y,geometry,path);
 if(plan.route!=='resolver'||plan.path.length!==2||actors.some(a=>a.id!==actor.id&&!a.defeated&&footprintsOverlap({...actor,...to},a)))return;
 const projected=actors.map(a=>a.id===actor.id?{...a,...to}:a);
 const armed=state.phase==='hidden'||state.phase==='discovered';
 const crosses=armed&&!!publishedAreaEntry(board,projected,placement,actor.id,from);
 if(crosses&&!publishedAreaRecipients(board,projected,placement)?.recipients.some(r=>r.actorId===actor.id))return;
 const request=moveRequest(move.transactionId,actor.id,move.mode,move.x,move.y,path);
 const child={revision:snapshot.revision,receipts:snapshot.receipts,state:structuredClone(actors)};
 const native=dispatchCombatAction(child,request,child.revision,geometry,random);
 const result=native.route.route==='resolver'?native.route.result:undefined;
 if(result?.status!=='completed'||native.snapshot.pending||native.snapshot.revision!==snapshot.revision+1)return;
 const moved=native.snapshot.state.find(a=>a.id===actor.id),receipt=native.snapshot.receipts.at(-1);
 if(!moved||moved.x!==to.x||moved.y!==to.y||moved.zFt!==to.zFt||!receipt||receipt.request.id!==request.id||
    receipt.changes.filter(c=>c.type==='ground.move'&&c.entityId===actor.id).length!==1)return;
 const movedSnapshot:RuleSnapshot<HazardSettlementState>={revision:native.snapshot.revision,receipts:native.snapshot.receipts,state:{hazard:state,combatants:native.snapshot.state}};
 if(!crosses)return {snapshot:movedSnapshot,receipt,triggered:false,replayed:false as const};
 const reserved=reservePublishedAreaEntry(movedSnapshot,placement,board,movedSnapshot.revision,{actorId:actor.id,from,transactionId:move.transactionId+':hazard',stepAuthorized:true});
 if(!reserved)return;
 const settlement=settlePublishedAreaEntry(reserved,placement,board,reserved.revision,random,chooseReaction);
 if(!settlement)return;
 return {...settlement,triggered:true,replayed:false as const};
}
