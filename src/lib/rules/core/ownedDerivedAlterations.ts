import type { SaveKey, SkillKey, ProficiencyRank } from '../../../types/pf2e';
import type { Predicate, RuleIssue } from './contracts';
import { evaluateRuntimePredicate, sourceOccurrenceId, type RuntimeContext, type SourceOccurrence } from './runtimeOwnership';
import { resolveContextualNumber, type ContextualNumber } from './contextualNumbers';
import {applyNumericAlteration,type NumericAlterationMode} from './numericAlterations';
import type { StampedRuntimeSource } from './reviewedRollProjection';
import {proficiencyBonus} from '../resolution/modifiers';

/** Fixed native slots, never a generic actor-property writer. The first
 * bounded paths have experimental parity fixtures; native dispatch is separate. */
export type AttackRankCategory='simple'|'martial'|'advanced'|'unarmed';
export type DefenseRankCategory='unarmored'|'light'|'medium'|'heavy';
export type DerivedRankSlot=`rank:${SkillKey|SaveKey|'perception'}`|`rank:attack:${AttackRankCategory}`|`rank:defense:${DefenseRankCategory}`;
export type DerivedSlot=DerivedRankSlot|'dying:recovery-base'|'dying:max'|'hp:recovery-multiplier';
export type DerivedMode=NumericAlterationMode;
/** Separate calls at native preparation boundaries; no automatic replay. */
export type DerivedPhase='applyAEs'|'beforeDerived';
export type DerivedBase=Readonly<Partial<Record<DerivedSlot,number>>>;
export interface ReviewedDerivedBinding {
 readonly sourcePath:string;
 readonly slot:DerivedSlot;
 readonly phase:DerivedPhase;
 readonly mode:DerivedMode;
 readonly priority:number;
 /** Explicit reviewed stable assembly order for equal priorities. */
 readonly order:number;
 readonly value:number|ContextualNumber;
 readonly predicate?:Predicate;
}
export interface OwnedDerivedAlteration {
 readonly occurrence:SourceOccurrence;
 readonly stamp:StampedRuntimeSource;
 readonly binding:ReviewedDerivedBinding;
 readonly ownership:'disjoint'|'native-owned'|'replacement-reviewed'|'unresolved';
}
export interface FreshDerivedSnapshot {
 readonly ownerId:string;
 readonly phase:DerivedPhase;
 /** Must be pre-contribution values from a trusted native calculator.
  * A final imported or baked total cannot be used as this base. */
 readonly provenance:'fresh-native'|'unknown'|'baked';
 readonly values:DerivedBase;
}
export interface DerivedTrace {
 readonly occurrenceId:string;readonly slot:DerivedSlot;
 readonly before:number;readonly operand:number;readonly after:number;
 readonly priority:number;readonly order:number;
}
export interface DerivedProjection {
 readonly values:DerivedBase;
 readonly trace:readonly DerivedTrace[];
 readonly nativeOwnedOccurrenceIds:readonly string[];
 readonly issues:readonly RuleIssue[];
}
const skills:readonly SkillKey[]=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const saves:readonly SaveKey[]=['fortitude','reflex','will'];
const attacks:readonly AttackRankCategory[]=['simple','martial','advanced','unarmed'];
const defenses:readonly DefenseRankCategory[]=['unarmored','light','medium','heavy'];
const paths=new Map<string,DerivedSlot>([
 ['system.attributes.dying.recoveryDC','dying:recovery-base'],
 ['system.attributes.dying.max','dying:max'],
 ['system.perception.rank','rank:perception'],
 ['system.attributes.hp.recoveryMultiplier','hp:recovery-multiplier'],
 ...attacks.map(k=>['system.proficiencies.attacks.'+k+'.rank','rank:attack:'+k] as [string,DerivedSlot]),
 ...defenses.map(k=>['system.proficiencies.defenses.'+k+'.rank','rank:defense:'+k] as [string,DerivedSlot]),
 ...saves.map(k=>['system.saves.'+k+'.rank','rank:'+k] as [string,DerivedSlot]),
 ...skills.map(k=>['system.skills.'+k+'.rank','rank:'+k] as [string,DerivedSlot]),
]);
const priorities:Readonly<Record<DerivedMode,number>>=Object.freeze({multiply:10,add:20,subtract:20,remove:20,downgrade:30,upgrade:40,override:50});
export function reviewedDerivedSlot(path:string):DerivedSlot|undefined{return paths.get(path);}
export function experimentalDerivedPriority(mode:DerivedMode):number{return priorities[mode];}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const rank=(slot:DerivedSlot)=>slot.startsWith('rank:');
const validValue=(slot:DerivedSlot,n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&
 (rank(slot)?[0,2,4,6,8].includes(n):slot==='dying:max'?n>=1&&n<=20:slot==='hp:recovery-multiplier'?n>=1&&n<=20:n>=1&&n<=100);
const phases:readonly DerivedPhase[]=['applyAEs','beforeDerived'];
// In the pinned archive, beforeDerived ranks can use prepared rank facts.
// Other properties still require their existing applyAEs authority.
const validPhase=(slot:DerivedSlot,phase:DerivedPhase)=>phase==='applyAEs'||(phase==='beforeDerived'&&rank(slot));
const validMode=(slot:DerivedSlot,mode:DerivedMode)=>Object.hasOwn(priorities,mode)&&
 (!rank(slot)||['override','upgrade','downgrade'].includes(mode));
/** All alterations evaluate from a fresh baseline and frozen authoritative
 * context. No inverse subtraction or mutation of sheet/current HP. Ties use
 * explicit reviewed order (never input ordering or lexical source identity).
 * Replacement is only considered in an explicitly separate shadow trial;
 * the live audited implementation remains authoritative. */
export function projectOwnedDerived(snapshot:FreshDerivedSnapshot,scope:RuntimeContext,rows:readonly OwnedDerivedAlteration[],
 options:{readonly allowReviewedReplacement?:boolean}={}):DerivedProjection{
 const issues:RuleIssue[]=[],trace:DerivedTrace[]=[],nativeOwnedOccurrenceIds:string[]=[];
 const rejected=():DerivedProjection=>({values:snapshot.values,trace:[],nativeOwnedOccurrenceIds:[],issues});
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 if(!text(snapshot.ownerId)||snapshot.provenance!=='fresh-native'||!phases.includes(snapshot.phase)||
   scope.context.actorId!==snapshot.ownerId||scope.context.roll!==undefined||scope.context.targetIds.length||
   rows.length>4096){fail('unknown-derived-base',snapshot.ownerId,'Fresh owner-scoped native base and non-roll context required');return rejected();}
 const values:{[key:string]:number}={...snapshot.values} as {[key:string]:number};
 const allowed=new Set(paths.values());
 for(const [slot,value] of Object.entries(values)){
  if(!allowed.has(slot as DerivedSlot)||!validValue(slot as DerivedSlot,value)){
   fail('invalid-derived-base',slot,'Unrecognized or invalid native slot base');
  }
 }
 if(issues.length)return rejected();
 const seen=new Set<string>(),ordering=new Set<string>();
 const pending:{id:string;slot:DerivedSlot;operand:number;priority:number;order:number;mode:DerivedMode}[]=[];
 for(const row of rows){
  const {occurrence,stamp,binding}=row,acquisition=stamp.acquisition;
  if(acquisition.ownerId!==snapshot.ownerId)continue;
  let id:string;
  try{id=sourceOccurrenceId(occurrence,acquisition);}catch{fail('invalid-derived-source',occurrence.path,'Invalid occurrence binding');continue;}
  if(seen.has(id)||stamp.revision!==occurrence.revision||!hash(stamp.fingerprint)){
   fail('invalid-derived-source',id,'Duplicate or stale source stamp');continue;
  }
  seen.add(id);
  if(acquisition.activation==='inactive')continue;
  if(acquisition.activation!=='active'){fail('unknown-derived-activation',id,'Source activation not proven');continue;}
  if(row.ownership==='native-owned'){nativeOwnedOccurrenceIds.push(id);continue;}
  if(row.ownership!=='disjoint'&&!(row.ownership==='replacement-reviewed'&&options.allowReviewedReplacement===true)){
   fail('unresolved-derived-ownership',id,'Disjoint or explicitly reviewed shadow replacement required');continue;
  }
  if(reviewedDerivedSlot(binding.sourcePath)!==binding.slot||binding.phase!==snapshot.phase||
    !validMode(binding.slot,binding.mode)||!validPhase(binding.slot,binding.phase)||!Object.hasOwn(values,binding.slot)||
    !Number.isSafeInteger(binding.priority)||!Number.isSafeInteger(binding.order)||binding.order<0){
   fail('unsupported-derived-binding',id,'Exact supported path, mode, phase, order and base required');continue;
  }
  const bound:RuntimeContext={...scope,context:{...scope.context,source:occurrence.source}};
  const applicable=evaluateRuntimePredicate(binding.predicate,bound);
  if(applicable===undefined){fail('unknown-derived-predicate',id,'Authoritative predicate context required');continue;}
  if(!applicable)continue;
  const result=typeof binding.value==='number'?{ok:true as const,value:binding.value}:resolveContextualNumber(binding.value,bound);
  if(!result.ok||!Number.isSafeInteger(result.value)||rank(binding.slot)&&(result.value<0||result.value>4)){
   fail('invalid-derived-operand',id,result.ok?'Invalid integer or Foundry rank operand':result.reason);continue;
  }
  const key=JSON.stringify([binding.slot,binding.priority,binding.order]);
  if(ordering.has(key)){fail('ambiguous-derived-order',id,'Equal priority on one slot requires distinct explicit order');continue;}
  ordering.add(key);
  pending.push({id,slot:binding.slot,operand:rank(binding.slot)?result.value*2:result.value,
   priority:binding.priority,order:binding.order,mode:binding.mode});
 }
 if(issues.length)return rejected();
 pending.sort((a,b)=>a.priority-b.priority||a.order-b.order||(a.slot<b.slot?-1:a.slot>b.slot?1:0));
 for(const p of pending){
  const old=values[p.slot],v=p.operand;
  let next:number;
  try{next=applyNumericAlteration(old,v,p.mode);}catch{fail('invalid-derived-result',p.id,'Invalid numeric alteration');return rejected();}
  if(!validValue(p.slot,next)){fail('invalid-derived-result',p.id,'Mutation exceeds reviewed native domain');return rejected();}
  values[p.slot]=next;trace.push({occurrenceId:p.id,slot:p.slot,before:old,operand:v,after:next,priority:p.priority,order:p.order});
 }
 return {values,trace,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),issues};
}
/** Native proficiency ranks use 0/2/4/6/8, not the Foundry 0..4 encoding. */
export function projectedRank(projection:DerivedProjection,slot:DerivedRankSlot):ProficiencyRank|undefined{
 const value=projection.values[slot];return !projection.issues.length&&rank(slot)&&[...paths.values()].includes(slot)&&validValue(slot,value)?value as ProficiencyRank:undefined;
}

/** Downstream native statistic consumer: apply level only when trained.
 * This is a category/stat rank, not a complete weapon-specific rank or a
 * spellcasting tradition, nor authorization to replace an imported total. */
export function projectedProficiencyBonus(projection:DerivedProjection,slot:DerivedRankSlot,level:number):number|undefined{
 const value=projectedRank(projection,slot);
 return value!==undefined&&Number.isSafeInteger(level)&&level>=1&&level<=20?proficiencyBonus(level,value):undefined;
}
