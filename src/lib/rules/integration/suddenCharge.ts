import { diagonalSteps, countPathDiagonals } from '../combat/gridGeometry';
import { runSequentialActivity } from './sequentialActivity';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition,ActionInstance,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent,RuleTrace,StateChange } from '../core/contracts';
import type { EffectHandler,EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
import { planGroundMovement,type GroundGeometry,type GroundPlan } from './groundMovement';
import { activityChildInvocation,movementChildFacts } from './activityChild';
import { createStrikeWindows } from './strikeWindows';
import { STRIKE,strikePilotIssues } from './atomicStrike';
import { removeCondition } from '../../combatEngine';

export const SUDDEN_CHARGE='activity:sudden-charge';
export const suddenChargeDefinition:ActionDefinition={
 id:SUDDEN_CHARGE,source:{id:SUDDEN_CHARGE,kind:'feat',name:'Sudden Charge'},automation:'automated',traits:{action:[{id:'flourish'}]},
 costs:[{id:SUDDEN_CHARGE+':cost',resource:'actions',amount:2}],target:{min:0,max:1,kind:'creature'},
 effects:[{id:SUDDEN_CHARGE+':resolve',type:'activity.sudden-charge',data:{}}]
};
type Point={x:number;y:number};
export type ChargeSelection={actorId:string;first:Point;second:Point;strike?:{targetId:string;weaponId:string}};
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Plan={ok:false;reason:string}|{ok:true;first:Move;second:Move;projected:Combatant[]};
const moveProjection=(state:readonly Combatant[],id:string,move:Move)=>state.map(c=>c.id===id?{...c,x:move.x,y:move.y,zFt:move.zFt,diagonalStepsThisTurn:diagonalSteps(c)+countPathDiagonals(move.path),conditions:removeCondition(c.conditions,'Taking Cover')}:c);
function strikeIssues(state:readonly Combatant[],s:ChargeSelection,geometry:GroundGeometry):string[]{
 if(!s.strike)return [];
 const a=state.find(c=>c.id===s.actorId),w=a?.weapons.find(w=>w.id===s.strike!.weaponId);
 if(!a||a.finisherUsed||!w||w.isRanged||!geometry.strike)return ['Melee Strike unavailable'];
 return strikePilotIssues(state,s.actorId,s.strike.targetId,w.id,geometry.strike,'subordinate',0);
}
export function planSuddenCharge(state:readonly Combatant[],s:ChargeSelection,geometry?:GroundGeometry):Plan{
 const a=state.find(c=>c.id===s.actorId);
 if(!a||a.side!=='pc'||!hasActionGrant(a,SUDDEN_CHARGE)||a.flourishUsed)return {ok:false,reason:'Sudden Charge feat and unused Flourish required'};
 if(!geometry?.strike||geometry.strike.turnOwnerId!==a.id)return {ok:false,reason:'Requires supported encounter geometry and acting turn'};
 const first=planGroundMovement(state,a.id,'stride',s.first.x,s.first.y,geometry);
 if(first.route!=='resolver')return {ok:false,reason:first.reason};
 if(first.path.length<2)return {ok:false,reason:'Select a first Stride destination'};
 const intermediate=moveProjection(state,a.id,first);
 const second=planGroundMovement(intermediate,a.id,'stride',s.second.x,s.second.y,geometry);
 if(second.route!=='resolver')return {ok:false,reason:second.reason};
 if(second.path.length<2)return {ok:false,reason:'Select a second Stride destination'};
 const projected=moveProjection(intermediate,a.id,second);
 const issues=strikeIssues(projected,s,geometry);
 if(issues.length)return {ok:false,reason:issues.join('; ')};
 return {ok:true,first,second,projected};
}
/** Explicit choices, no automatic target or weapon substitution. */
export function suddenChargeStrikeChoices(state:readonly Combatant[],s:Omit<ChargeSelection,'strike'>,geometry?:GroundGeometry){
 const p=planSuddenCharge(state,s,geometry);
 if(!p.ok||!geometry)return [];
 const actor=p.projected.find(c=>c.id===s.actorId)!;
 return p.projected.filter(t=>t.side==='enemy'&&!t.defeated).flatMap(t=>actor.weapons.filter(w=>!w.isRanged&&!strikeIssues(p.projected,{...s,strike:{targetId:t.id,weaponId:w.id}},geometry).length).map(w=>({targetId:t.id,weaponId:w.id,targetName:t.name,weaponName:w.name})));
}
type Saved={kind:'sudden-charge-v1';activity:ReturnType<typeof createActivity>;selection:ChargeSelection;move?:Move;child?:{id:string;continuation:Json}};
export function createSuddenChargeHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const windows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
 const select=(i:EffectInvocation):ChargeSelection=>{
   const f=i.action.context.facts;
   return {actorId:i.action.context.actorId,first:{x:Number(f['activity.firstX']??NaN),y:Number(f['activity.firstY']??NaN)},second:{x:Number(f['activity.secondX']??NaN),y:Number(f['activity.secondY']??NaN)},...(i.action.context.targetIds.length?{strike:{targetId:i.action.context.targetIds[0],weaponId:String(f['activity.weaponId']??'')}}:{})};
 };
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
   const p=planSuddenCharge(state,select(i),geometry);
   return p.ok?[]:[{code:'unsupported-sudden-charge',ruleId:SUDDEN_CHARGE,message:p.reason,source:suddenChargeDefinition.source}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,s=select(i);
   if(!parent||!geometry?.strike||!windows||saved.activity.instanceId!==parent.id||saved.activity.plan.id!=='sudden-charge'||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid Sudden Charge continuation');
   const childInvocation=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move!));
   return runSequentialActivity(state,saved,{
     mutate,
     initialize(){return {changes:[{id:parent.id+':flourish',entityId:s.actorId,type:'strike.flourish',source:suddenChargeDefinition.source,data:{}}]};},
     prepare(working,_saved,index){
       if(index===2)return !s.strike||strikeIssues(working,s,geometry).length?'skip':'ready';
       const point=index===0?s.first:s.second;
       const move=planGroundMovement(working,s.actorId,'stride',point.x,point.y,geometry);
       if(move.route!=='resolver'||move.path.length<2)return 'interrupt';
       saved.move=move;
       return 'ready';
     },
     begin(working,_saved,index,id,rng){
       if(index<2)return movement.begin(working,childInvocation(id),rng);
       const child:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'};
       return windows.begin(working,i.action,{instance:child,targetId:s.strike!.targetId,weaponId:s.strike!.weaponId,activity:{map:working.find(c=>c.id===s.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
     },
     resume(working,_saved,index,id,continuation,decision,rng){
       if(index<2&&!saved.move)throw Error('Missing active Stride plan');
       return index<2?movement.resume!(working,childInvocation(id),continuation,decision,rng):windows.resume(working,i.action,continuation,decision,rng);
     },
     finished(){delete saved.move;}
   },random,response);
 }
 return {type:'activity.sudden-charge',validate,
   begin(state,i,random){
     if(validate(state,i).length)throw Error('Sudden Charge unavailable');
     const plan=buildBaselineActivityPlan('sudden-charge',(action:string)=>action==='stride'?stride.id:STRIKE);
     return run(state,i,{kind:'sudden-charge-v1',activity:createActivity(plan,i.action.context.instance!.id),selection:select(i)},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='sudden-charge-v1')throw Error('Invalid Sudden Charge continuation');
     return run(state,i,saved,random,decision);
   }};
}
