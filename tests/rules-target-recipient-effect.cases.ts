import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {RuleSource,ActionDefinition,StateChange} from '../src/lib/rules/core/contracts';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {EffectRegistry,type EffectInvocation} from '../src/lib/rules/core/effectRegistry';
import type {PreparedAction} from '../src/lib/rules/core/actionResolver';
import {buildRecipientEffectPlan} from '../src/lib/rules/integration/recipientEffectPlan.mjs';
import {registerCompiledRecipientPrimitives,applyCompiledRecipientChange,recipientEffectTarget} from '../src/lib/rules/integration/compiledRecipientEffect';

export function testTargetRecipientEffects({hero,ally,foe,encounter,source,definition}:{
 hero:Combatant;ally:Combatant;foe:Combatant;encounter:CombatEncounterData;source:RuleSource;definition:CompiledEffectDefinition;
}){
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

}
