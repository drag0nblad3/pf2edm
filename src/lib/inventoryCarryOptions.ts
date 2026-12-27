import type {CharacterSheet,InventoryItemEntry} from '../types/pf2e';
import {ownedDrinkStack} from './inventoryContainers';
import {weaponGripTraits,weaponHands} from './playerEquipmentRules';
import {isAffixed} from './rules/integration/talismanStock';
import {affixableSpellheart,affixableTalisman} from './rules/integration/talismanAffix';
import {ownedWornItemSources} from './rules/imports/wornItemModifiers';

const HOLDABLE=['weapon','shield','held','consumable','adventuring'],WEARABLE=['armor','worn','container','adventuring'];
/** What can be done with a carried item: held (in which grips), worn, or invested. The inventory rules still decide each change. */
export function carryOptions(sheet:CharacterSheet,item:InventoryItemEntry,items:readonly InventoryItemEntry[],wornSources=ownedWornItemSources(sheet)){
 const affixed=isAffixed(item),drink=ownedDrinkStack(sheet,item),talisman=affixableTalisman(sheet,item.id,items)??affixableSpellheart(sheet,item.id,items);
 const weapon=sheet.weapons.find(w=>w.id===item.linkedWeaponId),grip=weapon&&weaponGripTraits(weapon),minimum=weapon?weaponHands(weapon):undefined;
 return {
  drink,talisman,
  canHold:!affixed&&item.quantity>0&&HOLDABLE.includes(item.category),
  canWear:!talisman&&!affixed&&!drink&&(WEARABLE.includes(item.category)||!!item.wornSlot),
  canInvest:!!(item.investable||item.invested||wornSources.find(s=>s.id===item.wornRuleSourceId)?.invested),
  /** A one-handed weapon that may also be gripped in two hands. */
  eitherGrip:!!weapon&&minimum===1&&!!(grip?.twoHand||grip?.fatalAim),
  /** Hands it takes to hold: a weapon needs its own, anything else what was recorded. */
  hands:(minimum??item.hands??1) as 0|1|2,
 };
}
