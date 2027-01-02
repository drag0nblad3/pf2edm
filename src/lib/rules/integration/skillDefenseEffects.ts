import {checkMisfortune,rollSkillDie} from '../combat/attackMisfortune';
import {SQUAWK,SQUAWK_REACTION,canSquawk} from './squawk';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {sourceImmunityChange,combatImmunityClock} from './combatSourceImmunity';
import {cooperationModifiers,cooperationSpent} from '../imports/archetypeGrants';
import {planPreparedAid} from './preparedAid';
import {feyTrackerModifiers} from '../combat/creatureContextClassFeats';
import {recallRewardCondition,recallSubjectCheckModifiers} from './ancestryRecallRewards';
import {computeMAP} from '../../pf2eRules';
import {getTargetVisibilityState} from '../combat/visibility';
import {bestBamboozlingSkill} from './bardFeatures';
import {familiarAid} from './familiarAid';
import {ancestryOpposedSkillDefenseModifiers} from '../../ancestrySaveRules';
import {accompanist} from './familiarSupport';
import {deceptiveTacticsFeatRank} from './commanderWarfareLore';
import {targetScopedRollModifiers} from './combatConditionModifiers';
import {auraSaveModifiers} from './commanderBannerAura';
import type { Combatant, ConditionInstance, DegreeOfSuccess, SkillKey, SaveKey } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, Json, RandomSource, RuleEvent, RuleIssue, StateChange, EventResolution } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { StrikeGeometry } from './atomicStrike';
import { equalJson, isJson } from '../core/predicates';
import { resolveCombatSkillCheck, resolveEffectiveSave, resolveCombatPerceptionDC } from '../combat/statistics';
import { actionDisruption, sensoryConsequences } from '../effects/conditionChecks';
import { dieRollerFromRandom, evaluateCheckDegree, resolveFlatCheck,applyDegreeAdjustments,type DieRoller } from '../resolution/checks';
import { projectCombatConditions } from './combatConditionProjection';
import { actionEffectTargeting, explicitConditionImmunity, explicitEffectTraitImmunities } from './creatureImmunity';
import links from '../../../data/compendium/feats-source-links.json';
import { skillGuidanceBonus } from '../../playerRules';
import { detectionFor,ACTION_BOUND_DETECTION } from '../combat/stealthDetection';
import type {NumericModifier} from '../resolution/modifiers';
import {effectiveCombatSkillRank,temporaryMutagenRolledDegree} from './temporaryMutagenSkills';

const find=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
export const SKILL_DEFENSE_EFFECT='check.skill-vs-defense';
type DefenseGrant={
  condition:Omit<ConditionInstance,'sourceId'|'expiresOnId'|'expiresAt'|'durationRounds'>;
  criticalCondition?:Omit<ConditionInstance,'sourceId'|'expiresOnId'|'expiresAt'|'durationRounds'>;
  successRounds?:number|null; criticalSuccessRounds:number|null;
  changeSuffix:string; eventSuffix:string; reportDuration?:boolean;
};
export type RankedHistoryAdjustment={sourceId:string;skill:SkillKey;minimumLevel:number;rankValues:readonly {rank:number;bonus:number}[]};
export type SkillInteractionHistory={condition:ConditionInstance['name'];rounds:number;dcBonus:number;rankedAdjustment?:RankedHistoryAdjustment};
function historyBonus(actor:(Pick<Combatant,'level'|'feats'|'skillRanks'>&Partial<Combatant>)|undefined,history:SkillInteractionHistory):number{
 const rule=history.rankedAdjustment;
 if(!actor||!rule||actor.level<rule.minimumLevel||!actor.feats?.some(f=>f.level>=rule.minimumLevel&&f.level<=actor.level&&
  (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===rule.sourceId&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.sourceId):(f.publishedFeatSourceId??f.id)===rule.sourceId)))return history.dcBonus;
 const rank=effectiveCombatSkillRank(actor,rule.skill)??0;
 // Warfare Lore can satisfy the acquisition prerequisite; master and
 // legendary scaling still require the stated Deception rank.
 if(history.condition==='Diversion Alert'&&rule.sourceId==='feats:6Z4e3B9vePYpibcy'&&deceptiveTacticsFeatRank(actor as Combatant,'create-a-diversion',rank)>=4&&rank<4)return 2;
 return [...rule.rankValues].sort((a,b)=>b.rank-a.rank).find(row=>rank>=row.rank)?.bonus??history.dcBonus;
}
/** Both native opposed checks and existing composed activities use the same
 * condition ownership, clock and typed circumstance contribution. */
