import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {getTileElevationFt,occupiedSquareKeys,canPlaceFootprint} from '../combat/gridGeometry';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {grantEnvironmentalRestraint} from './environmentalRestraint';

export type SuspensionBoard={encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>;tiles:Map<string,GridTile>;heldZFt:number;releaseAuthorized:true};
/** A short authored suspension, not a fabricated printed height. Require
 * the board owner's clear ground and release authority. Larger falls need
 * the existing native falling consequence transaction. */
export function suspendEnvironmentalHold(state:readonly Combatant[],authority:Parameters<typeof grantEnvironmentalRestraint>[1],board:SuspensionBoard){
 const target=state.find(a=>a.id===authority.targetId);
 if(!target||target.defeated||target.mountedOnId||target.mountedRiderId||target.companionKind||target.masterCombatantId||
    state.some(a=>a.masterCombatantId===target.id)||target.conditions.some(c=>c.environmentalRestraint||['Flying','Climbing','Grabbed','Restrained','Immobilized'].includes(c.name))||board.releaseAuthorized!==true)return;
 const groundZFt=getTileElevationFt(target.x,target.y,board.tiles),heldZFt=board.heldZFt;
 if(target.zFt!==groundZFt||!Number.isFinite(heldZFt)||heldZFt<=groundZFt||heldZFt-groundZFt>=5||heldZFt%2.5||
    occupiedSquareKeys(target).some(k=>(board.tiles.get(k)?.elevationFt??0)!==groundZFt||board.tiles.get(k)?.terrain==='hazard')||!canPlaceFootprint(target,board.encounter,board.tiles,state))return;
 const granted=grantEnvironmentalRestraint(state,authority),held=granted?.find(a=>a.id===target.id);
 if(!granted||!held?.conditions.some(c=>c.environmentalRestraint&&c.sourceId===authority.placementId&&c.applicationId===authority.applicationId))return;
 const placed=applyNonTraversalPlacement(granted,target.id,{x:target.x,y:target.y,zFt:heldZFt});
 return placed.map(a=>a.id!==target.id?a:{...a,conditions:a.conditions.map(c=>c.environmentalRestraint&&c.sourceId===authority.placementId&&c.applicationId===authority.applicationId?{...c,environmentalRestraint:{...c.environmentalRestraint,suspension:{x:target.x,y:target.y,groundZFt,heldZFt}}}:c)});
}
