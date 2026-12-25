import { runSequentialActivity } from './sequentialActivity';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, EventResolution, Json, RandomSource, ReactionDecision } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import {SWITCH_FORM} from '../combat/loadedShot';
import {switchWeaponForm} from '../traits/combinationWeapons';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {creatureDistanceFt} from '../combat/gridGeometry';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
import { equipmentActionDefinitions, planEquipmentAction, createEquipmentHandler } from './equipmentActions';
import { planGroundMovement, projectGroundMove, type GroundGeometry, type GroundMoveMode, type GroundPlan } from './groundMovement';

export const RUNNING_RELOAD='activity:running-reload';
/** Touch and Go (Way of the Triggerbrand's reload): you can Step toward an
 * enemy, can Interact to change your combination weapon's form, and then
 * Interact to reload. */
export const TOUCH_AND_GO='actions:WpCs3QmPVn8SRbXy';
export const hasTouchAndGo=(actor:Combatant)=>actor.side==='pc'&&!actor.masterCombatantId&&ownsClassChoice(actor,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:YryaWAGcHeaRnXzS',action:{id:TOUCH_AND_GO,cost:1}});
const reloadDefinition=equipmentActionDefinitions.find(d=>d.id==='basic:reload')!,switchDefinition=equipmentActionDefinitions.find(d=>d.id===SWITCH_FORM)!;
export const runningReloadDefinition:ActionDefinition={
 id:RUNNING_RELOAD,source:{id:RUNNING_RELOAD,kind:'feat',name:'Running Reload'},automation:'automated',traits:{action:[]},
 costs:[{id:RUNNING_RELOAD+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:RUNNING_RELOAD+':resolve',type:'activity.running-reload',data:{}}]
};
export const touchAndGoDefinition:ActionDefinition={...runningReloadDefinition,id:TOUCH_AND_GO,source:{id:TOUCH_AND_GO,kind:'class',name:'Touch and Go'},
 costs:[{id:TOUCH_AND_GO+':cost',resource:'actions',amount:1}],effects:[{id:TOUCH_AND_GO+':resolve',type:'activity.running-reload',data:{}}]};
export const reloadActivityIds:readonly string[]=[RUNNING_RELOAD,TOUCH_AND_GO];
type ReloadMoveMode=Exclude<GroundMoveMode,'crawl'>;
/** `stay` is Touch and Go without its Step. */
type Selection={actionId?:string;actorId:string;weaponId:string;mode:ReloadMoveMode|'stay';x:number;y:number;switchForm?:boolean};
type Step='move'|'switch'|'reload';
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Plan={ok:false;reason:string}|{ok:true;move?:Move;steps:Step[]};
const fail=(reason:string):Plan=>({ok:false,reason});
export function planRunningReload(state:readonly Combatant[],s:Selection,geometry?:GroundGeometry):Plan{
 const actor=state.find(c=>c.id===s.actorId),touch=s.actionId===TOUCH_AND_GO;
 if(!actor||actor.side!=='pc'||!(touch?hasTouchAndGo(actor):hasActionGrant(actor,RUNNING_RELOAD)))return fail(touch?'Way of the Triggerbrand required':'Running Reload feat required');
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return fail('Requires supported encounter geometry and acting turn');
 if(touch?s.mode!=='step'&&s.mode!=='stay':s.mode!=='stride'&&s.mode!=='step')return fail(touch?'Touch and Go moves with a Step':'Only Stride and Step currently supported');
 if(s.switchForm&&!touch)return fail('Running Reload does not change a weapon\'s form');
 const weapon=actor.weapons.find(w=>w.id===s.weaponId);
 if(touch&&!weapon?.otherForm)return fail('Requires a wielded combination weapon');
 let projected=state as Combatant[],move:Move|undefined;
 if(s.mode!=='stay'){
  const planned=planGroundMovement(state,actor.id,s.mode,s.x,s.y,geometry);
  if(planned.route!=='resolver')return fail(planned.reason);
  if(planned.path.length<2)return fail('Choose a movement destination');
  projected=projectGroundMove(state,actor.id,planned,geometry);
  const moved=projected.find(c=>c.id===actor.id)!;
  if(touch&&!projected.some(c=>c.side==='enemy'&&!c.defeated&&creatureDistanceFt(moved,c)<creatureDistanceFt(actor,c)))return fail('Step toward an enemy');
  move=planned;
 }
 // The gun is reloaded in its ranged form, so the form changes after the
 // reload when it is becoming a melee weapon, and before it otherwise.
 const empty=weapon?.loaded===false,change:Step[]=s.switchForm?['switch']:[],reload:Step[]=empty||!touch?['reload']:[];
 const steps:Step[]=[...(move?['move' as const]:[]),...(weapon?.isRanged?[...reload,...change]:[...change,...reload])];
 if(!steps.length)return fail('The weapon is loaded: Step or change its form');
 for(const step of steps){
  if(step==='move')continue;
  const id=step==='switch'?SWITCH_FORM:'basic:reload';
  const plan=planEquipmentAction(projected,actor.id,id,{kind:'weapon',weaponId:s.weaponId},geometry);
  if(plan.route!=='resolver')return fail(plan.reason);
  if(step==='switch')projected=projected.map(c=>c.id===actor.id?{...c,...switchWeaponForm(c,s.weaponId)}:c);
 }
 return {ok:true,...(move?{move}:{}),steps};
}
type Saved=Selection&{kind:'running-reload-v1';activity:ReturnType<typeof createActivity>;move?:Move;/** Absent in checkpoints of the first version: move, then reload. */steps?:Step[];child?:{id:string;continuation:Json}};
export function createRunningReloadHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,definitions:Record<ReloadMoveMode,ActionDefinition>):EffectHandler<Combatant[]>{
 const equipment=createEquipmentHandler(geometry,mutate);
 const select=(i:EffectInvocation):Selection=>{
  const facts=i.action.context.facts;
  return {...(i.action.definition.id===TOUCH_AND_GO?{actionId:TOUCH_AND_GO,switchForm:facts['activity.switchForm']===true}:{}),actorId:i.action.context.actorId,weaponId:String(facts['activity.weaponId']??''),mode:facts['activity.mode'] as Selection['mode'],x:Number(facts['activity.x']??NaN),y:Number(facts['activity.y']??NaN)};
 };
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
   const p=planRunningReload(state,select(i),geometry);
   return p.ok?[]:[{code:'unsupported-running-reload',ruleId:i.action.definition.id,message:p.reason,source:i.action.definition.source}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,s=select(i),steps=saved.steps??['move','reload'];
   if(!parent||!geometry?.strike||saved.activity.instanceId!==parent.id||saved.actionId!==s.actionId||saved.actorId!==s.actorId||saved.weaponId!==s.weaponId||saved.mode!==s.mode||saved.x!==s.x&&saved.mode!=='stay'||saved.y!==s.y&&saved.mode!=='stay'||saved.switchForm!==s.switchForm)throw Error('Invalid Running Reload continuation');
   const invocation=(id:string,index:number):EffectInvocation=>{
     const step=steps[index];
     if(step==='move')return activityChildInvocation(parent,id,definitions[saved.mode as ReloadMoveMode],movementChildFacts(saved.move!));
     return activityChildInvocation(parent,id,step==='switch'?switchDefinition:reloadDefinition,{'equipment.kind':'weapon','equipment.weaponId':saved.weaponId});
   };
   const handler=(index:number)=>steps[index]==='move'?movement:equipment;
   return runSequentialActivity(state,saved,{
     mutate,
     prepare(working,_saved,index){
       return steps[index]!=='move'&&planEquipmentAction(working,saved.actorId,steps[index]==='switch'?SWITCH_FORM:'basic:reload',{kind:'weapon',weaponId:saved.weaponId},geometry).route!=='resolver'?'interrupt':'ready';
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
     const plan=s.actionId===TOUCH_AND_GO?{id:TOUCH_AND_GO,mapTiming:'sequential' as const,steps:p.steps.map(step=>({actionId:step==='move'?definitions.step.id:step==='switch'?SWITCH_FORM:'basic:reload'}))}
      :buildBaselineActivityPlan('running-reload',(action:string)=>action==='interact'?'basic:reload':definitions[s.mode as ReloadMoveMode].id,{movement:s.mode});
     return run(state,i,{...s,kind:'running-reload-v1',activity:createActivity(plan,i.action.context.instance!.id),steps:p.steps,...(p.move?{move:p.move}:{})},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='running-reload-v1')throw Error('Invalid Running Reload continuation');
     return run(state,i,saved,random,decision);
   }};
}
