import type { WeaponAttack } from '../../../types/pf2e';
import type { RuleIssue } from '../core/contracts';
import type { ReviewedChoiceAlternative, ReviewedOwnedWeaponFilter } from '../core/reviewedGrantInventory';
import { isRecord } from '../core/predicates';
import { normalizeTrait, normalizeTraits } from '../traits/traitRegistry';
import { lookupEquipment } from '../../equipmentCompendium';
import { characterSourceRevision } from '../../characterSourceFacts';

type Owner={readonly id:string;readonly sourceCharacterId?:string;readonly weapons?:readonly WeaponAttack[]};
type Result={readonly alternatives:readonly ReviewedChoiceAlternative[];readonly issues:readonly RuleIssue[]};
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const categories=new Set(['simple','martial','advanced']);
const keys=new Set(['kind','revision','categories','attackMode','allTraits','anyTraits','excludedTraits']);
const traitKey=(raw:string)=>{const t=normalizeTrait(raw,'weapon');return t.status==='recognized'?JSON.stringify([t.id,t.parameter??null]):undefined;};
const traitList=(v:unknown):v is readonly string[]=>Array.isArray(v)&&v.length>0&&v.length<=128&&
 Array.from(v).every(t=>text(t)&&traitKey(t)!==undefined)&&new Set(v.map(traitKey)).size===v.length;
export function isReviewedOwnedWeaponFilter(value:unknown):value is ReviewedOwnedWeaponFilter{
 if(!isRecord(value)||Object.keys(value).some(k=>!keys.has(k))||value.kind!=='owned-weapon-cohort'||!text(value.revision)||
  (value.attackMode!==undefined&&value.attackMode!=='melee'&&value.attackMode!=='ranged'))return false;
 if(value.categories!==undefined&&(!Array.isArray(value.categories)||!value.categories.length||
   !Array.from(value.categories).every(c=>text(c)&&categories.has(c))||new Set(value.categories).size!==value.categories.length))return false;
 for(const key of ['allTraits','anyTraits','excludedTraits'] as const)if(value[key]!==undefined&&!traitList(value[key]))return false;
 return true;
}
/** The selected string is an inert exact native item identity, not a UUID
 * of an item to grant. It includes the durable parent owner so combat
 * encounter rebasing does not change the choice. Never parse display names
 * or infer an equipment ID from a weapon template. */
export function ownedWeaponChoiceValue(owner:Pick<Owner,'id'|'sourceCharacterId'>,weapon:Pick<WeaponAttack,'id'|'equipmentSourceId'>):string|undefined{
 const parent=owner.sourceCharacterId??owner.id;
 if(!text(parent)||!text(weapon.id)||!text(weapon.equipmentSourceId))return undefined;
 return JSON.stringify(['owned-weapon',parent,weapon.id,weapon.equipmentSourceId]);
}
/** Query only the actual native weapon inventory. Unarmed/temporary
 * attack rows cannot become items. A potentially eligible row with missing
 * exact source identity blocks the query rather than silently vanishing.
 * This deliberately does not cover armor, consumables, inventory strings,
 * arbitrary ownedItems predicates, or held/equipped state.
 */
export function resolveReviewedOwnedWeaponChoice(owner:Owner,filter:unknown,revision:string,occurrenceId:string):Result{
 const fail=(code:string,message:string):Result=>({alternatives:[],issues:[{code,ruleId:occurrenceId,message}]});
 if(!isReviewedOwnedWeaponFilter(filter))return fail('unsupported-owned-item-filter','Only typed owned weapon filters supported');
 if(filter.revision!==revision||revision!==characterSourceRevision)return fail('stale-owned-item-filter','Pinned source revision required');
 const weapons=owner.weapons;
 if(!text(owner.id)||!text(owner.sourceCharacterId??owner.id)||!Array.isArray(weapons)||weapons.length>4096||
    Array.from(weapons).some(w=>!w||!text(w.id))||new Set(weapons.map(w=>w.id)).size!==weapons.length)
  return fail('unknown-owned-weapon-inventory','Unique authoritative current weapon snapshot required');
 const all=(filter.allTraits??[]).map(traitKey),any=(filter.anyTraits??[]).map(traitKey),excluded=(filter.excludedTraits??[]).map(traitKey);
 const requested=[...(filter.allTraits??[]),...(filter.anyTraits??[]),...(filter.excludedTraits??[])].map(t=>normalizeTrait(t,'weapon').id);
 const alternatives:ReviewedChoiceAlternative[]=[];
 for(const w of weapons){
  // These explicit native markers describe generated attacks rather than
  // independently owned physical weapons. Unarmed attacks are never items.
  if(w.weaponCategory==='unarmed'||w.bestialRageAttack===true||w.requiresStance!==undefined||w.requiresBeastkinHybrid===true)continue;
  if(!Array.isArray(w.traits)||!Array.from(w.traits).every(text))
   return fail('unknown-owned-weapon-traits','Weapon traits missing: '+w.id);
  const normalized=normalizeTraits(w.traits,'weapon');
  if(normalized.active.some(t=>t.id==='unarmed'))continue;
  if(!w.weaponCategory||!categories.has(w.weaponCategory)||typeof w.isRanged!=='boolean')
   return fail('unknown-owned-weapon-category','Physical weapon classification missing: '+w.id);
  if(filter.categories&&!filter.categories.includes(w.weaponCategory))continue;
  if(filter.attackMode!==undefined&&(w.isRanged?'ranged':'melee')!==filter.attackMode)continue;
  if(normalized.conflicts.some(id=>requested.includes(id))||
    normalized.inputs.some(t=>requested.includes(t.id)&&t.status!=='recognized'))
   return fail('unknown-owned-weapon-traits','Requested trait membership is ambiguous: '+w.id);
  const active=new Set(normalized.active.map(t=>JSON.stringify([t.id,t.parameter??null])));
  if(all.some(t=>!active.has(t!))||(any.length&&!any.some(t=>active.has(t!)))||excluded.some(t=>active.has(t!)))continue;
  const value=ownedWeaponChoiceValue(owner,w);
  const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
  if(!value||!source||source.type!=='weapon'||source.category!==w.weaponCategory)
   return fail('unresolved-owned-weapon','Exact current weapon instance and published physical source required: '+w.id);
  alternatives.push({value});
 }
 return {alternatives:alternatives.sort((a,b)=>String(a.value).localeCompare(String(b.value))),issues:[]};
}
