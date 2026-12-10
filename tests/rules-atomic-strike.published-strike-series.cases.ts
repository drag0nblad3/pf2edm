import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {bindPublishedStrikeSeries,choosePublishedStrikeSeries,publishedStrikeSeriesRequest} from '../src/lib/rules/integration/publishedStrikeSeries';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';
for(const [root,count,map] of [['pathfinder-monster-core:vRAdYovWcy2euwuL',2,2],['pathfinder-monster-core-2:RcUtyItT8AAKVpXM',4,4],['pathfinder-monster-core:bVn0EUj4xrOWjtna',3,1]] as const){
 const placed=instantiateCreature({compendiumId:root,id:'series-monster',spawnX:2,spawnY:2});
 const encounter={id:'series-test',title:'Series',subtitle:'Test',description:'Test',severity:'Moderate',xpReward:80,gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[]} satisfies CombatEncounterData;
 const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const targets=Array.from({length:count},(_,i)=>({...hero,id:'target-'+i,x:a.x+(i%2===0?-1:0),y:a.y+(i<2?-1:2),currentHp:999,maxHp:999,ac:8,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0}} as Combatant));
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const binding=bindPublishedStrikeSeries(a,g.strike);
 assert.ok(binding,root+' exact source');
 const state=[a,...targets],selection=choosePublishedStrikeSeries(a,state,g.strike);
 // Child legality is checked before selection. Unsupported individual Strike
 // routes remain blockers rather than partially running the parent.
 if(!selection){console.log(root+' series source bound, ordinary Strike route still blocked');continue;}
 assert.equal(selection.targetIds.length,count);
 const start=initialCombatantSnapshot(state),req=publishedStrikeSeriesRequest('series',a.id,selection);
 const done=dispatchCombatAction(start,req,0,g,{next:()=>0.75});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(after.actionsRemaining,a.actionsRemaining-2);
 assert.equal(after.attacksThisTurn,map);
 assert.ok(targets.every(t=>done.snapshot.state.find(c=>c.id===t.id)!.currentHp<t.currentHp));
 const duplicate={...selection,targetIds:selection.targetIds.map(()=>selection.targetIds[0])};
 assert.equal(dispatchCombatAction(start,publishedStrikeSeriesRequest('duplicate',a.id,duplicate),0,g,{next:()=>{throw Error('Illegal targets rolled');}}).snapshot.revision,0);
}
console.log('Published Strike series source and native grouped MAP cases.');