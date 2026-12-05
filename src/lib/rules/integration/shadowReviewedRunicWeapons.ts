import type {Combatant,WeaponAttack,ConditionInstance} from '../../../types/pf2e';
import type {RuleSource,RuleIssue} from '../core/contracts';
import {explicitRuneTier,replaceIncludedItemBonus} from '../imports/equipmentProvenance';
import {runicWeaponEligible} from '../../playerRules';
import {projectOwnedItemAlterations,type FreshItemBase,type OwnedItemAlteration,type ItemProjection} from '../core/ownedItemAlterations';
import {resolveContextualNumber,type ContextualNumber} from '../core/contextualNumbers';

/** Independent review evidence for the actual native effect application.
 * Legacy condition records do not establish archive identity by themselves.
 * This shadow adapter intentionally does not create or persist applications. */
export interface ReviewedRunicApplication{
 readonly applicationId:string;
 readonly ownerId:string;
 readonly originId:string;
 readonly weaponId:string;
 readonly rank:number;
 readonly documentId:'spell-effects:GnWkI3T3LYRlm3X8';
 readonly revision:string;
 readonly fingerprint:string;
}
export interface ReviewedRunicRoot{
 readonly source:RuleSource;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 readonly inventory:readonly {id:string;rawFingerprint:string}[];
 readonly choice:{id:string;rawFingerprint:string;flag:'weapon';selection:'owned-weapon-instance'};
 readonly rows:readonly {id:string;rawFingerprint:string;property:'runes-potency'|'runes-striking';priority:number;order:number;value:ContextualNumber}[];
}
const hash=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const text=(s:unknown)=>typeof s==='string'&&s.trim().length>0;
const rank=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1&&n<=10;
const isRunic=(c:ConditionInstance)=>c.name==='Runic Weapon';
export function collectNativeWeaponBases(actor:Pick<Combatant,'id'|'weapons'>):FreshItemBase[]{
 return actor.weapons.map(w=>{
  const potency=explicitRuneTier(w.potency);
  return {ownerId:actor.id,itemId:w.id,type:'weapon',provenance:potency!==undefined&&Number.isSafeInteger(w.damageDice)&&w.damageDice>=1&&w.damageDice<=64?'fresh-native':'unknown',
    values:potency===undefined||!Number.isSafeInteger(w.damageDice)||w.damageDice<1||w.damageDice>64?{}:{'runes-potency':potency,'damage-dice':w.damageDice}};
 });
}
// The current native casting path records its caster in expiresOnId, not sourceId.
const match=(a:ReviewedRunicApplication,c:ConditionInstance)=>a.originId===c.expiresOnId&&a.weaponId===c.weaponId&&a.rank===c.value;
/** Compare the exact published effect's upgrade floors with the native
 * condition-based resolver. The original attack bonus already contains
 * the explicit potency tier; replace that tier's delta, never add twice. */
