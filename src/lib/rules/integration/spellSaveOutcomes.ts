import {markCausedConditions} from './conditionResponses';
import {isCommandedCondition} from '../effects/commandedTurn';
import {withMentalEffectSave,withCounteractOrigin} from '../effects/effectSaveOrigin';
import {applyCombatConditionGrants,type ConditionGrantOrigin} from './combatConditionGrants';
import {settleLinkedVitality} from './dyingState';
import type {Combatant,ConditionInstance,PersistentDamageComponent,DamagePacket,DegreeOfSuccess,SpellEntry,SpellSaveOutcome,SpellSaveOutcomes,SpellSaveOutcomeCondition,SpellForcedMovement} from '../../../types/pf2e';
import {explicitConditionImmunity} from './creatureImmunity';
import {scaleBasicPackets,scaleSpellDamagePackets} from '../../spellEffects';
import {effectiveSpellRank,validateSpellSaveModifiers} from './spellChecks';
import {startTurnSustainClock} from '../effects/durations';

const degrees:readonly DegreeOfSuccess[]=['criticalSuccess','success','failure','criticalFailure'];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:readonly string[])=>Object.keys(v).every(k=>allowed.includes(k));
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const supportedConditions=new Set(['Drowning','Teleport Blocked','No Reactions','No Divine Spells','Ill Omen','Quickened','Homing Beacon','Calmed','Boosted','Reinforced','Unfettered','Phased Cover','Concealed','Glimpse Weakness','Glimpse Weakness (Amp)','Deeply Calmed','Calming Urges','Invisible','Revealing Light','Compelled Wait','Compelled Approach','Compelled Flight','Compelled Release','Compelled Prone','Drained','Doomed','Wounded','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied','Dazzled','Blinded','Deafened','Fatigued','Fleeing','Fascinated','Prone','Confused','Off-Guard','Immobilized','Grabbed','Restrained','Paralyzed','Charmed','Unconscious','Encumbered','Frostbite Weakness','Daze Weakness','Chilling Spray','Clinging Ice','Evil Eye','Shroud of Night','Wilding Word','Veil of Dreams']);
const valuedConditions=new Set(['Ill Omen','Boosted','Reinforced','Unfettered','Invisible','Phased Cover','Glimpse Weakness','Glimpse Weakness (Amp)','Compelled Wait','Compelled Approach','Compelled Flight','Compelled Release','Compelled Prone','Drained','Doomed','Wounded','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied','Frostbite Weakness','Daze Weakness','Chilling Spray','Clinging Ice','Shroud of Night','Wilding Word','Veil of Dreams']);
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const validFormula=(v:unknown)=>typeof v==='string'&&/^(?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4})(?:[+-](?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4}))*$/i.test(v.replace(/\s/g,''));
export function validSpellOutcomeCondition(value:unknown):value is SpellSaveOutcomeCondition{
 if(!record(value)||!keys(value,['name','value','valuePerRank','durationRounds','expiresOn','expiresAt','refreshValue','sustainRounds','dismissibleBy','triggersManipulateOnTurnStart','expiresWithPersistentType','expiresWhileCondition','expiresWithConditionName','conditionFloor','compelledApproach','magicalSleep','whileInAura','lingersRounds','ifAlready','untilEscape'])||
   typeof value.name!=='string'||!supportedConditions.has(value.name))return false;
 if(value.triggersManipulateOnTurnStart!==undefined&&value.triggersManipulateOnTurnStart!==true)return false;
 if(isCommandedCondition(String(value.name))&&(![1,3].includes(Number(value.value))||Object.keys(value).length!==2))return false;
 if(value.magicalSleep!==undefined&&(value.magicalSleep!==true||value.name!=='Unconscious'||!positive(value.durationRounds)))return false;
 if(value.untilEscape!==undefined&&(value.untilEscape!==true||!['Immobilized','Grabbed','Restrained'].includes(value.name)||!positive(value.durationRounds)||value.expiresOn===undefined||value.expiresAt===undefined))return false;
 if(value.name==='Unconscious'&&value.magicalSleep!==true)return false;
 if(value.name==='Charmed'&&!positive(value.durationRounds))return false;
 if(value.compelledApproach!==undefined&&(!record(value.compelledApproach)||!keys(value.compelledApproach,['avoidWater','endsWhenAttacked'])||value.compelledApproach.endsWhenAttacked!==undefined&&(value.compelledApproach.endsWhenAttacked!==true||value.compelledApproach.avoidWater)||typeof value.compelledApproach.avoidWater!=='boolean'||value.name!=='Fascinated'||value.durationRounds!==undefined))return false;
 if((value.whileInAura!==undefined||value.lingersRounds!==undefined||value.ifAlready!==undefined)&&(value.whileInAura!==true||value.name!=='Encumbered'||value.durationRounds!==undefined||value.lingersRounds!==undefined&&!positive(value.lingersRounds)||value.ifAlready!==undefined&&value.ifAlready!=='Immobilized'))return false;
 if(value.value!==undefined&&!positive(value.value)||value.valuePerRank!==undefined&&!positive(value.valuePerRank))return false;
 if(value.value!==undefined&&value.valuePerRank!==undefined)return false;
 const durationStun=value.name==='Stunned'&&value.value===undefined&&value.valuePerRank===undefined&&positive(value.durationRounds)&&value.expiresOn!==undefined&&value.expiresAt!==undefined;
 if(!durationStun&&valuedConditions.has(value.name)!==(value.value!==undefined||value.valuePerRank!==undefined))return false;
 if(value.refreshValue!==undefined&&value.refreshValue!=='replace'&&value.refreshValue!=='maximum')return false;
 if(value.sustainRounds!==undefined&&(!positive(value.sustainRounds)||value.sustainRounds<2||value.durationRounds!==2||value.expiresOn!=='caster'||value.expiresAt!=='end'))return false;
 if(value.dismissibleBy!==undefined&&(value.dismissibleBy!=='source'||value.sustainRounds===undefined))return false;
 if(value.expiresWithPersistentType!==undefined&&(typeof value.expiresWithPersistentType!=='string'||!damageTypes.has(value.expiresWithPersistentType)||value.durationRounds!==undefined||value.sustainRounds!==undefined||value.expiresOn!==undefined||value.expiresAt!==undefined))return false;
 if(value.conditionFloor!==undefined&&(value.conditionFloor!==true||!positive(value.value)||value.name!=='Slowed'||value.expiresWhileCondition===undefined))return false;
 const dependencies=[value.expiresWithPersistentType,value.expiresWhileCondition,value.expiresWithConditionName].filter(v=>v!==undefined);
 if(dependencies.length>1)return false;
 for(const parent of [value.expiresWhileCondition,value.expiresWithConditionName])if(parent!==undefined&&(typeof parent!=='string'||!supportedConditions.has(parent)||parent===value.name||value.durationRounds!==undefined||value.sustainRounds!==undefined||value.expiresOn!==undefined||value.expiresAt!==undefined))return false;
 if(value.durationRounds!==undefined&&!positive(value.durationRounds))return false;
 if(value.expiresOn!==undefined&&!['caster','target'].includes(String(value.expiresOn)))return false;
 if(value.expiresAt!==undefined&&!['start','end'].includes(String(value.expiresAt)))return false;
 return value.durationRounds!==undefined||value.expiresOn===undefined&&value.expiresAt===undefined;
}
function validOutcome(value:unknown,allowForcedMovement:boolean):value is SpellSaveOutcome{
 return record(value)&&keys(value,['damageMultiplier','conditions','persistent','persistentRequiresCondition',...(allowForcedMovement?['forcedMovement']:[])])&&
   (value.forcedMovement===undefined||allowForcedMovement&&record(value.forcedMovement)&&keys(value.forcedMovement,['direction','feet','center'])&&(value.forcedMovement.center===undefined||value.forcedMovement.center===true&&value.forcedMovement.direction==='toward')&&['away','toward'].includes(String(value.forcedMovement.direction))&&positive(value.forcedMovement.feet)&&value.forcedMovement.feet<=60&&value.forcedMovement.feet%5===0)&&
   typeof value.damageMultiplier==='number'&&[0,0.5,1,1.5,2].includes(value.damageMultiplier)&&
   Array.isArray(value.conditions)&&value.conditions.every(validSpellOutcomeCondition)&&
   new Set(value.conditions.map(c=>c.name)).size===value.conditions.length&&
   (value.persistentRequiresCondition===undefined||typeof value.persistentRequiresCondition==='string'&&Array.isArray(value.persistent)&&value.persistent.length>0&&value.conditions.some(c=>c.name===value.persistentRequiresCondition))&&
   (value.persistent===undefined||Array.isArray(value.persistent)&&value.persistent.every(p=>record(p)&&
     keys(p,['formula','type','persistentMultiplier'])&&(p.persistentMultiplier===undefined||p.persistentMultiplier===.5||p.persistentMultiplier===2)&&validFormula(p.formula)&&typeof p.type==='string'&&damageTypes.has(p.type))&&
     new Set(value.persistent.map(p=>p.type)).size===value.persistent.length)&&value.conditions.every((c,i)=>(c.expiresWithPersistentType===undefined||Array.isArray(value.persistent)&&value.persistent.some(p=>p.type===c.expiresWithPersistentType))&&[c.expiresWhileCondition,c.expiresWithConditionName].every(parent=>parent===undefined||Array.isArray(value.conditions)&&value.conditions.slice(0,i).some(p=>p.name===parent)));
}
/** Explicit incomplete or malformed tables fail closed, not back to legacy
 * guessed outcomes. Legacy entries without tables remain valid. */
