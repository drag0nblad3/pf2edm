import type {Combatant,ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {itemEntries} from '../imports/compiledEntries';
import type {NumericModifier} from '../resolution/modifiers';
type Remedy={condition:'Frightened'|'Sickened';target:'self'|'ally';requireCondition:boolean} & ({kind:'reduce';amount:number;immunitySeconds?:number}|{kind:'recovery-save';bonus:number;seconds:number});
const count=(n:unknown):n is number=>Number.isSafeInteger(n)&&Number(n)>0;
/** A salve or salts that ease one condition, as the compiled entry states it. */
const remedies=new Map<string,Remedy>(itemEntries.flatMap((entry):[string,Remedy][]=>{
 const effect=entry.actions[0]?.effects[0];
 if(effect?.type!=='item.treatment')return [];
 const {condition,target,needsCondition,reduce,immunitySeconds,immediateSave,itemBonus,seconds}=effect.data;
 if(entry.actions[0].effects.length===1&&(condition==='Frightened'||condition==='Sickened')&&(target==='self'||target==='self-or-creature-in-reach')){
  const base={condition,target:target==='self'?'self':'ally',requireCondition:needsCondition===true} as const;
  if(count(reduce)&&immediateSave===undefined&&(immunitySeconds===undefined||count(immunitySeconds)))return [[entry.sourceId,{...base,kind:'reduce',amount:reduce,...(immunitySeconds===undefined?{}:{immunitySeconds})}]];
  if(condition==='Sickened'&&immediateSave==='fortitude'&&reduce===undefined&&count(itemBonus)&&count(seconds))return [[entry.sourceId,{...base,kind:'recovery-save',bonus:itemBonus,seconds}]];
 }
 throw Error('Unsupported compiled treatment: '+entry.sourceId);
}));
export const externalRemedySource=(id:string|undefined)=>id&&lookupEquipment(id)?remedies.get(id):undefined;
export function externalRemedy(item:ConsumableItem|undefined){
 const r=externalRemedySource(item?.equipmentSourceId);
 return r&&item&&item.category==='other'&&lookupEquipment(item.equipmentSourceId!)?.n===item.name&&!item.infused&&!item.quickAlchemyExpiry&&!item.healFormula?r:undefined;
}
export function externalRecoveryGrant(c:ConditionInstance){
 const r=externalRemedySource(c.sourceId);
 return r?.kind==='recovery-save'&&c.name==='Consumable Effect'&&c.applicationId==='activation:external-recovery'&&c.value===r.bonus&&
  Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined?r:undefined;
}
export function recoveryTreatmentModifiers(actor:Pick<Combatant,'conditions'>,condition:'Sickened'):NumericModifier[]{
 return actor.conditions.flatMap(c=>{const r=externalRecoveryGrant(c);return r?.condition===condition?[{source:c.sourceId!,type:'item' as const,value:r.bonus}]:[];});
}

/** Elapsed immunity is carried by the existing persistent condition list so
 * it survives expedition/encounter transitions as well as checkpoint reloads. */
export function externalRemedyImmunity(c:ConditionInstance){
 const r=externalRemedySource(c.sourceId);
 return r?.kind==='reduce'&&r.immunitySeconds&&c.name==='Consumable Effect'&&c.applicationId==='activation:external-immunity'&&c.value===1&&
  Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined?r:undefined;
}
