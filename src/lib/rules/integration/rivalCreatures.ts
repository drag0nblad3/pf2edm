import type {Combatant} from '../../../types/pf2e';
import {applyCombatHealing} from './combatHealing';

/** Enemies who fight on one side but not together: they never flank with each other. */
export const areRivals=(a:Pick<Combatant,'id'|'side'|'rivalry'>,b:Pick<Combatant,'id'|'side'|'rivalry'>):boolean=>a.id!==b.id&&a.side===b.side&&!!a.rivalry&&!!b.rivalry;

/** As one rival falls, by whatever means, each one still standing regains Hit
 * Points. The fallen creature keeps the mark, so repeating this changes nothing. */
export function settleRivalFalls(state:Combatant[],nowSeconds?:number):Combatant[]{
 const fallen=state.filter(c=>c.rivalry&&!c.rivalry.settled&&c.defeated);
 if(!fallen.length)return state;
 let next=state.map(c=>fallen.some(f=>f.id===c.id)?{...c,rivalry:{...c.rivalry!,settled:true as const}}:c);
 for(const f of fallen)for(const other of state)
  if(!other.defeated&&areRivals(f,other))next=applyCombatHealing(next,other.id,f.rivalry!.healing,{nowSeconds}).state;
 return next;
}
