import {stridesUnimpeded} from '../integration/sustainedGifts';
import {warpStepSpeed} from './warpStep';
import {withinTether} from './eidolonTether';
import {ownedRuleSpeedModifiers} from '../imports/ownedSpeedRules';
import {isAirborne} from './groundContact';
import {knownSnareKeys} from '../integration/snares';
import {coatingSpeedModifiers,skatingAt,skatingBonus} from '../effects/compiledCoatings';
import {independentPassenger} from './mountedPair';
import {scamperUnderfoot,smokeThroughBamboo} from '../../ancestryMovement';
import {meddlingSpeed} from '../integration/meddlingFutures';
import {stanceTerrainSpeedModifiers} from '../integration/auraStanceTerrain';
import {kineticAirAuraSpeedModifiers} from '../integration/kineticistAuraJunctions';
import {l4StatusSpeedModifiers} from './l4StatusSpeedModifiers';
import {ancestryAllSpeedModifiers,ancestryLandSpeedModifiers} from '../../ancestryCombatPassives';
import {nimbleCrawlRank,ownsLowLevelSource,lowLevelSkillSources} from '../exploration/lowLevelSkillFeats';
import {clingingFollowers,clingingStepFits,clingingSpeedModifiers} from '../integration/clingingAttachment';
import {waterSprintRank,waterSprintSurfaceStep} from './waterSprint';
import {derivedSpeedFraction} from './derivedSpeeds';
import {wornSpeedModifiers} from '../imports/wornMovement';
import {ancestryFlight} from './ancestryFlight';
import {tenaciousActive} from '../integration/fighterStances';
import {hasDwarfFeat} from '../../ancestryFeatEffects';
import {armorAdjustedBaseSpeed} from '../../armorCheckRules';
import {coveringArmor,createdArmorSpeedChange} from '../effects/createdArmor';
import {thrallOccupants} from '../integration/thrallLifecycle';
import {staggeringFireSpeedModifiers} from '../integration/staggeringFire';
import {ownedArchetypeGrant,scoutSpeedStatus} from '../imports/archetypeGrants';
import {timedConsumableFlySpeed,timedConsumableSpeedModifiers,timedConsumableSwimEqualsLand,timedConsumableAllSpeedModifiers} from '../integration/timedConsumableEffects';
import {constructFlySpeed} from '../integration/constructCompanion';
import {innovationArmorModifiers} from '../integration/inventorArmorInnovation';
import {hasSuccessfulOverdrive} from '../integration/inventorOverdriveState';
import {liveGrantedSpeed,liveSpeedEqualsLand,liveSpeedShareCap,liveCompiledModifiers,liveSpeedLockPenalty} from '../integration/liveCompiledEffects';
import {stackModifiers} from '../resolution/modifiers';
import {timedConsumableWaterBreathing} from '../integration/timedConsumableEffects';
import {reviewedSwimSpeed,waterFootprint,canUseSwim} from './waterMovement';
export {reviewedSwimSpeed} from './waterMovement';
import {movementTraversalProfile,movementTraversalStep,reviewedClimbSpeed} from './movementTraversal';
import {skillMovementAllowance,climbMovementAllowance,swimMovementAllowance,skillMovementHasFullSpeed,climbsStoneFaster} from './skillActionContributions';
import { blessedSwiftnessSpeed } from '../progression/champion';
import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { stanceSpeedModifierFt,activeClassStance } from '../../earlyClassFeatures';
import { combatActionRestrictions,projectCombatConditions } from '../integration/combatConditionProjection';
import { ancestrySpeedPenalties, verySneakyMaxDistance } from '../../ancestryFeatEffects';
import { adjustedSpeed,conditionSpeedModifiers } from '../effects/movement';
import {impalementSpeedModifiers} from '../integration/impalement';
import {conditionOwnedSpeedModifiers} from '../integration/conditionDependencies';
import { panacheSpeedBonus,heldShieldSpeedPenalty } from '../../playerRules';
import { panacheSpeed } from '../integration/dedicationCombatEffects';
import { hasCondition, getConditionValue, mayMoveTo } from './conditionState';
import {perchOf,floorFt, tileKey, footprintFits, getTileElevationFt, occupiedSquareKeys, canTransitCreature, canShareFootprint, diagonalSteps, creatureDistanceFt } from './gridGeometry';

