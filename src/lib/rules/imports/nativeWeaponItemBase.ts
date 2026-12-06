import type {CharacterSheet,WeaponAttack} from '../../../types/pf2e';
import {projectOwnedItemAlterations,type FreshItemBase,type ItemTarget,type ItemProjection,type OwnedItemAlteration} from '../core/ownedItemAlterations';
import type {RuntimeContext} from '../core/runtimeOwnership';
import {normalizeTraits} from '../traits/traitRegistry';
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

/** A fresh native weapon record must predate grip, active effects and compiled
 * contributions. This adapter exposes only the explicit die and range fields.
 * It never uses a name, extrapolates an absent range, or changes a saved item.
 * Attack bonuses/runes and the number of dice are owned by their existing
 * reconciliation path, not by this narrow projection. */
export function projectNativeWeaponProperties(sheet:Pick<CharacterSheet,'id'|'weapons'>,
 provenance:'fresh-native'|'unknown'|'baked',rows:readonly OwnedItemAlteration[],
 scopeFor:(item:FreshItemBase,row:OwnedItemAlteration)=>RuntimeContext|undefined):
 {readonly weapons:readonly WeaponAttack[];readonly projection:ItemProjection}{
 const items:FreshItemBase[]=[];
 const fail=(code:string,message:string)=>({weapons:sheet.weapons,projection:{items,trace:[],nativeOwnedOccurrenceIds:[],issues:[{code,ruleId:sheet.id,message}]}});
 if(Array.isArray(sheet.weapons)&&sheet.weapons.some(w=>w&&Array.isArray(w.traits)&&w.traits.some(t=>typeof t!=='string')))
  return fail('invalid-weapon-traits','Complete explicit weapon trait membership required');
 const validated=nativeWeaponPotencyInventory(sheet,provenance);
 if(validated.issues.length)return {weapons:sheet.weapons,projection:{items,trace:[],nativeOwnedOccurrenceIds:[],issues:validated.issues}};
 const legalFace=(n:unknown):n is number=>typeof n==='number'&&[4,6,8,10,12].includes(n);
 const observed=new Map<string,{twoHandIndex:number;twoHandFaces:number|null}>();
 for(const w of sheet.weapons){
  if(!Array.isArray(w.traits)||w.traits.some(t=>typeof t!=='string'))return fail('invalid-weapon-traits','Complete explicit weapon trait membership required');
  const normalized=normalizeTraits(w.traits,'weapon');
  if(w.handsRequired!==1&&w.handsRequired!==2||normalized.inputs.some(t=>t.id==='unarmed')||w.bestialRageAttack)continue;
  const candidates=normalized.inputs.map((t,i)=>({t,i})).filter(({t})=>t.id==='two-hand');
  const values:Partial<Record<'damage-dice-faces'|'range-increment',number>>={};
  let weaponDamageProfile:FreshItemBase['weaponDamageProfile'];
  if(legalFace(w.damageDie)&&candidates.length<=1&&!normalized.conflicts.includes('two-hand')){
   const candidate=candidates[0],parameter=candidate?.t.parameter;
   if(!candidate||(candidate.t.status==='recognized'&&parameter?.kind==='dice'&&parameter.count===1&&legalFace(parameter.sides))){
    const twoHandFaces=parameter?.kind==='dice'?parameter.sides:null;
    values['damage-dice-faces']=w.damageDie;
    weaponDamageProfile={twoHandFaces};
    observed.set(w.id,{twoHandIndex:candidate?.i??-1,twoHandFaces});
   }
  }
  // A separate range trait is higher precedence in native consumers. Do not
  // claim parity when the raw range field does not govern the attack.
  if(w.isRanged&&typeof w.rangeIncrementFt==='number'&&Number.isSafeInteger(w.rangeIncrementFt)&&
   w.rangeIncrementFt>0&&w.rangeIncrementFt<=10000&&
   !normalized.inputs.some(t=>['range','range-increment','thrown'].includes(t.id)))
   values['range-increment']=w.rangeIncrementFt;
  items.push({ownerId:sheet.id,itemId:w.id,type:'weapon',provenance:'fresh-native',values,
   ...(weaponDamageProfile?{weaponDamageProfile}:{})});
 }
 if(rows.some(row=>!['damage-dice-faces','range-increment'].includes(row.property)))
  return fail('unsupported-native-weapon-property','Use the owning projection for other weapon properties');
 const projection=projectOwnedItemAlterations(sheet.id,items,rows,scopeFor);
 if(projection.issues.length)return {weapons:sheet.weapons,projection};
 const projected=new Map(projection.items.map(i=>[i.itemId,i]));
 const touched=new Set(projection.trace.map(t=>t.itemId));
 return {projection,weapons:sheet.weapons.map(w=>{
  const item=projected.get(w.id);
  if(!item||!touched.has(w.id))return w;
  const die=item.values['damage-dice-faces'];
  const range=item.values['range-increment'];
  const profile=observed.get(w.id);
  const twoHand=item.weaponDamageProfile?.twoHandFaces;
  const traits=profile&&profile.twoHandIndex>=0&&twoHand!==undefined&&twoHand!==null&&twoHand!==profile.twoHandFaces?
   w.traits.map((t,index)=>index===profile.twoHandIndex?'two-hand-d'+twoHand:t):w.traits;
  return {...w,...(die!==undefined?{damageDie:die}:{}),...(range!==undefined?{rangeIncrementFt:range}:{}),traits};
 })};
}
