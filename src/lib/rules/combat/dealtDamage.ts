import type {Combatant} from '../../../types/pf2e';

/** Kept with the other per-turn notes: dealt damage to an enemy with a Strike or spell this turn. */
const DEALT_DAMAGE='turn:dealt-damage';
export const dealtDamageThisTurn=(a:Pick<Combatant,'turnSourceUses'>):boolean=>a.turnSourceUses?.includes(DEALT_DAMAGE)===true;
/** Notes on the creature whose turn it is that its Strike or spell damaged a foe. */
export function noteDealtDamage(state:Combatant[],sourceId:string,target:Combatant,turnOwnerId:string|undefined):Combatant[]{
 return sourceId!==turnOwnerId?state:state.map(c=>c.id!==sourceId||dealtDamageThisTurn(c)||(c.side==='enemy')===(target.side==='enemy')?c:{...c,turnSourceUses:[...c.turnSourceUses??[],DEALT_DAMAGE]});
}
