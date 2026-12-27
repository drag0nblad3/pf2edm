import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {monsterStrikeRiders} from '../src/lib/monsterRules';
import {constantStrikeDice} from '../src/lib/rules/imports/creatureConstants';
import {reviewedFlashBeetleGlow} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {combatLightsForState} from '../src/lib/rules/integration/wispAbilities';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

function actor(root:string):Combatant{
 const placed=instantiateCreature({compendiumId:root,id:'low-level-passive',spawnX:3,spawnY:3});
 const encounter={...geometry.encounter,id:'low-level-passive',enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 return initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
}
for(const root of ['pathfinder-monster-core:BIZfjoz8DZt75EDn','pathfinder-monster-core-2:WzHEogHdIeOWUnfe']){
 const a=actor(root);
 assert.equal(a.level,-1);
 const w=a.weapons.find(w=>!w.isRanged)!;
 assert.deepEqual(constantStrikeDice(a,w,hero,true).map(d=>[d.count,d.sides,d.category]),[[1,4,'precision']]);
 assert.deepEqual(monsterStrikeRiders(a),[],'the text reader does not add it again');
 const damage=(offGuard:boolean,crit:boolean)=>planStrikeDamage(a,hero,w,[a,hero],1,crit,offGuard,false,undefined,()=>4);
 assert.equal(damage(true,false).precisionDmg-damage(false,false).precisionDmg,4);
 assert.equal(damage(true,true).precisionDmg-damage(false,true).precisionDmg,8);
 assert.deepEqual(monsterStrikeRiders({...a,abilities:[]}),[]);
 const duplicate=a.abilities!.find(v=>v.name==='Sneak Attack')!;
 assert.deepEqual(monsterStrikeRiders({...a,abilities:[...a.abilities!,duplicate]}),[]);
 assert.deepEqual(constantStrikeDice({...a,monsterSaveRoot:undefined},w,hero,true),[]);
 assert.deepEqual(constantStrikeDice({...a,abilities:[...a.abilities!,duplicate]},w,hero,true),[]);
}
const beetle=actor('pathfinder-monster-core:E2XL2egIA3QaSDBM');
assert.ok(reviewedFlashBeetleGlow(beetle));
const first=combatLightsForState([],[beetle]);
assert.equal(first.length,1);
assert.equal(first[0].brightRadiusFt,10);
assert.equal(first[0].dimRadiusFt,10);
assert.equal(first[0].attachedToCombatantId,beetle.id);
const moved={...beetle,x:5,y:4};
const after=combatLightsForState(first,[moved]);
assert.equal(after.length,1);
assert.equal(after[0].x,5);
assert.equal(after[0].y,4);
assert.deepEqual(combatLightsForState(after,[{...moved,defeated:true}]),[]);
assert.deepEqual(combatLightsForState(first,[{...beetle,monsterSaveRoot:undefined}]),[]);
assert.deepEqual(combatLightsForState(first,[{...beetle,abilities:[]}]),[]);
console.log('Level -1 source-owned precision and live Flash Beetle light projection');
