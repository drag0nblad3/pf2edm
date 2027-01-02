import {ownsPracticeFeat} from '../../animistPractices';
import {isAirborne} from './groundContact';
import {mapWallKind} from '../../../data/mapWalls';
import {interiorLine} from '../effects/internalContainment';
import {preciseWavesenseReaches} from '../integration/impreciseWaterSense';
import {groundSenseReaches,preciseTremorsenseReaches} from '../integration/impreciseGroundSense';
import {auraTremorsense} from '../integration/kineticistAuraJunctions';
import {ownedRuleSenseRange,bloodBearingTarget} from '../imports/ownedSenseRules';
import {ancestryEcholocationRange,ancestryMotionSenseRange,ancestryTremorsenseRange,ancestryScentRange} from '../../ancestryCombatPassives';
import {classFeatRangedStrikeTargetDC,thousandVisionsReach} from './classFeatPassives';
import {compiledSeeUnseen,hasCompiledTargetingConcealment} from '../effects/compiledEffects';
import {nocturnalScentRange} from './levelSixClassFeats';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {detectionFor} from './stealthDetection';
import {timedConsumableTargetingDC,timedConsumableTargetingConcealment} from '../integration/timedConsumableEffects';
import {targetingRequirement,type Detection} from '../effects/conditionChecks';
import { clingingPowder,invisibleState,invisibleUnseenFor } from '../integration/wispVisibility';
import type { Combatant, CombatEncounterData, GridTile, MapLightSource, DarknessZone, LightLevel, RaisedSection } from '../../../types/pf2e';
import {perchOf, LEDGE_FT, verticalDistanceFt, wallBetween, tileKey, getPf2eDistanceFt, getPf2eDistanceFt3D, spacesWithinReach, setWallsApart, footprintCells, creatureDistanceFt, type Footprint } from './gridGeometry';
import { hasCondition, unseenStateFor } from './conditionState';
import {effectiveRageVision,elementalRageConceals,visualFidelity} from '../../playerRules';
import {keenEyesTargetDC,type TargetingFlatDC} from '../integration/keenEyes';
import {blendedDC,ignoresFog,ignoresSmoke} from '../integration/smokeVision';
import {publishedMotionSenseRange,publishedBloodScentRange,publishedBloodScentAcuity} from '../integration/publishedSenseSource';
import {boundSpellArea,spellAreaHeight} from '../imports/compiledSpellAreas';
import {hasHuntsByScent} from '../integration/liveCompiledEffects';

export function isWall(x: number, y: number, tileMap: Map<string, GridTile>): boolean {
  return tileMap.get(tileKey(x, y))?.terrain === 'wall';
}

/** Whether the wall in this square lets sight and shots through or over, with cover: bars, or no higher than a person. */
export function seePastWall(tile: GridTile): boolean {
  const kind = mapWallKind(tile.label);
  return kind.bars === true || (kind.heightFt ?? Infinity) <= 5;
}
/** Whether a wall leaves room above it for whoever flies. */
export const openAbove = (x: number, y: number, tileMap: Map<string, GridTile>) => {
  const tile = tileMap.get(tileKey(x, y));
  return tile?.terrain === 'wall' && mapWallKind(tile.label).heightFt !== undefined;
};

export function isLightBlocker(x: number, y: number, tileMap: Map<string, GridTile>): boolean {
  const tile = tileMap.get(tileKey(x, y));
  if (!tile) return false;
  return tile.terrain === 'wall' ? !seePastWall(tile) : tile.blocksLight === true;
}

/**
 * Bresenham grid raycast for Line of Sight & Cover
 */
