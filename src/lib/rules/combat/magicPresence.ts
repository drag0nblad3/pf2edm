import type {Combatant} from '../../../types/pf2e';
import published from '../../../data/compendium/creature-magic-items.json';

const carriers=new Set<string>(published.creatures);

const magical=(traits:readonly string[]|undefined)=>!!traits?.some(t=>['magical','arcane','divine','occult','primal'].includes(t.trim().toLowerCase()));
/** The magic about a creature or hazard that detect magic finds: "spell" for an ongoing
 * spell on it, "item" for a magic item it carries, "hazard" for a hazard's own magic. */
export function magicUpon(c:Combatant,nowSeconds?:number):('spell'|'item'|'hazard')[]{
 const spell=c.conditions.some(k=>k.sustainSourceKind==='spell'||k.counteractTarget?.kind==='spell')||
  !!c.compiledEffects?.groups.some(g=>g.sourceId.startsWith('spells:')&&(nowSeconds===undefined||g.duration.kind!=='elapsed'||g.duration.expiresAtSeconds>nowSeconds));
 // A creature's claws are its own; a rune etched on a held weapon is not.
 const item=!!c.recallCreatureId&&carriers.has(c.recallCreatureId)||c.weapons.some(w=>w.weaponCategory!=='unarmed'&&!w.traits.some(t=>t.toLowerCase()==='unarmed')&&((w.potency??0)>0||(w.striking??0)>0||w.propertyRunes.length>0||magical(w.traits)));
 const hazard=!!c.traits?.some(t=>t.toLowerCase()==='hazard')&&magical(c.traits);
 return [...(spell?['spell' as const]:[]),...(item?['item' as const]:[]),...(hazard?['hazard' as const]:[])];
}
