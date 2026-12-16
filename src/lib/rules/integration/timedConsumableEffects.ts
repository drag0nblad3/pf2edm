import {isReviewedTemporaryTincture} from './tinctureStock';
import {reviewedRetaliationPotion} from './retaliationPotions';
import {lookupEquipment} from '../../equipmentCompendium';
import {bindEnergyGrant,storedEnergyChoice,validEnergyGrant} from './energyMutagenRules';
import {deadweightManeuverModifiers} from './deadweightMutagenRules';
import {stagedEquipmentModifiers} from './stagedEquipmentModifiers';
import {storedMutagenChoice,temporaryMutagenSkillRules,validTemporaryMutagenGrant,type TemporaryMutagenSkillGrant} from './temporaryMutagenSkills';
import {stagedChoiceSkillModifiers,stagedChoiceWeaponAttackDrawbacks} from './temporaryMutagenSkills';
import {sereneAttackModifiers,sereneSkillModifiers,sereneStrikeDamageModifiers} from './sereneMutagenRules';
import type {ConditionInstance,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {EffectCheckModifier} from '../effects/conditions';
import type {NumericModifier} from '../resolution/modifiers';
import {perDieDamageModifier} from '../resolution/damagePerDie';
import {reviewedMutagens,isPublishedMutagen} from './reviewedMutagenLifecycle';

import {definitions} from './timedConsumableDefinitions';

export function healingDoseEffect(item:ConsumableItem){
 const source=item.equipmentSourceId;
 const def=source&&Object.hasOwn(definitions,source)?definitions[source]:undefined;
 return def?.formula&&item.category===(def.category??'elixir')&&item.healFormula?.replace(/\s/g,'')===def.formula?def:undefined;
}
export function reviewedTimedFoodSource(id:string|undefined){
 if(!id||!Object.hasOwn(definitions,id))return false;
 const def=definitions[id],source=lookupEquipment(id);
 return !!def.foodEvidence&&def.category==='other'&&source?.type==='consumable'&&source.category==='other'&&source.license==='ORC'&&source.usage==='held-in-one-hand'&&source.t.includes('consumable')&&
  (source.stats.uses as {max?:number}|undefined)?.max===1&&(/^Activate ?1 \(manipulate\)\n/.test(source.d)||def.implicitLozengeActivation===true&&source.t.includes('lozenge')&&source.d.startsWith('This chewy ginger candy'))&&source.d.includes(def.foodEvidence);
}
export function preventiveDoseEffect(item:ConsumableItem){
 const id=item.equipmentSourceId,def=id&&Object.hasOwn(definitions,id)?definitions[id]:undefined;
 // A preventive source must be available in the admitted equipment catalog.
 return def&&id&&lookupEquipment(id)&&(!def.foodEvidence||reviewedTimedFoodSource(id)&&lookupEquipment(id)?.n===item.name)&&(!def.retaliation||!!reviewedRetaliationPotion(id))&&(!def.energy||!!storedEnergyChoice(item))&&(!def.choice||(id&&temporaryMutagenSkillRules[id]?.phase==='creation'?!!storedMutagenChoice(item):item.mutagenSkillChoice===undefined))&&!def.formula&&item.category===(def.category??(def.resistanceType||def.swimEqualsLand||def.gecko||def.antivenom?'potion':'elixir'))&&item.healFormula===undefined&&(!item.infused&&!item.quickAlchemyExpiry||isReviewedTemporaryTincture(item))?def:undefined;
}
export function isPreventiveDoseSource(item:ConsumableItem){
 const id=item.equipmentSourceId;
 // Major variants have an additional immediate poison/disease cure save;
 // do not silently consume them or execute only their bonus.
 return !!id&&(isPublishedMutagen(id)||id==='equipment:njXFDv63y1w0qvz0'||id==='equipment:kicNrnZz1KjJYRVI'||id==='equipment:ANzB9WzlGQXDn76G'||id==='equipment:kajpTXg3oHIJStQa'||['equipment:V2TUEoiDwJ125qzN','equipment:dzfmP3WsA15puenS','equipment:ywYt2SyZaV95KcZH','equipment:2hc1EEcb3pfr7Hac','equipment:i4D4B7tpYv9vMvQY'].includes(id)||Object.hasOwn(definitions,id)&&!definitions[id].formula);
}
export function hasReviewedHealingDoseEffectSource(item:ConsumableItem){
 return !!item.equipmentSourceId&&Object.hasOwn(definitions,item.equipmentSourceId);
}
export function timedConsumableGrant(item:ConsumableItem,nowSeconds:number|undefined,recipientId:string,choice?:TemporaryMutagenSkillGrant):ConditionInstance|undefined{
 const def=healingDoseEffect(item)??preventiveDoseEffect(item);
 if(!def)return;
 const clock=typeof nowSeconds==='number'&&Number.isSafeInteger(nowSeconds)&&nowSeconds>=0&&Number.isSafeInteger(nowSeconds+def.seconds);
 if((def.drakeheart||def.deadweight||def.energy||def.retaliation||def.waterBreathing||def.flySpeed||def.stoneFist)&&!clock)return;
 if(def.choice&&(!clock||!choice||choice.sourceId!==item.equipmentSourceId||choice.itemId!==item.id)||!def.choice&&choice)return;
 const energy=def.energy?bindEnergyGrant(item,recipientId):undefined;
 if(def.energy&&!energy)return;
 const result:ConditionInstance={name:def.quickenedActions?'Quickened':'Consumable Effect',...(def.quickenedActions?{extraActions:[...def.quickenedActions]}:{}),sourceId:item.equipmentSourceId,applicationId:def.formula?'activation:healing-dose':'activation:preventive-dose',value:def.bonus,
  ...(clock?{expiresAtSeconds:nowSeconds+def.seconds}:{durationRounds:def.seconds/6,expiresAt:'start',expiresOnId:recipientId}),...(choice?{temporaryMutagenSkill:choice}:{}),...(energy?{mutagenEnergy:energy}:{})};
 return !def.choice||validTemporaryMutagenGrant(result)?result:undefined;
}
function reviewedGrant(c:ConditionInstance){
 if(!c.sourceId||!Object.hasOwn(definitions,c.sourceId))return;
 const def=definitions[c.sourceId];
 if(c.name!==(def.quickenedActions?'Quickened':'Consumable Effect')||def.quickenedActions&&JSON.stringify(c.extraActions)!==JSON.stringify(def.quickenedActions))return;
 if(!def.formula&&!lookupEquipment(c.sourceId)||def.foodEvidence&&!reviewedTimedFoodSource(c.sourceId))return;
 if(def.retaliation&&!reviewedRetaliationPotion(c.sourceId))return;
 if(def.choice&&!validTemporaryMutagenGrant(c)||def.energy&&!validEnergyGrant(c))return;
 if(c.value!==def.bonus||c.applicationId!==(def.formula?'activation:healing-dose':'activation:preventive-dose'))return;
 const absolute=Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
 const rounds=c.expiresAtSeconds===undefined&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=def.seconds/6&&c.expiresAt==='start'&&!!c.expiresOnId;
 if(absolute||rounds&&!def.drakeheart&&!def.deadweight&&!def.energy&&!def.retaliation&&!def.waterBreathing&&!def.flySpeed&&!def.stoneFist)return def;
}
/** The same physical mouth slot is shared by all reviewed active lozenges.
 * Source identity and the live grant are authoritative, not a mutable stock trait. */
export function reviewedLozengeSource(id:string|undefined):boolean{
 return reviewedTimedFoodSource(id)&&!!lookupEquipment(id!)?.t.includes('lozenge');
}
export function activeReviewedLozenge(c:ConditionInstance,nowSeconds?:number):boolean{
 return !!reviewedGrant(c)&&reviewedLozengeSource(c.sourceId)&&
  (nowSeconds===undefined||c.expiresAtSeconds===undefined||c.expiresAtSeconds>nowSeconds);
}
/** An independently proven elapsed interval can exhaust a reviewed dose
 * even when the absolute campaign clock is unavailable. For long absolute
 * grants, leave expiry to the clock owner rather than guess time remaining. */
export function reviewedTimedDoseExpiresWithin(c:ConditionInstance,seconds:number):boolean{
 const def=reviewedGrant(c);
 if(!def||!Number.isSafeInteger(seconds)||seconds<0)return false;
 return def.seconds<=seconds||c.durationRounds!==undefined&&c.durationRounds*6<=seconds;
}
export function isPersistentTimedConsumable(c:ConditionInstance){
 return !!reviewedGrant(c)&&c.expiresAtSeconds!==undefined;
}
export function timedConsumableCheckModifiers(c:ConditionInstance):readonly EffectCheckModifier[]{
 const def=reviewedGrant(c);
 if(!def)return [];
 if(def.juggernautHp)return [{kind:'check',selector:'save',attribute:'con',type:'item',value:def.bonus}];
 if(def.quicksilverSpeed)return [{kind:'check',selector:'reflex',type:'item',value:def.bonus}];
 if(def.willBonus)return [{kind:'check',selector:'save',attribute:'wis',type:'item',value:def.bonus},...(def.fearBonus?[{kind:'check' as const,selector:'save' as const,attribute:'wis' as const,type:'item' as const,value:def.fearBonus,anyEffectTraits:['fear']}]:[])];
 if(!def.traits.length)return [];
 if(def.fortitudeOnly)return [{kind:'check',selector:'save',attribute:'con',type:'item',value:def.bonus,anyEffectTraits:def.traits}];
 return (['save','reflex'] as const).map(selector=>({kind:'check',selector,type:'item',value:def.bonus,anyEffectTraits:def.traits}));
}

/** Only read validated live source grants; never write baked Speed or IWR. */
export function timedConsumableSpeedModifiers(conditions:readonly ConditionInstance[]):NumericModifier[]{
 return conditions.flatMap(c=>{const def=reviewedGrant(c);return def?.landSpeed?[{source:c.sourceId!,type:'status' as const,value:def.bonus}]:[];});
}
export function timedConsumableResistances(conditions:readonly ConditionInstance[]){
 return conditions.flatMap(c=>{const def=reviewedGrant(c);return def?.damageResistances?[...def.damageResistances]:def?.stoneBody?['piercing','slashing'].map(type=>({type,value:def.bonus})):def?.resistanceType?[{type:def.resistanceType,value:def.bonus}]:[];});
}

/** Printed weaknesses are projected through the same ordinary IWR stack. */
export function timedConsumableWeaknesses(conditions:readonly ConditionInstance[]){
 return conditions.flatMap(c=>reviewedGrant(c)?.damageWeaknesses??[]);
}

export function timedConsumableDarkvision(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.darkvision===true);
}
export function timedConsumableFearSuccessUpgrade(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.fearSuccessUpgrade===true);
}

