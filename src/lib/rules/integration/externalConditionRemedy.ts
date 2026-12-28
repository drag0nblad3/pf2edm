import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import {externalRemedy,externalRemedyImmunity} from './externalRemedyDefinitions';
import {reduceLiveCondition,hasCondition} from '../combat/conditionState';
import {settleRetch} from './conditionRecoveryActions';
import {settleCombatConditionList} from './combatConditionGrants';
import {scopedEffectId,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
function immunityEffects(target:Combatant):SourceScopedEffect[]{
 return target.conditions.flatMap(c=>{
  if(!externalRemedyImmunity(c))return [];
  const scope={ownerId:target.id,targetId:target.id,sourceId:c.sourceId!,option:'temporary-immunity:all-casters'};
  return [{...scope,id:scopedEffectId(scope),duration:{kind:'elapsed' as const,expiresAtSeconds:c.expiresAtSeconds!}}];
 });
}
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
 if(r.kind==='reduce'&&r.immunitySeconds&&temporaryImmunityActivity(immunityEffects(target),{sourceId:item.equipmentSourceId!,scope:'all-casters'},target.id,origin.id,{nowSeconds:now})!==false)return 'Recipient is temporarily immune to this remedy';
 if(r.kind==='recovery-save'&&!settleRetch(target,20))return 'Recovery requires the original Sickened save DC';
}
export function settleExternalRemedy(item:ConsumableItem,origin:Combatant,target:Combatant,now:number|undefined,natural?:number):Combatant{
 const issue=externalRemedyIssue(item,origin,target,now);if(issue)throw Error(issue);
 const r=externalRemedy(item)!;
 if(r.kind==='reduce'){
  if(natural!==undefined)throw Error('Unexpected remedy roll');
  const next=settleCombatConditionList(target,reduceLiveCondition(target.conditions,r.condition,r.amount,target));
  if(!r.immunitySeconds)return next;
  const binding={sourceId:item.equipmentSourceId!,scope:'all-casters' as const};
  const granted=grantTemporaryImmunity(immunityEffects(next),binding,target.id,origin.id,{kind:'elapsed',expiresAtSeconds:now!+r.immunitySeconds},{nowSeconds:now});
  const row=granted.find(e=>e.sourceId===binding.sourceId);
  if(row?.duration.kind!=='elapsed')throw Error('External immunity lifetime unavailable');
  return {...next,conditions:[...next.conditions.filter(c=>c.sourceId!==binding.sourceId||c.applicationId!=='activation:external-immunity'),
   {name:'Consumable Effect',sourceId:binding.sourceId,applicationId:'activation:external-immunity',value:1,expiresAtSeconds:row.duration.expiresAtSeconds}]};
 }
 if(natural===undefined)throw Error('Missing recovery save');
 const grant={name:'Consumable Effect' as const,sourceId:item.equipmentSourceId!,applicationId:'activation:external-recovery',value:r.bonus,expiresAtSeconds:now!+r.seconds};
 const active={...target,conditions:[...target.conditions.filter(c=>c.sourceId!==grant.sourceId||c.applicationId!==grant.applicationId),grant]};
 const result=settleRetch(active,natural);
 if(!result)throw Error('Unavailable recovery save');
 return settleCombatConditionList(active,result.conditions);
}
