import {treeLeapBonus} from '../integration/treeAdaptation';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {activeClassStance} from '../../earlyClassFeatures';
import {classFeatAthleteSpeedFraction,classFeatJumpDistanceBonus} from './classFeatPassives';
import {staffAcrobatLeapBonus} from '../integration/staffAcrobat';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {timedConsumableLeapDistance} from '../integration/timedConsumableEffects';
import type {Combatant,CombatEncounterData,GridTile,DegreeOfSuccess} from '../../../types/pf2e';
import {movementAllowanceFt} from './reachability';
import {mayMoveTo} from './conditionState';
import {waterFootprint} from './waterMovement';
import {combatActionRestrictions} from '../integration/combatConditionProjection';
import {canPlaceFootprint,footprintFits,footprintStepFits,stepClear,footprintWidth,occupiedSquareKeys,diagonalSteps,getTileElevationFt,tileKey} from './gridGeometry';
import type {ReachableCell} from './reachability';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {gustLeapFt} from '../integration/sustainedGifts';
import {hasDoubleLeapDistance} from '../integration/liveCompiledEffects';
import {exclusiveScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
/** Bounce Boost: an ally's reaction to this creature's High Jump or Long Jump. The mark on the
 * jumper holds the bonus to the check; a success also carries it 5 feet farther, past its Speed. */
export const BOUNCE_BOOST='feats:rR4uViPbbKRzf9TE';
const BOUNCE_FT=5;
export function bounceBoost(actor:Pick<Combatant,'id'|'sourceScopedEffects'>):number{
 return actor.sourceScopedEffects?.length?Number(exclusiveScopedEffect(actor.sourceScopedEffects,actor.id,BOUNCE_BOOST)?.option??0):0;
}
export function spendBounceBoost<T extends Pick<Combatant,'id'|'sourceScopedEffects'>>(actor:T):T{
 return bounceBoost(actor)?{...actor,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects!,actor.id,BOUNCE_BOOST)}:actor;
}
export type JumpMode='leap'|'quick_jump'|'long_jump';
const owns=(actor:Combatant,name:string)=>actor.feats?.some(f=>f.name.trim().toLowerCase()===name);
export function quickJumpAvailable(actor:Combatant):boolean{
 return !!owns(actor,'quick jump')&&(actor.skillRanks?.athletics??0)>=2;
}
/** Fixed Athletics check for the existing one-action Long Jump activity.
 * Eligibility is checked again at execution, not inferred from the preview. */
