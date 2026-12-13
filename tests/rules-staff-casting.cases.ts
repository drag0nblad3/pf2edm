import assert from 'node:assert/strict';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import type {SpellcasterProfile} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem} from '../src/lib/inventoryState';
import {ordinaryCombatItems,changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';

const repertoire:SpellcasterProfile={name:'Staff caster',tradition:'arcane',castingType:'spontaneous',ability:'cha',attackBonus:7,spellDC:17,slotsMax:{1:1,2:1},slotsUsed:{},spells:[]};
// Staff of Air (level 3): normal spell list access, rank and charges.
const staffLink={id:'air-staff',name:'Staff of Air',hands:1 as const,drawAllowed:true,staffSourceId:'equipment:8TEundYBdonchDj1'};
const staffActor={id:'staff-user',level:3,heldWeaponHands:{},heldItemHands:{[staffLink.id]:1},carriedItems:[staffLink],spellcasters:[
 {...repertoire,tradition:'divine' as const,spellDC:21,spells:[]},
 {...repertoire,tradition:'primal' as const,spellDC:17,spells:[]}
],daily:{staff:{name:'Staff of Air',charges:2,maxCharges:2}}};
const staffOptions=buildCastOptions(staffActor).filter(o=>o.kind==='staff');
const staffGust=staffOptions.find(o=>o.spell.name==='Gust of Wind')!;
const staffGale=staffOptions.find(o=>o.spell.name==='Gale Blast')!;
assert.ok(staffGust && staffGale);
assert.equal(staffGust.casterIndex,1);
assert.equal(staffGale.casterIndex,1);
const gustPlan=planCastResources(staffActor,{actorId:staffActor.id,optionKey:staffGust.key,rank:1});
assert.ok(gustPlan.ok);
if(gustPlan.ok)assert.equal(gustPlan.resources.daily?.staff?.charges,1);
const galePlan=planCastResources(staffActor,{actorId:staffActor.id,optionKey:staffGale.key,rank:staffGale.spell.rank});
assert.ok(galePlan.ok);
if(galePlan.ok)assert.equal(galePlan.resources.daily,undefined);
assert.ok(!buildCastOptions({...staffActor,spellcasters:[staffActor.spellcasters[0]]}).some(o=>o.kind==='staff'&&o.spell.name==='Gust of Wind'));
assert.ok(!buildCastOptions({...staffActor,spellcasters:[]}).some(o=>o.kind==='staff'));
assert.ok(!buildCastOptions({...staffActor,spellcasters:[{...staffActor.spellcasters[1],slotsMax:{}}]}).some(o=>o.kind==='staff'&&o.spell.name==='Gust of Wind'));
assert.equal(planCastResources({...staffActor,daily:{staff:{name:'Staff of Air',charges:0,maxCharges:2}}},{actorId:staffActor.id,optionKey:staffGust.key,rank:1}).ok,false);
console.log('Staff of Air: eligible tradition, caster selection, rank and charge expenditure.');

const selection={actorId:staffActor.id,optionKey:staffGust.key,rank:1};
assert.equal(planCastResources({...staffActor,heldItemHands:{}},selection).ok,false);
assert.equal(planCastResources({...staffActor,carriedItems:[]},selection).ok,false);
assert.equal(planCastResources({...staffActor,carriedItems:[staffLink,{...staffLink,id:'duplicate'}]},selection).ok,false);
assert.equal(planCastResources({...staffActor,carriedItems:[{...staffLink,staffSourceId:'equipment:opfpl1JmKgrfds9P'}]},selection).ok,false);

// Acquired staves that have no native Strike profile must still be drawable.
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',3),name:'Staff bearer'});
const added=addInventoryItem(sheet,{name:'Staff of Air',equipmentSourceId:staffLink.staffSourceId,carryState:'stowed'});
assert.ok(added.ok);
const owned=ordinaryCombatItems(added.sheet).find(i=>i.staffSourceId===staffLink.staffSourceId)!;
assert.ok(owned?.drawAllowed);
const arena={id:'staff-arena',gridWidth:10,gridHeight:10,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0}]} as never;
const actor=initializeCombatants([{...added.sheet,daily:{...added.sheet.daily,staff:{name:'Staff of Air',charges:2,maxCharges:2}}}],arena,[]).find(c=>c.side==='pc')!;
const ready={...actor,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,spellcasters:[repertoire]};
const before=buildCastOptions(ready).find(o=>o.kind==='staff'&&o.spell.name==='Gust of Wind')!;
assert.equal(before.usable,false);
const draw=changeOrdinaryHeldItem(ready,owned.id,true);assert.ok(draw);
const held={...ready,...draw};
assert.equal(buildCastOptions(held).find(o=>o.key===before.key)?.usable,true);
const stow=changeOrdinaryHeldItem(held,owned.id,false);assert.ok(stow);
assert.equal(buildCastOptions({...held,...stow}).find(o=>o.key===before.key)?.usable,false);
console.log('Staff ownership: acquired, drawn, stowed, missing and ambiguous copies.');
