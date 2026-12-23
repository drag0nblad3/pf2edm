import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant} from '../src/types/pf2e';
import {enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {addInventoryItem,computeInventorySummary,removeInventoryItem,setInventoryItemCarryState} from '../src/lib/inventoryState';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {carriedItemCheckpointIssue,expectedCarriedItems} from '../src/lib/combatCarriedItems';
import {buildCastOptions} from '../src/lib/spellcasting';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {recordCompletedTalismanAffix,talismanHosts} from '../src/lib/rules/integration/talismanAffix';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {itemSpellDC,itemSpellAttack} from '../src/lib/rules/integration/itemSpellStatistics';
import {spellheartResistances,withSpellheart} from '../src/lib/rules/effects/spellhearts';
import {activeWornItems,resolveWornItemModifier} from '../src/lib/rules/imports/wornItemModifiers';
import {wornEquipmentResistances} from '../src/lib/rules/integration/wornResistanceEquipment';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';

// Spellhearts: affixed like a talisman, but permanent. On armor they help its
// wearer, on a weapon they answer the spells cast by Activating them.
const arena={id:'heart',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0}]} as never;
const sheetOf=(className:string)=>({...buildCharacterSheetFromDraft({...createRecommendedDraft(className,9),name:'Bearer'} as Parameters<typeof buildCharacterSheetFromDraft>[0]),passiveItemBase:'pathbuilder-skill-perception-v1' as const,passiveSaveBase:'pathbuilder-resilient-v1' as const});
const add=(sheet:CharacterSheet,name:string)=>{const added=addInventoryItem(sheet,{name,equipmentSourceId:lookupEquipmentByName(name)!.id});assert.ok(added.ok,name+': '+('reason' in added?added.reason:''));return added.sheet;};
const owned=(sheet:CharacterSheet,name:string)=>computeInventorySummary(sheet).items.find(i=>i.name===name)!;
const cleric=add(sheetOf('Cleric'),'Repair Toolkit'),weapon=cleric.weapons[0],armor=owned(cleric,'Breastplate');
const affix=(sheet:CharacterSheet,name:string,host:string)=>{const with_=add(sheet,name),done=recordCompletedTalismanAffix(with_,owned(with_,name).id,host,600);assert.ok(done.ok,JSON.stringify(done));return done.sheet;};
const project=(sheet:CharacterSheet):Combatant=>({...initializeCombatants([sheet],arena,[]).find(c=>c.side==='pc')!,actionsRemaining:3,heroPoints:0,conditions:[]});
const foe={...enemy,x:1,y:0,currentHp:500,maxHp:500,ac:10,level:5,traits:['human','humanoid'],saves:{fortitude:8,reflex:8,will:8},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;

// Affixing takes ten minutes and a toolkit, and each item holds one.
{
 const sheet=add(cleric,'Grim Sandglass'),heart=owned(sheet,'Grim Sandglass');
 assert.deepEqual(talismanHosts(sheet,heart).map(h=>h.id),[armor.id,weapon.id]);
 assert.equal(recordCompletedTalismanAffix(sheet,heart.id,weapon.id,599).ok,false);
 const on=affix(cleric,'Grim Sandglass',weapon.id);
 assert.equal(owned(on,'Grim Sandglass').affixedToWeaponId,weapon.id);
 assert.equal(ensureCharacterInventory({...on,inventory:ensureCharacterInventory(on)}).find(i=>i.name==='Grim Sandglass')!.affixedToWeaponId,weapon.id,'the attachment is kept');
 assert.equal(setInventoryItemCarryState(on,owned(on,'Grim Sandglass').id,'held').ok,false);
 const two=add(on,'Flaming Star');
 assert.deepEqual(talismanHosts(two,owned(two,'Flaming Star')).map(h=>h.id),[armor.id],'one to a weapon');
 assert.equal(recordCompletedTalismanAffix(two,owned(two,'Flaming Star').id,weapon.id,600).ok,false);
 const off=recordCompletedTalismanAffix(on,owned(on,'Grim Sandglass').id,undefined,600);
 assert.ok(off.ok&&!owned(off.sheet,'Grim Sandglass').affixedToWeaponId);
 // A loose heart does nothing.
 assert.equal(buildCastOptions(project(sheet)).some(o=>o.activationItemId===heart.id),false);
}
// On a weapon: a cantrip at its caster's rank, then void damage on every Strike.
const g={...geometry,strike:{...geometry.strike,encounter:arena,turnOwnerId:''}};
const cast=(actor:Combatant,name:string,optionKey?:string)=>{
 const option=buildCastOptions(actor).find(o=>o.activationItemId&&o.spell.name===name&&(!optionKey||o.key===optionKey))!;
 assert.ok(option?.usable,name+' can be cast');
 const snapshot=initialCombatantSnapshot([actor,foe]);
 const run=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('heart:'+name,{actorId:actor.id,optionKey:option.key,rank:option.defaultRank!,actionCost:2},foe.id),0,{...g.strike,turnOwnerId:actor.id},{next:()=>.5});
 assert.equal(run.status,'completed',JSON.stringify('issues' in run?run.issues:run.status));
 return {option,actor:run.snapshot.state.find(c=>c.id===actor.id)!,foe:run.snapshot.state.find(c=>c.id===foe.id)!};
};
{
 const sheet=affix(cleric,'Grim Sandglass',weapon.id),actor=project(sheet),{option,actor:after,foe:hurt}=cast(actor,'Void Warp');
 assert.equal(option.defaultRank,5);
 assert.equal(actor.actionsRemaining-after.actionsRemaining,2);
 assert.ok(hurt.currentHp<foe.currentHp);
 const marker=after.conditions.find(c=>c.name==='Spellheart')!;
 assert.deepEqual([marker.weaponId,marker.durationRounds,marker.expiresAt],[weapon.id,2,'end']);
 // The benefit is the entry's: 1d4 void on this weapon, and on no other.
 const live=after.weapons.find(w=>w.id===weapon.id)!;
 assert.deepEqual(withSpellheart(after,live).damageComponents?.at(-1),{formula:'1d4',type:'void'});
 assert.equal(withSpellheart(after,{...live,id:'other'}).damageComponents,undefined);
 const hit=(a:Combatant)=>{const run=dispatchCombatAction(initialCombatantSnapshot([{...a,actionsRemaining:3},foe]),strikeRequest('strike',a.id,foe.id,weapon.id),0,{...g,strike:{...g.strike,turnOwnerId:a.id}},{next:()=>.6});assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route.route==='resolver'&&'issues' in run.route.result?run.route.result.issues:run.route.route));return foe.currentHp-run.snapshot.state.find(c=>c.id===foe.id)!.currentHp;};
 assert.equal(hit(after)-hit(actor),6,'a critical Strike deals the void die twice as well');
 // Until the end of the next turn.
 const next=tickConditionDurations([after],[after.id],'end').combatants[0];
 assert.ok(next.conditions.some(c=>c.name==='Spellheart'));
 assert.ok(!tickConditionDurations([next],[next.id],'end').combatants[0].conditions.some(c=>c.name==='Spellheart'));
 // Casting again starts it over; it never adds up.
 assert.equal(cast({...after,actionsRemaining:3},'Void Warp').actor.conditions.filter(c=>c.name==='Spellheart').length,1);
 // A marker without its heart grants nothing.
 assert.equal(withSpellheart({...after,carriedItems:[]},live).damageComponents,undefined);
 // Only while the weapon is wielded, and only for a spellcaster.
 assert.equal(buildCastOptions({...actor,heldWeaponHands:{}}).some(o=>o.activationItemId&&o.spell.name==='Void Warp'&&o.usable),false);
 assert.equal(buildCastOptions({...actor,spellcasters:[]}).some(o=>o.activationItemId&&o.spell.name==='Void Warp'),false);
 // The caster's own DC counts for a cantrip when it is higher.
 const spell=option.spell,own=actor.spellcasters![0].spellDC,low={...actor,spellcasters:actor.spellcasters!.map(s=>({...s,spellDC:10,attackBonus:0}))};
 assert.equal(itemSpellDC(spell,actor,true),Math.max(own,itemSpellDC(spell,low,true)!));
 assert.ok(itemSpellDC(spell,low,true)!>10,'the item states its own');
 assert.equal(itemSpellDC({...spell,isCantrip:false},{...actor,spellcasters:actor.spellcasters!.map(s=>({...s,spellDC:60}))},true),itemSpellDC(spell,low,true),'a ranked spell uses the item\'s');
 // Saved encounters must match the sheet's own attachment.
 assert.equal(carriedItemCheckpointIssue([actor],expectedCarriedItems([sheet])),undefined);
 assert.match(carriedItemCheckpointIssue([actor],expectedCarriedItems([cleric]))!,/ownership/);
}
{
 const actor=project(affix(cleric,'Flaming Star',weapon.id)),option=buildCastOptions(actor).find(o=>o.activationItemId&&o.spell.name==='Ignition')!;
 const stated=itemSpellAttack(option.spell,{...actor,spellcasters:actor.spellcasters!.map(s=>({...s,attackBonus:0}))})!.attackBonus;
 assert.ok(stated>0);
 assert.equal(itemSpellAttack(option.spell,{...actor,spellcasters:actor.spellcasters!.map(s=>({...s,attackBonus:stated+3}))})!.attackBonus,stated+3);
}
// On armor: constant bonuses and resistances of the wearer, never those of a weapon.
{
 const worn=affix(cleric,'Sanguine Fang (Major)',armor.id),actor=project(worn);
 assert.deepEqual(wornEquipmentResistances(actor),[{type:'bleed',value:10}]);
 assert.deepEqual(wornEquipmentResistances(project(affix(cleric,'Sanguine Fang (Major)',weapon.id))),[]);
 assert.equal(resolveWornItemModifier(affix(cleric,'Five-Feather Wreath (Major)',armor.id),'acrobatics',0).total,2);
 assert.equal(resolveWornItemModifier(affix(cleric,'Five-Feather Wreath (Major)',weapon.id),'acrobatics',0).total,0);
 const hide=add(removeInventoryItem(cleric,armor.id),'Hide Armor'),feather=add(hide,'Five-Feather Wreath');
 assert.deepEqual(talismanHosts(feather,owned(feather,'Five-Feather Wreath')).map(h=>h.id),[weapon.id],'it needs metal armor');
 const star=affix(cleric,'Flaming Star (Major)',armor.id);
 assert.ok(wornEquipmentResistances(project(star)).some(r=>r.type==='fire'));
 assert.equal(activeWornItems(affix(cleric,'Flaming Star (Major)',weapon.id)).active.some(i=>i.name==='Flaming Star (Major)'),false);
}
// Deathbane Crescent: a vitality spell guards against the undead for a turn.
{
 const actor=project(affix(cleric,'Deathbane Crescent (Major)',armor.id)),heart=actor.carriedItems!.find(i=>i.affixedToArmor)!;
 const guarded={...actor,conditions:[{name:'Spellheart' as const,sourceId:heart.affixedSourceId,applicationId:heart.id,durationRounds:2,expiresAt:'end' as const,expiresOnId:actor.id}]};
 const zombie={...foe,traits:['undead']};
 assert.deepEqual(spellheartResistances(guarded,zombie,undefined,true),[{type:'all',value:10}]);
 assert.deepEqual(spellheartResistances(guarded,foe,undefined,true),[]);
 const loss=(target:Combatant,source:Combatant)=>target.currentHp-applyCombatDamage([target,source],{targetId:target.id,rawDamage:25,damageType:'cold',extra:{attackerId:source.id}},source.id,()=>1).state[0].currentHp;
 assert.equal(loss(guarded,foe)-loss(guarded,zombie),10);
 assert.equal(loss(actor,zombie),loss(actor,foe));
 // Ghostcaller's Planchette: physical damage, except from ghost touch.
 const planchette=project(affix(cleric,"Ghostcaller's Planchette",armor.id)),link=planchette.carriedItems!.find(i=>i.affixedToArmor)!;
 const veiled={...planchette,conditions:[{name:'Spellheart' as const,sourceId:link.affixedSourceId,applicationId:link.id,durationRounds:1,expiresAt:'start' as const,expiresOnId:planchette.id}]};
 assert.deepEqual(spellheartResistances(veiled,foe,{ghostTouch:false},true),[{type:'physical',value:5}]);
 assert.deepEqual(spellheartResistances(veiled,foe,{ghostTouch:true},true),[]);
 assert.deepEqual(spellheartResistances(veiled,{...foe,traits:['Incorporeal']},undefined,true),[]);
}
console.log('Spellhearts: affixing, casting, Strikes, resistances and limits passed');
