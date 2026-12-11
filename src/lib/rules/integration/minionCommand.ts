import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {equalJson,isJson} from '../core/predicates';

export const COMMAND_MINION='basic:command-minion';
export const COMMAND_CONSTRUCT_EXTENDED='class:command-construct-extended';
export const CONSTRUCT_INNOVATION='class-features:o70O2FysDd7BS9e0';
export const MINION_ACTION_GRANT='minion.grant-actions';
const innovationParent='class-features:jIAgXe2FetAKBwt7';
const definition=(id:string,cost:1|2,granted:2|3):ActionDefinition=>({
 id,source:{id:id===COMMAND_MINION?id:CONSTRUCT_INNOVATION,kind:id===COMMAND_MINION?'basic':'class',name:cost===1?'Command a Minion':'Extended Construct Command'},
 automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:id+':cost',resource:'actions',amount:cost}],
 target:{min:1,max:1,kind:'creature'},effects:[{id:id+':grant',type:MINION_ACTION_GRANT,data:{granted}}]
});
export const minionCommandDefinitions=[definition(COMMAND_MINION,1,2),definition(COMMAND_CONSTRUCT_EXTENDED,2,3)];
export function ownsConstructInnovation(a:Combatant){
 return a.side==='pc'&&a.className==='Inventor'&&!a.masterCombatantId&&ownsClassChoice(a,{className:'Inventor',level:1,parentId:innovationParent,choiceId:CONSTRUCT_INNOVATION});
}
/** Non-summoned minion authority is distinct from shared eidolon action pools. */
export function isOwnedConstructInnovation(state:readonly Combatant[],owner:Combatant,target:Combatant){
 return ownsConstructInnovation(owner)&&target.companionKind==='minion'&&target.masterCombatantId===owner.id&&
  target.traits?.some(t=>t.toLowerCase()==='construct')===true&&!target.isSummoned&&
  state.filter(c=>c.masterCombatantId===owner.id&&c.companionKind==='minion'&&!c.isSummoned&&c.traits?.some(t=>t.toLowerCase()==='construct')).length===1;
}
function commandIssue(state:readonly Combatant[],actorId:string,targetId:string,actionId:string,turnOwnerId:string|undefined){
 const owner=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!owner||!target||owner.side!=='pc'||target.side!=='pc'||owner.masterCombatantId||owner.id!==turnOwnerId||owner.defeated||target.defeated||cannotAct(owner)||cannotAct(target))return 'Requires a conscious owner on their turn and an available companion';
 if(target.masterCombatantId!==owner.id||!target.companionKind||target.companionKind==='eidolon'||target.isSummoned||target.commandedThisTurn||target.matureFreeActionUsed||target.actionsRemaining!==0)return 'Requires an uncommanded owned non-summoned minion';
 if(hasCondition(owner,'Confused')||hasCondition(owner,'Fleeing')||hasCondition(owner,'Controlled')||combatActionRestrictions(owner,{id:actionId,traits:['concentrate']}).length)return 'Command restricted';
 if(actionId===COMMAND_CONSTRUCT_EXTENDED&&!isOwnedConstructInnovation(state,owner,target))return 'Extended command requires the acquired Construct Innovation';
 if(!minionCommandDefinitions.some(d=>d.id===actionId))return 'Unbound command';
}
export function minionCommandRequest(id:string,actorId:string,targetId:string,extended=false):ActionRequest{
 return {id,actorId,actionId:extended?COMMAND_CONSTRUCT_EXTENDED:COMMAND_MINION,targetIds:[targetId]};
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function boundDefinition(id:string,effectId:string){
 const d=minionCommandDefinitions.find(d=>d.id===id),e=d?.effects.find(e=>e.id===effectId);
 if(!d||!e)throw Error('Unbound minion command policy');
 return {d,e};
}
export function createMinionCommandHandler(turnOwnerId:string|undefined):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],i:EffectInvocation){
  const {context,definition}=i.action,{d,e}=boundDefinition(definition.id,i.effect.id);
  if(!same(d,definition)||!same(e,i.effect)||context.instance?.mode!=='ordinary'||context.targetIds.length!==1)throw Error('Unbound minion command');
  const issue=commandIssue(state,context.actorId,context.targetIds[0],d.id,turnOwnerId);
  if(issue)throw Error(issue);
  return {context,d,e,instance:context.instance};
 }
 return {type:MINION_ACTION_GRANT,validate(state,i){try{check(state,i);return [];}catch(e){return [{code:'minion-command-unavailable',ruleId:i.effect.id,message:String(e)}];}},
 begin(state,i){
  const {context,d,e,instance}=check(state,i);
  return {status:'continue',changes:[{id:i.occurrenceId,type:MINION_ACTION_GRANT,entityId:context.targetIds[0],source:d.source,data:{actorId:context.actorId,actionId:d.id,effectId:e.id,instanceId:instance.id}}],events:[],trace:[]};
 }};
}
export function applyMinionCommandChange(state:readonly Combatant[],change:StateChange,turnOwnerId:string|undefined):Combatant[]{
 const {actorId,actionId,effectId,instanceId}=change.data;
 if(change.type!==MINION_ACTION_GRANT||Object.keys(change.data).length!==4||typeof actorId!=='string'||typeof actionId!=='string'||typeof effectId!=='string'||typeof instanceId!=='string'||change.id!==JSON.stringify([instanceId,effectId]))throw Error('Invalid minion action grant receipt');
 const {d,e}=boundDefinition(actionId,effectId);
 const issue=commandIssue(state,actorId,change.entityId,actionId,turnOwnerId);
 if(issue||!same(change.source,d.source))throw Error(issue??'Unbound minion grant source');
 const granted=e.data.granted;
 if(granted!==2&&granted!==3)throw Error('Invalid action grant');
 return state.map(c=>c.id===change.entityId?{...c,actionsRemaining:granted,commandedThisTurn:true}:c);
}
