import type { PreparedAction } from '../core/actionResolver';
import type { EventResolution, Json, RandomSource, ReactionChoice, ReactionDecision, RuleEvent, RuleTrace, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { applyChanges } from '../core/transactions';
import { createReactionDriver } from '../resolution/reactions.mjs';

export interface MovementPoint { x:number; y:number; zFt:number; layer?:'underground' }
export interface MovementPath { points:readonly MovementPoint[]; cost:number; suppressReactions:boolean; kind?:'jump'|'layered' }
export interface MovementProgress {spentFt:number;/** Highest circumstance penalty to Speed for this movement only. */speedPenaltyFt?:number;ruggedUsed:boolean;lensUsed?:true;budgetFt?:number;tumbleTerrainWaived?:boolean;balanceDegree?:'success'|'criticalSuccess'}
type ReactionResult={status:'finished';disruptsTrigger?:boolean;changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly RuleTrace[]}
 |{status:'window';event:RuleEvent;moveInstanceId?:string;continuation:Json;changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly RuleTrace[]};
export interface MovementWindowPorts<S>{
  authorityKey?:string;
  validateResume?(state:Readonly<S>):void;
  path(state:Readonly<S>,invocation:EffectInvocation):MovementPath|null;
  position(state:Readonly<S>,actorId:string):MovementPoint|undefined;
  canContinue(state:Readonly<S>,invocation:EffectInvocation,next:MovementPoint):boolean;
  move(state:Readonly<S>,invocation:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,path:MovementPath):readonly StateChange[];
  /** Recompute the next step against live state before and after reactions. */
  step?(state:Readonly<S>,invocation:EffectInvocation,from:MovementPoint,to:MovementPoint,progress:MovementProgress):MovementProgress|null;
  /** Bounded atomic/layered movement can have a budget even without grid steps. */
  reactionBudget?(state:Readonly<S>,invocation:EffectInvocation,path:MovementPath,penaltyFt:number):boolean;
  /** Start and pre-entry checks are transaction-owned; resume never repeats them. */
  start?(state:Readonly<S>,invocation:EffectInvocation,random:RandomSource):Extract<EventResolution,{status:'continue'|'disrupted'}>;
  beforeStep?(state:Readonly<S>,invocation:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,path:MovementPath,random:RandomSource,progress?:MovementProgress):Extract<EventResolution,{status:'continue'|'disrupted'}>&{destination?:MovementPoint;afterPlacement?:readonly StateChange[];budgetFt?:number;tumbleTerrainWaived?:boolean;balanceDegree?:'success'|'criticalSuccess'};
  finish?(state:Readonly<S>,invocation:EffectInvocation,path:MovementPath,status:'continue'|'disrupted',random:RandomSource):Extract<EventResolution,{status:'continue'|'disrupted'}>;
  enter?(state:Readonly<S>,invocation:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,path:MovementPath,random:RandomSource):Extract<EventResolution,{status:'continue'|'disrupted'}>&{
   /** Movement this square cost beyond what was paid to enter it. */
   extraFt?:number};
  /** Optional arrival window, after a completed voluntary move, independent of departure suppression. */
  completionWindow?:boolean;
  /** Trusted completion facts freeze trigger-specific eligibility before opening a reaction window. */
  completionFacts?(state:Readonly<S>,invocation:EffectInvocation,path:MovementPath,events:readonly RuleEvent[]):Record<string,Json>;
  candidates(state:Readonly<S>,action:PreparedAction,event:RuleEvent):readonly ReactionChoice[];
  beginReaction(state:Readonly<S>,action:PreparedAction,choice:ReactionChoice,event:RuleEvent,random:RandomSource):ReactionResult;
  resumeReaction(state:Readonly<S>,action:PreparedAction,choice:ReactionChoice,continuation:Json,outcome:{event:RuleEvent;disrupted:boolean},random:RandomSource):ReactionResult;
  mutate:MutationPort<S>;
}
const same=(a:MovementPoint|undefined,b:MovementPoint)=>!!a&&a.x===b.x&&a.y===b.y&&a.zFt===b.zFt&&a.layer===b.layer;
const validPoint=(p:MovementPoint)=>Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.zFt)&&(p.layer===undefined||p.layer==='underground');
function validPath(path:MovementPath|null):path is MovementPath{
 return !!path&&Array.isArray(path.points)&&path.points.length>=2&&path.points.length<=1024&&Number.isFinite(path.cost)&&path.cost>=0&&typeof path.suppressReactions==='boolean'&&path.points.every(validPoint)&&(path.kind==='jump'?path.points.length===2&&path.points.every(p=>p.layer===undefined)&&Math.max(Math.abs(path.points[1].x-path.points[0].x),Math.abs(path.points[1].y-path.points[0].y))>0:path.kind==='layered'?path.points.length===2&&path.points.some(p=>p.layer==='underground')&&path.points[0].zFt===path.points[1].zFt&&path.suppressReactions===(path.points[0].layer==='underground')&&!same(path.points[0],path.points[1]):path.kind===undefined&&path.points.every(p=>p.layer===undefined)&&path.points.slice(1).every((p,i)=>Math.max(Math.abs(p.x-path.points[i].x),Math.abs(p.y-path.points[i].y))===1));
}
type Saved={kind:'movement-windows-v1';occurrenceId:string;index:number;path:MovementPath;reaction:Json;progress?:MovementProgress;authorityKey?:string;phase?:'completion'};
function readSaved(value:Json,invocation:EffectInvocation):Saved{
 const c=value as unknown as Saved;
 if(!c||c.kind!=='movement-windows-v1'||c.occurrenceId!==invocation.occurrenceId||!validPath(c.path)||!Number.isSafeInteger(c.index)||c.index<1||c.index>=c.path.points.length||!c.reaction||c.phase!==undefined&&c.phase!=='completion'||(c.progress!==undefined&&(!Number.isFinite(c.progress.spentFt)||c.progress.spentFt<0||c.progress.speedPenaltyFt!==undefined&&(!Number.isSafeInteger(c.progress.speedPenaltyFt)||c.progress.speedPenaltyFt<=0||c.progress.speedPenaltyFt>30)||typeof c.progress.ruggedUsed!=='boolean'||c.progress.lensUsed!==undefined&&c.progress.lensUsed!==true||c.progress.tumbleTerrainWaived!==undefined&&typeof c.progress.tumbleTerrainWaived!=='boolean'||c.progress.balanceDegree!==undefined&&c.progress.balanceDegree!=='success'&&c.progress.balanceDegree!=='criticalSuccess'||c.progress.budgetFt!==undefined&&(!Number.isFinite(c.progress.budgetFt)||c.progress.budgetFt<0||c.progress.spentFt>c.progress.budgetFt))))throw Error('Invalid movement continuation');
 return c;
}
/** Phase runner: one departure window, then one square mutation and enter
 * event. Persist E's scheduler across departures to enforce one opportunity
 * per reactor per move. No separate state owner or global randomness. */
