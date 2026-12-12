import type {Combatant} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';
import {liveThrallSnapshot,selectedFascination,validThrall,type ThrallChoice} from './thrallLifecycle';
import {bindTemporaryTerrain,grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {equalJson,isJson} from '../core/predicates';

export const FLESH_TERRAIN_SOURCE='class-features:nJLKij2UY2nxVmb9';
/** Compose the existing fixed-cell terrain and duration owner with an exact
 * owned destruction. Only a deliberate choice can request a terrain grant. */
export function destructionTerrain(state:readonly Combatant[],ownerId:string,choice:ThrallChoice,occurrenceId:string,g?:GroundGeometry):TemporaryTerrainGrant|undefined{
 if(!choice.leaveTerrain)return;
 const owner=state.find(c=>c.id===ownerId);
 const id='sacrificeThrallId' in choice?choice.sacrificeThrallId:'consumeThrallId' in choice?choice.consumeThrallId:'sacrifice' in choice&&choice.sacrifice?choice.thrallId:undefined;
 const token=liveThrallSnapshot(state).thralls.find(t=>t.id===id&&t.ownerId===ownerId);
 if(!g?.strike||!owner||owner.defeated||selectedFascination(owner)!=='flesh'||!token||!validThrall(token,g.encounter.id))return;
 const pos='sacrifice' in choice&&choice.sacrifice?choice.destination:token;
 try{
  const grant=bindTemporaryTerrain({anchor:'cast-area',difficult:true,duration:{value:100,unit:'round'}},{id:JSON.stringify([occurrenceId,token.id,'destruction-terrain']),sourceId:FLESH_TERRAIN_SOURCE},g.encounter,g.tileMap,[{x:pos.x,y:pos.y}],{originId:ownerId,recipientId:ownerId,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.strike.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
  grantCombatTerrain(state,g.encounter,grant);
  return grant;
 }catch{return;}
}
export function applyDestructionTerrain(before:readonly Combatant[],after:Combatant[],ownerId:string,choice:ThrallChoice,occurrenceId:string,evidence:unknown,g?:GroundGeometry):Combatant[]{
 if(!choice.leaveTerrain){if(evidence!==undefined)throw Error('Unexpected destruction terrain evidence');return after;}
 const grant=destructionTerrain(before,ownerId,choice,occurrenceId,g);
 const id=grant?JSON.parse(grant.id)[1]:undefined;
 if(!grant||!g||!isJson(grant)||!isJson(evidence)||!equalJson(grant,evidence)||liveThrallSnapshot(after).thralls.some(t=>t.id===id))throw Error('Unbound destruction terrain');
 return grantCombatTerrain(after,g.encounter,grant);
}
