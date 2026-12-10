import {effectiveConditions,type ConditionEffect} from './conditions';
export interface CompelledAction {
  id:string;
  reaction?:boolean;
  offensiveCantrip?:boolean;
  facilitatesAttack?:boolean;
  facilitatesEscape?:boolean;
}
export function compulsionRestrictions(effects:readonly ConditionEffect[],action:CompelledAction):string[]{
  const n=effectiveConditions(effects),reasons:string[]=[];
  if(n.has('confused')){
    if(action.reaction||['delay','ready'].includes(action.id))reasons.push('Confused: cannot react, Delay or Ready');
    else if(action.id!=='strike'&&!action.offensiveCantrip&&!action.facilitatesAttack)reasons.push('Confused: must attack or facilitate attack');
  }
  if(n.has('fleeing')&&( ['delay','ready'].includes(action.id)||(!action.reaction&&!action.facilitatesEscape)))reasons.push('Fleeing: must facilitate escape');
  return reasons;
}
export function confusedTarget(viableTargets:readonly string[],selfId:string,random:()=>number):{targetId:string;automaticHit:boolean;canCrit:boolean}{
  const targets=[...new Set(viableTargets.filter(id=>id!==selfId))];
  if(!targets.length)return {targetId:selfId,automaticHit:true,canCrit:false};
  const roll=random();
  if(!Number.isFinite(roll)||roll<0||roll>=1)throw new Error('Invalid random sample');
  return {targetId:targets[Math.floor(roll*targets.length)],automaticHit:false,canCrit:true};
}
