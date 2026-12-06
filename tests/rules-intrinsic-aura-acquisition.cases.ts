import {verifyAuraCounteract} from './rules-aura-counteract.cases';
import {decodeEncounterCheckpoint,loadEncounterCheckpoint,saveEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import type {IntrinsicAuraCheckpointAuthority} from '../src/lib/rules/integration/reviewedIntrinsicAuras';
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import type {ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
import type {ReviewedAuraAuthority,ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import {reconcileReviewedIntrinsicAuras} from '../src/lib/rules/integration/reviewedIntrinsicAuras';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
export function verifyIntrinsicAuraAcquisition(actors:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,executableAura:ReviewedAuraApplication,bindings:ReviewedAuraChildBinding[],ally:Combatant){

{
 verifyAuraCounteract(actors,encounter,tileMap,executableAura,bindings,ally);
 const review={definition:executableAura.definition,bindings};
 const stamped=executableAura.source;
 const empty:ReviewedAuraAuthority={groups:[],applications:[]};
 const activate=(state:readonly Combatant[],authority:ReviewedAuraAuthority,census:readonly typeof stamped[])=>reconcileReviewedIntrinsicAuras(state,encounter,tileMap,authority,census,[review]);
 const first=activate(actors,empty,[stamped]);
 assert.equal(first.authority.groups.length,1);
 assert.equal(first.authority.groups[0].duration.kind,'encounter');
 assert.equal(liveCompiledModifiers(first.actors.find(a=>a.id===ally.id)!,'fortitude',undefined,{auraGroups:first.authority.groups,encounterId:encounter.id})[0].value,2);
 assert.deepEqual(activate(first.actors,first.authority,[stamped]),first);
 assert.throws(()=>activate(actors,empty,[{...stamped,fingerprint:'b'.repeat(64)}]),/Stale/);
 assert.throws(()=>activate(actors,empty,[stamped,stamped]),/Duplicate/);
 assert.throws(()=>activate(first.actors,first.authority,[{...stamped,acquisition:{...stamped.acquisition,activation:'unknown'}}]),/Unknown/);
 const removed=activate(first.actors,first.authority,[]);
 assert.equal(removed.authority.groups.length,0);
 assert.ok(removed.actors.every(a=>!a.compiledEffects));
 const inactive=activate(first.actors,first.authority,[{...stamped,acquisition:{...stamped.acquisition,activation:'inactive'}}]);
 assert.deepEqual(inactive,removed);
 assert.equal(activate(removed.actors,removed.authority,[stamped]).authority.groups[0].id,first.authority.groups[0].id);

 // A valid aura may have an anchor but no recipients. Such an empty
 // membership must not hide an expired clock, lost source or defeated origin.
 const entry=first.authority.applications[0];
 const anchorOnly={...entry,application:{...entry.application,definition:{...entry.application.definition,effects:entry.application.definition.effects.map(e=>({...e,includesSelf:false}))}}};
 const origin=actors.find(a=>a.id===entry.application.originId)!;
 const anchorGroup={...first.authority.groups[0],members:first.authority.groups[0].members.filter(m=>m.kind==='aura')};
 const solo=[origin];
 const emptyMembership=settleReviewedAuraBoundary(solo,encounter,tileMap,{groups:[anchorGroup],applications:[anchorOnly],nowSeconds:5});
 assert.equal(emptyMembership.authority.groups[0].members.length,1);
 assert.doesNotThrow(()=>reviewedAuraCheckClock(solo,encounter,tileMap,emptyMembership.authority));
 const expiredAuthority={...emptyMembership.authority,groups:[{...anchorGroup,duration:{kind:'elapsed' as const,expiresAtSeconds:6}}],nowSeconds:6};
 assert.throws(()=>reviewedAuraCheckClock(solo,encounter,tileMap,expiredAuthority),/Unsettled aura parent lifecycle/);
 assert.equal(settleReviewedAuraBoundary(solo,encounter,tileMap,expiredAuthority).authority.groups.length,0);
 assert.throws(()=>reviewedAuraCheckClock(solo,encounter,tileMap,{...emptyMembership.authority,applications:[{...anchorOnly,application:{...anchorOnly.application,source:{...anchorOnly.application.source,acquisition:{...anchorOnly.application.source.acquisition,activation:'inactive'}}}}]}),/Unsettled aura parent lifecycle/);
 assert.throws(()=>reviewedAuraCheckClock([{...origin,defeated:true}],encounter,tileMap,emptyMembership.authority),/Unsettled aura parent lifecycle/);
 assert.throws(()=>reviewedAuraCheckClock([],encounter,tileMap,emptyMembership.authority),/Unsettled aura parent lifecycle/);
 for(const nowSeconds of [NaN,Infinity,-1]){
  assert.throws(()=>reviewedAuraCheckClock(solo,encounter,tileMap,{...emptyMembership.authority,nowSeconds}),/Invalid aura elapsed clock/);
  assert.throws(()=>settleReviewedAuraBoundary(solo,encounter,tileMap,{...empty,nowSeconds}),/Invalid aura elapsed clock/);
 }
 // Real checkpoint decoder must reconstruct authority from the independent
 // acquisition census and geometry, then validate saved data without repairs.
 const input:IntrinsicAuraCheckpointAuthority={kind:'intrinsic-aura-census',census:[stamped],reviewed:[review]};
 const checkpoint:EncounterCheckpoint={version:1,identity:'intrinsic-fixture',snapshot:initialCombatantSnapshot(first.actors),ownerId:stamped.acquisition.ownerId,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active',auraGroups:[...first.authority.groups]};
 const decode=(saved:EncounterCheckpoint,authority=input)=>decodeEncounterCheckpoint(JSON.stringify(saved),checkpoint.identity,undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,authority);
 assert.deepEqual(decode(checkpoint),JSON.parse(JSON.stringify(checkpoint)));
 const reordered={...checkpoint,auraGroups:checkpoint.auraGroups!.map(g=>({...g,members:[...g.members].reverse()}))};
 assert.deepEqual(decode(reordered),JSON.parse(JSON.stringify(reordered)));
 assert.throws(()=>decode(checkpoint,{...input,census:[]}),/authoritative lifecycle|Unknown aura parent/);
 assert.throws(()=>decode({...checkpoint,auraGroups:[]}),/authoritative lifecycle/);
 assert.throws(()=>decode({...checkpoint,auraGroups:checkpoint.auraGroups!.map(g=>({...g,duration:{kind:'until-removed'}}))}),/authoritative lifecycle/);
 const altered=JSON.parse(JSON.stringify(checkpoint)) as EncounterCheckpoint;
 altered.snapshot.state.find(a=>a.id===ally.id)!.compiledEffects!.modifiers[0].member.value=99;
 assert.throws(()=>decode(altered),/forged aura child/);
 const missing={...checkpoint,snapshot:{...checkpoint.snapshot,state:checkpoint.snapshot.state.map(a=>a.id===ally.id?{...a,compiledEffects:undefined}:a)}};
 assert.throws(()=>decode(missing),/aura child/);
 const moved={...checkpoint,snapshot:{...checkpoint.snapshot,state:checkpoint.snapshot.state.map(a=>a.id===ally.id?{...a,x:5}:a)}};
 assert.throws(()=>decode(moved),/authoritative lifecycle/);
 const storage=new Map<string,string>();
 const port={getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>{storage.set(key,value);},removeItem:(key:string)=>{storage.delete(key);}};
 saveEncounterCheckpoint(port,'fixture',checkpoint,undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,input);
 const loaded=loadEncounterCheckpoint(port,'fixture',checkpoint.identity,undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,input);
 assert.equal(loaded.status,'loaded');
 assert.throws(()=>saveEncounterCheckpoint(port,'fixture',altered,undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,input),/forged aura child/);
 assert.deepEqual(JSON.parse(storage.get('fixture')!),JSON.parse(JSON.stringify(checkpoint)));
 console.log('Reviewed intrinsic aura acquisition and checkpoint: independent source census, exact groups and children, save/load and forged snapshot rejection.');

}

}
