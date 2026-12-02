import assert from 'node:assert/strict';
import {searchEquipment,lookupEquipmentByName,lookupEquipment} from '../src/lib/equipmentCompendium';
const sword=lookupEquipmentByName('Longsword')!;
assert.equal(sword.priceGp,1);assert.equal(sword.type,'weapon');assert.equal(sword.l,0);assert.equal(lookupEquipment(sword.id)?.n,'Longsword');
assert.equal(lookupEquipmentByName('Steel Shield')?.stats.hardness,5);
assert.equal(lookupEquipmentByName('Healing Potion (Minor)')?.priceGp,4);
assert.ok(searchEquipment({type:'consumable',maxLevel:3}).length>20);
assert.ok(searchEquipment({query:'magical'}).length>100);
assert.ok(searchEquipment().length>4000);
// Item identity includes rank and quantity, and unknown variants must stay manual.
import { matchLootToConsumable } from '../src/data/outfitterCatalog';
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 2)', 'loot')?.healFormula, '2d8+16');
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 1)', 'loot')?.healFormula, '1d8+8');
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 3)', 'loot'), null);
assert.equal(matchLootToConsumable('Healing Potion (Minor) (×2)', 'loot')?.quantity, 2);
assert.equal(matchLootToConsumable('Minor Healing Potion x0', 'loot'), null);
assert.equal(matchLootToConsumable('Empty Minor Healing Potion Bottle', 'loot'), null);
console.log('Equipment catalog tests passed');
