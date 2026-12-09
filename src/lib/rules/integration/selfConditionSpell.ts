import type {Combatant,ConditionInstance,SpellEntry} from '../../../types/pf2e';
import type {EffectInvocation,EffectRegistry} from '../core/effectRegistry';
import type {StateChange,Json,RuleIssue,RuleSource} from '../core/contracts';
import {equalJson} from '../core/predicates';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {hasCondition,removeCondition} from '../combat/conditionState';
import {effectiveSpellRank} from './spellChecks';

/** Finite, source-bound self marker consumed by an existing native mechanic.
 * The owning cast authorizes the spell, rank and costs; the receipt does not
 * supply a condition name, duration, or value as an arbitrary command. */
export interface SelfConditionSpellBinding {
 source:RuleSource;
 condition:ConditionInstance;
 prohibited:readonly ConditionInstance['name'][];
}
export const SELF_CONDITION_GRANT='recipient.self-condition';
export const SELF_CONDITION_CHANGE='spell.self-condition';
const shieldSource='spells:TVKNbcgTee19PXZR';
export function hasSelfConditionSpellSource(spell:SpellEntry):boolean{
 return spell.publishedSpellSourceId===shieldSource;
}
/** Pinned Player Core, archive revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
 * Shield: +1 circumstance AC through the existing Magic Shield marker,
 * Hardness 5 (+5 per two ranks), until the caster's next turn starts.
 * The reaction/cooldown owner is magicShieldBlock.ts. */
export function selfConditionSpellBinding(spell:SpellEntry,actor:Combatant):SelfConditionSpellBinding|undefined{
 if(!hasSelfConditionSpellSource(spell)||spell.name!=='Shield'||!spell.isCantrip||spell.manualOnly||
   spell.actions!==1||spell.targetType!=='self'||spell.rangeFt!==0||spell.castVariants||spell.compiledEffect||
   spell.saveType||spell.isSpellAttack||spell.damageFormula||spell.damageComponents||spell.healFormula||
   spell.persistentDamage||spell.saveOutcomes||spell.saveImmunity||spell.targetCount||spell.areaRadiusFt||spell.lightEffect||spell.summonSubtype||
   spell.conditionApplied&&spell.conditionApplied.name!=='Magic Shield')return;
 const traits=[...new Set((spell.traits??[]).map(t=>t.toLowerCase()))].sort();
 if(traits.join('|')!=='cantrip|concentrate|force')return;
 const rank=effectiveSpellRank(spell,actor.level);
 if(!Number.isSafeInteger(rank)||rank<1||rank>10)return;
 return {source:{id:shieldSource,kind:'spell',name:spell.name},
  condition:{name:'Magic Shield',value:5+5*Math.floor((rank-1)/2),durationRounds:1,expiresOnId:actor.id,expiresAt:'start'},
  prohibited:['Shield Spell Immunity']};
}
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
function read(state:readonly Combatant[],v:EffectInvocation,binding:SelfConditionSpellBinding){
 const context=v.action.context,instance=context.instance;
 const actor=state.find(c=>c.id===context.actorId);
 if(!instance||v.targetId!==undefined||context.targetIds.length!==1||context.targetIds[0]!==context.actorId||
   !actor||actor.defeated||actor.masterCombatantId||actor.companionKind||
   state.some(c=>c.masterCombatantId===actor.id&&c.companionKind==='eidolon')||
   v.effect.type!==SELF_CONDITION_GRANT||Object.keys(v.effect.data).length!==0||
   binding.condition.expiresOnId!==actor.id||binding.prohibited.some(n=>hasCondition(actor,n)))
  throw Error('Self condition cast unavailable');
 return {actor,instance};
}
function changeFor(state:readonly Combatant[],v:EffectInvocation,binding:SelfConditionSpellBinding):StateChange{
 const {actor,instance}=read(state,v,binding);
 return {id:v.occurrenceId,entityId:actor.id,type:SELF_CONDITION_CHANGE,source:binding.source,
  data:{applicationId:instance.id+':effect',condition:json(binding.condition)}};
}
export function registerSelfConditionSpellGrant(registry:EffectRegistry<Combatant[]>,binding:SelfConditionSpellBinding){
 registry.register({type:SELF_CONDITION_GRANT,validate(state,v):RuleIssue[]{
  try{read(state,v,binding);return [];}catch(e){return [{code:'self-condition-unavailable',ruleId:v.effect.id,message:e instanceof Error?e.message:String(e),source:binding.source}];}
 },begin(state,v){return {status:'continue',changes:[changeFor(state,v,binding)],events:[],trace:[]};}});
}
export function applySelfConditionSpellGrant(state:readonly Combatant[],change:StateChange,v:EffectInvocation,binding:SelfConditionSpellBinding):Combatant[]{
 const expected=changeFor(state,v,binding);
 if(!equalJson(json(change),json(expected)))throw Error('Invalid self condition receipt');
 // Replace this singleton marker; the spell cannot stack with itself.
 const without=state.map(c=>c.id===change.entityId?{...c,conditions:removeCondition(c.conditions,binding.condition.name)}:c);
 return settleCombatConditionGrants(without,change.entityId,[binding.condition],{sourceId:change.entityId,applicationId:String(change.data.applicationId)});
}
