import type {CompiledEntry} from '../core/contracts';

/** An Athletics check a creature makes on the hit that lists the ability. */
export const STRIKE_MANEUVER='strike.maneuver';
export type ManeuverEffect='grab'|'improved-grab'|'knockdown'|'improved-knockdown'|'push'|'improved-push';
export interface ManeuverAbility {readonly name:string;readonly effect:ManeuverEffect;readonly free:boolean;
 /** Feet a successful Push moves the target. */
 readonly distanceFt?:number}
const checks:Readonly<Record<string,'grab'|'knockdown'|'push'>>={grapple:'grab',trip:'knockdown',shove:'push'};
/** What a compiled maneuver says, named as a Strike lists it. Undefined for any
 * other entry; an entry the live maneuver owners cannot honor is an error. */
export function maneuverAbility(entry:CompiledEntry):ManeuverAbility|undefined{
 const action=entry.actions[0],[effect]=action?.effects??[];
 if(effect?.type!==STRIKE_MANEUVER)return;
 const {check,attackPenalty,extendsHold,distanceFt}=effect.data,kind=checks[String(check)],free=!action.costs.length;
 const paid=action.costs.length===1&&action.costs[0].resource==='actions'&&action.costs[0].amount===1;
 if(action.effects.length!==1||entry.resources.length||!kind||attackPenalty!=='separate'||!free&&!paid||
  extendsHold!==(kind==='grab'?'end-of-next-turn':undefined)||(kind==='push')!==(typeof distanceFt==='number')||
  entry.triggers.length!==(free?1:0)||free&&entry.triggers[0].activation!=='free-action')throw Error('Unsupported maneuver: '+entry.sourceId);
 return {name:action.source.name,effect:`${free?'improved-':''}${kind}` as ManeuverEffect,free,...(typeof distanceFt==='number'?{distanceFt}:{})};
}
