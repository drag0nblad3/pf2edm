import type { Combatant } from '../../../types/pf2e';
import type { Json, RuleContext, RuleRollScope, TraitDomain, TraitRef, TraitSets } from '../core/contracts';
import type { RuntimeContext, RuntimeActorFacts } from '../core/runtimeOwnership';
import { combatConditionOptions } from './combatConditionProjection';
import { creatureDistanceFt } from '../../combatEngine';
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
  /** Exact initiative snapshot supplied by the native transaction owner. */
  readonly turn?: {readonly ownerId:string;readonly round:number};
};
const conditionNames = ['blinded','clumsy','confused','dazzled','deafened','doomed','drained','dying','encumbered','enfeebled','fascinated','fatigued','fleeing','frightened','grabbed','immobilized','paralyzed','petrified','prone','restrained','sickened','slowed','stunned','stupefied','unconscious','wounded'];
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
    // No prefix-wide option completeness: trait predicates use completeTraits.
    for(const t of entries)setOption(domain+':trait:'+t.id,true);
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
    for(const t of subject.traits)setOption('creature:trait:'+t,true);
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
  // Conditions must be viewed from the correct opposite creature. Do not
  // turn an unknown observer into a globally false condition. Preserve the
  // existing bounded canonical option vocabulary; off-guard also depends on
  // geometry and detection and is intentionally not claimed complete.
  const conditionOptions=(prefix:string,actor:Combatant,observerId?:string)=>{
    if(!Array.isArray(actor.conditions))return;
    const active=new Set(combatConditionOptions(actor,observerId));
    if(observerId===undefined&&actor.conditions.some(c=>c.vsId!==undefined))return;
    for(const name of conditionNames)setOption(prefix+':condition:'+name,active.has('self:condition:'+name));
  };
  conditionOptions('self',subject,roll.opposingId);
  if(opposing)conditionOptions('target',opposing,subject.id);
  if(input.weaponId!==undefined){
    if(roll.kind!=='attack'&&roll.kind!=='damage')return fail('Weapon not supported for this roll kind');
    const matches=subject.weapons.filter(w=>w.id===input.weaponId);
    if(matches.length!==1)return fail('Unknown or duplicate acting weapon');
    const weapon=matches[0];
    // Native attack fields, not guessed from trait strings or inventory names.
    if(typeof weapon.isRanged==='boolean'){setOption('item:melee',!weapon.isRanged);setOption('item:ranged',weapon.isRanged);}
    facts['item:instance-id']=weapon.id;
    if(typeof weapon.equipmentSourceId==='string'&&weapon.equipmentSourceId.trim())facts['item:document-id']=weapon.equipmentSourceId;
    if(Number.isSafeInteger(weapon.sourceItemLevel)&&weapon.sourceItemLevel!>=0)facts['item:level']=weapon.sourceItemLevel!;
    if(typeof weapon.group==='string'&&weapon.group.trim())facts['item:weapon-group']=weapon.group;
    if(weapon.weaponCategory!==undefined&&['simple','martial','advanced','unarmed'].includes(weapon.weaponCategory))facts['item:weapon-category']=weapon.weaponCategory;
    if(Array.isArray(weapon.traits)&&weapon.traits.every(t=>typeof t==='string')){
      // Reuse the native trait vocabulary, including parameterized traits.
      // An unresolved input must never authorize an absent trait predicate.
      const normalized=normalizeTraits(weapon.traits,'weapon');
      if(!normalized.conflicts.length&&normalized.inputs.every(t=>t.status==='recognized')){
        const refs=toCoreTraitRefs(normalized);
        setTraits('weapon',refs);
        for(const t of refs)setOption('item:trait:'+t.id,true);
      }
      // Exact literal agile is already a native mechanical check.
      setOption('item:trait:agile',weapon.traits.some(t=>t.trim().toLowerCase()==='agile'));
    }
  }
  const context:RuleContext={...action,roll:{...roll},traits:traits as TraitSets,options:[...options].sort(),facts};
  return {ok:true,domains:nativeIdentityDomains(subject.id,action.actionId,input.weaponId),scope:{context,selectors,knownOptions:[...knownOptions].sort(),completeTraits,actorFactsById,
    ...(input.weaponId===undefined?{}:{itemInstanceId:input.weaponId})}};
}
