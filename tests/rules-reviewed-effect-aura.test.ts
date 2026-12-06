import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import type {RuleSource,ActionDefinition,StateChange} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {EffectRegistry,type EffectInvocation} from '../src/lib/rules/core/effectRegistry';
import type {PreparedAction} from '../src/lib/rules/core/actionResolver';
import {buildRecipientEffectPlan} from '../src/lib/rules/integration/recipientEffectPlan.mjs';
import {registerCompiledRecipientPrimitives,applyCompiledRecipientChange,recipientEffectTarget} from '../src/lib/rules/integration/compiledRecipientEffect';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {collectReviewedLiveEffects,type ReviewedEffectApplication} from '../src/lib/rules/integration/reviewedLiveEffectApplications';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {buildCastOptions} from '../src/lib/spellcasting';
import {buildTileMap} from '../src/lib/combatEngine';
import {registerEffectGroup,appendEffectMembers,detachEffectMember,advanceEffectGroups,removeEffectGroup,type EffectGroup} from '../src/lib/rules/effects/effectGroups';
import {auraAnchor,planReviewedAuraMembership,type ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20} as unknown as Combatant;
const ally={...hero,id:'ally',name:'Ally',x:1,initiative:10};
const encounter={id:'effect-aura-fixture',gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:[]} as unknown as CombatEncounterData;
const tileMap=new Map<string,GridTile>();
const geometry={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id};
const revision='fixture-pinned',fingerprint='a'.repeat(64);
const source:RuleSource={id:'spell-effects:fixture',kind:'spell',name:'Fixture Blessing',origin:'archive@fixture'};
const definition:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',seconds:12,rounds:2},members:[
 {id:source.id+'/rule:0',kind:'modifier',selectors:['fortitude'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false},
 {id:source.id+'/rule:1',kind:'modifier',selectors:['will'],type:'circumstance',value:1,predicate:{option:'effect:trait:fear'},requiresEffectTraits:true}
]};
const spell:SpellEntry={id:'test:effect',name:'Synthetic Blessing',rank:1,actions:2,tradition:'arcane',targetType:'singleAlly',rangeFt:30,description:'Fixture',ruleStatus:'custom',traits:['manipulate','concentrate'],rankProfiles:[{rank:1,mode:'fixed',variants:[{actions:2,targetType:'singleAlly',rangeFt:30,compiledEffect:definition}]}]};
const casterProfile:SpellcasterProfile={name:'Fixture caster',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{1:1},slotsUsed:{},spells:[spell]};
const caster={...hero,spellcasters:[casterProfile]};
const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
const request=compiledEffectSpellRequest('cast:fixture',selection,ally.id);
const initial=initialCombatantSnapshot([caster,ally]);
const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{throw Error('Unexpected die');}});
assert.equal(cast.status,'completed');
if(cast.status!=='completed')throw Error('Missing compiled recipient cast');
assert.deepEqual(cast.receipt.events.filter(e=>e.type==='effect.outcome').map(e=>[e.data.effectId,e.data.status,e.data.outcome]),[['recipient','completed','eligible'],['apply','completed',undefined]]);
assert.equal(cast.status,'completed',JSON.stringify(cast));
const proof:ReviewedEffectApplication={requestId:request.id,originId:caster.id,recipientId:ally.id,rank:1,optionKey:selection.optionKey,spellSource:{id:spell.id,kind:'spell',name:spell.name},actionCost:2,revision,fingerprint,definition};
const snapshot=cast.snapshot;
const reviewed=collectReviewedLiveEffects(snapshot,[proof]);
assert.deepEqual(reviewed.issues,[]);assert.equal(reviewed.occurrences.length,2);
assert.ok(reviewed.occurrences.every(o=>o.ownership==='native-owned'&&o.acquisition.ownerId===ally.id&&o.acquisition.instanceId===request.id+':effect'));
const checkpoint:EncounterCheckpoint={version:1,identity:'fixture',snapshot,ownerId:hero.id,round:1,sequence:1,presentedReceipts:1,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
const restored=decodeEncounterCheckpoint(JSON.stringify(checkpoint),'fixture');
assert.deepEqual(collectReviewedLiveEffects(restored.snapshot,[proof]),reviewed);
assert.equal(collectReviewedLiveEffects(snapshot,[]).issues[0].code,'unreviewed-effect-application');
assert.equal(collectReviewedLiveEffects({...snapshot,receipts:[]},[proof]).issues[0].code,'missing-effect-receipt');
assert.equal(collectReviewedLiveEffects(snapshot,[{...proof,rank:2}]).issues[0].code,'missing-effect-receipt');
assert.equal(collectReviewedLiveEffects(snapshot,[{...proof,recipientId:'other'}]).issues[0].code,'unreviewed-effect-application');
assert.equal(collectReviewedLiveEffects(snapshot,[proof,proof]).issues[0].code,'invalid-effect-evidence');
assert.equal(collectReviewedLiveEffects(snapshot,[{...proof,spellSource:{...proof.spellSource,id:'other-spell'}}]).issues[0].code,'invalid-effect-receipt');
const copy=():RuleSnapshot<Combatant[]>=>JSON.parse(JSON.stringify(snapshot));
const wrongMember=copy();
wrongMember.state[1].compiledEffects!.modifiers[0].member.value=17;
assert.equal(collectReviewedLiveEffects(wrongMember,[proof]).issues[0].code,'stale-effect-member');
const incomplete=copy();
incomplete.state[1].compiledEffects!.groups[0].members=incomplete.state[1].compiledEffects!.groups[0].members.slice(1);
incomplete.state[1].compiledEffects!.modifiers.shift();
assert.equal(collectReviewedLiveEffects(incomplete,[proof]).issues[0].code,'incomplete-effect-members');
const tooLong=copy();const g=tooLong.state[1].compiledEffects!.groups[0];
g.duration={kind:'turns',actorId:hero.id,boundary:'start',remaining:3};
assert.equal(collectReviewedLiveEffects(tooLong,[proof]).issues[0].code,'invalid-effect-receipt');
const withoutDebit={...snapshot,receipts:snapshot.receipts.map(r=>({...r,changes:r.changes.filter(c=>c.type!=='spell.debit')}))};
assert.equal(collectReviewedLiveEffects(withoutDebit,[proof]).issues[0].code,'invalid-effect-receipt');
const half={...snapshot,state:snapshot.state.map(a=>tickLiveCompiledEffects(a,[hero.id],'start'))};
assert.deepEqual(collectReviewedLiveEffects(half,[proof]),reviewed);
const expired={...half,state:half.state.map(a=>tickLiveCompiledEffects(a,[hero.id],'start'))};
assert.deepEqual(collectReviewedLiveEffects(expired,[proof]),{occurrences:[],issues:[]});
assert.deepEqual(collectReviewedLiveEffects({...snapshot,state:snapshot.state.map(a=>tickLiveCompiledEffects(a,[ally.id],'start'))},[proof]),reviewed);

// Review-only native aura group membership planning, no new effect executor.
const auraSource:RuleSource={id:'feats:aura-fixture',kind:'feat',name:'Fixture Aura',origin:'archive@fixture'};
const aura:ReviewedAuraApplication={groupId:'aura:hero',originId:hero.id,source:{revision,fingerprint,acquisition:{ownerId:hero.id,instanceId:'feat:fixture',documentId:auraSource.id,kind:'intrinsic',activation:'active'}},
 definition:{occurrence:{source:auraSource,revision,path:'system.rules.0'},sourceFingerprint:fingerprint,rawFingerprint:'b'.repeat(64),reviewId:'fixture review',radiusFt:10,policy:'native-creature-sides-active-combatants',effects:[
 {target:{documentId:'spell-effects:ally',fingerprint,referenceId:auraSource.id+'/rule:0/ref:'+JSON.stringify(['effects',0,'uuid']),identity:'exact-id'},affects:'allies',includesSelf:true,events:['enter'],removeOnExit:true},
 {target:{documentId:'feat-effects:enemy',fingerprint,referenceId:auraSource.id+'/rule:0/ref:'+JSON.stringify(['effects',1,'uuid']),identity:'exact-id'},affects:'enemies',includesSelf:false,events:['enter'],removeOnExit:true}
 ]}};
const foe={...ally,id:'foe',side:'enemy' as const,x:2};
const outside={...ally,id:'outside',x:3};
const high={...ally,id:'high',zFt:15};
const actors=[hero,ally,foe,outside,high];
const group:EffectGroup={id:aura.groupId,ownerId:hero.id,sourceId:auraSource.id,duration:{kind:'turns',actorId:hero.id,boundary:'start',remaining:2},members:[auraAnchor(aura)]};
const groups=registerEffectGroup([],group);
const plan=(state:readonly Combatant[],gs:readonly EffectGroup[],tiles=tileMap,app=aura)=>planReviewedAuraMembership(state,encounter,tiles,gs,app);
const entered=plan(actors,groups);
assert.deepEqual(entered.issues,[]);
assert.deepEqual(entered.enter.map(i=>i.recipientId).sort(),['ally','foe','hero']);
assert.equal(entered.exit.length,0);
// The fixture simulates successful child application before registering
// exact links via the real group API; no gameplay effect is fabricated.
let settled=appendEffectMembers(groups,aura.groupId,entered.enter.map(i=>i.member));
assert.deepEqual(settled[0].duration,group.duration);
assert.equal(plan(actors,settled).enter.length,0);assert.equal(plan(actors,settled).retained.length,3);
assert.deepEqual(plan(actors,JSON.parse(JSON.stringify(settled))),plan(actors,settled));
const moved=actors.map(a=>a.id==='ally'?{...a,x:4}:a.id==='outside'?{...a,x:1}:a);
const change=plan(moved,settled);
assert.deepEqual(change.enter.map(i=>i.recipientId),['outside']);assert.deepEqual(change.exit.map(i=>i.recipientId),['ally']);
for(const i of change.exit)settled=detachEffectMember(settled,i.groupId,i.member);
settled=appendEffectMembers(settled,aura.groupId,change.enter.map(i=>i.member));
assert.equal(plan(moved,settled).enter.length,0);
assert.deepEqual(plan(actors,settled).enter.map(i=>i.recipientId),['ally']);
assert.deepEqual(plan(actors,settled).exit.map(i=>i.recipientId),['outside']);
const wall=buildTileMap([{x:1,y:0,terrain:'wall'}]);
assert.ok(!plan(actors,groups,wall).enter.some(i=>i.recipientId==='foe'));
const defeated=actors.map(a=>a.id===hero.id?{...a,defeated:true}:a);
assert.equal(plan(defeated,settled).exit.length,3);
assert.equal(plan(actors,[]).issues[0].code,'unbound-aura-group');
assert.equal(plan(actors,[{...group,ownerId:'foe'}]).issues[0].code,'unbound-aura-group');
assert.equal(plan(actors,[{...group,members:[...group.members,{kind:'modifier',entityId:'ally',occurrenceId:'foreign'}]}]).issues[0].code,'unknown-aura-member');
assert.equal(plan(actors,groups,tileMap,{...aura,definition:{...aura.definition,effects:[{...aura.definition.effects[0],events:['turn-start'] as unknown as ['enter']}]}}).issues[0].code,'unsupported-aura-review');
assert.equal(plan(actors,groups,tileMap,{...aura,definition:{...aura.definition,radiusFt:7}}).issues[0].code,'unsupported-aura-review');
assert.equal(planReviewedAuraMembership(actors,{...encounter,gridWidth:NaN},tileMap,groups,aura).issues[0].code,'invalid-aura-geometry');
assert.equal(plan([...actors,{...ally,id:'unknown-elevation',zFt:NaN}],groups).issues[0].code,'invalid-aura-geometry');
assert.equal(plan(actors,groups,tileMap,{...aura,source:{...aura.source,acquisition:{...aura.source.acquisition,ownerId:'foe'}}}).issues[0].code,'unsupported-aura-review');
const tick=advanceEffectGroups(settled,{kind:'turn',actorId:hero.id,boundary:'start'});
assert.equal(tick.active[0].duration.kind,'turns');assert.equal(tick.cleanup.length,0);
assert.equal(plan(moved,tick.active).retained.length,3);
const end=advanceEffectGroups(tick.active,{kind:'turn',actorId:hero.id,boundary:'start'});
assert.equal(end.active.length,0);assert.equal(end.cleanup[0].members.length,4);
assert.equal(removeEffectGroup(settled,aura.groupId,'other').cleanup.length,0);
assert.equal(removeEffectGroup(settled,aura.groupId,hero.id).cleanup[0].members.length,4);
console.log('Reviewed native effect receipt identity and aura planning passed: actual cast/debit/checkpoint, complete exact members, expiration, movement, elevation, blocked line, shared native clock, and fail-closed evidence.');

 
// Authoritative roster deletion and explicitly inactive acquisition must clean
// up only this application's exact links. Unknown ownership remains blocked.
const missingRecipient=plan(moved.filter(a=>a.id!=='outside'),settled);
assert.deepEqual(missingRecipient.issues,[]);
assert.deepEqual(missingRecipient.exit.map(i=>i.recipientId),['outside']);
assert.equal(missingRecipient.retained.length,2);
const deletedOrigin=plan(moved.filter(a=>a.id!==hero.id),settled);
assert.deepEqual(deletedOrigin.issues,[]);
assert.equal(deletedOrigin.enter.length,0);
assert.equal(deletedOrigin.exit.length,3);
const inactive={...aura,source:{...aura.source,acquisition:{...aura.source.acquisition,activation:'inactive' as const}}};
assert.equal(plan(moved,settled,tileMap,inactive).exit.length,3);
assert.equal(plan(moved,settled,tileMap,inactive).enter.length,0);
const unknown={...inactive,source:{...inactive.source,acquisition:{...inactive.source.acquisition,activation:'unknown' as const}}};
assert.equal(plan(moved,settled,tileMap,unknown).issues[0].code,'unsupported-aura-review');
const forgedMissing={...settled[0],members:[...settled[0].members,{kind:'other' as const,entityId:'missing',occurrenceId:'forged'}]};
assert.equal(plan(moved,[forgedMissing]).issues[0].code,'unknown-aura-member');
assert.equal(plan(moved,[{...group,duration:{kind:'sustained-turn',ownerId:'foe',remainingEnds:2,maximumStartsRemaining:10}}]).issues[0].code,'invalid-aura-clock');
// Two aura sources with the same definition have independent application IDs.
const secondAura={...aura,groupId:'aura:second'};
const secondGroup={...group,id:secondAura.groupId,members:[auraAnchor(secondAura)]};
const twoGroups=registerEffectGroup(settled,secondGroup);
const secondPlan=plan(moved,twoGroups,tileMap,secondAura);
assert.equal(secondPlan.enter.length,3);
assert.ok(secondPlan.enter.every(i=>i.groupId===secondAura.groupId&&!settled[0].members.some(m=>m.occurrenceId===i.member.occurrenceId)));
assert.equal(plan(moved,twoGroups,tileMap,inactive).exit.length,3);
assert.equal(plan(moved,twoGroups,tileMap,secondAura).enter.length,3);


// Exercise the shared event adapter on a real cast result plus a native scoped
// effect. Absolute events cannot decrement a turn clock or invent expiry.
import {advanceCombatOwnedEffects,tickCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {refreshScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
const ownedScope={ownerId:ally.id,sourceId:'source:clock-test',targetId:hero.id,option:'target:mark:fixture'};
const withElapsed={...snapshot.state[1],sourceScopedEffects:refreshScopedEffect([],ownedScope,{kind:'elapsed',expiresAtSeconds:60})};
const beforeElapsed=advanceCombatOwnedEffects(withElapsed,{kind:'time',nowSeconds:59});
assert.equal(beforeElapsed.sourceScopedEffects?.length,1);
assert.equal(liveCompiledModifiers(beforeElapsed,'fortitude')[0].value,2);
const afterElapsed=advanceCombatOwnedEffects(JSON.parse(JSON.stringify(beforeElapsed)),{kind:'time',nowSeconds:60});
assert.equal(afterElapsed.sourceScopedEffects?.length,0);
assert.equal(liveCompiledModifiers(afterElapsed,'fortitude')[0].value,2);
assert.equal(advanceCombatOwnedEffects(afterElapsed,{kind:'time',nowSeconds:60}).sourceScopedEffects?.length,0);
const timedPair={...snapshot.state[1],sourceScopedEffects:refreshScopedEffect([],ownedScope,{kind:'turns',actorId:hero.id,boundary:'start',remaining:2})};
const tickPair=tickCombatOwnedEffects(timedPair,[hero.id,hero.id],'start');
assert.deepEqual(tickPair.sourceScopedEffects?.[0].duration,{kind:'turns',actorId:hero.id,boundary:'start',remaining:1});
assert.equal(tickPair.compiledEffects?.groups[0].duration.kind,'turns');
assert.equal((tickPair.compiledEffects?.groups[0].duration as {remaining:number}).remaining,1);
const boardTick=tickConditionDurations([snapshot.state[0],timedPair],[hero.id],'start').combatants[1];
assert.deepEqual(boardTick.sourceScopedEffects,tickPair.sourceScopedEffects);
assert.deepEqual(boardTick.compiledEffects,tickPair.compiledEffects);
const pairExpired=tickCombatOwnedEffects(boardTick,[hero.id],'start');
assert.equal(pairExpired.compiledEffects,undefined);
assert.equal(pairExpired.sourceScopedEffects?.length,0);
assert.throws(()=>advanceCombatOwnedEffects(withElapsed,{kind:'time',nowSeconds:Infinity}),/Invalid duration event/);


// A compiled modifier must have exactly one active parent membership; elapsed
// effects require an explicit clock even before the next expiry sweep.
import {activateCompiledEffect,emptyCompiledEffects} from '../src/lib/rules/effects/compiledEffects';
const projectedActor=snapshot.state[1];
const orphan={...projectedActor,compiledEffects:{...projectedActor.compiledEffects!,groups:[]}};
assert.equal(liveCompiledModifiers(orphan,'fortitude').length,0);
const doubled={...projectedActor,compiledEffects:{...projectedActor.compiledEffects!,modifiers:[...projectedActor.compiledEffects!.modifiers,...projectedActor.compiledEffects!.modifiers]}};
assert.equal(liveCompiledModifiers(doubled,'fortitude').length,0);
const absentMember={...projectedActor,compiledEffects:{...projectedActor.compiledEffects!,groups:projectedActor.compiledEffects!.groups.map(g=>({...g,members:[]}))}};
assert.equal(liveCompiledModifiers(absentMember,'fortitude').length,0);
const absoluteEffect=activateCompiledEffect(emptyCompiledEffects(),definition,{id:'absolute-fixture',originId:hero.id,recipientId:ally.id,clock:{kind:'elapsed',nowSeconds:100}});
const absoluteActor={...ally,compiledEffects:absoluteEffect};
assert.equal(liveCompiledModifiers(absoluteActor,'fortitude').length,0);
assert.equal(liveCompiledModifiers(absoluteActor,'fortitude',undefined,{nowSeconds:111})[0].value,2);
assert.equal(liveCompiledModifiers(absoluteActor,'fortitude',undefined,{nowSeconds:112}).length,0);
const absoluteAura:EffectGroup={...group,duration:{kind:'elapsed',expiresAtSeconds:60}};
assert.equal(planReviewedAuraMembership(moved,encounter,tileMap,[absoluteAura],aura).issues[0].code,'unknown-aura-clock');
assert.equal(planReviewedAuraMembership(moved,encounter,tileMap,[absoluteAura],aura,59).enter.length,3);
assert.equal(planReviewedAuraMembership(moved,encounter,tileMap,[absoluteAura],aura,60).enter.length,0);
const absoluteSettled={...settled[0],duration:{kind:'elapsed' as const,expiresAtSeconds:60}};
assert.equal(planReviewedAuraMembership(moved,encounter,tileMap,[absoluteSettled],aura,60).exit.length,3);

import {settleReviewedAuraChildren,removeReviewedAuraApplication,type ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
// One fully reviewed, modifier-only, while-inside dependency.
const executableAura:ReviewedAuraApplication={...aura,definition:{...aura.definition,effects:[aura.definition.effects[0]]}};
const childTarget=executableAura.definition.effects[0].target;
const childSource:RuleSource={...source,id:childTarget.documentId};
const childDef:CompiledEffectDefinition={source:childSource,duration:{kind:'until-removed'},members:[{...definition.members[0],id:childSource.id+'/rule:0'}]};
const bindings:ReviewedAuraChildBinding[]=[{referenceId:childTarget.referenceId,fingerprint:childTarget.fingerprint,revision,definition:childDef}];
const execute=(state:readonly Combatant[],parents:readonly EffectGroup[],app=executableAura,now?:number)=>settleReviewedAuraChildren(state,encounter,tileMap,parents,app,bindings,now);
const actorFor=(state:readonly Combatant[],id:string)=>state.find(a=>a.id===id)!;
const auraMods=(state:readonly Combatant[],parents:readonly EffectGroup[],id:string,nowSeconds?:number)=>liveCompiledModifiers(actorFor(state,id),'fortitude',undefined,{auraGroups:parents,nowSeconds});
const applied=execute(actors,groups);
assert.equal(auraMods(applied.actors,applied.groups,ally.id)[0].value,2);
assert.equal(auraMods(applied.actors,applied.groups,foe.id).length,0);
assert.equal(liveCompiledModifiers(actorFor(applied.actors,ally.id),'fortitude').length,0);
assert.equal(execute(JSON.parse(JSON.stringify(applied.actors)),JSON.parse(JSON.stringify(applied.groups))).plan.enter.length,0);
const movedApplied=execute(applied.actors.map(a=>a.id===ally.id?{...a,x:4}:a.id===outside.id?{...a,x:1}:a),applied.groups);
assert.equal(actorFor(movedApplied.actors,ally.id).compiledEffects,undefined);
assert.equal(auraMods(movedApplied.actors,movedApplied.groups,outside.id)[0].value,2);
const duplicateApp={...executableAura,groupId:'aura:duplicate'};
const duplicateParent={...group,id:duplicateApp.groupId,members:[auraAnchor(duplicateApp)]};
const overlapping=execute(applied.actors,registerEffectGroup(applied.groups,duplicateParent),duplicateApp);
const both=auraMods(overlapping.actors,overlapping.groups,ally.id);
assert.equal(both.length,2);
assert.equal(stackModifiers(both).total,2);
const removedFirst=removeReviewedAuraApplication(overlapping.actors,encounter,tileMap,overlapping.groups,executableAura,bindings);
assert.equal(auraMods(removedFirst.actors,removedFirst.groups,ally.id).length,1);
assert.equal(auraMods(removedFirst.actors,removedFirst.groups,ally.id)[0].value,2);
const ended=removeReviewedAuraApplication(removedFirst.actors,encounter,tileMap,removedFirst.groups,duplicateApp,bindings);
assert.equal(actorFor(ended.actors,ally.id).compiledEffects,undefined);
assert.equal(ended.groups.length,0);
const deleted=execute(applied.actors.filter(a=>a.id!==hero.id),applied.groups);
assert.equal(actorFor(deleted.actors,ally.id).compiledEffects,undefined);
assert.equal(auraMods(applied.actors,[],ally.id).length,0);
const timed=execute(actors,[absoluteAura],executableAura,59);
assert.equal(auraMods(timed.actors,timed.groups,ally.id,59).length,1);
assert.equal(auraMods(timed.actors,timed.groups,ally.id,60).length,0);
assert.equal(execute(timed.actors,timed.groups,executableAura,60).plan.exit.length,2);
assert.throws(()=>execute(applied.actors.map(a=>a.id===ally.id?{...a,compiledEffects:undefined}:a),applied.groups),/Missing or mismatched/);
assert.throws(()=>settleReviewedAuraChildren(actors,encounter,tileMap,groups,executableAura,[{...bindings[0],fingerprint:'wrong'}]),/stale/);

import {verifyAuraCheckpointBoundary} from './rules-aura-boundary-fixtures';
verifyAuraCheckpointBoundary({checkpoint,applied,executableAura,bindings,encounter,tileMap,actors,hero,ally,foe,outside,groups,absoluteAura});

import {verifyIntrinsicAuraAcquisition} from './rules-intrinsic-aura-acquisition.cases';
verifyIntrinsicAuraAcquisition(actors,encounter,tileMap,executableAura,bindings,ally);

import {verifyAuraImmunity} from './rules-aura-immunity.cases';
verifyAuraImmunity(actors,encounter,tileMap,executableAura,bindings,groups,hero,ally);

import {verifyPaidAuraCast} from './rules-paid-aura-cast.cases';
verifyPaidAuraCast(actors,encounter,tileMap,executableAura,bindings,hero,ally,outside);

/** Native compiled-effect application can be reused across target-local
 * graph occurrences. This fixture does not authorize any published area cast. */
const scopeDefinition:ActionDefinition={id:'fixture:area-effect',source,traits:{},costs:[],target:{kind:'creature',min:3,max:3},automation:'automated',effects:buildRecipientEffectPlan({scope:'target'})};
const scopeInstance={id:'fixture:area-effect-cast',rootId:'fixture:area-effect-cast',actionId:scopeDefinition.id,actorId:hero.id,mode:'ordinary' as const};
const scopeAction:PreparedAction={definition:scopeDefinition,context:{actorId:hero.id,targetIds:[hero.id,ally.id,foe.id],source,actionId:scopeDefinition.id,traits:{},options:[],facts:{},instance:scopeInstance},costs:[],modifiers:[],exceptions:[]};
const scopeBinding={definition,encounterId:encounter.id,turnOwnerId:hero.id,changeType:'fixture.compiled-effect'};
const scopeRegistry=new EffectRegistry<Combatant[]>();
registerCompiledRecipientPrimitives(scopeRegistry,{targetScoped:true,bind:()=>scopeBinding,eligibility:(_s,v)=>({outcome:recipientEffectTarget(v)===foe.id?'immune':'eligible',events:[]})});
const scopeInvocation=(id:string):EffectInvocation=>({action:scopeAction,effect:scopeDefinition.effects[1],index:1,targetId:id,occurrenceId:JSON.stringify([scopeInstance.id,'apply',id])});
const scopeMutate=(state:readonly Combatant[],c:StateChange)=>applyCompiledRecipientChange(state,c,scopeInvocation(c.entityId),scopeBinding);
const scopePorts=scopeRegistry.ports(scopeMutate),scopeActors=[hero,ally,foe];
assert.deepEqual(scopePorts.effectSupport!(scopeActors,scopeAction),[]);
const scopeResult=scopePorts.resolvePhased!(scopeActors,scopeAction,{next:()=>{throw Error('Unexpected scoped roll');}});
assert.equal(scopeResult.status,'continue');
if(scopeResult.status!=='continue')throw Error('Scoped effect failed');
assert.deepEqual(scopeResult.changes.map(c=>c.entityId),[hero.id,ally.id]);
assert.equal(new Set(scopeResult.changes.map(c=>c.id)).size,2);
const scopeApplied=scopeResult.changes.reduce<Combatant[]>((s,c)=>scopeMutate(s,c),scopeActors);
assert.deepEqual(scopeApplied.map(x=>x.compiledEffects?.groups.length??0),[1,1,0]);
assert.deepEqual(scopeApplied.slice(0,2).map(x=>x.compiledEffects!.groups[0].id),[hero.id,ally.id].map(id=>JSON.stringify([scopeInstance.id,'effect',id])));
assert.throws(()=>scopeMutate(scopeActors,{...scopeResult.changes[0],entityId:ally.id}),/Invalid compiled recipient receipt/);
assert.throws(()=>recipientEffectTarget(scopeInvocation('outside-target-list')),/Unbound target/);
const oldScopeRegistry=new EffectRegistry<Combatant[]>();
registerCompiledRecipientPrimitives(oldScopeRegistry,{bind:()=>scopeBinding,eligibility:()=>({outcome:'eligible',events:[]})});
assert.ok(oldScopeRegistry.support(scopeActors,scopeAction).some(i=>i.code==='unsupported-effect-scope'));