export function checkLineAndCover(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  tileMap: Map<string, GridTile>,
  checkLightBlockerOnly = false,
  /** Whether the line passes above this wall, `along` (0 to 1) the way. */
  clears?: (wall: { heightFt: number }, along: number) => boolean
): { blocked: boolean; coverBonus: number } {
  let x0 = ax;
  let y0 = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx - dy;

  let coverBonus = 0;
  const length = Math.max(dx, dy);
  // Raised walls stand on the lines between squares, so each step is checked, the last one too.
  const shut = (px: number, py: number, qx: number, qy: number) => {
    const wall = wallBetween(tileMap, px, py, qx, qy);
    return !!wall && !clears?.(wall, (Math.max(Math.abs(x0 - ax), Math.abs(y0 - ay)) + 0.5) / length);
  };

  const over = (tile: GridTile, halfway = 0) => {
    const heightFt = mapWallKind(tile.label).heightFt;
    return heightFt !== undefined && !!clears?.({ heightFt }, (Math.max(Math.abs(x0 - ax), Math.abs(y0 - ay)) + halfway) / length);
  };
  const solid = (x: number, y: number) => {
    const tile = tileMap.get(tileKey(x, y));
    return tile?.terrain === 'wall' && !seePastWall(tile) && (checkLightBlockerOnly || !over(tile, 0.5));
  };

  while (!(x0 === bx && y0 === by)) {
    const e2 = 2 * err;
    const nx = e2 > -dy ? x0 + sx : x0, ny = e2 < dx ? y0 + sy : y0;
    // Through a corner, one open way past the end of a wall is enough.
    // Two walls of the map that touch at that corner leave none.
    if (nx !== x0 && ny !== y0 && solid(nx, y0) && solid(x0, ny)) return { blocked: true, coverBonus: 0 };
    if (nx === x0 || ny === y0 ? shut(x0, y0, nx, ny)
      : (shut(x0, y0, nx, y0) || shut(nx, y0, nx, ny)) && (shut(x0, y0, x0, ny) || shut(x0, ny, nx, ny))) return { blocked: true, coverBonus: 0 };
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
    if (x0 === bx && y0 === by) break;

    const tile = tileMap.get(tileKey(x0, y0));
    if (checkLightBlockerOnly) {
      if (tile && (tile.terrain === 'wall' ? !seePastWall(tile) : tile.blocksLight)) {
        return { blocked: true, coverBonus: 0 };
      }
    } else {
      const wall = tile?.terrain === 'wall';
      if (wall && !seePastWall(tile) && !over(tile)) {
        return { blocked: true, coverBonus: 0 };
      }
      if (tile?.terrain === 'cover' || wall && seePastWall(tile)) {
        coverBonus = Math.max(coverBonus, 2);
      }
    }
  }

  return { blocked: false, coverBonus };
}

/**
 * Per-Square Light Level Tracking — ONLY differs from ambient light when there is a real reason!
 * - Evenly lit rooms with ambientLight='bright' and no darkness/overrides return 'bright' everywhere with zero shadows.
 * - Dim/Dark rooms with localized light sources illuminate radii and ONLY cast shadow behind large obstacles (blocksLight: true / walls).
 */
export function computeSquareLightLevel(
  x: number,
  y: number,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  lightSources: MapLightSource[],
  darknessZones: DarknessZone[]
): LightLevel {
  const tile = tileMap.get(tileKey(x, y));
  let level: LightLevel = tile?.lightOverride ?? encounter.ambientLight;

  // Short-circuit: if there are no active light sources or darkness zones, no artificial shadows are computed!
  if (lightSources.length === 0 && darknessZones.length === 0) {
    return level;
  }

  // Localized light sources brighten squares within radius (unless blocked by tall walls/pillars with blocksLight)
  for (const src of lightSources) {
    const dist = getPf2eDistanceFt(src.x, src.y, x, y);
    if (dist > src.dimRadiusFt) continue;
    const ray = checkLineAndCover(src.x, src.y, x, y, tileMap, true);
    if (ray.blocked && !(src.unoccludedBright && dist <= src.brightRadiusFt)) continue;
    if (src.brightRadiusFt > 0 && dist <= src.brightRadiusFt) {
      level = 'bright';
    } else if (level === 'dark') {
      level = 'dim';
    }
  }

  // Magical darkness zones suppress light down to dim or dark
  for (const dz of darknessZones) {
    if (dz.concealCells) continue;
    const dist = getPf2eDistanceFt(dz.x, dz.y, x, y);
    if (dist <= dz.radiusFt) {
      if(!dz.reducesOnly||level!=='dark')level = dz.level;
    }
  }

  return level;
}