export function interactionHistoryModifiers(target:Combatant,actorId:string,history:SkillInteractionHistory,source:string,actor?:Pick<Combatant,'id'|'level'|'feats'|'skillRanks'>&Partial<Combatant>,performanceDiversion=false):NumericModifier[]{
 const matching=target.conditions.filter(k=>k.name===history.condition&&k.vsId===actorId&&(k.sourceId===undefined||k.sourceId===actorId));
 const bonus=performanceDiversion&&history.condition==='Diversion Alert'?
  (matching.some(k=>k.applicationId!=='bamboozling-performance')?history.dcBonus:2):historyBonus(actor?.id===actorId?actor:undefined,history);
 return bonus>0&&matching.length?[{source,type:'circumstance',value:bonus}]:[];
}
export function interactionHistoryCondition(actorId:string,history:SkillInteractionHistory):ConditionInstance{
 return {name:history.condition,vsId:actorId,sourceId:actorId,durationRounds:history.rounds,expiresOnId:actorId,expiresAt:'start'};
}
export type SkillDefensePolicy={
  skill:SkillKey; skillCircumstanceBonus?:number; defense:SaveKey|'perception'; shared:boolean;
  interactionHistory?:SkillInteractionHistory;
  observerGrant?:{state:'hidden';rounds:number;recipient?:'chosen-ally';criticalExtension?:{sourceId:string;minimumLevel:number;skill:SkillKey;minimumRank:number;extraRounds:number}};
  totalThreshold?:boolean;
  /** Decrease an existing valued condition through the common condition owner. */
  conditionReduction?:{name:ConditionInstance['name'];success:number;criticalSuccess:number};
  /** Every actually exposed, nonimmune recipient receives the source policy's immunity. */
  immunityOnExposure?:true;
  /** Attack skill checks share the ordinary non-agile MAP and visibility gate. */
  attackCheck?:true;
  auditory:boolean; grants:readonly DefenseGrant[]; criticalFailureImmunity:boolean;
  /** Canonical skill action for source-reviewed subordinate Feints. */
  actionScope?:'basic:feint';
  incapacitation?:boolean;singleTargetSuccessSource?:string;
  actorCriticalFailure?:{condition:DefenseGrant['condition'];rounds:number|null;clearOnSuccess:boolean};
};
export const defenseEffect=(id:string,policy:SkillDefensePolicy)=>({id:id+':effect',type:SKILL_DEFENSE_EFFECT,
  data:JSON.parse(JSON.stringify(policy)) as Record<string,Json>});

export type DefenseBinding={
  definition:ActionDefinition;
  admit:(state:readonly Combatant[],context:EffectInvocation['action']['context'],geometry:StrikeGeometry)=>string|undefined;
  onCriticalFailure?:(id:string,actorId:string,targetId:string,geometry:StrikeGeometry)=>StateChange;
  onDegree?:(id:string,actor:Combatant,target:Combatant,degree:DegreeOfSuccess)=>StateChange|undefined;
};
const sameJson=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function ownsRankedSkillSource(actor:Combatant,rule:{sourceId:string;minimumLevel:number;skill:SkillKey;minimumRank:number},action?:string){
 return actor.side==='pc'&&actor.level>=rule.minimumLevel&&(rule.skill==='deception'&&action?deceptiveTacticsFeatRank(actor,action,effectiveCombatSkillRank(actor,rule.skill)??0):effectiveCombatSkillRank(actor,rule.skill)??0)>=rule.minimumRank&&actor.feats?.some(f=>f.level>=rule.minimumLevel&&f.level<=actor.level&&(f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===rule.sourceId&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.sourceId):(f.publishedFeatSourceId??f.id)===rule.sourceId))===true;
}

