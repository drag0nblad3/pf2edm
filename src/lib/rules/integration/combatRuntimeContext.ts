import type { Combatant } from '../../../types/pf2e';
import type { Json, RuleContext, RuleRollScope, TraitDomain, TraitRef, TraitSets } from '../core/contracts';
import type { RuntimeContext } from '../core/runtimeOwnership';
import { combatConditionOptions } from './combatConditionProjection';
import { getPf2eDistanceFt3D } from '../../combatEngine';

/** A narrow adapter for a trusted transaction, never ActionRequest. Choices,
 * arbitrary user options, action aliases and source-specific facts are not
 * accepted here. The actual roll subject may differ from the root actor. */
export type CombatContextInput = {
  readonly action: Pick<RuleContext,'actorId'|'targetIds'|'source'|'actionId'|'parentActionId'|'instance'>;
  readonly roll: RuleRollScope;
  readonly actionTraits?: readonly TraitRef[];
  readonly effectTraits?: readonly TraitRef[];
  readonly weaponId?: string;
};
const saves = ['fortitude','reflex','will'];
const skills = ['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const conditionNames = ['blinded','clumsy','confused','dazzled','deafened','doomed','drained','dying','encumbered','enfeebled','fascinated','fatigued','fleeing','frightened','grabbed','immobilized','paralyzed','petrified','prone','restrained','sickened','slowed','stunned','stupefied','unconscious','wounded'];
const literal = /^[a-z][a-z0-9-]*$/;
const validTraits = (traits:readonly TraitRef[]) => traits.every(t=>literal.test(t.id)&&(t.parameter===undefined||typeof t.parameter==='string'||typeof t.parameter==='number'&&Number.isFinite(t.parameter)));
function selectorsFor(roll:RuleRollScope):string[]|undefined {
  switch(roll.kind){
    case 'save': return saves.includes(roll.selector)?[roll.selector,'saving-throw']:undefined;
    case 'skill': return skills.includes(roll.selector)?[roll.selector,'skill-check']:undefined;
    case 'perception': return roll.selector==='perception'?['perception']:undefined;
    case 'attack': return roll.selector==='attack'?['attack','attack-roll']:undefined;
    case 'damage': return roll.selector==='damage'?['damage']:undefined;
    case 'flat': return roll.selector==='flat-check'?['flat-check']:undefined;
    default:return undefined;
  }
}
export type CombatContextResult={readonly ok:true;readonly scope:RuntimeContext}|{readonly ok:false;readonly reason:string};
export function bindCombatRuntimeContext(state:readonly Combatant[],input:CombatContextInput):CombatContextResult {
  const fail=(reason:string):CombatContextResult=>({ok:false,reason});
  const {action,roll}=input;
  const actors=new Map(state.map(a=>[a.id,a]));
  if(actors.size!==state.length||!actors.has(action.actorId)||!actors.has(roll.subjectId)||
    action.targetIds.some(id=>!actors.has(id))||new Set(action.targetIds).size!==action.targetIds.length||
    (roll.opposingId!==undefined&&(!actors.has(roll.opposingId)||roll.opposingId===roll.subjectId))||
    !roll.id?.trim()||!action.actionId?.trim()) return fail('Invalid combat context identities');
  const selectors=selectorsFor(roll);
  if(!selectors)return fail('Unsupported roll selector binding');
  const subject=actors.get(roll.subjectId)!;
  const opposing=roll.opposingId===undefined?undefined:actors.get(roll.opposingId);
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
  setTraits('action',input.actionTraits);
  setTraits('effect',input.effectTraits);
  // Imported creature trait lists may be partial. Positive facts are observed,
  // but a missing trait is not authoritative absence.
  if(subject.traits?.every(t=>literal.test(t))){
    traits.creature=subject.traits.map(id=>({id}));
    for(const t of subject.traits)setOption('creature:trait:'+t,true);
  }
  if(Number.isSafeInteger(subject.level)&&subject.level>=-1)facts['self:level']=subject.level;
  if(Number.isSafeInteger(subject.currentHp)&&subject.currentHp>=0)facts['self:hp:current']=subject.currentHp;
  if(Number.isSafeInteger(subject.maxHp)&&subject.maxHp>0)facts['self:hp:max']=subject.maxHp;
  if(opposing&&Number.isSafeInteger(opposing.level)&&opposing.level>=-1)facts['target:level']=opposing.level;
  if(opposing&&[subject.x,subject.y,subject.zFt,opposing.x,opposing.y,opposing.zFt].every(Number.isFinite)){
    const distance=getPf2eDistanceFt3D(subject.x,subject.y,subject.zFt,opposing.x,opposing.y,opposing.zFt);
    if(Number.isFinite(distance)&&distance>=0)facts['target:distance']=distance;
  }
  // Observer-specific conditions are not globally false when opponent is unknown.
  // Canonical conditions only; the legacy list also carries spell-specific flags.
  if(Array.isArray(subject.conditions)){
    const active=new Set(combatConditionOptions(subject,roll.opposingId));
    for(const name of conditionNames){
      const key='self:condition:'+name;
      if(roll.opposingId!==undefined||!subject.conditions.some(c=>c.vsId!==undefined))setOption(key,active.has(key));
    }
  }
  if(input.weaponId!==undefined){
    if(roll.kind!=='attack'&&roll.kind!=='damage')return fail('Weapon not supported for this roll kind');
    const matches=subject.weapons.filter(w=>w.id===input.weaponId);
    if(matches.length!==1)return fail('Unknown or duplicate acting weapon');
    const weapon=matches[0];
    // Native attack fields, not guessed from trait strings or inventory names.
    if(typeof weapon.isRanged==='boolean'){setOption('item:melee',!weapon.isRanged);setOption('item:ranged',weapon.isRanged);}
    if(Array.isArray(weapon.traits)){
      // Exact literal agile is already a native check. Parameterized or
      // unknown traits are not treated as a complete weapon trait domain.
      setOption('item:trait:agile',weapon.traits.some(t=>t.trim().toLowerCase()==='agile'));
    }
  }
  const context:RuleContext={...action,roll:{...roll},traits:traits as TraitSets,options:[...options].sort(),facts};
  return {ok:true,scope:{context,selectors,knownOptions:[...knownOptions].sort(),completeTraits,
    ...(input.weaponId===undefined?{}:{itemInstanceId:input.weaponId})}};
}
