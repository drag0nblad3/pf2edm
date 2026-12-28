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

import {setInventoryItemInvested} from '../src/lib/inventoryState';
import {itemActivationCastOptions} from '../src/lib/rules/spellcasting/itemSpellActivation';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initializeCombatants} from '../src/lib/combatEngine';
import {ensureDailyResources,refreshDailyResources} from '../src/lib/dailyResources';
import {esotericaScrollChoices,esotericaScrollRanks,settleEsotericaScrolls} from '../src/lib/rules/spellcasting/scrollCasting';
import {combatCarrySettlement} from '../src/lib/combatCarriedItems';
import {familiarAbilityCountFor} from '../src/lib/restTracking';
test('Scroll Esoterica makes a temporary scroll that is cast once and returns with the next preparations',()=>{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',8),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const own=(names:string[],level=8)=>({...base,level,consumables:[],feats:[...base.feats.filter(f=>f.category!=='Class'),...names.map(n=>classifyImportedFeat(n,'Class',n==='Scroll Thaumaturgy'?1:6))]});
 const both=['Scroll Thaumaturgy','Scroll Esoterica'];
 assert.deepEqual(esotericaScrollRanks(own(both)),[1,2]);
 assert.deepEqual(esotericaScrollRanks(own(both,7)),[1]);
 assert.deepEqual(esotericaScrollRanks(own(['Scroll Esoterica'])),[],'needs Scroll Thaumaturgy');
 assert.ok(esotericaScrollChoices(1).includes('Heal')&&esotericaScrollChoices(1).includes('Force Barrage')&&!esotericaScrollChoices(1).includes('Fireball')&&!esotericaScrollChoices(1).includes('Shield'));
 const picks=[{name:'Heal',rank:1},{name:'Fireball',rank:2}],sheet={...own(both),daily:{scrollEsoterica:picks}};
 const daily=ensureDailyResources(sheet);
 assert.deepEqual(daily.scrollEsoterica,[picks[0]],'a 3rd-rank spell does not fit a 2nd-rank scroll');
 assert.equal(ensureDailyResources({...own([]),daily:{scrollEsoterica:picks}}).scrollEsoterica,undefined);
 const enter=(d:typeof daily)=>initializeCombatants([{...sheet,daily:d}],{id:'e',gridWidth:8,gridHeight:8,terrainTiles:[],enemies:[],pcSpawns:[{x:0,y:0}]} as never,[]).find(c=>c.side==='pc')!;
 const pc=enter(daily),link=pc.carriedItems!.find(i=>i.dailyScroll)!;
 assert.ok(link.drawAllowed);
 assert.ok(!JSON.stringify(combatCarrySettlement(pc)??null).includes(link.id),'it is not a possession to settle');
 assert.equal(scrollCastOptions(pc).find(o=>o.spell.name==='Heal')?.usable,false,'drawn first');
 const held={...pc,heldItemHands:{...pc.heldItemHands,[link.id]:1 as const}},option=scrollCastOptions(held).find(o=>o.spell.name==='Heal')!;
 assert.equal(option.usable,true);
 const paid=planCastResources(held,{actorId:pc.id,optionKey:option.key,rank:1});
 assert.ok(paid.ok);
 const settled=settleEsotericaScrolls(daily,paid.resources.consumables)!;
 assert.deepEqual(settled.scrollEsoterica,[{...picks[0],used:true}]);
 assert.equal(enter(settled).consumables!.filter(c=>c.category==='scroll').length,0,'not in the next fight today');
 assert.deepEqual(refreshDailyResources(sheet,settled).scrollEsoterica,[picks[0]],'made again tomorrow');
});
test('Incredible Familiar has a base of six abilities',()=>{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',8),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const count=(names:string[],className='Thaumaturge')=>familiarAbilityCountFor({...base,className,feats:names.map(n=>classifyImportedFeat(n,'Class',8))});
 assert.deepEqual([count([]),count(['Enhanced Familiar']),count(['Enhanced Familiar','Incredible Familiar'])],[2,4,6]);
 assert.equal(count(['Enhanced Familiar','Incredible Familiar'],'Witch'),count(['Enhanced Familiar'],'Witch')+2);
});
test('One More Activation allows a daily item spell again, once and not in the same round',()=>{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',6),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const worn=addInventoryItem(base,{name:'Unifying Emblem (Shriikirri-Quah)',equipmentSourceId:'equipment:JhSCwXhC3tLhI347',carryState:'worn'});
 assert.ok(worn.ok);
 const invested=setInventoryItemInvested(worn.sheet,ensureCharacterInventory(worn.sheet).find(i=>i.equipmentSourceId==='equipment:JhSCwXhC3tLhI347')!.id,true);
 assert.ok(invested.ok);
 const enter=(names:string[],level=6)=>initializeCombatants([{...invested.sheet,level,feats:[...base.feats.filter(f=>f.category!=='Class'),...names.map(n=>classifyImportedFeat(n,'Class',6))]}],{id:'e',gridWidth:8,gridHeight:8,terrainTiles:[],enemies:[],pcSpawns:[{x:0,y:0}]} as never,[]).find(c=>c.side==='pc')!;
 const option=(c:CasterLike)=>itemActivationCastOptions(c).find(o=>o.spell.name==='Liberating Command')!;
 const cast=(c:ReturnType<typeof enter>)=>{const o=option(c),p=planCastResources(c,{actorId:c.id,optionKey:o.key,rank:o.defaultRank!});return p.ok?{...c,...p.resources}:undefined;};
 const once=cast(enter(['One More Activation']))!;
 assert.equal(option(once).usable,false,'not again this round');
 const later={...once,turnSourceUses:[]};
 assert.equal(option(later).usable,true);
 const twice=cast(later)!;
 assert.equal(option({...twice,turnSourceUses:[]} as typeof later).usable,false,'once a day');
 assert.equal(cast({...cast(enter([]))!,turnSourceUses:[]}),undefined,'needs the feat');
});