/** Whether a localized light actually casts a shadow over a footprint.
 * Model opaque creatures and objects on the same plane as light blockers for
 * this query only; it does not change ordinary lighting or targeting. A
 * stronger unobstructed light (or bright ambient lighting) fills the shadow.
 */
export function footprintInCastShadow(actor:Combatant,actors:readonly Combatant[],encounter:CombatEncounterData,
 tiles:Map<string,GridTile>,lights:readonly MapLightSource[]):boolean{
 const footprint=footprintCells(actor);
 if(actor.zFt!==0||!footprint.length||encounter.ambientLight==='bright')return false;
 const occluders=new Map(tiles);
 for(const tile of tiles.values())if(tile.objectKind==='crate'&&tile.terrain==='cover'&&(tile.elevationFt??0)===0)
  occluders.set(tileKey(tile.x,tile.y),{...tile,blocksLight:true});
 for(const other of actors)if(other.id!==actor.id&&!other.defeated&&other.zFt===0&&!other.traits?.some(t=>t.toLowerCase()==='incorporeal'))
  for(const c of footprintCells(other))occluders.set(tileKey(c.x,c.y),{...occluders.get(tileKey(c.x,c.y)),...c,terrain:'open',blocksLight:true});
 return footprint.every(c=>{
  const baseLight=tiles.get(tileKey(c.x,c.y))?.lightOverride??encounter.ambientLight;
  let blocked=0,unblocked=baseLight==='bright'?2:baseLight==='dim'?1:0;
  for(const light of lights){
   const distance=getPf2eDistanceFt(light.x,light.y,c.x,c.y);
   if(distance>light.dimRadiusFt)continue;
   const strength=light.brightRadiusFt>0&&distance<=light.brightRadiusFt?2:1;
   if(checkLineAndCover(light.x,light.y,c.x,c.y,occluders,true).blocked&&!(light.unoccludedBright&&strength===2))blocked=Math.max(blocked,strength);
   else unblocked=Math.max(unblocked,strength);
  }
  return blocked>unblocked;
 });
}

/**
 * Resolves the attacker's senses, the target's lighting and Concealed/Hidden/Undetected into a flat check.
 */
