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
const g={encounter:arena,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id} as never;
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
