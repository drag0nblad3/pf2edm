import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {bindPublishedStrikeSeries,choosePublishedStrikeSeries,publishedStrikeSeriesRequest,publishedSeriesTargets} from '../src/lib/rules/integration/publishedStrikeSeries';
import {choosePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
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
 const state=[a,t],selection=choosePublishedStrikeSeries(a,state,g.strike);
 // The printed venom and Predatory Grab riders are not ordinary damage, so
 // its activity is not certified for play until both riders work.
 if(root==='pathfinder-monster-core:aYDbWuOj66nve8r4'){
  assert.ok(a.weapons.some(w=>w.attackEffects?.includes('predatory-grab')));
  assert.ok(a.weapons.some(w=>w.attackEffects?.includes('jungle-drake-venom')));
  assert.equal(b,undefined);assert.equal(selection,undefined);
  const start=initialCombatantSnapshot(state),named=(n:string)=>a.weapons.find(w=>w.name===n)!.id,req=publishedStrikeSeriesRequest('blocked-frenzy',a.id,{targetIds:[t.id],weaponIds:[named('Fangs'),named('Stinger'),named('Stinger')]});
  assert.equal(dispatchCombatAction(start,req,0,g,{next:()=>{throw Error('Unsupported rider rolled');}}).snapshot.revision,0);
  continue;
 }
 assert.equal(b?.mapTiming,'sequential',root);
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

// New pinned level 7–10 dragon cohort. Binding is not proof that every child
// Strike is executable; unsupported child mechanics retain the shared gate.
for(const [root,item] of [["pathfinder-monster-core:7Uf4Q9w3dCDEV30e","aJ5Jw0ozWjNooF13"],["pathfinder-monster-core-2:X4zhNBhgxE74TPb5","foIbgbTavh92IEGM"],["pathfinder-monster-core:DQbHmsmYuodcQ2KC","IUwmirxfv4K0PcJf"],["pathfinder-monster-core:5lbXQ6MSn4AndglU","Iv8LMCTGw5NLD5aD"],["pathfinder-monster-core-2:EhDNktwbMsq9C4yl","Zhqu3PdvrWKykPMZ"],["pathfinder-monster-core-2:Z3qKSY1HK2wP9UVl","tFsdlv6jCbltJ3u3"],["pathfinder-monster-core:kLhBdqKOMHDGjdFz","Vst7qvKg3u5uhWKG"],["pathfinder-monster-core:8JbgbskxcU0EloJX","WMdK1rdUjXn9ZjQJ"],["pathfinder-monster-core-2:Akp3E1BEO0pTsTWY","O6kyu3EStwpikOKy"],["pathfinder-monster-core-2:vj3LHkt40wGtJ3W1","jJAaOJxctRpOQvaI"],["pathfinder-monster-core:6IBevff4lJOFl539","1UjhkCYjIvtSrb71"],["pathfinder-monster-core:qtwhQEehDrMoWusV","wlFjZPNirGsmZHEX"],["pathfinder-monster-core-2:wjcBIL5AuLGaYYXV","Vwzh2ZT18smQFh7V"],["pathfinder-monster-core:CXoAvRxBt3bJ5IZQ","HCxDD7AHLDXLnBaG"]] as const){
 const placed=instantiateCreature({compendiumId:root,id:'expanded-frenzy',spawnX:3,spawnY:3});
 const encounter={id:'expanded-frenzy-test',title:'Frenzy',subtitle:'Test',description:'Test',severity:'Moderate',xpReward:80,gridWidth:14,gridHeight:14,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[]} satisfies CombatEncounterData;
 const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const t={...hero,id:'expanded-target',x:a.x-1,y:a.y,currentHp:999,maxHp:999,ac:8,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0}} as Combatant;
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const b=bindPublishedStrikeSeries(a,g.strike);
 assert.ok(b,root+' exact source binding');
 assert.equal(b.sourceId,root+'/item:'+item);
 assert.equal(b.mapTiming,'sequential');
 assert.equal(b.weaponIds.length,3);
 assert.equal(bindPublishedStrikeSeries({...a,abilities:[]},g.strike),undefined);
 const state=[a,t],selection=choosePublishedStrikeSeries(a,state,g.strike);
 // Plain claw/tail, claw/horn, and claw/jaws cohorts must execute, rather
 // than merely bind. Other source cohorts still respect native trait gates.
 if(['pathfinder-monster-core:DQbHmsmYuodcQ2KC','pathfinder-monster-core:5lbXQ6MSn4AndglU','pathfinder-monster-core:kLhBdqKOMHDGjdFz'].includes(root))assert.ok(selection,root+' ordinary frenzy must execute');
 if(!selection)continue;
 const start=initialCombatantSnapshot(state),done=dispatchCombatAction(start,publishedStrikeSeriesRequest('expanded-frenzy',a.id,selection),0,g,{next:()=>0.75});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(after.actionsRemaining,a.actionsRemaining-2);
 assert.equal(after.attacksThisTurn,3);
 const attacks=done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(attacks.map(e=>e.data.map),[0,1,2]);
 assert.ok(done.snapshot.state.find(c=>c.id===t.id)!.currentHp<t.currentHp);
}