// These senses permit a location check, never precise vision or automatic
// discovery of a creature that succeeded at Sneak or Avoid Notice.
function scentSuppressedInArea(state:readonly Combatant[],actor:Footprint):boolean{
 const cells=footprintCells(actor),z=actor.zFt??0;
 return state.some(o=>o.temporaryTerrain?.some(zone=>{
  const area=zone.contact&&boundSpellArea(zone.contact);
  if(!area?.data.suppressesScent)return false;
  const h=spellAreaHeight(area);
  return zone.cells.some(c=>cells.some(p=>c.x===p.x&&c.y===p.y&&z>=c.elevationFt&&z<c.elevationFt+h));
 }));
}
export function scentReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>,state?:readonly Combatant[]):boolean{
 const native=ancestryScentRange(observer,target);
 const draconic=ownedArchetypeGrant(observer,'draconicScent')?30:undefined;
 const baseline=Math.max(native??0,draconic??0,ownedRuleSenseRange(observer,'scent')??0)||undefined;
 const scent=state&&scentSuppressedInArea(state,observer)?undefined:nocturnalScentRange(observer,baseline);
 return scent!==undefined&&!target.traits?.some(t=>['construct','undead','spirit','incorporeal','elemental'].includes(t.toLowerCase()))&&!checkCreatureLine(observer,target,tiles,scent).blocked;
}
export function impreciseArchetypeSense(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>,state?:readonly Combatant[]){
 if(observer.side!=='pc'||observer.id===target.id||observer.defeated||target.defeated)return;
 if(ownedArchetypeGrant(observer,'tactileFeedback')&&
    (target.hasPublishedSpells||target.spellcasters?.some(c=>c.spells.length)||target.focusSpells?.length||
     target.abilities?.some(a=>a.type==='spell'&&a.spell))&&!checkCreatureLine(observer,target,tiles,60).blocked)return 'spellsense';
 if(target.traits?.some(t=>['spirit','undead'].includes(t.toLowerCase()))&&ownsPracticeFeat(observer,'apparitionSense')&&!checkCreatureLine(observer,target,tiles,30).blocked)return 'apparition sight';
 const spiritsense=observer.conditions.some(c=>c.name==='Dazzled'&&c.suppressesSpiritsense)?undefined:ownedRuleSenseRange(observer,'spiritsense');
 if(spiritsense!==undefined&&target.traits?.some(t=>['spirit','undead','incorporeal'].includes(t.toLowerCase()))&&!checkCreatureLine(observer,target,tiles,spiritsense).blocked)return 'spiritsense';
 const blood=ownedRuleSenseRange(observer,'bloodsense');
 if(blood!==undefined&&bloodBearingTarget(target)&&!checkCreatureLine(observer,target,tiles,blood).blocked)return 'bloodsense';
 if(scentReaches(observer,target,tiles,state))return 'scent';
 const tremor=Math.max(ownedRuleSenseRange(observer,'tremorsense')??0,ancestryTremorsenseRange(observer)??0,auraTremorsense(observer)??0)||undefined;
 if(tremor!==undefined&&groundSenseReaches(observer,target,tiles,tremor))return 'tremorsense';
 // Echolocation reads returning sound, so a deafened creature gets nothing.
 const echo=Math.max(ownedRuleSenseRange(observer,'echolocation')??0,ancestryEcholocationRange(observer)??0);
 if(echo&&!observer.conditions.some(c=>c.name==='Deafened')&&!checkCreatureLine(observer,target,tiles,echo).blocked)return 'echolocation';
 const motion=ancestryMotionSenseRange(observer);
 if(motion!==undefined&&!checkCreatureLine(observer,target,tiles,motion).blocked)return 'motion sense';
 // Living and undead creatures both have the energy this sense reads.
 const life=ownedRuleSenseRange(observer,'lifesense');
 if(life!==undefined&&!target.traits?.some(t=>t.toLowerCase()==='construct')&&!checkCreatureLine(observer,target,tiles,life).blocked)return 'lifesense';
}
export function spellsenseDetects(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>){
 return detectionFor(target.conditions,observer.id)!=='undetected'&&invisibleUnseenFor(target,observer)!=='undetected'&&
   impreciseArchetypeSense(observer,target,tiles)==='spellsense';
}
/** Ignore only the stealth result while asking whether a successful Seek
 * could actually see the subject. Keep lighting and independent conditions. */
export function preciseSightPossible(a:Combatant,t:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>,lights:MapLightSource[],zones:DarknessZone[],nowSeconds?:number){
 if(checkCreatureLine(a,t,tiles).blocked)return false;
 const visible={...t,conditions:t.conditions.filter(c=>c.name!=='Hidden'&&c.name!=='Undetected')};
 return getTargetVisibilityState(a,visible,encounter,tiles,lights,zones,false,false,nowSeconds).state!=='hidden';
}

