import type {Combatant,ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {counteract,validCounteractTarget,type CounteractTarget} from '../effects/counteract';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {settleCombatConditionList} from './combatConditionGrants';

const rows:Readonly<Record<string,{rank:number;modifier:number}>>={
 'equipment:yE7PPagK0wsHMA8l':{rank:1,modifier:6},
 'equipment:1TWHN8RbimPVXM0U':{rank:2,modifier:8},
 'equipment:tslVf3qtQE7V1YvG':{rank:4,modifier:14},
 'equipment:62HxCEDwhlZaeR0Q':{rank:6,modifier:19},
 'equipment:YIgIF1845n5UBFnE':{rank:9,modifier:28},
};
export function conditionCounteractDoseSource(id:string|undefined){
 if(!id||!Object.hasOwn(rows,id))return;
 const row=rows[id],source=lookupEquipment(id);
 if(!source||source.type!=='consumable'||source.license!=='ORC'||!source.t.includes('elixir')||
  !['other','elixir'].includes(source.category??'')||source.usage!=='held-in-one-hand'||
  (source.stats.uses as {max?:number}|undefined)?.max!==1||
  !source.d.includes('each effect that\'s inflicting')||!source.d.includes('Item.Clumsy]')||!source.d.includes('Item.Enfeebled]')||
  !source.d.includes('1d20+'+row.modifier+' #Counteract'))return;
 return {...row,conditions:['Clumsy','Enfeebled'] as const};
}
export function conditionCounteractDose(item:ConsumableItem|undefined){
 const row=conditionCounteractDoseSource(item?.equipmentSourceId),source=item?.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 return row&&item&&source&&item.name===source.n&&item.category===source.category&&!item.infused&&!item.quickAlchemyExpiry&&!item.healFormula?row:undefined;
}
type Group={sourceId:string;applicationId:string;target:CounteractTarget};
type Plan={groups:Group[];issue?:undefined}|{issue:string;groups?:undefined};
const sameGroup=(c:ConditionInstance,g:Group)=>c.sourceId===g.sourceId&&c.applicationId===g.applicationId;
// Only condition-list-owned groups are admitted. Never fabricate a source DC
// or remove a whole compiled, affliction, polymorph or resource effect.
const ordinary=new Set(['Clumsy','Enfeebled','Frightened','Sickened','Stupefied','Stunned','Dazzled','Blinded','Deafened','Slowed','Off-Guard','Fatigued','Immobilized','Fleeing','Confused']);
export function planConditionCounteractDose(item:ConsumableItem,recipient:Combatant):Plan{
 const row=conditionCounteractDose(item);
 if(!row)return {issue:'Unbound counteract dose'};
 if(recipient.compiledEffects?.groups.length||recipient.conditions.some(c=>c.sizeChange||c.affliction||c.afflictionGrant))return {issue:'Counteract requires ordinary condition-list effect ownership'};
 const groups:Group[]=[];
 for(const condition of recipient.conditions){
  if(!row.conditions.some(name=>name===condition.name)||(condition.value??1)<=0)continue;
  const {sourceId,applicationId,counteractTarget}=condition;
  if(!sourceId||!applicationId||!validCounteractTarget(counteractTarget))return {issue:'Counteract requires the original effect identity, rank and DC'};
  const group={sourceId,applicationId,target:counteractTarget};
  const prior=groups.find(g=>sameGroup(condition,g));
  if(prior){if(JSON.stringify(prior.target)!==JSON.stringify(group.target))return {issue:'Conflicting original counteract authority'};continue;}
  const members=recipient.conditions.filter(c=>sameGroup(c,group));
  if(members.some(c=>!ordinary.has(c.name)||c.sustainClock||c.conditionFloor||c.expiresWhileCondition||c.expiresWithCondition||c.conditionValueMode||c.holdModifiers||c.sizeChange||c.counteractTarget&&JSON.stringify(c.counteractTarget)!==JSON.stringify(group.target)))return {issue:'Counteract group has unsupported effect ownership'};
  groups.push(group);
 }
 return {groups};
}
export function settleConditionCounteractDose(item:ConsumableItem,recipient:Combatant,dice:readonly number[]):Combatant{
 const plan=planConditionCounteractDose(item,recipient),row=conditionCounteractDose(item);
 if(!row||!plan.groups||dice.length!==plan.groups.length)throw Error(plan.issue??'Invalid counteract dose dice');
 const removed=plan.groups.filter((g,i)=>{
  const natural=dice[i];
  if(!Number.isSafeInteger(natural)||natural<1||natural>20)throw Error('Invalid counteract die');
  return counteract(row.rank,g.target,evaluateDegreeOfSuccess(natural,natural+row.modifier,g.target.dc)).counteracted;
 });
 return settleCombatConditionList(recipient,recipient.conditions.filter(c=>!removed.some(g=>sameGroup(c,g))));
}
