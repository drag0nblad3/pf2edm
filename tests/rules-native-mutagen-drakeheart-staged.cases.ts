import assert from 'node:assert/strict';
import data from '../src/data/compendium/staged-drakeheart-rules.json';
import {composeArmorClass,verifiedArmorClassBasis,type ArmorClassBasis} from '../src/lib/rules/resolution/armorClass';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {isNativeDrinkConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';

const unarmored:ArmorClassBasis={ownerId:'pc',level:3,rank:2,dexterity:4,armorSource:'armor:unarmored',armorItemBonus:0,potency:0,dexterityCap:10};
const medium:ArmorClassBasis={...unarmored,rank:4,armorSource:'armor:medium',armorItemBonus:4,potency:1,dexterityCap:1};
assert.equal(composeArmorClass(unarmored)?.ac,19);
assert.equal(composeArmorClass(medium)?.ac,23);
assert.deepEqual(verifiedArmorClassBasis(medium,23),medium);
assert.equal(verifiedArmorClassBasis(medium,24),undefined);
assert.equal(composeArmorClass({...medium,potency:5}),undefined);
assert.equal(composeArmorClass(medium,[],[{source:'invalid',value:-1}]),undefined);
for(const [index,row] of data.items.entries()){
 const item=lookupEquipment(row.sourceId)!;
 assert.ok(item?.n.startsWith('Drakeheart Mutagen'));
 assert.equal(item.l,row.level);
 const bonus=row.modifiers.find(m=>m.selector==='ac')!.value;
 assert.equal(bonus,4+index);
 assert.equal(row.modifiers.find(m=>m.selector==='perception')?.value,1+index);
 assert.equal(row.grantedAction.actions,1);
 assert.deepEqual(row.grantedAction.steps,[{action:'stride'},{action:'stride'},{effect:'expire-own-dose'}]);
 const candidates=[{source:row.sourceId,type:'item' as const,value:bonus}];
 const caps=[{source:row.sourceId,value:row.dexterityCap}];
 const light=composeArmorClass(unarmored,candidates,caps)!;
 const armored=composeArmorClass(medium,candidates,caps)!;
 assert.equal(light.ac,17+bonus);
 assert.equal(light.proficiency,5);
 assert.equal(armored.ac,18+Math.max(5,bonus));
 assert.equal(armored.proficiency,7);
 assert.equal(armored.cap,1);
 assert.equal(composeArmorClass(unarmored,[...candidates,{source:'other',type:'item',value:8},{source:'shield',type:'circumstance',value:2},{source:'penalty',type:'item',value:-1}],caps)?.ac,26);
 assert.equal(composeArmorClass({...unarmored,dexterity:-1},candidates,caps)?.dexterity,-1);
 // No partial dose is enabled until its complete action and effect lifecycle is bound.
 assert.equal(isNativeDrinkConsumable({id:'dose',name:item.n,category:'elixir',equipmentSourceId:row.sourceId,quantity:1,usedThisSession:0}),false);
}
console.log('Drakeheart staged composition: four exact tiers, armor rank preserved, potency competes as item bonus, minimum cap and no partial activation');
