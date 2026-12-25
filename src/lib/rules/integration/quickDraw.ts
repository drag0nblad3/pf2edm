import { activityChildInvocation } from './activityChild';
import { runSequentialActivity } from './sequentialActivity';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, EventResolution, Json, RandomSource, ReactionDecision } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createManipulateReactionDriver,rangedAttackThreats,rootReactionWindowsEnabled} from './manipulateReactionDriver';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import type {RuleEvent} from '../core/contracts';
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
import { equipmentActionDefinitions, planEquipmentAction, applyEquipmentChange, createEquipmentHandler } from './equipmentActions';
import { createStrikeWindows } from './strikeWindows';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {POUR_BOMB} from '../combat/loadedShot';
import {RISKY_RELOAD,ALCHEMICAL_SHOT} from '../combat/loadedShot';
import {isFirearm} from './weaponMisfire';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import { combatContextOptions } from './combatContextOptions';
import { finisherIds,RETREATING_FINISHER,retreatStepChoice,type RetreatStep } from './swashbucklerFinishers';
import type { GroundGeometry } from './groundMovement';

export const QUICK_DRAW='activity:quick-draw';
export const QUICK_SHOT='activity:quick-shot';
/** Brandishing Draw (PC2 swashbuckler L2): draw, then Strike or a one-action finisher with that weapon. */
export const BRANDISHING_DRAW='activity:brandishing-draw';
type DrawAction=typeof QUICK_DRAW|typeof QUICK_SHOT|typeof BRANDISHING_DRAW|typeof RISKY_RELOAD|typeof ALCHEMICAL_SHOT;
export const interactStrikeIds:readonly string[]=[QUICK_DRAW,QUICK_SHOT,BRANDISHING_DRAW,RISKY_RELOAD,ALCHEMICAL_SHOT];
/** The Interact each one opens with; drawing the weapon unless listed. */
const interactOf=(action:DrawAction)=>action===RISKY_RELOAD?'basic:reload' as const:action===ALCHEMICAL_SHOT?POUR_BOMB:'basic:draw' as const;
/** A failure jams the gun, and the Interact comes with a feat known by its published id. */
const gamble=(action:DrawAction)=>action===RISKY_RELOAD||action===ALCHEMICAL_SHOT;
const owns=(actor:Combatant,action:DrawAction)=>gamble(action)?ownsPublishedFeat(actor,action):hasActionGrant(actor,action);
const gambleIssue=(actor:Combatant,weaponId:string,action:DrawAction)=>action===RISKY_RELOAD?
 actor.flourishUsed?'Flourish already used this turn':isFirearm(actor.weapons.find(w=>w.id===weaponId))?undefined:'Risky Reload uses a firearm':undefined;
