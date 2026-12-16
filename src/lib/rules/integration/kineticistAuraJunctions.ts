import type {Combatant,GridTile} from '../../../types/pf2e';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {ownsFirstThresholdJunction} from './kineticistJunctions';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {refreshScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';
import type {NumericModifier} from '../resolution/modifiers';
const AIR_AURA='class-features:X11Y3T1IzmtNqGMV:air-aura-turn';
const WOOD_AURA='class-features:8X8db58vKx21L0Dr:wood-aura-turn';
export function kineticAuraJunctionReaches(owner:Combatant,target:Combatant,tiles:Map<string,GridTile>,element:'air'|'wood'){
 return !owner.defeated&&owner.currentHp>0&&owner.kineticAuraActive&&!owner.conditions.some(c=>c.name==='Unconscious')&&
 ownsFirstThresholdJunction(owner,element,'aura')&&!target.defeated&&!target.mergedFamiliar&&target.side===owner.side&&
 (owner.id===target.id?element==='air':creatureDistanceFt(owner,target)<=10&&!checkCreatureLine(owner,target,tiles).blocked);
}
/** The recipient's clock owns the acquired benefit; leaving the aura or the
 * source losing its aura later in the turn does not undo the grant. */
export function grantKineticAuraTurnStart(state:readonly Combatant[],startIds:readonly string[],tiles:Map<string,GridTile>):Combatant[]{
 const starts=new Set(startIds);
 return state.map(target=>{
  if(!starts.has(target.id)||target.defeated||target.currentHp<=0||target.mergedFamiliar)return target;
  let next=target;
  for(const owner of state){
   if(kineticAuraJunctionReaches(owner,target,tiles,'air')){
    next={...next,sourceScopedEffects:refreshScopedEffect(next.sourceScopedEffects??[],{ownerId:target.id,sourceId:AIR_AURA,targetId:owner.id,option:'land-fly-speed'},{kind:'turns',actorId:target.id,boundary:'end',remaining:1})};
   }
   if(kineticAuraJunctionReaches(owner,target,tiles,'wood')){
    const amount=owner.level>=15?3:owner.level>=10?2:1;
    next=grantCombatTemporaryHp(next,amount,WOOD_AURA+':'+owner.id,amount>next.tempHp,undefined,target.id);
   }
  }
  return next;
 });
}
export function kineticAirAuraSpeedModifiers(actor:Combatant):NumericModifier[]{
 return (actor.sourceScopedEffects??[]).flatMap(row=>row.sourceId===AIR_AURA&&row.ownerId===actor.id&&row.option==='land-fly-speed'&&isValidScopedEffect(row)&&row.duration.kind==='turns'&&row.duration.actorId===actor.id&&row.duration.boundary==='end'&&row.duration.remaining===1?[{source:AIR_AURA+':'+row.targetId,type:'status' as const,value:10}]:[]);
}