/** Range-scoped targeting replacement changes the flat check only, never
 * detection state, guessed-space requirements, line of effect or Seek. */
export function timedConsumableTargetingDC(conditions:readonly ConditionInstance[],distanceFt:number,dc:0|3|5|9|11,hidden:boolean):0|3|5|9|11{
 if(!Number.isFinite(distanceFt)||distanceFt<0||!conditions.some(c=>{const d=reviewedGrant(c);return d?.targetingRange!==undefined&&distanceFt<=d.targetingRange;}))return dc;
 return hidden?(dc>5?5:dc):0;
}
export function timedConsumableSwimSpeed(conditions:readonly ConditionInstance[]):number|undefined{
 const values=conditions.flatMap(c=>{const n=reviewedGrant(c)?.swimSpeed;return n===undefined?[]:[n];});
 return values.length?Math.max(...values):undefined;
}

/** Recurring grants are projected from the same validated timed rows as all
 * other drink effects. The turn owner, not this catalog, supplies the boundary. */
export function timedConsumableRecurringGrants(conditions:readonly ConditionInstance[],kind:'temporaryHp'|'fastHealing'){
 return conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.[kind]?[{condition:c,amount:d.bonus}]:[];});
}

/** Typed Perception check contributions; no passive DC change or detection grant. */
export function timedConsumablePerceptionModifiers(conditions:readonly ConditionInstance[],discovery:boolean,visual=false):NumericModifier[]{
 return [...timedConsumablePerceptionPenalties(conditions),...stagedEquipmentModifiers(conditions,'perception'),...sereneSkillModifiers(conditions,'perception'),...conditions.flatMap<NumericModifier>(c=>{const d=reviewedGrant(c);return d?.juggernautHp?[{source:c.sourceId!,type:'untyped' as const,value:-2}]:d?.ommatophoric&&visual?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:d?.perceptionBonus?[{source:c.sourceId!,type:'item' as const,value:discovery?(d.discoveryBonus??d.bonus):d.bonus}]:[];})];
}