const interactDefinition=(action:DrawAction)=>equipmentActionDefinitions.find(d=>d.id===interactOf(action))!;
const selectionOf=(weaponId:string,bombId?:string)=>({kind:'weapon' as const,weaponId,...(bombId?{bombId}:{})});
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
export const brandishingDrawDefinition:ActionDefinition={
 ...quickDrawDefinition,id:BRANDISHING_DRAW,source:{id:'feats:E25gWBCsDm3DbJdO',kind:'feat',name:'Brandishing Draw'},
 costs:[{id:BRANDISHING_DRAW+':cost',resource:'actions',amount:1}],
 effects:[{id:BRANDISHING_DRAW+':resolve',type:'activity.quick-draw',data:{}}]
};
export const riskyReloadDefinition:ActionDefinition={
 ...quickDrawDefinition,id:RISKY_RELOAD,source:{id:RISKY_RELOAD,kind:'feat',name:'Risky Reload'},traits:{action:[{id:'flourish'},{id:'gunslinger'}]},
 costs:[{id:RISKY_RELOAD+':cost',resource:'actions',amount:1}],
 effects:[{id:RISKY_RELOAD+':resolve',type:'activity.quick-draw',data:{}}]
};
export const alchemicalShotDefinition:ActionDefinition={
 ...quickDrawDefinition,id:ALCHEMICAL_SHOT,source:{id:ALCHEMICAL_SHOT,kind:'feat',name:'Alchemical Shot'},traits:{action:[{id:'gunslinger'}]},
 costs:[{id:ALCHEMICAL_SHOT+':cost',resource:'actions',amount:2}],
 effects:[{id:ALCHEMICAL_SHOT+':resolve',type:'activity.quick-draw',data:{}}]
};
/** The finisher a Brandishing Draw makes instead of a Strike, if any. */
const childStrike=(action:DrawAction,finisher:unknown)=>action===BRANDISHING_DRAW&&typeof finisher==='string'&&finisherIds.includes(finisher)?finisher:STRIKE;
export function quickShotWeapon(w:Combatant['weapons'][number]|undefined):boolean{
 return !!w&&w.isRanged&&['bow','crossbow'].includes(w.group??'')&&(w.reload===0||w.reload>0&&w.loaded===true);
}
function drawStrikeGeometry(geometry:GroundGeometry){
 const g=geometry.strike!;
 return rootReactionWindowsEnabled(g)?{...g,nativeSubordinateRangedReactionWindow:true}:g;
}
function rangedChildIssues(state:readonly Combatant[],actorId:string,weaponId:string,geometry:GroundGeometry){
 const actor=state.find(c=>c.id===actorId),g=geometry.strike!;
 if(!actor?.weapons.find(w=>w.id===weaponId)?.isRanged)return [];
 const threats=rangedAttackThreats(state,actor,geometry);
 if(!threats.length)return [];
 return !rootReactionWindowsEnabled(g)||threats.some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actorId,weapon.id,g,'reaction',0).length)?['Unsupported subordinate ranged reaction']:[];
}
export function quickDrawIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry?:GroundGeometry,action:DrawAction=QUICK_DRAW,finisher?:string,bombId?:string):string[]{
 if(finisher!==undefined&&childStrike(action,finisher)===STRIKE)return ['Only Brandishing Draw can end in a finisher'];
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.side!=='pc'||actor.finisherUsed||!owns(actor,action))return ['Requires the acquired Draw–Strike feat and permission to Strike'];
 {const issue=gambleIssue(actor,weaponId,action);if(issue)return [issue];}
 if(action===QUICK_SHOT&&!quickShotWeapon(actor.weapons.find(w=>w.id===weaponId)))return ['Quick Shot requires a loaded or reload-0 bow or crossbow'];
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actorId)return ['Quick Draw requires supported geometry and the acting turn'];
 const plan=planEquipmentAction(state,actorId,interactOf(action),selectionOf(weaponId,bombId),geometry);
 if(plan.route!=='resolver')return [plan.reason];
 // Validate the actual weapon and target on a pure hypothetical draw. No
 // reaction, roll, resource or mutation is committed during preview.
 const drawn=applyEquipmentChange(state,{id:'preview:draw',entityId:actorId,type:'equipment.change',source:interactDefinition(action).source,data:{actionId:interactOf(action),...selectionOf(weaponId,bombId)}});
 return [...rangedChildIssues(drawn,actorId,weaponId,geometry),...strikePilotIssues(drawn,actorId,targetId,weaponId,drawStrikeGeometry(geometry),'subordinate',0,false,childStrike(action,finisher),true)];
}
type ActivityState=ReturnType<typeof createActivity>;
type Saved={kind:'quick-draw-v1';action?:DrawAction;activity:ActivityState;actorId:string;targetId:string;weaponId:string;finisher?:string;bombId?:string;retreatStep?:RetreatStep;child?:{id:string;continuation:Json}};
export function createQuickDrawHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const equipment=createEquipmentHandler(geometry,mutate);
 const rangedDriver=createManipulateReactionDriver(geometry,mutate);
 const regenerationKey=staticRegenerationAuthorityKey(geometry?.strike?.regeneration);
 const select=(i:EffectInvocation)=>{const f=i.action.context.facts['activity.finisher'],step=f===RETREATING_FINISHER?retreatStepChoice(i.action.context.facts['activity.retreatStep']):undefined;return {actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??''),...(typeof f==='string'?{finisher:f}:{}),...(typeof i.action.context.facts['activity.bombId']==='string'?{bombId:i.action.context.facts['activity.bombId']}:{}),...(step?{retreatStep:{x:step.x,y:step.y}}:{})};};
 const actionFor=(i:EffectInvocation):DrawAction=>{const id=i.action.definition.id;if(!interactStrikeIds.includes(id))throw Error('Unknown Draw–Strike activity');return id as DrawAction;};
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const s=select(i),action=actionFor(i);return quickDrawIssues(state,s.actorId,s.targetId,s.weaponId,geometry,action,s.finisher,s.bombId).map(message=>({code:'unsupported-quick-draw',ruleId:action,message,source:i.action.definition.source}));};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,action=actionFor(i);
   if((saved.action??QUICK_DRAW)!==action||!parent||!geometry?.strike||saved.activity.instanceId!==parent.id||saved.actorId!==parent.actorId||saved.targetId!==i.action.context.targetIds[0]||saved.weaponId!==i.action.context.facts['activity.weaponId']||(saved.finisher??undefined)!==(typeof i.action.context.facts['activity.finisher']==='string'?i.action.context.facts['activity.finisher']:undefined)||saved.activity.plan.id!=='quick-draw'||saved.bombId!==select(i).bombId||JSON.stringify(saved.retreatStep??null)!==JSON.stringify(select(i).retreatStep??null))throw Error('Invalid Quick Draw continuation');
   const strikeGeometry=drawStrikeGeometry(geometry);
   const windows=createStrikeWindows(strikeGeometry);
   const drawInvocation=(working:readonly Combatant[],id:string):EffectInvocation=>{
     const actor=working.find(c=>c.id===saved.actorId)!;
     const projected=combatContextOptions(actor,undefined,saved.weaponId);
     return activityChildInvocation(parent,id,interactDefinition(action),{'equipment.kind':'weapon','equipment.weaponId':saved.weaponId,...(saved.bombId?{'equipment.bombId':saved.bombId}:{})},projected.options);
   };
   const strikeId=childStrike(action,saved.finisher);
   const instance=(id:string):ActionInstance=>({id,rootId:parent.rootId,parentId:parent.id,actorId:saved.actorId,actionId:strikeId,mode:'subordinate'});
   const strikeIssues=(working:readonly Combatant[])=>[...rangedChildIssues(working,saved.actorId,saved.weaponId,geometry),...strikePilotIssues(working,saved.actorId,saved.targetId,saved.weaponId,strikeGeometry,'subordinate',0,false,strikeId,true)];
   const strike=(working:readonly Combatant[],id:string,rng:RandomSource)=>windows.begin(working,i.action,{instance:instance(id),targetId:saved.targetId,weaponId:saved.weaponId,...(saved.retreatStep?{retreatStep:saved.retreatStep}:{}),activity:{map:working.find(c=>c.id===saved.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false,...(gamble(action)?{misfires:true}:{})}},rng);
   const settleRanged=(working:readonly Combatant[],id:string,r:EventResolution,rng:RandomSource,event?:RuleEvent):EventResolution=>{
     const events=[...(event?[event]:[]),...r.events??[]];
     if(r.status==='pending')return {...r,events,continuation:json({kind:'quick-shot-ranged-v1',id,inner:r.continuation,regenerationKey})};
     const after=applyChanges([...working],r.changes??[],mutate,new Set());
     const actor=after.find(c=>c.id===saved.actorId);
     if(r.status==='disrupted'||!actor||actor.defeated||actor.currentHp<=0||strikeIssues(after).length)return {...r,events,status:'disrupted'};
     const next=strike(after,id,rng);
     return {...next,changes:[...r.changes??[],...next.changes??[]],events:[...events,...next.events??[]],trace:[...r.trace??[],...next.trace??[]]};
   };
   return runSequentialActivity(state,saved,{
     mutate,
     ...(action===RISKY_RELOAD?{initialize:()=>({changes:[{id:parent.id+':flourish',type:'strike.flourish',entityId:saved.actorId,source:riskyReloadDefinition.source,data:{}}]})}:{}),
     prepare(working,_saved,index){
       const actor=working.find(c=>c.id===saved.actorId);
       return !actor||actor.finisherUsed||!owns(actor,action)||action===QUICK_SHOT&&!quickShotWeapon(actor.weapons.find(w=>w.id===saved.weaponId))||(index===0?planEquipmentAction(working,saved.actorId,interactOf(action),selectionOf(saved.weaponId,saved.bombId),geometry).route!=='resolver':strikeIssues(working).length>0)?'interrupt':'ready';
     },
     begin(working,_saved,index,id,rng){
       if(index===0)return equipment.begin(working,drawInvocation(working,id),rng);
       const actor=working.find(c=>c.id===saved.actorId)!;
       if(actor.weapons.find(w=>w.id===saved.weaponId)?.isRanged&&rangedAttackThreats(working,actor,geometry).length){
         const child=instance(id),event:RuleEvent={id:id+':ranged-trigger',type:'check.before',transactionId:parent.rootId,actorId:saved.actorId,actionId:STRIKE,targetIds:[saved.targetId],instance:child,data:{window:'ranged-attack'}};
         return settleRanged(working,id,rangedDriver.open(working,i.action,event,rng).resolution as EventResolution,rng,event);
       }
       return strike(working,id,rng);
     },
     resume(working,_saved,index,id,continuation,decision,rng){
       if(index===0)return equipment.resume!(working,drawInvocation(working,id),continuation,decision,rng);
       const pending=continuation as unknown as {kind:string;id:string;inner:Json;regenerationKey?:string};
       if(pending?.kind==='quick-shot-ranged-v1'){
         if(pending.id!==id||pending.regenerationKey!==regenerationKey)throw Error('Invalid subordinate ranged continuation');
         const issue=nativeRegenerationIssue(working,strikeGeometry.encounter.id,strikeGeometry.regeneration);if(issue)throw Error(issue);
         return settleRanged(working,id,rangedDriver.resume(working,i.action,pending.inner,decision,rng).resolution as EventResolution,rng);
       }
       return windows.resume(working,i.action,continuation,decision,rng);
     }
   },random,response);
 }
 return {type:'activity.quick-draw',validate,
   begin(state,i,random){
     if(validate(state,i).length)throw Error('Quick Draw unavailable');
     const plan=buildBaselineActivityPlan('quick-draw',(step:string)=>step==='interact'?interactOf(actionFor(i)):STRIKE);
     return run(state,i,{kind:'quick-draw-v1',action:actionFor(i),activity:createActivity(plan,i.action.context.instance!.id),...select(i)},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='quick-draw-v1')throw Error('Invalid Quick Draw continuation');
     return run(state,i,saved,random,decision);
   }};
}
