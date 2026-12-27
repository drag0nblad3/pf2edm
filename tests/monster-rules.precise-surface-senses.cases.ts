import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {packSeekCandidates,packSeekRequest} from '../src/lib/rules/integration/packAnimalSeek';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {publishedPreciseWavesenseRange,publishedWavesenseRange,preciseWavesenseReaches} from '../src/lib/rules/integration/impreciseWaterSense';
import {publishedPreciseTremorsenseRange,publishedTremorsenseRange,preciseTremorsenseReaches} from '../src/lib/rules/integration/impreciseGroundSense';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';

for(const [root,kind,range] of [
 ['pathfinder-monster-core:2A7jnl9tpmeTBkQy','water',60],
 ['pathfinder-monster-core:9qlccWxGFcQmgL3h','water',120],
 ['pathfinder-monster-core-2:e0Jxg2AHeQSDGNnV','ground',30],
 ['pathfinder-monster-core-2:WmLoggAiAGBUZDSZ','ground',30],
 ['pathfinder-monster-core:yj2nhIS8ZsAJh2l5','ground',60],
 ['pathfinder-monster-core:6VOX4biqPtAE7y3g','ground',60],
] as const){
 const enc={id:'surface-sense',gridWidth:32,gridHeight:12,ambientLight:'dark',enemies:[instantiateCreature({compendiumId:root,id:'sense',spawnX:1,spawnY:1})],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 const a={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,conditions:[{name:'Blinded' as const}]};
 const t={id:'sense-target',name:'Prey',side:'pc',x:a.x+footprintWidth(a),y:1,zFt:0,size:'Small',level:1,currentHp:30,maxHp:30,tempHp:0,conditions:[],weapons:[],actionsRemaining:3,attacksThisTurn:0,skills:{stealth:-5},saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,traits:['humanoid']} as unknown as Combatant;
 const tileMap=kind==='water'?buildTileMap(Array.from({length:footprintWidth(a)+1},(_,i)=>({x:1+i,y:1,terrain:'water' as const,elevationFt:0}))):buildTileMap([]);
 const read=kind==='water'?publishedPreciseWavesenseRange:publishedPreciseTremorsenseRange;
 const imprecise=kind==='water'?publishedWavesenseRange:publishedTremorsenseRange;
 const reaches=kind==='water'?preciseWavesenseReaches:preciseTremorsenseReaches;
 assert.equal(read(a),range,root);
 assert.equal(imprecise(a),undefined,root);
 assert.equal(read({...a,monsterSaveRoot:undefined}),undefined);
 assert.equal(reaches(a,t,tileMap),true,root);
 const visibility=(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>=tileMap)=>getTargetVisibilityState(observer,target,enc,tiles,[],[]).state;
 assert.equal(visibility(a,t),'observed',root);
 assert.equal(visibility(a,{...t,x:31}),'hidden');
 assert.equal(visibility(a,{...t,conditions:[{name:'Flying'}]}),'hidden');
 assert.equal(visibility({...a,monsterSaveRoot:undefined},t),'hidden');
 const separated=kind==='water'?buildTileMap([]):buildTileMap([{x:t.x,y:t.y,terrain:'water',elevationFt:0}]);
 assert.equal(visibility(a,t,separated),'hidden');
 const hidden={...t,conditions:[{name:'Undetected' as const,vsId:a.id}]};
 assert.equal(visibility(a,hidden),'hidden');
 const strike={encounter:enc,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true};
 const candidates=packSeekCandidates(a,[a,hidden],strike);
 assert.equal(candidates[0]?.precise,true,root);
 assert.equal(candidates[0]?.hearingOnly,false,root);
 const result=dispatchCombatAction(initialCombatantSnapshot([a,hidden]),packSeekRequest('precise-surface-seek',a.id),0,{encounter:enc,tileMap,strike},{next:()=>0.999999});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',root+' '+JSON.stringify(result.route));
 assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,2);
 assert.equal(result.snapshot.state.find(c=>c.id===t.id)?.conditions.some(c=>c.name==='Undetected'||c.name==='Hidden'),false,root);
}
console.log('Precise wavesense and tremorsense: connected surface, lighting, airborne rejection, ownership and native Seek passed.');

import {groundSenseReaches} from '../src/lib/rules/integration/impreciseGroundSense';
{
 const enc={id:'shallow-tremor',gridWidth:10,gridHeight:10,ambientLight:'dark',enemies:[instantiateCreature({compendiumId:'pathfinder-monster-core:4n0nhynklrs2iHUJ',id:'sense',spawnX:1,spawnY:1})],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 const a={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,burrowDepthFt:5 as const,conditions:[]};
 const t={...a,id:'surface-target',side:'pc' as const,x:2,y:1,burrowDepthFt:undefined,monsterSaveRoot:undefined,skills:{stealth:-5},conditions:[{name:'Undetected' as const,vsId:a.id}]};
 const tiles=buildTileMap([]);
 assert.equal(groundSenseReaches(a,t,tiles,5),false);
 assert.equal(groundSenseReaches(a,t,tiles,10),true);
 assert.equal(groundSenseReaches(a,{...t,x:5,y:5,burrowDepthFt:5},tiles,30),true);
 assert.equal(groundSenseReaches(a,{...t,conditions:[{name:'Flying'}]},tiles,30),false);
 assert.equal(groundSenseReaches(a,t,buildTileMap([{x:1,y:1,terrain:'open',floorMaterial:'stone'}]),30),false);
 const strike={encounter:enc,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id};
 assert.ok(packSeekCandidates(a,[a,t],strike).some(c=>c.target.id===t.id&&!c.precise&&c.nonvisual));
 const r=dispatchCombatAction(initialCombatantSnapshot([a,t]),packSeekRequest('underground-seek',a.id),0,{encounter:enc,tileMap:tiles,strike},{next:()=>.99});
 assert.equal(r.snapshot.state[0].actionsRemaining,2);
 assert.ok(r.snapshot.state[1].conditions.some(c=>c.name==='Hidden'));
}
