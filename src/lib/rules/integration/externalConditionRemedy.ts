import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import {externalRemedy} from './externalRemedyDefinitions';
import {reduceLiveCondition,hasCondition} from '../combat/conditionState';
import {settleRetch} from './conditionRecoveryActions';
import {settleCombatConditionList} from './combatConditionGrants';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
/** Generic externally applied remedy contract. The enclosing paid
 * consumable transaction owns Manipulate, physical stock, target geometry,
 * random draws and replay. This leaf owns only recipient recovery. */
export function externalRemedyIssue(item:ConsumableItem,origin:Combatant,target:Combatant,now:number|undefined):string|undefined{
 const r=externalRemedy(item);
 if(!r)return 'Unsupported external remedy';
 if(r.target==='self'&&origin.id!==target.id)return 'This remedy is self-only';
 if(r.requireCondition&&!hasCondition(target,r.condition))return 'Recipient must have the affected condition';
 if(target.conditions.some(c=>c.name===r.condition&&c.afflictionGrant||r.condition==='Sickened'&&c.name==='Evil Eye'))return 'Recovery requires the original condition source authority';
 const seconds=r.kind==='recovery-save'?r.seconds:r.immunitySeconds;
 if(seconds!==undefined&&(!Number.isSafeInteger(now)||now!<0||!Number.isSafeInteger(now!+seconds)))return 'External remedy requires trusted elapsed time';
 if(r.kind==='reduce'&&r.immunitySeconds&&temporaryImmunityActivity(target.sourceScopedEffects??[],{sourceId:item.equipmentSourceId!,scope:'all-casters'},target.id,origin.id,{nowSeconds:now})!==false)return 'Recipient is temporarily immune to this remedy';
 if(r.kind==='recovery-save'&&!settleRetch(target,20))return 'Recovery requires the original Sickened save DC';
}
export function settleExternalRemedy(item:ConsumableItem,origin:Combatant,target:Combatant,now:number|undefined,natural?:number):Combatant{
 const issue=externalRemedyIssue(item,origin,target,now);if(issue)throw Error(issue);
 const r=externalRemedy(item)!;
 if(r.kind==='reduce'){
  if(natural!==undefined)throw Error('Unexpected remedy roll');
  const next=settleCombatConditionList(target,reduceLiveCondition(target.conditions,r.condition,r.amount));
  if(!r.immunitySeconds)return next;
  return {...next,sourceScopedEffects:grantTemporaryImmunity(next.sourceScopedEffects??[],{sourceId:item.equipmentSourceId!,scope:'all-casters'},target.id,origin.id,{kind:'elapsed',expiresAtSeconds:now!+r.immunitySeconds},{nowSeconds:now})};
 }
 if(natural===undefined)throw Error('Missing recovery save');
 const grant={name:'Consumable Effect' as const,sourceId:item.equipmentSourceId!,applicationId:'activation:external-recovery',value:r.bonus,expiresAtSeconds:now!+r.seconds};
 const active={...target,conditions:[...target.conditions.filter(c=>c.sourceId!==grant.sourceId||c.applicationId!==grant.applicationId),grant]};
 const result=settleRetch(active,natural);
 if(!result)throw Error('Unavailable recovery save');
 return settleCombatConditionList(active,result.conditions);
}