import {ownedRuleSpeed} from '../imports/ownedSpeedRules';
import {ownedMonsterFlySpeed,ownedFlyOnlySpeed} from '../integration/publishedMonsterSpeeds';
import { hasReviewedWispImmunity } from '../integration/wispSpellImmunity';

/** Exact pinned Monster Core actor KgJq51AeYrENo3Db has land Speed 0
 * and fly Speed 50. Only acquired, source-verified actors receive it. */
export function reviewedFlySpeed(actor:Combatant,nowSeconds?:number):number|undefined{
  if(actor.conditions.some(c=>c.name==='Grounded'))return undefined;
  const base=ownedMonsterFlySpeed(actor)??(hasReviewedWispImmunity(actor)?50:actor.alternateSpeeds?.fly??constructFlySpeed(actor)??ancestryFlight(actor)?.speed);
  const best=Math.max(base??0,actor.conditions.find(c=>c.name==='Dust Form')?.value??0,timedConsumableFlySpeed(actor.conditions,actor.speedFt)??0,liveGrantedSpeed(actor,'fly',nowSeconds)??0,ownedRuleSpeed(actor,'fly')??0,liveSpeedEqualsLand(actor,'fly',nowSeconds)?actor.speedFt:0);
  return best>0?best:undefined;
}
/** Binary airborne movement: terrain reference follows the map, without an altitude field.
 * The reviewed fly-only source ignores ground hazards and terrain penalties. */
export function reviewedHorizontalFlightCells(actor:Combatant,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,state:readonly Combatant[],exactPath?:readonly string[],nowSeconds?:number):Map<string,ReachableCell>{
  const speed=reviewedFlySpeed(actor,nowSeconds);
  if(speed===undefined||actor.zFt!==getTileElevationFt(actor.x,actor.y,tileMap)||
    actor.mountedOnId||actor.mountedRiderId&&!actor.isMount||['Flying','Blinded','Confused','Fleeing','Controlled'].some(n=>actor.conditions.some(c=>c.name===n)))return new Map();
  const burst=ancestryFlight(actor);
  const cells=computeReachableCells(actor,encounter,tileMap,[...state],'fly',speed,!!burst,exactPath,5,nowSeconds);
  if(burst)for(const key of cells.keys()){
    const [x,y]=key.split(',').map(Number);
    if(occupiedSquareKeys({...actor,x,y}).some(k=>tileMap.get(k)?.terrain==='water'))cells.delete(key);
  }
  return cells;
}

/** The bounded native alternate-Speed Sneak: a permanently fly-only
 * creature uses its acquired Fly Speed, not a fabricated land Speed.
 * Dual-mode, temporary/limited flight and altitude selection remain separate.
 */
export const usesFlightForSneak=(actor:Combatant)=>ownedFlyOnlySpeed(actor)!==undefined;
export function horizontalFlightStepFits(actor:Combatant,x:number,y:number,tiles:Map<string,GridTile>){
 // It hovers above any mound, so only the ground under one counts.
 const own=tiles.get(tileKey(actor.x,actor.y)),level=own?.mound&&actor.zFt===own.elevationFt?floorFt(own):actor.zFt;
 return occupiedSquareKeys({...actor,x,y}).every(k=>{
  const tile=tiles.get(k);
  return floorFt(tile)===level&&tile?.terrain!=='hazard';
 });
}
export function flightSneakAllowed(actor:Combatant,tiles:Map<string,GridTile>){
 return usesFlightForSneak(actor)&&horizontalFlightStepFits(actor,actor.x,actor.y,tiles)&&!actor.mountedOnId&&!actor.mountedRiderId&&
 !actor.conditions.some(c=>['Flying','Blinded','Confused','Fleeing','Controlled','Prone'].includes(c.name));
}

/** Crawl keeps the normal Prone requirement and uses the same adjusted land
 * speed for preview and transaction planning. Rank-based improvements do not stack. */
export function crawlDistance(actor:Combatant,speed:number):number{
 if(speed<10)return 0;
 const rank=nimbleCrawlRank(actor);
 if(rank>=4)return Math.floor(speed*(rank>=6?1:0.5)/5)*5;
 if(ownsLowLevelSource(actor,lowLevelSkillSources.skitter,3,'General'))return Math.floor(speed/10)*5;
 return 5;
}

