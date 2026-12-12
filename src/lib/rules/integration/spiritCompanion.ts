import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {canSustainCombatEffect} from './combatSustain';
import {replaceExclusiveScopedEffect,scopedEffectActivity,scopedInventoryIssue} from '../effects/sourceScopedEffects';

export const SPIRIT_COMPANION='feats:RJjQ3Jh5ErQgOfGJ';
export const SPIRIT_COMPANION_SUSTAIN=SPIRIT_COMPANION+':sustain';
export const SPIRIT_COMPANION_EFFECT='companion.spirit-blessing';
const option='spirit-strikes';
export const spiritCompanionDefinition:ActionDefinition={
 id:SPIRIT_COMPANION_SUSTAIN,source:{id:SPIRIT_COMPANION,kind:'feat',name:'Spirit Companion'},
 automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:SPIRIT_COMPANION_SUSTAIN+':cost',resource:'actions',amount:1}],
 target:{kind:'creature',min:1,max:1},effects:[{id:SPIRIT_COMPANION_SUSTAIN+':effect',type:SPIRIT_COMPANION_EFFECT,data:{}}]
};
function linkedAnimal(state:readonly Combatant[],owner:Combatant){
 const pets=state.filter(c=>c.masterCombatantId===owner.id&&c.companionKind==='animal_companion'&&!c.isSummoned);
 return pets.length===1&&pets[0].side==='pc'&&!pets[0].defeated&&pets[0].currentHp>0?pets[0]:undefined;
}
function issue(state:readonly Combatant[],ownerId:string,targetId:string,turnOwnerId?:string){
 const owner=state.find(c=>c.id===ownerId);
 if(!owner||owner.id!==turnOwnerId||owner.masterCombatantId||!ownedArchetypeGrant(owner,'spiritCompanion')||
    !canSustainCombatEffect(owner,turnOwnerId)||owner.currentHp<=0)return 'Requires the owned Spirit Companion feat and ability to Sustain on your turn';
 const animal=linkedAnimal(state,owner);
 if(!animal||animal.id!==targetId||!(creatureDistanceFt(owner,animal)<=60))return 'Requires your animal companion within 60 feet';
 const inventory=owner.sourceScopedEffects??[];
 if(scopedInventoryIssue(inventory,owner.id)||inventory.filter(e=>e.sourceId===SPIRIT_COMPANION).length>1)return 'Invalid Spirit Companion effect inventory';
}
export function spiritCompanionBlessed(state:readonly Combatant[],animal:Combatant):boolean{
 if(animal.companionKind!=='animal_companion'||!animal.masterCombatantId||animal.isSummoned||animal.defeated)return false;
 const owner=state.find(c=>c.id===animal.masterCombatantId);
 if(!owner||!ownedArchetypeGrant(owner,'spiritCompanion')||linkedAnimal(state,owner)?.id!==animal.id)return false;
 const effects=owner.sourceScopedEffects??[];
 if(scopedInventoryIssue(effects,owner.id))return false;
 const rows=effects.filter(e=>e.sourceId===SPIRIT_COMPANION);
 if(rows.length!==1||rows[0].duration.kind!=='turns'||rows[0].duration.actorId!==owner.id||rows[0].duration.boundary!=='start'||rows[0].duration.remaining!==1)return false;
 return scopedEffectActivity(effects,{ownerId:owner.id,sourceId:SPIRIT_COMPANION,targetId:animal.id,option})===true;
}
export function spiritCompanionRequest(id:string,ownerId:string,animalId:string):ActionRequest{
 return {id,actorId:ownerId,actionId:SPIRIT_COMPANION_SUSTAIN,targetIds:[animalId]};
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function createSpiritCompanionHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const {context,definition}=i.action;
  if(!same(definition,spiritCompanionDefinition)||!same(i.effect,spiritCompanionDefinition.effects[0])||context.instance?.mode!=='ordinary'||context.targetIds.length!==1)throw Error('Unbound Spirit Companion action');
  const problem=issue(state,context.actorId,context.targetIds[0],turnOwnerId);
  if(problem)throw Error(problem);
  return context;
 }
 return {type:SPIRIT_COMPANION_EFFECT,validate(state,i){try{check(state,i);return [];}catch(e){return [{code:'spirit-companion-unavailable',ruleId:i.effect.id,message:String(e)}];}},
 begin(state,i){const context=check(state,i);return {status:'continue',changes:[{id:i.occurrenceId,type:SPIRIT_COMPANION_EFFECT,entityId:context.actorId,source:spiritCompanionDefinition.source,data:{targetId:context.targetIds[0],instanceId:context.instance!.id}}],events:[],trace:[]};}};
}
export function applySpiritCompanionChange(state:readonly Combatant[],change:StateChange,turnOwnerId?:string):Combatant[]{
 const {targetId,instanceId}=change.data;
 if(change.type!==SPIRIT_COMPANION_EFFECT||Object.keys(change.data).length!==2||typeof targetId!=='string'||typeof instanceId!=='string'||
    change.id!==JSON.stringify([instanceId,spiritCompanionDefinition.effects[0].id])||!same(change.source,spiritCompanionDefinition.source))throw Error('Invalid Spirit Companion receipt');
 const problem=issue(state,change.entityId,targetId,turnOwnerId);
 if(problem)throw Error(problem);
 return state.map(c=>c.id===change.entityId?{...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,SPIRIT_COMPANION,{targetId,option,duration:{kind:'turns',actorId:c.id,boundary:'start',remaining:1}})}:c);
}
