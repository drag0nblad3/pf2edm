import {markTransformed} from './conditionResponses';
import type {Combatant,ConditionInstance,SpellEntry} from '../../../types/pf2e';
import type {EffectInvocation,EffectRegistry} from '../core/effectRegistry';
import type {StateChange,Json,RuleIssue,RuleSource} from '../core/contracts';
import {battleFormCast,battleFormIssue,enterBattleForm,type BattleFormCast} from './battleForms';
import {castsBattleForm,isBattleFormSpell} from './battleFormState';
import type {SizeGeometry} from '../combat/sizeEffects';
import {equalJson} from '../core/predicates';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {hasCondition,removeCondition} from '../combat/conditionState';
import {effectiveSpellRank} from './spellChecks';
import {SHIELDS_OF_THE_SPIRIT,SPIRIT_SHIELDS_MARKER,COMPANION_SPIRIT_SHIELD,spiritShieldDice} from '../combat/spiritShields';
import {WARP_STEP,warpStepGrant} from '../combat/warpStep';
import {LAYERED_SHIELD} from './magicShieldBlock';
import {startTurnSustainClock} from '../effects/durations';
import {isShieldBroken} from '../combat/armorClass';

/** Finite, source-bound self marker consumed by an existing native mechanic.
 * The owning cast authorizes the spell, rank and costs; the receipt does not
 * supply a condition name, duration, or value as an arbitrary command. */
export interface SelfConditionSpellBinding {
 source:RuleSource;
 condition:ConditionInstance;
 recipientId?:string;
 prohibited:readonly ConditionInstance['name'][];
 /** Further self conditions the same cast grants (Shields of the Spirit raises the shield). */
 also?:readonly ConditionInstance[];
 /** Security: one ally's companion shield, replacing any earlier one from this caster. */
 companion?:{recipientId:string;condition:ConditionInstance};
 /** The battle form this cast takes, and the ground it needs. */
 form?:{cast:BattleFormCast;geometry:SizeGeometry};
}
export const SELF_CONDITION_GRANT='recipient.self-condition';
export const SELF_CONDITION_CHANGE='spell.self-condition';
const shieldSource='spells:TVKNbcgTee19PXZR';
const hasteSource='spells:o6YCGx4lycsYpww4';
export function hasSelfConditionSpellSource(spell:SpellEntry):boolean{
 return isBattleFormSpell(spell)||spell.publishedSpellSourceId===WARP_STEP||spell.publishedSpellSourceId===shieldSource||spell.publishedSpellSourceId===SHIELDS_OF_THE_SPIRIT||spell.publishedSpellSourceId===hasteSource&&spell.rank===3&&!!spell.conditionApplied;
}
/** Pinned Player Core, archive revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
 * Shield: +1 circumstance AC through the existing Magic Shield marker,
 * Hardness 5 (+5 per two ranks), until the caster's next turn starts.
 * The reaction/cooldown owner is magicShieldBlock.ts. */
