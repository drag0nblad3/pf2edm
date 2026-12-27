import {keepsBleeding} from './attachedYoung';
import {embeddedBleedLocked} from './embeddedInjury';
import {wornPersistentRecoveryDC} from './wornResistanceEquipment';
import {wieldedRecoveryDC} from '../imports/wieldedItems';
import {armorPropertyPersistentRecovery} from './propertyRuneCatalog';
import {submergedWaterFootprint} from '../combat/waterMovement';
import type {GridTile} from '../../../types/pf2e';
import {eidolonBleedRecoveryDC} from './eidolonFeatures';
import type {ConditionInstance,Combatant} from '../../../types/pf2e';
import {reconcileConditionDependencies} from './conditionDependencies';
import {classFeatPersistentRecoveryBonus} from '../combat/classFeatPassives';
import {druidPersistentRecoveryDC} from '../../playerRules';
import {heritagePersistentRecoveryDC} from '../../ancestryHeritageRules';
import {ownsActionSource} from '../exploration/authoredSkillActions';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {timedPersistentDamageResistance} from './timedConsumableEffects';
import {canonicalDamageType} from '../../damagePackets';
import {rollFormula} from '../../pf2eRules';
import {nominalDamageMean} from '../resolution/damageFormula';
import {checkedDie,type DieRoller} from '../resolution/checks';

export const persistentDamageType=(condition:ConditionInstance)=>canonicalDamageType(condition.damageType??'bleed');
const multiplier=(c:ConditionInstance)=>c.persistentMultiplier===undefined?1:c.persistentMultiplier===0.5||c.persistentMultiplier===2?c.persistentMultiplier:undefined;
const scaled=(c:ConditionInstance,amount:number)=>Math.max(0,Math.floor(amount*(multiplier(c)??0)));

/** Persistent damage is a separate condition per damage type, not per
 * attacker or faction. Different types coexist; the stronger same-type
 * effect replaces the weaker, including additive dice formulas. */
export function strongestPersistentConditions(conditions:readonly ConditionInstance[]):ConditionInstance[]{
 const byType=new Map<string,{condition:ConditionInstance;mean:number}>();
 for(const condition of conditions){
  if(condition.name!=='Persistent Damage'||!condition.damageFormula)continue;
  const nominal=nominalDamageMean(condition.damageFormula),scale=multiplier(condition);
  if(nominal===undefined||scale===undefined)continue;
  const mean=nominal*scale;
  const type=persistentDamageType(condition),old=byType.get(type);
  if(!old||mean>old.mean)byType.set(type,{condition,mean});
 }
 return [...byType.values()].map(v=>v.condition);
}
export function removePersistentDamageType(conditions:readonly ConditionInstance[],type:string):ConditionInstance[]{
 const canonical=canonicalDamageType(type);
 return reconcileConditionDependencies(conditions.filter(c=>c.name!=='Persistent Damage'||persistentDamageType(c)!==canonical||embeddedBleedLocked(c)||canonical==='bleed'&&keepsBleeding(conditions)));
}
export function mergePersistentCondition(conditions:readonly ConditionInstance[],incoming:ConditionInstance):ConditionInstance[]{
 if(incoming.name!=='Persistent Damage')throw Error('Expected persistent damage condition');
 if(!incoming.damageFormula||nominalDamageMean(incoming.damageFormula)===undefined||multiplier(incoming)===undefined)return [...conditions];
 const type=persistentDamageType(incoming);
 const related=conditions.filter(c=>c.name==='Persistent Damage'&&persistentDamageType(c)===type);
 const candidates=[...related,{...incoming,damageType:type}];
 const locked=candidates.filter(embeddedBleedLocked);
 const ordinary=strongestPersistentConditions(candidates.filter(c=>!embeddedBleedLocked(c)));
 const survivors=[...locked,...ordinary];
 // Reconcile only after selecting the winner; removing and re-adding the
 // same surviving occurrence must not prematurely expire its dependents.
 return reconcileConditionDependencies([...conditions.filter(c=>c.name!=='Persistent Damage'||persistentDamageType(c)!==type),...survivors]);
}

import {rollPersistentDamage,rollPersistentRecovery} from '../effects/persistentDamage';
import type {ConditionEffect} from '../effects/conditions';

/** Weakness to persistent bleed damage (exsanguinating ammunition). The highest counts. */
const bleedWeakness=(conditions:readonly ConditionInstance[],type:string)=>type==='bleed'?Math.max(0,...conditions.map(c=>c.bleedWeakness??0)):0;
const weakened=(conditions:readonly ConditionInstance[],type:string,amount:number)=>amount>0?amount+bleedWeakness(conditions,type):amount;
/** Snapshot one simultaneous damage event. The selected condition identity
 * travels with the batch until damage (including a defensive prompt) settles. */
