import { blessedSwiftnessSpeed } from '../progression/champion';
import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { stanceSpeedModifierFt } from '../../earlyClassFeatures';
import { combatActionRestrictions,projectCombatConditions } from '../integration/combatConditionProjection';
import { ancestrySpeedPenalties, ignoresAncestryTerrain, verySneakyMaxDistance } from '../../ancestryFeatEffects';
import { adjustedSpeed,conditionSpeedModifiers,conditionTerrain } from '../effects/movement';
import { panacheSpeedBonus } from '../../playerRules';
import { panacheSpeed } from '../integration/dedicationCombatEffects';
import { hasCondition, getConditionValue } from './conditionState';
import { tileKey, getTileElevationFt, occupiedSquareKeys, footprintStepFits, canTransitCreature, canShareFootprint, diagonalSteps } from './gridGeometry';
import { isWall } from './visibility';

import {ignoresRangerTerrain} from '../integration/rangerTerrain';
import { hasReviewedRuggedTravel } from '../integration/ruggedTravel';
import { hasReviewedWispImmunity } from '../integration/wispSpellImmunity';

/** Exact pinned Monster Core actor KgJq51AeYrENo3Db has land Speed 0
 * and fly Speed 50. Only acquired, source-verified actors receive it. */
export function reviewedFlySpeed(actor:Combatant):number|undefined{
  return hasReviewedWispImmunity(actor)?50:undefined;
}
/** This first flight slice uses the board's existing tile-elevation model.
 * Restrict it to horizontal moves at ground elevation; no invented ascent,
 * hover, falling, or vertical occupancy semantics. */
export function reviewedHorizontalFlightCells(actor:Combatant,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,state:readonly Combatant[]):Map<string,ReachableCell>{
  const speed=reviewedFlySpeed(actor);
  if(speed===undefined||actor.zFt!==getTileElevationFt(actor.x,actor.y,tileMap)||
    actor.mountedOnId||actor.mountedRiderId||['Flying','Blinded','Confused','Fleeing','Controlled'].some(n=>actor.conditions.some(c=>c.name===n)))return new Map();
  return computeReachableCells(actor,encounter,tileMap,[...state],'fly',speed,true);
}

/** Crawl keeps the normal Prone requirement and uses the same adjusted land
 * speed for preview and transaction planning. Rank-based improvements do not stack. */