export function validateSpellSaveOutcomes(spell:Pick<SpellEntry,'saveOutcomes'|'saveModifiers'|'saveType'|'isSpellAttack'|'rank'|'isCantrip'|'isFocus'|'traits'>,casterLevel?:number):string|undefined{
 const modifierIssue=validateSpellSaveModifiers(spell);
 if(modifierIssue)return modifierIssue;
 const table:unknown=spell.saveOutcomes;
 if(spell.saveModifiers!==undefined&&(table===undefined||!spell.saveType||spell.isSpellAttack))return 'Conditional modifiers require explicit spell save outcomes';
 if(table===undefined)return;
 if(!['fortitude','reflex','will'].includes(spell.saveType??'')||spell.isSpellAttack)return 'Outcome table requires a saving-throw spell';
 const issue=validateExplicitSaveOutcomes(table,1,true);
 if(issue)return issue;
 if(casterLevel!==undefined){const rank=effectiveSpellRank(spell,casterLevel);if(!positive(rank)||rank>10)return 'Invalid effective cast rank';}
}
interface Context {casterId:string;casterLevel:number;targetId:string;spellDC?:number}
export interface OutcomeResult {packets:DamagePacket[];conditions:ConditionInstance[];persistent:PersistentDamageComponent[];explicit:boolean;forcedMovement?:SpellForcedMovement}
function materializeCondition(def:SpellSaveOutcomeCondition,rank:number,context:Pick<Context,'casterId'|'targetId'>):ConditionInstance{
 const {valuePerRank,expiresOn,sustainRounds,expiresWithPersistentType,expiresWhileCondition,expiresWithConditionName,untilEscape,...condition}=def;
 if(expiresWithPersistentType!==undefined||expiresWhileCondition!==undefined&&!condition.conditionFloor||expiresWithConditionName!==undefined)throw Error('Linked conditions require native primitive composition');
 return {...condition,...(untilEscape?{escapeBound:true as const,sourceId:context.casterId}:{}),...(def.name==='Charmed'?{sourceId:context.casterId,sourceHostilityExpiry:'recipient' as const}:{}),...(def.compelledApproach?.endsWhenAttacked?{sourceId:context.casterId,sourceHostilityExpiry:'recipient' as const}:def.compelledApproach?{sourceId:context.casterId,allowedActionIds:['stride','swim','fly','climb','crawl','stand','mount'],sourceHostilityExpiry:def.compelledApproach.avoidWater?'recipient-at-origin-end' as const:'recipient-next-start-save' as const}:{}),...(expiresWhileCondition===undefined?{}:{expiresWhileCondition}),...(sustainRounds!==undefined?{sourceId:context.casterId,sustainClock:startTurnSustainClock(context.casterId,sustainRounds),sustainSourceKind:'ability'}:{}),...(valuePerRank===undefined?{}:{value:valuePerRank*rank}),
   ...(expiresOn===undefined?{}:{expiresOnId:expiresOn==='caster'?context.casterId:context.targetId})};
}
/** Shared bounded table contract. A missing scale rank is allowed for
 * non-spell activities only when no branch uses rank-dependent values.
 * Validate every branch before payment, not merely the rolled degree. */