export function planPersistentDamageBatch(conditions:readonly ConditionInstance[],roll:DieRoller){
 const selected=strongestPersistentConditions(conditions);
 const effects:ConditionEffect[]=selected.map((c,i)=>({id:String(i),name:'persistent-damage',sourceId:c.sourceId??'unattributed',duration:{kind:'until-removed'},damage:{type:persistentDamageType(c),formula:c.damageFormula!,min:0,max:0}}));
 const ticks=rollPersistentDamage(effects,f=>Math.max(0,rollFormula(f,sides=>checkedDie(roll,sides)).total));
 return ticks.map(t=>({type:t.damageType,rawDamage:weakened(conditions,t.damageType,scaled(selected[Number(t.effectId)],t.amount)),condition:selected[Number(t.effectId)],formula:selected[Number(t.effectId)].damageFormula!}));
}
export function persistentRecoveryDC(actor:Combatant|undefined,type:string,assisted=false){
 return unweakenedRecoveryDC(actor,type,assisted)+(actor&&bleedWeakness(actor.conditions,type)?2:0)+(actor&&type==='bleed'?Math.max(0,...actor.conditions.map(c=>c.bleedRecoveryIncrease??0)):0);
}
function unweakenedRecoveryDC(actor:Combatant|undefined,type:string,assisted:boolean){
 const worn=actor&&wornPersistentRecoveryDC(actor,type,assisted);
 const quenching=actor&&armorPropertyPersistentRecovery(actor.wornArmorPropertyRunes,type,assisted);
 const stifle=actor&&actor.side==='pc'&&type==='fire'&&ownsActionSource(actor,'feats:TZDQM59QbGDLheEM')&&(['nature','survival'] as const).some(k=>(effectiveCombatSkillRank(actor,k)??0)>=2);
 const removed=actor&&strongestPersistentConditions(actor.conditions).some(c=>persistentDamageType(c)===type&&c.persistentRecoveryInteract==='removed'&&c.conditionSpeedPenaltyFt===-5&&c.sourceId&&c.applicationId)?10:15;
 const baseMin=Math.min(removed,
  worn??15,
  quenching?quenching.dc:15,
  eidolonBleedRecoveryDC(actor,type,assisted),
  stifle?(assisted?5:10):15,
  wieldedRecoveryDC(actor,type)??15
 );
 if(worn!==undefined||quenching!==undefined)return baseMin;
 const ordinary=Math.max(1,Math.min(removed,wieldedRecoveryDC(actor,type)??15,eidolonBleedRecoveryDC(actor,type),druidPersistentRecoveryDC(actor,type),actor?heritagePersistentRecoveryDC(actor,type):15,actor&&timedPersistentDamageResistance(actor.conditions,type)>0?10:15,stifle?10:15)-classFeatPersistentRecoveryBonus(actor,type));
 return assisted?Math.min(stifle?5:10,ordinary,eidolonBleedRecoveryDC(actor,type,true)):ordinary;
}
/** True when worn Quenching (True) armor automatically ends assisted persistent acid/fire damage. */
export function quenchingAutomaticAssistedRecovery(actor:Pick<Combatant,'wornArmorPropertyRunes'>|undefined,type:string):boolean{
 return armorPropertyPersistentRecovery(actor?.wornArmorPropertyRunes,type,true)?.automatic===true;
}
/** Recovery belongs to the actual damage settlement, not its preview. Do not
 * remove an unrelated replacement applied while a damage window was pending. */
export function settlePersistentRecovery(actor:Combatant,selected:readonly ConditionInstance[],roll:DieRoller,automaticRecovery:ReadonlySet<string>=new Set()){
 const checks: {type:string;recovery:ReturnType<typeof rollPersistentRecovery>}[]=[];
 let conditions=actor.conditions;
 for(const c of selected){
  const type=persistentDamageType(c);
  const active=strongestPersistentConditions(conditions).find(k=>persistentDamageType(k)===type);
  if(!active||active.damageFormula!==c.damageFormula||active.persistentMultiplier!==c.persistentMultiplier||active.sourceId!==c.sourceId||active.applicationId!==c.applicationId)continue;
  if(embeddedBleedLocked(active)||type==='bleed'&&keepsBleeding(conditions))continue;
  // A source-backed automatic recovery is not a rolled flat check.
  if(automaticRecovery.has(type)){conditions=removePersistentDamageType(conditions,type);continue;}
  const recovery=rollPersistentRecovery(persistentRecoveryDC(actor,type),roll);
  checks.push({type,recovery});
  if(recovery.success)conditions=removePersistentDamageType(conditions,type);
 }
 return {actor:{...actor,conditions},checks};
}

/** Snapshot one end-of-turn tick per type. Damage and recovery each use
 * the supplied die stream; ordinary flat checks have no degree adjustment. */
export function planPersistentDamageTicks(conditions:readonly ConditionInstance[],roll:DieRoller,actor?:Combatant|((type:string)=>number)){
 return strongestPersistentConditions(conditions).map(condition=>{
  const type=persistentDamageType(condition);
  const rawDamage=weakened(conditions,type,scaled(condition,rollFormula(condition.damageFormula!,sides=>checkedDie(roll,sides)).total));
  const recovery=rollPersistentRecovery(typeof actor==='function'?actor(type):persistentRecoveryDC(actor,type),roll);
  return {type,rawDamage,recovery,formula:condition.damageFormula!};
 });
}


/** Complete immersion is appropriate automatic assisted recovery for ordinary
 * persistent fire. Preserve other persistent damage and unrelated conditions. */
export function extinguishSubmergedFire(actor:Combatant,tiles:Map<string,GridTile>|undefined):Combatant{
 if(!tiles||!submergedWaterFootprint(actor,tiles)||!actor.conditions.some(c=>c.name==='Persistent Damage'&&persistentDamageType(c)==='fire'))return actor;
 return {...actor,conditions:removePersistentDamageType(actor.conditions,'fire')};
}
