import assert from 'node:assert/strict';
import {readReviewedAfflictionProfiles,readReviewedAfflictionExposureBindings} from '../scripts/primitive-reviewed-affliction-stages.mjs';
import {composeReviewedStrikeRiders} from '../src/lib/rules/integration/reviewedStrikeRiders.ts';
import {bindReviewedAfflictionStrikeOwner,bindReviewedAfflictionStrikePart} from '../src/lib/rules/integration/reviewedAfflictionExposure.ts';
import {lookupCreature,instantiateCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
const profiles=readReviewedAfflictionProfiles(),links=readReviewedAfflictionExposureBindings();
const binding=links.bindings.find(b=>b.parentId.startsWith('pathfinder-monster-core-2:'));
const profile=profiles.find(p=>p.sourceId===binding.sourceId);
// Real published source retains its exact weapon and damage traits.
const zebub=lookupCreature(binding.parentId);assert.ok(zebub);
const enemy=instantiateCreature({compendiumId:zebub.id,id:'affliction-origin',spawnX:1,spawnY:1});
const original=enemy.weapons.find(w=>binding.weaponId===binding.parentId+'/item:'+w.id);assert.ok(original);
assert.ok(original.traits.includes('unholy'));assert.ok(original.traits.includes('magical'));
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Affliction target',attachCompanion:false});
const encounter={id:'affliction-dispatch-fixture',title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:2,y:1}],ambientLight:'bright',enemies:[enemy]};
const actors=initializeCombatants([sheet],encounter,[]);
const origin=actors.find(a=>a.sourceEnemyId==='affliction-origin'),recipient=actors.find(a=>a.side==='pc');
const clock={campaign:{activeSessionId:'fixture',completedSessions:[]},active:{sessionId:'fixture',clock:{totalMinutes:0}},previousSeconds:0};
const fixtureWeapon={...original,traits:['finesse'],attackBonus:100};
const fixtureOrigin={...origin,weapons:[fixtureWeapon],actionsRemaining:3,attacksThisTurn:0};
const target={...recipient,x:2,y:1,reactionAvailable:false,currentHp:100,maxHp:100,saves:{...recipient.saves,fortitude:-50}};
const owner=bindReviewedAfflictionStrikeOwner({profile,binding,clock,owns:(_s,a,w,t)=>a.id===origin.id&&t.id===recipient.id&&w.id===original.id,authorize:()=>({ordinaryRollAuthorized:true,originTraits:[]})});
const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id,reviewedStrikeRiders:owner}};
const actual=initialCombatantSnapshot([{...origin,actionsRemaining:3,attacksThisTurn:0},target]);
const req=strikeRequest('actual-zebub',origin.id,target.id,original.id);
const admitted=previewBasicAction(actual,req,geometry);
assert.equal(admitted.route,'resolver');assert.equal(admitted.result.allowed,true,JSON.stringify(admitted));
let nativeDraws=0;
const native=dispatchCombatAction(actual,req,0,geometry,{next:()=>{nativeDraws++;return nativeDraws===1?0.99:0;}});
assert.equal(native.route.route,'resolver');assert.equal(native.route.result.status,'completed',JSON.stringify(native.route));
const nativeReceipt=native.snapshot.receipts.at(-1);
assert.equal(nativeReceipt.changes.filter(c=>c.type==='affliction.exposure').length,1);
const damage=nativeReceipt.changes.find(c=>c.type==='strike.damage');
assert.equal(damage.data.damageSource.magical,true);
assert.equal(damage.data.damageSource.sanctification,'unholy');
assert.equal(nativeReceipt.events.filter(e=>e.type==='check.degree'&&e.data.sourceId===profile.sourceId).length,1);
assert.equal(native.snapshot.state.find(a=>a.id===origin.id).actionsRemaining,2);
const mixed=initialCombatantSnapshot([{...origin,actionsRemaining:3,weapons:[{...original,traits:[...original.traits,'holy']}]},target]);
assert.equal(previewBasicAction(mixed,req,geometry).result.allowed,false);
// Deliberately synthetic, trait-compatible fixture: tests actual resolver
// plumbing, not the published source's mechanical completeness or activation.
const before=initialCombatantSnapshot([fixtureOrigin,target]),request={...req,id:'compatible-rider-fixture'};
const preview=previewBasicAction(before,request,geometry);
assert.equal(preview.route,'resolver');assert.equal(preview.result.allowed,true,JSON.stringify(preview));
let draws=0;
const result=dispatchCombatAction(before,request,0,geometry,{next:()=>{draws++;return draws===1?0.99:0;}});
assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
const receipt=result.snapshot.receipts.at(-1);
assert.equal(receipt.changes.filter(c=>c.type==='affliction.exposure').length,1);
assert.equal(receipt.events.filter(e=>e.type==='check.degree'&&e.data.sourceId===profile.sourceId).length,1);
assert.equal(result.snapshot.state.find(a=>a.id===origin.id).actionsRemaining,2);
assert.equal(result.snapshot.state.find(a=>a.id===origin.id).attacksThisTurn,1);
assert.equal(before.state.find(a=>a.id===origin.id).actionsRemaining,3);
const replay=dispatchCombatAction(result.snapshot,request,0,geometry,{next:()=>{throw Error('Replay consumed RNG');}});
assert.deepEqual(replay.snapshot,result.snapshot);
const noOwner={...geometry,strike:{...geometry.strike,reviewedStrikeRiders:undefined}};
assert.equal(previewBasicAction(before,request,noOwner).result.allowed,false);
console.log('Native root Strike dispatcher commits an opted-in compatible rider with normal payment, damage and replay; published unmodified Zebub also executes with explicit fixture authority');

 // Synthetic two-rider fixture: a genuine existing affliction part plus a
 // deterministic second marker. Never advertise this as a published weapon.
