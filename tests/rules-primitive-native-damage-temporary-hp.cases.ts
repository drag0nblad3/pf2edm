import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {nativePrimitiveSave,type NativeSaveReview} from '../src/lib/rules/integration/nativePrimitiveSave';
import {nativePrimitiveDamage,type NativeDamageReview} from '../src/lib/rules/integration/nativePrimitiveDamage';
import {nativePrimitiveTemporaryHp,type NativeTemporaryHpReview} from '../src/lib/rules/integration/nativePrimitiveTemporaryHp';
import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {isJson} from '../src/lib/rules/core/predicates';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
const rules=new RuleRegistry();
const registry=new PrimitiveNativeRegistry<Combatant[],NativeDamageReview&NativeSaveReview>();
const save=nativePrimitiveSave(id=>rules.action(id),()=>({ordinaryRollAuthorized:true,dc:18}));
const damage=nativePrimitiveDamage(id=>rules.action(id),()=>({ordinarySettlementAuthorized:true,turnOwnerId:'caster'}));
registry.register('check.save',save);registry.register('damage.apply',damage.contract);
const ctx={resolveRef:()=>({status:'missing'}),getDocument:()=>undefined};
const translated=translateProse('The target takes 1d6 fire damage (basic Reflex save).',ctx)[0]?.steps;
assert.ok(isJson(translated));const steps=translated as readonly Json[];
const source={id:'fixture-basic-damage',name:'Reviewed basic damage',kind:'spell' as const};
const action:Omit<ActionDefinition,'effects'|'automation'>={id:'basic-damage',source,traits:{spell:[{id:'fire'}]},target:{kind:'single',min:1,max:1},costs:[]};
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:'f'.repeat(64),steps,fullActionReview:'approved',action};
const candidate={sourceId:source.id,sourceFingerprint:review.sourceFingerprint,steps};
const authority:NativeDamageReview&NativeSaveReview={ordinaryDamage:true,rollPolicy:'individual',magical:true,normalSpellSave:true,castRank:1};
assert.equal(compilePrimitiveSteps(steps).status,'compiled-unbound');
const bound=registry.bind(candidate,review,authority);assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
assert.equal(bound.definition.effects.length,5);
assert.deepEqual(bound.definition.effects.slice(1).map(e=>e.when?.outcomes),[['criticalFailure'],['failure'],['success'],['criticalSuccess']]);
const actor=(id:string)=>({id,name:id,level:1,side:id==='caster'?'pc':'enemy',currentHp:30,maxHp:30,tempHp:1,conditions:[],defeated:false,actionsRemaining:3,reactionAvailable:true,saves:{fortitude:5,reflex:5,will:5},feats:[],weapons:[],traits:[]} as unknown as Combatant);
const initial:RuleSnapshot<Combatant[]>={revision:0,state:[actor('caster'),{...actor('target'),resistances:[{type:'fire',value:1}]},actor('other')],receipts:[]};
const packet=(formula:string)=>({primitive:'damage.combat-application',input:{recipient:'recipient',formula,type:'fire'}});
const req={id:'basic',actorId:'caster',actionId:action.id,targetIds:['target']};
 // Prior numeric HP loss must be capped at HP actually lost, not overkill.
 // Both a direct packet and a save-dependent packet reuse the same grant.
 const tempRules=new RuleRegistry();
 const tempDamage=nativePrimitiveDamage(id=>tempRules.action(id),(_s,o,t)=>o.id==='caster'&&t.id==='target'?{ordinarySettlementAuthorized:true,turnOwnerId:'caster'}:undefined);
 const tempSave=nativePrimitiveSave(id=>tempRules.action(id),(_s,o,t)=>o.id==='caster'&&t.id==='target'?{ordinaryRollAuthorized:true,dc:18}:undefined);
 const tempGrant=nativePrimitiveTemporaryHp(id=>tempRules.action(id),(_s,o,t)=>o==='caster'&&t==='target');
 const tempRegistry=new PrimitiveNativeRegistry<Combatant[],NativeDamageReview&NativeSaveReview&NativeTemporaryHpReview>();
 tempRegistry.register('check.save',tempSave);tempRegistry.register('damage.apply',tempDamage.contract);tempRegistry.register('vitality.temporary-hp',tempGrant.contract);
 const tempAuthority={...authority,ordinaryTemporaryHp:true as const};
 const tempMutate:import('../src/lib/rules/core/transactions').MutationPort<Combatant[]>=(state,change)=>change.type==='primitive.native-temporary-hp'?tempGrant.mutate(state,change):tempDamage.mutate(state,change);
 const tempResolver=new ActionResolver(tempRules,{...tempRegistry.effects.ports(tempMutate),mutate:tempMutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native temporary HP registry');}});
 for(const mode of ['direct','gated','until-depleted'] as const){
  const gated=mode==='gated',unclocked=mode==='until-depleted';
  const payload=[{...packet('10'),result:'settled'},{primitive:'vitality.temporary-hp',using:'settled',input:{recipient:'origin',valueBinding:gated?'prior-capped-damage':'prior-hp-lost',duration:unclocked?null:{value:1,unit:'minute'}}}];
  const grantSteps=gated?[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:false}},{primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:payload,failure:payload,success:[],criticalSuccess:[]}}}]:payload;
  assert.ok(isJson(grantSteps));
  const tempReview:PrimitiveActionReview={...review,steps:grantSteps,action:{...action,id:'temp-grant-'+mode}};
  const bound=tempRegistry.bind({...candidate,steps:grantSteps},tempReview,tempAuthority);
  assert.ok(bound.ok,JSON.stringify(bound));tempRules.registerAction(bound.definition);
  const small={...initial,state:initial.state.map(a=>a.id==='target'?{...a,currentHp:3}:a)};
  const tx={...req,id:'temp-tx-'+mode,actionId:tempReview.action.id};
  const result=tempResolver.execute(small,tx,0,{next:()=>.475});
  assert.equal(result.status,'completed',JSON.stringify(result));
  if(result.status!=='completed')throw Error('Missing temporary HP receipt');
  assert.equal(result.snapshot.state[1].currentHp,0);
  const caster=result.snapshot.state[0];
  assert.equal(caster.currentHp,30);assert.equal(caster.tempHp,3);
  assert.deepEqual(caster.temporaryHpTurnDuration,unclocked?undefined:{kind:'turns',actorId:'caster',boundary:'start',remaining:10});
  const damageChange=result.receipt.changes.find(c=>c.type==='primitive.native-damage');
  assert.equal(damageChange?.data.hpLost,3);
  assert.equal(damageChange?.data.cappedDamage,3);
  let expired=caster;
  for(let i=0;i<10;i++)expired=advanceCombatTemporaryHp(expired,new Set(['caster']),'start');
  assert.equal(expired.tempHp,unclocked?3:0);
  assert.equal(tempResolver.execute(result.snapshot,tx,0,{next:()=>{throw Error('Replayed dice');}}).status,'replayed');
  assert.equal(tempRegistry.bind({...candidate,steps:grantSteps},{...tempReview,targetFanout:'independent',action:{...tempReview.action,target:{kind:'multi',min:1,max:2}}},tempAuthority).ok,false);
 }
 console.log('Temporary HP consumes exact damage receipts, caps overkill, expires and replays without a new roll');

