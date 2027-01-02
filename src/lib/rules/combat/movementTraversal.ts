import {stridesUnimpeded} from '../integration/sustainedGifts';
import {liveGrantedSpeed} from '../integration/liveCompiledEffects';
import {coatingSpeedModifiers} from '../effects/compiledCoatings';
import {ownsFeatherStep} from '../exploration/lowLevelSkillFeats';
import {ownedMonsterClimbSpeed} from '../integration/publishedMonsterSpeeds';
import {earthAuraDifficultStep,earthAuraOwners} from '../integration/kineticistAuraJunctions';
import {activeClassStance} from '../../earlyClassFeatures';
import {gorillaPoundClimbSpeed} from './monkFeatRules';
import {lightStep} from './levelSixClassFeats';
import {ignoresClassFeatTerrain} from './classFeatPassives';
import {derivedSpeedFraction} from './derivedSpeeds';
import {commanderTrainingSpeed,MOUNTAINEERING_TRAINING} from '../integration/commanderTacticAuthority';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {temporaryTerrainMovementKeys} from '../integration/temporaryBattlefieldTerrain';
import {lensPassage} from './distortionLens';
import {waterFootprint,canUseSwim} from './waterMovement';
import {constructClimbSpeed} from '../integration/constructCompanion';
import {timedConsumableClimbSpeed,timedConsumableStepIntoDifficult} from '../integration/timedConsumableEffects';
import {ancestryClimbSpeed,smokeThroughBamboo} from '../../ancestryMovement';
import {ignoresMonsterTerrain,waterAuraDifficultKeys} from '../integration/monsterTerrain';
import {hamperingStanceDifficultKeys} from './hamperingStanceTerrain';
import type {Combatant,GridTile,CombatEncounterData} from '../../../types/pf2e';
import {movingFootprint,wallsCrossed,getTileElevationFt,tileKey,type MovingFootprint} from './gridGeometry';
import {hasCondition} from './conditionState';
import {isAirborne} from './groundContact';
import {mapWallKind} from '../../../data/mapWalls';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {conditionTerrain} from '../effects/movement';
import {ignoresRangerTerrain} from '../integration/rangerTerrain';
import {easesAncestryTerrain,ignoresAncestryTerrain,ignoresWaterTerrain,outrunsMagic} from '../../ancestryFeatEffects';
import {hasReviewedRuggedTravel} from '../integration/ruggedTravel';
import {ownedRuleSpeed} from '../imports/ownedSpeedRules';
import type {ReachableMovementMode} from './reachability';

