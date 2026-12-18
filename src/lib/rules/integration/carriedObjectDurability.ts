import type {Combatant} from '../../../types/pf2e';
import type {CombatCarriedItem} from '../../combatCarriedItems';
import type {ObjectDurability} from '../resolution/objectDurability';

/** Material profile for individually owned fragile gear. The ordinary
 * handheld mirror is represented as thin glass (one HP, no Hardness).
 * No durability is inferred for equipment whose material is unreviewed. */
const fragileProfiles:Readonly<Record<string,ObjectDurability>>={
 'equipment:6cyw0yK91cNsbvSK':{hp:1,maxHp:1,hardness:0,brokenThreshold:0}
};
export function carriedObjectDurability(item:CombatCarriedItem|undefined){
 if(!item?.equipmentSourceId||item.borrowed||item.consumableId||item.hands!==1)return;
 return fragileProfiles[item.equipmentSourceId];
}
export function carriedObjectDestroyed(actor:Combatant,id:string){return actor.destroyedCarriedItemIds?.includes(id)===true;}
