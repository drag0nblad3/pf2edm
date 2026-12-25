import type {ConditionInstance} from '../../../types/pf2e';

/** A creature-held interior, distinct from a timed reach-bound Grab.
 * The attached condition owns both the source and the lifetime. */
export interface InternalContainment {
  source: string;
  rupture: number;
  damage: {dice:number;die:number;bonus:number;type:string;/** A second type rolled with it. */also?:{dice:number;die:number;type:string}};
  /** Actions spent by adjacent rescuers cutting open a defeated holder. */
  rescueActions: number;
}
export type ContainmentCarrier={id?:string;conditions?:readonly ConditionInstance[]};
export function containmentGrant(carrier:ContainmentCarrier):ConditionInstance|undefined{
  const matches=carrier.conditions?.filter(c=>c.internalContainment!==undefined)??[];
  const c=matches[0],p=c?.internalContainment;
  if(matches.length!==1||!p||c.name!=='Grabbed'||!c.sourceId||!c.applicationId||c.sourceId===carrier.id||
    c.durationRounds!==undefined||c.holdingReachFt!==undefined||c.holdingWeaponId!==undefined||
    !p.source||!p.damage||typeof p.damage!=='object'||!Number.isSafeInteger(p.rupture)||p.rupture<=0||
    !Number.isSafeInteger(p.damage.dice)||p.damage.dice<=0||![4,6,8,10,12].includes(p.damage.die)||
    !Number.isSafeInteger(p.damage.bonus)||!p.damage.type||
    p.damage.also!==undefined&&(!Number.isSafeInteger(p.damage.also.dice)||p.damage.also.dice<=0||![4,6,8,10,12].includes(p.damage.also.die)||!p.damage.also.type)||
    !Number.isSafeInteger(p.rescueActions)||p.rescueActions<0||p.rescueActions>2)return;
  return c;
}
export function containedById(carrier:ContainmentCarrier):string|undefined{return containmentGrant(carrier)?.sourceId;}

/** A swallowed creature does not occupy an exterior square. The only
 * creature-to-creature line across this boundary is from inside to its holder. */
export function interiorLine(a:ContainmentCarrier,b:ContainmentCarrier):boolean|undefined{
  const from=containedById(a),to=containedById(b);
  if(!from&&!to)return;
  return !!from&&!to&&from===b.id;
}
