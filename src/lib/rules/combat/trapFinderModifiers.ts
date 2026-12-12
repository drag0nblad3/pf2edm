import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';

/** Trap Finder applies only to explicit trap contexts; a generic hazard is not necessarily a trap. */
export function trapFinderModifiers(c:Combatant,isTrap:boolean|undefined):NumericModifier[]{
 const owned=c.side==='pc'&&c.level>=1&&c.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='trap finder'&&f.level<=c.level);
 return isTrap===true&&owned?[{source:'Trap Finder',type:'circumstance',value:1}]:[];
}
