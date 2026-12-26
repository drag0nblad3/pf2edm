import type {Combatant} from '../../../types/pf2e';

export const CHARMED_ISSUE='Charmed: hostile action against the source forbidden';
/** A charmed creature can't use hostile actions against the one who charmed it. */
export function charmedBy(actor:Pick<Combatant,'conditions'>|undefined,targetId:string):boolean{
 return !!actor?.conditions.some(c=>c.name==='Charmed'&&c.sourceId===targetId);
}