export function quickJumpAssurance(actor:Combatant){
 return quickJumpAvailable(actor)?resolveSkillAssurance(actor,'athletics',longJumpDC(actor)):undefined;
}
export function powerfulLeapBonus(actor:Combatant):number{
 // Wind Pillow explicitly grants Powerful Leap without the expert prerequisite.
 const windPillow=actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
 matchesAncestryFeat(['sylph'],actor.playerAncestry,actor.playerHeritage)&&
 !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Wind Pillow',sourceId:'feats:0198lXWmDdrVWolN'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 return windPillow||owns(actor,'powerful leap')&&(actor.skillRanks?.athletics??0)>=4?5:0;
}
export function jumpLandSpeed(actor:Combatant,nowSeconds?:number,movementPenaltyFt=0):number{
 return movementAllowanceFt(actor,[actor],'stride',undefined,5,nowSeconds,movementPenaltyFt);
}
export function longJumpDC(actor:Combatant):number{return (classFeatAthleteSpeedFraction(actor)!==undefined?5:15)-(activeClassStance(actor)==='Crane Stance'?5:0);}
const ragingLongJumpBonus=(actor:Combatant)=>classFeatAthleteSpeedFraction(actor)===1?10:0;
/** Source-owned horizontal Leap enhancement. High Jump/vertical Leap is not yet modeled. */
export function fantasticLeapBonus(actor:Combatant):number{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.playerAncestry?.trim().toLowerCase()==='tripkee'&&(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Fantastic Leaps',sourceId:'feats:lbcsniPkdSKIOnU2'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5?10:0;
}
function winglets(actor:Combatant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.playerAncestry?.trim().toLowerCase()==='kobold'&&(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Winglets',sourceId:'feats:juLtvliSzYPCmMa3'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5;
}
/** Malleable Movement (Mind Smith): the held mind weapon carries a Leap 5 feet farther, never past the Speed. */
const MALLEABLE_MOVEMENT='feats:aMI39DZhWgNgJTAn',MIND_WEAPON='mind-weapon';
function malleable(actor:Combatant,distance:number,speed:number):number{
 return actor.weapons?.some(w=>w.id.endsWith(MIND_WEAPON)&&(actor.heldWeaponHands?.[w.id]??0)>0)&&ownsPublishedFeat(actor,MALLEABLE_MOVEMENT,['Skill','Archetype'])?Math.max(distance,Math.min(speed,distance+5)):distance;
}
export function horizontalLeapDistance(actor:Combatant,nowSeconds?:number,movementPenaltyFt=0):number{
 if(actor.activityLeap)return actor.activityLeap.setFt??horizontalLeapDistance({...actor,activityLeap:undefined},nowSeconds,movementPenaltyFt)+(actor.activityLeap.bonusFt??0);
 if(actor.leapDistanceFt!==undefined)return actor.leapDistanceFt;
 const speed=jumpLandSpeed(actor,nowSeconds,movementPenaltyFt);
 const magical=timedConsumableLeapDistance(actor.conditions);
 if(speed<15)return magical;
 const distance=(speed>=30?15:10)+fantasticLeapBonus(actor)+(classFeatAthleteSpeedFraction(actor)!==undefined?5:0)+Math.max(powerfulLeapBonus(actor),winglets(actor)?5:0)+classFeatJumpDistanceBonus(actor)+staffAcrobatLeapBonus(actor)+treeLeapBonus(actor)+(activeClassStance(actor)==='Crane Stance'?5:0);
 const winged=ownedArchetypeGrant(actor,'wingedWarrior')?Math.min(speed,distance+10):distance;
 const base=Math.max(magical,malleable(actor,winged,speed));
 return hasDoubleLeapDistance(actor,nowSeconds)?base*2:base;
}
export function longJumpDistance(actor:Combatant,total:number,degree:DegreeOfSuccess,nowSeconds?:number,movementPenaltyFt=0):number{
 if(bounceBoost(actor)&&(degree==='success'||degree==='criticalSuccess'))return longJumpDistance(spendBounceBoost(actor),total,degree,nowSeconds)+BOUNCE_FT;
 if(actor.activityLeap?.bonusFt&&(degree==='success'||degree==='criticalSuccess'))return longJumpDistance({...actor,activityLeap:undefined},total,degree,nowSeconds,movementPenaltyFt)+actor.activityLeap.bonusFt;
 if(degree!=='success'&&degree!=='criticalSuccess')return horizontalLeapDistance(actor,nowSeconds,movementPenaltyFt);
 const speed=jumpLandSpeed(actor,nowSeconds,movementPenaltyFt),base=Math.max(0,Math.min(speed,Math.floor(total/5)*5)+powerfulLeapBonus(actor)+ragingLongJumpBonus(actor)+classFeatJumpDistanceBonus(actor)+staffAcrobatLeapBonus(actor));
 return malleable(actor,winglets(actor)?Math.max(base,Math.min(speed,base+10)):base,speed);
}
/** First horizontal slice: straight cardinal/diagonal trajectories, single
 * footprint, level ground, no crossing walls/creatures/water/unsupported
 * elevation. Landing on difficult terrain is legal, but intervening terrain
 * does not charge Stride costs. Hazard landing uses the existing board path. */
export function jumpCells(actor:Combatant,mode:JumpMode,encounter:CombatEncounterData,tiles:Map<string,GridTile>,actors:readonly Combatant[],assured=false,nowSeconds?:number,movementPenaltyFt=0):Map<string,ReachableCell>{
 const result=new Map<string,ReachableCell>();
 if(mode==='leap'&&actor.leapDistanceFt&&tiles.get(tileKey(actor.x,actor.y))?.terrain==='water')return result;
 if(footprintWidth(actor)!==1||actor.mountedOnId||actor.mountedRiderId||actor.zFt!==getTileElevationFt(actor.x,actor.y,tiles)||
  ['Prone','Flying','Blinded','Confused','Fleeing','Grounded'].some(c=>actor.conditions.some(e=>e.name===c))||
  combatActionRestrictions(actor,{id:mode,traits:['move']}).length||mode==='quick_jump'&&!quickJumpAvailable(actor))return result;
 const held=actor.conditions.some(c=>c.staysWithin);
 const fixed=assured&&mode!=='leap'?(mode==='quick_jump'?quickJumpAssurance(actor):resolveSkillAssurance(actor,'athletics',longJumpDC(actor))):undefined;
 if(assured&&!fixed)return result;
 const max=fixed?longJumpDistance(actor,fixed.total,fixed.degree,nowSeconds,movementPenaltyFt):mode==='leap'?gustLeapFt(actor)??horizontalLeapDistance(actor,nowSeconds,movementPenaltyFt):Math.max(horizontalLeapDistance(actor,nowSeconds,movementPenaltyFt),jumpLandSpeed(actor,nowSeconds,movementPenaltyFt)+powerfulLeapBonus(actor)+ragingLongJumpBonus(actor)+classFeatJumpDistanceBonus(actor)+staffAcrobatLeapBonus(actor)+(actor.activityLeap?.bonusFt??0)+(bounceBoost(actor)?BOUNCE_FT:0));
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   let from={...actor},cost=0,diags=diagonalSteps(actor);
   let path=[tileKey(actor.x,actor.y)];
   for(let step=1;step<=Math.ceil(max/5);step++){
     const x=actor.x+dx*step,y=actor.y+dy*step,next={...actor,x,y};
     cost+=dx&&dy&&++diags%2===0?10:5;
     if(actor.activityLeap?.intoWater){
       // Swan Dive: over level ground, water or a drop, and down into the water below.
       const below=getTileElevationFt(x,y,tiles);
       if(cost>max||below>actor.zFt||!footprintFits(next,encounter,tiles,true)||!stepClear(tiles,1,from,next))break;
       path=[...path,tileKey(x,y)];
       if(waterFootprint({...next,zFt:below},tiles)&&canPlaceFootprint({...next,zFt:below},encounter,tiles,actors)&&(!held||mayMoveTo(actor,next,actors)))result.set(tileKey(x,y),{cost,path});
       from=next;continue;
     }
     if(cost>max||!footprintStepFits(from,next,encounter,tiles)||!canPlaceFootprint(next,encounter,tiles,actors)||
       occupiedSquareKeys(next).some(key=>{const t=tiles.get(key);return (t?.elevationFt??0)!==actor.zFt||t?.terrain==='water';}))break;
     path=[...path,tileKey(x,y)];
     if(!held||mayMoveTo(actor,next,actors))result.set(tileKey(x,y),{cost,path});
     from=next;
   }
 }
 return result;
}
/** Same ray, nearest requested distance supported by actual result. Never
 * substitute a different direction or an unvalidated landing. */
export function chooseJumpLanding(cells:ReadonlyMap<string,ReachableCell>,requested:ReachableCell,maximum:number){
 for(const key of [...requested.path].reverse()){
   const cell=cells.get(key);
   if(cell&&cell.cost<=maximum)return {key,cell};
 }
 return undefined;
}