export function validateExplicitSaveOutcomes(table:unknown,rank?:number,allowForcedMovement=false):string|undefined{
 if(!record(table)||!keys(table,degrees)||!degrees.every(d=>validOutcome(table[d],allowForcedMovement)))return 'Invalid or incomplete four-degree spell outcome table';
 if(rank!==undefined&&(!positive(rank)||rank>10))return 'Invalid effective cast rank';
 if(rank===undefined&&degrees.some(d=>(table[d] as SpellSaveOutcome).conditions.some(c=>c.valuePerRank!==undefined)))return 'Explicit scale rank required';
}
/** A nonspell activity's "for 1d4 rounds", rolled when the creature's result is
 * known. A die the table may not hold stays, and its validation then fails. */
export function settleOutcomeDurations(table:SpellSaveOutcomes,roll:(sides:number)=>number):SpellSaveOutcomes{
 const settle=(c:SpellSaveOutcomeCondition):SpellSaveOutcomeCondition=>{
  const {durationDie,...rest}=c;
  return durationDie===undefined||![4,6,8,10].includes(durationDie)||c.durationRounds!==undefined?c:{...rest,durationRounds:roll(durationDie)};
 };
 return Object.fromEntries(Object.entries(table).map(([d,o])=>[d,{...o,conditions:o.conditions.map(settle)}])) as unknown as SpellSaveOutcomes;
}
/** Same defender-oriented outcome grammar for spells and reviewed monster
 * or class abilities. Caller owns targeting, check, payment and immunity. */
