import assert from 'node:assert/strict';
import type { RuleContext, RuleSource } from '../src/lib/rules/core/contracts';
import { evaluateRuntimePredicate, projectOwnedModifiers, reconcileOwnedStatistic, runtimeFact, sourceOccurrenceId,
  type OwnedModifier, type RuntimeContext } from '../src/lib/rules/core/runtimeOwnership';

const source: RuleSource = { id:'feat:fixture', name:'Fixture', kind:'feat', origin:'archive@revision:fixture' };
const context: RuleContext = { actorId:'caster', targetIds:['recipient','other'], actionId:'spell:fixture', source,
  traits:{effect:[{id:'fear'}]}, options:['effect:trait:fear'], facts:{rank:3, 'target:distance':15},
  roll:{id:'save:1',kind:'save',selector:'will',subjectId:'recipient',opposingId:'caster'} };
const scope: RuntimeContext = {context, selectors:['will','saving-throw'], knownOptions:['effect:trait:fear','effect:trait:poison'],
  completeTraits:['effect'], itemInstanceId:'sword:1'};
const row: OwnedModifier = { occurrence:{source, revision:'pinned', path:'rule:0'},
  acquisition:{ownerId:'recipient',instanceId:'acquired:1',documentId:source.id,kind:'grant',activation:'active'},
  modifier:{source,id:'rule:0',selector:'saving-throw',type:'status',value:1,predicate:{option:'effect:trait:fear'}},
  ownership:'disjoint' };
const id = sourceOccurrenceId(row.occurrence,row.acquisition);
assert.equal(evaluateRuntimePredicate({not:{option:'effect:trait:poison'}},scope),true);
assert.equal(evaluateRuntimePredicate({not:{option:'unmapped'}},scope),undefined);
assert.equal(evaluateRuntimePredicate({any:[{option:'effect:trait:fear'},{option:'unmapped'}]},scope),undefined);
assert.equal(evaluateRuntimePredicate({not:{fact:'absent',equals:1}},scope),undefined);
assert.equal(evaluateRuntimePredicate({not:{trait:{domain:'weapon',id:'agile'}}},scope),undefined);
assert.equal(evaluateRuntimePredicate({trait:{domain:'effect',id:'fear'}},scope),true);
assert.equal(runtimeFact(scope,'rank'),3);
assert.equal(runtimeFact(scope,'toString'),undefined);
const projected=projectOwnedModifiers(scope,[row]);
assert.deepEqual(projected,{candidates:[{source:id,type:'status',value:1}],issues:[]});
assert.equal(context.actorId,'caster');
assert.equal(context.roll?.opposingId,'caster');
assert.deepEqual(projectOwnedModifiers(scope,[{...row,acquisition:{...row.acquisition,ownerId:'caster'}}]).candidates,[]);
assert.deepEqual(projectOwnedModifiers(scope,[{...row,modifier:{...row.modifier,selector:'attack'}}]).candidates,[]);
assert.deepEqual(projectOwnedModifiers(scope,[{...row,acquisition:{...row.acquisition,activation:'inactive'}}]).candidates,[]);
assert.equal(projectOwnedModifiers(scope,[{...row,acquisition:{...row.acquisition,activation:'unknown'}}]).issues[0].code,'unknown-activation');
assert.equal(projectOwnedModifiers(scope,[{...row,ownership:'native-owned'}]).issues[0].code,'unresolved-ownership');
assert.equal(projectOwnedModifiers(scope,[row,row]).candidates.length,0);
assert.equal(projectOwnedModifiers(scope,[row,row]).issues[0].code,'duplicate-occurrence');
const alias={...row,modifier:{...row.modifier,selector:'will'}};
assert.deepEqual(projectOwnedModifiers(scope,[row,alias]),projected);
assert.deepEqual(projectOwnedModifiers(scope,[alias,row]),projected);
assert.equal(projectOwnedModifiers(scope,[row,{...alias,modifier:{...alias.modifier,value:2}}]).issues[0].code,'duplicate-occurrence');
assert.equal(projectOwnedModifiers(scope,[row,{...alias,acquisition:{...alias.acquisition,activation:'inactive'}}]).candidates.length,0);
assert.equal(projectOwnedModifiers(scope,[row,alias,alias]).candidates.length,0);
const independent={...row,acquisition:{...row.acquisition,instanceId:'acquired:2'}};
assert.equal(projectOwnedModifiers(scope,[row,independent]).candidates.length,2);
assert.notEqual(sourceOccurrenceId(row.occurrence,row.acquisition),sourceOccurrenceId(independent.occurrence,independent.acquisition));
assert.deepEqual(projectOwnedModifiers(scope,JSON.parse(JSON.stringify([row,independent]))),projectOwnedModifiers(scope,[row,independent]));
assert.equal(projectOwnedModifiers({...scope,context:{...context,roll:undefined}},[row]).issues[0].code,'unbound-roll');
const equipment: OwnedModifier={...row,itemScope:'source-item',acquisition:{...row.acquisition,kind:'equipment',itemInstanceId:'sword:1'}};
assert.equal(projectOwnedModifiers(scope,[equipment]).candidates.length,1);
assert.equal(projectOwnedModifiers({...scope,itemInstanceId:'sword:2'},[equipment]).candidates.length,0);
assert.equal(projectOwnedModifiers({...scope,itemInstanceId:undefined},[equipment]).issues[0].code,'unbound-item');
assert.equal(projectOwnedModifiers(scope,[{...equipment,acquisition:{...equipment.acquisition,activation:'inactive'}}]).candidates.length,0);
const uncertain={...row,modifier:{...row.modifier,predicate:{not:{option:'unknown'}}} as OwnedModifier['modifier']};
assert.equal(projectOwnedModifiers(scope,[independent,uncertain]).issues[0].code,'unknown-predicate');
assert.equal(projectOwnedModifiers(scope,[independent,uncertain]).candidates.length,0);
const native=[{source:'native:status',type:'status' as const,value:2},{source:'native:lesser',type:'status' as const,value:1}];
const baked={kind:'baked' as const,total:12,candidates:native};
const same=reconcileOwnedStatistic(baked,native,projected);
assert.ok(same.ok); assert.equal(same.total,12); assert.equal(same.unmodified,10);
const removed=reconcileOwnedStatistic(baked,[],projected);
assert.ok(removed.ok); assert.equal(removed.total,11);
const penalty=reconcileOwnedStatistic(baked,[...native,{source:'penalty',type:'status',value:-2}],projected);
assert.ok(penalty.ok); assert.equal(penalty.total,10);
assert.deepEqual(reconcileOwnedStatistic({kind:'unknown'},native,projected),{ok:false,reason:'unknown-baseline'});
assert.equal(reconcileOwnedStatistic(baked,[...native,...projected.candidates],projected).ok,false);
assert.equal(reconcileOwnedStatistic({kind:'baked',total:11,candidates:projected.candidates},[],projected).ok,false);
console.log('Runtime ownership: source identity, context completeness, roll subject, equipment, JSON round trip and baseline stacking passed.');

