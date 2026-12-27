import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {computeInventorySummary,setInventoryItemInvested} from '../src/lib/inventoryState';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {carriedIlluminationLights} from '../src/lib/rules/integration/illumination';
import {effectiveSpellRank} from '../src/lib/rules/integration/spellChecks';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {PUBLISHED_WAYFINDER_ID} from '../src/lib/compendium/authoredEquipmentIdentity';

// Wayfinder (GM Core): Activate—Light ◆ (concentrate); the wayfinder is
// targeted by a 1st-rank light spell. The campaign's Wayfinder is this item.
const arena={id:'wayfinder-arena',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'dark',pcSpawns:[{x:0,y:0},{x:1,y:0}]} as never;
const campaign=createInitialCampaignState();
const ezren=campaign.roster.find(p=>p.id==='iconic-ezren')!;
assert.equal(ezren.equipmentSourceIds?.Wayfinder,PUBLISHED_WAYFINDER_ID);
const wayfinder=computeInventorySummary(ezren).items.find(i=>i.name==='Wayfinder')!;
assert.equal(wayfinder.invested,false);
const project=(sheet:typeof ezren)=>initializeCombatants([sheet],arena,[]).find(c=>c.side==='pc')!;
// Not invested: no activation.
assert.equal(buildCastOptions(project(ezren)).some(o=>o.kind==='item'),false);
const invested=setInventoryItemInvested(ezren,wayfinder.id,true);
assert.ok(invested.ok);
const actor={...project(invested.sheet),actionsRemaining:3,conditions:[]} as Combatant;
const option=buildCastOptions(actor).find(o=>o.kind==='item')!;
assert.equal(option.key,'item:'+wayfinder.id);
assert.equal(option.spell.name,'Light');assert.equal(option.spell.actions,1);
// The activation fixes the rank; it does not heighten with the bearer.
assert.equal(effectiveSpellRank(option.spell,1),1);assert.equal(effectiveSpellRank(option.spell,9),1);
const ally={...actor,id:'wayfinder-ally',name:'Ally',x:1,y:0,sourceCharacterId:undefined,carriedItems:[],spellcasters:[]} as Combatant;
const g:StrikeGeometry={encounter:arena,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
const snapshot=initialCombatantSnapshot([actor,ally]);
const selection={actorId:actor.id,optionKey:option.key,rank:1,actionCost:1 as const};
// Only the bearer is targeted, never another creature.
assert.equal(previewCompiledEffectSpell(snapshot,compiledEffectSpellRequest('wayfinder:ally',selection,ally.id),g).allowed,false);
// Two actions is not this activation's cost.
assert.equal(previewCompiledEffectSpell(snapshot,compiledEffectSpellRequest('wayfinder:two',{...selection,actionCost:2},actor.id),g).allowed,false);
const result=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('wayfinder:light',selection,actor.id),snapshot.revision,g,{next:()=>.5});
assert.equal(result.status,'completed',JSON.stringify(result));
const after=result.snapshot.state.find(c=>c.id===actor.id)!;
assert.equal(after.actionsRemaining,2);
const lights=carriedIlluminationLights(result.snapshot.state);
assert.equal(lights.length,1);assert.equal(lights[0].attachedToCombatantId,actor.id);assert.equal(lights[0].brightRadiusFt,20);assert.equal(lights[0].magical,true);
// Reactivating replaces the same item's light instead of adding another.
const again=executeCompiledEffectSpell(result.snapshot,compiledEffectSpellRequest('wayfinder:again',selection,actor.id),result.snapshot.revision,g,{next:()=>.5});
assert.equal(again.status,'completed');
assert.equal(carriedIlluminationLights(again.snapshot.state).length,1);
console.log('Wayfinder Light activation: investment required, bearer only, fixed rank, one action, replacement passed');

