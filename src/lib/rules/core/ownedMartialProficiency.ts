import type {ProficiencyRank,WeaponAttack} from '../../../types/pf2e';
import type {Predicate,RuleIssue} from './contracts';
import {evaluateRuntimePredicate,sourceOccurrenceId,type RuntimeContext,type SourceOccurrence} from './runtimeOwnership';
import type {StampedRuntimeSource} from './reviewedRollProjection';
import {resolveContextualNumber,type ContextualNumber} from './contextualNumbers';
import {proficiencyBonus} from '../resolution/modifiers';
import type {AttackRankCategory,DefenseRankCategory} from './ownedDerivedAlterations';

type Category=AttackRankCategory|DefenseRankCategory;
type Kind='attack'|'defense';
const attacks:readonly AttackRankCategory[]=['simple','martial','advanced','unarmed'];
const defenses:readonly DefenseRankCategory[]=['unarmored','light','medium','heavy'];
const categories=(kind:Kind):readonly Category[]=>kind==='attack'?attacks:defenses;
const legalRank=(v:unknown):v is ProficiencyRank=>typeof v==='number'&&[0,2,4,6,8].includes(v);
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
/** This is a native complete pre-contribution observation for exactly one
 * selected weapon or worn armor instance. Native specific rank includes
 * already-reviewed group/base/native-synthetic rank floors; category
 * ranks may come from the earlier typed actor rank projection.
 * No name joins or inference from a baked attack/AC total. */
export interface FreshMartialRankBase {
 readonly ownerId:string;
 readonly itemId:string;
 readonly provenance:'fresh-native'|'baked'|'unknown';
 readonly level:number;
 readonly kind:Kind;
 readonly category:Category;
 readonly categoryRanks:Readonly<Partial<Record<Category,ProficiencyRank>>>;
 readonly nativeSpecificRank:ProficiencyRank;
}
export interface OwnedMartialProficiency {
 readonly occurrence:SourceOccurrence;
 readonly stamp:StampedRuntimeSource;
 readonly ownership:'disjoint'|'native-owned'|'unresolved';
 readonly kind:Kind;
 readonly slug:string;
 readonly priority:number;
 readonly order:number;
 /** Acquisition predicate is evaluated in the actor preparation context. */
 readonly predicate?:Predicate;
 /** Definition is separately evaluated in the exact selected item context. */
 readonly definition:Predicate;
 /** Foundry 0..4 rank encoding; absent defaults to trained. */
 readonly value?:number|ContextualNumber;
 readonly sameAs?:Category;
 /** Native 2/4/6/8 rank cap for category-linked grants only. */
 readonly maxRank?:Exclude<ProficiencyRank,0>;
}
export interface MartialProficiencyTrace {
 readonly occurrenceId:string;
 readonly slug:string;
 readonly status:'matched'|'not-matched'|'overwritten';
 readonly rank?:ProficiencyRank;
}
export interface MartialRankProjection {
 readonly base:FreshMartialRankBase;
 readonly nativeRank?:ProficiencyRank;
 readonly rank?:ProficiencyRank;
 readonly bonus?:number;
 readonly trace:readonly MartialProficiencyTrace[];
 readonly nativeOwnedOccurrenceIds:readonly string[];
 readonly issues:readonly RuleIssue[];
}
/** Semantics from pinned PF2e MartialProficiency and character preparation
 * (7d3884d3ef447afbb4434ec4d0802cceaa615ac7): one ordered synthetic per slug,
 * linked rank capped to its category, maximum of applicable ranks. All
 * predicates use the existing native evaluator; no source flags or dynamic
 * definition execution. Item and actor preparation contexts must be exact. */
