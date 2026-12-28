import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeGeometry} from './atomicStrike';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
import {hasCondition,removeCondition} from '../combat/conditionState';
import {isAirborne} from '../combat/groundContact';
import {footprintFits,getTileElevationFt,nearestLegalAnchor,occupiedSquareKeys,tileKey} from '../combat/gridGeometry';
import {applyForcedMovementPlacement,forcedDescentPoint} from '../combat/legacyBoardMovement';
import {WINTER_SLEET,stanceTerrain} from './auraStanceTerrain';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {metalClad} from './kineticistAuraJunctions';
import {isOwnedSaveAbility,type SaveAbility} from './reviewedSaveAbilityDefinition';
import {safeFromAura} from './safeElements';

/** What single impulses do beyond an area, damage and a save. */
const kindOf=(d:SaveAbility)=>isOwnedSaveAbility(d)&&d.traits.includes('impulse')?d.id.split(':')[1]:undefined;
const failed=(degree:DegreeOfSuccess)=>degree==='failure'||degree==='criticalFailure';
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);

/** Storm Spiral: metal draws the lightning. */
export const impulseSaveModifiers=(d:SaveAbility,target:Combatant):NumericModifier[]=>kindOf(d)==='storm-spiral'&&metalClad(target)?[{source:'Storm Spiral',type:'circumstance',value:-1}]:[];

const GLARE={sourceId:'feats:ugDZeILVpgLVhvGC',scope:'all-casters'} as const;
const glareClock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,nowSeconds:g.nowSeconds});
/** Retch Rust goes on eating a creature of metal; Solar Detonation dazzles and blinds nobody twice in 10 minutes. */
export function impulseOutcomes<D extends SaveAbility>(d:D,target:Combatant|undefined,originLevel:number|undefined,g:StrikeGeometry):D{
 const kind=kindOf(d);
 if(!target||!isOwnedSaveAbility(d))return d;
 if(kind==='retch-rust'&&target.traits?.some(t=>t.trim().toLowerCase()==='metal')){
  const n=2+Math.floor(((originLevel??8)-8)/2),rust=(dice:number)=>({persistent:[{formula:dice+'d4',type:'slashing'}]});
  return {...d,outcomes:{...d.outcomes,failure:{...d.outcomes.failure,...rust(n)},criticalFailure:{...d.outcomes.criticalFailure,...rust(2*n)}}};
 }
 if(kind==='solar-detonation'&&temporaryImmunityActivity(target.sourceScopedEffects??[],GLARE,target.id,target.id,glareClock(g))===true){
  return {...d,outcomes:Object.fromEntries(Object.entries(d.outcomes).map(([degree,o])=>[degree,{...o,conditions:o.conditions.filter(c=>c.name!=='Dazzled'&&c.name!=='Blinded')}])) as typeof d.outcomes};
 }
 return d;
}

/** Winter Sleet: a creature on the ice that a water impulse critically hits, or that critically fails against one, is Slowed 1. */
function onIce(state:readonly Combatant[],ownerId:string,targetId:string,g:StrikeGeometry):boolean{
 const owner=state.find(c=>c.id===ownerId),target=state.find(c=>c.id===targetId);
 if(!owner||!target||target.id===owner.id||target.defeated||owner.stanceState?.active?.id!==WINTER_SLEET||isAirborne(target)||safeFromAura(owner,targetId))return false;
 const under=new Set(occupiedSquareKeys(target));
 return stanceTerrain(owner,g.encounter.id).some(z=>z.cells.some(c=>under.has(tileKey(c.x,c.y))&&c.elevationFt===target.zFt));
}
/** `before` is where everyone stood when the impulse came. */
export const chillOnIce=(before:readonly Combatant[],state:readonly Combatant[],ownerId:string,targetId:string,g:StrikeGeometry):Combatant[]=>onIce(before,ownerId,targetId,g)?
 settleCombatConditionGrants(state,targetId,[{name:'Slowed',value:1,sourceId:ownerId,durationRounds:1,expiresOnId:targetId,expiresAt:'end'}],undefined,false,g.nowSeconds):[...state];
/** Pressed down by falling stone. Whoever reaches the ground cannot leave it for a round. */
function pressDown(state:readonly Combatant[],ownerId:string,targetId:string,feet:number,g:StrikeGeometry):Combatant[]{
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return [...state];
 const ground=getTileElevationFt(target.x,target.y,g.tileMap),high=target.zFt>ground;
 if(!high&&!isAirborne(target))return [...state];
 const point=high?forcedDescentPoint(state,target,feet,g.encounter,g.tileMap):undefined;
 if(high&&!point)return [...state];
 const next=point?applyForcedMovementPlacement(state,targetId,point):[...state];
 if(next.find(c=>c.id===targetId)!.zFt>ground)return next;
 const landed=settleCombatConditionGrants(patch(next,targetId,c=>({...c,conditions:removeCondition(c.conditions,'Flying')})),targetId,
  [{name:'Grounded',sourceId:ownerId,durationRounds:1,expiresOnId:ownerId,expiresAt:'start'}],undefined,false,g.nowSeconds);
 // Over a raised wall or a mound there is no room to stand, so it comes down beside it.
 const down=landed.find(c=>c.id===targetId)!,beside=footprintFits(down,g.encounter,g.tileMap)?undefined:nearestLegalAnchor(down,g.encounter,g.tileMap,landed);
 return beside?applyForcedMovementPlacement(landed,targetId,{...beside,zFt:getTileElevationFt(beside.x,beside.y,g.tileMap)}):landed;
}
/** After a creature's save has settled. `before` is where everyone stood when the impulse came. */
export function settleImpulseAftermath(before:readonly Combatant[],state:Combatant[],d:SaveAbility,ownerId:string,targetId:string,degree:DegreeOfSuccess,g:StrikeGeometry):Combatant[]{
 const kind=kindOf(d),target=state.find(c=>c.id===targetId);
 if(!kind||!target||target.defeated)return state;
 let next=state;
 if(kind==='solar-detonation'){
  const now=g.nowSeconds;
  next=patch(next,targetId,c=>({...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],GLARE,c.id,c.id,now===undefined?{kind:'encounter',encounterId:g.encounter.id}:{kind:'elapsed',expiresAtSeconds:now+600},glareClock(g))}));
 }
 if(kind==='weight-of-stone'&&failed(degree))next=pressDown(next,ownerId,targetId,degree==='failure'?40:80,g);
 if(kind==='roiling-mudslide'&&failed(degree))next=settleCombatConditionGrants(next,targetId,[{name:'Coated in Mud',sourceId:ownerId,spellDC:d.dc,durationRounds:1,expiresOnId:targetId,expiresAt:'end'}],undefined,false,g.nowSeconds);
 if(d.traits.includes('water')&&degree==='criticalFailure')next=chillOnIce(before,next,ownerId,targetId,g);
 return next;
}
/** Mud makes any move but a Crawl or Step end in a fall, unless the creature keeps its feet. */
export const mudOn=(actor:Combatant,mode:string):ConditionInstance|undefined=>
 mode==='step'||mode==='crawl'||mode==='fly'||mode==='swim'||mode==='climb'||hasCondition(actor,'Prone')||isAirborne(actor)?undefined:actor.conditions.find(c=>c.name==='Coated in Mud'&&!!c.spellDC);
