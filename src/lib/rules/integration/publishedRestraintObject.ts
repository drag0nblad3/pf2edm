import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import archive from '../../../data/compendium/source-databases/hazards-001.json';
import {compileEnvironmentalRestraint} from './environmentalRestraint';
import {isRecord} from '../core/predicates';
import {buildTileMap,creatureDistanceFt} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {objectStrikeWeapon,resolveObjectStrike} from './objectStrike';
import {ancestryObjectHardnessReduction} from '../../ancestryCombatPassives';
import {resolveObjectDamage} from '../resolution/objectDurability';
import {releaseDestroyedEnvironmentalHold} from './environmentalSuspension';
import type {DieRoller} from '../resolution/checks';

export function bindPublishedRestraintObject(sourceId:string){
 const record=(archive.records as Record<string,unknown>)[sourceId];
 const profile=compileEnvironmentalRestraint(sourceId,record);
 if(!profile||!isRecord(record)||!isRecord(record.system)||!isRecord(record.system.attributes))return;
 const a=record.system.attributes;
 if(!isRecord(a.ac)||!isRecord(a.hp)||a.hasHealth!==true||typeof a.ac.value!=='number'||typeof a.hp.max!=='number'||typeof a.hardness!=='number'||
 ![a.ac.value,a.hp.max,a.hardness].every(Number.isSafeInteger)||a.ac.value<=0||a.hp.max<=0||a.hardness<0)return;
 return {sourceId,profile,ac:a.ac.value,maxHp:a.hp.max,hardness:a.hardness,brokenThreshold:Math.floor(a.hp.max/2)};
}
type Bound=NonNullable<ReturnType<typeof bindPublishedRestraintObject>>;
function targetFor(state:readonly Combatant[],actorId:string,victimId:string,placementId:string,source:Bound,board:CombatEncounterData){
 const actor=state.find(a=>a.id===actorId),victim=state.find(a=>a.id===victimId),hold=victim?.conditions.find(c=>c.name==='Grabbed'&&c.sourceId===placementId&&c.environmentalRestraint?.sourceId===source.sourceId&&c.environmentalRestraint.strikeId===source.profile.strikeId&&c.environmentalRestraint.suspension);
 if(!actor||!victim||!hold?.applicationId||!hold.environmentalRestraint?.suspension||actor.id===victim.id||actor.defeated||actor.currentHp<=0||actor.actionsRemaining<1)return;
 const s=hold.environmentalRestraint.suspension,tiles=buildTileMap(board.terrainTiles);
 // Webbing runs down to the occupied grid square. The authored adjacent
 // rescue ledge has clear ground-level access to its lower anchor.
 const anchor={x:s.x,y:s.y,zFt:s.groundZFt,size:'Medium' as const};
 const line=checkLineAndCover(actor.x,actor.y,anchor.x,anchor.y,tiles);
 if(line.blocked)return;
 return {actor,victim,hold,tiles,target:{id:placementId+':mechanism',sourceId:source.sourceId,ac:source.ac,distanceFt:creatureDistanceFt(actor,anchor),lineOfEffect:true,criticalImmune:true,precisionImmune:true}};
}
export function publishedRestraintObjectWeapons(state:readonly Combatant[],actorId:string,victimId:string,placementId:string,source:Bound,board:CombatEncounterData){
 const p=targetFor(state,actorId,victimId,placementId,source,board);
 return p?p.actor.weapons.filter(w=>objectStrikeWeapon(p.actor,w.id,p.target.distanceFt)):[];
}
/** Ordinary physical Strike against the actual hazard object. Uses shared
 * attack/debit and durability kernels; release is owned by destruction,
 * never by a fabricated Escape success. */
export function strikePublishedRestraintObject(state:readonly Combatant[],actorId:string,victimId:string,placementId:string,source:Bound,board:CombatEncounterData,hp:number,weaponId:string,roll:DieRoller){
 const p=targetFor(state,actorId,victimId,placementId,source,board);
 if(!p||!Number.isSafeInteger(hp)||hp<1||hp>source.maxHp||!publishedRestraintObjectWeapons(state,actorId,victimId,placementId,source,board).some(w=>w.id===weaponId))return;
 // Verify the release route before any dice or action debit.
 const suspension=p.hold.environmentalRestraint!.suspension!;
 const releaseBoard={encounter:board,tiles:p.tiles,heldZFt:suspension.heldZFt,releaseAuthorized:true as const};
 if(!releaseDestroyedEnvironmentalHold(state,victimId,placementId,p.hold.applicationId!,releaseBoard))return;
 const strike=resolveObjectStrike(p.actor,weaponId,p.target,roll);
 if(!strike)return;
 const damage=resolveObjectDamage({hp,maxHp:source.maxHp,hardness:source.hardness,brokenThreshold:source.brokenThreshold},strike.amount,{hardnessReduction:ancestryObjectHardnessReduction(p.actor)});
 let next=state.map(a=>a.id===actorId?strike.actor:a);
 if(damage.destroyed){
  const released=releaseDestroyedEnvironmentalHold(next,victimId,placementId,p.hold.applicationId!,releaseBoard);
  if(!released)return;
  next=released;
 }
 return {state:next,check:strike.check,damage,amount:strike.amount};
}
