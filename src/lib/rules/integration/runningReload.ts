import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleTrace, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { applyChanges, type MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity, startActivityStep, finishActivityStep, interruptActivity } from '../resolution/activities.mjs';
import { equipmentActionDefinitions, planEquipmentAction, createEquipmentHandler } from './equipmentActions';
import { planGroundMovement, type GroundGeometry, type GroundMoveMode, type GroundPlan } from './groundMovement';
import { removeCondition } from '../../combatEngine';

export const RUNNING_RELOAD='activity:running-reload';
const reloadDefinition=equipmentActionDefinitions.find(d=>d.id==='basic:reload')!;
export const runningReloadDefinition:ActionDefinition={
 id:RUNNING_RELOAD,source:{id:RUNNING_RELOAD,kind:'feat',name:'Running Reload'},automation:'automated',traits:{action:[]},
 costs:[{id:RUNNING_RELOAD+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:RUNNING_RELOAD+':resolve',type:'activity.running-reload',data:{}}]
};
type Selection={actorId:string;weaponId:string;mode:GroundMoveMode;x:number;y:number};
type Plan={ok:false;reason:string}|{ok:true;move:Extract<GroundPlan,{route:'resolver'}>};
export function planRunningReload(state:readonly Combatant[],s:Selection,geometry?:GroundGeometry):Plan{
 const actor=state.find(c=>c.id===s.actorId);
 if(!actor||actor.side!=='pc'||!hasActionGrant(actor,RUNNING_RELOAD))return {ok:false,reason:'Running Reload feat required'};
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return {ok:false,reason:'Requires supported encounter geometry and acting turn'};
 if(s.mode!=='stride'&&s.mode!=='step')return {ok:false,reason:'Only Stride and Step currently supported'};
 const move=planGroundMovement(state,actor.id,s.mode,s.x,s.y,geometry);
 if(move.route!=='resolver')return {ok:false,reason:move.reason};
 if(move.path.length<2)return {ok:false,reason:'Choose a movement destination'};
 const projected=state.map(c=>c.id===actor.id?{...c,x:move.x,y:move.y,zFt:move.zFt,conditions:removeCondition(c.conditions,'Taking Cover')}:c);
 const reload=planEquipmentAction(projected,actor.id,'basic:reload',{kind:'weapon',weaponId:s.weaponId},geometry);
 return reload.route==='resolver'?{ok:true,move}:{ok:false,reason:reload.reason};
}
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
type Saved=Selection&{kind:'running-reload-v1';activity:ReturnType<typeof createActivity>;move:Extract<GroundPlan,{route:'resolver'}>;child?:{id:string;continuation:Json}};
export function createRunningReloadHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,definitions:Record<GroundMoveMode,ActionDefinition>):EffectHandler<Combatant[]>{
 const equipment=createEquipmentHandler(geometry,mutate);
 const select=(i:EffectInvocation):Selection=>({actorId:i.action.context.actorId,weaponId:String(i.action.context.facts['activity.weaponId']??''),mode:i.action.context.facts['activity.mode'] as GroundMoveMode,x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN)});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
   const p=planRunningReload(state,select(i),geometry);
   return p.ok?[]:[{code:'unsupported-running-reload',ruleId:RUNNING_RELOAD,message:p.reason,source:runningReloadDefinition.source}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,s=select(i);
   if(!parent||!geometry?.strike||saved.activity.instanceId!==parent.id||saved.activity.plan.id!=='running-reload'||saved.actorId!==s.actorId||saved.weaponId!==s.weaponId||saved.mode!==s.mode||saved.x!==s.x||saved.y!==s.y)throw Error('Invalid Running Reload continuation');
   let working=[...state];
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:RuleTrace[]=[],seen=new Set<string>();
   function invocation(id:string,index:number):EffectInvocation{
     const definition=index===0?definitions[saved.mode]:reloadDefinition;
     const child:ActionInstance={id,rootId:parent!.rootId,parentId:parent!.id,actorId:saved.actorId,actionId:definition.id,mode:'subordinate'};
     const facts:Record<string,Json>=index===0?{'movement.route':'resolver','movement.path':saved.move.path,'movement.cost':saved.move.cost,'movement.suppressReactions':saved.move.suppressReactions}:{'equipment.kind':'weapon','equipment.weaponId':saved.weaponId};
     return {index:0,occurrenceId:JSON.stringify([id,definition.effects[0].id]),effect:definition.effects[0],action:{definition,costs:[],modifiers:[],exceptions:[],context:{actorId:child.actorId,targetIds:[],source:definition.source,actionId:definition.id,traits:definition.traits,options:[],facts,instance:child,parentActionId:RUNNING_RELOAD}}};
   }
   const handler=(index:number)=>index===0?movement:equipment;
   const settle=(r:EventResolution,id:string):EventResolution|undefined=>{
     working=applyChanges(working,r.changes??[],mutate,seen);
     changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);
     if(r.status==='pending'){
       saved.child={id,continuation:r.continuation!};
       return {...r,changes,events,trace,continuation:json(saved)};
     }
     saved.activity=finishActivityStep(saved.activity,saved.activity.revision,id,r.status==='disrupted'?'disrupted':'completed',0,r.status==='disrupted').activity;delete saved.child;
   };
   if(response){
     if(!saved.child||!saved.activity.active)throw Error('Missing Running Reload child');
     const index=saved.activity.index;
     const pending=settle(handler(index).resume!(working,invocation(saved.child.id,index),saved.child.continuation,response,random),saved.child.id);
     if(pending)return pending;
   }
   while(saved.activity.status==='running'){
     const index=saved.activity.index;
     if(index===1&&planEquipmentAction(working,saved.actorId,'basic:reload',{kind:'weapon',weaponId:saved.weaponId},geometry).route!=='resolver'){
       saved.activity=interruptActivity(saved.activity,saved.activity.revision).activity;break;
     }
     const started=startActivityStep(saved.activity,saved.activity.revision);saved.activity=started.activity;
     const child=invocation(started.child.instanceId,index);
     if(handler(index).validate(working,child).length){
       saved.activity=finishActivityStep(saved.activity,saved.activity.revision,started.child.instanceId,'disrupted',0,true).activity;break;
     }
     const pending=settle(handler(index).begin(working,child,random),started.child.instanceId);if(pending)return pending;
   }
   return {status:saved.activity.status==='disrupted'?'disrupted':'continue',changes,events,trace};
 }
 return {type:'activity.running-reload',validate,
   begin(state,i,random){
     const s=select(i),p=planRunningReload(state,s,geometry);
     if(!p.ok)throw Error(p.reason);
     const plan=buildBaselineActivityPlan('running-reload',(action:string)=>action==='interact'?'basic:reload':definitions[s.mode].id,{movement:s.mode});
     return run(state,i,{...s,kind:'running-reload-v1',activity:createActivity(plan,i.action.context.instance!.id),move:p.move},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='running-reload-v1')throw Error('Invalid Running Reload continuation');
     return run(state,i,saved,random,decision);
   }};
}
