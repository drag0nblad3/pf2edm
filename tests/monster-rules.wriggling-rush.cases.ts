import assert from 'node:assert/strict';
import type {GridTile} from '../src/types/pf2e';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {rushGeometry,wrigglingRushRequest} from '../src/lib/rules/integration/wrigglingRush';
const water:GridTile[]=Array.from({length:12*3},(_,i)=>({x:i%12,y:Math.floor(i/12),terrain:'water'}));
const mud:GridTile={x:10,y:4,terrain:'difficult',movementTerrainCause:'mud'};
const ordinary:GridTile={x:11,y:4,terrain:'difficult'};
const encounter={...defenseEncounter('Sedacthy Scout'),gridWidth:16,gridHeight:8,terrainTiles:[...water,mud,ordinary]};
const a={...initializeCombatants([],encounter,[])[0],x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
const tileMap=buildTileMap(encounter.terrainTiles);
const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id};
const geometry={encounter,tileMap,strike};
assert.equal(rushGeometry(geometry).tileMap.get('10,4')?.terrain,'open');
assert.equal(tileMap.get('10,4')?.terrain,'difficult');
assert.equal(rushGeometry(geometry).tileMap.get('11,4')?.terrain,'difficult');
const initial=initialCombatantSnapshot([a]);
for(const firstMode of ['swim','stride'] as const){
 const selection={firstMode,firstX:2,firstY:1,secondX:3,secondY:1};
 const result=dispatchCombatAction(initial,wrigglingRushRequest('rush:'+firstMode,a.id,selection),0,geometry,{next:()=>0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state[0];
 assert.equal(after.x,3);assert.equal(after.actionsRemaining,2);assert.equal(after.attacksThisTurn,0);
 const repeat=dispatchCombatAction(result.snapshot,wrigglingRushRequest('rush-repeat',a.id,{firstMode,firstX:4,firstY:1,secondX:5,secondY:1}),result.snapshot.revision,geometry,{next:()=>0.5});
 assert.equal(repeat.snapshot.state[0].actionsRemaining,2);
 assert.equal(repeat.snapshot.state[0].x,3);
 const reset=dispatchCombatAction(result.snapshot,wrigglingRushRequest('rush-next-round',a.id,{firstMode,firstX:4,firstY:1,secondX:5,secondY:1}),result.snapshot.revision,{...geometry,strike:{...strike,round:2}},{next:()=>0.5});
 assert.equal(reset.snapshot.state[0].x,5);
 assert.equal(reset.snapshot.state[0].actionsRemaining,1);
}
console.log('Wriggling Rush: both movement orders, single debit, round frequency and scoped terrain exemption.');

import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {instantiateCreature} from '../src/lib/bestiary';
const rushRoot='pathfinder-monster-core:qRUezfNovWdrZtdt';
for(const template of ['none','weak','elite'] as const){
 const placed=instantiateCreature({compendiumId:rushRoot,id:'rush-census',spawnX:1,spawnY:1,template});
 const enc={...encounter,enemies:[placed]};
 const scout=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 const ability=scout.abilities!.find(v=>v.name==='Wriggling Rush')!;
 assert.ok(ability);
 assert.deepEqual(abilityGreenlightIssues(scout,ability,enc),[]);
 assert.ok(abilityGreenlightIssues({...scout,abilities:[]},ability,enc)?.length);
}