export function resolveExplicitSaveOutcome(table:unknown,degree:DegreeOfSuccess,basePackets:readonly DamagePacket[],context:{originId:string;targetId:string;rank?:number},allowForcedMovement=false):OutcomeResult{
 const issue=validateExplicitSaveOutcomes(table,context.rank,allowForcedMovement);
 if(issue)throw Error(issue);
 if(!degrees.includes(degree)||!context.originId||!context.targetId)throw Error('Invalid outcome context');
 if(degrees.some(d=>(table as Record<DegreeOfSuccess,SpellSaveOutcome>)[d].persistentRequiresCondition!==undefined||(table as Record<DegreeOfSuccess,SpellSaveOutcome>)[d].conditions.some(c=>c.expiresWithPersistentType!==undefined||c.expiresWhileCondition!==undefined&&!c.conditionFloor||c.expiresWithConditionName!==undefined)))throw Error('Linked persistent outcome requires native primitive composition');
 const outcome=(table as Record<DegreeOfSuccess,SpellSaveOutcome>)[degree];
 return {explicit:true,packets:scaleSpellDamagePackets(basePackets,outcome.damageMultiplier),
   conditions:outcome.conditions.map(c=>materializeCondition(c,context.rank??1,{casterId:context.originId,targetId:context.targetId})),
   persistent:(outcome.persistent??[]).map(p=>({...p})),...(outcome.forcedMovement?{forcedMovement:{...outcome.forcedMovement}}:{})};
}
/** Compatibility adapter for already-audited legacy fields. Keep legacy
 * special-name handling here only; new content uses explicit tables. */
function legacyConditions(spell:SpellEntry,degree:DegreeOfSuccess,rank:number,context:Context):ConditionInstance[]{
 const conditions:ConditionInstance[]=[];
 const name=spell.name.toLowerCase();
 if(name==='frostbite'&&degree==='criticalFailure')conditions.push({name:'Frostbite Weakness',value:rank,durationRounds:1,expiresOnId:context.casterId,expiresAt:'start'});
 if(name==='chilling spray'&&(degree==='failure'||degree==='criticalFailure'))conditions.push({name:'Chilling Spray',value:degree==='criticalFailure'?10:5,durationRounds:2});
 const rule=spell.conditionApplied;
 if(!rule)return conditions;
 const applies=rule.onCriticalFailureOnly?degree==='criticalFailure':degree==='criticalFailure'||degree==='failure'||degree==='success'&&rule.onSuccess===true;
 if(!applies)return conditions;
 const value=name==='fear'?(degree==='criticalFailure'?3:degree==='failure'?2:1):
   (name==='slow'||name==='evil eye')&&degree==='criticalFailure'?2:rule.value??1;
 const {onSuccess,onCriticalFailureOnly,...condition}=rule;
 conditions.push({...condition,value,
   durationRounds:name==='slow'&&degree==='success'?1:condition.durationRounds,
   expiresOnId:name==='void warp'?context.casterId:undefined});
 return conditions;
}
/** Carry the originating save DC to conditions whose core recovery uses it.
 * Missing DCs remain manual; never substitute a level-based DC. */