import {nativePrimitiveTimedDefense,type NativeTimedDefenseReview} from '../src/lib/rules/integration/nativePrimitiveTimedDefense';
import {validateLiveCompiledEffects,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {resolveDamagePackets} from '../src/lib/damagePackets';
// Different reviewed sources use the same finite effect-group grant, actual
// packet mitigation and owner-turn expiry. No permanent defense mutation.
{
 const rr=new RuleRegistry();
 const timed=nativePrimitiveTimedDefense(id=>rr.action(id),(_s,o,t)=>o==='caster'&&t==='target',{encounterId:'test-encounter',turnOwnerId:'caster'});
 const reg=new PrimitiveNativeRegistry<Combatant[],NativeTimedDefenseReview>();reg.register('defense.timed',timed.contract);
 const resolver=new ActionResolver(rr,{...reg.effects.ports(timed.mutate),mutate:timed.mutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,facts:{},options:[]}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native defense registry');}});
 let snapshot=initial;
 for(const [id,defenses] of [
  ['fixture-defense-a',[{defense:'resistance',damageType:'fire',value:5},{defense:'resistance',damageType:'cold',value:4}]],
  ['fixture-defense-b',[{defense:'resistance',damageType:'fire',value:2},{defense:'weakness',damageType:'electricity',value:3}]]
 ] as const){
  const src={id,name:id,kind:'spell' as const,origin:'Reviewed fixture'};
  const steps=[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses,duration:{value:1,unit:'round'}}}];
  assert.ok(isJson(steps));
  const reviewed:PrimitiveActionReview={sourceId:id,sourceFingerprint:'f'.repeat(64),steps,fullActionReview:'approved',action:{...action,id,source:src}};
  const bound=reg.bind({sourceId:id,sourceFingerprint:reviewed.sourceFingerprint,steps},reviewed,{ordinaryTimedDefense:true});
  assert.ok(bound.ok,JSON.stringify(bound));rr.registerAction(bound.definition);
  const result=resolver.execute(snapshot,{...req,id:id+':tx',actionId:id},snapshot.revision,{next:()=>{throw Error('Fixed defense grant rolled');}});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing defense receipt');
  snapshot=result.snapshot;
 }
 const target=snapshot.state[1];assert.deepEqual(target.resistances,initial.state[1].resistances);
 assert.ok(target.compiledEffects);assert.equal(validateLiveCompiledEffects(target.compiledEffects,target.id,new Set(snapshot.state.map(a=>a.id))),undefined);
 const packets=[{type:'fire',amount:10},{type:'cold',amount:10},{type:'electricity',amount:10}];
 assert.equal(resolveDamagePackets(target,packets).total,24); // 30 - 5 - 4 + 3.
 const expired=tickLiveCompiledEffects(target,['caster'],'start');
 assert.equal(expired.compiledEffects,undefined);assert.equal(resolveDamagePackets(expired,packets).total,29);
}
