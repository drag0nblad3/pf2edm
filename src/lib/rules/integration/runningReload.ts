import { runSequentialActivity } from './sequentialActivity';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleTrace, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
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
type ReloadMoveMode=Exclude<GroundMoveMode,'crawl'>;
type Selection={actorId:string;weaponId:string;mode:ReloadMoveMode;x:number;y:number};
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
type Saved=Selection&{kind:'running-reload-v1';activity:ReturnType<typeof createActivity>;move:Extract<GroundPlan,{route:'resolver'}>;child?:{id:string;continuation:Json}};
export function createRunningReloadHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,definitions:Record<ReloadMoveMode,ActionDefinition>):EffectHandler<Combatant[]>{
 const equipment=createEquipmentHandler(geometry,mutate);
 const select=(i:EffectInvocation):Selection=>({actorId:i.action.context.actorId,weaponId:String(i.action.context.facts['activity.weaponId']??''),mode:i.action.context.facts['activity.mode'] as ReloadMoveMode,x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN)});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
   const p=planRunningReload(state,select(i),geometry);
   return p.ok?[]:[{code:'unsupported-running-reload',ruleId:RUNNING_RELOAD,message:p.reason,source:runningReloadDefinition.source}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,s=select(i);
   if(!parent||!geometry?.strike||saved.activity.instanceId!==parent.id||saved.activity.plan.id!=='running-reload'||saved.actorId!==s.actorId||saved.weaponId!==s.weaponId||saved.mode!==s.mode||saved.x!==s.x||saved.y!==s.y)throw Error('Invalid Running Reload continuation');
   const invocation=(id:string,index:number):EffectInvocation=>{
     const definition=index===0?definitions[saved.mode]:reloadDefinition;
     const facts:Record<string,Json>=index===0?movementChildFacts(saved.move):{'equipment.kind':'weapon','equipment.weaponId':saved.weaponId};
     return activityChildInvocation(parent,id,definition,facts);
   };
   const handler=(index:number)=>index===0?movement:equipment;
   return runSequentialActivity(state,saved,{
     mutate,
     prepare(working,_saved,index){
       return index===1&&planEquipmentAction(working,saved.actorId,'basic:reload',{kind:'weapon',weaponId:saved.weaponId},geometry).route!=='resolver'?'interrupt':'ready';
     },
     begin(working,_saved,index,id,rng){
       const child=invocation(id,index);
       if(handler(index).validate(working,child).length)return {status:'disrupted',changes:[],events:[],trace:[]};
       return handler(index).begin(working,child,rng);
     },
     resume(working,_saved,index,id,continuation,decision,rng){
       return handler(index).resume!(working,invocation(id,index),continuation,decision,rng);
     }
   },random,response);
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