{
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:nMC9d7ORMz3cdaHa',id:'mixed-drake',spawnX:4,spawnY:4});
 const encounter={id:'mixed-frenzy',title:'Frenzy',subtitle:'Test',description:'Test',severity:'Moderate',xpReward:80,gridWidth:14,gridHeight:14,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[]} satisfies CombatEncounterData;
 const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const near={...hero,id:'near',x:a.x-1,y:a.y,currentHp:999,maxHp:999,ac:8,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0}} as Combatant;
 const far={...near,id:'far',x:a.x+2};
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const b=bindPublishedStrikeSeries(a,g.strike)!;
 const state=[a,near,far],start=initialCombatantSnapshot(state);
 const selection={targetIds:[near.id,far.id],weaponIds:b.weaponIds,stepTargetIds:[near.id,far.id,far.id]};
 assert.deepEqual(publishedSeriesTargets(b,selection.targetIds,selection.weaponIds,selection.stepTargetIds),selection.stepTargetIds);
 const done=dispatchCombatAction(start,publishedStrikeSeriesRequest('mixed',a.id,selection),0,g,{next:()=>.75});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const attacks=done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(attacks.map(e=>e.targetIds[0]),selection.stepTargetIds);
 assert.deepEqual(attacks.map(e=>e.data.map),[0,1,2]);
 assert.equal(done.snapshot.state[0].actionsRemaining,a.actionsRemaining-2);
 assert.equal(done.snapshot.state[0].attacksThisTurn,3);
 for(const bad of [
  {...selection,stepTargetIds:[near.id,far.id,'foreign']},
  {...selection,stepTargetIds:[near.id,near.id,near.id]},
  {...selection,stepTargetIds:[near.id,far.id]},
  {...selection,stepTargetIds:[far.id,near.id,far.id]},
  {...selection,stepTargetIds:[near.id,far.id,far.id],targetIds:[near.id,near.id,far.id]},
 ]){
  const rejected=dispatchCombatAction(start,publishedStrikeSeriesRequest('bad-mixed',a.id,bad),0,g,{next:()=>{throw Error('Invalid allocation rolled');}});
  assert.equal(rejected.snapshot.revision,0);
 }
 const optional={...b,min:1 as const,mapTiming:'deferred' as const};
 assert.equal(publishedSeriesTargets(optional,[near.id],[b.weaponIds[0]],[near.id]),undefined);
 assert.deepEqual(publishedSeriesTargets(optional,[near.id],[b.weaponIds[0]]),[near.id]);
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
 const request=publishedStrikeSeriesRequest('allocation',a.id,{targetIds:targets,weaponIds:weapons,stepTargetIds:allocation});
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
// Addling Strike: the Strike right after a spell the creature really cast deals more, once.
{
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core-2:iUa0h6JPrGosE7qi',id:'spellblade',spawnX:2,spawnY:2});
 const encounter={id:'after-cast',title:'After a spell',subtitle:'Test',description:'Test',severity:'Moderate',xpReward:80,gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[]} satisfies CombatEncounterData;
 const a=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,foe={...hero,id:'victim',x:a.x-1,y:a.y,currentHp:999,maxHp:999,ac:1,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:99}} as unknown as Combatant;
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}},half={next:()=>.5};
 // Out of reach, it casts Daze; then its foe steps up to it.
 const start=initialCombatantSnapshot([{...a,actionsRemaining:3},foe]),away=initialCombatantSnapshot([{...a,actionsRemaining:3},{...foe,x:a.x+6}]),cast=choosePublishedMonsterSave(away,a.id,'daze',g.strike);
 assert.equal(cast?.targetIds[0],foe.id);
 const spent=routeNativeDamageRequest(away,cast!,g.strike,half)!.route;
 assert.ok(spent.kind==='native'&&spent.result.status==='completed',JSON.stringify(spent));
 const sword=a.weapons.find(w=>!w.isRanged)!.id,hit=(from:typeof start,id:string)=>{const r=dispatchCombatAction(from,strikeRequest(id,a.id,foe.id,sword),from.revision,g,half),lost=(s:typeof start)=>s.state.find(c=>c.id===foe.id)!.currentHp;assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));return {snapshot:r.snapshot,lost:lost(from)-lost(r.snapshot)};};
 const after=hit(initialCombatantSnapshot(spent.result.snapshot.state.map(c=>c.id===foe.id?{...c,x:foe.x}:c)),'after'),plain=hit(start,'plain'),critical=plain.snapshot.receipts.at(-1)!.events.some(e=>e.data.degree==='criticalSuccess')?2:1;
 assert.equal(after.lost-plain.lost,3*critical);
 assert.equal(after.snapshot.state.find(c=>c.id===a.id)!.turnSourceUses?.filter(id=>!id.startsWith('turn:')).length,1,'its rule was used once');
}