const compoundWeapon={...fixtureWeapon,attackEffects:[binding.effectSlug,'fixture-secondary']};
const compoundBefore=initialCombatantSnapshot([{...fixtureOrigin,weapons:[compoundWeapon]},target]);
const compoundRequest={...request,id:'compound-rider-fixture'};
const afflictionPart=bindReviewedAfflictionStrikePart({profile,binding,clock,
 owns:(_s,a,w,t)=>a.id===origin.id&&t.id===recipient.id&&w.id===compoundWeapon.id&&w.attackEffects.length===2&&w.attackEffects.includes('fixture-secondary'),
 authorize:()=>({ordinaryRollAuthorized:true,originTraits:[]})});
const markerSource={id:'fixture-secondary',kind:'creature',name:'Fixture secondary rider'};
const secondary={
 supports:(_s,a,w,t)=>a.id===origin.id&&w.id===compoundWeapon.id&&w.attackEffects.length===2&&t.id===target.id,
 ownsChange:c=>c.type==='fixture.secondary'&&c.source.id===markerSource.id,
 apply:(state,c)=>state.map(a=>a.id===c.entityId?{...a,tempHp:a.tempHp+1}:a),
 settle:(state,r,h)=>{
  assert.equal(h.changes.filter(c=>c.type==='affliction.exposure').length,1,'Prior part must be settled first');
  assert.ok(state.find(a=>a.id===target.id));
  return {changes:[{id:r.id+':secondary',type:'fixture.secondary',entityId:target.id,source:markerSource,data:{}}],events:[],trace:[]};
 }
};
const secondaryPart={effectSlugs:['fixture-secondary'],authority:secondary};
assert.throws(()=>composeReviewedStrikeRiders([afflictionPart,afflictionPart]),/overlapping/);
const composed=composeReviewedStrikeRiders([afflictionPart,secondaryPart]);
const compoundGeometry={...geometry,strike:{...geometry.strike,reviewedStrikeRiders:composed}};
assert.equal(previewBasicAction(compoundBefore,compoundRequest,geometry).result.allowed,false,'Single-rider authority cannot admit compound weapon');
const partialGeometry={...geometry,strike:{...geometry.strike,reviewedStrikeRiders:composeReviewedStrikeRiders([afflictionPart])}};
assert.equal(previewBasicAction(compoundBefore,compoundRequest,partialGeometry).result.allowed,false,'Incomplete coverage rejected');
assert.equal(previewBasicAction(compoundBefore,compoundRequest,compoundGeometry).result.allowed,true);
let compoundDraws=0;
const compound=dispatchCombatAction(compoundBefore,compoundRequest,0,compoundGeometry,{next:()=>++compoundDraws===1?0.99:0});
assert.equal(compound.route.result.status,'completed',JSON.stringify(compound.route));
const compoundReceipt=compound.snapshot.receipts.at(-1);
assert.equal(compoundReceipt.changes.filter(c=>c.type==='affliction.exposure').length,1);
assert.equal(compoundReceipt.changes.filter(c=>c.type==='fixture.secondary').length,1);
assert.equal(compound.snapshot.state.find(a=>a.id===origin.id).actionsRemaining,2);
assert.equal(compound.snapshot.state.find(a=>a.id===origin.id).attacksThisTurn,1);
assert.equal(compound.snapshot.state.find(a=>a.id===target.id).tempHp,1);
assert.deepEqual(dispatchCombatAction(compound.snapshot,compoundRequest,0,compoundGeometry,{next:()=>{throw Error('Compound replay consumed RNG');}}).snapshot,compound.snapshot);
console.log('Compound rider fixture settles disjoint ordered effects in one native transaction; incomplete coverage rejects');