function withPersistentOrigin(persistent:PersistentDamageComponent[],dc:number|undefined,rank:number):PersistentDamageComponent[]{
 return positive(dc)&&positive(rank)&&rank<=10?persistent.map(p=>p.type==='bleed'?{...p,counteractTarget:{kind:'spell' as const,rank,dc}}:p):persistent;
}
function withRecoveryDC(conditions:ConditionInstance[],dc:number|undefined,rank:number):ConditionInstance[]{
 if(!positive(dc))return conditions;
 const recovered=conditions.map(c=>c.name==='Sickened'||c.escapeBound?{...c,spellDC:dc}:c);
 return positive(rank)&&rank<=10?withCounteractOrigin(recovered,{kind:'spell',rank,dc}):recovered;
}
/** Resolve one creature's already-adjusted save degree. No dice, mutation,
 * action debit, or HP settlement. Damage packets may be shared across targets. */
export function resolveSpellSaveOutcome(spell:SpellEntry,degree:DegreeOfSuccess,basePackets:readonly DamagePacket[],context:Context):OutcomeResult{
 const invalid=validateSpellSaveOutcomes(spell,context.casterLevel);
 if(invalid)throw Error(invalid);
 const rank=effectiveSpellRank(spell,context.casterLevel);
 if(spell.saveOutcomes){
   const outcome=resolveExplicitSaveOutcome(spell.saveOutcomes,degree,basePackets,{originId:context.casterId,targetId:context.targetId,rank},true);
   outcome.conditions=withRecoveryDC(outcome.conditions,context.spellDC,rank).map(c=>c.sustainClock?{...c,sustainSourceKind:'spell',...(spell.traits?.some(t=>t.toLowerCase()==='hex')?{sustainPatronTrigger:true}:{})}:c);
   outcome.persistent=withPersistentOrigin(outcome.persistent,context.spellDC,rank);
   outcome.conditions=withMentalEffectSave(outcome.conditions,context.spellDC,spell.saveType,spell.traits);
   return outcome;
 }
 return {explicit:false,packets:scaleBasicPackets(basePackets,degree),
   conditions:withMentalEffectSave(withRecoveryDC(legacyConditions(spell,degree,rank,context),context.spellDC,rank),context.spellDC,spell.saveType,spell.traits),
   persistent:withPersistentOrigin(degree==='criticalFailure'&&spell.persistentDamage?[{...spell.persistentDamage}]:[],context.spellDC,rank)};
}
/** Spell-specific compatibility mapping belongs here; generic grants own
 * immunity, stacking, vitality and source-owned pool consequences. */
export function applySpellOutcomeConditions(target:Combatant,conditions:readonly ConditionInstance[],origin?:ConditionGrantOrigin,peer?:Combatant,regenerating=false,nowSeconds?:number):Combatant{
 if(!conditions.length)return target;
 const grants=conditions.filter(condition=>condition.name!=='Evil Eye'||!explicitConditionImmunity(target,{name:'Sickened',value:1})).map(condition=>{
   // Existing sustained effects are refreshed in the caster's explicit sustain slot.
   // Ordinary casts own independent applications, even when the caster is the same.
   return origin&&condition.hexSustainRemaining===undefined&&!condition.sustainPatronTrigger?{...condition,sourceId:condition.sourceId??origin.sourceId,applicationId:condition.applicationId??origin.applicationId}:condition;
 });
 return applyCombatConditionGrants(target,grants,undefined,peer,regenerating,nowSeconds);
}
export function settleSpellOutcomeConditions(state:readonly Combatant[],targetId:string,conditions:readonly ConditionInstance[],origin?:ConditionGrantOrigin,regenerating=false,nowSeconds?:number):Combatant[]{
 return [...markCausedConditions(state,settleLinkedVitality(state,targetId,(c,peer)=>applySpellOutcomeConditions(c,conditions,origin,peer,regenerating,nowSeconds)))];
}

/** Amped Daze explicitly applies its weakness before initial damage. Keep this
 * condition separate from ordinary post-damage condition settlement. */
export function partitionSpellOutcomeConditions(conditions:readonly ConditionInstance[]){
 return {before:conditions.filter(c=>c.name==='Daze Weakness'),after:conditions.filter(c=>c.name!=='Daze Weakness')};
}