/** A printed general Perception penalty also affects the corresponding DC.
 * Context-limited bonuses never enter this projection. */
export function timedConsumablePerceptionPenalties(conditions:readonly ConditionInstance[],dcOnly=false):NumericModifier[]{
 return conditions.flatMap(c=>{const d=reviewedGrant(c),value=dcOnly&&d?.perceptionDCBonus?d.bonus:d?.perceptionPenalty;return value!==undefined?[{source:c.sourceId!,type:'item' as const,value}]:[];});
}
/** Restricted concealment leaves the recipient's position obvious. */
export function timedConsumableTargetingConcealment(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.targetingConcealment===true);
}

/** Acquired movement speeds are alternatives, not bonuses to land Speed. */
export function timedConsumableClimbSpeed(conditions:readonly ConditionInstance[]):number|undefined{
 const values=conditions.flatMap(c=>{const n=reviewedGrant(c)?.climbSpeed;return n===undefined?[]:[n];});
 return values.length?Math.max(...values):undefined;
}
/** Only the explicitly rolled Climb action receives the printed item bonus. */
export function timedConsumableSkillModifiers(conditions:readonly ConditionInstance[],skill:string,action?:string):NumericModifier[]{
 return [...(skill==='athletics'?deadweightManeuverModifiers(conditions,action):[]),...stagedEquipmentModifiers(conditions,'skill-check',action),...sereneSkillModifiers(conditions,skill),...stagedChoiceSkillModifiers(conditions,skill,action),...conditions.flatMap<NumericModifier>(c=>{const d=reviewedGrant(c);if(!d)return [];
  if(d.scopedSkillBonuses?.some(s=>(s.skill===undefined||s.skill===skill)&&!!action&&s.actions.includes(action)))return [{source:c.sourceId!,type:'item',value:d.bonus}];
  if(d.skillBonuses?.includes(skill))return [{source:c.sourceId!,type:'item',value:d.bonus}];
  if(d.gecko)return skill==='athletics'&&action==='climb'||skill==='thievery'&&action==='palm-an-object'?[{source:c.sourceId!,type:'item',value:d.bonus}]:[];
  if(d.bendyArm)return skill==='acrobatics'&&['escape','squeeze','tumble-through'].includes(action??'')?[{source:c.sourceId!,type:'item',value:d.bonus}]:['athletics','stealth','thievery'].includes(skill)?[{source:c.sourceId!,type:'untyped',value:-1}]:[];
  if(d.bestial)return skill==='athletics'?[{source:c.sourceId!,type:'item',value:d.bonus}]:['acrobatics','stealth'].includes(skill)?[{source:c.sourceId!,type:'untyped',value:-2}]:[];
  if(d.cognitive)return [...(action==='recall-knowledge'||['arcana','crafting','lore','occultism','society'].includes(skill)?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[]),...(['athletics','acrobatics'].includes(skill)?[{source:c.sourceId!,type:'untyped' as const,value:-2}]:[])];
  return d.climbSpeed&&d.disarmDCBonus===undefined&&skill==='athletics'&&action==='climb'||d.quicksilverSpeed&&['acrobatics','stealth','thievery'].includes(skill)?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];})];
}