export function selfConditionSpellBinding(spell:SpellEntry,actor:Combatant,companionId?:string,recipientId?:string,shape?:{choice?:string;casterIndex?:number;geometry:SizeGeometry}):SelfConditionSpellBinding|undefined{
 if(castsBattleForm(spell,shape?.choice)){
  const cast=shape&&!companionId&&battleFormCast(spell,actor,effectiveSpellRank(spell,actor.level),shape.choice,shape.casterIndex);
  return cast?{source:cast.source,condition:cast.condition,prohibited:[],form:{cast,geometry:shape.geometry}}:undefined;
 }
 // A rank-three direct condition grant uses the same acquisition/clock as
 // self markers, but retains the selected willing recipient and source.
 if(spell.publishedSpellSourceId===hasteSource){
  const c=spell.conditionApplied;
  if(!recipientId||companionId||spell.name!=='Haste'||spell.rank!==3||spell.actions!==2||spell.targetType!=='singleAlly'||spell.rangeFt!==30||spell.manualOnly||spell.isFocus||spell.isCantrip||spell.saveType||spell.damageFormula||spell.compiledEffect||spell.castVariants||c?.name!=='Quickened'||c.value!==1||c.durationRounds!==10||JSON.stringify(c.extraActions)!=='["stride","strike"]')return;
  return {source:{id:hasteSource,kind:'spell',name:spell.name},recipientId,condition:{name:'Quickened',value:1,extraActions:['stride','strike'],durationRounds:10,expiresOnId:actor.id,expiresAt:'start'},prohibited:[]};
 }
 if(spell.publishedSpellSourceId===SHIELDS_OF_THE_SPIRIT)return spiritShieldsBinding(spell,actor,companionId);
 if(companionId!==undefined)return;
 // The Speed bonus lasts the turn; the two Strides follow as their caster's next moves.
 if(spell.publishedSpellSourceId===WARP_STEP){
  const speed=spell.conditionApplied;
  if(spell.manualOnly||!spell.isCantrip||spell.actions!==1&&spell.actions!==2||spell.targetType!=='self'||speed?.name!=='Warp Step'||!speed.value)return;
  const grant=warpStepGrant(actor.id,speed.value);
  return {source:{id:WARP_STEP,kind:'spell',name:spell.name},condition:grant.speed,prohibited:[],also:[grant.strides]};
 }
 // The Tangible Dream's shield may guard an ally instead; its amp has three layers.
 const amped=spell.name==='Shield (Amp)',lent=spell.targetType==='singleAlly'&&spell.rangeFt===30;
 if(!hasSelfConditionSpellSource(spell)||spell.name!=='Shield'&&!amped||!spell.isCantrip||spell.manualOnly||
   spell.actions!==1||(lent?!recipientId:amped||spell.targetType!=='self'||spell.rangeFt!==0)||spell.castVariants||spell.compiledEffect||
   spell.saveType||spell.isSpellAttack||spell.damageFormula||spell.damageComponents||spell.healFormula||
   spell.persistentDamage||spell.saveOutcomes||spell.saveImmunity||spell.targetCount||spell.areaRadiusFt||spell.lightEffect||spell.summonSubtype||
   spell.conditionApplied&&spell.conditionApplied.name!=='Magic Shield')return;
 const traits=[...new Set((spell.traits??[]).map(t=>t.toLowerCase()))].sort();
 if(traits.join('|')!=='cantrip|concentrate|force')return;
 const rank=effectiveSpellRank(spell,actor.level);
 if(!Number.isSafeInteger(rank)||rank<1||rank>10)return;
 return {source:{id:shieldSource,kind:'spell',name:spell.name},...(lent?{recipientId}:{}),
  ...(amped?{also:[{name:LAYERED_SHIELD,value:3,durationRounds:2,expiresOnId:actor.id,expiresAt:'end' as const,sustainClock:startTurnSustainClock(actor.id,10),sustainSourceKind:'spell' as const,sustainBenefit:'raise-shield' as const}]}:{}),
  condition:{name:'Magic Shield',value:5+5*Math.floor((rank-1)/2),durationRounds:1,expiresOnId:actor.id,expiresAt:'start'},
  prohibited:['Shield Spell Immunity']};
}
/** Pinned Player Core 2. Shields of the Spirit raises the champion's shield
 * and marks the spirit shields until the champion's next turn starts; the
 * aura AC and attacker damage are read from the marker (combat/spiritShields). */
