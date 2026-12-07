import assert from 'node:assert/strict';
import {classifyReference} from '../scripts/primitive-canonical-reference-wiring.mjs';
import {exactStrikeWeapon,normalizedStrikePackets,verifyStrikeReceipt,classifyMissingParent,classifyArchiveParent,strikeFixtureTargetPosition} from '../scripts/primitive-strike-gameplay-sweep.ts';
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
const fixtureActor={x:1,y:2,size:'Tiny',conditions:[]};
assert.deepEqual(strikeFixtureTargetPosition(fixtureActor,{isRanged:false,reachFt:5}),{x:1,y:2});
assert.deepEqual(strikeFixtureTargetPosition(fixtureActor,{isRanged:false,reachFt:10}),{x:2,y:2});
assert.deepEqual(strikeFixtureTargetPosition(fixtureActor,{isRanged:true,reachFt:5}),{x:2,y:2});
assert.deepEqual(strikeFixtureTargetPosition({...fixtureActor,size:'Gargantuan',spaceSquares:6},{isRanged:false,reachFt:5}),{x:7,y:2});
console.log('Exact reference, Strike identity and native fixture geometry regressions passed');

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

import {referenceOwner,collectGrantNode,probeGrantClosure} from '../scripts/primitive-reference-owner-wiring.mjs';
const grantRow={id:'feats:root',name:'Root',type:'feat',parentId:null,sourceFingerprint:'a'.repeat(64),operations:[{evidence:'system.rules.0',input:{fields:{key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.child'}}}]};
const child={id:'feats:child',type:'feat',parentId:null,name:'Child',sourceFingerprint:'b'.repeat(64)};
const edge={kind:'structured-reference',path:['system','rules',0,'uuid'],reference:'Compendium.pf2e.feats-srd.Item.child'};
const identity={stage:'canonical-identity-bound',targetId:child.id};
const owner=referenceOwner(grantRow,edge,identity,child);
assert.equal(owner.stage,'literal-grant-candidate');
assert.equal(referenceOwner(grantRow,{...edge,kind:'inline-uuid'},identity,child).stage,'semantic-review');
assert.equal(referenceOwner(grantRow,edge,identity,{...child,type:'effect'}).code,'grant-owner-kind');
assert.equal(referenceOwner(grantRow,edge,{stage:'unresolved-identity'},child).stage,'identity-not-bound');
const rootNode=collectGrantNode(grantRow,[{edge,result:identity,owner}]),childNode=collectGrantNode(child,[]);
const graph=new Map([[rootNode.id,rootNode],[childNode.id,childNode]]);
const closure=probeGrantClosure(rootNode.id,graph);
assert.equal(closure.stage,'native-closure-fixture');
assert.deepEqual(closure.nodes.find(n=>n.sourceId===child.id).paths,[[rootNode.id,child.id]]);
assert.equal(closure.productionActivated,false);assert.equal(closure.inventoryComplete,false);
assert.equal(probeGrantClosure(rootNode.id,new Map([[rootNode.id,rootNode]])).stage,'closure-blocked');
assert.equal(probeGrantClosure(rootNode.id,new Map([[rootNode.id,rootNode],[child.id,{...childNode,grants:[{id:'cycle',targetId:rootNode.id,minLevel:0}]}]])).stage,'closure-blocked');
const unresolved=collectGrantNode(grantRow,[]);
assert.ok(unresolved.blockers.includes('unbound-grant-occurrence'));
console.log('Canonical reference owner and native grant closure tests passed');

import {saveRouteEvidence,summarizeSaveRouteEvidence} from '../scripts/primitive-save-route-diagnostics.mjs';
const saveRow={id:'spells:fixture',name:'Save fixture',proseCoverage:{unresolvedClauses:1}};
const rawSave={id:saveRow.id,type:'spell',parentId:null,system:{time:{value:'2'},defense:{save:{basic:true,statistic:'reflex'}},area:{type:'burst',value:20},range:{value:'60 feet'},duration:{value:'1 minute',sustained:true},damage:{a:{formula:'2d6',type:'fire',kinds:['damage']},b:{formula:'1d4',type:'acid',category:'persistent',kinds:['damage']}},heightening:{type:'interval',area:5}}};
const routeSpell={manualOnly:true,actions:2,targetType:'aoeBurst',rangeFt:60,ruleStatus:'resolved'};
const routePlans=[{operations:[{type:'check.save'},{type:'damage.apply'},{type:'damage.apply'}],declarations:[],issues:[]},{operations:[],declarations:[],issues:[{primitive:'movement.forced',code:'unsupported'}]}];
const evidence=saveRouteEvidence(rawSave,saveRow,routeSpell,routePlans,false);
assert.deepEqual(evidence.runtimeFlags,['manual-only','missing-exact-reviewed-admission','missing-outcome-profile','missing-save-statistic']);
assert.ok(evidence.sourceFlags.includes('sustained-lifecycle'));
assert.ok(evidence.sourceFlags.includes('multiple-packets'));
assert.ok(evidence.sourceFlags.includes('nonordinary-packet'));
assert.ok(evidence.sourceFlags.includes('scaling-area'));
assert.deepEqual(evidence.operations,['check.save','damage.apply']);
assert.equal(evidence.productionActivated,false);
assert.throws(()=>saveRouteEvidence({...rawSave,id:'spells:other'},saveRow,routeSpell,routePlans,false),/identity mismatch/);
const backlog=summarizeSaveRouteEvidence([
 {...saveRow,rank:1,stage:'route',mechanicalEvidence:evidence},
 {id:'other',name:'Other',rank:2,stage:'targeting',mechanicalEvidence:evidence},
 {id:'passed',stage:'gateway-executed',mechanicalEvidence:evidence},
 {id:'no-evidence',stage:'source-identity'}
]);
assert.equal(backlog.blocked,3);assert.equal(backlog.withEvidence,2);assert.equal(backlog.withoutEvidence,1);
assert.deepEqual(backlog.buckets.find(b=>b.key==='operation:damage.apply').byStage,{route:1,targeting:1});
assert.equal(backlog.buckets.find(b=>b.key==='compiler:movement.forced/unsupported').sources,2);
assert.throws(()=>summarizeSaveRouteEvidence([{id:'x',stage:'route'},{id:'x',stage:'route'}]),/Duplicate/);
console.log('Save route evidence separates observed gates and overlapping mechanical demand without promoting candidates');

import {outcomeOwnerEvidence} from '../scripts/primitive-save-route-diagnostics.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const outcomeSteps=Object.fromEntries([['criticalSuccess',0],['success',.5],['failure',1],['criticalFailure',2]].map(([degree,multiplier])=>[degree,[{clauseKey:degree,steps:[multiplier===0?{primitive:'composition.branch',input:{recipient:'recipient',outcome:'unaffected'}}:{primitive:'damage.combat-application',input:{recipient:'recipient',multiplier,damageBinding:'owning-action-damage'}}]}]]));
const outcomeSegment={kind:'outcomes',section:null,heightened:null,list:null,branches:outcomeSteps,unresolved:[]};
const linkedRow={...saveRow,type:'spell',parentId:null,sourceFingerprint:'a'.repeat(64),operations:[{primitive:'check.roll',evidence:'system.defense.save',input:{statistic:'reflex',basic:false}}],compositionReview:{layers:[{sourceLayer:'base',localizationKey:null,key:'base',segments:[outcomeSegment]}]}};
const linked=outcomeOwnerEvidence(linkedRow);
assert.equal(linked.full,1);assert.equal(linked.blocks[0].owner,'structured-source-save');
assert.ok(linked.blocks[0].operations.includes('damage.scale-owning'));
const partial=outcomeOwnerEvidence({...linkedRow,compositionReview:{layers:[{...linkedRow.compositionReview.layers[0],segments:[{...outcomeSegment,unresolved:[{degree:'failure'}]}]}]}});
assert.equal(partial.full,0);assert.equal(partial.partial,1);assert.deepEqual(partial.blocks[0].unresolvedDegrees,['failure']);
const ambiguous=outcomeOwnerEvidence({...linkedRow,compositionReview:{layers:[{...linkedRow.compositionReview.layers[0],segments:[outcomeSegment,outcomeSegment]}]}});
assert.equal(ambiguous.unlinked,2);assert.equal(ambiguous.full,0);
const localPlans=Object.values(outcomeSteps).flat().map(c=>compilePrimitiveSteps(c.steps));
const linkedEvidence=saveRouteEvidence(rawSave,linkedRow,routeSpell,localPlans,false);
assert.ok(linkedEvidence.ownerFlags.includes('clause-local-scope-error'));
assert.ok(linkedEvidence.ownerFlags.includes('complete-owner-bound-table'));
assert.ok(linkedEvidence.scopeIssues.length>0);
assert.equal(linkedEvidence.compilerIssues.length,0);
assert.equal(linkedEvidence.productionActivated,false);
const linkedBacklog=summarizeSaveRouteEvidence([{...linkedRow,rank:1,stage:'route',mechanicalEvidence:linkedEvidence}]);
assert.equal(linkedBacklog.buckets.find(b=>b.key==='outcome:complete-owner-bound-table').sources,1);
assert.equal(linkedBacklog.buckets.find(b=>b.key==='outcome-operation:damage.scale-owning').sources,1);
assert.ok(!linkedBacklog.buckets.some(b=>b.key.startsWith('compiler:')&&b.key.endsWith('/outcome-scope-required')));
console.log('Outcome-owner diagnostics preserve complete, partial and ambiguous evidence without promoting a source');