export function timedConsumableStepIntoDifficult(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.stepIntoDifficult===true);
}

export function timedConsumableSwimEqualsLand(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.swimEqualsLand===true);
}
/** Only affliction owners may declare exposure or a progression interval.
 * A trait, damage type, or spell name is not evidence of an affliction. */
export type AfflictionSaveContext={kind:'exposure'}|{kind:'stage';intervalSeconds:number};
export function timedConsumableScopedSaveModifiers(conditions:readonly ConditionInstance[],originTraits?:readonly string[],affliction?:AfflictionSaveContext,nowSeconds?:number):NumericModifier[]{
 const devil=originTraits?.some(t=>t.trim().toLowerCase()==='devil')===true;
 const eligibleAffliction=affliction?.kind==='exposure'||affliction?.kind==='stage'&&Number.isSafeInteger(affliction.intervalSeconds)&&affliction.intervalSeconds>0&&affliction.intervalSeconds<=600;
 return conditions.flatMap(c=>{
  const d=reviewedGrant(c);
  if(!d||nowSeconds!==undefined&&c.expiresAtSeconds!==undefined&&c.expiresAtSeconds<=nowSeconds)return [];
  return d.afflictionSave&&eligibleAffliction||d.devilSave&&devil?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];
 });
}

/** Outcome-scoped defense uses the actual authored condition outcomes,
 * not a trait label or a guess from the effect name. */
