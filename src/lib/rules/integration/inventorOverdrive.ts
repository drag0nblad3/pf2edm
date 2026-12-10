import type {Combatant,GridTile} from '../../../types/pf2e';
import {characterSourceRevision} from '../../characterSourceFacts';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';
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

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export const OVERDRIVE='actions:3D9kGfwg4LUZBR9A';
const effect='feat-effects:1XlJ9xLzL19GHoOL';
const cooldown=OVERDRIVE+':cooldown';
const options=['failure','success','critical-success'] as const;
type Mode=typeof options[number];
const owned=(a:Combatant)=>characterSourceRevision===revision&&a.className==='Inventor'&&a.side==='pc'&&a.level>=1&&!!a.feats?.some(f=>f.publishedFeatSourceId===OVERDRIVE&&f.actions===1&&f.level===1&&(!f.sourceLink||f.sourceLink.documentId===OVERDRIVE&&f.sourceLink.revision===revision));
function read(a:Combatant,sourceId:string):SourceScopedEffect|undefined{
 const value=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,sourceId);
 if(!value||value.targetId!==a.id||value.duration.kind!=='turns'||value.duration.actorId!==a.id||value.duration.boundary!=='start')return;
 return value;
}
export function activeOverdrive(a:Combatant){
 if(!owned(a))return;
 const value=read(a,effect);
 return value&&options.includes(value.option as Mode)?value:undefined;
}
export function overdriveStrikeDamage(a:Combatant){
 const active=activeOverdrive(a);
 const int=a.playerAttributes?.int;
 if(!active||!Number.isSafeInteger(int))return {base:0,fire:0};
 if(active.option==='failure')return {base:0,fire:1};
 const training=a.level>=15?3:a.level>=7?2:a.level>=3?1:0;
 return {base:Math.max(0,(active.option==='critical-success'?int!:Math.floor(int!/2))+training),fire:0};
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
 }
 return {ok:true as const,state:working,check,damage,recharge};
}
