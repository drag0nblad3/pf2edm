
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import type {EffectGroup} from '../src/lib/rules/effects/effectGroups';
import type {ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import type {ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
export function verifyAuraCheckpointBoundary({checkpoint,applied,executableAura,bindings,encounter,tileMap,actors,hero,ally,foe,outside,groups,absoluteAura}:{
 checkpoint:EncounterCheckpoint;applied:{actors:Combatant[];groups:EffectGroup[]};executableAura:ReviewedAuraApplication;bindings:ReviewedAuraChildBinding[];encounter:CombatEncounterData;tileMap:Map<string,GridTile>;actors:Combatant[];hero:Combatant;ally:Combatant;foe:Combatant;outside:Combatant;groups:EffectGroup[];absoluteAura:EffectGroup;
}){
const auraCheckpoint:EncounterCheckpoint={...checkpoint,snapshot:initialCombatantSnapshot(applied.actors),presentedReceipts:0,auraGroups:applied.groups};
const auraAuthority={groups:applied.groups,applications:[{application:executableAura,bindings}]};
const restoreAura=(saved:EncounterCheckpoint,authority=auraAuthority)=>decodeEncounterCheckpoint(JSON.stringify(saved),'fixture',undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,authority);
assert.deepEqual(restoreAura(auraCheckpoint),JSON.parse(JSON.stringify(auraCheckpoint)));
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(auraCheckpoint),'fixture'));
assert.throws(()=>restoreAura({...auraCheckpoint,auraGroups:[]}),/authoritative lifecycle/);
const staleGeometry={...auraCheckpoint,snapshot:{...auraCheckpoint.snapshot,state:auraCheckpoint.snapshot.state.map(a=>a.id===ally.id?{...a,x:4}:a)}};
assert.throws(()=>restoreAura(staleGeometry),/membership is not settled/);
const forgedChild=JSON.parse(JSON.stringify(auraCheckpoint)) as EncounterCheckpoint;
forgedChild.snapshot.state.find(a=>a.id===ally.id)!.compiledEffects!.modifiers[0].member.value=99;
assert.throws(()=>restoreAura(forgedChild),/forged aura child/);
assert.throws(()=>restoreAura(auraCheckpoint,{...auraAuthority,applications:[]}),/inventory/);

const turn=(actorId:string)=>({kind:'turn' as const,actorId,boundary:'start' as const});
const boundary=(state:readonly Combatant[],authority:import('../src/lib/rules/integration/reviewedAuraEffects').ReviewedAuraAuthority,event?:import('../src/lib/rules/effects/durations').DurationEvent)=>settleReviewedAuraBoundary(state,encounter,tileMap,authority,event);
const changed=boundary(applied.actors.map(a=>a.id===ally.id?{...a,x:4}:a.id===outside.id?{...a,x:1}:a),auraAuthority);
const mod=(state:typeof changed,id:string)=>liveCompiledModifiers(state.actors.find(a=>a.id===id)!,'fortitude',undefined,reviewedAuraCheckClock(state.actors,encounter,tileMap,state.authority));
assert.equal(mod(changed,ally.id).length,0);
assert.equal(mod(changed,outside.id)[0].value,2);
const half=boundary(changed.actors,changed.authority,turn(hero.id));
assert.deepEqual(half.authority.groups[0].duration,{kind:'turns',actorId:hero.id,boundary:'start',remaining:1});
assert.equal(mod(half,outside.id)[0].value,2);
const ended=boundary(half.actors,half.authority,turn(hero.id));
assert.equal(ended.authority.groups.length,0);
assert.equal(ended.authority.applications.length,0);
assert.equal(mod(ended,outside.id).length,0);
const unrelated=boundary(applied.actors,auraAuthority,turn(foe.id));
assert.deepEqual(unrelated.authority.groups,auraAuthority.groups);
const deleted=boundary(applied.actors.filter(a=>a.id!==hero.id),auraAuthority);
assert.equal(deleted.authority.groups.length,0);
assert.equal(mod(deleted,ally.id).length,0);
const endedEncounter=boundary(applied.actors,auraAuthority,{kind:'encounter-end',encounterId:encounter.id});
assert.equal(endedEncounter.authority.groups.length,0);
assert.throws(()=>boundary(applied.actors,auraAuthority,{kind:'encounter-end',encounterId:'foreign'}),/Foreign/);
const timed=boundary(actors,{groups:[absoluteAura],applications:auraAuthority.applications,nowSeconds:59});
assert.equal(mod(timed,ally.id).length,1);
assert.throws(()=>boundary(timed.actors,timed.authority,{kind:'time',nowSeconds:58}),/Reversed/);
const expired=boundary(timed.actors,timed.authority,{kind:'time',nowSeconds:60});
assert.equal(expired.authority.groups.length,0);
assert.equal(mod(expired,ally.id).length,0);
assert.throws(()=>reviewedAuraCheckClock(staleGeometry.snapshot.state,encounter,tileMap,auraAuthority),/membership is not settled/);
assert.equal(boundary(actors,{groups,applications:auraAuthority.applications}).authority.groups[0].members.length,3);
}