/** Shared fixed Climb Speed alternatives used by preview, execution and descent. */
export function reviewedClimbSpeed(actor:Combatant):number|undefined{
 const speeds=[gorillaPoundClimbSpeed(actor,activeClassStance(actor)),actor.alternateSpeeds?.climb,ownedMonsterClimbSpeed(actor),constructClimbSpeed(actor),commanderTrainingSpeed(actor,MOUNTAINEERING_TRAINING),timedConsumableClimbSpeed(actor.conditions),liveGrantedSpeed(actor,'climb'),ancestryClimbSpeed(actor),ownedRuleSpeed(actor,'climb'),ownedArchetypeGrant(actor,'clingingClimber')?15:undefined].filter((n):n is number=>n!==undefined);
 return speeds.length?Math.max(...speeds):undefined;
}
export interface MovementTraversalProfile {
 mode:ReachableMovementMode;
 flying:boolean;
 /** Flies this once and lands, so it has to climb over what is raised; whoever hovers is already above it. */
 climbs:boolean;
 blind:boolean;
 rugged:boolean;
 waterSprintSurface?:boolean;
 temporaryDifficult?:ReadonlySet<string>;
 /** An allied lens: the first stretch through it costs nothing. */
 free?:ReadonlySet<string>;
 /** Only opposing earth-aura owners; absent when there are none. */
 earthAuraState?:readonly Combatant[];
 footprint:MovingFootprint;
}
export function movementTraversalProfile(actor:Combatant,mode:ReachableMovementMode,state?:readonly Combatant[],encounter?:CombatEncounterData,tiles?:Map<string,GridTile>):MovementTraversalProfile{
 const flying=mode!=='crawl'&&(mode==='fly'||hasCondition(actor,'Flying'));
 const blind=conditionTerrain(projectCombatConditions(actor),true)==='difficult';
 const baseDifficult=state&&encounter&&tiles?(flying?temporaryTerrainMovementKeys(state,encounter,tiles,true):mode==='swim'?waterAuraDifficultKeys(actor,state,tiles):temporaryTerrainMovementKeys(state,encounter,tiles,false,grant=>outrunsMagic(actor,grant.sourceId))):undefined;
 const hampering=!flying&&state&&tiles?hamperingStanceDifficultKeys(actor,state,tiles):undefined;
 const lens=lensPassage(state,actor),slowed=[...(hampering??[]),...(!flying&&lens?lens.slow:[])];
 const temporaryDifficult=slowed.length?new Set([...(baseDifficult??[]),...slowed]):baseDifficult;
 const footprint=movingFootprint(actor,flying,mode==='climb'),auraOwners=!flying&&state?earthAuraOwners(actor,state):[];
 return {mode,flying,...(mode==='stride'&&!flying&&actor.activityGrant?.onWater?{waterSprintSurface:true}:{}),climbs:flying&&!isAirborne(actor),blind,temporaryDifficult,...(lens?.free.size?{free:lens.free}:{}),footprint,earthAuraState:auraOwners.length?auraOwners:undefined,rugged:!flying&&!blind&&(mode==='step'||mode==='stride'||mode==='sneak')&&footprint.keysAt(actor.x,actor.y).length===1&&(hasReviewedRuggedTravel(actor)||mode==='stride'&&activeClassStance(actor)==='Dragon Stance')};
}
/** How high a mound or a wall one can fly over fills its square. */
const raisedFt=(t:GridTile|undefined)=>t?.mound?.heightFt??(t?.terrain==='wall'?mapWallKind(t.label).heightFt??0:0);
type Point={x:number;y:number};
/** Single terrain-cost primitive shared by search and live square traversal.
 * Occupancy/line/effect legality is handled by the caller. The diagonal and
 * once-per-move Rugged Travel allowance are explicit path state. */
