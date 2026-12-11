import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {bindPublishedStrikeSeries,choosePublishedStrikeSeries,publishedStrikeSeriesRequest,publishedSeriesTargets} from '../src/lib/rules/integration/publishedStrikeSeries';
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
 assert.ok(selection,root+' must have an executable ordinary Strike series');
 assert.equal(selection.targetIds.length,count);
 const start=initialCombatantSnapshot(state),req=publishedStrikeSeriesRequest('series',a.id,selection);
 const done=dispatchCombatAction(start,req,0,g,{next:()=>0.75});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(after.actionsRemaining,a.actionsRemaining-2);
 assert.equal(after.attacksThisTurn,map);
 const attacks=done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.equal(attacks.length,count);
 assert.deepEqual(attacks.map(e=>e.data.map),Array(count).fill(0));
 assert.deepEqual(attacks.map(e=>e.data.bonus),selection.weaponIds.map(id=>a.weapons.find(w=>w.id===id)!.attackBonus+binding.penalty));
 assert.ok(targets.every(t=>done.snapshot.state.find(c=>c.id===t.id)!.currentHp<t.currentHp));
 const duplicate={...selection,targetIds:selection.targetIds.map(()=>selection.targetIds[0])};
 assert.equal(dispatchCombatAction(start,publishedStrikeSeriesRequest('duplicate',a.id,duplicate),0,g,{next:()=>{throw Error('Illegal targets rolled');}}).snapshot.revision,0);
}
console.log('Published Strike series source and native grouped MAP cases.');
// A sequential series uses ordinary MAP even when all three attacks target one creature.
for(const root of ['pathfinder-monster-core:nMC9d7ORMz3cdaHa','pathfinder-monster-core:qlxVPpwVFw5qIVQM','pathfinder-monster-core:aYDbWuOj66nve8r4','pathfinder-monster-core:2SixuEUfKpEyfOEY']){
 const placed=instantiateCreature({compendiumId:root,id:'frenzy-monster',spawnX:2,spawnY:2});
 const encounter={id:'frenzy-test',title:'Frenzy',subtitle:'Test',description:'Test',severity:'Moderate',xpReward:80,gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[]} satisfies CombatEncounterData;
 const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const t={...hero,id:'frenzy-target',x:a.x-1,y:a.y,currentHp:999,maxHp:999,ac:8,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0}} as Combatant;
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const b=bindPublishedStrikeSeries(a,g.strike);
 assert.equal(b?.mapTiming,'sequential',root);
 const state=[a,t],selection=choosePublishedStrikeSeries(a,state,g.strike);
 // The printed venom and Predatory Grab riders are not ordinary damage.
 // Preserve exact source binding while refusing execution until both riders work.
 if(root==='pathfinder-monster-core:aYDbWuOj66nve8r4'){
  assert.ok(a.weapons.some(w=>w.attackEffects?.includes('predatory-grab')));
  assert.ok(a.weapons.some(w=>w.attackEffects?.includes('jungle-drake-venom')));
  assert.equal(selection,undefined);
  const start=initialCombatantSnapshot(state),req=publishedStrikeSeriesRequest('blocked-frenzy',a.id,{targetIds:[t.id],weaponIds:b!.weaponIds});
  assert.equal(dispatchCombatAction(start,req,0,g,{next:()=>{throw Error('Unsupported rider rolled');}}).snapshot.revision,0);
  continue;
 }
 assert.ok(selection,root+' native same-target selection');
 assert.deepEqual(selection.targetIds,[t.id]);
 const start=initialCombatantSnapshot(state),done=dispatchCombatAction(start,publishedStrikeSeriesRequest('frenzy',a.id,selection),0,g,{next:()=>0.75});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(after.actionsRemaining,a.actionsRemaining-2);
 assert.equal(after.attacksThisTurn,3);
 const attacks=done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(attacks.map(e=>e.data.map),[0,1,2]);
 assert.ok(done.snapshot.state.find(c=>c.id===t.id)!.currentHp<t.currentHp);
 const bad={...selection,weaponIds:Array(3).fill('unknown')};
 assert.equal(dispatchCombatAction(start,publishedStrikeSeriesRequest('bad',a.id,bad),0,g,{next:()=>{throw Error('Illegal weapons rolled');}}).snapshot.revision,0);
}

// Root-target uniqueness is preserved while subordinate Strikes may target
// one creature twice and a second creature once.
{
 const root='pathfinder-monster-core:nMC9d7ORMz3cdaHa';
 const placed=instantiateCreature({compendiumId:root,id:'allocation-monster',spawnX:4,spawnY:4});
 const encounter={id:'allocation-test',title:'Allocation',subtitle:'Test',description:'Test',severity:'Moderate',xpReward:80,gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[]} satisfies CombatEncounterData;
 const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const target=(id:string,y:number)=>({...hero,id,x:a.x-1,y,currentHp:999,maxHp:999,ac:8,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0}} as Combatant);
 const first=target('allocation-first',a.y),second=target('allocation-second',a.y+1);
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const binding=bindPublishedStrikeSeries(a,g.strike)!;
 assert.ok(binding);
 const allocation=[first.id,second.id,first.id],weapons=binding.weaponIds,targets=[first.id,second.id];
 assert.deepEqual(publishedSeriesTargets(binding,targets,weapons,allocation),allocation);
 assert.equal(publishedSeriesTargets(binding,targets,weapons,[first.id,first.id,first.id]),undefined);
 assert.equal(publishedSeriesTargets(binding,targets,weapons,[first.id,second.id,'foreign']),undefined);
 assert.equal(publishedSeriesTargets(binding,targets,weapons,[first.id,second.id]),undefined);
 assert.equal(publishedSeriesTargets(binding,targets,weapons,null),undefined);
 const request=publishedStrikeSeriesRequest('allocation',a.id,{targetIds:allocation,weaponIds:weapons});
 assert.deepEqual(request.targetIds,targets);
 assert.deepEqual(request.choices?.stepTargetIds,allocation);
 const start=initialCombatantSnapshot([a,first,second]);
 const done=dispatchCombatAction(start,request,0,g,{next:()=>0.75});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(after.actionsRemaining,a.actionsRemaining-2);
 assert.equal(after.attacksThisTurn,3);
 const attacks=done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(attacks.map(e=>e.data.map),[0,1,2]);
 assert.deepEqual(attacks.map(e=>e.targetIds[0]),allocation);
 assert.ok([first,second].every(t=>done.snapshot.state.find(c=>c.id===t.id)!.currentHp<t.currentHp));
 for(const invalid of [[first.id,first.id,first.id],[first.id,second.id,'foreign'],[first.id,second.id],null,'bad']){
  const rejected=dispatchCombatAction(start,{...request,id:'invalid-allocation',choices:{...request.choices,stepTargetIds:invalid}},0,g,{next:()=>{throw Error('Invalid target allocation rolled');}});
  assert.equal(rejected.snapshot.revision,0);
 }
}
