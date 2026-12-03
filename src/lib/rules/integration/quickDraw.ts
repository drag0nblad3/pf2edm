import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, EventResolution, Json, RandomSource, ReactionDecision, RuleTrace, RuleEvent, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { applyChanges, type MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity, startActivityStep, finishActivityStep, interruptActivity } from '../resolution/activities.mjs';
import { equipmentActionDefinitions, planEquipmentAction, applyEquipmentChange, createEquipmentHandler } from './equipmentActions';
import { createStrikeWindows } from './strikeWindows';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import { combatContextOptions } from './combatContextOptions';
import type { GroundGeometry } from './groundMovement';

export const QUICK_DRAW='activity:quick-draw';
const drawDefinition=equipmentActionDefinitions.find(d=>d.id==='basic:draw')!;
export const quickDrawDefinition:ActionDefinition={
 id:QUICK_DRAW,source:{id:QUICK_DRAW,kind:'feat',name:'Quick Draw'},automation:'automated',traits:{action:[]},
 costs:[{id:QUICK_DRAW+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:QUICK_DRAW+':resolve',type:'activity.quick-draw',data:{}}]
};
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
export function quickDrawIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry?:GroundGeometry):string[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.side!=='pc'||actor.finisherUsed||!hasActionGrant(actor,QUICK_DRAW))return ['Quick Draw requires the acquired feat and permission to Strike'];
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actorId)return ['Quick Draw requires supported geometry and the acting turn'];
 const plan=planEquipmentAction(state,actorId,'basic:draw',{kind:'weapon',weaponId},geometry);
 if(plan.route!=='resolver')return [plan.reason];
 // Validate the actual weapon and target on a pure hypothetical draw. No
 // reaction, roll, resource or mutation is committed during preview.
 const drawn=applyEquipmentChange(state,{id:'preview:draw',entityId:actorId,type:'equipment.change',source:drawDefinition.source,data:{actionId:'basic:draw',kind:'weapon',weaponId}});
 return strikePilotIssues(drawn,actorId,targetId,weaponId,geometry.strike,'subordinate',0);
}
type ActivityState=ReturnType<typeof createActivity>;
type Saved={kind:'quick-draw-v1';activity:ActivityState;actorId:string;targetId:string;weaponId:string;child?:{id:string;continuation:Json}};
export function createQuickDrawHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const equipment=createEquipmentHandler(geometry,mutate);
 const windows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
 const select=(i:EffectInvocation)=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??'')});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const s=select(i);return quickDrawIssues(state,s.actorId,s.targetId,s.weaponId,geometry).map(message=>({code:'unsupported-quick-draw',ruleId:QUICK_DRAW,message,source:quickDrawDefinition.source}));};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance;
   if(!parent||!geometry?.strike||!windows||saved.activity.instanceId!==parent.id||saved.actorId!==parent.actorId||saved.targetId!==i.action.context.targetIds[0]||saved.weaponId!==i.action.context.facts['activity.weaponId']||saved.activity.plan.id!=='quick-draw')throw Error('Invalid Quick Draw continuation');
   let working=[...state];
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:RuleTrace[]=[];
   const seen=new Set<string>();
   const append=(r:EventResolution)=>{
     working=applyChanges(working,r.changes??[],mutate,seen);
     changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);
   };
   const drawInvocation=(child:ActionInstance):EffectInvocation=>{
     const actor=working.find(c=>c.id===saved.actorId)!;
     const projected=combatContextOptions(actor,undefined,saved.weaponId);
     return {index:0,occurrenceId:JSON.stringify([child.id,drawDefinition.effects[0].id]),effect:drawDefinition.effects[0],action:{
       definition:drawDefinition,costs:[],exceptions:[],modifiers:[],context:{actorId:actor.id,actionId:drawDefinition.id,source:drawDefinition.source,targetIds:[],traits:drawDefinition.traits,options:projected.options,facts:{'equipment.kind':'weapon','equipment.weaponId':saved.weaponId},instance:child,parentActionId:QUICK_DRAW}
     }};
   };
   const instance=(id:string,index:number):ActionInstance=>({id,rootId:parent.rootId,parentId:parent.id,actorId:saved.actorId,actionId:index===0?'basic:draw':STRIKE,mode:'subordinate'});
   const settle=(r:EventResolution,childId:string):EventResolution|undefined=>{
     append(r);
     if(r.status==='pending'){
       saved.child={id:childId,continuation:r.continuation!};
       return {...r,changes,events,trace,continuation:json(saved)};
     }
     const done=finishActivityStep(saved.activity,saved.activity.revision,childId,r.status==='disrupted'?'disrupted':'completed',0,r.status==='disrupted');
     saved.activity=done.activity;delete saved.child;
   };
   if(response){
     if(!saved.child||!saved.activity.active)throw Error('Missing active Quick Draw child');
     const child=instance(saved.child.id,saved.activity.index);
     const r=saved.activity.index===0?equipment.resume!(working,drawInvocation(child),saved.child.continuation,response,random):
       windows.resume(working,i.action,saved.child.continuation,response,random);
     const pending=settle(r,child.id);if(pending)return pending;
   }
   while(saved.activity.status==='running'){
     const index=saved.activity.index,actor=working.find(c=>c.id===saved.actorId);
     if(!actor||actor.finisherUsed||(index===0?planEquipmentAction(working,saved.actorId,'basic:draw',{kind:'weapon',weaponId:saved.weaponId},geometry).route!=='resolver':strikePilotIssues(working,saved.actorId,saved.targetId,saved.weaponId,geometry.strike,'subordinate',0).length>0)){
       saved.activity=interruptActivity(saved.activity,saved.activity.revision).activity;break;
     }
     const started=startActivityStep(saved.activity,saved.activity.revision);saved.activity=started.activity;
     const child=instance(started.child.instanceId,index);
     const r=index===0?equipment.begin(working,drawInvocation(child),random):
       windows.begin(working,i.action,{instance:child,targetId:saved.targetId,weaponId:saved.weaponId,activity:{map:actor.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},random);
     const pending=settle(r,child.id);if(pending)return pending;
   }
   return {status:saved.activity.status==='disrupted'?'disrupted':'continue',changes,events,trace};
 }
 return {type:'activity.quick-draw',validate,
   begin(state,i,random){
     if(validate(state,i).length)throw Error('Quick Draw unavailable');
     const plan=buildBaselineActivityPlan('quick-draw',(action:string)=>action==='interact'?'basic:draw':STRIKE);
     return run(state,i,{kind:'quick-draw-v1',activity:createActivity(plan,i.action.context.instance!.id),...select(i)},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='quick-draw-v1')throw Error('Invalid Quick Draw continuation');
     return run(state,i,saved,random,decision);
   }};
}
