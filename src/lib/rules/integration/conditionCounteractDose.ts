import type {Combatant,ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {itemEntries} from '../imports/compiledEntries';
import {counteract,validCounteractTarget,type CounteractTarget} from '../effects/counteract';
import {normalizeTraits} from '../traits/traitRegistry';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {settleCombatConditionList} from './combatConditionGrants';
import {ownsAlchemistConcoctionFeat} from '../imports/reviewedClassFeatOwnership';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {escapeChoices} from './conditionRecoveryActions';
import {heldStatisticCandidates} from './monsterGrab';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {levelBasedDC} from '../resolution/levelBasedDC';

export const ITEM_COUNTERACT='item.counteract';
/** The drinks whose own entry counteracts what ails the drinker. */
const rows:Readonly<Record<string,DoseRow>>=Object.fromEntries(itemEntries.flatMap(entry=>{
 const effect=entry.actions.find(a=>a.automation==='automated')?.effects.find(e=>e.type===ITEM_COUNTERACT);
 if(!effect)return [];
 const {rank,modifier,conditions,effectTraits}=effect.data;
 return [[entry.sourceId,{rank:Number(rank),modifier:Number(modifier),conditions:conditions as string[],...(effectTraits?{effectTraits:effectTraits as string[]}:{})}]];
}));
export function conditionCounteractDoseSource(id:string|undefined):DoseRow|undefined{
 return id&&Object.hasOwn(rows,id)&&lookupEquipment(id)?rows[id]:undefined;
}
/** Invigorating Elixir (PC2 alchemist L4 additive, feats:AhrF360kZt0QJIub):
 * a healing elixir made with it counteracts one effect imposing a condition of
 * the imbiber's choice, at half the creator's level (rounded up) with class
 * DC - 10, and can be drunk while sickened. The creator must be present. */
export const INVIGORATING_ELIXIR='feats:AhrF360kZt0QJIub';
const INVIGORATING_CONDITIONS=['Clumsy','Enfeebled','Sickened','Stupefied'] as const;
export function invigoratingElixir(item:ConsumableItem|undefined):boolean{
 const source=item?.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
 return item?.additive===INVIGORATING_ELIXIR&&item.category==='elixir'&&item.infused===true&&!!source&&source.n===item.name&&['alchemical','elixir','healing'].every(t=>source.t.includes(t))&&!!item.healFormula&&!!item.alchemicalCreatorId;
}
export type DoseRow={rank:number;modifier:number;conditions:readonly string[];effectTraits?:readonly string[];chosen?:true;excludedTraits?:readonly string[]};
const INVIGORATING_IMMUNITY=INVIGORATING_ELIXIR+':immune';
export function invigoratingImmune(recipient:Combatant,nowSeconds?:number):boolean{
 const entry=exclusiveScopedEffect(recipient.sourceScopedEffects??[],recipient.id,INVIGORATING_IMMUNITY);
 return !!entry&&(entry.duration.kind!=='elapsed'||nowSeconds===undefined||nowSeconds<entry.duration.expiresAtSeconds);
}
function markInvigoratingImmunity(recipient:Combatant,nowSeconds:number):Combatant{
 return {...recipient,sourceScopedEffects:replaceExclusiveScopedEffect(recipient.sourceScopedEffects??[],recipient.id,INVIGORATING_IMMUNITY,{targetId:recipient.id,option:'immune',duration:{kind:'elapsed',expiresAtSeconds:nowSeconds+600}})};
}
export function conditionCounteractDose(item:ConsumableItem|undefined,state?:readonly Combatant[]):DoseRow|undefined{
 if(invigoratingElixir(item)){
  const owners=state?.filter(c=>c.side==='pc'&&c.sourceCharacterId===item!.alchemicalCreatorId&&!c.masterCombatantId)??[];
  const creator=owners.length===1?owners[0]:undefined;
  if(!creator||!ownsAlchemistConcoctionFeat(creator,{source:INVIGORATING_ELIXIR,name:'Invigorating Elixir',className:'alchemist',level:4})||!Number.isSafeInteger(creator.classDC))return;
  return {rank:Math.ceil(creator.level/2),modifier:creator.classDC!-10,conditions:INVIGORATING_CONDITIONS,chosen:true,excludedTraits:['curse','disease']};
 }
 const row=conditionCounteractDoseSource(item?.equipmentSourceId),source=item?.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 return row&&item&&source&&item.name===source.n&&item.category===source.category&&!item.infused&&!item.quickAlchemyExpiry&&!item.healFormula?row:undefined;
}
/** Conditions the imbiber may choose for a choice-based dose (with an eligible effect). */
export function counteractDoseChoices(item:ConsumableItem,recipient:Combatant,state:readonly Combatant[],nowSeconds?:number):string[]{
 const row=conditionCounteractDose(item,state);
 if(!row?.chosen||invigoratingImmune(recipient,nowSeconds))return [];
 return row.conditions.flatMap(name=>{
  const plan=planConditionCounteractDose(item,recipient,state,name,nowSeconds);
  if(plan.groups?.length)return [name];
  const keys=[...new Set(recipient.conditions.filter(c=>c.name===name&&c.sourceId).map(c=>JSON.stringify([name,c.sourceId,c.applicationId??null])))];
  return keys.filter(key=>(planConditionCounteractDose(item,recipient,state,key,nowSeconds).groups?.length??0)>0);
 });
}
type CounteractChoice=[string,string,string|null];
function exactCounteractChoice(value:string|undefined):CounteractChoice|undefined{
 if(!value?.startsWith('['))return;
 try{const v=JSON.parse(value);if(Array.isArray(v)&&v.length===3&&typeof v[0]==='string'&&typeof v[1]==='string'&&v[1]&&(v[2]===null||typeof v[2]==='string')&&JSON.stringify(v)===value)return v as CounteractChoice;}catch{}
}
export function counteractDoseChoiceLabel(choice:string,state:readonly Combatant[]):string{
 const v=exactCounteractChoice(choice);
 return v?v[0]+' — '+(state.find(c=>c.id===v[1])?.name??v[1])+(v[2]?' ('+v[2]+')':''):choice;
}
type Group={sourceId:string;applicationId?:string;target:CounteractTarget;name?:string};
type Plan={groups:Group[];issue?:undefined}|{issue:string;groups?:undefined};
const HOLDS=['Grabbed','Restrained'];
// An unattributed group (no application id) is one condition name from one source.
const sameGroup=(c:ConditionInstance,g:Group)=>c.sourceId===g.sourceId&&(g.name?!c.applicationId&&c.name===g.name:c.applicationId===g.applicationId);
/** The counteract origin of a creature's effect that recorded none (a Strike
 * rider, a maneuver, a hold). Counteracting rules: an effect from a creature
 * whose level is unclear uses the creature's level, and an effect with no
 * listed DC uses the level-based DC. A hold's listed DC is its Escape DC. */
function creatureEffectTarget(condition:ConditionInstance,recipient:Combatant,state:readonly Combatant[]|undefined):CounteractTarget|undefined{
 if(!state||condition.counteractTarget||condition.environmentalRestraint||condition.internalContainment||condition.sustainSourceKind||condition.applicationId?.startsWith('legacy:spell:'))return;
 const source=state.find(c=>c.id===condition.sourceId&&c.id!==recipient.id);
 if(!source||!Number.isSafeInteger(source.level))return;
 if(HOLDS.includes(condition.name)&&!condition.applicationId){
  if(source.defeated)return;
  const choice=escapeChoices(recipient,state,holder=>10+resolveCombatSkillCheck(holder,'athletics',heldStatisticCandidates(holder,recipient,'escape-dc')).total).find(o=>o.condition===condition);
  return choice?{kind:'nonspell',level:source.level,dc:choice.dc}:undefined;
 }
 return {kind:'nonspell',level:source.level,dc:levelBasedDC(source.level)};
}
// Only condition-list-owned groups are admitted. Never fabricate a source DC
// or remove a whole compiled, affliction, polymorph or resource effect.
const ordinary=new Set(['Clumsy','Enfeebled','Frightened','Sickened','Stupefied','Stunned','Dazzled','Blinded','Deafened','Slowed','Off-Guard','Fatigued','Immobilized','Fleeing','Confused','Fascinated','Grabbed','Paralyzed','Drained','Doomed']);
function matchesDoseTarget(condition:ConditionInstance,row:DoseRow):boolean{
 if(row.excludedTraits&&(condition.affliction||condition.afflictionGrant||condition.conditionFloor||[...(condition.effectTraits??[]),...(condition.effectSave?.traits??[])].some(t=>row.excludedTraits!.includes(t.toLowerCase()))))return false;
 if((condition.value??1)<=0)return false;
 if(row.conditions.some(name=>name===condition.name))return true;
 if(row.effectTraits?.length&&condition.effectTraits?.length){
  const normalized=normalizeTraits(condition.effectTraits,'effect');
  if(!normalized.conflicts.length&&normalized.active.some(t=>row.effectTraits!.includes(t.id)))return true;
 }
 return false;
}
export function planConditionCounteractDose(item:ConsumableItem,recipient:Combatant,state?:readonly Combatant[],chosen?:string,nowSeconds?:number):Plan{
 const base=conditionCounteractDose(item,state);
 if(invigoratingElixir(item)&&invigoratingImmune(recipient,nowSeconds))return chosen===undefined?{groups:[]}:{issue:'Recipient is temporarily immune to this additive'};
 return base?planConditionCounteract(base,recipient,chosen,state):{issue:'Unbound counteract dose'};
}
/** One shared counteract-a-condition plan: elixirs, Invigorating Elixir and Mercy. */
export function planConditionCounteract(base:DoseRow,recipient:Combatant,chosen?:string,state?:readonly Combatant[]):Plan{
 const selected=base.excludedTraits?exactCounteractChoice(chosen):undefined,conditionName=selected?.[0]??chosen;
 if(conditionName!==undefined&&(!base.chosen||!base.conditions.includes(conditionName)))return {issue:'Invalid condition choice'};
 const row=base.chosen?{...base,conditions:conditionName===undefined?[]:[conditionName]}:base;
 if(recipient.conditions.some(c=>c.sizeChange||!base.excludedTraits&&(c.affliction||c.afflictionGrant)))return {issue:'Counteract requires ordinary condition-list effect ownership'};
 const groups:Group[]=[];
 for(const condition of recipient.conditions){
  if(!matchesDoseTarget(condition,row)||selected&&(condition.sourceId!==selected[1]||(condition.applicationId??null)!==selected[2]))continue;
  const {sourceId,applicationId}=condition,counteractTarget=condition.counteractTarget??creatureEffectTarget(condition,recipient,state);
  if(!sourceId||!validCounteractTarget(counteractTarget))return {issue:'Counteract requires the original effect identity, rank and DC'};
  const group:Group=applicationId?{sourceId,applicationId,target:counteractTarget}:{sourceId,target:counteractTarget,name:condition.name};
  const prior=groups.find(g=>sameGroup(condition,g));
  if(prior){if(JSON.stringify(prior.target)!==JSON.stringify(group.target))return {issue:'Conflicting original counteract authority'};continue;}
  // A compiled effect from the same source owns more than the condition list; never split it.
  if(recipient.compiledEffects?.groups.some(g=>g.sourceId===sourceId))return {issue:'Counteract requires ordinary condition-list effect ownership'};
  const members=recipient.conditions.filter(c=>sameGroup(c,group));
  if(row.excludedTraits&&members.some(c=>c.affliction||c.afflictionGrant||c.conditionFloor||[...(c.effectTraits??[]),...(c.effectSave?.traits??[])].some(t=>row.excludedTraits!.includes(t.toLowerCase()))))continue;
  if(members.some(c=>!ordinary.has(c.name)&&!HOLDS.includes(c.name)||c.sustainClock||c.conditionFloor||c.expiresWhileCondition||c.expiresWithCondition||c.conditionValueMode||c.holdModifiers||c.sizeChange||c.counteractTarget&&JSON.stringify(c.counteractTarget)!==JSON.stringify(group.target)))return {issue:'Counteract group has unsupported effect ownership'};
  groups.push(group);
 }
 // A choice-based dose counteracts one effect; several effects imposing the chosen condition stay unresolved.
 if(base.chosen&&groups.length>1)return {issue:'Several effects impose that condition'};
 if(selected&&!groups.length)return {issue:'Selected effect is unavailable'};
 return {groups};
}
export function settleConditionCounteractDose(item:ConsumableItem,recipient:Combatant,dice:readonly number[],state?:readonly Combatant[],chosen?:string,nowSeconds?:number):Combatant{
 const row=conditionCounteractDose(item,state);
 if(!row)throw Error('Unbound counteract dose');
 if(invigoratingElixir(item)){
  if(invigoratingImmune(recipient,nowSeconds)){if(chosen!==undefined||dice.length)throw Error('Recipient is temporarily immune');return recipient;}
  if(!Number.isSafeInteger(nowSeconds)||nowSeconds!<0)throw Error('Invigorating Elixir requires the elapsed immunity clock');
  return markInvigoratingImmunity(settleConditionCounteract(row,recipient,dice,chosen,state),nowSeconds!);
 }
 return settleConditionCounteract(row,recipient,dice,chosen,state);
}
/** `suppressorId`: whoever's next turn ends the suppression of an effect that was 2 ranks too strong. */
export function settleConditionCounteract(row:DoseRow,recipient:Combatant,dice:readonly number[],chosen?:string,state?:readonly Combatant[],suppressorId?:string):Combatant{
 const plan=planConditionCounteract(row,recipient,chosen,state);
 if(!plan.groups||dice.length!==plan.groups.length)throw Error(plan.issue??'Invalid counteract dose dice');
 const suppressed:Group[]=[];
 const removed=plan.groups.filter((g,i)=>{
  const natural=dice[i];
  if(!Number.isSafeInteger(natural)||natural<1||natural>20)throw Error('Invalid counteract die');
  const result=counteract(row.rank,g.target,evaluateDegreeOfSuccess(natural,natural+row.modifier,g.target.dc));
  if(suppressorId&&!result.counteracted&&result.maxRank!==null&&result.targetRank-2<=result.maxRank)suppressed.push(g);
  return result.counteracted;
 });
 const held=recipient.conditions.filter(c=>suppressed.some(g=>sameGroup(c,g)));
 return settleCombatConditionList(recipient,[...recipient.conditions.filter(c=>!held.includes(c)&&!removed.some(g=>sameGroup(c,g))),
  ...(held.length?[{name:'Suppressed Effect' as const,suppressed:held,note:held.map(c=>c.name).join(', '),sourceId:suppressorId!,durationRounds:1,expiresOnId:suppressorId!,expiresAt:'start' as const}]:[])]);
}
