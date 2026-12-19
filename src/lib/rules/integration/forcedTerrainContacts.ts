import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {DieRoller} from '../resolution/checks';
import {applyNonTraversalPlacement,type ForcedMovementPoint} from '../combat/legacyBoardMovement';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {combatTerrainRoster,planTemporaryTerrainDamage} from './temporaryBattlefieldTerrain';
import {resolveTerrainContact,terrainContactDamageContext} from './terrainContactResolution';
import {saveResponsePossible} from './nativeSaveResponses';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {applyCombatDamage} from './combatDamage';
import {planDamageTriggeredRetaliation} from './ruggedTravel';

type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;turnOwnerId?:string;nowSeconds?:number};
/** Plan/replay reviewed entry contacts for the authoritative forced path. A
 * forced step is not a Move action, and never consumes movement counters. */
export function settleForcedTerrainContacts(state:readonly Combatant[],targetId:string,path:readonly ForcedMovementPoint[],g:Geometry,roll?:DieRoller){
 let working=[...state];let traversed:ForcedMovementPoint[]=[];
 const hits:{grantId:string;sourceId:string;amount:number;hpLost:number;cells:readonly string[];damageType:string;check?:ReturnType<typeof resolveTerrainContact>['check']}[]=[];
 const zones=combatTerrainRoster(state,g.encounter);
 for(const point of path){
  const previous=working.find(a=>a.id===targetId);
  if(!previous||previous.defeated)break;
  const contacts=contactsGroundDuringMove(previous,'forced')?planTemporaryTerrainDamage(zones,g.encounter,g.tileMap,{kind:'movement-entry',previous,actor:{...previous,...point}}):[];
  if(contacts.length&&(!g.turnOwnerId||!working.some(a=>a.id===g.turnOwnerId)||working.some(a=>a.regenerationState)||previous.companionKind==='eidolon'||previous.mountedOnId||previous.mountedRiderId))throw Error('Forced terrain contact requires ordinary damage and clock authority');
  for(const hit of contacts){
   if(unresolvedDamageReaction(working,targetId,true,false)||hit.save&&saveResponsePossible(previous,{save:hit.save.statistic,traits:hit.sourceTraits??[],magical:true,spell:!(hit.sourceTraits??[]).includes('impulse')}))throw Error('Forced terrain contact requires reaction or save response authority');
  }
  working=applyNonTraversalPlacement(working,targetId,point);traversed.push(point);
  if(!roll)continue;
  for(const hit of contacts){
   const actor=working.find(a=>a.id===targetId)!;if(actor.defeated)break;
   const contact=resolveTerrainContact(working,hit,roll,undefined,g.nowSeconds);working=[...contact.state];
   const packets=[{type:hit.damageType,amount:contact.amount}];
   const result=contact.amount?applyCombatDamage(working,{targetId,rawDamage:contact.amount,damageType:hit.damageType,isCrit:contact.critical,extra:{nowSeconds:g.nowSeconds,...terrainContactDamageContext(hit),boneArmor:planDamageTriggeredRetaliation(working,targetId,packets,g.tileMap)}},g.turnOwnerId,roll):{state:working,damage:0,hpDamage:0};
   working=result.state;
   hits.push({grantId:hit.grantId,sourceId:hit.sourceId,amount:result.damage,hpLost:result.hpDamage,cells:hit.cells,damageType:hit.damageType,...(contact.check?{check:contact.check}:{})});
  }
 }
 return {state:working,path:traversed,distanceFt:traversed.at(-1)?.cost??0,hits};
}
