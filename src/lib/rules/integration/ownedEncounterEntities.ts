import type {Combatant,GridTile} from '../../../types/pf2e';
import {creatureDistanceFt,footprintsOverlap,footprintFits,getTileElevationFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {advanceEffects,isValidEffectDuration,type DurationEvent,type EffectDuration} from '../effects/durations';
type Size=NonNullable<Combatant['size']>;
export type OwnedEntityPlacement<S extends Size=Size>={x:number;y:number;size:S};
export type OwnedEntityClock=Extract<EffectDuration,{kind:'turns'|'encounter'}>;
export interface OwnedEncounterEntity<Source extends string=string,S extends Size=Size,D extends OwnedEntityClock=OwnedEntityClock> extends OwnedEntityPlacement<S>{id:string;ownerId:string;encounterId:string;sourceId:Source;zFt:number;duration:D}
type Geometry={gridWidth:number;gridHeight:number;tiles:Map<string,GridTile>};
const text=(s:unknown):s is string=>typeof s==='string'&&s.length>0;
const validClock=(duration:OwnedEntityClock,ownerId:string,encounterId:string)=>isValidEffectDuration(duration)&&(duration.kind==='turns'?duration.actorId===ownerId:duration.kind==='encounter'&&duration.encounterId===encounterId);
/** Geometry and lifecycle for temporary owned tokens that do not receive
 * their own initiative. Source owner supplies count, traits, action debit,
 * lifetime and allowed size; placement never invents a creature profile. */
export function planOwnedEncounterEntities<Source extends string,S extends Size,D extends OwnedEntityClock>(combatants:readonly Combatant[],existing:readonly OwnedEncounterEntity[],g:Geometry,r:{ownerId:string;encounterId:string;occurrenceId:string;sourceId:Source;placements:readonly OwnedEntityPlacement<S>[];allowedSizes:readonly S[];rangeFt:number;duration:D}):OwnedEncounterEntity<Source,S,D>[]|undefined{
 const owner=combatants.find(c=>c.id===r.ownerId);
 if(!owner||owner.defeated||![r.encounterId,r.occurrenceId,r.sourceId].every(text)||!validClock(r.duration,r.ownerId,r.encounterId)||!Number.isFinite(r.rangeFt)||r.rangeFt<0||!r.placements.length||r.placements.length>128||
 new Set([...combatants,...existing].map(c=>c.id)).size!==combatants.length+existing.length||existing.some(t=>t.encounterId!==r.encounterId||!validClock(t.duration,t.ownerId,t.encounterId)))return;
 const created:OwnedEncounterEntity<Source,S,D>[]=[];
 for(const [i,p] of r.placements.entries()){
  if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||!r.allowedSizes.includes(p.size)||!footprintFits(p,g,g.tiles))return;
  const pos={...p,zFt:getTileElevationFt(p.x,p.y,g.tiles)};
  if(creatureDistanceFt(owner,pos)>r.rangeFt||checkCreatureLine(owner,pos,g.tiles,r.rangeFt).blocked||combatants.some(c=>!c.defeated&&footprintsOverlap(c,pos))||[...existing,...created].some(t=>footprintsOverlap(t,pos)))return;
  const id=JSON.stringify([r.encounterId,owner.id,r.occurrenceId,i]);
  if(combatants.some(c=>c.id===id)||existing.some(t=>t.id===id))return;
  created.push({...pos,id,ownerId:owner.id,encounterId:r.encounterId,sourceId:r.sourceId,duration:structuredClone(r.duration)});
 }
 return created;
}
/** Encounter cleanup is not destruction: it must not award on-destruction
 * healing or effects. Ordinary clock expiry identifies exact occurrences. */
export function advanceOwnedEncounterEntities<T extends OwnedEncounterEntity>(entities:readonly T[],event:DurationEvent,encounterId:string){
 if(new Set(entities.map(e=>e.id)).size!==entities.length||entities.some(e=>e.encounterId!==encounterId||!validClock(e.duration,e.ownerId,encounterId)))throw Error('Invalid owned entity lifetime');
 if(event.kind==='encounter-end'&&event.encounterId===encounterId)return {active:[] as T[],expired:[] as T[]};
 return advanceEffects(entities,event);
}

/** A projected temporary actor may take a specifically authorized subordinate
 * action on its owner's turn, but is never an independent turn or resource
 * owner. The native action adapter supplies the exact owned entity list. */
export function ownedEntityActorOnTurn(owner:Combatant|undefined,actor:Combatant,entities:readonly OwnedEncounterEntity[],encounterId:string):boolean{
 if(!owner||owner.defeated||actor.masterCombatantId!==owner.id||actor.side!==owner.side||actor.companionKind||actor.sourceCharacterId||actor.actionsRemaining!==0)return false;
 const found=entities.filter(e=>e.id===actor.id);
 return found.length===1&&found[0].ownerId===owner.id&&found[0].encounterId===encounterId&&validClock(found[0].duration,owner.id,encounterId)&&found[0].x===actor.x&&found[0].y===actor.y&&found[0].zFt===actor.zFt&&found[0].size===actor.size;
}
