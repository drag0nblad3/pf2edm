import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,clearDailyInvestments,computeInventorySummary,ensureCharacterInventory,setInventoryItemInvested,setAeonStoneSocket} from '../src/lib/inventoryState';
import {resolveWornItemModifier} from '../src/lib/rules/imports/wornItemModifiers';
import type {CharacterSheet} from '../src/types/pf2e';

// Aeon stone socket shares the daily investment, and survives inventory reconciliation.
{
  let pc:CharacterSheet={...buildCharacterSheetFromDraft(createRecommendedDraft('Rogue')),passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]};
  for(const [name,equipmentSourceId] of [['Wayfinder','equipment:gbwr57aT9ou8yKWT'],['Aeon Stone (Western Star)','equipment:V5kv7e1r2qV2k3lf'],['Wayfinder','equipment:gbwr57aT9ou8yKWT'],['Aeon Stone (Eastern Star)','equipment:WvZkoHotuLzcoxrL']]){
    const add=addInventoryItem(pc,{name,equipmentSourceId});assert.ok(add.ok);pc=add.sheet;
  }
  const items=ensureCharacterInventory(pc),hosts=items.filter(i=>i.equipmentSourceId==='equipment:gbwr57aT9ou8yKWT'),west=items.find(i=>i.equipmentSourceId==='equipment:V5kv7e1r2qV2k3lf')!,east=items.find(i=>i.equipmentSourceId==='equipment:WvZkoHotuLzcoxrL')!;
  const initial=computeInventorySummary(pc).investmentsUsed;
  const socket=setAeonStoneSocket(pc,west.id,hosts[0].id);assert.ok(socket.ok);pc=socket.sheet;
  assert.equal(setAeonStoneSocket(pc,east.id,hosts[0].id).ok,false);
  const invest=setInventoryItemInvested(pc,west.id,true);assert.ok(invest.ok);pc=invest.sheet;
  assert.equal(computeInventorySummary(pc).investmentsUsed,initial+1);
  assert.equal(ensureCharacterInventory(pc).find(i=>i.id===west.id)?.aeonSocketId,hosts[0].id);
  assert.equal(resolveWornItemModifier(pc,'deception',5).total,6);
  const second=setAeonStoneSocket(pc,east.id,hosts[1].id);assert.ok(second.ok);pc=second.sheet;
  const invest2=setInventoryItemInvested(pc,hosts[1].id,true);assert.ok(invest2.ok);pc=invest2.sheet;
  assert.equal(computeInventorySummary(pc).investmentsUsed,initial+2);
  assert.equal(resolveWornItemModifier(pc,'deception',5).total,5);
  assert.equal(resolveWornItemModifier(pc,'diplomacy',5).total,5);
  const uninvest=setInventoryItemInvested(pc,east.id,false);assert.ok(uninvest.ok);pc=uninvest.sheet;
  assert.equal(resolveWornItemModifier(pc,'deception',5).total,6);
  assert.equal(computeInventorySummary(pc).investmentsUsed,initial+2);
  const restored=JSON.parse(JSON.stringify(pc));assert.equal(resolveWornItemModifier(restored,'deception',5).total,6);
  assert.equal(resolveWornItemModifier(clearDailyInvestments(pc),'deception',5).total,5);
}
