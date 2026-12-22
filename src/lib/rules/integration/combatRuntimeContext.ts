import {nativeActionSlug, projectNativeRollOptions, type NativeRollSnapshot} from '../core/nativeRollOptions';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import type { Combatant, SkillKey, WeaponAttack } from '../../../types/pf2e';
import type { Json, RuleContext, RuleRollScope, TraitDomain, TraitRef, TraitSets } from '../core/contracts';
import type { RuntimeContext, RuntimeActorFacts } from '../core/runtimeOwnership';
import { combatConditionOptions } from './combatConditionProjection';
import { creatureDistanceFt, tileKey } from '../combat/gridGeometry';
import { getClassWeaponRank } from '../../pf2eClassProgression';
import { classSourceFacts } from '../../characterSourceFacts';
import type { GridTile } from '../../../types/pf2e';
import { normalizeTraits } from '../traits/traitRegistry';
import { toCoreTraitRefs } from '../traits/coreProjection';
import { weaponTurnId } from './weaponHistory';
import { nativeRollSelectors, nativeIdentityDomains, type NativeSelectorDomains } from '../core/runtimeSelectors';

/** A narrow adapter for a trusted transaction, never ActionRequest. Choices,
 * arbitrary user options, action aliases and source-specific facts are not
 * accepted here. The actual roll subject may differ from the root actor. */
export type CombatContextInput = {
  readonly action: Pick<RuleContext,'actorId'|'targetIds'|'source'|'actionId'|'parentActionId'|'instance'>;
  readonly roll: RuleRollScope;
  readonly actionTraits?: readonly TraitRef[];
  readonly effectTraits?: readonly TraitRef[];
  readonly weaponId?: string;
  readonly spellRank?: number;
  readonly geometry?: Pick<NativeRollSnapshot,'terrain'|'coverBonus'|'flanking'|'flanked'|'offGuard'|'targetOffGuard'>;
  readonly proficiency?: number;
  /** Exact initiative snapshot supplied by the native transaction owner. */
  readonly turn?: {readonly ownerId:string;readonly round:number};
};
// A condition scoped to one opponent cannot be projected without that observer.
export function observedConditions(actor:Combatant,observerId?:string) {
  if(!Array.isArray(actor.conditions)||(!observerId&&actor.conditions.some(c=>c.vsId!==undefined)))return;
  return combatConditionOptions(actor,observerId);
}

export function combatRollFacts(actor:Combatant) {
  const facts:Record<string,number>={};
  const mods=actor.side==='pc'?actor.playerAttributes:actor.enemyAttributes;
  for(const key of ['str','dex','con','int','wis','cha'] as const){
    const mod=mods?.[key];
    if(typeof mod==='number'&&Number.isSafeInteger(mod))facts['self:ability:'+key+':mod']=mod;
  }
  if(Number.isSafeInteger(actor.level)&&actor.level>=-1)facts['self:level']=actor.level;
  return facts;
}

export function weaponRollTraits(weapon:WeaponAttack) {
  if(!Array.isArray(weapon.traits)||!weapon.traits.every(t=>typeof t==='string'))return;
  const normalized=normalizeTraits(weapon.traits,'weapon');
  if(!normalized.conflicts.length&&normalized.inputs.every(t=>t.status==='recognized'))return toCoreTraitRefs(normalized);
}

/** Native statistic queries and compiled checks share participant orientation.
 * Never use a character's highest attack rank for a different weapon. */
export function combatRollSnapshot(subject:Combatant,opponent?:Combatant|null,weapon?:WeaponAttack,
  tiles?:ReadonlyMap<string,GridTile>):NativeRollSnapshot {
  const category=weapon?.weaponCategory;
  const name=subject.className?.trim().toLowerCase();
  const proficiency=weapon?.group&&category&&name&&subject.side==='pc'&&classSourceFacts(name)&&
    Number.isSafeInteger(subject.level)&&subject.level>0&&['simple','martial','advanced','unarmed'].includes(category)
    ? getClassWeaponRank(name,subject.level,category,weapon.group,subject.playerFighterWeaponGroup,subject.playerSubclass)
    : undefined;
  return {
    selfTraits:subject.traits,targetTraits:opponent?.traits,
    selfConditions:observedConditions(subject,opponent?.id),
    targetConditions:opponent?observedConditions(opponent,subject.id):undefined,
    armorCategory:subject.wornArmorCategory,weaponGroup:weapon?.group,weaponCategory:category,proficiency,
    terrain:tiles?.get(tileKey(subject.x,subject.y))?.terrain?.replaceAll('_','-'),
  };
}

