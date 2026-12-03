import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleTrace, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { PreparedAction } from '../core/actionResolver';
import { applyChanges, type MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { createActivity,startActivityStep,finishActivityStep,interruptActivity } from '../resolution/activities.mjs';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { applyEquipmentChange, createEquipmentHandler, equipmentActionDefinitions, planEquipmentAction } from './equipmentActions';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import { createStrikeWindows } from './strikeWindows';
import type { GroundGeometry } from './groundMovement';

export const QUICK_DRAW='activity:quick-draw';
const source={id:QUICK_DRAW,kind:'feat',name:'Quick Draw'} as const;
export const quickDrawDefinition:ActionDefinition={id:QUICK_DRAW,source,automation:'automated',traits:{action:[]},
 costs:[{id:QUICK_DRAW+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:QUICK_DRAW+':resolve',type:'activity.quick-draw',data:{}}]};
const drawDefinition=equipmentActionDefinitions.find(d=>d.id==='basic:draw')!;
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
const find=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
function drawChange(actorId:string,weaponId:string):StateChange{
 return {id:'preview:quick-draw',type:'equipment.change',entityId:actorId,source:drawDefinition.source,data:{actionId:'basic:draw',kind:'weapon',weaponId}};
}
/** Preview on a private projected draw; do not spend or roll. Exact selected
 * weapon/target, acquired feature, and child capability are mandatory. */
export function quickDrawIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry:GroundGeometry):string[]{
 const actor=find(state,actorId),target=find(state,targetId);
 if(!geometry.strike||!actor||actor.side!=='pc'||geometry.strike.turnOwnerId!==actor.id||!target||target.side!=='enemy'||target.defeated)return ['Requires an active PC, hostile target and supported encounter'];
 if(!hasActionGrant(actor,QUICK_DRAW))return ['Quick Draw is not acquired'];
 if(actor.finisherUsed)return ['No further attack actions after a finisher'];
 const plan=planEquipmentAction(state,actorId,'basic:draw',{kind:'weapon',weaponId},geometry);
 if(plan.route!=='resolver')return [plan.reason];
 const projected=applyEquipmentChange(state,drawChange(actorId,weaponId));
 return strikePilotIssues(projected,actorId,targetId,weaponId,geometry.strike,'subordinate',0);
}
type ActivityState=ReturnType<typeof createActivity>;
type Saved={kind:'quick-draw-v1';actorId:string;targetId:string;weaponId:string;activity:ActivityState;child?:{instance:ActionInstance;continuation:Json}};
function drawInvocation(parent:EffectInvocation,instance:ActionInstance,weaponId:string):EffectInvocation{
 const action:PreparedAction={definition:drawDefinition,context:{...parent.action.context,actorId:instance.actorId,actionId:instance.actionId,
   source:drawDefinition.source,traits:drawDefinition.traits,targetIds:[],options:[],facts:{'equipment.kind':'weapon','equipment.weaponId':weaponId},
   parentActionId:QUICK_DRAW,instance},costs:[],modifiers:[],exceptions:[]};
 const effect=drawDefinition.effects[0];
 return {action,effect,index:0,occurrenceId:JSON.stringify([instance.id,effect.id])};
}
export function createQuickDrawHandler(geometry:GroundGeometry,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 if(!geometry.strike)throw Error('Strike geometry required');
 const strikeGeometry=geometry.strike,windows=createStrikeWindows(strikeGeometry),equipment=createEquipmentHandler(geometry,mutate);
 const selections=(i:EffectInvocation)=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??'')});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
   const s=selections(i);return quickDrawIssues(state,s.actorId,s.targetId,s.weaponId,geometry).map(message=>({code:'unsupported-quick-draw',ruleId:QUICK_DRAW,source,message}));
 };
 function run(state:readonly Combatant[],invocation:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=invocation.action.context.instance!,s=selections(invocation);
   if(!parent||saved.activity.instanceId!==parent.id||saved.actorId!==s.actorId||saved.targetId!==s.targetId||saved.weaponId!==s.weaponId)throw Error('Quick Draw continuation identity mismatch');
   let working=[...state];
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:RuleTrace[]=[];
   const seen=new Set<string>();
   const append=(r:EventResolution)=>{
     working=applyChanges(working,r.changes??[],mutate,seen);
     changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);
   };
   const settle=(r:EventResolution,instance:ActionInstance):EventResolution|undefined=>{
     append(r);
     if(r.status==='pending'){
       saved.child={instance,continuation:r.continuation!};return {...r,changes,events,trace,continuation:json(saved)};
     }
     // Strike itself owns MAP (even on a failed targeting flat check). The
     // activity scheduler therefore applies zero additional MAP.
     const done=finishActivityStep(saved.activity,saved.activity.revision,instance.id,r.status==='disrupted'?'disrupted':'completed',0,r.status==='disrupted');
     saved.activity=done.activity;delete saved.child;
   };
   if(response){
     if(!saved.child||!saved.activity.active)throw Error('No active Quick Draw child');
     const {instance,continuation}=saved.child;
     const r=instance.actionId==='basic:draw'?equipment.resume!(working,drawInvocation(invocation,instance,saved.weaponId),continuation,response,random):
       windows.resume(working,invocation.action,continuation,response,random);
     const pending=settle(r,instance);if(pending)return pending;
   }
   while(saved.activity.status==='running'){
     const actor=find(working,saved.actorId),step=saved.activity.plan.steps[saved.activity.index];
     if(!actor||step.actionId===STRIKE&&(actor.finisherUsed||strikePilotIssues(working,saved.actorId,saved.targetId,saved.weaponId,strikeGeometry,'subordinate',0).length)){
       saved.activity=interruptActivity(saved.activity,saved.activity.revision).activity;break;
     }
     const started=startActivityStep(saved.activity,saved.activity.revision);saved.activity=started.activity;
     const instance:ActionInstance={id:started.child.instanceId,rootId:parent.rootId,parentId:parent.id,actorId:actor.id,actionId:step.actionId,mode:'subordinate'};
     const r=step.actionId==='basic:draw'?equipment.begin(working,drawInvocation(invocation,instance,saved.weaponId),random):
       windows.begin(working,invocation.action,{instance,targetId:saved.targetId,weaponId:saved.weaponId,activity:{map:actor.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},random);
     const pending=settle(r,instance);if(pending)return pending;
   }
   return {status:saved.activity.status==='completed'?'continue':'disrupted',changes,events,trace};
 }
 return {type:'activity.quick-draw',validate,begin(state,i,random){
   if(validate(state,i).length)throw Error('Quick Draw no longer legal');
   const parent=i.action.context.instance!;
   const plan=buildBaselineActivityPlan('quick-draw',(id:string)=>id==='interact'?'basic:draw':STRIKE);
   return run(state,i,{kind:'quick-draw-v1',...selections(i),activity:createActivity(plan,parent.id)},random);
 },resume(state,i,value,decision,random){
   const saved=structuredClone(value) as unknown as Saved;
   if(saved?.kind!=='quick-draw-v1')throw Error('Invalid Quick Draw continuation');
   return run(state,i,saved,random,decision);
 }};
}
