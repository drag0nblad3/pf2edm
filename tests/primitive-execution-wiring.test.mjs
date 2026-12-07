import assert from 'node:assert/strict';
import {classifyReference} from '../scripts/primitive-canonical-reference-wiring.mjs';
import {exactStrikeWeapon,normalizedStrikePackets,verifyStrikeReceipt,classifyMissingParent,classifyArchiveParent} from '../scripts/primitive-strike-gameplay-sweep.ts';
const row={id:'npc:item/item:weapon',parentId:'npc:item',name:'Jaws',sourceFingerprint:'a'.repeat(64),strikeSource:{attack:{bonus:7},packets:[{status:'literal-candidate',formula:'1d6+2',type:'piercing',category:null}]}};
const w={id:'weapon',name:'Jaws',attackBonus:7,damageComponents:[{formula:'1d6+2',type:'piercing'}]};
assert.equal(exactStrikeWeapon(row,[w]),w);
assert.equal(exactStrikeWeapon(row,[{...w,id:'other'}]),undefined);
assert.equal(exactStrikeWeapon(row,[{...w,attackBonus:8}]),undefined);
assert.equal(exactStrikeWeapon(row,[{...w,damageComponents:[{formula:'1d8',type:'piercing'}]}]),undefined);
assert.equal(normalizedStrikePackets({...row.strikeSource,packets:[{status:'review-required'}]}),undefined);
const index=new Map([['target',{key:'canonical',fingerprint:'b'.repeat(64)}]]);
assert.equal(classifyReference(row,{status:'exact-source',targetId:'target'},index).stage,'canonical-identity-bound');
assert.equal(classifyReference(row,{status:'name-review',targetId:'target'},index).stage,'unresolved-identity');
assert.equal(classifyReference(row,{status:'name-review',targetId:'target',identity:{disposition:'upstream-compiled-name'}},index).stage,'stale-proof');
assert.equal(classifyReference(row,{status:'exact-source',targetId:'missing'},index).stage,'outside-catalog');
assert.equal(classifyReference(row,{status:'exact-source',targetId:'target',disabled:true},index).stage,'supporting');
console.log('Exact reference and Strike identity regressions passed');

import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
assert.equal(classifyMissingParent('abomination-vaults-bestiary:root').reason,'outside-runtime-bestiary-pack-selection');
assert.equal(classifyMissingParent('pathfinder-monster-core:root').reason,'selected-pack-parent-missing');
// This exact published parent/weapon reached completed native execution but
// failed the v3 sweep's erroneous save-event assertion.
const foe=instantiateCreature({compendiumId:'pathfinder-monster-core:0Dsy2I3mu86Czjm0',id:'sweep-attacker',spawnX:1,spawnY:1});
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Sweep target',attachCompanion:false});
const encounter={id:'strike-receipt-regression',title:'Fixture',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:8,y:1}],ambientLight:'bright',enemies:[foe]};
const actors=initializeCombatants([sheet],encounter,[]);
const a={...actors.find(c=>c.sourceEnemyId==='sweep-attacker'),actionsRemaining:3,attacksThisTurn:0};
const t={...actors.find(c=>c.side==='pc'),x:a.x+footprintWidth(a),y:a.y,reactionAvailable:false};
const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
const before=initialCombatantSnapshot([a,t]);
for(const natural of [1,20]){
 const req=strikeRequest('published-receipt:'+natural,a.id,t.id,'VwuUYBwpcwv3BGFP');
 const result=dispatchCombatAction(before,req,0,geometry,{next:()=>(natural-.5)/20});
 assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed');
 const verified=verifyStrikeReceipt(before,result.snapshot,req);
 assert.deepEqual(verified.failures,[],JSON.stringify(verified.observed));
 const altered={...result.snapshot,receipts:result.snapshot.receipts.map(r=>({...r,events:r.events.filter(e=>e.type!=='check.after')}))};
 assert.ok(verifyStrikeReceipt(before,altered,req).failures.includes('attack-event'));
 const unpaid={...result.snapshot,state:result.snapshot.state.map(c=>c.id===a.id?{...c,actionsRemaining:3}:c)};
 assert.ok(verifyStrikeReceipt(before,unpaid,req).failures.includes('action-payment'));
 assert.deepEqual(dispatchCombatAction(result.snapshot,req,0,geometry,{next:()=>{throw Error('Replay consumed RNG');}}).snapshot,result.snapshot);
}
console.log('Published Strike receipt regression passed');

assert.equal(classifyArchiveParent(undefined).reason,'archive-parent-missing');
assert.equal(classifyArchiveParent({type:'hazard',license:'ORC'}).reason,'non-npc-source');
assert.equal(classifyArchiveParent({type:'npc',license:'OGL'}).reason,'outside-current-import-license-policy');
assert.equal(classifyArchiveParent({type:'npc',license:'ORC',pack:'pathfinder-monster-core',system:{}}).reason,'existing-importer-rejects-source');
