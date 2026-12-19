import type {Combatant} from '../../../types/pf2e';
import {creatureDistanceFt} from '../combat/gridGeometry';
export {ownsSharedStratagem} from './feintAttackEffects';
/** The designated ally: the requested ally when it is a living ally, else the
 * ally nearest the struck creature (ties by id). Companions count as allies. */
export function sharedStratagemAlly(state:readonly Combatant[],investigator:Combatant,target:Combatant,requested?:string):string|undefined{
 const allies=state.filter(c=>c.id!==investigator.id&&c.side===investigator.side&&!c.defeated&&c.currentHp>0);
 if(requested)return allies.some(a=>a.id===requested)?requested:undefined;
 return allies.sort((a,b)=>creatureDistanceFt(a,target)-creatureDistanceFt(b,target)||a.id.localeCompare(b.id))[0]?.id;
}
