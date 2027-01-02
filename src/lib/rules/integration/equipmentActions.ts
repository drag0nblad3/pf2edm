import {isRecord} from '../core/predicates';
import {CLEAR_PATH,clearPathChange,applyClearPathShove} from './gunslingerClearPath';
import {THOUGHTFUL_RELOAD,thoughtfulRecallChange,applyThoughtfulRecall,type ThoughtfulRecallSelection} from './gunslingerThoughtfulReload';
import {encounterHideShelter,resolveCombatHide} from './combatHide';
import {applyChanges,type MutationPort} from '../core/transactions';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {createManipulateReactionDriver} from './manipulateReactionDriver';
import type {EffectInvocation,EffectHandler} from '../core/effectRegistry';
import type {EventResolution,Json,RandomSource,ReactionDecision,RuleEvent,RuleIssue,StateChange} from '../core/contracts';
import type {Combatant} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {projectCombatConditions} from './combatConditionProjection';
import {spokenDiversionEligible,rollSpokenDiversion,createDiversionBinding} from './createDiversion';
import {resolvePaidSkillDefenseChild} from './skillDefenseEffects';
import {RACONTEUR_DEMORALIZE,isReloadDemoralize,raconteurDemoralizeChange} from './gunslingerReloadDemoralize';
import {COVERED_RELOAD,hasCoveredReload,LIGHTNING_SWAP,planLightningSwap,swapSource,planEquipmentAction,applyEquipmentChange,raconteurObservers,CROSSBOW_ACE_DIVERSION,isRelease,isCoverReload,type EquipmentActionId,type EquipmentSelection} from './equipmentActionPlan';

export * from './equipmentActionPlan';