import {addInventoryItem,setInventoryItemCarryState,setAeonStoneSocket} from '../src/lib/inventoryState';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {ordinaryCarrySettlement,applyOrdinaryCarrySettlement,carriedItemCheckpointIssue,expectedCarriedItems} from '../src/lib/combatCarriedItems';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellProfile';
// Level 3 Pendant of the Occult: ordinary occult innate Guidance, not a
// bearer-only, fixed-rank activation and not a spell slot.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),name:'Pendant wearer'});
 const added=addInventoryItem(sheet,{name:'Pendant of the Occult',equipmentSourceId:'equipment:zPhqmCvWyHO8i9ws',carryState:'worn'});
 assert.ok(added.ok);
 const item=computeInventorySummary(added.sheet).items.find(i=>i.equipmentSourceId==='equipment:zPhqmCvWyHO8i9ws')!;
 const projectPendant=(pc:typeof sheet)=>initializeCombatants([pc],arena,[]).find(c=>c.side==='pc')!;
 assert.equal(buildCastOptions(projectPendant(added.sheet)).some(o=>o.activationItemId===item.id),false);
 const invested=setInventoryItemInvested(added.sheet,item.id,true);assert.ok(invested.ok);
 const wearer={...projectPendant(invested.sheet),actionsRemaining:3,conditions:[]} as Combatant;
 const option=buildCastOptions(wearer).find(o=>o.activationItemId===item.id)!;
 assert.equal(option.spell.name,'Guidance');assert.equal(option.spell.tradition,'occult');
 assert.equal(option.spell.itemActivation?.mode,'innate-cantrip');assert.equal(option.defaultRank,2);
 assert.equal(buildCastOptions({...wearer,level:7}).find(o=>o.activationItemId===item.id)?.defaultRank,4);
 assert.equal(option.remaining,Infinity);assert.ok(primitiveSpellRow(option.spell,wearer,1));
 assert.equal(primitiveSpellRow({...option.spell,itemActivation:{...option.spell.itemActivation!,rank:1}},wearer,1),undefined);
 const ally={...wearer,id:'pendant-ally',name:'Ally',x:1,y:0,sourceCharacterId:undefined,carriedItems:[],spellcasters:[],conditions:[]} as Combatant;
 const foe={...ally,id:'pendant-foe',side:'enemy' as const,x:2};
 const geometry:StrikeGeometry={...g,encounter:{...g.encounter,ambientLight:'bright'},turnOwnerId:wearer.id};
 const snapshot=initialCombatantSnapshot([wearer,ally,foe]);
 const select={actorId:wearer.id,optionKey:option.key,rank:option.defaultRank!,actionCost:1 as const};
 assert.equal(previewCompiledEffectSpell(snapshot,compiledEffectSpellRequest('pendant:foe',select,foe.id),geometry).allowed,false);
 assert.equal(previewCompiledEffectSpell(snapshot,compiledEffectSpellRequest('pendant:rank',{...select,rank:1},ally.id),geometry).allowed,false);
 const result=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('pendant:guidance',select,ally.id),snapshot.revision,geometry,{next:()=>.5});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===ally.id)!;
 assert.ok(after.conditions.some(c=>c.name==='Guidance'&&c.expiresOnId===wearer.id));
 assert.ok(after.conditions.some(c=>c.name==='Guidance Immunity'));
 const spent=result.snapshot.state.find(c=>c.id===wearer.id)!;
 assert.equal(spent.actionsRemaining,2);assert.deepEqual(spent.spellcasters,wearer.spellcasters);
 assert.equal(previewCompiledEffectSpell(result.snapshot,compiledEffectSpellRequest('pendant:repeat',select,ally.id),geometry).allowed,false);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
 assert.equal(buildCastOptions(projectPendant(stowed.sheet)).some(o=>o.activationItemId===item.id),false);
 // A worn source link is read-only, never a held item or carry settlement.
 assert.equal(ordinaryCarrySettlement(wearer)?.some(c=>c.itemId===item.id),false);
 const forged={...wearer,heldItemHands:{...wearer.heldItemHands,[item.id]:1}};
 assert.ok(carriedItemCheckpointIssue([forged],expectedCarriedItems([invested.sheet])));
 const settled=applyOrdinaryCarrySettlement(invested.sheet,[{itemId:item.id,held:true,hands:1}]);
 assert.equal(settled,invested.sheet);
}
console.log('Pendant of the Occult: invested source grants heightened Guidance through the ordinary native cast, with ally eligibility and immunity');


