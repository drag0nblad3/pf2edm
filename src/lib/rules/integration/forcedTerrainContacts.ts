import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {Json} from '../core/contracts';
import type {DieRoller} from '../resolution/checks';
import {auraContacts,settleAuraContact} from './creatureSaveAuras';
import type {StrikeGeometry} from './atomicStrike';
import {applyForcedMovementPlacement,type ForcedMovementPoint} from '../combat/legacyBoardMovement';
import {tileKey} from '../combat/gridGeometry';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {combatTerrainRoster,planTemporaryTerrainDamage} from './temporaryBattlefieldTerrain';
import {hasStanceTerrain} from './auraStanceTerrain';
import {snaresSprung,springSnare} from './snares';
import {resolveTerrainContact,terrainContactDamageContext} from './terrainContactResolution';
import {saveResponsePossible} from './nativeSaveResponses';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {applyCombatDamage} from './combatDamage';
import {planDamageTriggeredRetaliation} from './ruggedTravel';

type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;turnOwnerId?:string;nowSeconds?:number};
/** Whether a push could touch anything {@link settleForcedTerrainContacts} settles. */
export const mayTouchForced=(state:readonly Combatant[])=>state.some(c=>c.temporaryTerrain?.some(z=>z.damage||z.contact)||hasStanceTerrain(c)||c.snares?.length);
/** Plan/replay reviewed entry contacts for the authoritative forced path. A
 * forced step is not a Move action, and never consumes movement counters. */
export function settleForcedTerrainContacts(state:readonly Combatant[],targetId:string,path:readonly ForcedMovementPoint[],g:Geometry,roll?:DieRoller){
 let working=[...state];let traversed:ForcedMovementPoint[]=[];
 const hits:{grantId:string;sourceId:string;amount:number;hpLost:number;cells:readonly string[];damageType:string;check?:Omit<NonNullable<ReturnType<typeof resolveTerrainContact>['check']>,'saveType'>&{saveType:string};recipientId?:string;laidGround?:Json}[]=[];
 const zones=combatTerrainRoster(state,g.encounter),field={lightSources:[],darknessZones:[],round:1,...g} as StrikeGeometry;
 // Being pushed into a spell's lasting area is entering it, on the ground or not.
 const areas=(actors:readonly Combatant[],from:Combatant,at:Combatant)=>auraContacts(actors,at,'enter',field,from).filter(c=>c.aura.source.kind==='spell');
 for(const point of path){
  const previous=working.find(a=>a.id===targetId);
  if(!previous||previous.defeated)break;
  const contacts=contactsGroundDuringMove(previous,'forced')?planTemporaryTerrainDamage(zones,g.encounter,g.tileMap,{kind:'movement-entry',previous,actor:{...previous,...point}}):[];
  const springs=(actors:readonly Combatant[],from:Combatant)=>snaresSprung(actors,g.encounter,g.tileMap,from,from,{...from,...point},'forced',g.nowSeconds);
  const entered=areas(working,previous,{...previous,...point});
  if((contacts.length||entered.length||springs(working,previous).length)&&(!g.turnOwnerId||!working.some(a=>a.id===g.turnOwnerId)||working.some(a=>a.regenerationState)||previous.companionKind==='eidolon'||previous.mountedOnId||previous.mountedRiderId))throw Error('Forced terrain contact requires ordinary damage and clock authority');
  for(const hit of contacts){
   if(unresolvedDamageReaction(working,targetId,true,false)||hit.save&&saveResponsePossible(previous,{save:hit.save.statistic,traits:hit.sourceTraits??[],magical:true,spell:!(hit.sourceTraits??[]).includes('impulse')}))throw Error('Forced terrain contact requires reaction or save response authority');
  }
  for(const {aura} of entered)if(unresolvedDamageReaction(working,targetId,true,false)||saveResponsePossible(previous,{save:aura.save,traits:aura.traits,magical:true,spell:true}))throw Error('Forced area contact requires reaction or save response authority');
  const snares=springs(working,previous);
  working=applyForcedMovementPlacement(working,targetId,point,g.tileMap);
  {const now=working.find(a=>a.id===targetId)!;if(now.x!==point.x||now.y!==point.y)break;}
  traversed.push(point);
  if(!roll)continue;
  for(const hit of contacts){
   const actor=working.find(a=>a.id===targetId)!;if(actor.defeated)break;
   const contact=resolveTerrainContact(working,hit,roll,undefined,g.nowSeconds);working=[...contact.state];
   const packets=[{type:hit.damageType,amount:contact.amount}];
   const result=contact.amount?applyCombatDamage(working,{targetId,rawDamage:contact.amount,damageType:hit.damageType,isCrit:contact.critical,extra:{nowSeconds:g.nowSeconds,...terrainContactDamageContext(hit),boneArmor:planDamageTriggeredRetaliation(working,targetId,packets,g.tileMap)}},g.turnOwnerId,roll):{state:working,damage:0,hpDamage:0};
   working=result.state;
   hits.push({grantId:hit.grantId,sourceId:hit.sourceId,amount:result.damage,hpLost:result.hpDamage,cells:hit.cells,damageType:hit.damageType,...(contact.check?{check:contact.check}:{})});
  }
  for(const {aura} of entered){
   const actor=working.find(a=>a.id===targetId)!,live=actor.x===point.x&&actor.y===point.y?areas(working,previous,actor).find(c=>c.aura.fingerprint===aura.fingerprint):undefined;
   if(!live)continue;
   const met=settleAuraContact(working,live,field,'forced-area:'+aura.fingerprint+':'+tileKey(point.x,point.y)+':'+(g.nowSeconds??''),roll),{save,damage}=met.facts;
   working=met.state;
   hits.push({grantId:aura.fingerprint,sourceId:aura.id,amount:damage?.amount??0,hpLost:damage?.hpLost??0,cells:[tileKey(point.x,point.y)],damageType:aura.damage[0]?.type??'untyped',check:{degree:save.degree,natural:save.natural,total:save.total,dc:save.dc,saveType:save.saveType}});
  }
  for(const {snare} of snares){
   const live=springs(working,previous).find(s=>s.snare.id===snare.id);
   if(!live||working.find(a=>a.id===targetId)!.defeated)break;
   const sprung=springSnare(working,targetId,live,{encounter:g.encounter,tileMap:g.tileMap,turnOwnerId:g.turnOwnerId!,nowSeconds:g.nowSeconds},'forced-snare:'+snare.id,roll);
   working=sprung.state;
   const ground=sprung.ground?{laidGround:JSON.parse(JSON.stringify(sprung.ground)) as Json}:{};
   // Every snare sprung is recorded, also one that only changes the ground.
   if(!sprung.hits.length)hits.push({grantId:snare.id,sourceId:snare.sourceId,amount:0,hpLost:0,cells:[tileKey(snare.x,snare.y)],damageType:'untyped',recipientId:targetId,...ground});
   for(const h of sprung.hits)hits.push({grantId:snare.id,sourceId:snare.sourceId,amount:h.amount,hpLost:h.hpLost,cells:[tileKey(snare.x,snare.y)],damageType:h.damageType??'untyped',recipientId:h.recipientId,
    ...(h.degree==='immune'?{}:{check:{degree:h.degree,natural:h.natural!,total:h.total!,dc:h.dc!,saveType:h.check!}})});
   const now=working.find(a=>a.id===targetId)!;
   if(now.x!==point.x||now.y!==point.y)return {state:working,path:traversed,distanceFt:traversed.at(-1)?.cost??0,hits};
  }
 }
 return {state:working,path:traversed,distanceFt:traversed.at(-1)?.cost??0,hits};
}