export function projectOwnedMartialProficiency(base:FreshMartialRankBase,actorScope:RuntimeContext,itemScope:RuntimeContext,
 rows:readonly OwnedMartialProficiency[]):MartialRankProjection{
 const issues:RuleIssue[]=[],trace:MartialProficiencyTrace[]=[],nativeOwnedOccurrenceIds:string[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():MartialRankProjection=>({base,trace:[],nativeOwnedOccurrenceIds:[],issues});
 const ownerScope=(scope:RuntimeContext)=>scope.context.actorId===base.ownerId&&scope.context.roll===undefined&&!scope.context.targetIds.length;
 if(!text(base.ownerId)||!text(base.itemId)||base.provenance!=='fresh-native'||!['attack','defense'].includes(base.kind)||
  !Number.isSafeInteger(base.level)||base.level<1||base.level>20||!categories(base.kind).includes(base.category)||
  !base.categoryRanks||!categories(base.kind).every(k=>Object.hasOwn(base.categoryRanks,k)&&legalRank(base.categoryRanks[k]))||
  !legalRank(base.nativeSpecificRank)||!ownerScope(actorScope)||actorScope.itemInstanceId!==undefined||
  !ownerScope(itemScope)||itemScope.itemInstanceId!==base.itemId||rows.length>4096){
  fail('invalid-martial-base',base.itemId,'Fresh complete category rank base and exact owner/item scopes required');return reject();
 }
 const nativeRank=Math.max(base.categoryRanks[base.category]!,base.nativeSpecificRank) as ProficiencyRank;
 type Pending={id:string;row:OwnedMartialProficiency;rank:ProficiencyRank};
 const pending:Pending[]=[],seen=new Set<string>(),ties=new Set<string>(),nativeSlugs=new Set<string>();
 for(const row of rows){
  const a=row.stamp.acquisition;
  if(a.ownerId!==base.ownerId)continue;
  let id:string;
  try{id=sourceOccurrenceId(row.occurrence,a);}catch{fail('invalid-martial-source',row.occurrence.path,'Invalid source occurrence');continue;}
  if(seen.has(id)||row.stamp.revision!==row.occurrence.revision||!/^[a-f0-9]{64}$/.test(row.stamp.fingerprint)){
   fail('invalid-martial-source',id,'Duplicate or stale source');continue;
  }
  seen.add(id);
  if(a.activation==='inactive')continue;
  if(a.activation!=='active'){fail('unknown-martial-activation',id,'Unknown source activation');continue;}
  if(!['attack','defense'].includes(row.kind)){fail('unsupported-martial-binding',id,'Unknown proficiency kind');continue;}
  if(row.kind!==base.kind)continue;
  if(typeof row.slug!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(row.slug)||categories(row.kind).some(k=>k===row.slug)||
    row.slug.startsWith('weapon-base-')||row.slug.startsWith('weapon-group-')){
   fail('unsupported-martial-binding',id,'Distinct reviewed synthetic proficiency slug required');continue;
  }
  if(row.ownership==='native-owned'){nativeOwnedOccurrenceIds.push(id);nativeSlugs.add(row.slug);continue;}
  if(row.ownership!=='disjoint'||!Number.isSafeInteger(row.priority)||!Number.isSafeInteger(row.order)||row.order<0||
    !row.definition||(row.sameAs!==undefined&&!categories(row.kind).includes(row.sameAs))||
    (row.maxRank!==undefined&&(!row.sameAs||!legalRank(row.maxRank)||Number(row.maxRank)<2))){
   fail('unsupported-martial-binding',id,'Disjoint reviewed definition, category link and order required');continue;
  }
  const scope={...actorScope,context:{...actorScope.context,source:row.occurrence.source}};
  const active=evaluateRuntimePredicate(row.predicate,scope);
  if(active===undefined){fail('unknown-martial-predicate',id,'Acquisition predicate incomplete');continue;}
  if(!active)continue;
  const r=row.value===undefined?{ok:true as const,value:1}:typeof row.value==='number'?{ok:true as const,value:row.value}:resolveContextualNumber(row.value,scope);
  if(!r.ok||!Number.isSafeInteger(r.value)||r.value<0||r.value>4){
   fail('invalid-martial-operand',id,'Expected bounded Foundry rank');continue;
  }
  const rank=(row.sameAs?Math.min(base.categoryRanks[row.sameAs]!,row.maxRank??8):2*Math.max(1,r.value)) as ProficiencyRank;
  const tie=JSON.stringify([row.slug,row.priority,row.order]);
  if(ties.has(tie)){fail('ambiguous-martial-order',id,'Distinct explicit order for same slug required');continue;}
  ties.add(tie);pending.push({id,row,rank});
 }
 if(issues.length)return reject();
 if(pending.some(p=>nativeSlugs.has(p.row.slug))){
  fail('unresolved-martial-overlap',base.itemId,'Synthetic slug collides with native-owned proficiency');return reject();
 }
 pending.sort((a,b)=>a.row.priority-b.row.priority||a.row.order-b.row.order||(a.row.slug<b.row.slug?-1:a.row.slug>b.row.slug?1:0));
 const winners=new Map<string,Pending>();
 for(const p of pending)winners.set(p.row.slug,p);
 let rank=nativeRank;
 for(const p of pending){
  if(winners.get(p.row.slug)!==p){trace.push({occurrenceId:p.id,slug:p.row.slug,status:'overwritten'});continue;}
  const scope={...itemScope,context:{...itemScope.context,source:p.row.occurrence.source}};
  const applies=evaluateRuntimePredicate(p.row.definition,scope);
  if(applies===undefined){fail('unknown-martial-definition',p.id,'Exact selected item definition facts incomplete');continue;}
  if(applies)rank=Math.max(rank,p.rank) as ProficiencyRank;
  trace.push({occurrenceId:p.id,slug:p.row.slug,status:applies?'matched':'not-matched',rank:p.rank});
 }
 if(issues.length)return reject();
 return {base,nativeRank,rank,bonus:proficiencyBonus(base.level,rank),trace,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),issues};
}
/** Observe the native weapon check base using explicit fresh non-proficiency
 * components. Does not change the weapon, damage specialization, class
 * progression, item runes, or any live actor state. */
export function observeProjectedWeaponAttackBonus(projection:MartialRankProjection,weapon:Pick<WeaponAttack,'id'|'weaponCategory'|'attackBonus'>,
 freshNonProficiency:number):number|undefined{
 const {base,nativeRank,bonus}=projection;
 if(projection.issues.length||base.provenance!=='fresh-native'||base.kind!=='attack'||base.itemId!==weapon.id||
  base.category!==weapon.weaponCategory||nativeRank===undefined||bonus===undefined||
  !Number.isSafeInteger(freshNonProficiency)||weapon.attackBonus!==freshNonProficiency+proficiencyBonus(base.level,nativeRank))return;
 const next=freshNonProficiency+bonus;
 return Number.isSafeInteger(next)?next:undefined;
}
