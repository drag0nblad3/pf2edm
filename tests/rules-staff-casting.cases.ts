import assert from 'node:assert/strict';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import type {SpellcasterProfile} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem} from '../src/lib/inventoryState';
import {changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {maneuverDefenseDC,resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import {wieldedHealSpellBonus,wieldedResistances} from '../src/lib/rules/imports/wieldedItems';
import {weaponGripTraits} from '../src/lib/playerEquipmentRules';
import {ownedStaves} from '../src/lib/dailyResources';
import {searchEquipment} from '../src/lib/equipmentCompendium';
import {lookupStaff} from '../src/lib/pf2eRulesCompendium';
const itemEntriesNamed=(trait:string)=>searchEquipment().filter(e=>e.t.includes(trait)&&lookupStaff(e.n)?.coda);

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

// An acquired staff is a weapon the character draws, wields and stows.
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',4),name:'Staff bearer'});
const arena={id:'staff-arena',gridWidth:10,gridHeight:10,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0}]} as never;
function bearer(name:string,equipmentSourceId:string,base=sheet,hands=1){
 const added=addInventoryItem(base,{name,equipmentSourceId,carryState:'stowed'});
 assert.ok(added.ok);
 const pc={...added.sheet,daily:{...added.sheet.daily,staff:{name,charges:2,maxCharges:2}}},at=initializeCombatants([pc],arena,[]).find(c=>c.side==='pc')!;
 const stowed={...at,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,spellcasters:[repertoire]};
 const weapon=at.weapons.find(w=>w.equipmentSourceId===equipmentSourceId),carried=at.carriedItems?.find(i=>i.staffSourceId===equipmentSourceId);
 const draw=carried&&changeOrdinaryHeldItem(stowed,carried.id,true);
 return {pc,stowed,weapon,carried,wielding:weapon?{...stowed,heldWeaponHands:{[weapon.id]:hands},freeHands:2-hands}:{...stowed,...draw}};
}
const cast=(c:Parameters<typeof buildCastOptions>[0],spell:string)=>buildCastOptions(c).find(o=>o.kind==='staff'&&o.spell.name===spell);
const air=bearer('Staff of Air',staffLink.staffSourceId);
assert.ok(air.weapon&&!air.carried);
assert.equal(air.weapon.damageDie,4);
assert.ok(weaponGripTraits(air.weapon).twoHand,JSON.stringify(air.weapon.traits));
assert.equal(cast(air.stowed,'Gust of Wind')!.usable,false);
assert.equal(cast(air.wielding,'Gust of Wind')!.usable,true);

// What a staff gives lasts only while it is wielded.
const plain=bearer('Staff of Air',staffLink.staffSourceId).wielding;
const water=bearer('Staff of Water','equipment:frCSW1zLFYiYpjdR');
assert.deepEqual(wieldedResistances(water.wielding),[{type:'fire',value:2}]);
assert.deepEqual(wieldedResistances(water.stowed),[]);
const birch=bearer('Birchstaff','equipment:4oOmIQQTJW88JfU3');
for(const action of ['shove','trip','reposition'] as const)assert.equal(maneuverDefenseDC(birch.wielding,'fortitude',action)-maneuverDefenseDC(birch.stowed,'fortitude',action),2,action);
assert.equal(maneuverDefenseDC(birch.wielding,'fortitude','disarm'),maneuverDefenseDC(birch.stowed,'fortitude','disarm'));
assert.equal(resolveEffectSave(birch.wielding,'fortitude',[]).total,resolveEffectSave(birch.stowed,'fortitude',[]).total);
const earth=bearer('Staff of Earth','equipment:pX3rpVDBLqClcL9M');
assert.equal(maneuverDefenseDC(earth.wielding,'fortitude','shove')-maneuverDefenseDC(earth.stowed,'fortitude','shove'),1);
const save=(c:typeof earth.wielding,context?:{inflictsProne?:boolean;forcedMovement?:boolean})=>resolveEffectSave(c,'fortitude',[],[],undefined,undefined,undefined,undefined,context).total;
assert.equal(save(earth.wielding,{inflictsProne:true})-save(earth.stowed,{inflictsProne:true}),1);
assert.equal(save(earth.wielding),save(earth.stowed));
const poisoner=bearer("Poisoner's Staff",'equipment:SeZfwtBYwmxKrphR');
assert.equal(persistentRecoveryDC(poisoner.wielding,'poison'),13);
assert.equal(persistentRecoveryDC(poisoner.wielding,'fire'),15);
assert.equal(persistentRecoveryDC(poisoner.stowed,'poison'),15);
const healing=bearer('Staff of Healing','equipment:3OkOKxCee9WruGU5');
for(const kind of ['prepared','spontaneous','staff'] as const)assert.equal(wieldedHealSpellBonus(healing.wielding,kind),1,kind);
for(const kind of ['scroll','wand','innate','focus'] as const)assert.equal(wieldedHealSpellBonus(healing.wielding,kind),0,kind);
assert.equal(wieldedHealSpellBonus({...healing.wielding,daily:{staff:{name:'Staff of Air',charges:2,maxCharges:2}}},'staff'),0);
assert.equal(wieldedHealSpellBonus(healing.stowed,'staff'),0);
assert.deepEqual(wieldedResistances(plain),[]);
console.log('Staff bonuses: resistance, maneuver defense, saves, recovery and Heal, only while wielded.');

// Only a bard prepares a coda instrument, which needs both hands and is never a weapon.
const harp=itemEntriesNamed('coda');
assert.ok(harp.length>=18);
const bard=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',4),name:'Harpist'}),coda=bearer(harp[0].n,harp[0].id,bard);
assert.ok(coda.carried&&!coda.weapon);
assert.equal(coda.carried.hands,2);
const played=(c:Parameters<typeof buildCastOptions>[0])=>buildCastOptions(c).filter(o=>o.kind==='staff');
const occult={spellcasters:[{...repertoire,tradition:'occult' as const}]};
assert.ok(played({...coda.wielding,...occult}).some(o=>o.usable));
assert.ok(!played({...coda.stowed,...occult}).some(o=>o.usable));
assert.equal(played({...coda.wielding,...occult,className:'Wizard'}).length,0);
assert.ok(ownedStaves(coda.pc).some(s=>s.n===harp[0].n));
assert.ok(!ownedStaves({...coda.pc,className:'Wizard'}).some(s=>s.n===harp[0].n));
console.log('Coda instruments: bards only, held in two hands.');