/** Shared registered skill-versus-defense mechanic. A single check is rolled
 * once, target degrees remain independent, and native condition and immunity
 * receipts retain their existing identities. */
export function createSkillDefenseHandler(geometry:StrikeGeometry,bindings:ReadonlyMap<string,DefenseBinding>):EffectHandler<Combatant[]> {
  // Clone exact definitions so callers cannot mutate registered policy later.
  const defenseBindings=new Map([...bindings].map(([id,b])=>[id,{...b,definition:structuredClone(b.definition)}]));
  function read(state:readonly Combatant[],i:EffectInvocation){
    const c=i.action.context,binding=defenseBindings.get(i.action.definition.id);
    const actor=find(state,c.actorId);
    if(!binding||!actor||!c.instance||c.instance.actorId!==actor.id||
      c.instance.actionId!==binding.definition.id||c.actionId!==binding.definition.id||
      i.targetId!==undefined||i.occurrenceId!==JSON.stringify([c.instance.id,i.effect.id])||
      !sameJson(i.action.definition,binding.definition)||!sameJson(i.effect,binding.definition.effects[0])||
      !sameJson(c.source,binding.definition.source))
      throw Error('Unbound skill-versus-defense occurrence');
    const policy=binding.definition.effects[0].data as unknown as SkillDefensePolicy;
    const target=binding.definition.target;
    if(target.kind!=='creature'||c.targetIds.length<target.min||c.targetIds.length>target.max||
      !c.targetIds.length||(!policy.shared&&c.targetIds.length!==1)||
      new Set(c.targetIds).size!==c.targetIds.length||
      c.targetIds.some(id=>id===actor.id||!state.some(t=>t.id===id&&!t.defeated)))
      throw Error('Invalid skill-versus-defense target inventory');
    const issue=binding.admit(state,c,geometry);
    if(issue)throw Error(issue);
    const recipient=policy.observerGrant?.recipient==='chosen-ally'?state.find(t=>t.id===c.facts['observerGrant.recipientId']&&t.id!==actor.id&&t.side===actor.side&&!t.defeated):actor;
    if(!recipient)throw Error('Choose a present ally for the observer effect');
    const also=policy.observerGrant?.recipient==='chosen-ally'&&c.facts['observerGrant.alsoId']!==undefined?state.find(t=>t.id===c.facts['observerGrant.alsoId']&&t.id!==actor.id&&t.id!==recipient.id&&t.side===actor.side&&!t.defeated):undefined;
    return {actor,c,binding,policy,recipients:also?[recipient,also]:[recipient]};
  }
  return {type:SKILL_DEFENSE_EFFECT,
    validate(state,i):RuleIssue[]{
      try{read(state,i);return [];}catch(e){return [{code:'skill-defense-unavailable',ruleId:i.effect.id,message:String(e),source:i.action.definition.source}];}
    },
    begin:(state,i,random)=>settle(state,i,dieRollerFromRandom(random)),
    resume(state,i,continuation,decision){
      const dice=(continuation as {dice?:unknown}|null)?.dice;
      const choice=decision.choiceId===null?false:decision.choiceId===JSON.stringify([i.occurrenceId+':squawk-check',i.action.context.actorId,SQUAWK]);
      if(!Array.isArray(dice)||!dice.every(n=>Number.isSafeInteger(n)&&n>0)||decision.windowId!==i.occurrenceId+':squawk'||decision.choiceId!==null&&!choice)throw Error('Stale Squawk! decision');
      const left=[...dice as number[]];
      return settle(state,i,sides=>{const n=left.shift();if(n===undefined||n>sides)throw Error('Missing recorded die');return n;},choice);
    },
  };
  /** One pass over the check. Without an answer yet, a critical failure that costs the actor may first ask for Squawk!; the dice rolled so far are kept. */
  function settle(state:readonly Combatant[],i:EffectInvocation,die:DieRoller,squawked?:boolean):EventResolution{
      const dice:number[]=[],roll:DieRoller=sides=>{const n=die(sides);dice.push(n);return n;};
      const {actor,c,binding,policy:basePolicy,recipients}=read(state,i),{definition}=binding,source=definition.source;
      const skill=bestBamboozlingSkill(actor,definition.id,basePolicy.skill);
      const policy={...basePolicy,skill};
      const performanceDiversion=definition.id==='basic:create-a-diversion'&&basePolicy.skill==='deception'&&skill==='performance';
      const disruption=actionDisruption(projectCombatConditions(actor),{id:definition.id,traits:definition.traits.action?.map(t=>t.id)??[]});
      if(disruption&&!resolveFlatCheck(disruption.dc,roll).success)
        return {status:'disrupted',changes:[],events:[],trace:[{phase:'effect',ruleId:definition.id,outcome:'suppressed',detail:'Disrupted by Deafened flat check',source}]};
      const attackChanges:StateChange[]=policy.attackCheck?[{id:i.occurrenceId+':map',type:'ancestry.skill-attack-map',entityId:actor.id,source,data:{}}]:[];
      if(policy.attackCheck){
        const target=find(state,c.targetIds[0])!;
        const visibility=getTargetVisibilityState(actor,target,geometry.encounter,geometry.tileMap,geometry.lightSources,geometry.darknessZones);
        if(visibility.flatCheckDC){const flat=resolveFlatCheck(visibility.flatCheckDC,roll);
          if(!flat.success)return {status:'continue',changes:attackChanges,events:[{id:i.occurrenceId+':visibility',type:'check.after',transactionId:c.instance!.rootId,actorId:actor.id,actionId:definition.id,targetIds:[target.id],instance:c.instance,data:{kind:'flat',natural:flat.natural,dc:flat.dc,success:false}}],trace:[{phase:'effect',ruleId:definition.id,outcome:'suppressed',detail:'Failed target visibility check',source}]};
        }
      }
      const gBonus=skillGuidanceBonus(actor.conditions);
      const totals:number[]=[];
      const changes:StateChange[]=[...attackChanges],events:RuleEvent[]=[],immunities:StateChange[]=[];
      const support=familiarAid(state,actor,policy.skill);
      // Only a single exact subject establishes the same task for a later Aid reward.
      const task=(policy.actionScope??definition.id)==='basic:feint'?'feint':(policy.actionScope??definition.id);
      const aid=!support&&c.targetIds.length===1?planPreparedAid(state,actor,()=>roll(20),policy.skill):undefined;
      if(aid)changes.push({id:i.occurrenceId+':prepared-aid',type:'ancestry.prepared-skill-aid',entityId:aid.aider.id,source,
        data:{helpedId:actor.id,targetId:c.targetIds[0],action:task,skill:policy.skill,natural:aid.natural,degree:aid.degree}});
      const natural=rollSkillDie(actor,roll);
      if(checkMisfortune(actor))changes.push({id:i.occurrenceId+':misfortune',type:'ancestry.remove-self-condition',entityId:actor.id,source,data:{name:'Ill Omen'}});
      if(support)changes.push({id:i.occurrenceId+':familiar-aid',type:'familiar.spend-aid',entityId:actor.id,source,
        data:{skill:policy.skill,aider:support.aider.id,ability:support.ability.id}});
      if(gBonus>0)changes.push({id:i.occurrenceId+':guidance',type:'ancestry.consume-guidance',entityId:actor.id,source,data:{}});
      for(const tid of c.targetIds){
        if(recallSubjectCheckModifiers(actor,tid).length)changes.push({id:i.occurrenceId+':recall-reward:'+tid,type:'ancestry.remove-self-condition',entityId:actor.id,source,data:{name:recallRewardCondition(actor,tid),targetId:tid}});
        if(cooperationSpent(actor,tid,task,policy.skill))changes.push({id:i.occurrenceId+':cooperation:'+tid,type:'ancestry.consume-cooperation',entityId:actor.id,source,data:{targetId:tid,action:task,skill:policy.skill}});
      }
      let lastDc=0,lastDegree:DegreeOfSuccess='failure';
      for(const tid of c.targetIds){
        const target=find(state,tid)!;
        const check=resolveCombatSkillCheck(actor,policy.skill,[...(policy.skillCircumstanceBonus?[{source:definition.source.id+':skill-bonus',type:'circumstance' as const,value:policy.skillCircumstanceBonus}]:[]),...(support?[support.modifier]:[]),...(aid?[{source:'prepared-aid',type:'circumstance' as const,value:aid.value}]:[]),...cooperationModifiers(actor,tid,task,policy.skill),...accompanist(state,actor,policy.skill),...(gBonus?[{source:'guidance',type:'status' as const,value:gBonus}]:[]),...targetScopedRollModifiers(actor,'skill',tid),...recallSubjectCheckModifiers(actor,tid),...(policy.attackCheck?[{source:'multiple-attack-penalty',type:'untyped' as const,value:computeMAP(actor.attacksThisTurn,[],actor.rangerEdge==='flurry'&&actor.huntedPreyId===tid)}]:[])],'rolled-skill',policy.actionScope??definition.id,{traits:target.traits});
        const total=natural+check.total;totals.push(total);
        const auditoryBlocked=policy.auditory&&(
          sensoryConsequences(projectCombatConditions(target),{visionOnlyPrecise:false,incomingTraits:['auditory']}).auditoryImmune||
          explicitEffectTraitImmunities(target,['auditory']).length>0||
          target.immunities?.some(t=>t.trim().toLowerCase()==='auditory'));
        const history=policy.interactionHistory;
        const skillDefense=ancestryOpposedSkillDefenseModifiers(target,policy.skill);
        const dc=policy.defense==='perception'?resolveCombatPerceptionDC(target,actor.id,[...skillDefense,...(history?interactionHistoryModifiers(target,actor.id,history,definition.source.id+':interaction-history',actor,performanceDiversion):[]),...feyTrackerModifiers(target,actor.traits,history?.condition==='Diversion Alert'?'diversion':undefined)],policy.skill).dc:10+resolveEffectiveSave(target,policy.defense,[...skillDefense,...auraSaveModifiers(state,target,policy.defense,definition.traits.action?.map(t=>t.id),geometry)]).total;
        const rolledDegree=evaluateCheckDegree(natural,total,dc);
        const initialDegree:DegreeOfSuccess=policy.totalThreshold?(total>=dc?(rolledDegree==='criticalSuccess'?'criticalSuccess':'success'):'failure'):rolledDegree;
        const traitDegree=policy.incapacitation&&target.level>actor.level?applyDegreeAdjustments(initialDegree,[{source:'trait:incapacitation',shift:-1}]).degree:initialDegree;
        const checked=policy.totalThreshold?traitDegree:ownedSkillDegree(actor,policy.skill,definition.id,traitDegree,temporaryMutagenRolledDegree(actor.conditions,policy.skill,definition.id,traitDegree),target);
        const squawk=c.targetIds.length===1&&policy.actorCriticalFailure!==undefined&&canSquawk(actor,target,policy.skill,checked,combatImmunityClock(geometry));
        if(squawk&&squawked===undefined&&geometry.outcomeWindows&&c.instance!.mode==='ordinary')return {status:'pending',windowId:i.occurrenceId+':squawk',
          choices:[{id:JSON.stringify([i.occurrenceId+':squawk-check',actor.id,SQUAWK]),eventId:i.occurrenceId+':squawk-check',reactorId:actor.id,actionId:SQUAWK_REACTION}],continuation:{dice},changes:[],trace:[],
          events:[{id:i.occurrenceId+':squawk-check',type:'check.after',transactionId:c.instance!.rootId,actorId:actor.id,actionId:definition.id,targetIds:[tid],instance:c.instance,data:{kind:'skill',skill:policy.skill,natural,total,dc,degree:checked,window:'squawk'}}]};
        if(squawked&&!squawk)throw Error('Squawk! unavailable');
        const degree:DegreeOfSuccess=squawked?'failure':checked;
        if(squawked)changes.push({id:i.occurrenceId+':squawk',type:'ancestry.squawk',entityId:actor.id,source,data:{targetId:tid,...combatImmunityClock(geometry)}});
        const singleSuccess=policy.singleTargetSuccessSource&&c.targetIds.length===1&&actor.feats?.some(f=>f.level<=actor.level&&(f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===policy.singleTargetSuccessSource: (f.publishedFeatSourceId??f.id)===policy.singleTargetSuccessSource));
        lastDc=dc;lastDegree=degree;
        const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
          id:i.occurrenceId+':'+suffix,type,transactionId:c.instance!.rootId,
          actorId:actor.id,actionId:definition.id,targetIds:[tid],instance:c.instance,data});
        events.push(event(policy.shared?'check:'+tid:'check','check.after',
          {kind:'skill',skill:policy.skill,natural,total,dc,degree,...(policy.auditory?{auditoryBlocked:Boolean(auditoryBlocked)}:{})}));
        if(auditoryBlocked||explicitEffectTraitImmunities(target,definition.traits.action?.map(t=>t.id),actionEffectTargeting(definition),actor).length)continue;
        if(policy.immunityOnExposure)changes.push(sourceImmunityChange(i.occurrenceId+':exposure-immunity:'+tid,source,actor.id,tid,combatImmunityClock(geometry)));
        const reduction=policy.conditionReduction;
        const amount=degree==='criticalSuccess'?reduction?.criticalSuccess:degree==='success'?reduction?.success:undefined;
        if(reduction&&amount)changes.push({id:i.occurrenceId+':reduce-condition:'+tid,type:'ancestry.skill-condition-reduction',entityId:tid,source,data:{name:reduction.name,amount}});
        const degreeChange=binding.onDegree?.(i.occurrenceId+':degree:'+tid,actor,target,degree);
        if(degreeChange)changes.push(degreeChange);
        if(history){
          const condition={...interactionHistoryCondition(actor.id,history),...(performanceDiversion?{applicationId:'bamboozling-performance'}:{})};
          changes.push({id:i.occurrenceId+':interaction-history:'+tid,type:'ancestry.condition',entityId:tid,source,data:{condition:json(condition)}});
          events.push(event('interaction-history:'+tid,'condition.apply',{condition:condition.name,durationRounds:history.rounds}));
        }
        for(const recipient of policy.observerGrant&&(degree==='success'||degree==='criticalSuccess')?recipients:[])if(policy.observerGrant&&detectionFor(recipient.conditions,tid)==='observed'){
          const extension=policy.observerGrant.criticalExtension;
          const rounds=policy.observerGrant.rounds+(degree==='criticalSuccess'&&extension&&ownsRankedSkillSource(actor,extension,definition.id)?extension.extraRounds:0);
          const condition:ConditionInstance={name:'Hidden',vsId:tid,sourceId:actor.id,applicationId:ACTION_BOUND_DETECTION,durationRounds:rounds,expiresOnId:recipient.id,expiresAt:'end'};
          const beside=recipient===recipients[0]?'':':also';
          changes.push({id:i.occurrenceId+':observer-detection:'+tid+beside,type:'ancestry.condition',entityId:recipient.id,source,data:{condition:json(condition)}});
          events.push({...event('observer-detection:'+tid+beside,'condition.apply',{condition:'Hidden',observerId:tid,durationRounds:rounds}),targetIds:[recipient.id]});
        }
        for(const grant of policy.grants){
          const durationRounds=degree==='criticalSuccess'?grant.criticalSuccessRounds:degree==='success'?(grant.successRounds!==undefined?grant.successRounds:singleSuccess?grant.criticalSuccessRounds:undefined):undefined;
          if(durationRounds===undefined)continue;
          const condition:ConditionInstance={...structuredClone(degree==='criticalSuccess'&&grant.criticalCondition?grant.criticalCondition:grant.condition),sourceId:actor.id,...(durationRounds===null?{}:{durationRounds,expiresOnId:actor.id,expiresAt:'start' as const})};
          if(condition.interactRecovery==='self'&&condition.name==='Clumsy'){
            condition.applicationId='dirty-trick:'+actor.id;
            if(durationRounds!==null&&target.conditions.some(k=>k.name==='Clumsy'&&k.sourceId===actor.id&&k.applicationId===condition.applicationId&&k.durationRounds===undefined))continue;
          }
          if(explicitConditionImmunity(target,condition))continue;
          const suffix=(s:string)=>policy.shared?s+':'+tid:s;
          changes.push({id:i.occurrenceId+':'+suffix(grant.changeSuffix),type:'ancestry.condition',entityId:tid,source,data:{condition:json(condition)}});
          events.push(event(suffix(grant.eventSuffix),'condition.apply',{condition:condition.name,...(grant.reportDuration&&durationRounds!==null?{durationRounds}:{})}));
        }
        const self=policy.actorCriticalFailure;
        if(self&&degree==='criticalFailure'&&!changes.some(change=>change.id===i.occurrenceId+':self-failure')){
          const condition:ConditionInstance={...structuredClone(self.condition),sourceId:actor.id,...(self.rounds===null?{}:{durationRounds:self.rounds,expiresOnId:actor.id,expiresAt:'start' as const})};
          if(!explicitConditionImmunity(actor,condition)){
            changes.push({id:i.occurrenceId+':self-failure',type:'ancestry.condition',entityId:actor.id,source,data:{condition:json(condition),...(condition.name==='Prone'?{checkDC:dc}:{})}});
            events.push({...event('self-failure','condition.apply',{condition:condition.name,...(self.rounds===null?{}:{durationRounds:self.rounds})}),targetIds:[actor.id]});
          }
        }
        if(self?.clearOnSuccess&&(degree==='success'||degree==='criticalSuccess')&&actor.conditions.some(k=>k.name===self.condition.name&&k.sourceId===actor.id))
          changes.push({id:i.occurrenceId+':self-recovery',type:'ancestry.remove-self-condition',entityId:actor.id,source,data:{name:self.condition.name}});
        if(degree==='criticalFailure'&&policy.criticalFailureImmunity){
          if(!binding.onCriticalFailure)throw Error('Missing critical failure immunity binding');
          immunities.push(binding.onCriticalFailure(i.occurrenceId+':immune:'+tid,actor.id,tid,geometry));
        }
      }
      changes.push(...immunities);
      const capitalize=(value:string)=>value[0].toUpperCase()+value.slice(1);
      const total=totals[0],reportedTotal=totals.every(v=>v===total)?String(total):Math.min(...totals)+'–'+Math.max(...totals);
      const detail=policy.shared?capitalize(policy.skill)+' '+reportedTotal+' ('+c.targetIds.length+' target'+(c.targetIds.length===1?'':'s')+')':
        capitalize(policy.skill)+' '+total+' vs '+capitalize(policy.defense)+' DC '+lastDc+' ('+lastDegree+')';
      return {status:'continue',changes,events,trace:[{phase:'effect',ruleId:definition.id,outcome:'applied',detail,source}]};
  }
}


