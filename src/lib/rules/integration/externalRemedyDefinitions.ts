import type {Combatant,ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import type {NumericModifier} from '../resolution/modifiers';
type Remedy={condition:'Frightened'|'Sickened';target:'self'|'ally';requireCondition:boolean;evidence:string} & ({kind:'reduce';amount:1;immunitySeconds?:number}|{kind:'recovery-save';bonus:number;seconds:number});
const rows:Readonly<Record<string,Remedy>>={
 'equipment:TaC5Eln00j3PMyiu':{kind:'reduce',condition:'Frightened',amount:1,target:'ally',requireCondition:false,immunitySeconds:3600,evidence:'reduces the value of its frightened condition by 1 and becomes temporarily immune to any serene smelling salts for 1 hour.'},
 'equipment:KlI5oBAsPCL5OyH5':{kind:'reduce',condition:'Sickened',amount:1,target:'self',requireCondition:true,evidence:'Sickened] value by 1.'},
 'equipment:cHKqK8g9dS3GJ58F':{kind:'recovery-save',condition:'Sickened',target:'ally',requireCondition:true,bonus:2,seconds:3600,evidence:'+2 item bonus to that save and to all saving throws to reduce the sickened condition for 1 hour.'},
 'equipment:HNacrCOSJKJ6zn5t':{kind:'recovery-save',condition:'Sickened',target:'ally',requireCondition:true,bonus:3,seconds:3600,evidence:'+3 item bonus to that save and to all saving throws to reduce the sickened condition for 1 hour.'},
 'equipment:Qcla3yTa1MzcpMjb':{kind:'recovery-save',condition:'Sickened',target:'ally',requireCondition:true,bonus:4,seconds:3600,evidence:'+4 item bonus to that save and to all saving throws to reduce the sickened condition for 1 hour.'},
};
export function externalRemedySource(id:string|undefined){
 if(!id||!Object.hasOwn(rows,id))return;
 const source=lookupEquipment(id),row=rows[id];
 return source?.type==='consumable'&&source.category==='other'&&source.usage==='held-in-one-hand'&&source.t.includes('consumable')&&
  (source.stats.uses as {max?:unknown}|undefined)?.max===1&&/^Activate 1 (?:\(manipulate\)|Interact)\n/.test(source.d)&&source.d.includes(row.evidence)?row:undefined;
}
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