export function timedConsumableOutcomeSaveModifiers(conditions:readonly ConditionInstance[],outcomes:readonly string[]|undefined,save?:'fortitude'|'reflex'|'will'):NumericModifier[]{
 return conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.saveConditions?.some(name=>outcomes?.includes(name))&&(!d.conditionSave||d.conditionSave===save)?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];});
}
export function timedConsumableAllSpeedModifiers(conditions:readonly ConditionInstance[]):NumericModifier[]{
 return conditions.flatMap<NumericModifier>(c=>{const d=reviewedGrant(c);return d?.stoneBody?[{source:c.sourceId!,type:'untyped' as const,value:-10}]:d?.quicksilverSpeed?[{source:c.sourceId!,type:'status' as const,value:d.quicksilverSpeed}]:[];});
}

/** Untyped mutagen drawbacks are not coerced into a typed penalty. */
export function timedConsumableSaveDrawbacks(conditions:readonly ConditionInstance[],save:'fortitude'|'reflex'|'will',effectTraits?:readonly string[]):NumericModifier[]{
 const visual=effectTraits?.some(t=>t.trim().toLowerCase()==='visual');
 return [...stagedEquipmentModifiers(conditions,save),...conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.ommatophoric&&visual||(d?.stoneBody||d?.bestial)&&save==='reflex'||d?.juggernautHp&&save==='will'||d?.quicksilverSpeed&&save==='fortitude'?[{source:c.sourceId!,type:'untyped' as const,value:-2}]:[];})];
}
export function timedConsumableFortitudeDegree(conditions:readonly ConditionInstance[],degree:import('../effects/afflictions').SaveDegree){
 const upgrades=conditions.map(c=>reviewedGrant(c)?.fortitudeUpgrade);
 return degree==='success'&&upgrades.some(Boolean)?'criticalSuccess':degree==='criticalFailure'&&upgrades.includes('both')?'failure':degree;
}
/** Distinct from per-turn temporary HP. The enclosing owner proves continuous full HP. */
export function timedConsumableFullHealthGrants(conditions:readonly ConditionInstance[]){
 return conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.juggernautHp?[{condition:c,amount:d.juggernautHp,intervalSeconds:60}]:[];});
}

/** Quicksilver affects only an actual Dexterity-based attack. The attack
 * owner supplies the baked item bonus to remove before typed stacking. */
export function timedConsumableDexAttackModifiers(conditions:readonly ConditionInstance[],attribute:string|undefined):NumericModifier[]{
 if(attribute!=='dex')return [];
 return conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.quicksilverSpeed?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];});
}

/** A source-validated reduction of cover, not a general attack bonus. */
export function timedConsumableBombCoverReduction(conditions:readonly ConditionInstance[]):number{
 return Math.max(0,...conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.bombCoverReduction?[d.bonus]:[];}));
}

/** All-around vision and low-light vision share a source-owned lifetime. */
export function timedConsumableAllAroundVision(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.ommatophoric===true);
}

export function timedConsumableWeaponAttackDrawbacks(conditions:readonly ConditionInstance[]):NumericModifier[]{
 return [...stagedChoiceWeaponAttackDrawbacks(conditions),...conditions.flatMap(c=>reviewedGrant(c)?.cognitive?[{source:c.sourceId!,type:'untyped' as const,value:-2}]:[])];
}
export function timedConsumableRecallDegreeAdjustments(conditions:readonly ConditionInstance[]):import('../resolution/checks').DegreeAdjustment[]{
 return conditions.flatMap(c=>reviewedGrant(c)?.cognitive?[{source:c.sourceId!,from:'criticalFailure' as const,to:'failure' as const}]:[]);
}

/** Unarmed attack bonus applies to all such Strikes, not just granted attacks. */
export function timedConsumableUnarmedAttackModifiers(conditions:readonly ConditionInstance[],traits:readonly string[]):NumericModifier[]{
 if(!traits.some(t=>t.trim().toLowerCase()==='unarmed'))return [];
 return conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.bestial?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];});
}

/** Pinned Bendy-Arm FlatModifier attack-roll, not just physical attacks. */
export function timedConsumableAttackRollModifiers(conditions:readonly ConditionInstance[]):NumericModifier[]{
 return [...sereneAttackModifiers(conditions),...conditions.flatMap(c=>reviewedGrant(c)?.bendyArm?[{source:c.sourceId!,type:'untyped' as const,value:-1}]:[])];
}
/** Pinned afterDerived additive reach.base; ranged increments and footprint
 * size are separate. Major is +15 in the item and rule, despite stale effect prose. */