/** The paid activity owner proves its exact source, ordered step and cost.
 * Execute the same registered skill-defense effect as the ordinary action;
 * the subordinate occurrence has its own targets and source, but no second debit.
 * An unavailable or disrupted optional check never undoes an earlier child. */
export function resolvePaidSkillDefenseChild(state:Readonly<Combatant[]>,parent:ActionInstance,binding:DefenseBinding,targetIds:readonly string[],geometry:StrikeGeometry,random:RandomSource,id:string):EventResolution{
 const definition=binding.definition,effect=definition.effects[0];
 if(!id||id===parent.id||!effect||definition.effects.length!==1||effect.type!==SKILL_DEFENSE_EFFECT)throw Error('Invalid skill defense child binding');
 const instance:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:parent.actorId,actionId:definition.id,mode:'subordinate'};
 const action={definition,context:{actorId:parent.actorId,targetIds:[...targetIds],source:definition.source,actionId:definition.id,traits:definition.traits,options:[],facts:{},parentActionId:parent.actionId,instance},costs:[],modifiers:[],exceptions:[]};
 const invocation:EffectInvocation={action,effect,index:0,occurrenceId:JSON.stringify([id,effect.id])};
 const handler=createSkillDefenseHandler(geometry,new Map([[definition.id,binding]]));
 if(handler.validate(state,invocation).length)return {status:'disrupted',changes:[],events:[],trace:[]};
 return handler.begin(state,invocation,random);
}