const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
export function createEquipmentHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],invocation:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
   const context=invocation.action.context,id=context.actionId as EquipmentActionId,f=context.facts;
   if(context.actionId===LIGHTNING_SWAP){
     const ids=f['swap.weaponIds'],shield=f['swap.shield'];
     return Array.isArray(ids)&&ids.every(id=>typeof id==='string')&&typeof shield==='boolean'
       ?planLightningSwap(state,context.actorId,{kind:'swap',weaponIds:ids as string[],shield},geometry)
       :{route:'rejected' as const,reason:'Missing Lightning Swap selection'};
   }
   if(f['equipment.shoveTargetId']!==undefined&&(id!==CLEAR_PATH||typeof f['equipment.shoveTargetId']!=='string'))return {route:'rejected' as const,reason:'Invalid Shove selection'};
   const raw=f['equipment.recall'];
   const recall=isRecord(raw)&&typeof raw.targetId==='string'&&typeof raw.skillId==='string'&&typeof raw.question==='string'?{targetId:raw.targetId,skillId:raw.skillId,question:raw.question as ThoughtfulRecallSelection['question']}:undefined;
   if(raw!==undefined&&(!recall||id!==THOUGHTFUL_RELOAD))return {route:'rejected' as const,reason:'Invalid Recall Knowledge selection'};
   const selection:EquipmentSelection|null=f['equipment.kind']==='ground-item'&&typeof f['equipment.groundItemId']==='string'?{kind:'ground-item',groundItemId:f['equipment.groundItemId']}:f['equipment.kind']==='item'&&typeof f['equipment.itemId']==='string'?{kind:'item',itemId:f['equipment.itemId']}:f['equipment.kind']==='implement'?{kind:'implement'}:f['equipment.kind']==='shield'?{kind:'shield'}:f['equipment.kind']==='weapon'&&typeof f['equipment.weaponId']==='string'?{kind:'weapon',weaponId:f['equipment.weaponId'],...(typeof f['equipment.bombId']==='string'?{bombId:f['equipment.bombId']}:{}),...(typeof f['equipment.form']==='string'?{form:f['equipment.form']}:{}),...(typeof f['equipment.diversionTargetId']==='string'?{diversionTargetId:f['equipment.diversionTargetId']}:{}) ,...(Array.isArray(f['equipment.diversionTargetIds'])?{diversionTargetIds:f['equipment.diversionTargetIds'] as string[]}:{}) ,...(f['equipment.diversionMode']==='diversion'||f['equipment.diversionMode']==='demoralize'?{diversionMode:f['equipment.diversionMode']}:{}) ,...(f['equipment.coverMode']==='hide'||f['equipment.coverMode']==='cover'?{coverMode:f['equipment.coverMode']}:{}) ,...(typeof f['equipment.shoveTargetId']==='string'?{shoveTargetId:f['equipment.shoveTargetId']}:{}) ,...(recall?{recall}:{}) ,...(typeof f['equipment.groundItemId']==='string'?{groundItemId:f['equipment.groundItemId']}:{})}:null;
   if(f['equipment.coverMode']!==undefined&&(id!==COVERED_RELOAD||!['cover','hide'].includes(String(f['equipment.coverMode']))))return {route:'rejected' as const,reason:'Invalid Covered Reload mode'};
   if(f['equipment.diversionTargetIds']!==undefined&&(!Array.isArray(f['equipment.diversionTargetIds'])||f['equipment.diversionTargetIds'].some(id=>typeof id!=='string')))return {route:'rejected' as const,reason:'Invalid diversion observer selection'};
   if(f['equipment.diversionMode']!==undefined&&f['equipment.diversionMode']!=='diversion'&&f['equipment.diversionMode']!=='demoralize')return {route:'rejected' as const,reason:'Invalid reload skill mode'};
   return selection?planEquipmentAction(state,context.actorId,id,selection,geometry):{route:'rejected' as const,reason:'Missing equipment selection'};
 };
 const driver=createManipulateReactionDriver(geometry,mutate);
 const regenerationKey=staticRegenerationAuthorityKey(geometry?.strike?.regeneration);
 function settle(state:readonly Combatant[],invocation:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution{
   const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
   if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'equipment-window-v1',occurrenceId:invocation.occurrenceId,inner:resolution.continuation,...(regenerationKey?{regenerationKey}:{})})};
   const working=applyChanges([...state],changes,mutate,new Set());
   const context=invocation.action.context;
   const plan=(context.actionId===CLEAR_PATH||context.actionId===THOUGHTFUL_RELOAD||context.actionId===CROSSBOW_ACE_DIVERSION||context.actionId===COVERED_RELOAD&&context.facts['equipment.coverMode']==='hide')&&typeof context.facts['equipment.weaponId']==='string'
     ?planEquipmentAction(working,context.actorId,'basic:reload',{kind:'weapon',weaponId:context.facts['equipment.weaponId']},geometry):read(working,invocation);
   if(context.actionId===LIGHTNING_SWAP)changes.push({id:invocation.occurrenceId+':flourish',type:'equipment.swap-flourish',entityId:context.actorId,source:swapSource,data:{}});
   if(resolution.status==='disrupted'||plan.route!=='resolver'||!context.instance)return {status:'disrupted',changes,events,trace};
   const actor=working.find(c=>c.id===context.actorId)!;
   const check=actionDisruption(projectCombatConditions(actor),{id:'interact',traits:['manipulate']});
   if(check){
     const result=resolveFlatCheck(check.dc,dieRollerFromRandom(random));
     events.push({id:invocation.occurrenceId+':flat',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[],instance:context.instance,data:{kind:'flat',natural:result.natural,dc:result.dc,success:result.success}});
     if(!result.success)return {status:'disrupted',changes,events,trace};
   }
   const reload:StateChange={id:invocation.occurrenceId,type:'equipment.change',entityId:actor.id,source:context.source,data:{actionId:context.actionId,...plan.selection,name:plan.name}};
   changes.push(reload);
   if(isReloadDemoralize(context.actionId)&&geometry&&plan.selection.kind==='weapon'){
     const after=applyEquipmentChange(working,reload),targetId=plan.selection.diversionTargetId;
     if(plan.selection.diversionMode==='diversion'&&geometry.strike){
       const child=resolvePaidSkillDefenseChild(after,context.instance,createDiversionBinding,raconteurObservers(plan.selection),geometry.strike,random,invocation.occurrenceId+':diversion');
       return {status:'continue',changes:[...changes,...child.changes??[]],events:[...events,...child.events??[]],trace:[...trace,...child.trace??[]]};
     }
     if(!targetId)throw Error('Missing Demoralize target');
     const result=raconteurDemoralizeChange(after,actor.id,targetId,geometry.tileMap,invocation.occurrenceId+':demoralize',dieRollerFromRandom(random),context.actionId);
     if(result){changes.push(result.change);events.push({id:result.change.id+':check',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[targetId],instance:context.instance,data:{kind:'skill',skill:'intimidation',degree:result.check.degree}});}
   }
   return {status:'continue',changes,events,trace};
 }
 return {type:'equipment.interact',
 validate(state,invocation):RuleIssue[]{
   const plan=read(state,invocation);
   return plan.route==='resolver'?[]:[{code:'unsupported-equipment',ruleId:invocation.action.definition.id,message:plan.reason}];
 },
 begin(state,invocation,random){
   const plan=read(state,invocation),context=invocation.action.context;
   if(plan.route!=='resolver'||!context.instance)throw Error('Equipment action unavailable');
   const trigger:RuleEvent={id:invocation.occurrenceId+':manipulate',type:'action.started',transactionId:context.instance.rootId,actorId:context.actorId,actionId:context.actionId,targetIds:[],instance:context.instance,data:{window:'equipment-manipulate'}};
   // Release is still Manipulate (including Grabbed checks) but specifically does not provoke Manipulate reactions.
   if(isRelease(context.actionId as EquipmentActionId))return settle(state,invocation,random,{status:'continue',changes:[],events:[],trace:[]});
   if(context.actionId===CLEAR_PATH){
     if(!geometry?.strike||plan.selection.kind!=='weapon'||!plan.selection.shoveTargetId)throw Error('Missing Shove selection');
     const shove=clearPathChange(state,context.actorId,plan.selection.shoveTargetId,plan.selection.weaponId,geometry.strike,invocation.occurrenceId+':shove',random);
     const working=applyClearPathShove(state,shove,geometry.strike);
     const event:RuleEvent={id:shove.id+':check',type:'check.degree',transactionId:context.instance.rootId,actorId:context.actorId,actionId:context.actionId,targetIds:[plan.selection.shoveTargetId],instance:context.instance,data:{kind:'skill',skill:'athletics',natural:shove.data.natural,total:shove.data.total,dc:shove.data.dc,degree:shove.data.degree,map:shove.data.mapIndex}};
     const result=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...result,changes:[shove,...result.changes??[]],events:[event,...result.events??[]]};
   }
   if(context.actionId===THOUGHTFUL_RELOAD){
     if(!geometry?.strike||plan.selection.kind!=='weapon'||!plan.selection.recall)throw Error('Missing Recall Knowledge selection');
     const recall=thoughtfulRecallChange(state,context.actorId,plan.selection.recall,geometry.strike,invocation.occurrenceId+':recall',random);
     const working=applyThoughtfulRecall(state,recall,geometry.strike);
     const result=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...result,changes:[recall,...result.changes??[]]};
   }
   if(context.actionId===CROSSBOW_ACE_DIVERSION){
     const actor=state.find(c=>c.id===context.actorId)!;
     const target=state.find(c=>plan.selection.kind==='weapon'&&c.id===plan.selection.diversionTargetId);
     if(!geometry||!spokenDiversionEligible(actor,target,geometry.tileMap))throw Error('Diversion target unavailable');
     const result=rollSpokenDiversion(actor,target,dieRollerFromRandom(random),state);
     const event:RuleEvent={id:invocation.occurrenceId+':diversion-check',type:'check.after',transactionId:context.instance.rootId,actorId:actor.id,actionId:context.actionId,targetIds:[target.id],instance:context.instance,data:result.disrupted?{kind:'diversion',disrupted:true}:{kind:'diversion',natural:result.natural,total:result.total,dc:result.dc,success:result.success}};
     const alert:StateChange={id:invocation.occurrenceId+':diversion-alert',type:'equipment.diversion',entityId:target.id,source:context.source,data:{sourceId:actor.id}};
     const prefix=result.disrupted?[]:[alert],working=result.disrupted?state:applyEquipmentChange(state,alert);
     // Default Create a Diversion rule: become observed just before Interact.
     // Never invent lingering Hidden after reloading.
     const next=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...next,changes:[...prefix,...next.changes??[]],events:[event,...next.events??[]]};
   }
   if(context.actionId===COVERED_RELOAD&&context.facts['equipment.coverMode']==='hide'){
     const actor=state.find(c=>c.id===context.actorId)!;
     const strike=geometry?.strike;
     if(!strike||!hasCoveredReload(actor))throw Error('Hide reload unavailable');
     const natural=dieRollerFromRandom(random)(20);
     const hide:StateChange={id:invocation.occurrenceId+':hide',type:'equipment.covered-hide',entityId:actor.id,source:context.source,data:{natural}};
     const working=applyCoveredHide(state,hide,strike);
     const result=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...result,changes:[hide,...result.changes??[]]};
   }
   if(isCoverReload(context.actionId)){
     // Cover is the first subordinate action: it survives a disrupted reload,
     // and is already active during Reactive Strike's attack roll.
     const cover:StateChange={id:invocation.occurrenceId+':cover',type:'equipment.cover',entityId:context.actorId,source:context.source,data:{}};
     const working=applyEquipmentChange(state,cover);
     const result=settle(working,invocation,random,driver.open(working,invocation.action,trigger,random).resolution as EventResolution,trigger);
     return {...result,changes:[cover,...result.changes??[]]};
   }
   return settle(state,invocation,random,driver.open(state,invocation.action,trigger,random).resolution as EventResolution,trigger);
 },
 resume(state,invocation,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json;regenerationKey?:string};
   if(saved?.kind!=='equipment-window-v1'||saved.occurrenceId!==invocation.occurrenceId||saved.regenerationKey!==regenerationKey)throw Error('Invalid equipment continuation or regeneration authority');
   const issue=nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration);if(issue)throw Error(issue);
   return settle(state,invocation,random,driver.resume(state,invocation.action,saved.inner,decision,random).resolution as EventResolution);
 }};
}

/** Secret Hide receipt replays the exact shared natural die against current
 * observer geometry. Reload uses the existing ordinary Hide state policy. */
export function applyCoveredHide(state:readonly Combatant[],change:StateChange,g:import('./atomicStrike').StrikeGeometry|undefined):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),natural=change.data.natural;
 if(change.type!=='equipment.covered-hide'||change.source.id!==COVERED_RELOAD||!g||!actor||!hasCoveredReload(actor)||g.turnOwnerId!==actor.id||typeof natural!=='number')throw Error('Invalid Covered Reload Hide receipt');
 const result=resolveCombatHide(state,actor,encounterHideShelter(state,actor,g),natural);
 if(!result.checks.length)throw Error('No eligible Hide observer');
 return state.map(c=>c.id===actor.id?{...c,conditions:result.conditions}:c);
}
