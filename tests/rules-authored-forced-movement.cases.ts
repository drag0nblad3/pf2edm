import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {nativePrimitiveForcedMovement,type NativeForcedMovementReview} from '../src/lib/rules/integration/nativePrimitiveForcedMovement';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {initial,base} from './rules-primitive-healing.cases';
const rules=new RuleRegistry();
const source={id:'hazards:gFt2nzQrVgXM9tmJ',kind:'hazard',name:'Treacherous Scree'} as const;
const encounter={id:'slope-board',gridWidth:6,gridHeight:4,terrainTiles:[]} as unknown as CombatEncounterData;
const tileMap=buildTileMap(encounter.terrainTiles);
const native=nativePrimitiveForcedMovement(id=>rules.action(id),(_state,origin,recipient,s)=>origin==='slope-instance'&&recipient==='target'&&s.id===source.id,{encounter,tileMap},true,
 (state,_origin,recipient,s,endpoint)=>s.id===source.id&&endpoint==='slope-bottom'&&state.find(a=>a.id===recipient)?.x===1?{points:[{x:2,y:1,zFt:0},{x:3,y:1,zFt:0},{x:4,y:1,zFt:0}],resolvedHazardCells:[]}:undefined);
const registry=new PrimitiveNativeRegistry<Combatant[],NativeForcedMovementReview>();
registry.register('movement.forced',native.contract);
// This reviews only the source's movement leaf, not the full hazard action.
const steps=[{primitive:'movement.forced',input:{recipient:'recipient',pathBinding:'source-reviewed-route',endpoint:'slope-bottom'}}];
const review:PrimitiveActionReview={sourceId:source.id,sourceFingerprint:'b'.repeat(64),fullActionReview:'approved',steps,action:{...base,id:'slope-displacement-fixture',source}};
const candidate={sourceId:source.id,sourceFingerprint:review.sourceFingerprint,steps};
assert.equal(registry.bind(candidate,review,{ordinaryForcedMovement:true}).ok,false);
const bound=registry.bind(candidate,review,{ordinaryForcedMovement:true,reviewedEndpoint:'slope-bottom'});
assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
const resolver=new ActionResolver(rules,{...registry.effects.ports(native.mutate),mutate:native.mutate,
 context:(_state,d,r)=>({actorId:r.actorId,actionId:d.id,targetIds:r.targetIds,source:d.source,traits:d.traits,options:[],facts:{}}),
 validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected registered effect');}});
const state={...initial,state:initial.state.filter(a=>a.id!=='caster').map(a=>({...a,x:a.id==='target'?1:5,y:1,zFt:0,size:'Medium' as const,actionsRemaining:3,attacksThisTurn:1,diagonalStepsThisTurn:1}))};
const request={id:'slope-move',actorId:'slope-instance',actionId:review.action.id,targetIds:['target']};
const noDice={next:()=>{throw Error('Displacement must not roll');}};
const result=resolver.execute(state,request,0,noDice);
assert.equal(result.status,'completed',JSON.stringify(result));
if(result.status!=='completed')throw Error('Expected receipt');
const actor=result.snapshot.state.find(a=>a.id==='target')!;
assert.equal(actor.x,4);assert.equal(actor.actionsRemaining,3);assert.equal(actor.attacksThisTurn,1);assert.equal(actor.diagonalStepsThisTurn,1);
assert.equal(resolver.execute(result.snapshot,request,0,noDice).status,'replayed');
tileMap.set('3,1',{x:3,y:1,terrain:'wall'} as GridTile);
const blocked=resolver.execute(state,{...request,id:'slope-wall'},0,noDice);
assert.equal(blocked.status,'completed',JSON.stringify(blocked));assert.equal(blocked.snapshot.state.find(a=>a.id==='target')?.x,2);
console.log('Source-owned forced route: native compiler, registry, resolver, collision and non-creature origin; no voluntary action debit.');
