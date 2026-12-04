import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';

const runeKey=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,'-');
const materials=new Set(['adamantine','orichalcum','cold-iron','silver','dawnsilver','djezet','peachwood','siccatite','abysium','inubrix','noqual']);
/** Closed source facts belong to the actual weapon, not to an actor's other
 * inventory, display label, or the damage type. Ranged ammunition, mixed
 * damage riders and magical-light exposure require separate projections. */
export function strikeDamageSource(attacker:Pick<Combatant,'conditions'>,weapon:WeaponAttack,options:{mixed?:boolean;magicalLight?:boolean}={}):DamageSourceContext|undefined{
 if(options.mixed||weapon.isRanged)return;
 const inventory=weapon.damageSourceInventory;
 const runes=weapon.propertyRunes.map(r=>runeKey(r.name));
 const ghostTouch=runes.includes('ghost-touch')?true:inventory?.propertyRunesKnown===true?false:undefined;
 const runic=attacker.conditions.some(c=>c.name==='Runic Weapon'&&c.weaponId===weapon.id);
 const magical=ghostTouch===true||runic||options.magicalLight===true||
  (typeof weapon.potency==='number'&&weapon.potency>0)||(typeof weapon.striking==='number'&&weapon.striking>0)
  ?true:options.magicalLight===false&&inventory?.propertyRunesKnown===true&&weapon.potency===0&&weapon.striking===0&&runes.length===0?false:undefined;
 const closed=inventory?.materials;
 const knownMaterials=Array.isArray(closed)&&closed.every(m=>typeof m==='string'&&materials.has(m))?[...new Set(closed)]:undefined;
 if(magical===undefined&&ghostTouch===undefined&&knownMaterials===undefined)return;
 return {...(magical===undefined?{}:{magical}),...(ghostTouch===undefined?{}:{ghostTouch}),...(knownMaterials===undefined?{}:{materials:knownMaterials})};
}