// Socket authority, not ordinary wear, admits a resonant spell.
for(const [name,sourceId,spellName,cost] of [
 ['Aeon Stone (Preserving)','equipment:xwX93cp1GiTwgtBj','Stabilize',2],
 ['Aeon Stone (Smoothing)','equipment:3obTVPkQ5mGwXJat','Guidance',1],
] as const){
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',7),name:'Resonant wearer'});
 const stoneAdded=addInventoryItem(pc,{name,equipmentSourceId:sourceId,carryState:'worn'});assert.ok(stoneAdded.ok);
 const hostAdded=addInventoryItem(stoneAdded.sheet,{name:'Wayfinder',equipmentSourceId:PUBLISHED_WAYFINDER_ID,carryState:'worn'});assert.ok(hostAdded.ok);
 const inventory=computeInventorySummary(hostAdded.sheet).items;
 const stone=inventory.find(i=>i.equipmentSourceId===sourceId)!;
 const host=inventory.find(i=>i.equipmentSourceId===PUBLISHED_WAYFINDER_ID)!;
 const findOption=(sheet:typeof pc)=>buildCastOptions(initializeCombatants([sheet],arena,[]).find(c=>c.side==='pc')!).find(o=>o.activationItemId===stone.id);
 const ordinary=setInventoryItemInvested(hostAdded.sheet,stone.id,true);assert.ok(ordinary.ok);
 assert.equal(findOption(ordinary.sheet),undefined);
 const socketed=setAeonStoneSocket(hostAdded.sheet,stone.id,host.id);assert.ok(socketed.ok);
 assert.equal(findOption(socketed.sheet),undefined);
 const invested=setInventoryItemInvested(socketed.sheet,host.id,true);assert.ok(invested.ok);
 const option=findOption(invested.sheet)!;
 assert.equal(option.spell.name,spellName);assert.equal(option.spell.actions,cost);assert.equal(option.defaultRank,4);
 const wearer=initializeCombatants([invested.sheet],arena,[]).find(c=>c.side==='pc')!;
 assert.ok(primitiveSpellRow(option.spell,wearer,cost));
 const uninvested=setInventoryItemInvested(invested.sheet,host.id,false);assert.ok(uninvested.ok);
 assert.equal(findOption(uninvested.sheet),undefined);
}

{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',9),name:'Greater pendant wearer'});
 const added=addInventoryItem(pc,{name:'Pendant of the Occult (Greater)',equipmentSourceId:'equipment:1bvH8zFQvDYky9tr',carryState:'worn'});assert.ok(added.ok);
 const item=computeInventorySummary(added.sheet).items.find(i=>i.equipmentSourceId==='equipment:1bvH8zFQvDYky9tr')!;
 const invested=setInventoryItemInvested(added.sheet,item.id,true);assert.ok(invested.ok);
 const wearer=initializeCombatants([invested.sheet],arena,[]).find(c=>c.side==='pc')!;
 const option=buildCastOptions(wearer).find(o=>o.activationItemId===item.id)!;
 assert.equal(option.spell.name,'Guidance');assert.equal(option.defaultRank,5);
 assert.ok(primitiveSpellRow(option.spell,wearer,1));
}

// A fixed hostile item activation uses its printed DC and one physical daily use.
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),name:'Mask wearer'});
 const added=addInventoryItem(pc,{name:'Demon Mask',equipmentSourceId:'equipment:2gYZiUw9yjtb0yJY',carryState:'worn'});assert.ok(added.ok);
 const item=computeInventorySummary(added.sheet).items.find(i=>i.equipmentSourceId==='equipment:2gYZiUw9yjtb0yJY')!;
 assert.equal(buildCastOptions(project(added.sheet)).some(o=>o.activationItemId===item.id),false);
 const invested=setInventoryItemInvested(added.sheet,item.id,true);assert.ok(invested.ok);
 const wearer={...project(invested.sheet),actionsRemaining:3,conditions:[]};
 const enemy={...wearer,id:'mask-target',side:'enemy' as const,x:1,y:0,conditions:[],saves:{fortitude:0,reflex:0,will:0},traits:[],carriedItems:[],feats:[],reactionAvailable:false};
 const option=buildCastOptions(wearer).find(o=>o.activationItemId===item.id)!;
 assert.equal(option.remaining,1);
 assert.equal(option.spell.name,'Fear');
 const geometry={...g,encounter:{...g.encounter,ambientLight:'bright' as const},turnOwnerId:wearer.id};
 const snapshot=initialCombatantSnapshot([wearer,enemy]);
 const selection={actorId:wearer.id,optionKey:option.key,rank:1,actionCost:2 as const};
 assert.equal(previewCompiledEffectSpell(snapshot,compiledEffectSpellRequest('mask:self',selection,wearer.id),geometry).allowed,false);
 const result=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('mask:fear',selection,enemy.id),snapshot.revision,geometry,{next:()=>.45});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status==='completed'){
 const after=result.snapshot.state.find(c=>c.id===wearer.id)!;
 assert.equal(after.actionsRemaining,1);
 assert.equal(buildCastOptions(after).find(o=>o.key===option.key)?.usable,false);
 assert.ok(result.snapshot.state.find(c=>c.id===enemy.id)!.conditions.some(c=>c.name==='Frightened'&&c.value!>=2));
 }
}