import { projectGroupedEffectSource } from '../src/lib/rules/integration/groupedEffectSources';
import { registerEffectGroup, advanceEffectGroups, removeEffectGroup, detachEffectMember } from '../src/lib/rules/effects/effectGroups';
const member={kind:'modifier' as const,entityId:'recipient',occurrenceId:'effect:member:1'};
const sibling={...member,entityId:'other',occurrenceId:'effect:member:2'};
const binding={groupId:'application:1',originId:'caster',documentId:source.id,member};
const groups=registerEffectGroup([],{id:binding.groupId,ownerId:'caster',sourceId:source.id,
  duration:{kind:'turns',actorId:'caster',boundary:'start',remaining:1},members:[member,sibling]});
const effectRow=(g:Parameters<typeof projectGroupedEffectSource>[0]):OwnedModifier=>({...row,acquisition:projectGroupedEffectSource(g,binding)});
assert.equal(projectOwnedModifiers(scope,[effectRow(groups)]).candidates.length,1);
assert.equal(projectOwnedModifiers(scope,[effectRow(undefined)]).issues[0].code,'unknown-activation');
assert.equal(projectGroupedEffectSource(groups,{...binding,originId:'other'}).activation,'unknown');
assert.equal(projectGroupedEffectSource(groups,{...binding,documentId:'wrong'}).activation,'unknown');
assert.equal(projectGroupedEffectSource(groups,{...binding,member:{...member,occurrenceId:'not-present'}}).activation,'inactive');
assert.equal(projectOwnedModifiers(scope,[effectRow(advanceEffectGroups(groups,{kind:'turn',actorId:'recipient',boundary:'start'}).active)]).candidates.length,1);
assert.equal(projectOwnedModifiers(scope,[effectRow(advanceEffectGroups(groups,{kind:'turn',actorId:'caster',boundary:'start'}).active)]).candidates.length,0);
assert.equal(projectOwnedModifiers(scope,[effectRow(removeEffectGroup(groups,'application:1','other').active)]).candidates.length,1);
assert.equal(projectOwnedModifiers(scope,[effectRow(removeEffectGroup(groups,'application:1','caster').active)]).candidates.length,0);
const detached=detachEffectMember(groups,'application:1',member);
assert.equal(projectGroupedEffectSource(detached,binding).activation,'inactive');
assert.equal(projectGroupedEffectSource(detached,{...binding,member:sibling}).activation,'active');
assert.deepEqual(effectRow(JSON.parse(JSON.stringify(groups))),effectRow(groups));
console.log('Runtime ownership: exact group membership, expiration, authorized removal, member detachment and save round trip passed.');
