import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {availableHands,weaponHands,weaponReady,weaponAttackHands} from '../../playerEquipmentRules';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveFlatCheck,dieRollerFromRandom} from '../resolution/checks';
import {setCombatWeaponLoaded} from './weaponReadiness';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
import {runSequentialActivity} from './sequentialActivity';
import {createActivity} from '../resolution/activities.mjs';
import type {GroundGeometry} from './groundMovement';

export const RELOADING_STRIKE='actions:jSC5AYEfliOPpO3H';
const source={id:RELOADING_STRIKE,kind:'feat',name:'Reloading Strike'} as const;
export const reloadingStrikeDefinition:ActionDefinition={id:RELOADING_STRIKE,source,automation:'automated',traits:{action:[]},costs:[{id:RELOADING_STRIKE+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:RELOADING_STRIKE+':resolve',type:'activity.reloading-strike',data:{}}]};
export function hasReloadingStrike(actor:Combatant){
 const req=classLevelFeatureRequirements('Gunslinger',1)?.find(r=>r.sourceId==='class-features:LDqVxLKrwEqSegiu');
 if(!req||actor.side!=='pc'||actor.className!=='Gunslinger'||actor.level<1||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return false;
 const prefix='class-edge:'+req.classId+':'+req.edge+':grant:';
 return !!actor.feats?.some(f=>f.id===prefix+RELOADING_STRIKE&&f.publishedFeatSourceId===RELOADING_STRIKE&&f.level===1&&f.actions===1)&&!!actor.feats?.some(f=>f.id===prefix+'class-features:a3pSIKkDVTvvNSRO'&&f.publishedFeatSourceId==='class-features:a3pSIKkDVTvvNSRO');
}
function reloadEligible(actor:Combatant,rangedId:string){
 const ranged=actor.weapons.find(w=>w.id===rangedId);
 return hasReloadingStrike(actor)&&!!ranged&&ranged.isRanged&&['firearm','crossbow'].includes(ranged.group)&&ranged.reload===1&&ranged.loaded===false&&weaponHands(ranged)===1&&weaponAttackHands(ranged)===1&&actor.heldWeaponHands?.[rangedId]===1&&weaponReady(actor,ranged)&&!combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length;
}
export function reloadingStrikeWeapons(actor:Combatant,rangedId:string){
 if(!reloadEligible(actor,rangedId))return [];
 return actor.weapons.filter(w=>!w.isRanged&&w.id!==rangedId&&weaponReady(actor,w)&&
  (weaponHands(w)===1&&weaponAttackHands(w)===1&&actor.heldWeaponHands?.[w.id]===1||
   weaponHands(w)===0&&w.traits.some(t=>t.toLowerCase()==='unarmed')&&availableHands(actor)>0));
}
type Selection={actorId:string;targetId:string;weaponId:string;reloadId:string};
export function reloadingStrikeIssues(state:readonly Combatant[],s:Selection,g?:GroundGeometry){
 const actor=state.find(c=>c.id===s.actorId);
 if(!actor||!g?.strike||g.strike.turnOwnerId!==actor.id||actor.finisherUsed||!reloadingStrikeWeapons(actor,s.reloadId).some(w=>w.id===s.weaponId))return ['Requires Drifter, held unloaded one-handed firearm or crossbow and a legal melee Strike'];
 return strikePilotIssues(state,s.actorId,s.targetId,s.weaponId,g.strike,'subordinate',0,false,STRIKE,true);
}
export function reloadingStrikeRequest(id:string,s:Selection):ActionRequest{return {id,actorId:s.actorId,actionId:RELOADING_STRIKE,targetIds:[s.targetId],choices:{weaponId:s.weaponId,reloadId:s.reloadId}};}
/** The exact source waives the free-hand requirement and reload reactions,
 * not the Manipulate disruption check or other equipment eligibility. */
export function applyDrifterReload(state:readonly Combatant[],change:StateChange){
 const actor=state.find(c=>c.id===change.entityId),weaponId=change.data.weaponId;
 if(change.source.id!==RELOADING_STRIKE||!actor||typeof weaponId!=='string'||!reloadEligible(actor,weaponId))throw Error('Invalid Reloading Strike reload');
 return setCombatWeaponLoaded(state,actor.id,weaponId);
}
type Saved=Selection&{kind:'reloading-strike-v1';activity:ReturnType<typeof createActivity>;child?:{id:string;continuation:Json}};
export function createReloadingStrikeHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const windows=g?.strike?createStrikeWindows(g.strike):undefined;
 const select=(i:EffectInvocation):Selection=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??''),reloadId:String(i.action.context.facts['activity.reloadId']??'')});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>reloadingStrikeIssues(state,select(i),g).map(message=>({code:'unsupported-reloading-strike',ruleId:RELOADING_STRIKE,message,source}));
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!g?.strike||!windows||saved.activity.instanceId!==parent.id||saved.activity.plan.id!==RELOADING_STRIKE||saved.actorId!==s.actorId||saved.targetId!==s.targetId||saved.weaponId!==s.weaponId||saved.reloadId!==s.reloadId)throw Error('Invalid Reloading Strike continuation');
  const strikeGeometry=g.strike;
  const instance=(id:string):ActionInstance=>({id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'});
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    const actor=working.find(c=>c.id===s.actorId);
    return !actor||(index===0?strikePilotIssues(working,s.actorId,s.targetId,s.weaponId,strikeGeometry,'subordinate',0,false,STRIKE,true).length>0:!reloadEligible(actor,s.reloadId))?'interrupt':'ready';
   },
   begin(working,_saved,index,id,rng){
    const actor=working.find(c=>c.id===s.actorId)!;
    if(index===0)return windows.begin(working,i.action,{instance:instance(id),targetId:s.targetId,weaponId:s.weaponId,activity:{map:actor.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
    const requirement=actionDisruption(projectCombatConditions(actor),{id:'interact',traits:['manipulate']});
    if(requirement&&!resolveFlatCheck(requirement.dc,dieRollerFromRandom(rng)).success)return {status:'disrupted',changes:[],events:[],trace:[]};
    return {status:'continue',changes:[{id,type:'equipment.drifter-reload',entityId:actor.id,source,data:{weaponId:s.reloadId}}],events:[],trace:[]};
   },
   resume(working,_saved,index,_id,continuation,decision,rng){
    if(index!==0)throw Error('Reloading Strike reload has no reaction continuation');
    return windows.resume(working,i.action,continuation,decision,rng);
   }
  },random,response);
 }
 return {type:'activity.reloading-strike',validate,
  begin(state,i,random){if(validate(state,i).length)throw Error('Reloading Strike unavailable');return run(state,i,{kind:'reloading-strike-v1',activity:createActivity({id:RELOADING_STRIKE,mapTiming:'sequential',steps:[{actionId:STRIKE},{actionId:'basic:reload'}]},i.action.context.instance!.id),...select(i)},random);},
  resume(state,i,value,decision,random){const saved=structuredClone(value) as unknown as Saved;if(saved?.kind!=='reloading-strike-v1')throw Error('Invalid Reloading Strike continuation');return run(state,i,saved,random,decision);}
 };
}