function sensedVisibilityState(
  attacker: Combatant,
  target: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  lightSources: MapLightSource[],
  darknessZones: DarknessZone[],
  rangedAttack=false,
  forStealthShelter=false,
  nowSeconds?:number
): { state: 'observed' | 'concealed' | 'hidden'; flatCheckDC: TargetingFlatDC; reason?: string; /** The light that causes it. */ light?: 'dim' | 'dark'; /** Fog, haze, mist or smoke causes it. */ vapor?: true } {
  // The visibility calculation supplies the sense/geometry facts. The universal
  // targeting mechanic supplies the base DC; ancestry effects modify that DC.
  const inSmoke=darknessZones.some(z=>z.smoke&&z.concealCells&&footprintCells(target).some(p=>z.concealCells!.includes(tileKey(p.x,p.y))));
  const dc=(detection:Detection,concealed:boolean)=>{
    const check=targetingRequirement({detection,concealed,area:false,guessedSpace:true}).check;
    return blendedDC(target,timedConsumableTargetingDC(attacker.conditions,creatureDistanceFt(attacker,target),keenEyesTargetDC(attacker,(check?.dc??0) as 0|5|11),detection==='hidden'),inSmoke);
  };
  const senseAllies=attacker.side===target.side&&attacker.id!==target.id&&!attacker.defeated&&!target.defeated&&(attacker.level??0)>=5&&
    !!attacker.feats?.some(f=>f.publishedFeatSourceId==='feats:m5JYglEObpWC3dhP'||f.name.trim().toLowerCase()==='sense allies')&&
    creatureDistanceFt(attacker,target)<=60;
  const blindFight=(attacker.level??0)>=8&&!!attacker.feats?.some(f=>f.publishedFeatSourceId==='feats:y2XeMe1F18lIyo59'||f.name.trim().toLowerCase()==='blind-fight');
  const blindFightAdjacent=blindFight&&creatureDistanceFt(attacker,target)<=5&&(target.level??0)<=attacker.level;
  const hiddenDC=(senseAllies||blindFight?Math.min(dc('hidden',false),5):dc('hidden',false)) as TargetingFlatDC;
  const concealedDC=(blindFight?0:dc('observed',true)) as TargetingFlatDC;
  if(attacker.id!==target.id&&(attacker.burrowDepthFt||target.burrowDepthFt))return {state:'hidden',flatCheckDC:hiddenDC,reason:'Underground'};
  const internal=interiorLine(attacker,target);
  if(attacker.id!==target.id&&internal!==undefined)return internal?{state:'observed',flatCheckDC:0}:{state:'hidden',flatCheckDC:hiddenDC,reason:'Separate physical interior'};
  const vision=effectiveRageVision(attacker);
  const motionRange=publishedMotionSenseRange(attacker);
  const motionReaches=motionRange!==undefined&&!checkCreatureLine(attacker,target,tileMap,motionRange).blocked;
  const bloodRange=publishedBloodScentRange(attacker);
  const preciseBlood=bloodRange!==undefined&&publishedBloodScentAcuity(attacker,target)==='precise'&&!checkCreatureLine(attacker,target,tileMap,bloodRange).blocked;
  const nonvisualPrecise=motionReaches||preciseBlood||preciseWavesenseReaches(attacker,target,tileMap)||preciseTremorsenseReaches(attacker,target,tileMap);
  // Piercing invisibility does not reveal independent Hide/Sneak state.
  // Use existing source-owned invisibility rather than treating every
  // hidden target as invisible.
  const revealing=lightSources.some(l=>l.revealsInvisible&&footprintCells(target).some(p=>getPf2eDistanceFt(l.x,l.y,p.x,p.y)<=l.brightRadiusFt));
  const seeWisp=(revealing||visualFidelity(attacker)||compiledSeeUnseen(attacker,{nowSeconds}))&&!!invisibleState(target)&&!hasCondition(attacker,'Blinded')&&!checkCreatureLine(attacker,target,tileMap).blocked;
  const independent=detectionFor(target.conditions,attacker.id);
  const unseen=seeWisp?(independent==='observed'?null:independent):unseenStateFor(target,attacker);
  if (unseen === 'undetected') {
    if (senseAllies) return { state: 'hidden', flatCheckDC: hiddenDC, reason: `Sense Allies: ally is Hidden instead of Undetected (DC ${hiddenDC} flat check)` };
    if (blindFightAdjacent) return { state: 'hidden', flatCheckDC: hiddenDC, reason: `Blind-Fight: adjacent Undetected creature is Hidden (DC ${hiddenDC} flat check)` };
    if (attacker.huntedPreyId === target.id && hasHuntsByScent(attacker, nowSeconds) && scentReaches(attacker, target, tileMap)) {
      return { state: 'hidden', flatCheckDC: hiddenDC, reason: `Keen Smell: hunted prey within scent range is Hidden instead of Undetected (DC ${hiddenDC} flat check)` };
    }
    return { state: 'hidden', flatCheckDC: hiddenDC, reason: `Target is Undetected (guess its square; DC ${hiddenDC} flat check)` };
  }
  if (hasCondition(attacker, 'Blinded')&&!nonvisualPrecise) {
    return { state: 'hidden', flatCheckDC: hiddenDC, reason: `Attacker is Blinded (everything is hidden; DC ${hiddenDC} flat check)` };
  }
  if (unseen === 'hidden') {
    return { state: 'hidden', flatCheckDC: hiddenDC, reason: `Target is Hidden (DC ${hiddenDC} flat check)` };
  }

  if(motionRange!==undefined&&!nonvisualPrecise)return {state:'hidden',flatCheckDC:hiddenDC,reason:'Outside accessible precise motion sense'};

  const lights=footprintCells(target).filter(p=>!checkCreatureLine(attacker,p,tileMap).blocked).map(p=>computeSquareLightLevel(p.x,p.y,encounter,tileMap,lightSources,darknessZones));
  const sqLight=lights.includes('bright')?'bright':lights.includes('dim')?'dim':lights.length?'dark':computeSquareLightLevel(target.x,target.y,encounter,tileMap,lightSources,darknessZones);

  const beacon=hasCondition(target,'Homing Beacon'),spellRevealed=beacon||hasCondition(target,'Revealing Light');
  const revealed=spellRevealed||hasCondition(target,'Champion Revealing Light');
  if(revealed&&invisibleState(target)&&!seeWisp)return {state:'concealed',flatCheckDC:concealedDC,reason:beacon?'A psychic beacon marks the invisible creature.':'Revealing light makes the invisible creature concealed.'};
  if (!nonvisualPrecise&&sqLight === 'dark' && vision !== 'darkvision') {
    return {
      state: 'hidden',
      flatCheckDC: hiddenDC,
      light: 'dark',
      reason: `Target is in Darkness (${vision} vision → Hidden, DC ${hiddenDC} flat check)`,
    };
  }
  if(!seeWisp&&clingingPowder(target)===2&&invisibleState(target))return {state:'concealed',flatCheckDC:concealedDC,reason:'Powder clings to the invisible creature'};
  if(seeWisp)return {state:'concealed',flatCheckDC:concealedDC,reason:revealing?'The lantern shows the invisible creature as a rippling distortion':visualFidelity(attacker)?'Visual Fidelity reveals invisible creature as concealed':'See the Unseen reveals invisible creature as concealed'};
  if ((!revealed&&(hasCondition(target, 'Concealed')||hasCondition(target,'Fade Into Daydreams')))||!spellRevealed&&rangedAttack&&(elementalRageConceals(target)||hasCondition(target,'Banner Twirl'))) {
    return { state: 'concealed', flatCheckDC: concealedDC, reason: `Target is Concealed (DC ${concealedDC} flat check)` };
  }
  // Concealing clouds (Smoke Bomb): a creature inside is concealed, and
  // everything is concealed to a creature inside.
  if(!nonvisualPrecise){
    const smokeSight=ignoresSmoke(attacker),fogSight=ignoresFog(attacker),clouds=(c:Footprint)=>darknessZones.filter(z=>z.concealCells&&!(z.smoke&&smokeSight)&&!(fogSight&&!z.smoke&&!z.dust)&&footprintCells(c).some(p=>z.concealCells!.includes(tileKey(p.x,p.y)))),
     over=clouds(target),around=clouds(attacker),vapor=(zones:readonly DarknessZone[])=>zones.some(z=>!z.dust)?{vapor:true as const}:{};
    if(!spellRevealed&&over.length)return {state:'concealed',flatCheckDC:concealedDC,...vapor(over),reason:`Target is in smoke (DC ${concealedDC} flat check)`};
    if(!spellRevealed&&around.length)return {state:'concealed',flatCheckDC:concealedDC,...vapor(around),reason:`Attacker is in smoke (DC ${concealedDC} flat check)`};
  }
  if (!nonvisualPrecise&&!spellRevealed&&hasCondition(attacker, 'Dazzled')) {
    return { state: 'concealed', flatCheckDC: concealedDC, reason: `Attacker is Dazzled (everything is concealed; DC ${concealedDC} flat check)` };
  }
  if (!nonvisualPrecise&&!revealed&&sqLight === 'dim' && vision === 'normal') {
    return {
      state: 'concealed',
      flatCheckDC: concealedDC,
      light: 'dim',
      reason: `Target is in Dim Light (Normal vision → Concealed, DC ${concealedDC} flat check)`,
    };
  }

  // Evaluate independent concealment (lighting, conditions, observer senses)
  // first; restricted concealment never removes a valid stealth shelter.
  if(!spellRevealed&&(!forStealthShelter&&timedConsumableTargetingConcealment(target.conditions)||hasCompiledTargetingConcealment(target.compiledEffects,target.id,{nowSeconds},forStealthShelter))){
    return {state:'concealed',flatCheckDC:concealedDC,reason:'Targeting-only concealment'};
  }
  return { state: 'observed', flatCheckDC: 0 };
}
/** What the attacker perceives of the target. Thousand Visions, when active,
 * replaces the flat checks within 30 feet and blurs everything beyond it. */
