import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {StateChange} from '../src/lib/rules/core/contracts';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {isJson} from '../src/lib/rules/core/predicates';
import {nativePrimitiveEnvironmentalSave,type NativeEnvironmentalSaveReview} from '../src/lib/rules/integration/nativePrimitiveEnvironmentalSave';
import {nativePrimitiveDamage,type NativeDamageReview} from '../src/lib/rules/integration/nativePrimitiveDamage';
import {nativePrimitiveCondition,type NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
import {nativePrimitiveForcedMovement,type NativeForcedMovementReview} from '../src/lib/rules/integration/nativePrimitiveForcedMovement';
import {compilePublishedSlopeHazard} from '../src/lib/rules/integration/publishedSlopeHazardComposition';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {base,initial} from './rules-primitive-healing.cases';
const source={id:'hazards:gFt2nzQrVgXM9tmJ',kind:'hazard',name:'Treacherous Scree'} as const;
const record=(archive.records as Record<string,unknown>)[source.id];
const candidate=compilePublishedSlopeHazard(source.id,record)!;
assert.ok(candidate);
const prone={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'prone',name:'Prone',value:null}};
const movement={primitive:'movement.forced',input:{recipient:'recipient',pathBinding:'source-reviewed-route',endpoint:'slope-bottom'}};
const branch=(multiplier:number,move:boolean)=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:'2d10+13',type:'bludgeoning'}],multiplier,rounding:'per-type'}},prone,...(move?[movement]:[])];
const reviewed=[{primitive:'check.roll',result:'slope-save',input:{kind:'save',statistic:'reflex',actor:'recipient',dc:21}},
 {primitive:'composition.branch',input:{on:'slope-save',branches:{criticalSuccess:[],success:branch(.5,false),failure:branch(1,true),criticalFailure:branch(2,true)}}}];
if(!isJson(reviewed))throw Error('Invalid reviewed source steps');
const fingerprint=createHash('sha256').update(JSON.stringify(record)).digest('hex');
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:fingerprint,fullActionReview:'approved',steps:reviewed,action:{...base,id:'scree-trigger',source,traits:{effect:[{id:'environmental'}]}}};
const rules=new RuleRegistry(),lookup=(id:string)=>rules.action(id);
const eligible=(_state:readonly Combatant[],origin:string,recipient:string,s:{id:string})=>origin==='slope-instance'&&recipient==='target'&&s.id===source.id;
let nowSeconds:number|undefined;
const save=nativePrimitiveEnvironmentalSave(lookup,(state,origin,target,s,stat)=>eligible(state,origin,target.id,s)&&stat==='reflex'?{ordinaryRollAuthorized:true,dc:21,effectClock:{nowSeconds}}:undefined);
const damage=nativePrimitiveDamage(lookup,()=>undefined,(state,origin,target,s)=>eligible(state,origin,target.id,s)?{ordinarySettlementAuthorized:true,turnOwnerId:target.id}:undefined);
const condition=nativePrimitiveCondition(lookup,eligible,undefined,true,true);
const encounter={id:'slope-board',gridWidth:6,gridHeight:4,terrainTiles:[]} as unknown as CombatEncounterData;
const move=nativePrimitiveForcedMovement(lookup,eligible,{encounter,tileMap:buildTileMap(encounter.terrainTiles)},true,(state,origin,target,s,endpoint)=>eligible(state,origin,target,s)&&endpoint==='slope-bottom'?{points:[{x:2,y:1,zFt:0},{x:3,y:1,zFt:0},{x:4,y:1,zFt:0}],resolvedHazardCells:[]}:undefined);
type Authority=NativeEnvironmentalSaveReview&NativeDamageReview&NativeConditionReview&NativeForcedMovementReview;
const registry=new PrimitiveNativeRegistry<Combatant[],Authority>();
registry.register('check.save',save);
registry.register('damage.apply',damage.contract);
registry.register('condition.apply',condition.contract);
registry.register('movement.forced',move.contract);
const authority:Authority={ordinaryEnvironmentalSave:true,damaging:true,ordinaryDamage:true,environmentalDamage:true,magical:false,rollPolicy:'individual',identities:{prone:'Prone'},environmentalCondition:true,ordinaryForcedMovement:true,reviewedEndpoint:'slope-bottom'};
const bound=registry.bind({sourceId:source.id,sourceFingerprint:fingerprint,steps:candidate.steps},review,authority);
assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
const mutate=(state:Readonly<Combatant[]>,change:StateChange)=>{
 if(change.type==='primitive.native-damage')return damage.mutate(state,change);
 if(change.type==='primitive.native-condition')return condition.mutate(state,change);
 return move.mutate(state,change);
};
const resolver=new ActionResolver(rules,{...registry.effects.ports(mutate),mutate,
 context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,targetIds:r.targetIds,source:d.source,traits:d.traits,options:[],facts:{}}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected registered composition');}});
const state={...initial,state:initial.state.filter(a=>a.id!=='caster').map(a=>({...a,currentHp:100,maxHp:100,tempHp:0,x:a.id==='target'?1:5,y:1,zFt:0,size:'Medium' as const,saves:{fortitude:0,reflex:0,will:0},actionsRemaining:3,attacksThisTurn:1}))};
const request={id:'scree-failure',actorId:'slope-instance',actionId:review.action.id,targetIds:['target']};
const result=resolver.execute(state,request,0,{next:()=>0});
assert.equal(result.status,'completed',JSON.stringify(result));
if(result.status!=='completed')throw Error('Expected composed receipt');
const target=result.snapshot.state.find(a=>a.id==='target')!;
assert.equal(target.currentHp,70);assert.equal(target.x,4);assert.ok(target.conditions.some(c=>c.name==='Prone'));assert.equal(target.actionsRemaining,3);
assert.equal(result.snapshot.state.find(a=>a.id==='other')?.currentHp,100);
assert.equal(resolver.execute(result.snapshot,request,0,{next:()=>{throw Error('Replay rolled');}}).status,'replayed');
console.log('Actual published slope hazard composes environmental save, damage, condition and movement through the native registries and resolver.');

import {activateCompiledEffect as activateScreeDefense,emptyCompiledEffects as emptyScreeEffects,type CompiledEffectDefinition as ScreeDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const def:ScreeDefenseDefinition={source:{id:'spell-effects:scree-save-clock-fixture',kind:'spell',name:'Timed Reflex defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:scree-save-clock-fixture/rule:0',selectors:['reflex'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const timedState={...state,state:state.state.map(a=>a.id==='target'?{...a,saves:{...a.saves,reflex:9},compiledEffects:activateScreeDefense(emptyScreeEffects(),def,{id:'scree-save-clock-defense',originId:a.id,recipientId:a.id,clock:{kind:'elapsed',nowSeconds:100}})}:a)};
 for(const [clock,degree,x] of [[159,'success',1],[160,'failure',4],[undefined,'failure',4]] as const){
  nowSeconds=clock;
  const settled=resolver.execute(timedState,{...request,id:'scree-clock'},0,{next:()=>.51});
  assert.equal(settled.status,'completed',JSON.stringify(settled));
  if(settled.status!=='completed')throw Error('Expected environmental save');
  assert.equal(settled.receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
  assert.equal(settled.snapshot.state.find(a=>a.id==='target')?.x,x);
 }
 nowSeconds=undefined;
}