import {ARMOR_HOST,settleTemporaryTalismans,temporaryTalismanChoices,temporaryTalismanCount,temporaryTalismanHosts} from '../src/lib/rules/integration/talismanAffix';
import {unspentAffixed} from '../src/lib/rules/integration/affixedDose';
import {spendItemUse} from '../src/lib/rules/resolution/itemUses';
test('Talisman Esoterica puts temporary talismans on the gear for a day',()=>{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',8),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const own=(names:string[],level=8)=>({...base,level,feats:[...base.feats.filter(f=>f.category!=='Class'),...names.map(n=>classifyImportedFeat(n,'Class',n==='Talisman Esoterica'?2:8))]});
 const both=['Talisman Esoterica','Elaborate Talisman Esoterica'];
 assert.deepEqual([temporaryTalismanCount(own([])),temporaryTalismanCount(own(['Talisman Esoterica'])),temporaryTalismanCount(own(both)),temporaryTalismanCount(own(both,7)),temporaryTalismanCount(own([...both,both[1]],14))],[0,2,4,2,6]);
 const pc=own(both),choices=temporaryTalismanChoices(pc);
 assert.ok(choices.length&&choices.every(r=>r.l<=4&&r.src==='Pathfinder GM Core'));
 const picks:{sourceId:string;host:string}[]=[];
 for(const kind of [true,false]){const found=choices.flatMap(r=>temporaryTalismanHosts(pc,r.id,picks).map(h=>({sourceId:r.id,host:h.id}))).find(h=>(h.host===ARMOR_HOST)===kind);if(found)picks.push(found);}
 assert.equal(picks.length,2,'one on the armor and one on a weapon');
 assert.deepEqual(temporaryTalismanHosts(pc,picks[0].sourceId,picks),[],'one talisman on each item');
 const daily=ensureDailyResources({...pc,daily:{talismanEsoterica:[...picks,{sourceId:picks[1].sourceId,host:'nowhere'}]}});
 assert.deepEqual(daily.talismanEsoterica,picks);
 assert.equal(ensureDailyResources({...own([]),daily:{talismanEsoterica:picks}}).talismanEsoterica,undefined);
 const enter=(d:typeof daily)=>initializeCombatants([{...pc,daily:d}],{id:'e',gridWidth:8,gridHeight:8,terrainTiles:[],enemies:[],pcSpawns:[{x:0,y:0}]} as never,[]).find(c=>c.side==='pc')!;
 const hero=enter(daily),worn=(c:typeof hero)=>unspentAffixed(c,(c.carriedItems??[]).filter(i=>i.affixedToArmor)),armed=(c:typeof hero)=>unspentAffixed(c,(c.carriedItems??[]).filter(i=>i.affixedToWeaponId===picks[1].host));
 assert.deepEqual([worn(hero)?.stock.equipmentSourceId,armed(hero)?.stock.equipmentSourceId],picks.map(p=>p.sourceId));
 const settled=settleTemporaryTalismans(daily,spendItemUse(hero,worn(hero)!.stock.id).consumables)!;
 assert.deepEqual(settled.talismanEsoterica?.map(p=>!!p.used),[true,false]);
 assert.deepEqual([worn(enter(settled))===undefined,!!armed(enter(settled))],[true,true]);
 assert.deepEqual(refreshDailyResources(pc,settled).talismanEsoterica,picks);
});
