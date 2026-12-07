import type {StateChange} from '../core/contracts';
import {applyForcedMovementPlacement,forcedMovementPermission,levelForcedStepOptions} from '../combat/legacyBoardMovement';
import type {Combatant,CombatEncounterData,GridTile,WeaponAttack} from '../../../types/pf2e';
import {creatureDistanceFt,withinCreatureReach,getPf2eDistanceFt3D,footprintsOverlap} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {meleeReachFt} from '../combat/sizeEffects';

export const bosunRootId='pathfinder-npc-core:XrXTfNGxEWLE9Qqb';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const pikeId='FXduVQD4iGJxgXX2';
const text="Published rule (manual unless separately automated): The bosun makes a melee Strike with their naval pike.\n\nIf this Strike hits, the bosun can either move the target 5 feet within the pike's reach or make a fist Strike against the target without increasing their multiple attack penalty until after the fist Strike.";
/** Exact archived root and melee occurrence, never display-name matching.
 * The activity handler independently validates the optional fist occurrence. */
export function reviewedBosunPike(actor:Combatant):WeaponAttack|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||actor.defeated||root?.parentId!==bosunRootId||root.revision!==revision||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId)return;
 if(actor.abilities?.filter(a=>a.name==='Pike and Strike'&&a.actions===2&&a.description===text).length!==1)return;
 const matches=actor.weapons.filter(w=>w.id===pikeId&&!w.isRanged&&w.reachFt===5&&w.damageType==='piercing');
 return matches.length===1?matches[0]:undefined;
}
/** Deliberately bounded same-level forced reposition: one open unoccupied
 * step, remaining within reach. No hazardous terrain, grapples, mounts,
 * drops or independent movement triggers. Entire footprints must fit. */
export function bosunPikeShift(actor:Combatant,target:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 const weapon=reviewedBosunPike(actor);
 if(!weapon||target.defeated||target.side==='enemy'||
   target.mountedOnId||target.mountedRiderId||target.conditions.some(c=>['Grabbed','Restrained','Immobilized','Petrified','Flying','Climbing'].includes(c.name))||
   state.some(c=>c.conditions.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===target.id))||
   actor.zFt!==target.zFt||!withinCreatureReach(actor,target,meleeReachFt(actor,weapon))||
   checkCreatureLine(actor,target,tileMap,meleeReachFt(actor,weapon),true).blocked)return;
 const candidates=levelForcedStepOptions(state,target,encounter,tileMap).flatMap(point=>{
  const next={...target,...point};
  if(checkCreatureLine(actor,next,tileMap,meleeReachFt(actor,weapon),true).blocked||!withinCreatureReach(actor,next,meleeReachFt(actor,weapon)))return [];
  const score=state.filter(c=>c.side===target.side&&c.id!==target.id&&!c.defeated).reduce((n,c)=>n+creatureDistanceFt(c,next),0);
  return [{...point,score}];
 });
 const best=candidates.sort((a,b)=>b.score-a.score||a.y-b.y||a.x-b.x)[0];
 return best?{x:best.x,y:best.y,zFt:best.zFt}:undefined;
}

export function reviewedBosunFist(actor:Combatant):WeaponAttack|undefined{
 if(!reviewedBosunPike(actor))return;
 const matches=actor.weapons.filter(w=>w.id==='598qUP8bkS1TdMEY'&&!w.isRanged&&w.reachFt===5&&w.damageType==='bludgeoning'&&['unarmed','agile','nonlethal'].every(t=>w.traits.includes(t)));
 return matches.length===1?matches[0]:undefined;
}


/** The parent activity authorizes this one selected displacement. Replay
 * binds the exact source, victim and original position, then uses the
 * existing forced-placement kernel (no voluntary step or diagonal debit). */
export const FORCED_STEP_EFFECT='movement.forced-step';
export function applyPikeForcedStep(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===d.actorId),target=state.find(c=>c.id===change.entityId),weapon=actor&&reviewedBosunPike(actor);
 if(change.type!==FORCED_STEP_EFFECT||change.source.id!=='activity:pike-and-strike'||change.source.kind!=='creature'||
    !actor||!weapon||!target||target.defeated||target.side==='enemy'||actor.zFt!==target.zFt||
    Object.keys(d).length!==7||target.x!==d.originX||target.y!==d.originY||target.zFt!==d.originZ||
    typeof d.x!=='number'||typeof d.y!=='number'||typeof d.zFt!=='number'||!Number.isSafeInteger(d.x)||!Number.isSafeInteger(d.y)||
    d.x<0||d.y<0||d.zFt!==target.zFt||getPf2eDistanceFt3D(target.x,target.y,target.zFt,d.x,d.y,d.zFt)!==5||
    forcedMovementPermission(state,target).status!=='allowed'||target.conditions.some(c=>c.name==='Petrified')||
    state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon'||
     c.conditions.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===target.id))||
    !withinCreatureReach(actor,target,meleeReachFt(actor,weapon))||
    !withinCreatureReach(actor,{...target,x:d.x,y:d.y,zFt:d.zFt},meleeReachFt(actor,weapon))||
    state.some(c=>c.id!==target.id&&!c.defeated&&footprintsOverlap(c,{...target,x:Number(d.x),y:Number(d.y)})))
   throw Error('Invalid selected forced movement receipt');
 return applyForcedMovementPlacement(state,target.id,{x:d.x,y:d.y,zFt:d.zFt});
}
