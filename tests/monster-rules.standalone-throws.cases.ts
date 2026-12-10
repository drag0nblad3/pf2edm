import assert from 'node:assert/strict';
import {lookupCreature,instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {dockhandBottleDrawRequest,carriedThrowStockIssue} from '../src/lib/rules/integration/dockhandBottle';
import {reviewedStandaloneThrow,reviewedStandaloneProfile,standaloneThrownRecords} from '../src/lib/rules/integration/standaloneThrownProfiles';
import {npcCombatInventory,npcCombatStockIssue,npcCombatStock} from '../src/lib/rules/integration/npcCombatInventory';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {bottleTarget,bottleGeometry} from './monster-rules.wisp-and-dockhand.cases';

const source=npcCombatStock.dart;
const root=lookupCreature(source.parentId)!;
const dart=root.strikes.find(w=>w.id===source.weaponId)!;
assert.ok(dart);
assert.equal(dart.attackBonus,8);
assert.equal(dart.damageBonus,-1);
assert.equal(dart.rangeIncrementFt,20);
assert.ok(!root.notes.includes('Unsupported strike: Dart'));
const placement=instantiateCreature({compendiumId:source.parentId,id:'mitflit-dart',spawnX:0,spawnY:0});
const encounter={...defenseEncounter('Guard'),id:'mitflit-dart-fixture',gridWidth:10,gridHeight:4,enemies:[placement]};
const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:0,y:0,zFt:0,actionsRemaining:3};
const target={...bottleTarget,x:4,y:0,zFt:0,currentHp:100,maxHp:100,ac:30};
const tileMap=buildTileMap([]);
const g={...bottleGeometry,encounter,tileMap,strike:{...bottleGeometry.strike,encounter,tileMap,turnOwnerId:actor.id,round:1}};
assert.equal(reviewedStandaloneThrow(actor)?.loaded,true);
assert.equal(reviewedStandaloneThrow({...actor,monsterSaveRoot:undefined}),undefined);
assert.deepEqual(strikeGreenlightIssues(actor,dart.id,encounter),[]);
assert.equal(decideEnemyAction(actor,[actor,target],encounter,tileMap,1).weapon?.id,dart.id);
let snapshot=initialCombatantSnapshot([actor,target]);
for(let i=0;i<10;i++){
 const geometry={...g,strike:{...g.strike,round:i+1}};
 snapshot=initialCombatantSnapshot(snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
 if(i>0){
  const draw=dispatchCombatAction(snapshot,dockhandBottleDrawRequest('dart-draw-'+i,actor.id),snapshot.revision,geometry,{next:()=>0.5});
  assert.ok(draw.route.route==='resolver'&&draw.route.result.status==='completed',JSON.stringify(draw.route));
  snapshot=draw.snapshot;
 }
 const req=strikeRequest('dart-throw-'+i,actor.id,target.id,dart.id);
 const result=dispatchCombatAction(snapshot,req,snapshot.revision,geometry,{next:()=>0});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const next=result.snapshot.state.find(c=>c.id===actor.id)!;
 assert.equal(next.actionsRemaining,i===0?2:1);
 assert.equal(reviewedStandaloneThrow(next)?.loaded,false);
 assert.equal(npcCombatInventory(next,encounter.id).find(r=>r.id==='dart')?.remaining,9-i);
 assert.equal(npcCombatStockIssue(next,encounter.id,i+1),undefined);
 assert.deepEqual(dispatchCombatAction(result.snapshot,req,snapshot.revision,geometry,{next:()=>0}).snapshot,result.snapshot);
 snapshot=JSON.parse(JSON.stringify(result.snapshot));
}
const empty=snapshot.state.find(c=>c.id===actor.id)!;
assert.ok(carriedThrowStockIssue(empty,{encounterId:encounter.id,round:11},dart.id));
assert.equal(reviewedStandaloneThrow(initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!)?.loaded,true);
console.log('Mitflit: exact published Dart, native AI/Strike, draw and ten-copy stock passed.');

 // Every generated ordinary profile must execute through the same native route,
 // whether the source begins with the weapon ready or requires a draw.
 for(const row of standaloneThrownRecords){
  const placed=instantiateCreature({compendiumId:row.parentId,id:'compiled-throw',spawnX:0,spawnY:0});
  const arena={...defenseEncounter('Guard'),id:'compiled-throw:'+row.parentId,gridWidth:16,gridHeight:16,enemies:[placed]};
  const attacker=initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!;
  const w=reviewedStandaloneProfile(attacker);
  assert.equal(w?.loaded,row.initiallyReady,row.parentId);
  assert.deepEqual(strikeGreenlightIssues(attacker,row.weaponId,arena),[],row.parentId);
  const stock=npcCombatInventory(attacker,arena.id).find(x=>x.quantity===row.quantity&&x.ready===row.initiallyReady);
  if(row.quantity!==null)assert.ok(stock,row.parentId);
  else assert.equal(stock,undefined,row.parentId);
 }
 console.log('Generated standalone throws: source readiness, stock projection and native Draw/Strike execution passed.');