export function createMovementWindowHandler<S>(ports:MovementWindowPorts<S>):EffectHandler<S>{
 const driver=createReactionDriver({
   candidates:(state:S,action:PreparedAction,event:RuleEvent)=>[...ports.candidates(state,action,event)],
   beginReaction:ports.beginReaction,resumeReaction:ports.resumeReaction,mutate:ports.mutate,
 });
 function run(state:Readonly<S>,invocation:EffectInvocation,random:RandomSource,path:MovementPath,start:number,response?:{reaction:Json;decision:ReactionDecision;progress?:MovementProgress;phase?:'completion'}):EventResolution{
   let working=structuredClone(state) as S;
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:RuleTrace[]=[];
   const seen=new Set<string>();
   const {action,occurrenceId}=invocation,instance=action.context.instance;
   if(!instance)throw Error('Missing movement instance');
   let schedule:ReturnType<typeof driver.open>['schedule']|undefined;
   // v1 saves written before step budgets existed continue their validated route.
   let progress:MovementProgress|undefined=response?response.progress:ports.step||ports.reactionBudget?{spentFt:0,ruggedUsed:false}:undefined;
   const append=(r:{changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly RuleTrace[]})=>{
     working=applyChanges(working,r.changes??[],ports.mutate,seen);
     changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);
   };
   const pendingCompletion=(resolution:Extract<EventResolution,{status:'pending'}>,index:number):EventResolution=>({...resolution,changes,events,trace,continuation:{kind:'movement-windows-v1',occurrenceId,index,path,reaction:resolution.continuation,phase:'completion',...(progress?{progress}:{}),...(ports.authorityKey?{authorityKey:ports.authorityKey}:{})} as unknown as Json});
   if(response?.phase==='completion'){
     if(!ports.completionWindow)throw Error('Movement completion authority unavailable');
     const resolution=driver.resume(working,action,response.reaction,response.decision,random).resolution as EventResolution;
     append(resolution);
     return resolution.status==='pending'?pendingCompletion(resolution,start):{status:resolution.status==='disrupted'?'disrupted':'continue',changes,events,trace};
   }
   const finish=(status:'continue'|'disrupted'):EventResolution=>{
     const r=ports.finish?.(working,invocation,path,status,random);if(r){append(r);if(r.status==='disrupted')status='disrupted';}
     const position=ports.position(working,instance.actorId);
     if(status==='continue'&&ports.completionWindow&&position&&!same(position,path.points[0])){
       const complete:RuleEvent={id:occurrenceId+':move-completion',type:'movement.completed',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[],instance,data:{...ports.completionFacts?.(working,invocation,path,events),movementCompleted:true,suppressedMovementReactions:path.suppressReactions,x:position.x,y:position.y,zFt:position.zFt}};
       if(ports.candidates(working,action,complete).length){
        events.push(complete);
        const resolution=driver.open(working,action,complete,random,schedule).resolution as EventResolution;
        append(resolution);
        if(resolution.status==='pending')return pendingCompletion(resolution,path.points.length-1);
        if(resolution.status==='disrupted')status='disrupted';
       }
     }
     return {status,changes,events,trace};
   };
   if(!response&&start===1){const r=ports.start?.(working,invocation,random);if(r){append(r);if(r.status==='disrupted')return finish('disrupted');}}
   const event=(index:number,type:'movement.leave'|'movement.enter',point:MovementPoint):RuleEvent=>({
     id:occurrenceId+':'+index+':'+type,type,transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,
     targetIds:[],instance,data:{square:point.x+','+point.y,x:point.x,y:point.y,zFt:point.zFt,...(point.layer?{layer:point.layer}:{})},
   });
   for(let index=start;index<path.points.length;index++){
     const from=path.points[index-1];let to=path.points[index];
     if(!(index===start&&response)&&(!same(ports.position(working,instance.actorId),from)||!ports.canContinue(working,invocation,to)))return finish('disrupted');
     if(!(index===start&&response)&&progress&&ports.step){
       const next=ports.step(working,invocation,from,to,progress);
       if(!next)return finish('disrupted');
       if(next.spentFt>Math.min(progress.budgetFt??Infinity,next.budgetFt??Infinity))return finish('continue');
     }
     let result:ReturnType<typeof driver.open>|undefined;
     if(index===start&&response)result=driver.resume(working,action,response.reaction,response.decision,random);
     else{
       const leave=event(index,'movement.leave',from);events.push(leave);
       if(!path.suppressReactions)result=driver.open(working,action,leave,random,schedule,instance.id);
     }
     if(result){
       schedule=result.schedule;
       const resolution=result.resolution as EventResolution;
       append(resolution);
       if(progress)for(const e of resolution.events??[]){
         const penalty=e.data.movementSpeedPenaltyFt;
         if(e.type==='movement.speedLimit'&&e.actorId===instance.actorId&&e.parentEventId===event(index,'movement.leave',from).id&&typeof penalty==='number'&&Number.isSafeInteger(penalty)&&penalty>0&&penalty<=30)progress={...progress,speedPenaltyFt:Math.max(progress.speedPenaltyFt??0,penalty)};
       }
       if(resolution.status==='pending')return {...resolution,changes,events,trace,
         continuation:{kind:'movement-windows-v1',occurrenceId,index,path,reaction:resolution.continuation,...(progress?{progress}:{}),...(ports.authorityKey?{authorityKey:ports.authorityKey}:{})} as unknown as Json};
       if(resolution.status==='disrupted')return finish('disrupted');
       if(progress?.speedPenaltyFt&&ports.reactionBudget&&!ports.reactionBudget(working,invocation,path,progress.speedPenaltyFt))return finish('continue');
     }
     // A reaction can incapacitate, immobilize, or move the actor. Never
     // teleport to the destination or debit the action again on resume.
     if(!same(ports.position(working,instance.actorId),from)||!ports.canContinue(working,invocation,to))return finish('disrupted');
     const before=ports.beforeStep?.(working,invocation,from,to,index,path,random,progress);
     if(before){
       append(before);if(before.status==='disrupted')return finish('disrupted');
       if(before.tumbleTerrainWaived!==undefined&&progress)progress={...progress,tumbleTerrainWaived:before.tumbleTerrainWaived};
       if(before.balanceDegree!==undefined&&progress)progress={...progress,balanceDegree:before.balanceDegree};
       if(before.budgetFt!==undefined){
         if(!progress||!Number.isFinite(before.budgetFt)||before.budgetFt<progress.spentFt)throw Error('Invalid resolved movement budget');
         progress={...progress,budgetFt:Math.min(progress.budgetFt??Infinity,before.budgetFt)};
       }
       if(before.destination){if(path.kind!=='jump'||!validPoint(before.destination))throw Error('Invalid redirected landing');to=before.destination;}
     }
     if(!same(ports.position(working,instance.actorId),from)||!ports.canContinue(working,invocation,to))return finish('disrupted');
     if(progress&&ports.step){
       const next=ports.step(working,invocation,from,to,progress);if(!next)return finish('disrupted');
       if(next.spentFt>Math.min(progress.budgetFt??Infinity,next.budgetFt??Infinity))return finish('continue');
       progress={...next,...(progress.speedPenaltyFt!==undefined?{speedPenaltyFt:progress.speedPenaltyFt}:{}),...(progress.tumbleTerrainWaived!==undefined?{tumbleTerrainWaived:progress.tumbleTerrainWaived}:{}),...(progress.balanceDegree!==undefined?{balanceDegree:progress.balanceDegree}:{}),...(progress.budgetFt!==undefined?{budgetFt:Math.min(progress.budgetFt,next.budgetFt??Infinity)}:{})};
     }
     append({changes:ports.move(working,invocation,from,to,index,path)});
     if(!same(ports.position(working,instance.actorId),to))throw Error('Movement port did not reach requested square');
     const entered=event(index,'movement.enter',to);
     events.push(progress?{...entered,data:{...entered.data,spentFt:progress.spentFt}}:entered);
     if(before?.afterPlacement)append({changes:before.afterPlacement});
     const entry=ports.enter?.(working,invocation,from,to,index,path,random);
     if(entry){
       append(entry);if(entry.status==='disrupted')return finish('disrupted');
       if(entry.extraFt&&progress)progress={...progress,spentFt:progress.spentFt+entry.extraFt};
     }
     if(!same(ports.position(working,instance.actorId),to))return finish('disrupted');
   }
   return finish('continue');
 }
 return {type:'ground.move',
   validate(state,invocation){
     const path=ports.path(state,invocation);
     return validPath(path)&&same(ports.position(state,invocation.action.context.actorId),path.points[0])?[]:
       [{code:'unsupported-movement',ruleId:invocation.effect.id,message:'Invalid or unsupported movement path'}];
   },
   begin(state,invocation,random){
     const path=ports.path(state,invocation);
     if(!validPath(path))throw Error('Missing movement path');
     return run(state,invocation,random,path,1);
   },
   resume(state,invocation,continuation,decision,random){
     const saved=readSaved(continuation,invocation);
     if(saved.authorityKey!==ports.authorityKey)throw Error('Movement continuation authority changed');
     ports.validateResume?.(state);
     return run(state,invocation,random,saved.path,saved.index,{reaction:saved.reaction,decision,progress:saved.progress,phase:saved.phase});
   },
 };
}