export function getTargetVisibilityState(...args:Parameters<typeof sensedVisibilityState>):ReturnType<typeof sensedVisibilityState>{
  const seen=sensedVisibilityState(...args),visions=thousandVisionsReach(args[0],args[1]);
  if(!visions)return seen;
  if(visions==='outside')return seen.state==='hidden'?seen:{state:'hidden',flatCheckDC:11,reason:'Beyond the 30-foot reach of Thousand Visions (DC 11 flat check)'};
  return seen.state==='hidden'?{...seen,flatCheckDC:5,reason:(seen.reason??'Hidden')+' · DC 5 with Thousand Visions'}:seen.state==='concealed'?{...seen,flatCheckDC:0,reason:'Thousand Visions ignores concealment'}:seen;
}

/** How high a creature's top is, for lines that meet a raised wall. The board keeps no
 * altitude: whoever hovers is just above the tallest wall anyone raises. */
export const HOVER_FT=20;
const topFt=(c:Footprint)=>(c.zFt??0)+5+(Array.isArray((c as Partial<Combatant>).conditions)&&isAirborne(c as Combatant)?HOVER_FT:0);
/** Trace occupied squares instead of treating a large creature as a point. */
export function checkCreatureLine(a:Footprint,b:Footprint,tileMap:Map<string,GridTile>,maxRangeFt=Infinity,melee=false):{blocked:boolean;coverBonus:number} {
  if(a.burrowDepthFt||b.burrowDepthFt)return {blocked:true,coverBonus:0};
  const internal=interiorLine(a,b);
  if(internal!==undefined)return {blocked:!internal,coverBonus:0};
  let best=Infinity;
  const height=verticalDistanceFt(a,b);
  // Whoever is in the square of a wall one can fly over is above it.
  const closed=(c:Footprint,s:{x:number;y:number})=>isWall(s.x,s.y,tileMap)&&!('conditions' in c&&openAbove(s.x,s.y,tileMap));
  const pa=perchOf(a),pb=perchOf(b),from=topFt(a),to=topFt(b),floor=Math.min((a.zFt??0)-(pa?.feet??0),(b.zFt??0)-(pb?.feet??0));
  // From a ledge one looks over the wall's own top, 4 feet up, with cover.
  let leans=false;
  const over=(wall:{heightFt:number}&Partial<RaisedSection>)=>[pa,pb].some(p=>p?.feet===LEDGE_FT&&wall.ledge!==undefined&&wall.ownerId===p.ownerId)&&(leans=true);
  for(const p of footprintCells(a))for(const q of footprintCells(b)){
    if((melee?!spacesWithinReach({...p,zFt:0},{...q,zFt:height},maxRangeFt):getPf2eDistanceFt3D(p.x,p.y,0,q.x,q.y,height)>maxRangeFt)||closed(a,p)||closed(b,q))continue;
    leans=false;
    const result=checkLineAndCover(p.x,p.y,q.x,q.y,tileMap,false,(wall,along)=>from+(to-from)*along>=floor+wall.heightFt||over(wall));
    if(!result.blocked){best=Math.min(best,Math.max(result.coverBonus,leans?2:0));if(best===0)return {blocked:false,coverBonus:0};}
  }
  return Number.isFinite(best)?{blocked:false,coverBonus:best}:{blocked:true,coverBonus:0};
}

