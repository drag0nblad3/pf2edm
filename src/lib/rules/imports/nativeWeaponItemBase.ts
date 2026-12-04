import type {CharacterSheet} from '../../../types/pf2e';
import type {FreshItemBase,ItemTarget} from '../core/ownedItemAlterations';
import type {RuleIssue} from '../core/contracts';
import {explicitRuneTier} from './equipmentProvenance';

export interface NativeWeaponInventory {
 readonly ownerId:string;
 readonly items:readonly FreshItemBase[];
 readonly issues:readonly RuleIssue[];
}
/** Narrow shadow adapter for the existing campaign weapon records, not an
 * item-instance migration. The trusted caller must supply the unprojected
 * campaign sheet, never a combatant or post-effect sheet. Do not infer rune
 * tiers from labels or convert striking into a generic damage-dice property.
 * Armor, shields, ambiguous legacy items and unarmed attacks are not covered. */
export function nativeWeaponPotencyInventory(sheet:Pick<CharacterSheet,'id'|'weapons'>,
 provenance:'fresh-native'|'unknown'|'baked'):NativeWeaponInventory{
 const reject=(code:string,message:string):NativeWeaponInventory=>({ownerId:sheet.id,items:[],issues:[{code,ruleId:sheet.id,message}]});
 if(typeof sheet.id!=='string'||!sheet.id.trim()||provenance!=='fresh-native'||!Array.isArray(sheet.weapons))
  return reject('unknown-native-item-base','Unprojected campaign weapon snapshot required');
 if(sheet.weapons.some(w=>!w||typeof w.id!=='string'||!w.id.trim()||!Array.isArray(w.traits))||
  new Set(sheet.weapons.map(w=>w.id)).size!==sheet.weapons.length)
  return reject('ambiguous-native-item-identity','Unique native weapon IDs required');
 const items:FreshItemBase[]=[];
 for(const w of sheet.weapons){
  // A legacy inferred grip is not physical-item evidence.
  if(w.traits.some(t=>t.toLowerCase()==='unarmed')||w.handsRequired===0)continue;
  const potency=explicitRuneTier(w.potency);
  const known=(w.handsRequired===1||w.handsRequired===2)&&potency!==undefined;
  items.push({ownerId:sheet.id,itemId:w.id,type:'weapon',provenance:known?'fresh-native':'unknown',
   values:known?{'runes-potency':potency}:{}});
 }
 return {ownerId:sheet.id,items,issues:[]};
}
/** Selection is a trusted caller decision, not acquisition or feat eligibility.
 * Unknown, foreign or stale targets cannot be promoted from name matches. */
export function bindNativeWeaponPotencyTarget(inventory:NativeWeaponInventory,selection:ItemTarget):FreshItemBase|undefined{
 if(inventory.issues.length||selection.type!=='weapon'||selection.ownerId!==inventory.ownerId)return;
 const matches=inventory.items.filter(i=>i.ownerId===selection.ownerId&&i.itemId===selection.itemId&&i.type===selection.type);
 if(matches.length!==1||matches[0].provenance!=='fresh-native'||explicitRuneTier(matches[0].values['runes-potency'])===undefined)return;
 return matches[0];
}
