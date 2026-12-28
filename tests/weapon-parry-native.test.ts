import assert from 'node:assert/strict';
import {initialCombatantSnapshot,dispatchCombatAction,weaponParryRequest,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {weaponParryAC} from '../src/lib/rules/traits/weaponParry';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
const w:WeaponAttack={id:'weapon',name:'Parry weapon',traits:['Parry'],handsRequired:1,propertyRunes:[],isRanged:false,group:'sword',attackBonus:5,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',reachFt:5,reload:0,loaded:true};
const a={id:'owner',side:'pc',name:'Parry owner',level:1,actionsRemaining:3,conditions:[],weapons:[w],heldWeaponHands:{weapon:1},currentHp:20,maxHp:20,tempHp:0,ac:15,attacksThisTurn:0,defeated:false,x:1,y:1} as unknown as Combatant;
const encounter={id:'parry-arena',enemies:[],gridWidth:10,gridHeight:10,terrainTiles:[]} as unknown as CombatEncounterData;
const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
const snapshot=initialCombatantSnapshot([a]),request=weaponParryRequest('parry',a.id,w.id);
const roll={next:()=>{throw Error('Parry rolled')}};
const done=dispatchCombatAction(snapshot,request,0,geometry as never,roll);
assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
assert.equal(done.snapshot.state[0].actionsRemaining,2);
assert.equal(weaponParryAC(done.snapshot.state[0])[0]?.value,1);
assert.deepEqual(dispatchCombatAction(done.snapshot,request,0,geometry as never,roll).snapshot,done.snapshot);
const stowed=updateLegacyCombatants(done.snapshot,cs=>cs.map(c=>({...c,heldWeaponHands:{weapon:0}})));
assert.deepEqual(weaponParryAC(stowed.state[0]),[]);
const redrawn=updateLegacyCombatants(stowed,cs=>cs.map(c=>({...c,heldWeaponHands:{weapon:1}})));
assert.deepEqual(weaponParryAC(redrawn.state[0]),[]);
for(const actor of [{...a,actionsRemaining:0},{...a,heldWeaponHands:undefined},{...a,conditions:[{name:'Fleeing' as const}]}]){
 const blocked=dispatchCombatAction(initialCombatantSnapshot([actor]),request,0,geometry as never,roll);
 assert.equal(blocked.snapshot.revision,0);
}
const offTurn=dispatchCombatAction(snapshot,request,0,{...geometry,strike:{...geometry.strike,turnOwnerId:'other'}} as never,roll);
assert.equal(offTurn.snapshot.revision,0);
console.log('Native weapon Parry: action debit, replay, wielded ownership, stow/redraw and rejection verified.');

import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
const profile={...w,damageType:'piercing',damageDice:1,damageDie:6,damageBonus:0,attackBonus:5,reachFt:5,reload:0,group:'sword' as const,loaded:true};
const wielder={...a,weapons:[profile]};
assert.equal(strikeWeaponTraitIssue(wielder,profile,encounter),undefined);
// Parry only grants its own action (wielding checked there); it never blocks a Strike.
assert.equal(strikeWeaponTraitIssue({...wielder,heldWeaponHands:undefined},profile,encounter),undefined);
assert.equal(strikeWeaponTraitIssue({...wielder,weapons:[{...profile,traits:['parry','splash']}]},{...profile,traits:['parry','splash']},encounter),'Splash requires activated ammunition');

import {heritageNaturalWeapons} from '../src/lib/ancestryNaturalWeapons';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const protectiveRoot={...classifyImportedFeat('Protective Claws','Ancestry',5),slot:'Ancestry Feat 5'};
assert.equal(protectiveRoot.publishedFeatSourceId,'feats:f9YlMYWMjd0zoyy0');
const claw=heritageNaturalWeapons('Goloma','Vicious Goloma',5,{str:3,dex:2,con:1,int:0,wis:0,cha:0},2,0,false,[protectiveRoot]).find(w=>w.id==='ancestry-heritage-x5S4MNQ0aqUmgHcC')!;
assert.ok(claw?.traits.includes('parry'));
const clawOwner={...a,level:5,sourceCharacterId:'goloma',playerAncestry:'Goloma',playerHeritage:'Vicious Goloma',feats:[protectiveRoot],weapons:[claw],heldWeaponHands:{}};
const clawRequest=weaponParryRequest('claw-parry',a.id,claw.id);
const clawDone=dispatchCombatAction(initialCombatantSnapshot([clawOwner]),clawRequest,0,geometry as never,roll);
assert.ok(clawDone.route.route==='resolver'&&clawDone.route.result.status==='completed',JSON.stringify(clawDone.route));
assert.equal(clawDone.snapshot.state[0].actionsRemaining,2);
assert.equal(weaponParryAC(clawDone.snapshot.state[0])[0]?.value,1);
assert.deepEqual(weaponParryAC({...clawDone.snapshot.state[0],feats:[]}),[]);
for(const actor of [{...clawOwner,feats:[]},{...clawOwner,level:4},{...clawOwner,playerHeritage:'Other'}]){
 const blocked=dispatchCombatAction(initialCombatantSnapshot([actor]),clawRequest,0,geometry as never,roll);
 assert.equal(blocked.snapshot.revision,0);
}

// Native modifier upgrades qualify only the selected fist, not another
// Parry weapon, and remain bounded to the existing one-action effect.
const dedication={...classifyImportedFeat('Spirit Warrior Dedication','Archetype',2),slot:'Free Archetype 2'};
const deflection={...classifyImportedFeat('Flowing Palm Deflection','Archetype',6),slot:'Free Archetype 6'};
const fist:WeaponAttack={...w,id:'wpn-b-fist',name:'Fist',weaponCategory:'unarmed',group:'brawling',damageType:'bludgeoning',traits:['unarmed','agile','finesse','parry'],handsRequired:0};
const spiritOwner={...a,level:6,weapons:[w,fist],heldWeaponHands:{weapon:1},feats:[dedication,deflection]};
const spiritParry=dispatchCombatAction(initialCombatantSnapshot([spiritOwner]),weaponParryRequest('spirit-parry',a.id,fist.id),0,geometry as never,roll);
assert.ok(spiritParry.route.route==='resolver'&&spiritParry.route.result.status==='completed',JSON.stringify(spiritParry.route));
assert.equal(spiritParry.snapshot.state[0].actionsRemaining,2);
assert.equal(weaponParryAC(spiritParry.snapshot.state[0])[0]?.value,2);
assert.equal(weaponParryAC({...spiritParry.snapshot.state[0],feats:[dedication]})[0]?.value,1);
assert.equal(weaponParryAC({...spiritParry.snapshot.state[0],heldWeaponHands:{weapon:2}})[0]?.value,1);
const normalParry=dispatchCombatAction(initialCombatantSnapshot([spiritOwner]),weaponParryRequest('normal-parry',a.id,w.id),0,geometry as never,roll);
assert.equal(weaponParryAC(normalParry.snapshot.state[0])[0]?.value,1);