/**
 * Dijkstra reachability supporting:
 * - 2.5-ft granular elevation deltas!
 *   - 0 < deltaZ <= 2.5 ft = Difficult Terrain (+5 ft extra)
 *   - 2.5 < deltaZ <= 5 ft = Greater Difficult Terrain (+10 ft extra)
 *   - deltaZ > 5 ft = impassable on normal Stride (allowed in 'climb' or 'fly' mode)
 * - Step (5 ft only, no difficult terrain, no upward elevation step)
 * - Tumble Through (allows passing through enemy squares to end in an open square behind them)
 * - Flying ignores ground difficult terrain & elevation step penalties
 */
/** Pinned class progression edges: Monk 8tl8t (Cq6NjvcKZOMySBVj),
 * Barbarian iIH8y (fctFBBqWwwwdbgdx), both acquired at level 3.
 * These are status bonuses, not additions to the persisted ancestry/Fleet base.
 * Swashbuckler Vivacious Speed: edge 7g9e4 (class-features:8BOFeRE7ZfJ02N0O).
 * Evaluate Rage and Panache on the live actor; half Vivacious Speed rounds down to 5 ft. */
export function nativeClassLandSpeedBonus(actor:Combatant):number{
  if(actor.side!=='pc'||!Number.isSafeInteger(actor.level)||actor.level<3)return 0;
  if(actor.className==='Monk'&&actor.nativeClassLandSpeed==='unarmored-monk')
    return 10+5*Math.floor((actor.level-3)/4);
  if(actor.className==='Barbarian'&&actor.nativeClassLandSpeed==='barbarian')
    return hasCondition(actor,'Raging')?10:5;
  if(actor.className==='Swashbuckler'&&actor.nativeClassLandSpeed==='swashbuckler'){
    const full=panacheSpeedBonus(actor.level);
    return hasCondition(actor,'Panache')?full:5*Math.floor(full/10);
  }
  return 0;
}
export type ReachableMovementMode='stride'|'step'|'tumble'|'climb'|'fly'|'swim'|'crawl'|'sneak';
/** Shared effective movement allowance; legality is checked separately. */
export function movementAllowanceFt(actor:Combatant,allCombatants:readonly Combatant[],mode:ReachableMovementMode,customSpeedFt?:number,stepDistanceFt=5,nowSeconds?:number,movementPenaltyFt=0):number{
  if(mode==='sneak'&&usesFlightForSneak(actor)){
    const speed=movementAllowanceFt(actor,allCombatants,'fly',reviewedFlySpeed(actor,nowSeconds),stepDistanceFt,nowSeconds,movementPenaltyFt);
    return skillMovementAllowance(actor,'sneak',speed,verySneakyMaxDistance(actor,speed));
  }
  const isFlying=mode!=='crawl'&&(mode==='fly'||hasCondition(actor,'Flying'));
  // Encumbered: -10 ft Speed (minimum 5 ft).
  const effects=projectCombatConditions(actor);
  const alternate=mode==='swim'?reviewedSwimSpeed(actor):mode==='climb'?reviewedClimbSpeed(actor):customSpeedFt;
  if(mode==='swim'&&!canUseSwim(actor))return 0;
  // A derived Speed already includes live land modifiers; do not apply them twice.
  const fraction=mode==='climb'||mode==='swim'||mode==='fly'?derivedSpeedFraction(actor,mode):undefined;
  const derivedSpeed=fraction===undefined?undefined:Math.min(Math.floor(movementAllowanceFt(actor,allCombatants,'stride',undefined,5,nowSeconds,movementPenaltyFt)*fraction),mode!=='climb'&&mode!=='swim'&&mode!=='fly'||!liveSpeedEqualsLand(actor,mode,nowSeconds)?Infinity:liveSpeedShareCap(actor,mode,nowSeconds));
  if(derivedSpeed!==undefined&&alternate===undefined)return derivedSpeed;
  // Encounter speed already includes the Strength reduction. Restore only
  // that relief, preserving independent armor exceptions and alternate speeds.
  const profile=coveringArmor(actor);
  const relief=profile&&tenaciousActive(actor)&&actor.playerAttributes!.str>=profile.strength&&!hasDwarfFeat(actor,'Unburdened Iron')
    ?Math.min(5,-profile.speedPenalty):0;
  const baseSpeed = alternate===undefined?Math.max(0,actor.speedFt+createdArmorSpeedChange(actor)-relief):armorAdjustedBaseSpeed(alternate,profile,actor.playerAttributes?.str,hasDwarfFeat(actor,'Unburdened Iron'),tenaciousActive(actor));
  const conditionPenalties=conditionSpeedModifiers(effects).map(m=>-Math.min(0,m.value));
  const speedMembers=[...liveCompiledModifiers(actor,'all-speeds',undefined,{nowSeconds}),...(alternate===undefined&&!isFlying?[...liveCompiledModifiers(actor,'land-speed',undefined,{nowSeconds}),...innovationArmorModifiers(actor,'land-speed',hasSuccessfulOverdrive(actor))]:[])];
  const compiled=[...new Map(speedMembers.map(m=>[m.source,m])).values()];
  const legacyStatusBonus=Math.max(0,actor.side==='pc'&&hasCondition(actor,'Panache')?panacheSpeed(actor,panacheSpeedBonus):0,hasCondition(actor,'Bosun Command Speed')?10:0,meddlingSpeed(actor),actor.side!=='enemy'&&hasCondition(actor,'Scamper')?5:0,
    alternate===undefined&&!isFlying?getConditionValue(actor,'Quick Footed'):0,
    alternate===undefined&&!isFlying?nativeClassLandSpeedBonus(actor):0,
    alternate===undefined&&!isFlying?blessedSwiftnessSpeed(actor,allCombatants):0,
    alternate===undefined?Math.max(0,stanceSpeedModifierFt({...actor,armored:actor.wearingArmor})):0);
  const stacked=stackModifiers([...(actor.activityGrant?.speed?[{source:'activity:speed',...actor.activityGrant.speed}]:[]),{source:'active-movement-speed-penalty',type:'circumstance',value:-movementPenaltyFt},{source:'mount:gallop',type:'circumstance',value:actor.galloping&&mode==='stride'?10:0},{source:'condition:movement-speed-bonus',type:'circumstance',value:mode==='stride'?Math.max(0,actor.conditions.find(c=>c.name==='Movement Speed Bonus')?.value??0):0},...compiled,...wornSpeedModifiers(actor,isFlying?'fly':alternate!==undefined&&(mode==='climb'||mode==='swim')?mode:'land'),...(alternate===undefined&&!isFlying?coatingSpeedModifiers(actor.conditions):[]),...l4StatusSpeedModifiers(actor),...warpStepSpeed(actor.conditions),...ownedRuleSpeedModifiers(actor,alternate===undefined&&!isFlying),...(mode!=='swim'&&mode!=='climb'?kineticAirAuraSpeedModifiers(actor):[]),...clingingSpeedModifiers(actor,allCombatants),...stanceTerrainSpeedModifiers(actor,allCombatants),...impalementSpeedModifiers(actor.conditions),...(alternate===undefined&&!isFlying?conditionOwnedSpeedModifiers(actor.conditions):[]),...conditionOwnedSpeedModifiers(actor.conditions,true),...staggeringFireSpeedModifiers(actor),...timedConsumableAllSpeedModifiers(actor.conditions),...ancestryAllSpeedModifiers(actor),...(alternate===undefined&&!isFlying?ancestryLandSpeedModifiers(actor):[]),...(alternate===undefined&&!isFlying?timedConsumableSpeedModifiers(actor.conditions):[]),{source:'legacy:status-speed',type:'status',value:legacyStatusBonus},{source:'feats:elbj75qsUerbM725',type:'status',value:actor.nativeArchetypeSpeedBaseline?scoutSpeedStatus(actor):0},...(alternate===undefined&&!isFlying&&actor.rageDamageMode==='wooden'&&hasCondition(actor,'Raging')?[{source:'class-features:qVAeSFTI1dq64bB8',type:'untyped' as const,value:-10}]:[]),...(actor.side==='enemy'&&mode==='stride'&&hasCondition(actor,'Scamper')?[{source:'creature:scamper',type:'untyped' as const,value:5}]:[])]);
  const speedBonuses=stacked.trace.filter(t=>t.applied&&t.modifier.value>0).reduce((n,t)=>n+t.modifier.value,0);
  const unimpeded=stridesUnimpeded(actor,mode);
  const speedPenalties=stacked.trace.filter(t=>t.applied&&t.modifier.value<0&&!(unimpeded&&(t.modifier.type==='status'||t.modifier.type==='circumstance'))).map(t=>-t.modifier.value);
  const speedLockPenalty=liveSpeedLockPenalty(actor,{nowSeconds});
  const speed=speedLockPenalty!==undefined
    ?adjustedSpeed(baseSpeed,-speedLockPenalty)
    :adjustedSpeed(baseSpeed,speedBonuses
      +(activeClassStance(actor)==='Mountain Stance'||alternate===undefined?Math.min(0,stanceSpeedModifierFt({...actor,armored:actor.wearingArmor})):0)
      -ancestrySpeedPenalties(actor,[...conditionPenalties,...speedPenalties,...(alternate===undefined&&!isFlying?[-heldShieldSpeedPenalty(actor)]:[]),unimpeded?0:Math.max(getConditionValue(actor,'Fling Magic (Cold)'),getConditionValue(actor,'Chilling Spray'),getConditionValue(actor,'Frost Vial'),...actor.conditions.filter(c=>c.name==='Clinging Ice').map(c=>c.value??0))]));
  if(speed===0||mode==='crawl'&&crawlDistance(actor,speed)===0)return derivedSpeed??0;
  const maxCost =
    mode === 'crawl' ? crawlDistance(actor,speed) : mode === 'step'
      ? Math.max(stepDistanceFt,smokeThroughBamboo(actor)?10:5,activeClassStance(actor)==='Tiger Stance'&&speed>=20?10:5)
      : mode === 'sneak'
      ? skillMovementAllowance(actor,mode,speed,verySneakyMaxDistance(actor,speed))
      : mode === 'climb'
      ? alternate===undefined?climbMovementAllowance(actor,speed,'criticalSuccess'):Math.max(speed,skillMovementHasFullSpeed(actor,'climb')?movementAllowanceFt(actor,allCombatants,'stride',undefined,5,nowSeconds,movementPenaltyFt):0)
      : mode==='swim'&&alternate===undefined&&!actor.activityLeap?.intoWater?swimMovementAllowance(actor,speed,'criticalSuccess')
      : mode==='stride'?speed*(actor.activityGrant?.speedTimes??1):speed;

  return Math.max(maxCost,derivedSpeed??0);
}

