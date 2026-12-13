import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {canPlaceFootprint,withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';

// A table option, not a movement action or a remote summon. Keep the minion
// record so daily resources, HP, grants and its place in initiative survive.
export function maskFamiliarOwned(owner:Combatant){return !!ownedArchetypeGrant(owner,'maskFamiliar');}
/** The free table toggle is for ordinary familiars. Mask owners use the same
 * state transition through their paid native transformation. */
export function toggleFamiliarSpace(state:Combatant[],ownerId:string,id:string,board:CombatEncounterData,tiles:Map<string,GridTile>){
 if(state.some(c=>c.id===ownerId&&maskFamiliarOwned(c)))return state;
 return transitionFamiliarSpace(state,ownerId,id,board,tiles);
}
export function transitionFamiliarSpace(state:Combatant[],ownerId:string,id:string,board:CombatEncounterData,tiles:Map<string,GridTile>){
 const owner=state.find(c=>c.id===ownerId),fam=state.find(c=>c.id===id);
 if(owner?.side!=='pc'||owner.masterCombatantId||fam?.side!=='pc'||fam.masterCombatantId!==ownerId||
    fam.companionKind!=='familiar'||fam.deliveringItem||fam.isSummoned||fam.mountedRiderId||fam.mountedOnId||
    owner.defeated||fam.defeated||owner.currentHp<=0||fam.currentHp<=0)return state;
 const next={...fam,x:owner.x,y:owner.y,zFt:owner.zFt,mergedFamiliar:!fam.mergedFamiliar};
 if(fam.mergedFamiliar){
  if(!canPlaceFootprint(next,board,tiles,state))return state;
 }else if(cannotAct(fam)||hasCondition(fam,'Grabbed')||hasCondition(fam,'Restrained')||hasCondition(fam,'Immobilized')||
   !withinCreatureReach(owner,fam,5)||checkCreatureLine(owner,fam,tiles,5,true).blocked)return state;
 return state.map(c=>c.id===id?next:c);
}

export function syncFamiliarSpace(state:Combatant[],previous:readonly Combatant[]){
 if(!state.some(c=>c.mergedFamiliar))return state;
 return state.map(c=>{
  if(!c.mergedFamiliar||c.companionKind!=='familiar')return c;
  // Legacy board changes can write HP directly, outside damage settlement.
  const before=previous.find(a=>a.id===c.id&&a.mergedFamiliar);
  if(before&&(c.currentHp<before.currentHp||c.defeated&&!before.defeated)){
   c={...c,currentHp:before.currentHp,tempHp:before.tempHp,defeated:before.defeated};
  }
  const owner=state.find(a=>a.id===c.masterCombatantId);
  if(!owner||owner.x===c.x&&owner.y===c.y&&owner.zFt===c.zFt)return c;
  return {...c,x:owner.x,y:owner.y,zFt:owner.zFt};
 });
}
