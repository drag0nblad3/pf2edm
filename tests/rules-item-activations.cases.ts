import assert from 'node:assert/strict';
import {addInventoryItem} from '../src/lib/inventoryState';
import {carriedItemCheckpointIssue,changeOrdinaryHeldItem,expectedCarriedItems} from '../src/lib/combatCarriedItems';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {wornUseOptions} from '../src/lib/rules/integration/wornUses';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';

const scene={id:'e',name:'E',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[],pcSpawns:[{x:1,y:1}],terrainTiles:[]} as unknown as CombatEncounterData;
const wizard={...buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',9)),name:'Carrier'},bare={...wizard,inventory:(wizard.inventory??[]).map(i=>i.carryState==='held'?{...i,carryState:'stowed' as const}:i)} as CharacterSheet;
const own=(sheet:CharacterSheet,name:string,equipmentSourceId:string,carryState:'held'|'stowed'|'worn')=>{const r=addInventoryItem(sheet,{name,equipmentSourceId,carryState});assert.ok(r.ok,JSON.stringify(r).slice(0,200));return r.sheet;};
const fighter=(sheet:CharacterSheet)=>initializeCombatants([sheet],scene,[]).find(c=>c.side==='pc')!;

// A held item is used only in hand, and is drawn and stowed like any other,
// whether it gives a benefit or casts a spell.
for(const [name,id,offered] of [
 ['Swagger Stick','equipment:JMp26rF8pRdL6osi',(c:ReturnType<typeof fighter>)=>wornUseOptions(c).some(o=>o.name==='Swagger Stick')],
 ["Conductor's Instrument",'equipment:HdJY04mJaRhwIkDx',(c:ReturnType<typeof fighter>)=>buildCastOptions(c).some(o=>o.kind==='item'&&o.usable)],
] as const){
 const sheet=own(bare,name,id,'stowed'),stowed=fighter(sheet),item=stowed.carriedItems!.find(i=>i.name===name)!;
 assert.equal(offered(stowed),false,name+' stowed');
 const change=(c:typeof stowed,draw:boolean)=>{const r=changeOrdinaryHeldItem(c,item.id,draw);assert.ok(r,name);return {...c,...r};};
 const drawn=change({...stowed,heldWeaponHands:{},shieldHeld:false},true);
 assert.ok(offered(drawn),name+' drawn');
 assert.equal(carriedItemCheckpointIssue([drawn],expectedCarriedItems([sheet])),undefined,name+' survives a saved encounter');
 assert.ok(!offered(change(drawn,false)),name+' put away');
}
