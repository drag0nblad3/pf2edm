import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {scrollAcquisition,bindAuthoredScroll,scrollCastOptions} from '../src/lib/rules/spellcasting/scrollCasting';
import {planCastResources,planCastExecution,castResourceLabel} from '../src/lib/rules/integration/spellCastResources';
import type {CasterLike} from '../src/lib/rules/spellcasting/castOptions';

describe('owned scroll casting',()=>{
 test('fixed rank, tradition, held dose and single expenditure',()=>{
  const source=scrollAcquisition('Heal',1);
  assert.ok(source);
  const item=bindAuthoredScroll({id:'s',name:'Scroll of Heal (Rank 1)',category:'scroll',quantity:2,usedThisSession:0,healFormula:'1d8+8'},'Heal',1);
  assert.equal(item.healFormula,undefined);
  const caster={id:'pc',level:3,spellcasters:[{name:'Divine',tradition:'divine',castingType:'prepared',ability:'wis',spellDC:19,spells:[]}],consumables:[item],carriedItems:[{id:'held-s',consumableId:'s',name:item.name,hands:1}],heldWeaponHands:{},heldItemHands:{'held-s':1},freeHands:1} as unknown as CasterLike&{id:string};
  const option=scrollCastOptions(caster)[0];
  assert.equal(option?.usable,true);
  assert.equal(scrollCastOptions({...caster,heldItemHands:{}})[0]?.usable,false);
  assert.deepEqual(scrollCastOptions({...caster,spellcasters:[]}),[]);
  const selection={actorId:'pc',optionKey:option.key,rank:1};
  assert.equal(planCastResources(caster,{...selection,rank:2}).ok,false);
  const plan=planCastResources(caster,selection);
  assert.equal(plan.ok,true);
  if(!plan.ok)return;
  assert.equal(castResourceLabel(planCastExecution(caster,{...selection,actionCost:2})),'1 scroll');
  assert.equal(castResourceLabel(undefined),undefined);
  assert.equal(plan.resources.consumables?.[0].usedThisSession,1);
  assert.equal(plan.resources.spellcasters,undefined);
  assert.deepEqual(plan.resources.heldItemHands,{});
  assert.equal(planCastResources({...caster,...plan.resources},selection).ok,false);
 });
});

import {matchLootToConsumable} from '../src/data/outfitterCatalog';
import {publishedHealingActivationBound} from '../src/lib/rules/integration/healingConsumableAdmission';

test('explicit campaign reward scrolls acquire their published inscriptions',()=>{
 for(const [label,name] of [
  ['Spell Scroll (2nd-Rank Sound Body)','Sound Body'],
  ['Scroll of 2nd-Rank Resist Energy','Resist Energy'],
  ['Scroll of 2nd-Rank Heal','Heal'],
 ] as const){
  const item=matchLootToConsumable(label,'reward');
  assert.ok(item,label);
  assert.equal(item.name,'Scroll of '+name+' (Rank 2)');
  assert.equal(item.scrollSpell?.name,name);
  assert.equal(item.scrollSpell?.rank,2);
  assert.equal(item.equipmentSourceId,scrollAcquisition(name,2)?.equipmentSourceId);
  assert.equal(item.healFormula,undefined);
 }
 assert.equal(matchLootToConsumable('Scroll of Resist Energy','reward'),null);
 assert.equal(matchLootToConsumable('Scroll of 1st-Rank Resist Energy','reward'),null);
 assert.equal(matchLootToConsumable('Scroll of 2nd-Rank Not a Real Spell','reward'),null);
 assert.equal(matchLootToConsumable('Scroll of 2nd-Rank Heal','reward','unknown-supply'),null);
});

test('session six restorative reward uses native healing and its published rider',()=>{
 const item=matchLootToConsumable('Lesser Elixir of Life ×2','reward');
 assert.ok(item);
 assert.equal(item.quantity,2);
 assert.equal(item.healFormula,'3d6+6');
 assert.equal(item.equipmentSourceId,'equipment:TZUskLT7yvP7N2co');
 assert.ok(publishedHealingActivationBound(item));
});

import {addInventoryItem,ensureCharacterInventory} from '../src/lib/inventoryState';
import {recordWandSpell} from '../src/lib/inventoryPhysicalMutations';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {needsWandSpell,wandSpellChoices,wandCastOptions} from '../src/lib/rules/spellcasting/scrollCasting';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {preserveCampaignCharacterState} from '../src/lib/characterSync';

test('scrolls of every rank can be owned, and none below the spell',()=>{
 for(let rank=3;rank<=10;rank++)assert.equal(matchLootToConsumable('Scroll of Fireball (Rank '+rank+')','reward')?.scrollSpell?.rank,rank);
 assert.equal(scrollAcquisition('Fireball',2),undefined);
 assert.equal(scrollAcquisition('Fireball',11),undefined);
});

test('a wand asks once for its spell, casts it once a day and survives a reimport',()=>{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',5),name:'Reader'});
 const bought=addInventoryItem(base,{name:'Magic Wand (2nd-Rank Spell)',carryState:'stowed'});
 assert.ok(bought.ok);
 const wand=ensureCharacterInventory(bought.sheet).find(i=>i.name==='Magic Wand (2nd-Rank Spell)')!;
 assert.ok(needsWandSpell(wand));
 assert.equal(ordinaryCombatItems(bought.sheet).find(i=>i.id===wand.id)?.wand,undefined);
 const choices=wandSpellChoices(wand);
 assert.ok(choices.includes('Invisibility')&&!choices.includes('Fireball')&&!choices.includes('Shield'));
 assert.equal(recordWandSpell(bought.sheet,wand.id,'Fireball').ok,false);
 const told=recordWandSpell(bought.sheet,wand.id,'Invisibility');
 assert.ok(told.ok);
 assert.equal(recordWandSpell(told.sheet,wand.id,'Fear').ok,false);
 const link=ordinaryCombatItems(told.sheet).find(i=>i.id===wand.id)!;
 assert.equal(link.wand?.rank,2);
 const caster={id:'pc',level:5,spellcasters:[{name:'Arcane',tradition:'arcane',castingType:'prepared',ability:'int',spellDC:21,spells:[]}],carriedItems:[link],heldWeaponHands:{},heldItemHands:{[wand.id]:1}} as unknown as CasterLike;
 const option=wandCastOptions(caster)[0];
 assert.equal(option.usable,true);
 assert.equal(wandCastOptions({...caster,heldItemHands:{}})[0].usable,false);
 const plan=planCastResources(caster as Parameters<typeof planCastResources>[0],{actorId:'pc',optionKey:option.key,rank:2});
 assert.ok(plan.ok);
 const spent={...caster,...plan.resources} as CasterLike;
 assert.equal(wandCastOptions(spent)[0].usable,false);
 // A reimport must not refresh the wand.
 const used={...told.sheet,daily:{...told.sheet.daily,innateUsed:{['wand:'+wand.id]:1}}},next=preserveCampaignCharacterState(used,base);
 assert.equal(next.daily?.innateUsed?.['wand:'+wand.id],1);
 assert.equal(next.inventory?.find(i=>i.id===wand.id)?.madeFor,'Invisibility');
});