export function crawlDistance(actor:Combatant,speed:number):number{
 if(speed<10)return 0;
 const rank=actor.skillRanks?.acrobatics??0;
 const owns=(name:string)=>actor.feats?.some(f=>f.name.trim().toLowerCase()===name);
 if(actor.level>=2&&rank>=4&&owns('nimble crawl'))return Math.floor(speed*(rank>=6?1:0.5)/5)*5;
 if(actor.level>=3&&owns('skitter'))return Math.floor(speed/10)*5;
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
export type ReachableMovementMode='stride'|'step'|'tumble'|'climb'|'fly'|'crawl'|'sneak';
/** Shared effective movement allowance; legality is checked separately. */
export function movementAllowanceFt(actor:Combatant,allCombatants:readonly Combatant[],mode:ReachableMovementMode,customSpeedFt?:number):number{
  const isFlying=mode!=='crawl'&&(mode==='fly'||hasCondition(actor,'Flying'));
  // Encumbered: -10 ft Speed (minimum 5 ft).
  const effects=projectCombatConditions(actor);
  const baseSpeed = customSpeedFt ?? actor.speedFt;
  const conditionPenalties=conditionSpeedModifiers(effects).map(m=>-Math.min(0,m.value));
  const speed = adjustedSpeed(baseSpeed, Math.max(actor.side==='pc'&&hasCondition(actor,'Panache')?panacheSpeed(actor,panacheSpeedBonus):0,hasCondition(actor,'Bosun Command Speed')?10:0,hasCondition(actor,'Scamper')?5:0,
    customSpeedFt===undefined&&!isFlying?nativeClassLandSpeedBonus(actor):0,
    customSpeedFt===undefined&&!isFlying?blessedSwiftnessSpeed(actor,allCombatants):0,
    customSpeedFt===undefined?Math.max(0,stanceSpeedModifierFt({...actor,armored:actor.wearingArmor})):0)
    + (customSpeedFt===undefined?Math.min(0,stanceSpeedModifierFt({...actor,armored:actor.wearingArmor})):0)
    - ancestrySpeedPenalties(actor,[...conditionPenalties,Math.max(getConditionValue(actor,'Chilling Spray'),getConditionValue(actor,'Frost Vial'),...actor.conditions.filter(c=>c.name==='Clinging Ice').map(c=>c.value??0))]));
  if(speed===0||mode==='crawl'&&crawlDistance(actor,speed)===0)return 0;
  const maxCost =
    mode === 'crawl' ? crawlDistance(actor,speed) : mode === 'step'
      ? 5
      : mode === 'sneak'
      ? verySneakyMaxDistance(actor,speed)
      : mode === 'climb'
      ? Math.max(5, Math.floor(speed / 2 / 5) * 5)
      : speed;

  return maxCost;
}

export interface ReachableCell { cost:number; passedEnemyId?:string; dropFt?:number; path:readonly string[] }
export function computeReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  allCombatants: Combatant[],
  mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly' | 'crawl' | 'sneak' = 'stride',
  customSpeedFt?: number,
  horizontalFlightOnly=false,
  exactPath?:readonly string[]
): Map<string, ReachableCell> {
  // Use the same inherited movement permission as the transactional planner.
  if(combatActionRestrictions(actor,{id:mode,traits:['move']}).length)return new Map();

  if(reviewedFlySpeed(actor)!==undefined&&mode!=='fly')return new Map();
  if(mode==='crawl'&&!hasCondition(actor,'Prone'))return new Map();
  const isFlying = mode !== 'crawl' && (mode === 'fly' || hasCondition(actor, 'Flying'));
  const maxCost=movementAllowanceFt(actor,allCombatants,mode,customSpeedFt);
  if(maxCost===0)return new Map();
  const blind=conditionTerrain(projectCombatConditions(actor),true)==='difficult';
  const rugged=!isFlying&&!blind&&(mode==='step'||mode==='stride'||mode==='sneak')&&occupiedSquareKeys(actor).length===1&&hasReviewedRuggedTravel(actor);

  const occupiedByEnemy = new Map<string, Set<string>>();

  for (const c of allCombatants) {
    if (c.id === actor.id || c.defeated || c.mountedOnId) continue;
    for(const k of occupiedSquareKeys(c)){
      if(!canTransitCreature(actor,c)){
        const ids=occupiedByEnemy.get(k)??new Set<string>();ids.add(c.id);occupiedByEnemy.set(k,ids);
      }
    }
  }

  // The unused terrain allowance is part of path state, not a persistent resource.
  const stateKey=(key:string,diag:number,enemy?:string,ruggedUsed=false)=>JSON.stringify([key,diag%2,enemy??'',ruggedUsed]);
  const visited=new Map<string,number>();
  const bestCost = new Map<string, number>();
  const passedEnemy = new Map<string, string | undefined>();
  const maxDropMap = new Map<string, number>();
  const paths = new Map<string, readonly string[]>();
  const startKey = tileKey(actor.x, actor.y);
  if(exactPath&&(exactPath.length<2||exactPath[0]!==startKey||new Set(exactPath).size!==exactPath.length))return new Map();
  const initialDiagonalCount=diagonalSteps(actor);
  visited.set(stateKey(startKey,initialDiagonalCount),0);
  bestCost.set(startKey, 0);

  const queue: Array<{ x: number; y: number; cost: number; diagCount: number; enemyPassed?: string; path:readonly string[]; dropFt:number; ruggedUsed:boolean }> = [
    { x: actor.x, y: actor.y, cost: 0, diagCount: initialDiagonalCount, path:[startKey], dropFt:0, ruggedUsed:false },
  ];

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const curr = queue.shift()!;
    if(curr.cost!==visited.get(stateKey(tileKey(curr.x,curr.y),curr.diagCount,curr.enemyPassed,curr.ruggedUsed)))continue;
    const currElev = getTileElevationFt(curr.x, curr.y, tileMap);

    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      const next={...actor,x:nx,y:ny};
      if(!footprintStepFits({...actor,x:curr.x,y:curr.y},next,encounter,tileMap))continue;
      const nk=tileKey(nx,ny),keys=occupiedSquareKeys(next);
      if(exactPath&&exactPath[curr.path.length]!==nk)continue;
      const previous=new Set(occupiedSquareKeys({...actor,x:curr.x,y:curr.y}));
      const entered=keys.filter(k=>!previous.has(k));
      const enemyIds=[...new Set(keys.flatMap(k=>[...(occupiedByEnemy.get(k)??[])]))];
      if(enemyIds.length&&(mode!=='tumble'||enemyIds.length>1||(curr.enemyPassed&&curr.enemyPassed!==enemyIds[0])))continue;
      const enemyIdAtNext=enemyIds[0];
      const tiles=entered.map(k=>tileMap.get(k));
      const nextElev=getTileElevationFt(nx,ny,tileMap);
      if(horizontalFlightOnly&&(mode!=='fly'||nextElev!==actor.zFt||keys.some(k=>{const t=tileMap.get(k);return (t?.elevationFt??0)!==actor.zFt||t?.terrain==='hazard';})))continue;
      const deltaZ=nextElev-currElev;
      const deltas=entered.map(k=>(tileMap.get(k)?.elevationFt??0)-currElev);
      const up=Math.max(deltaZ,...deltas),down=Math.min(deltaZ,...deltas);
      if(!isFlying&&mode!=='climb'&&up>5)continue;
      if(mode==='step'&&(up!==0||down!==0))continue;

      // Elevation check (2.5-ft granular rules!)
      if (!isFlying && mode !== 'climb') {
        if (deltaZ > 5) continue; // > 5 ft requires Climb or Fly!
      }
      if (mode === 'step' && deltaZ !== 0) continue; // Cannot Step up an elevation ledge!

      const isDiag = dx !== 0 && dy !== 0;
      const nextDiagCount = isDiag ? curr.diagCount + 1 : curr.diagCount;
      let moveCost = isDiag && nextDiagCount % 2 === 0 ? 10 : 5;
      let ruggedUsed=curr.ruggedUsed;

      if (!isFlying) {
        if (tiles.some(t=>t?.terrain==='greater_difficult')) {
          if (mode === 'step') continue;
          moveCost += 10;
        } else if (tiles.some(t=>(t?.terrain==='difficult'&&!ignoresRangerTerrain(actor,t)&&!ignoresAncestryTerrain(actor,t))||t?.terrain==='water') || blind) {
          if(rugged&&!ruggedUsed&&tiles.length===1&&tiles[0]?.terrain==='difficult'&&up===0&&down===0){
            ruggedUsed=true;
          }else{
            if (mode === 'step') continue;
            moveCost += 5;
          }
        } else if (enemyIdAtNext && mode === 'tumble') {
          // Tumble Through: the enemy's space is difficult terrain.
          moveCost += 5;
        }

        // Granular 2.5-ft elevation movement costs!
        if (up > 2.5 && up <= 5) {
          moveCost += 10; // +5 ft step-up = Greater Difficult Terrain
        } else if (up > 0 && up <= 2.5) {
          moveCost += 5; // +2.5 ft step-up = Difficult Terrain
        }
      }

      const nextCost = curr.cost + moveCost;
      if (nextCost > maxCost) continue;

      const carryEnemy=curr.enemyPassed??enemyIdAtNext;
      const key=stateKey(nk,nextDiagCount,carryEnemy,ruggedUsed);
      if(nextCost>=(visited.get(key)??Infinity))continue;
      visited.set(key,nextCost);
      const dropFt=Math.max(curr.dropFt,!isFlying&&down<=-5?Math.abs(down):0);
      const path=[...curr.path,nk];
      queue.push({x:nx,y:ny,cost:nextCost,diagCount:nextDiagCount,enemyPassed:carryEnemy,path,dropFt,ruggedUsed});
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
    if(!canShareFootprint({...actor,x,y},allCombatants))continue;
    const ep = passedEnemy.get(k);
    if (mode === 'tumble' && !ep) continue; // Tumble Through highlights destinations that actually cross an enemy!
    result.set(k, { cost, passedEnemyId: ep, dropFt: maxDropMap.get(k),path:paths.get(k)! });
  }
  return result;
}
