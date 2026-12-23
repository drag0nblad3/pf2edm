import type {Combatant,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {itemActivationAttack,itemActivationDC,ownSpellcasting} from '../spellcasting/itemSpellActivation';
import {resolveSpellDC} from './spellChecks';

/** A cantrip cast from a spellheart uses its caster's own attack or DC when
 * that is higher; everything else an item casts uses the item's. */
const ownToo=(spell:SpellEntry,caster:Combatant)=>spell.itemActivation?.mode==='spellheart'&&spell.isCantrip?ownSpellcasting(caster):[];
export function itemSpellAttack(spell:SpellEntry,caster:Combatant):{attackBonus:number;ability?:SpellcasterProfile['ability']}|undefined{
 const stated=itemActivationAttack(spell.itemActivation);
 return stated===undefined?undefined:ownToo(spell,caster).reduce<{attackBonus:number;ability?:SpellcasterProfile['ability']}>((best,sc)=>sc.attackBonus>best.attackBonus?sc:best,{attackBonus:stated});
}
export function itemSpellDC(spell:SpellEntry,caster:Combatant,hostile:boolean):number|undefined{
 const stated=itemActivationDC(spell.itemActivation!);
 return stated===undefined?undefined:Math.max(stated,...ownToo(spell,caster).map(sc=>resolveSpellDC(caster,sc.spellDC,sc.ability,[],hostile).total));
}
