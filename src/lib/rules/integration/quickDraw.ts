import { activityChildInvocation } from './activityChild';
import { runSequentialActivity } from './sequentialActivity';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, EventResolution, Json, RandomSource, ReactionDecision } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
import { equipmentActionDefinitions, planEquipmentAction, applyEquipmentChange, createEquipmentHandler } from './equipmentActions';
import { createStrikeWindows } from './strikeWindows';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import { combatContextOptions } from './combatContextOptions';
import type { GroundGeometry } from './groundMovement';

export const QUICK_DRAW='activity:quick-draw';
export const QUICK_SHOT='activity:quick-shot';
type DrawAction=typeof QUICK_DRAW|typeof QUICK_SHOT;
const drawDefinition=equipmentActionDefinitions.find(d=>d.id==='basic:draw')!;
export const quickDrawDefinition:ActionDefinition={
 id:QUICK_DRAW,source:{id:QUICK_DRAW,kind:'feat',name:'Quick Draw'},automation:'automated',traits:{action:[]},
 costs:[{id:QUICK_DRAW+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:QUICK_DRAW+':resolve',type:'activity.quick-draw',data:{}}]
};
export const quickShotDefinition:ActionDefinition={
 ...quickDrawDefinition,id:QUICK_SHOT,source:{id:'feats:xRTlbvvBzURgC6M2',kind:'feat',name:'Quick Shot',edition:'remaster'},
 costs:[{id:QUICK_SHOT+':cost',resource:'actions',amount:1}],
 effects:[{id:QUICK_SHOT+':resolve',type:'activity.quick-draw',data:{}}]
};
export function quickShotWeapon(w:Combatant['weapons'][number]|undefined):boolean{
 return !!w&&w.isRanged&&['bow','crossbow'].includes(w.group??'')&&(w.reload===0||w.reload>0&&w.loaded===true);
}
export function quickDrawIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry?:GroundGeometry,action:DrawAction=QUICK_DRAW):string[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.side!=='pc'||actor.finisherUsed||!hasActionGrant(actor,action))return ['Requires the acquired Draw–Strike feat and permission to Strike'];
 if(action===QUICK_SHOT&&!quickShotWeapon(actor.weapons.find(w=>w.id===weaponId)))return ['Quick Shot requires a loaded or reload-0 bow or crossbow'];
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actorId)return ['Quick Draw requires supported geometry and the acting turn'];
 const plan=planEquipmentAction(state,actorId,'basic:draw',{kind:'weapon',weaponId},geometry);
 if(plan.route!=='resolver')return [plan.reason];
 // Validate the actual weapon and target on a pure hypothetical draw. No
 // reaction, roll, resource or mutation is committed during preview.
 const drawn=applyEquipmentChange(state,{id:'preview:draw',entityId:actorId,type:'equipment.change',source:drawDefinition.source,data:{actionId:'basic:draw',kind:'weapon',weaponId}});
 return strikePilotIssues(drawn,actorId,targetId,weaponId,geometry.strike,'subordinate',0,false,STRIKE,true);
}
type ActivityState=ReturnType<typeof createActivity>;
type Saved={kind:'quick-draw-v1';action?:DrawAction;activity:ActivityState;actorId:string;targetId:string;weaponId:string;child?:{id:string;continuation:Json}};
export function createQuickDrawHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const equipment=createEquipmentHandler(geometry,mutate);
 const windows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
 const select=(i:EffectInvocation)=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??'')});
 const actionFor=(i:EffectInvocation):DrawAction=>{const id=i.action.definition.id;if(id!==QUICK_DRAW&&id!==QUICK_SHOT)throw Error('Unknown Draw–Strike activity');return id;};
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const s=select(i),action=actionFor(i);return quickDrawIssues(state,s.actorId,s.targetId,s.weaponId,geometry,action).map(message=>({code:'unsupported-quick-draw',ruleId:action,message,source:i.action.definition.source}));};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,action=actionFor(i);
   if((saved.action??QUICK_DRAW)!==action||!parent||!geometry?.strike||!windows||saved.activity.instanceId!==parent.id||saved.actorId!==parent.actorId||saved.targetId!==i.action.context.targetIds[0]||saved.weaponId!==i.action.context.facts['activity.weaponId']||saved.activity.plan.id!=='quick-draw')throw Error('Invalid Quick Draw continuation');
   const strikeGeometry=geometry.strike;
   const drawInvocation=(working:readonly Combatant[],id:string):EffectInvocation=>{
     const actor=working.find(c=>c.id===saved.actorId)!;
     const projected=combatContextOptions(actor,undefined,saved.weaponId);
     return activityChildInvocation(parent,id,drawDefinition,{'equipment.kind':'weapon','equipment.weaponId':saved.weaponId},projected.options);
   };
   const instance=(id:string):ActionInstance=>({id,rootId:parent.rootId,parentId:parent.id,actorId:saved.actorId,actionId:STRIKE,mode:'subordinate'});
   return runSequentialActivity(state,saved,{
     mutate,
     prepare(working,_saved,index){
       const actor=working.find(c=>c.id===saved.actorId);
       return !actor||actor.finisherUsed||!hasActionGrant(actor,action)||action===QUICK_SHOT&&!quickShotWeapon(actor.weapons.find(w=>w.id===saved.weaponId))||(index===0?planEquipmentAction(working,saved.actorId,'basic:draw',{kind:'weapon',weaponId:saved.weaponId},geometry).route!=='resolver':strikePilotIssues(working,saved.actorId,saved.targetId,saved.weaponId,strikeGeometry,'subordinate',0,false,STRIKE,true).length>0)?'interrupt':'ready';
     },
     begin(working,_saved,index,id,rng){
       if(index===0)return equipment.begin(working,drawInvocation(working,id),rng);
       return windows.begin(working,i.action,{instance:instance(id),targetId:saved.targetId,weaponId:saved.weaponId,activity:{map:working.find(c=>c.id===saved.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
     },
     resume(working,_saved,index,id,continuation,decision,rng){
       return index===0?equipment.resume!(working,drawInvocation(working,id),continuation,decision,rng):windows.resume(working,i.action,continuation,decision,rng);
     }
   },random,response);
 }
 return {type:'activity.quick-draw',validate,
   begin(state,i,random){
     if(validate(state,i).length)throw Error('Quick Draw unavailable');
     const plan=buildBaselineActivityPlan('quick-draw',(action:string)=>action==='interact'?'basic:draw':STRIKE);
     return run(state,i,{kind:'quick-draw-v1',action:actionFor(i),activity:createActivity(plan,i.action.context.instance!.id),...select(i)},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='quick-draw-v1')throw Error('Invalid Quick Draw continuation');
     return run(state,i,saved,random,decision);
   }};
}