const literal = /^[a-z][a-z0-9-]*$/;
const validTraits = (traits:readonly TraitRef[]) => traits.every(t=>literal.test(t.id)&&(t.parameter===undefined||typeof t.parameter==='string'||typeof t.parameter==='number'&&Number.isFinite(t.parameter)));
export type CombatContextResult={readonly ok:true;readonly scope:RuntimeContext;readonly domains:NativeSelectorDomains}|{readonly ok:false;readonly reason:string};
export function bindCombatRuntimeContext(state:readonly Combatant[],input:CombatContextInput):CombatContextResult {
  const fail=(reason:string):CombatContextResult=>({ok:false,reason});
  const {action,roll}=input;
  const actors=new Map(state.map(a=>[a.id,a]));
  if(actors.size!==state.length||!actors.has(action.actorId)||!actors.has(roll.subjectId)||
    action.targetIds.some(id=>!actors.has(id))||new Set(action.targetIds).size!==action.targetIds.length||
    (roll.opposingId!==undefined&&(!actors.has(roll.opposingId)||roll.opposingId===roll.subjectId))||
    !roll.id?.trim()||!action.actionId?.trim()) return fail('Invalid combat context identities');
  if(action.instance&&(action.instance.actorId!==action.actorId||action.instance.actionId!==action.actionId||
    !action.instance.id?.trim()||!action.instance.rootId?.trim()||
    !['ordinary','subordinate','reaction'].includes(action.instance.mode)||
    (action.instance.mode==='ordinary'?action.instance.parentId!==undefined||action.instance.id!==action.instance.rootId:
      !action.instance.parentId?.trim()||action.instance.id===action.instance.parentId||action.instance.id===action.instance.rootId)))
    return fail('Invalid action instance binding');
  if(input.turn&&(!actors.has(input.turn.ownerId)||!Number.isSafeInteger(input.turn.round)||input.turn.round<1))
    return fail('Invalid initiative snapshot');
  // Require the roll participants to be the action actor or declared targets.
  // A reaction involving another creature must supply its own authorized
  // action/target scope; a roster member alone is not a bound participant.
  const participants=new Set([action.actorId,...action.targetIds]);
  if(!participants.has(roll.subjectId)||(roll.opposingId!==undefined&&!participants.has(roll.opposingId)))
    return fail('Roll participant outside declared action scope');
  const selectors=nativeRollSelectors(roll);
  if(!selectors)return fail('Unsupported roll selector binding');
  const subject=actors.get(roll.subjectId)!;
  const opposing=roll.opposingId===undefined?undefined:actors.get(roll.opposingId);
  const origin=actors.get(action.actorId)!;
  // A save's subject is often the action target; for an attack it is the
  // opponent. Multiple declared targets do not constitute one selected target.
  const selectedTargets=[...new Set([roll.subjectId,roll.opposingId].filter((id):id is string=>id!==undefined&&action.targetIds.includes(id)))];
  const actionTarget=selectedTargets.length===1?actors.get(selectedTargets[0]):undefined;
  const facts:Record<string,Json>=Object.create(null);
  const options=new Set<string>(),knownOptions=new Set<string>();
  const traits:Partial<Record<TraitDomain,readonly TraitRef[]>>={};
  const completeTraits:TraitDomain[]=[];
  const setOption=(key:string,value:boolean)=>{knownOptions.add(key);if(value)options.add(key);};
  const setTraits=(domain:TraitDomain,entries:readonly TraitRef[]|undefined)=>{
    if(entries===undefined||!validTraits(entries))return;
    traits[domain]=entries.map(t=>({...t}));completeTraits.push(domain);
  };
  facts['action:id']=action.actionId;
  facts['roll:id']=roll.id;
  facts['roll:kind']=roll.kind;
  facts['roll:selector']=roll.selector;
  if(action.instance){
    facts['action:instance-id']=action.instance.id;
    facts['action:root-id']=action.instance.rootId;
    facts['action:mode']=action.instance.mode;
  }
  if(input.turn){
    facts['turn:owner-id']=input.turn.ownerId;
    facts['turn:round']=input.turn.round;
    setOption('self:turn-owner',subject.id===input.turn.ownerId);
    const actingTurn=weaponTurnId(subject,input.turn.ownerId,input.turn.round);
    setOption('self:acting-turn',actingTurn!==undefined);
    if(actingTurn!==undefined)facts['self:acting-turn-id']=actingTurn;
  }
  setTraits('action',input.actionTraits);
  setTraits('effect',input.effectTraits);
  // Imported creature trait lists may be partial. Positive facts are observed,
  // but a missing trait is not authoritative absence.
  if(subject.traits?.every(t=>literal.test(t))){
    traits.creature=subject.traits.map(id=>({id}));
  }
  // Existing target:* means the opponent of THIS roll, not a sibling
  // recipient. origin:* denotes the current action actor only; no persistent
  // effect-source origin is inferred from it.
  const actorFactsById:Record<string,RuntimeActorFacts>=Object.create(null);
  for(const actor of state)actorFactsById[actor.id]={
    ...(Number.isSafeInteger(actor.level)&&actor.level>=-1?{level:actor.level}:{}),
    ...(Number.isSafeInteger(actor.currentHp)&&actor.currentHp>=0?{currentHp:actor.currentHp}:{}),
    ...(Number.isSafeInteger(actor.maxHp)&&actor.maxHp>0?{maxHp:actor.maxHp}:{}),
  };
  const actorFacts=(prefix:string,actor:Combatant)=>{
    facts[prefix+':id']=actor.id;
    const snapshot=actorFactsById[actor.id];
    if(snapshot.level!==undefined)facts[prefix+':level']=snapshot.level;
    if(snapshot.currentHp!==undefined)facts[prefix+':hp:current']=snapshot.currentHp;
    if(snapshot.maxHp!==undefined)facts[prefix+':hp:max']=snapshot.maxHp;
  };
  actorFacts('self',subject);
  actorFacts('origin',origin);
  if(opposing)actorFacts('target',opposing);
  if(actionTarget)actorFacts('action-target',actionTarget);
  const distanceFact=(key:string,from:Combatant,to:Combatant)=>{
    if(![from.x,from.y,from.zFt,to.x,to.y,to.zFt].every(Number.isFinite))return;
    const distance=creatureDistanceFt(from,to);
    if(Number.isFinite(distance)&&distance>=0)facts[key]=distance;
  };
  if(opposing)distanceFact('target:distance',subject,opposing);
  if(actionTarget)distanceFact('action-target:distance',origin,actionTarget);
  Object.assign(facts,combatRollFacts(subject));
  if(input.spellRank!==undefined){
    if(action.source.kind!=='spell'||input.weaponId!==undefined||!Number.isSafeInteger(input.spellRank)||
       input.spellRank<1||input.spellRank>10)return fail('Invalid spell rank binding');
    facts['item:rank']=input.spellRank;
  }
  let selectedWeapon:WeaponAttack|undefined;
  if(input.weaponId!==undefined){
    if(roll.kind!=='attack'&&roll.kind!=='damage')return fail('Weapon not supported for this roll kind');
    const matches=subject.weapons.filter(w=>w.id===input.weaponId);
    if(matches.length!==1)return fail('Unknown or duplicate acting weapon');
    const weapon=selectedWeapon=matches[0];
    // Native attack fields, not guessed from trait strings or inventory names.
    if(typeof weapon.isRanged==='boolean'){setOption('item:melee',!weapon.isRanged);setOption('item:ranged',weapon.isRanged);}
    facts['item:instance-id']=weapon.id;
    if(typeof weapon.equipmentSourceId==='string'&&weapon.equipmentSourceId.trim())facts['item:document-id']=weapon.equipmentSourceId;
    if(Number.isSafeInteger(weapon.sourceItemLevel)&&weapon.sourceItemLevel!>=0)facts['item:level']=weapon.sourceItemLevel!;
    if(typeof weapon.group==='string'&&weapon.group.trim())facts['item:weapon-group']=weapon.group;
    if(weapon.weaponCategory!==undefined&&['simple','martial','advanced','unarmed'].includes(weapon.weaponCategory))facts['item:weapon-category']=weapon.weaponCategory;
    setTraits('weapon',weaponRollTraits(weapon));
    if(Array.isArray(weapon.traits)&&weapon.traits.every(t=>typeof t==='string'))
      setOption('item:trait:agile',weapon.traits.some(t=>t.trim().toLowerCase()==='agile'));
  }
  const snapshot=combatRollSnapshot(subject,opposing,selectedWeapon);
  const native=projectNativeRollOptions({
    ...snapshot,traits,actionSlug:nativeActionSlug(action.actionId),
    terrain:input.geometry?.terrain,coverBonus:input.geometry?.coverBonus,
    flanked:opposing?input.geometry?.flanked:undefined,flanking:opposing?input.geometry?.flanking:undefined,
    offGuard:input.geometry?.offGuard,targetOffGuard:opposing?input.geometry?.targetOffGuard:undefined,
    proficiency:input.proficiency??(roll.kind==='skill'?effectiveCombatSkillRank(subject,roll.selector as SkillKey):snapshot.proficiency),
  });
  Object.assign(facts,native.facts);
  for(const key of native.knownOptions)knownOptions.add(key);
  for(const key of native.options)options.add(key);
  const context:RuleContext={...action,roll:{...roll},traits:traits as TraitSets,options:[...options].sort(),facts};
  return {ok:true,domains:nativeIdentityDomains(subject.id,action.actionId,input.weaponId),scope:{context,selectors,knownOptions:[...knownOptions].sort(),completeTraits,actorFactsById,
    ...(input.weaponId===undefined?{}:{itemInstanceId:input.weaponId})}};
}
