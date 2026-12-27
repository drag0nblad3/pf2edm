import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleIssue,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {activeClassStance} from '../../earlyClassFeatures';
import {MOUNTAIN_STRONGHOLD,mountainStrongholdSource,ownsMonkFeat} from '../combat/monkFeatRules';
import {conditionTransition} from './conditionTransitionDefinitions';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition} from '../combat/conditionState';
import {persistentDamageType,strongestPersistentConditions,removePersistentDamageType} from './persistentDamage';
import {ASSISTED_RECOVERY as recoveryKey} from './skillFeatIds';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import type {StrikeGeometry} from './atomicStrike';

export const TRIBUTARY_CIRCULATION='feats:0HgfWQMIo2UEAlAm';
export const TRIBUTARY_RECOVERY=TRIBUTARY_CIRCULATION+':recovery';
export const MONK_POISON_RECOVERY='monk.tributary-recovery';
const tributarySource={id:TRIBUTARY_CIRCULATION,kind:'feat',name:'Tributary Circulation'} as const;
export const monkDefenseActionIds=[MOUNTAIN_STRONGHOLD,TRIBUTARY_CIRCULATION,TRIBUTARY_RECOVERY] as readonly string[];
export const monkDefenseDefinitions:ActionDefinition[]=monkDefenseActionIds.map(id=>{
 const mountain=id===MOUNTAIN_STRONGHOLD,source=mountain?mountainStrongholdSource:tributarySource;
 return {id,source,automation:'automated',traits:{action:mountain?[]:[{id:'concentrate'},{id:'water'},{id:'occult'}]},
  costs:[{id:id+':action',resource:'actions',amount:id===TRIBUTARY_RECOVERY?2:1}],target:{min:0,max:0,kind:'self'},
  effects:[conditionTransition(id+':benefit',{operation:'apply',name:mountain?'Mountain Stronghold':'Tributary Circulation',rounds:1}),...(id===TRIBUTARY_RECOVERY?[{id:id+':recover',type:MONK_POISON_RECOVERY,data:{}}]:[])]};
});
export function monkDefenseRequest(id:string,actorId:string,actionId:string):ActionRequest{return {id,actorId,actionId,targetIds:[]};}
export function monkDefenseIssues(state:readonly Combatant[],id:string,actorId:string):RuleIssue[]{
 const actor=state.find(a=>a.id===actorId),mountain=id===MOUNTAIN_STRONGHOLD;
 const issue=(message:string):RuleIssue[]=>[{code:'monk-defense-unavailable',ruleId:id,source:mountain?mountainStrongholdSource:tributarySource,message}];
 if(!actor||!ownsMonkFeat(actor,mountain?'mountainStronghold':'tributary')||actor.defeated||actor.currentHp<=0||
  mountain&&activeClassStance(actor)!=='Mountain Stance')return issue('Requires the acquired feat and its stance, if applicable.');
 if(hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||combatActionRestrictions(actor,{id,traits:mountain?[]:['concentrate']}).length)return issue('Cannot use this ability now.');
 if(id===TRIBUTARY_RECOVERY&&!strongestPersistentConditions(actor.conditions).some(k=>persistentDamageType(k)==='poison'))return issue('No persistent poison to recover from.');
 return [];
}
export function tributaryRecoveryAvailable(actor:Combatant,g:StrikeGeometry|undefined):boolean{
 return !!g&&g.turnOwnerId===actor.id&&!monkDefenseIssues([actor],TRIBUTARY_RECOVERY,actor.id).length&&
 !roundUseIssue(actor,recoveryKey,{encounterId:g.encounter.id,round:g.round});
}
export function createMonkPoisonRecoveryHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const a=state.find(c=>c.id===i.action.context.actorId);
  return i.action.definition.id===TRIBUTARY_RECOVERY&&i.action.context.instance?.mode==='ordinary'&&a&&tributaryRecoveryAvailable(a,g)?a:undefined;
 };
 return {type:MONK_POISON_RECOVERY,validate(state,i){return read(state,i)?[]:[{code:'assisted-recovery-unavailable',ruleId:i.effect.id,message:'Requires persistent poison and an unused assisted recovery this round.'}];},
  begin(state,i,random){
   const a=read(state,i);if(!a)throw Error('Unbound Tributary Circulation recovery');
   const roll=resolveFlatCheck(10,dieRollerFromRandom(random)),instance=i.action.context.instance!;
   return {status:'continue',changes:[{id:i.occurrenceId,type:MONK_POISON_RECOVERY,entityId:a.id,source:tributarySource,data:{natural:roll.natural}}],
    events:[{id:i.occurrenceId+':flat',type:'check.after',transactionId:instance.rootId,actorId:a.id,actionId:TRIBUTARY_RECOVERY,targetIds:[a.id],instance,data:{kind:'flat',natural:roll.natural,dc:10,success:roll.success}}],trace:[]};
  }};
}
export function applyMonkPoisonRecovery(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),n=change.data.natural;
 if(!a||!g||!tributaryRecoveryAvailable(a,g)||change.type!==MONK_POISON_RECOVERY||JSON.stringify(change.source)!==JSON.stringify(tributarySource)||
  Object.keys(change.data).length!==1||typeof n!=='number'||!Number.isInteger(n)||n<1||n>20||!hasCondition(a,'Tributary Circulation'))throw Error('Invalid Tributary Circulation recovery receipt');
 const spent=spendRoundUse(a,recoveryKey,{encounterId:g.encounter.id,round:g.round});
 return state.map(c=>c.id!==a.id?c:n>=10?{...spent,conditions:removePersistentDamageType(spent.conditions,'poison')}:spent);
}