const skatingModes=new Set<ReachableMovementMode>(['stride','sneak','tumble','crawl']);
const isSkatingRoute=(c:Combatant['conditions'][number])=>c.name==='Item Coating'&&c.value!==undefined&&skatingBonus([c])>0;
function descends(path:readonly string[],tileMap:Map<string,GridTile>):boolean{
  const heights=path.map(k=>tileMap.get(k)?.elevationFt??0);
  return heights.some((h,i)=>i>0&&h<heights[i-1]);
}
/** Whether every rise and drop on this route is natural stone. */
export function climbsOnlyStone(path:readonly string[],tileMap:Map<string,GridTile>):boolean{
  const tiles=path.map(k=>tileMap.get(k)),changes=tiles.slice(1).flatMap((to,i)=>{
    const from=tiles[i],rise=(to?.elevationFt??0)-(from?.elevationFt??0);
    return rise?[(rise>0?to:from)?.naturalStone===true]:[];
  });
  return changes.length>0&&changes.every(Boolean);
}
/** The same actor, marked when this exact route climbs only natural stone. */
export const climbForPath=(actor:Combatant,path:readonly string[]|undefined,mode:ReachableMovementMode,tileMap:Map<string,GridTile>):Combatant=>
  mode==='climb'&&path&&climbsStoneFaster(actor)&&climbsOnlyStone(path,tileMap)?{...actor,climbRoute:'natural-stone'}:actor;
