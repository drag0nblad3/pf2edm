import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {isOwnedConstructInnovation,isPrototypeConstruct} from './constructCompanion';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {replaceExclusiveScopedEffect,refreshScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';
import {actionDisruption} from '../effects/conditionChecks';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {checkedDie,resolveCheck,type DieRoller} from '../resolution/checks';
import {getLevelDC} from '../../pf2eRules';
import {checkCreatureLine} from '../combat/visibility';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {applyCombatDamage} from './combatDamage';

import {OVERDRIVE,activeOverdrive,owned,read,effect,cooldown,options,type Mode} from './inventorOverdriveState';
export {OVERDRIVE,activeOverdrive} from './inventorOverdriveState';

export function overdriveStrikeDamage(a:Combatant,state:readonly Combatant[]=[]){
 const owner=isPrototypeConstruct(a)?state.find(o=>isOwnedConstructInnovation(state,o,a)):a;
 const shared=sharedOverdriveDamage(a,state);
 if(!owner)return {base:shared,fire:0};
 const active=activeOverdrive(owner);
 const int=owner.playerAttributes?.int;
 if(!active||!Number.isSafeInteger(int))return {base:shared,fire:0};
 if(active.option==='failure')return {base:shared,fire:1};
 const training=owner.level>=15?3:owner.level>=7?2:owner.level>=3?1:0;
 return {base:shared+Math.max(0,(active.option==='critical-success'?int!:Math.floor(int!/2))+training),fire:0};
}
export const OVERDRIVE_ALLY={source:'feats:NBvhmNqneeok7ZOr',name:'Overdrive Ally',className:'inventor',level:8} as const;
export function overdriveShareAmount(owner:Combatant):number|undefined{
 if(!ownsReviewedClassFeat(owner,OVERDRIVE_ALLY))return;
 const active=activeOverdrive(owner),int=owner.playerAttributes?.int;
 if(!active||active.option==='failure'||!Number.isSafeInteger(int))return;
 return Math.max(0,active.option==='critical-success'?int!:Math.floor(int!/2));
}
export function shareOverdrive(owner:Combatant,target:Combatant):Combatant|undefined{
 const value=overdriveShareAmount(owner);
 if(value===undefined||target.id===owner.id||target.side!==owner.side||target.defeated)return;
 const prev=(owner.sourceScopedEffects??[]).filter(e=>!(e.sourceId===OVERDRIVE_ALLY.source&&e.ownerId===owner.id&&e.targetId===target.id));
 return {...owner,sourceScopedEffects:refreshScopedEffect(prev,{sourceId:OVERDRIVE_ALLY.source,ownerId:owner.id,targetId:target.id,option:String(value)},{kind:'turns',actorId:target.id,boundary:'end',remaining:1})};
}
function sharedOverdriveDamage(a:Combatant,state:readonly Combatant[]):number{
 return Math.max(0,...state.flatMap(o=>o.id!==a.id&&o.side===a.side&&ownsReviewedClassFeat(o,OVERDRIVE_ALLY)?(o.sourceScopedEffects??[]).filter(e=>e.sourceId===OVERDRIVE_ALLY.source&&e.ownerId===o.id&&e.targetId===a.id&&isValidScopedEffect(e)&&e.duration.kind==='turns'&&e.duration.actorId===a.id&&e.duration.boundary==='end'&&/^\d+$/.test(e.option)&&Number.isSafeInteger(Number(e.option))).map(e=>Number(e.option)):[]));
}
function set(a:Combatant,sourceId:string,option:string,remaining:number){
 return {...a,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,sourceId,{targetId:a.id,option,duration:{kind:'turns',actorId:a.id,boundary:'start',remaining}})};
}
function remove(a:Combatant,sourceId:string){return {...a,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,sourceId)};}
function overdriveStateIssue(state:readonly Combatant[],actorId:string,turnOwnerId:string|undefined,clock:AbilityClock,tiles:Map<string,GridTile>){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actorId!==turnOwnerId||!owned(actor)||!Number.isSafeInteger(actor.skills.crafting)||!Number.isSafeInteger(actor.playerAttributes?.int))return 'Missing native Overdrive owner/statistics';
 if(combatActionRestrictions(actor,{id:OVERDRIVE,traits:['manipulate']}).length)return 'Overdrive action restricted';
 if(actor.defeated||actionDisruption(projectCombatConditions(actor),{id:OVERDRIVE,traits:['manipulate']}))return 'Overdrive requires an unrestricted manipulation';
 if(roundUseIssue(actor,OVERDRIVE,clock))return 'Overdrive already used this round';
 if(!activeOverdrive(actor)&&read(actor,cooldown))return 'Overdrive is cooling down';
 if(state.some(c=>c.regenerationState))return 'Overdrive requires native regeneration transaction support';
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(reactor,point)=>!checkCreatureLine(reactor,{...actor,...point},tiles).blocked).length)return 'Overdrive requires a manipulation reaction window';
}
export function overdriveIssue(state:readonly Combatant[],actorId:string,turnOwnerId:string|undefined,clock:AbilityClock,tiles:Map<string,GridTile>){
 return overdriveStateIssue(state,actorId,turnOwnerId,clock,tiles)??(!planCombatActionDebit(state,actorId,1)?'Insufficient actions':undefined);
}
export function planOverdrive(state:readonly Combatant[],actorId:string,turnOwnerId:string|undefined,clock:AbilityClock,tiles:Map<string,GridTile>,roll:DieRoller){
 const issue=overdriveIssue(state,actorId,turnOwnerId,clock,tiles);if(issue)return {ok:false as const,issue};
 return settlePaidOverdrive(applyCombatActionDebit(state,planCombatActionDebit(state,actorId,1)!),actorId,turnOwnerId,clock,tiles,roll);
}
/** Shared settlement after the action owner debits exactly once. */
export function settlePaidOverdrive(state:readonly Combatant[],actorId:string,turnOwnerId:string|undefined,clock:AbilityClock,tiles:Map<string,GridTile>,roll:DieRoller){
 const issue=overdriveStateIssue(state,actorId,turnOwnerId,clock,tiles);if(issue)return {ok:false as const,issue};
 const actor=state.find(c=>c.id===actorId)!;
 const prior=activeOverdrive(actor);
 const check=resolveCheck({baseModifier:resolveCombatSkillCheck(actor,'crafting',[],'rolled-skill').total,dc:getLevelDC(actor.level)},roll);
 let working=[...state];
 let next=spendRoundUse(working.find(c=>c.id===actorId)!,OVERDRIVE,clock);
 let damage=0,recharge=0;
 if(check.degree==='criticalFailure'){
  recharge=checkedDie(roll,4);
  next=set(remove(next,effect),cooldown,'cooldown',recharge);
 }else{
  const mode:Mode=check.degree==='criticalSuccess'?'critical-success':check.degree==='success'?'success':'failure';
  const previous=prior?.option as Mode|undefined;
  if(!previous||options.indexOf(mode)>options.indexOf(previous)){
   const remaining=prior&&prior.duration.kind==='turns'?prior.duration.remaining:10;
   next=set(next,effect,mode,remaining);
   if(mode!=='failure')next=set(next,cooldown,'cooldown',remaining+10);
  }
 }
 working=working.map(c=>c.id===actorId?next:c);
 if(check.degree==='criticalFailure'){
  const result=applyCombatDamage(working,{targetId:actorId,rawDamage:Math.ceil(actor.level/2),damageType:'fire'},turnOwnerId,roll);
  working=result.state;damage=result.hpDamage;
  const construct=working.find(c=>isOwnedConstructInnovation(working,actor,c)&&!c.defeated);
  if(construct)working=applyCombatDamage(working,{targetId:construct.id,rawDamage:Math.ceil(actor.level/2),damageType:'fire'},turnOwnerId,roll).state;
 }
 return {ok:true as const,state:working,check,damage,recharge};
}