/** Whether walls alone keep two spaces apart. Burrowed, contained and merged creatures have rules of their own. */
function wallsBetween(a:Footprint,b:Footprint,tiles:Map<string,GridTile>):boolean{
 if(a.burrowDepthFt||b.burrowDepthFt||interiorLine(a,b)!==undefined||!footprintCells(a).length||!footprintCells(b).length)return false;
 return checkCreatureLine(a,b,tiles).blocked;
}
const boardCheck=(tiles:Map<string,GridTile>|undefined)=>tiles&&[...tiles.values()].some(t=>t.terrain==='wall'||t.raised)?(a:Footprint,b:Footprint)=>wallsBetween(a,b,tiles):undefined;
/** The board in play, for the many effects that only know two creatures: whatever runs inside sees its walls. */
export function onBoard<T>(tiles:Map<string,GridTile>|undefined,run:()=>T):T{
 const before=setWallsApart(boardCheck(tiles));
 try{return run();}finally{setWallsApart(before);}
}
/** The board on the screen, for what the controls ask between actions. */
export const showBoard=(tiles:Map<string,GridTile>|undefined)=>{setWallsApart(boardCheck(tiles));};

/** Ordinary onboard speech can travel around corners through connected air.
 * The grid models walls, not sound attenuation or wall materials: no invented
 * hearing range, transmission through solid walls, or off-board shortcuts.
 * Sound passes over walls that leave room above them.
 * Keep underground and containment boundaries separate from open-air sound. */