export function shadowReviewedRunicWeapons(actor:Pick<Combatant,'id'|'weapons'|'conditions'>,
 root:ReviewedRunicRoot,approved:readonly ReviewedRunicApplication[]):
 {weapons:readonly WeaponAttack[];projection:ItemProjection}{
 const items=collectNativeWeaponBases(actor);
 const fail=(code:string,message:string)=>({weapons:actor.weapons,projection:{items,trace:[],nativeOwnedOccurrenceIds:[],issues:[{code,ruleId:actor.id,message} as RuleIssue]}});
 const source=root.source,expectedId='spell-effects:GnWkI3T3LYRlm3X8';
 if(source.id!==expectedId||source.kind!=='spell'||!text(source.origin)||!text(root.revision)||!hash(root.fingerprint)||!text(root.reviewId)||
  root.inventory.length!==3||new Set(root.inventory.map(i=>i.id)).size!==3||root.rows.length!==2||
  root.choice.id!==expectedId+'/rule:0'||root.choice.flag!=='weapon'||root.choice.selection!=='owned-weapon-instance'||
  new Set(root.rows.map(r=>r.property)).size!==2||!root.rows.some(r=>r.property==='runes-potency')||!root.rows.some(r=>r.property==='runes-striking')||
  ![root.choice,...root.rows].every(r=>hash(r.rawFingerprint)&&root.inventory.some(i=>i.id===r.id&&i.rawFingerprint===r.rawFingerprint))||
  !root.rows.every(r=>[expectedId+'/rule:1',expectedId+'/rule:2'].includes(r.id))||new Set(root.rows.map(r=>r.id)).size!==2)
  return fail('invalid-runic-root','Complete exact reviewed effect and weapon choice inventory required');
 const active=actor.conditions.filter(isRunic);
 const approvals=approved.filter(a=>a.ownerId===actor.id);
 const rows:OwnedItemAlteration[]=[],ranks=new Map<string,number>();
 const seen=new Set<string>();
 for(const c of active){
  const candidates=approvals.filter(a=>match(a,c));
  if(candidates.length!==1||!rank(c.value)||!text(c.expiresOnId)||!text(c.weaponId)||c.expiresAt!=='start'||
    (c.sourceId!==undefined&&c.sourceId!==c.expiresOnId)||!Number.isSafeInteger(c.durationRounds)||c.durationRounds!<1||c.durationRounds!>10)
   return fail('unresolved-runic-application','Exact independently reviewed active application required');
  const a=candidates[0],weapon=actor.weapons.find(w=>w.id===c.weaponId);
  if(!text(a.applicationId)||seen.has(a.applicationId)||a.documentId!==source.id||a.revision!==root.revision||a.fingerprint!==root.fingerprint||
    !weapon||!runicWeaponEligible(weapon)||explicitRuneTier(weapon.potency)===undefined||!Number.isSafeInteger(weapon.attackBonus)||Math.abs(weapon.attackBonus)>Number.MAX_SAFE_INTEGER-3)
   return fail('invalid-runic-application','Stale application, duplicate identity or unknown physical weapon base');
  seen.add(a.applicationId);ranks.set(a.applicationId,a.rank);
  for(const row of root.rows){
   // The reviewed Foundry striking tier maps to the native total weapon
   // damage-dice floor (the native resolver owns the inherited base die).
   const scope={context:{actorId:actor.id,targetIds:[],source,actionId:'stat:item',traits:{},options:[],facts:{'effect:rank':a.rank}},selectors:[],knownOptions:[],completeTraits:[],itemInstanceId:a.weaponId};
   const tier=resolveContextualNumber(row.value,scope);
   if(!tier.ok||tier.value<1||tier.value>3)return fail('invalid-runic-tier','Reviewed expression must resolve to a valid upgrade tier');
   const value=row.property==='runes-striking'?tier.value+1:tier.value;
   rows.push({occurrence:{source,revision:root.revision,path:'system.rules.'+row.id.slice(expectedId.length+6)},
    stamp:{revision:root.revision,fingerprint:root.fingerprint,acquisition:{ownerId:actor.id,documentId:source.id,instanceId:a.applicationId,kind:'effect',activation:'active'}},
    target:{ownerId:actor.id,itemId:a.weaponId,type:'weapon'},property:row.property==='runes-striking'?'damage-dice':'runes-potency',
    mode:'upgrade',priority:row.priority,order:row.order,value,ownership:'replacement-reviewed'});
  }
 }
 // Native floor upgrades commute, but the generic ordered mutation contract
 // requires distinct ties. Canonically order independently identified
 // application instances solely for this reviewed commutative upgrade family.
 rows.sort((a,b)=>a.stamp.acquisition.instanceId<b.stamp.acquisition.instanceId?-1:a.stamp.acquisition.instanceId>b.stamp.acquisition.instanceId?1:a.order-b.order);
 const ordered=rows.map((row,order)=>({...row,order}));
 const projection=projectOwnedItemAlterations(actor.id,items,ordered,(item,row)=>({
  context:{actorId:actor.id,targetIds:[],source,actionId:'stat:item',traits:{},options:[],facts:{'effect:rank':ranks.get(row.stamp.acquisition.instanceId)!}},
  selectors:[],knownOptions:[],completeTraits:[],itemInstanceId:item.itemId
 }),{allowReviewedReplacement:true});
 if(projection.issues.length)return {weapons:actor.weapons,projection};
 return {projection,weapons:actor.weapons.map(w=>{
  if(!projection.trace.some(t=>t.itemId===w.id))return w;
  const item=projection.items.find(i=>i.itemId===w.id)!,potency=item.values['runes-potency']!,damageDice=item.values['damage-dice']!;
  return {...w,potency,attackBonus:replaceIncludedItemBonus(w.attackBonus,explicitRuneTier(w.potency)!,explicitRuneTier(potency)!),damageDice};
 })};
}
