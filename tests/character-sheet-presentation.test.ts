import assert from 'node:assert/strict';
import { recordedPreparation, recordedSlotUsage, recordedInventory, SHEET_ATTRIBUTES, sheetRankText, sheetListText, sheetQuantityText } from '../src/lib/characterSheetPresentation';
import type { CharacterSheet, SpellcasterProfile } from '../src/types/pf2e';

const caster: SpellcasterProfile = {name:'Wizard', tradition:'arcane', castingType:'prepared', ability:'int', attackBonus:7, spellDC:17, slotsMax:{1:2,2:1}, slotsUsed:{1:0}, spells:[]};
assert.equal(recordedPreparation(caster).cantrips, undefined);
assert.deepEqual(recordedPreparation(caster).ranks.map(r=>r.slots), [undefined,undefined]);
const withSlots = {...caster, preparedCantrips:[], preparedSlots:{1:[{spellName:'Force Barrage', expended:true},{spellName:null,expended:false}]}};
const before = JSON.stringify(withSlots);
assert.deepEqual(recordedPreparation(withSlots).cantrips, []);
assert.deepEqual(recordedPreparation(withSlots).ranks[0].slots, withSlots.preparedSlots[1]);
assert.equal(recordedPreparation(withSlots).ranks[1].slots, undefined);
assert.equal(JSON.stringify(withSlots), before);
assert.deepEqual(recordedSlotUsage(caster,1), {capacity:2,used:0});
assert.deepEqual(recordedSlotUsage(caster,2), {capacity:1,used:undefined});
const pc = {equipment:['Rope','Rope'],consumables:[],weapons:[{name:'Fist'}]} as unknown as CharacterSheet;
assert.deepEqual(recordedInventory(pc).equipment,['Rope','Rope']);
assert.equal(recordedInventory(pc).formulaBook,undefined);
assert.equal(SHEET_ATTRIBUTES.length,6);
console.log('Character sheet presentation checks passed');

assert.equal(sheetRankText(undefined), 'Not recorded');
assert.equal(sheetRankText(0), 'Untrained');
assert.equal(sheetRankText(8), 'Legendary');
assert.equal(sheetListText(undefined, String), 'Not recorded');
assert.equal(sheetListText([], String), 'None');
assert.equal(sheetListText(['fire','cold'], String), 'fire · cold');
assert.equal(sheetQuantityText(undefined, ' ft'), 'Not recorded');
assert.equal(sheetQuantityText(0, ' ft'), '0 ft');