import {authoredUtilitySpellOptions} from '../src/lib/rules/exploration/utilitySpellAccess';
import {itemActivationDC} from '../src/lib/rules/spellcasting/itemSpellActivation';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
for(const [name,id,spell,rank,daily] of [
 ["Charlatan's Gloves",'equipment:LKdgj4UVmOvUwkZu','Telekinetic Hand',2,false],
 ["Ventriloquist's Ring",'equipment:1r6StS0irdvi5JHY','Ventriloquism',1,true],
] as const){
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),name});
 const added=addInventoryItem(pc,{name,equipmentSourceId:id,carryState:'worn'});assert.ok(added.ok);
 const item=computeInventorySummary(added.sheet).items.find(i=>i.name===name)!;
 const spec={names:[spell],minRank:1,minutes:1};
 assert.equal(authoredUtilitySpellOptions(added.sheet,spec).length,0);
 const invested=setInventoryItemInvested(added.sheet,item.id,true);assert.ok(invested.ok);
 const choice=authoredUtilitySpellOptions(invested.sheet,spec)[0];
 assert.ok(choice,name);assert.equal(choice.rank,rank);
 assert.equal(choice.option.spell.name,spell);
 const plan=planCastResources(invested.sheet,{actorId:invested.sheet.id,optionKey:choice.option.key,rank});
 assert.ok(plan.ok);
 assert.equal(plan.resources.daily?.innateUsed?.[choice.option.key],daily?1:undefined);
 assert.equal(authoredUtilitySpellOptions({...invested.sheet,...plan.resources},spec).length,daily?0:1);
 assert.ok(!buildCastOptions(project(invested.sheet)).some(o=>o.spell.name===spell),'utility-only source must not offer a native combat action');
 const stowed={...invested.sheet,inventory:invested.sheet.inventory?.map(i=>i.id===item.id?{...i,carryState:'stowed' as const}:i)};
 assert.equal(authoredUtilitySpellOptions(stowed,spec).length,0);
}

// Passive worn emitters use the same live-position illumination owner as
// magical spell light, without occupying a hand.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),name:'Shining wearer'});
 const added=addInventoryItem(sheet,{name:'Shining Symbol',equipmentSourceId:'equipment:YVtXlsEWb3NIkDyy',carryState:'worn'});assert.ok(added.ok);
 const item=computeInventorySummary(added.sheet).items.find(i=>i.name==='Shining Symbol')!;
 assert.equal(carriedIlluminationLights([project(added.sheet)]).length,0);
 const invested=setInventoryItemInvested(added.sheet,item.id,true);assert.ok(invested.ok);
 const actor=project(invested.sheet);
 const light=carriedIlluminationLights([{...actor,x:4,y:5}])[0];
 assert.ok(light);assert.equal(light.brightRadiusFt,0);assert.equal(light.dimRadiusFt,20);
 assert.deepEqual([light.x,light.y],[4,5]);assert.equal(light.attachedToCombatantId,actor.id);
}
// Held or worn items that cast one spell a day use its ordinary cast, at the printed DC and rank.
for(const [name,id,spell,held,dc] of [
 ["Marshal's Baton",'equipment:jBj8aKoQlS8ZCjXi','Command',true,18],
] as const){
 const added=addInventoryItem(buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),name}),{name,equipmentSourceId:id,carryState:held?'stowed':'worn'});assert.ok(added.ok);
 const base=project(added.sheet),link=base.carriedItems!.find(l=>computeInventorySummary(added.sheet).items.some(i=>i.id===l.id&&i.equipmentSourceId===id))!;
 assert.ok(link,name);
 assert.equal(buildCastOptions({...base,heldItemHands:{}}).some(o=>o.activationItemId===link.id&&o.usable),false,name+' works only in hand');
 const user={...base,x:0,y:0,actionsRemaining:3,conditions:[],heldWeaponHands:{},shieldHeld:false,freeHands:1,heldItemHands:{[link.id]:1}} as Combatant;
 const option=buildCastOptions(user).find(o=>o.activationItemId===link.id);
 assert.ok(option?.usable,name);
 assert.equal(option.spell.name,spell);assert.equal(option.remaining,1);
 if(dc)assert.equal(itemActivationDC(option.spell.itemActivation!),dc);
 assert.equal(planCastResources(user,{actorId:user.id,optionKey:option.key,rank:option.defaultRank!}).ok,true,name);
 assert.ok(primitiveSpellRow(option.spell,user,2),name);
}
console.log('Item spells: in hand only, one use a day, printed DC');
