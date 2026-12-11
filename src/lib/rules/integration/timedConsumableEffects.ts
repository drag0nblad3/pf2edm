import {bindEnergyGrant,storedEnergyChoice,validEnergyGrant} from './energyMutagenRules';
import {deadweightManeuverModifiers} from './deadweightMutagenRules';
import {stagedEquipmentModifiers} from './stagedEquipmentModifiers';
import {storedMutagenChoice,temporaryMutagenSkillRules,validTemporaryMutagenGrant,type TemporaryMutagenSkillGrant} from './temporaryMutagenSkills';
import {stagedChoiceSkillModifiers,stagedChoiceWeaponAttackDrawbacks} from './temporaryMutagenSkills';
import {sereneAttackModifiers,sereneSkillModifiers,sereneStrikeDamageModifiers} from './sereneMutagenRules';
import type {ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import type {EffectCheckModifier} from '../effects/conditions';
import type {NumericModifier} from '../resolution/modifiers';
import {perDieDamageModifier} from '../resolution/damagePerDie';
import {reviewedMutagens,isPublishedMutagen} from './reviewedMutagenLifecycle';

// Reviewed archive activation rows. The native healing primitive owns the
// HP change, the elapsed clock owns expiry, and the numeric stack owns bonuses.
type DoseDefinition={formula?:string;bonus:number;seconds:number;traits:readonly string[];fortitudeOnly?:true;landSpeed?:true;resistanceType?:string;darkvision?:true;willBonus?:true;fearBonus?:number;fearSuccessUpgrade?:true;targetingRange?:number;swimSpeed?:number;temporaryHp?:true;fastHealing?:true;perceptionBonus?:true;discoveryBonus?:number;targetingConcealment?:true;climbSpeed?:number;swimEqualsLand?:true;afflictionSave?:true;devilSave?:true;stoneBody?:true;juggernautHp?:number;fortitudeUpgrade?:'success'|'both';quicksilverSpeed?:number;bombCoverReduction?:true;ommatophoric?:true;cognitive?:true;bestial?:true;bendyArm?:true;serene?:true;drakeheart?:true;deadweight?:true;energy?:true;gecko?:true;bloodBooster?:true;leaper?:true;antivenom?:true;choice?:true};
const definitions:Readonly<Record<string,DoseDefinition>>={
 ...Object.fromEntries(Object.entries(reviewedMutagens).map(([id,d])=>[id,{bonus:d.value,seconds:d.seconds,traits:[],...(Object.hasOwn(temporaryMutagenSkillRules,id)?{choice:true as const}:d.family==='stone-body'?{stoneBody:true as const}:d.family==='quicksilver'?{quicksilverSpeed:d.speedBonus}:d.family==='ommatophoric'?{ommatophoric:true as const}:d.family==='cognitive'?{cognitive:true as const}:d.family==='bestial'?{bestial:true as const}:d.family==='bendy-arm'?{bendyArm:true as const}:d.family==='serene'?{serene:true as const}:d.family==='drakeheart'?{drakeheart:true as const}:d.family==='deadweight'?{deadweight:true as const}:d.family==='energy'?{energy:true as const}:{juggernautHp:d.temporaryHp,fortitudeUpgrade:d.fortitudeUpgrade})}])),
 'equipment:uG3xtNrs26scOVgW':{bonus:1,seconds:60,traits:[],leaper:true},
 'equipment:N3jcmW5XzEJZQVtJ':{bonus:1,seconds:60,traits:[],antivenom:true},
 'equipment:hGw7Q1y2IEXRGAfv':{bonus:1,seconds:300,traits:[],gecko:true},
 'equipment:8g2U2PMC0lkPZEvq':{bonus:5,seconds:600,traits:[],bloodBooster:true},
 'equipment:hDLbR56Id2OtU318':{formula:'1d6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:TZUskLT7yvP7N2co':{formula:'3d6+6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:c21stU5rhN4F2fZl':{formula:'5d6+12',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:mYozcVg9fQY6zO7C':{formula:'7d6+18',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:AmxSqEoFhRLMYd1W':{formula:'8d6+21',bonus:3,seconds:600,traits:['disease','poison']},
 'equipment:qK964kZz1ALcysOa':{formula:'10d6+27',bonus:4,seconds:600,traits:['disease','poison']},
 // Pinned lesser/moderate/greater preventive elixirs: one Interact,
 // no healing, Fortitude only, and no immediate neutralization rider.
 'equipment:ktjFOp3U0wQD9t0Z':{bonus:2,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:AJ1dC7EtTIfBey0M':{bonus:3,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:XWkeL34yJK6t5qUE':{bonus:4,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:UqinuuCWePTYGhVO':{bonus:2,seconds:86400,traits:['disease'],fortitudeOnly:true},
 'equipment:biRbqKo2C97XLfQ0':{bonus:3,seconds:86400,traits:['disease'],fortitudeOnly:true},
 'equipment:ORDaAzMZLrf6Hn8A':{bonus:4,seconds:86400,traits:['disease'],fortitudeOnly:true},
 // Source rows for fixed damage defenses and land Speed; no name matching.
 'equipment:u1gZaIZHnEfZDc1o':{bonus:5,seconds:3600,traits:[],resistanceType:'acid'},
 'equipment:mRs24OwmGPjoIDvO':{bonus:5,seconds:3600,traits:[],resistanceType:'cold'},
 'equipment:cAyxcRSSnfscGyMa':{bonus:5,seconds:3600,traits:[],resistanceType:'electricity'},
 'equipment:bDnk4TSzvD5BQmE5':{bonus:5,seconds:3600,traits:[],resistanceType:'fire'},
 'equipment:eSHX07MqMT4SM1zY':{bonus:5,seconds:3600,traits:[],resistanceType:'sonic'},
 'equipment:yG6Za8FaG3hpXUGh':{bonus:10,seconds:3600,traits:[],resistanceType:'acid'},
 'equipment:evdDpgFpiFZt9UyA':{bonus:10,seconds:3600,traits:[],resistanceType:'cold'},
 'equipment:MHoghQhxbvZRyyaB':{bonus:10,seconds:3600,traits:[],resistanceType:'electricity'},
 'equipment:kbjspHV7kwKKULmd':{bonus:10,seconds:3600,traits:[],resistanceType:'sonic'},
 'equipment:vDgDrbSoGuiUIz2R':{bonus:15,seconds:3600,traits:[],resistanceType:'acid'},
 'equipment:VZmUrseCZs9xMaxt':{bonus:15,seconds:3600,traits:[],resistanceType:'cold'},
 'equipment:F8vrGctUqYIEkKOz':{bonus:15,seconds:3600,traits:[],resistanceType:'electricity'},
 'equipment:1OJxRnPs0viJVrZq':{bonus:15,seconds:3600,traits:[],resistanceType:'fire'},
 'equipment:GcllrP56XWEsYQ4j':{bonus:15,seconds:3600,traits:[],resistanceType:'sonic'},
 'equipment:tyt6rFtv32MZ4DT9':{bonus:5,seconds:60,traits:[],landSpeed:true},
 'equipment:AqLxu3ir4UGzdOaz':{bonus:10,seconds:600,traits:[],landSpeed:true},
 'equipment:t4X6GDybqLmt7UkN':{bonus:10,seconds:3600,traits:[],landSpeed:true},
 'equipment:88pGCHV0uKMskTVO':{bonus:1,seconds:600,traits:[],darkvision:true},
 'equipment:Y8115p3cmQJBqk5d':{bonus:1,seconds:3600,traits:[],darkvision:true},
 'equipment:bz8Y8bVUe7QfBk9g':{bonus:1,seconds:86400,traits:[],darkvision:true},
 'equipment:zM9VX3QwM81DzDUA':{bonus:1,seconds:3600,traits:[],willBonus:true,fearBonus:2},
 'equipment:oCuwJ9IUDAuzsUwa':{bonus:2,seconds:3600,traits:[],willBonus:true,fearBonus:3},
 'equipment:sWPkbSlWAEAStBqD':{bonus:3,seconds:3600,traits:[],willBonus:true,fearBonus:4,fearSuccessUpgrade:true},
 'equipment:T4ouD4mVFHA3EHs6':{bonus:1,seconds:300,traits:[],bombCoverReduction:true},
 'equipment:lasqzrPVEHI5MkQd':{bonus:2,seconds:300,traits:[],bombCoverReduction:true},
 'equipment:bQPRKEpnLakJBAAh':{bonus:1,seconds:60,traits:[],targetingRange:30},
 'equipment:zcJgT5RS8p2MEbOB':{bonus:20,seconds:600,traits:[],swimSpeed:20},
 'equipment:V35j3JEJMUbuJZNX':{bonus:2,seconds:60,traits:[],temporaryHp:true},
 'equipment:7D6ENmL3mRfUOMwf':{bonus:5,seconds:60,traits:[],temporaryHp:true},
 'equipment:WnJwPbObxmTNvYJy':{bonus:10,seconds:60,traits:[],temporaryHp:true},
 'equipment:wuVD3kolQaFAEeBK':{bonus:15,seconds:60,traits:[],temporaryHp:true},
 'equipment:EAgWYY1C4mDRfwqo':{bonus:20,seconds:60,traits:[],temporaryHp:true},
 'equipment:7VDf5tQKh01XV6HQ':{bonus:25,seconds:60,traits:[],temporaryHp:true},
 'equipment:zA2UPGE9RYwlLPZJ':{bonus:1,seconds:60,traits:[],fastHealing:true},
 'equipment:RM7WoJYfd2edlNZ8':{bonus:3,seconds:60,traits:[],fastHealing:true},
 'equipment:HIPkTfJLlLu4bWE3':{bonus:5,seconds:60,traits:[],fastHealing:true},
 'equipment:UeUPNFw600HEdDgF':{bonus:10,seconds:60,traits:[],fastHealing:true},
 // Major additionally triggers proximity-based secret checks; not admitted.
 'equipment:7Y2yOr4ltpP2tyuL':{bonus:1,seconds:3600,traits:[],perceptionBonus:true,discoveryBonus:2},
 'equipment:lPcnDlBGz5QwCMYw':{bonus:2,seconds:3600,traits:[],perceptionBonus:true,discoveryBonus:3},
 'equipment:xWCdsGSwLLTeX6tQ':{bonus:3,seconds:3600,traits:[],perceptionBonus:true,discoveryBonus:4},
 // Mistform obscures targeting, but does not by itself allow Hide or Sneak.
 'equipment:GyO89RBVjAKFxsFm':{bonus:1,seconds:18,traits:[],targetingConcealment:true},
 'equipment:Ax8XcBd0rRd1Z7hN':{bonus:1,seconds:60,traits:[],targetingConcealment:true},
 'equipment:04giYigfDL5geu5f':{bonus:1,seconds:300,traits:[],targetingConcealment:true},
 'equipment:HuyWiPnkDZoAVhW9':{bonus:1,seconds:60,traits:[],climbSpeed:15},
 'equipment:L4Db3CncPcZFPzGN':{bonus:2,seconds:600,traits:[],climbSpeed:20},
 'equipment:ETLSXa4Po518z9Qx':{bonus:3,seconds:3600,traits:[],climbSpeed:25},
 'equipment:Eb4dEuV22QVlMumS':{bonus:1,seconds:600,traits:[],swimEqualsLand:true},
 'equipment:OMJgFmy3jut79Iaj':{bonus:1,seconds:3600,traits:[],swimEqualsLand:true},
 'equipment:2Vd9v0TvEXdVyMTP':{bonus:1,seconds:600,traits:[],afflictionSave:true},
 'equipment:CrOj1a997n9tku6x':{bonus:2,seconds:600,traits:[],afflictionSave:true},
 'equipment:F9VX2CR9NaFmbTj4':{bonus:3,seconds:600,traits:[],afflictionSave:true},
 'equipment:gtDdDx9zbpkMoyLV':{bonus:1,seconds:600,traits:[],devilSave:true},
 'equipment:BqxcT008uwb8vWik':{bonus:2,seconds:3600,traits:[],devilSave:true},
 'equipment:mHTOxBHwCnChS12G':{bonus:3,seconds:28800,traits:[],devilSave:true},
};
export function healingDoseEffect(item:ConsumableItem){
 const source=item.equipmentSourceId;
 const def=source&&Object.hasOwn(definitions,source)?definitions[source]:undefined;
 return def?.formula&&item.category==='elixir'&&item.healFormula?.replace(/\s/g,'')===def.formula?def:undefined;
}
export function preventiveDoseEffect(item:ConsumableItem){
 const id=item.equipmentSourceId,def=id&&Object.hasOwn(definitions,id)?definitions[id]:undefined;
 return def&&(!def.energy||!!storedEnergyChoice(item))&&(!def.choice||(id&&temporaryMutagenSkillRules[id]?.phase==='creation'?!!storedMutagenChoice(item):item.mutagenSkillChoice===undefined))&&!def.formula&&item.category===(def.resistanceType||def.swimEqualsLand||def.gecko||def.antivenom?'potion':'elixir')&&item.healFormula===undefined&&!item.infused&&!item.quickAlchemyExpiry?def:undefined;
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
 if((def.drakeheart||def.deadweight||def.energy)&&!clock)return;
 if(def.choice&&(!clock||!choice||choice.sourceId!==item.equipmentSourceId||choice.itemId!==item.id)||!def.choice&&choice)return;
 const energy=def.energy?bindEnergyGrant(item,recipientId):undefined;
 if(def.energy&&!energy)return;
 const result:ConditionInstance={name:'Consumable Effect',sourceId:item.equipmentSourceId,applicationId:def.formula?'activation:healing-dose':'activation:preventive-dose',value:def.bonus,
  ...(clock?{expiresAtSeconds:nowSeconds+def.seconds}:{durationRounds:def.seconds/6,expiresAt:'start',expiresOnId:recipientId}),...(choice?{temporaryMutagenSkill:choice}:{}),...(energy?{mutagenEnergy:energy}:{})};
 return !def.choice||validTemporaryMutagenGrant(result)?result:undefined;
}
function reviewedGrant(c:ConditionInstance){
 if(c.name!=='Consumable Effect'||!c.sourceId||!Object.hasOwn(definitions,c.sourceId))return;
 const def=definitions[c.sourceId];
 if(def.choice&&!validTemporaryMutagenGrant(c)||def.energy&&!validEnergyGrant(c))return;
 if(c.value!==def.bonus||c.applicationId!==(def.formula?'activation:healing-dose':'activation:preventive-dose'))return;
 const absolute=Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
 const rounds=c.expiresAtSeconds===undefined&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=def.seconds/6&&c.expiresAt==='start'&&!!c.expiresOnId;
 if(absolute||rounds&&!def.drakeheart&&!def.deadweight&&!def.energy)return def;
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
 return conditions.flatMap(c=>{const def=reviewedGrant(c);return def?.stoneBody?['piercing','slashing'].map(type=>({type,value:def.bonus})):def?.resistanceType?[{type:def.resistanceType,value:def.bonus}]:[];});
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
 return [...stagedEquipmentModifiers(conditions,'perception'),...sereneSkillModifiers(conditions,'perception'),...conditions.flatMap<NumericModifier>(c=>{const d=reviewedGrant(c);return d?.juggernautHp?[{source:c.sourceId!,type:'untyped' as const,value:-2}]:d?.ommatophoric&&visual?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:d?.perceptionBonus?[{source:c.sourceId!,type:'item' as const,value:discovery?(d.discoveryBonus??d.bonus):d.bonus}]:[];})];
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
  if(d.gecko)return skill==='athletics'&&action==='climb'||skill==='thievery'&&action==='palm-an-object'?[{source:c.sourceId!,type:'item',value:d.bonus}]:[];
  if(d.bendyArm)return skill==='acrobatics'&&['escape','squeeze','tumble-through'].includes(action??'')?[{source:c.sourceId!,type:'item',value:d.bonus}]:['athletics','stealth','thievery'].includes(skill)?[{source:c.sourceId!,type:'untyped',value:-1}]:[];
  if(d.bestial)return skill==='athletics'?[{source:c.sourceId!,type:'item',value:d.bonus}]:['acrobatics','stealth'].includes(skill)?[{source:c.sourceId!,type:'untyped',value:-2}]:[];
  if(d.cognitive)return [...(action==='recall-knowledge'||['arcana','crafting','lore','occultism','society'].includes(skill)?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[]),...(['athletics','acrobatics'].includes(skill)?[{source:c.sourceId!,type:'untyped' as const,value:-2}]:[])];
  return d.climbSpeed&&skill==='athletics'&&action==='climb'||d.quicksilverSpeed&&['acrobatics','stealth','thievery'].includes(skill)?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];})];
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
 return conditions.flatMap(c=>{const d=reviewedGrant(c);return d?.gecko&&save==='reflex'&&action==='disarm'?[{source:c.sourceId!,type:'item' as const,value:d.bonus}]:[];});
}
/** Blood Booster resistance applies only during a proven persistent tick.
 * Ordinary poison/bleed damage and unverified recovery flags get nothing. */
export function timedPersistentDamageResistance(conditions:readonly ConditionInstance[],type:string):number{
 if(!['bleed','poison'].includes(type.trim().toLowerCase()))return 0;
 return Math.max(0,...conditions.map(c=>{const d=reviewedGrant(c);return d?.bloodBooster?d.bonus:0;}));
}

/** A dose grants the same no-run-up Long Jump option as Quick Jump without
 * requiring training or granting the feat. Vertical High Jump remains manual. */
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