export function timedConsumableReachBonus(conditions:readonly ConditionInstance[]):number{
 return Math.max(0,...conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.bendyArm?[d.bonus<=2?5:d.bonus===3?10:15]:[];}));
}
/** Foundry uses @weapon.system.damage.dice, not total damage expression dice. */
export function timedConsumableStrikeDamageModifiers(conditions:readonly ConditionInstance[],weaponDice:number):NumericModifier[]{
 return [...sereneStrikeDamageModifiers(conditions,weaponDice),...conditions.flatMap(c=>reviewedGrant(c)?.bendyArm?[perDieDamageModifier(c.sourceId!,'untyped',-1,weaponDice)]:[])];
}

export function timedConsumableManeuverDefense(conditions:readonly ConditionInstance[],save:string,action:string):NumericModifier[]{
 return conditions.flatMap(c=>{const d=reviewedGrant(c);const value=d?.disarmDCBonus??(d?.gecko?d.bonus:undefined);return value!==undefined&&save==='reflex'&&action==='disarm'?[{source:c.sourceId!,type:'item' as const,value}]:[];});
}
/** Blood Booster resistance applies only during a proven persistent tick.
 * Ordinary poison/bleed damage and unverified recovery flags get nothing. */
export function timedPersistentDamageResistance(conditions:readonly ConditionInstance[],type:string):number{
 if(!['bleed','poison'].includes(type.trim().toLowerCase()))return 0;
 return Math.max(0,...conditions.map(c=>{const d=reviewedGrant(c);return d?.bloodBooster?d.bonus:0;}));
}

/** A dose grants the same no-run-up Long Jump option as Quick Jump without
 * requiring training or granting the feat. Vertical High Jump remains manual. */
/** Duplicate doses do not stack their identical recovery benefit. */
export function timedConsumableRecoveryDCDecrease(conditions:readonly ConditionInstance[]):number{
 return Math.max(0,...conditions.map(c=>reviewedGrant(c)?.recoveryDCDecrease??0));
}
/** Fixed magical Leap distance; use the existing movement and landing owner. */
export function timedConsumableLeapDistance(conditions:readonly ConditionInstance[]):number{
 return Math.max(0,...conditions.map(c=>reviewedGrant(c)?.leapDistance??0));
}
export function timedConsumableJumpActivity(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.leaper===true);
}
/** This printed bonus is untyped; it is not a generic poison or affliction save. */
export function timedPersistentPoisonSaveModifiers(conditions:readonly ConditionInstance[],save:string,inflictsPersistentPoison:boolean):NumericModifier[]{
 if(save!=='fortitude'||!inflictsPersistentPoison)return [];
 return conditions.flatMap(c=>reviewedGrant(c)?.antivenom?[{source:c.sourceId!,type:'untyped' as const,value:1}]:[]);
}
export function outcomeInflictsPersistentPoison(outcomes:Readonly<Record<string,{persistent?:readonly {type:string}[]}>>|undefined):boolean{
 return Object.values(outcomes??{}).some(o=>o.persistent?.some(p=>p.type.trim().toLowerCase()==='poison'));
}

/** Source-owned elapsed grants; use the existing breath, movement and weapon
 * resolution owners, never bake a potion into permanent actor statistics. */
export function timedConsumableWaterBreathing(conditions:readonly ConditionInstance[]):boolean{
 return conditions.some(c=>reviewedGrant(c)?.waterBreathing===true);
}
export function timedConsumableFlySpeed(conditions:readonly ConditionInstance[],landSpeed?:number):number|undefined{
 const speeds=conditions.flatMap(c=>{const def=reviewedGrant(c),speed=def?.flySpeed;return speed===undefined?[]:def?.flySpeedCappedByLand?typeof landSpeed==='number'&&Number.isFinite(landSpeed)&&landSpeed>=0?[Math.min(speed,landSpeed)]:[]:[speed];});
 return speeds.length?Math.max(...speeds):undefined;
}
export function timedConsumableStoneFist(conditions:readonly ConditionInstance[],weapon:Pick<WeaponAttack,'traits'>&Partial<Pick<WeaponAttack,'name'|'id'|'weaponCategory'|'group'|'damageType'|'isRanged'|'requiresStance'>>):boolean{
 return weapon.name?.trim().toLowerCase()==='fist'&&weapon.weaponCategory==='unarmed'&&weapon.group==='brawling'&&weapon.damageType==='bludgeoning'&&!weapon.isRanged&&!weapon.requiresStance&&
  weapon.traits.some(t=>t.toLowerCase()==='unarmed')&&conditions.some(c=>reviewedGrant(c)?.stoneFist===true);
}
