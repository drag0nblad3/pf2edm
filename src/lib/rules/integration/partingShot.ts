import { runSequentialActivity } from './sequentialActivity';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
import { planGroundMovement, projectGroundMove, type GroundGeometry, type GroundPlan } from './groundMovement';
import { createStrikeWindows } from './strikeWindows';
import { STRIKE, strikePilotIssues } from './atomicStrike';

/** Parting Shot (PC1 fighter L4, feats:4PvmSnyp3URIqJUM): Step, then a ranged
 * Strike with the required loaded or reload-0 weapon; the target is off-guard
 * against that attack. The player chooses the Step square, target and weapon. */
export const PARTING_SHOT='activity:parting-shot';
export const partingShotDefinition:ActionDefinition={
 id:PARTING_SHOT,source:{id:'feats:4PvmSnyp3URIqJUM',kind:'feat',name:'Parting Shot'},automation:'automated',traits:{action:[]},
 costs:[{id:PARTING_SHOT+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:PARTING_SHOT+':resolve',type:'activity.parting-shot',data:{}}]
};
type Move=Extract<GroundPlan,{route:'resolver'}>;
export type PartingShotSelection={actorId:string;targetId:string;weaponId:string;x:number;y:number};
type Plan={ok:false;reason:string}|{ok:true;move:Move;projected:Combatant[]};
function shotIssues(state:readonly Combatant[],s:PartingShotSelection,geometry:GroundGeometry):string[]{
 const a=state.find(c=>c.id===s.actorId),w=a?.weapons.find(w=>w.id===s.weaponId);
 if(!a||!w||!w.isRanged||!geometry.strike)return ['Parting Shot requires a loaded ranged weapon or a ranged weapon with reload 0'];
 return strikePilotIssues(state,s.actorId,s.targetId,w.id,geometry.strike,'subordinate',0,false,STRIKE,true);
}
export function planPartingShot(state:readonly Combatant[],s:PartingShotSelection,geometry?:GroundGeometry):Plan{
 const actor=state.find(c=>c.id===s.actorId);
 if(!actor||actor.side!=='pc'||!hasActionGrant(actor,PARTING_SHOT))return {ok:false,reason:'Parting Shot feat required'};
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return {ok:false,reason:'Requires supported encounter geometry and acting turn'};
 const w=actor.weapons.find(w=>w.id===s.weaponId);
 if(!w||!w.isRanged)return {ok:false,reason:'Parting Shot requires a loaded ranged weapon or a ranged weapon with reload 0'};
 const move=planGroundMovement(state,actor.id,'step',s.x,s.y,geometry);
 if(move.route!=='resolver')return {ok:false,reason:move.reason};
 if(move.path.length<2)return {ok:false,reason:'Choose a Step destination'};
 const projected=projectGroundMove(state,actor.id,move,geometry);
 const issues=shotIssues(projected,s,geometry);
 return issues.length?{ok:false,reason:issues.join('; ')}:{ok:true,move,projected};
}
export function partingShotRequest(id:string,s:PartingShotSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:PARTING_SHOT,targetIds:[s.targetId],choices:{weaponId:s.weaponId,x:s.x,y:s.y}};
}
type Saved={kind:'parting-shot-v1';activity:ReturnType<typeof createActivity>;selection:PartingShotSelection;move:Move;child?:{id:string;continuation:Json}};
export function createPartingShotHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,step:ActionDefinition):EffectHandler<Combatant[]>{
 const windows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
 const select=(i:EffectInvocation):PartingShotSelection=>{
  const f=i.action.context.facts;
  return {actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0]??'',weaponId:String(f['activity.weaponId']??''),x:Number(f['activity.x']??NaN),y:Number(f['activity.y']??NaN)};
 };
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
  const p=planPartingShot(state,select(i),geometry);
  return p.ok?[]:[{code:'unsupported-parting-shot',ruleId:PARTING_SHOT,message:p.reason,source:partingShotDefinition.source}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!geometry?.strike||!windows||saved.activity.instanceId!==parent.id||saved.activity.plan.id!=='step-strike'||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid Parting Shot continuation');
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===1)return shotIssues(working,s,geometry).length?'skip':'ready';
    return 'ready';
   },
   begin(working,_saved,index,id,rng){
    if(index===0)return movement.begin(working,activityChildInvocation(parent,id,step,movementChildFacts(saved.move)),rng);
    const child:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'};
    return windows.begin(working,i.action,{instance:child,targetId:s.targetId,weaponId:s.weaponId,activity:{map:working.find(c=>c.id===s.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false,offGuard:true}},rng);
   },
   resume(working,_saved,index,id,continuation,decision,rng){
    return index===0?movement.resume!(working,activityChildInvocation(parent,id,step,movementChildFacts(saved.move)),continuation,decision,rng):windows.resume(working,i.action,continuation,decision,rng);
   }
  },random,response);
 }
 return {type:'activity.parting-shot',validate,
  begin(state,i,random){
   const s=select(i),p=planPartingShot(state,s,geometry);
   if(!p.ok)throw Error(p.reason);
   const plan=buildBaselineActivityPlan('step-strike',(action:string)=>action==='step'?step.id:STRIKE);
   return run(state,i,{kind:'parting-shot-v1',activity:createActivity(plan,i.action.context.instance!.id),selection:s,move:p.move},random);
  },
  resume(state,i,value,decision,random){
   const saved=structuredClone(value) as unknown as Saved;
   if(saved?.kind!=='parting-shot-v1')throw Error('Invalid Parting Shot continuation');
   return run(state,i,saved,random,decision);
  }};
}
