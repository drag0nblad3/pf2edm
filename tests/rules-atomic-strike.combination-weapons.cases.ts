import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {acquiredMundaneWeapon,withCombinationForm} from '../src/lib/inventoryWeapon';
import {resolveEquipmentReference,searchEquipment} from '../src/lib/equipmentCompendium';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {initiativeActionEntry,initiativeActionsFor} from '../src/lib/rules/integration/initiativeFreeActions';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction,strikeRequest,equipmentRequest,touchAndGoRequest} from '../src/lib/rules/integration/basicCombatActions';
import {switchWeaponForm} from '../src/lib/rules/traits/combinationWeapons';
import {enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {SWITCH_FORM} from '../src/lib/rules/combat/loadedShot';
import type {CharacterSheet,CombatEncounterData,Combatant} from '../src/types/pf2e';

// A Triggerbrand gunslinger with a bought Triggerbrand (the weapon).
const base=createRecommendedDraft('Gunslinger',1);
const sheet=buildCharacterSheetFromDraft({...base,taggedClassChoices:base.taggedClassChoices?.map(c=>c.flag==='way'?{...c,value:'Way of the Triggerbrand'}:c)});
const record=resolveEquipmentReference('equipment:RytXxlJJ7dib8seN',[],'weapon')!;
const gun=acquiredMundaneWeapon(sheet,record,'Triggerbrand','wpn-inv-1')!;
assert.ok(gun,'a combination weapon can be acquired');
const pc:CharacterSheet={...sheet,weapons:[gun]};
const encounter={id:'combination',name:'Test',gridWidth:10,gridHeight:10,pcSpawns:[{x:1,y:1}],enemies:[],terrainTiles:[]} as unknown as CombatEncounterData;
assert.deepEqual(initiativeActionsFor([pc]).map(a=>[a.profile.key,a.profile.options?.(a.pc).map(o=>o.label)]),[['spring-the-trap',['Triggerbrand (ranged)','Triggerbrand (melee)']]]);
const start=(actions:string[])=>initializeEncounterWithExploration([pc],encounter,[],'none',[],undefined,[],undefined,actions).combatants[0];
const hero=start([]),blade=start([initiativeActionEntry('spring-the-trap',pc.id)+'@wpn-inv-1+melee']);
const ranged=hero.weapons[0],melee=blade.weapons[0];
assert.deepEqual([ranged.isRanged,ranged.group,ranged.damageDie,ranged.reload],[true,'firearm',4,1]);
assert.deepEqual([melee.isRanged,melee.group,melee.damageDie,melee.reload,melee.traits.includes('finesse')],[false,'sword',6,0,true]);
assert.equal(melee.attackBonus,ranged.attackBonus,"Slinger's Precision: firearm proficiency with the blade, finesse with Dexterity");
assert.equal(melee.damageBonus-ranged.damageBonus,pc.attributes.str,'Strength to melee damage');

const foe={...enemy,id:'foe',name:'Foe',x:6,y:1} as Combatant;
const ready=(w=ranged):Combatant=>({...hero,x:1,y:1,actionsRemaining:3,heroPoints:0,weapons:[w],heldWeaponHands:{[w.id]:1},shieldHeld:false,freeHands:1});
const tileMap=new Map();
const geometry={encounter,tileMap,strike:{encounter,tileMap,round:1,turnOwnerId:hero.id,lightSources:[],darknessZones:[]}} as unknown as Parameters<typeof dispatchCombatAction>[3];
const run=(actor:Combatant,request:Parameters<typeof dispatchCombatAction>[1])=>{
 const out=dispatchCombatAction(initialCombatantSnapshot([actor,foe]),request,0,geometry,{next:()=>.5});
 return {actor:out.snapshot.state.find(c=>c.id===actor.id)!,status:out.snapshot.receipts.at(-1)?.status};
};
const switched=run(ready(),equipmentRequest('form',hero.id,SWITCH_FORM,{kind:'weapon',weaponId:ranged.id}));
assert.deepEqual([switched.status,switched.actor.weapons[0].isRanged,switched.actor.actionsRemaining],['completed',false,2]);
const back=run({...switched.actor},equipmentRequest('form-back',hero.id,SWITCH_FORM,{kind:'weapon',weaponId:ranged.id}));
assert.deepEqual(back.actor.weapons[0],ranged,'changing twice gives the same weapon back');

// Touch and Go: Step toward the enemy, reload, and end with the blade, for one action.
const empty={...ranged,loaded:false};
const all=run(ready(empty),touchAndGoRequest('touch',hero.id,empty.id,true,{x:2,y:1}));
assert.deepEqual([all.status,all.actor.x,all.actor.weapons[0].loaded,all.actor.weapons[0].isRanged,all.actor.actionsRemaining],['completed',2,true,false,2]);
const only=run(ready({...switched.actor.weapons[0],loaded:false}),touchAndGoRequest('touch-stay',hero.id,empty.id,true));
assert.deepEqual([only.status,only.actor.x,only.actor.weapons[0].loaded,only.actor.weapons[0].isRanged],['completed',1,true,true]);
const away=previewBasicAction(initialCombatantSnapshot([ready(empty),foe]),touchAndGoRequest('touch-away',hero.id,empty.id,false,{x:0,y:1}),geometry);
assert.ok(away.route!=='resolver'||!away.result.allowed,'the Step must be toward an enemy');
// Every combination weapon a character can acquire: both forms Strike to the end.
const names:string[]=[];
for(const row of searchEquipment({type:'weapon',maxLevel:1}).filter(r=>r.t.includes('combination'))){
 const owned=acquiredMundaneWeapon(sheet,row,row.n,'wpn-inv-w');
 if(!owned)continue;
 names.push(row.n);
 const shape=withCombinationForm(sheet,owned),held:Combatant={...ready(shape),heldWeaponHands:{[shape.id]:shape.handsRequired===2?2:1},freeHands:shape.handsRequired===2?0:1},near={...foe,x:2,ac:10,currentHp:90,maxHp:90};
 for(const actor of [held,{...held,...switchWeaponForm(held,shape.id)!}]){
  const out=dispatchCombatAction(initialCombatantSnapshot([actor,near]),strikeRequest('s',actor.id,'foe',shape.id),0,geometry,{next:()=>.6}).snapshot;
  assert.equal(out.receipts.at(-1)?.status,'completed',row.n);
  assert.ok(out.state.find(c=>c.id==='foe')!.currentHp<90,row.n);
  assert.equal(out.state.find(c=>c.id===actor.id)!.weapons[0].loaded,!actor.weapons[0].isRanged||!actor.weapons[0].reload,row.n+': only the gun uses the shot');
 }
}
assert.deepEqual(names.sort(),['Axe Musket','Black Powder Knuckle Dusters','Bow Staff','Cane Pistol','Dagger Pistol','Gun Sword','Hammer Gun','Mikazuki','Piercing Wind','Rapier Pistol','Three-peaked Tree','Triggerbrand']);
console.log('Combination weapons: two forms, Spring the Trap and Touch and Go');