/** The same actor with the skating bonus this exact route earns. */
export function skateForPath(actor:Combatant,path:readonly string[]|undefined,mode:ReachableMovementMode,state:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>):Combatant{
  const skate=skatingBonus(actor.conditions);
  if(!skate||!path?.length||!skatingModes.has(mode))return actor;
  const profile=movementTraversalProfile(actor,mode,state,encounter,tileMap),smooth=skatingAt(actor,skate);
  const point=(k:string)=>{const [x,y]=k.split(',').map(Number);return {x,y};};
  let diagonals=diagonalSteps(actor);
  for(let i=1;i<path.length;i++){
    const step=movementTraversalStep(smooth,point(path[i-1]),point(path[i]),tileMap,profile,diagonals,false,false);
    if(!step)return skatingAt(actor,0);
    diagonals=step.diagonalCount;
  }
  return skatingAt(actor,descends(path,tileMap)?2*skate:skate);
}
export interface ReachableCell { cost:number; passedEnemyId?:string; dropFt?:number; path:readonly string[] }
export function computeReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  allCombatants: Combatant[],
  mode: ReachableMovementMode = 'stride',
  customSpeedFt?: number,
  horizontalFlightOnly=false,
  exactPath?:readonly string[],
  stepDistanceFt=5,
  nowSeconds?:number
): Map<string, ReachableCell> {
  // Skating is fast only on a route without difficult ground, and fastest downhill.
  const skate=skatingBonus(actor.conditions);
  if(skate&&skatingModes.has(mode)&&!hasCondition(actor,'Flying')&&!actor.conditions.some(isSkatingRoute)){
    const reach=(value:number)=>computeReachableCells(skatingAt(actor,value),encounter,tileMap,allCombatants.map(c=>c.id===actor.id?skatingAt(c,value):c),mode,customSpeedFt,horizontalFlightOnly,exactPath,stepDistanceFt,nowSeconds);
    const merged=reach(0);
    for(const [value,cells] of [[skate,reach(skate)],[2*skate,reach(2*skate)]] as const)for(const [key,cell] of cells)
      if(cell.cost<(merged.get(key)?.cost??Infinity)&&(value===skate||descends(cell.path,tileMap)))merged.set(key,cell);
    return merged;
  }
  // Natural stone lets a Cavernstalker go further, on routes that climb nothing else.
  if(mode==='climb'&&!actor.climbRoute&&climbsStoneFaster(actor)&&[...tileMap.values()].some(t=>t.naturalStone)){
    const reach=(climbRoute:'natural-stone'|'other')=>computeReachableCells({...actor,climbRoute},encounter,tileMap,allCombatants,mode,customSpeedFt,horizontalFlightOnly,exactPath,stepDistanceFt,nowSeconds);
    const merged=reach('other');
    for(const [key,cell] of reach('natural-stone'))if(!merged.has(key)&&climbsOnlyStone(cell.path,tileMap))merged.set(key,cell);
    return merged;
  }
  // Use the same inherited movement permission as the transactional planner.
  if(actor.mountedOnId||perchOf(actor)||combatActionRestrictions(actor,{id:mode,traits:['move']}).length)return new Map();

  // A source-owned approach grant constrains the shared planner, not a monster-specific AI.
  const approach=actor.conditions.find(c=>c.compelledApproach&&c.sourceId);
  const destination=approach&&allCombatants.find(c=>c.id===approach.sourceId&&!c.defeated);
  if(approach&&(!destination||creatureDistanceFt(actor,destination)<=5))return new Map();
  // Replay must have the same destination options as the unrestricted path search;
  // a forged short exact path must not make itself the best available move.
  const approachOptions=approach&&exactPath
    ?computeReachableCells(actor,encounter,tileMap,allCombatants,mode,customSpeedFt,horizontalFlightOnly,undefined,stepDistanceFt,nowSeconds)
    :undefined;

  const flightSneak=mode==='sneak'&&usesFlightForSneak(actor);
  if(hasReviewedWispImmunity(actor)&&mode!=='fly'&&!flightSneak)return new Map();
  if(flightSneak&&!flightSneakAllowed(actor,tileMap))return new Map();
  if(mode==='swim'&&(!waterFootprint(actor,tileMap)||actor.mountedOnId||actor.mountedRiderId&&!actor.isMount&&!independentPassenger(actor,allCombatants)||hasCondition(actor,'Flying')))return new Map();
  if(mode==='crawl'&&!hasCondition(actor,'Prone'))return new Map();
  const profile=movementTraversalProfile(actor,flightSneak?'fly':mode,allCombatants,encounter,tileMap);
  const optimisticTumble=mode==='tumble'&&!!ownedArchetypeGrant(actor,'acrobat');
  const maxCost=movementAllowanceFt(actor,allCombatants,mode,customSpeedFt,stepDistanceFt,nowSeconds);
  if(maxCost===0)return new Map();

  const occupiedByEnemy = new Map<string, Set<string>>();

  const followerIds=new Set(clingingFollowers(actor,allCombatants).map(a=>a.id));
  if(followerIds.size&&(flightSneak||!['stride','step','crawl','sneak'].includes(mode)))return new Map();
  const occupants=[...allCombatants,...thrallOccupants(allCombatants).filter(t=>!allCombatants.some(c=>c.id===t.id))].filter(c=>!followerIds.has(c.id));
  for (const c of occupants) {
    if (c.id === actor.id || c.defeated || c.mountedOnId) continue;
    for(const k of occupiedSquareKeys(c)){
      if(!canTransitCreature(actor,c)){
        const ids=occupiedByEnemy.get(k)??new Set<string>();ids.add(c.id);occupiedByEnemy.set(k,ids);
      }
    }
  }

  const lockedDown=actor.conditions.some(c=>c.staysWithin);
  // The unused terrain allowance is part of path state, not a persistent resource.
  const stateKey=(key:string,diag:number,enemy?:string,ruggedUsed=false,lensUsed=false)=>key+'|'+diag%2+'|'+ruggedUsed+'|'+lensUsed+'|'+(enemy??'');
  const visited=new Map<string,number>();
  const bestCost = new Map<string, number>();
  const passedEnemy = new Map<string, string | undefined>();
  const maxDropMap = new Map<string, number>();
  const paths = new Map<string, readonly string[]>();
  const startKey = tileKey(actor.x, actor.y);
  if(exactPath&&(exactPath.length<2||exactPath[0]!==startKey||new Set(exactPath).size!==exactPath.length))return new Map();
  const initialDiagonalCount=diagonalSteps(actor);
  const sprintRank=mode==='stride'?waterSprintRank(actor):0;
  visited.set(stateKey(startKey,initialDiagonalCount),0);
  bestCost.set(startKey, 0);

  // A route the player did not draw never runs through a snare their side set.
  // They may still choose that square, or draw a route across it.
  const avoid=exactPath||mode==='fly'||flightSneak||isAirborne(actor)?undefined:knownSnareKeys(allCombatants,encounter.id,actor);

  const queue: Array<{ x: number; y: number; cost: number; diagCount: number; enemyPassed?: string; path:readonly string[]; dropFt:number; ruggedUsed:boolean; lensUsed:boolean }> = [
    { x: actor.x, y: actor.y, cost: 0, diagCount: initialDiagonalCount, path:[startKey], dropFt:0, ruggedUsed:false, lensUsed:false },
  ];

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const curr = queue.shift()!;
    if(curr.path.length>1&&avoid?.size&&profile.footprint.keysAt(curr.x,curr.y).some(k=>avoid.has(k)))continue;
    if(curr.cost!==visited.get(stateKey(tileKey(curr.x,curr.y),curr.diagCount,curr.enemyPassed,curr.ruggedUsed,curr.lensUsed)))continue;

    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      const next={x:nx,y:ny};
      if(!profile.footprint.stepFits(curr,next,encounter,tileMap))continue;
      const nk=tileKey(nx,ny),keys=profile.footprint.keysAt(nx,ny);
      if(exactPath&&exactPath[curr.path.length]!==nk)continue;
      if(lockedDown&&!mayMoveTo(actor,next,allCombatants))continue;
      const enemyIds=[...new Set(keys.flatMap(k=>[...(occupiedByEnemy.get(k)??[])]))];
      if(enemyIds.length&&(mode!=='tumble'||enemyIds.length>1||(curr.enemyPassed&&curr.enemyPassed!==enemyIds[0])))continue;
      const enemyIdAtNext=enemyIds[0];
      const nextElev=getTileElevationFt(nx,ny,tileMap);
      if(followerIds.size&&!clingingStepFits(actor,{x:curr.x,y:curr.y,zFt:getTileElevationFt(curr.x,curr.y,tileMap)},{x:nx,y:ny,zFt:nextElev},allCombatants,encounter,tileMap))continue;
      if((horizontalFlightOnly||flightSneak)&&((mode!=='fly'&&!flightSneak)||!horizontalFlightStepFits(actor,nx,ny,tileMap)))continue;
      const sprintSurface=sprintRank>=6&&(sprintRank===8||!!exactPath)&&waterSprintSurfaceStep(actor,tileMap,exactPath??[...curr.path,nk],curr.path.length,maxCost,initialDiagonalCount);
      const step=movementTraversalStep(actor,curr,next,tileMap,sprintSurface?{...profile,waterSprintSurface:true}:profile,curr.diagCount,curr.ruggedUsed,!!enemyIdAtNext&&!optimisticTumble&&!scamperUnderfoot(actor),curr.lensUsed);
      if(!step)continue;
      // Check each traversed footprint so a safe final anchor cannot conceal
      // a route through an obvious hazard or a falling edge.
      if(approach&&(step.dropFt>0||keys.some(k=>{
        const tile=tileMap.get(k);
        return (tile?.terrain==='hazard'&&tile.hazardKind!=='trap')||
          (approach.compelledApproach!.avoidWater&&tile?.terrain==='water'&&!['none','amphibious','water'].includes(actor.aquaticBreathing??'air')&&!timedConsumableWaterBreathing(actor.conditions));
      })))continue;
      const {cost:moveCost,diagonalCount:nextDiagCount,ruggedUsed,lensUsed}=step;
      const nextCost = curr.cost + moveCost;
      if (nextCost > maxCost) continue;

      const carryEnemy=curr.enemyPassed??enemyIdAtNext;
      const key=stateKey(nk,nextDiagCount,carryEnemy,ruggedUsed,lensUsed);
      if(nextCost>=(visited.get(key)??Infinity))continue;
      visited.set(key,nextCost);
      const dropFt=Math.max(curr.dropFt,step.dropFt);
      const path=[...curr.path,nk];
      queue.push({x:nx,y:ny,cost:nextCost,diagCount:nextDiagCount,enemyPassed:carryEnemy,path,dropFt,ruggedUsed,lensUsed});
      if((mode!=='tumble'||carryEnemy)&&nextCost<(bestCost.get(nk)??Infinity)){
        bestCost.set(nk,nextCost);passedEnemy.set(nk,carryEnemy);
        if(dropFt)maxDropMap.set(nk,dropFt);else maxDropMap.delete(nk);
        paths.set(nk,path);
      }
    }
  }

  // Cannot END movement on an occupied square or starting square
  const result = new Map<string, ReachableCell>();
  for (const [k, cost] of bestCost.entries()) {
    if (k === startKey) continue;
    const [x,y]=k.split(',').map(Number);
    // A route that ends on a mound climbed or flew there, or began on one.
    if(!footprintFits({...actor,x,y,zFt:Math.max(actor.zFt,getTileElevationFt(x,y,tileMap))},encounter,tileMap)||!canShareFootprint({...actor,x,y},occupants)||!withinTether(actor,{x,y},allCombatants))continue;
    const ep = passedEnemy.get(k);
    if (mode === 'tumble' && !ep) continue; // Tumble Through highlights destinations that actually cross an enemy!
    result.set(k, { cost, passedEnemyId: ep, dropFt: maxDropMap.get(k),path:paths.get(k)! });
  }
  // Master Water Sprint has a straight-line path constraint. Evaluate the
  // eight rays independently so ordinary shortest-path pruning cannot lose
  // a valid runup. Exact-path replay shares the very same cost primitive.
  if(sprintRank===6&&!exactPath&&!approach){
    for(const [dx,dy] of dirs){
      const route=[startKey];
      for(let n=1;n<=Math.floor(maxCost/5);n++){
        const x=actor.x+n*dx,y=actor.y+n*dy;
        if(x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight)break;
        route.push(tileKey(x,y));
      }
      if(route.length<2)continue;
      for(const [key,cell] of computeReachableCells(actor,encounter,tileMap,allCombatants,mode,customSpeedFt,horizontalFlightOnly,route,stepDistanceFt)){
        if(cell.cost<(result.get(key)?.cost??Infinity))result.set(key,cell);
      }
    }
  }
  if(destination){
    const distance=(key:string)=>{
      const [x,y]=key.split(',').map(Number);
      return creatureDistanceFt({...actor,x,y,zFt:getTileElevationFt(x,y,tileMap)},destination);
    };
    let bestDistance=creatureDistanceFt(actor,destination);
    let bestCost=Infinity;
    for(const [key,cell] of result){
      const d=distance(key);
      if(d<bestDistance){bestDistance=d;bestCost=cell.cost;}
      else if(d===bestDistance&&d<creatureDistanceFt(actor,destination))bestCost=Math.min(bestCost,cell.cost);
    }
    for(const [key,cell] of result){
      if(distance(key)!==bestDistance||cell.cost!==bestCost||
        (approachOptions&&approachOptions.get(key)?.cost!==cell.cost))result.delete(key);
    }
  }
  return result;
}

/** Choose ordinary locomotion candidates using the same movement geometry.
 * Prefer Stride on equal cost; mark only destinations reached by Swim. */
export function enemyMovementCells(actor:Combatant,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,state:Combatant[]){
  const flight=reviewedFlySpeed(actor)!==undefined;
  const reachable=flight?reviewedHorizontalFlightCells(actor,encounter,tileMap,state):computeReachableCells(actor,encounter,tileMap,state,'stride');
  const swimDestinations=new Set<string>();
  if(!flight)for(const [key,cell] of computeReachableCells(actor,encounter,tileMap,state,'swim')){
    const land=reachable.get(key);
    if(!land||cell.cost<land.cost){reachable.set(key,cell);swimDestinations.add(key);}
  }
  return {flight,reachable,swimDestinations};
}