export function movementTraversalStep(actor:Combatant,from:Point,to:Point,tileMap:Map<string,GridTile>,profile:MovementTraversalProfile,diagonalCount:number,ruggedUsed:boolean,enemyAtNext=false,lensUsed=false){
 const dx=to.x-from.x,dy=to.y-from.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))!==1)return;
 const previous=profile.footprint.keysAt(from.x,from.y);
 const entered=profile.footprint.keysAt(to.x,to.y).filter(k=>!previous.includes(k));
 const tiles=entered.map(k=>tileMap.get(k));
 const earthDifficult=!!profile.earthAuraState&&earthAuraDifficultStep(actor,from,to,profile.earthAuraState,tileMap);
 const currElev=getTileElevationFt(from.x,from.y,tileMap),nextElev=getTileElevationFt(to.x,to.y,tileMap);
 const deltas=entered.map(k=>(tileMap.get(k)?.elevationFt??0)-currElev);
 const up=Math.max(nextElev-currElev,...deltas),down=Math.min(nextElev-currElev,...deltas);
 const {mode,flying,blind,rugged}=profile;
 // Permission to Step into difficult ground does not lift blindness, elevation,
 // occupancy, water traversal or action restrictions.
 // An 'Unimpeded' movement is unaffected by difficult and greater difficult terrain.
 const unimpeded=!blind&&hasCondition(actor,'Unimpeded')&&!tiles.some(t=>t?.terrain==='water');
 // Quick feet ignore difficult terrain, but not the greater kind.
 const quick=!blind&&(hasCondition(actor,'Quick Footed')||lightStep(actor,mode)||stridesUnimpeded(actor,mode)||mode==='swim'&&ignoresWaterTerrain(actor,true));
 const difficultStep=unimpeded||mode==='step'&&!blind&&(timedConsumableStepIntoDifficult(actor.conditions)||lightStep(actor,mode)&&!tiles.some(t=>t?.terrain==='greater_difficult'))&&!tiles.some(t=>t?.terrain==='water');
 const eased=(t:GridTile|undefined)=>!blind&&easesAncestryTerrain(actor,t),deep=(t:GridTile|undefined)=>t?.terrain==='greater_difficult'&&!eased(t);
 const featherStep=mode==='step'&&!blind&&ownsFeatherStep(actor)&&!tiles.some(t=>t?.terrain==='water'||deep(t));
 const paidDifficultStep=mode==='step'&&!blind&&smokeThroughBamboo(actor)&&!tiles.some(t=>t?.terrain==='water');
 const wades=()=>['stride','step','sneak','tumble','crawl'].includes(mode)&&(!!ownedArchetypeGrant(actor,'viking')||ignoresWaterTerrain(actor,false));
 if(mode==='swim'&&(!canUseSwim(actor)||flying||up!==0||down!==0||!waterFootprint({...actor,...from},tileMap)||!waterFootprint({...actor,...to},tileMap)))return;
 const nativeClimb=mode==='climb'&&(reviewedClimbSpeed(actor)!==undefined||derivedSpeedFraction(actor,'climb')!==undefined);
 if(nativeClimb&&tiles.some(t=>t?.terrain==='water'))return;
 if(!flying&&mode!=='climb'&&up>5)return;
 if(mode==='step'&&(up!==0||down!==0))return;
 const ontoMound=up>0&&!flying&&tiles.some(t=>t?.mound);
 if(ontoMound&&mode!=='climb')return;
 const isDiag=dx!==0&&dy!==0;
 const nextDiagCount=diagonalCount+Number(isDiag);
 let cost=isDiag&&nextDiagCount%2===0?10:5;
 if(!flying){
   if(tiles.some(deep)){
     if(mode==='step'&&!difficultStep&&!paidDifficultStep)return;
     if(!difficultStep)cost+=10;
   }else if(!quick&&(earthDifficult||entered.some(k=>profile.temporaryDifficult?.has(k)))||tiles.some(t=>eased(t)&&!quick||(t?.terrain==='difficult'&&(blind||!quick)&&!ignoresRangerTerrain(actor,t)&&!ignoresAncestryTerrain(actor,t,mode)&&!ignoresMonsterTerrain(actor,t)&&!ignoresClassFeatTerrain(actor,t))||t?.terrain==='water'&&mode!=='swim'&&!profile.waterSprintSurface&&!(t.shallowWater===true&&wades())&&!ignoresClassFeatTerrain(actor,t))||blind){
     if(rugged&&!ruggedUsed&&!unimpeded&&!earthDifficult&&!entered.some(k=>profile.temporaryDifficult?.has(k))&&tiles.length===1&&tiles[0]?.terrain==='difficult'&&up===0&&down===0)ruggedUsed=true;
     else if(mode==='step'&&!difficultStep&&!paidDifficultStep&&!featherStep)return;
     else if(!difficultStep&&!featherStep)cost+=5;
   }else if(enemyAtNext&&mode==='tumble')cost+=5;
   if(nativeClimb)cost=Math.max(cost,Math.ceil(Math.max(up,-down)/5)*5);
   else if(ontoMound){/* The climb is the whole move. */}
   else if(up>2.5&&up<=5)cost+=10;
   else if(up>0&&up<=2.5)cost+=5;
 }
 // Only what floats in the air slows a flier.
 else if(!unimpeded&&entered.some(k=>profile.temporaryDifficult?.has(k)))cost+=5;
 // Up is difficult ground and down goes twice as fast: a 20-foot wall takes 50 feet more, a 5-foot mound 10.
 if(profile.climbs){
  const corner=(k:string)=>{const [x,y]=k.split(',').map(Number);return {x,y};};
  const height=Math.max(0,...previous.map(corner).flatMap(p=>wallsCrossed(tileMap,p.x,p.y,p.x+dx,p.y+dy)).map(w=>w.heightFt),
   ...previous.some(k=>raisedFt(tileMap.get(k)))?[]:tiles.map(raisedFt));
  cost+=Math.floor(height*2.5/5)*5;
 }
 // A route that claims the skating bonus may not cross ground that costs more.
 if(actor.conditions.some(c=>c.name==='Item Coating'&&(c.value??0)>0&&coatingSpeedModifiers([c]).length>0)&&(cost>(isDiag&&nextDiagCount%2===0?10:5)||tiles.some(t=>t?.terrain==='difficult'||t?.terrain==='greater_difficult')))return;
 const at=tileKey(to.x,to.y),free=!!profile.free?.has(at)&&!lensUsed,left=!!profile.free?.has(tileKey(from.x,from.y))&&!profile.free.has(at);
 return {cost:free?0:cost,diagonalCount:free?diagonalCount:nextDiagCount,ruggedUsed,lensUsed:lensUsed||left,dropFt:!flying&&!nativeClimb&&down<=-5?Math.abs(down):0};
}