function spiritShieldsBinding(spell:SpellEntry,actor:Combatant,companionId?:string):SelfConditionSpellBinding|undefined{
 if(spell.name!=='Shields of the Spirit'||!spell.isFocus||spell.actions!==1||spell.compiledEffect||spell.saveOutcomes||spell.isSpellAttack)return;
 const traits=[...new Set((spell.traits??[]).map(t=>t.toLowerCase()))].filter(t=>t!=='holy'&&t!=='unholy').sort();
 if(traits.join('|')!=='champion|concentrate|focus|sanctified|spirit')return;
 // Requirements: You are wielding a shield.
 if(!actor.shield||actor.shieldHeld!==true||isShieldBroken(actor.shield))return;
 const rank=effectiveSpellRank(spell,actor.level);
 if(!Number.isSafeInteger(rank)||rank<1||rank>10)return;
 const dice=spiritShieldDice(rank),clock={durationRounds:1,expiresOnId:actor.id,expiresAt:'start' as const};
 return {source:{id:SHIELDS_OF_THE_SPIRIT,kind:'spell',name:spell.name},condition:{name:SPIRIT_SHIELDS_MARKER,value:dice,...clock},prohibited:[],also:[{name:'Shield Raised',...clock}],
  ...(companionId?{companion:{recipientId:companionId,condition:{name:COMPANION_SPIRIT_SHIELD,value:dice,sourceId:actor.id,durationRounds:10,expiresOnId:actor.id,expiresAt:'start'}}}:{})};
}
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
function read(state:readonly Combatant[],v:EffectInvocation,binding:SelfConditionSpellBinding){
 const context=v.action.context,instance=context.instance;
 const actor=state.find(c=>c.id===context.actorId);
 const recipient=state.find(c=>c.id===(binding.recipientId??context.actorId));
 if(!instance||v.targetId!==undefined||context.targetIds.length!==1||context.targetIds[0]!==recipient?.id||!recipient||recipient.defeated||recipient.mergedFamiliar||recipient.side!==actor?.side||
   !actor||actor.defeated||actor.masterCombatantId||actor.companionKind||
   v.effect.type!==SELF_CONDITION_GRANT||Object.keys(v.effect.data).length!==0||
   binding.condition.expiresOnId!==actor.id||binding.prohibited.some(n=>hasCondition(actor,n)))
  throw Error('Self condition cast unavailable');
 const form=binding.form&&battleFormIssue(state,actor,binding.form.cast,binding.form.geometry);
 if(form)throw Error(form);
 return {actor,recipient,instance};
}
function changeFor(state:readonly Combatant[],v:EffectInvocation,binding:SelfConditionSpellBinding):StateChange{
 const {actor,recipient,instance}=read(state,v,binding);
 return {id:v.occurrenceId,entityId:recipient.id,type:SELF_CONDITION_CHANGE,source:binding.source,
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
 if(binding.form)return markTransformed(state,enterBattleForm(state,change.entityId,binding.form.cast,{...binding.condition,applicationId:String(change.data.applicationId)},binding.form.geometry),change.entityId);
 // Replace this singleton marker; the spell cannot stack with itself.
 // A shield is one barrier whoever raised it.
 const replaced=(x:ConditionInstance)=>binding.source.id===shieldSource?x.name===binding.condition.name||x.name===LAYERED_SHIELD:x.name===binding.condition.name&&x.sourceId===v.action.context.actorId;
 const without=binding.recipientId?state.map(c=>c.id===change.entityId?{...c,conditions:c.conditions.filter(x=>!replaced(x))}:c):state.map(c=>c.id===change.entityId?{...c,conditions:(binding.also??[]).reduce((list,x)=>removeCondition(list,x.name),removeCondition(c.conditions,binding.condition.name))}:c);
 const applicationId=String(change.data.applicationId);
 const granted=settleCombatConditionGrants(without,change.entityId,[binding.condition,...(binding.also??[])],{sourceId:v.action.context.actorId,applicationId});
 const companion=binding.companion;
 if(!companion)return granted;
 // A new companion shield ends any previous one from the same caster.
 const cleared=granted.map(c=>({...c,conditions:c.conditions.filter(x=>!(x.name===companion.condition.name&&x.sourceId===change.entityId))}));
 return settleCombatConditionGrants(cleared,companion.recipientId,[companion.condition],{sourceId:change.entityId,applicationId:applicationId+':companion'});
}
