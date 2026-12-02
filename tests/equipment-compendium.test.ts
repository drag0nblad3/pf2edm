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

// Session settlement: recovered stock remains usable exactly once, whether or not spent.
import { settleCompletedSession } from '../src/lib/campaignEngine';
import type { CampaignState, CompletedSessionRecord, SessionCompletionExtras } from '../src/types/pf2e';
const campaign = {
  roster: [{id:'pc',xp:0,maxHp:20,focusPointsMax:0,sessionsPlayed:[],consumables:[]}],
  completedSessions:[], knownNpcs:[], worldFlags:[], foreshadowingLedger:[], factionReputation:{},
  campaignArc:[], vaultItems:[], treasuryGp:0,
} as unknown as CampaignState;
const record = {sessionNumber:1,partyIds:['pc'],perCharacterDeltas:[{characterId:'pc',xpGained:0,consumablesUsed:[]}]} as unknown as CompletedSessionRecord;
const extras: SessionCompletionExtras = {
  remainingGoldGp:0,debriefGoldAwardPerPc:0,purchasedConsumablesByPc:{},
  consumablesUsedByPc:{pc:['Minor Healing Potion']},
  lootFound:[
    {id:'recovered',name:'Minor Healing Potion (×2)',gpValue:8,description:'',assignedToPcId:'pc'},
    {id:'unassigned',name:'Minor Healing Potion',gpValue:4,description:'',assignedToPcId:''},
  ],
};
const settled = settleCompletedSession(campaign,record,[],[],{faction:'test',amount:0} as Parameters<typeof settleCompletedSession>[4],{},extras);
assert.equal(settled.roster[0].consumables[0]?.quantity,1);
assert.equal(settled.roster[0].consumables[0]?.usedThisSession,0);
assert.deepEqual(settled.vaultItems?.map(v=>v.id),['unassigned']);
const spent = settleCompletedSession(campaign,record,[],[],{faction:'test',amount:0} as Parameters<typeof settleCompletedSession>[4],{},{
  ...extras,consumablesUsedByPc:{pc:['Minor Healing Potion','Minor Healing Potion']},
});
assert.equal(spent.roster[0].consumables.length,0);
assert.deepEqual(spent.vaultItems?.map(v=>v.id),['unassigned']);
assert.equal(campaign.roster[0].consumables.length,0);