export function hasOpenAirSoundPath(a:Footprint,b:Footprint,tiles:Map<string,GridTile>,board:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>):boolean{
 if(a.burrowDepthFt||b.burrowDepthFt)return false;
 const internal=interiorLine(a,b);
 if(internal!==undefined)return internal;
 const passable=(x:number,y:number)=>x>=0&&y>=0&&x<board.gridWidth&&y<board.gridHeight&&(!isWall(x,y,tiles)||openAbove(x,y,tiles));
 const starts=footprintCells(a).filter(p=>passable(p.x,p.y));
 const targets=new Set(footprintCells(b).filter(p=>passable(p.x,p.y)).map(p=>tileKey(p.x,p.y)));
 if(!starts.length||!targets.size)return false;
 const seen=new Set(starts.map(p=>tileKey(p.x,p.y))),queue=[...starts];
 for(let i=0;i<queue.length;i++){
  const p=queue[i];
  if(targets.has(tileKey(p.x,p.y)))return true;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=p.x+dx,y=p.y+dy,key=tileKey(x,y);
   if(passable(x,y)&&!seen.has(key)){seen.add(key);queue.push({x,y});}
  }
 }
 return false;
}

/** Strike-only projection. Other targeting and stealth consumers keep the
 * ordinary visibility contract, even for ranged spell attacks. */
export function getStrikeVisibilityState(...args:Parameters<typeof getTargetVisibilityState>){
 const visibility=getTargetVisibilityState(...args);
 const dc=classFeatRangedStrikeTargetDC(args[0],visibility.flatCheckDC,args[6]===true,visibility.state==='hidden');
 return dc===visibility.flatCheckDC?visibility:{...visibility,flatCheckDC:dc,reason:visibility.reason?.replace('DC '+visibility.flatCheckDC,'DC '+dc)};
}
