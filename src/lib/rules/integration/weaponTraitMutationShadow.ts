import type {CharacterSheet,WeaponAttack} from '../../../types/pf2e';
import type {RuleIssue} from '../core/contracts';
import type {RuntimeContext} from '../core/runtimeOwnership';
import {projectOwnedItemSets,type ItemSetBase,type OwnedItemSetMutation} from '../core/ownedItemSets';
import {computeMAP} from '../../pf2eRules';
import {sneakAttackWeaponEligible} from './sneakAttack';
import {weaponTraitProfile,type WeaponTraitFacts,type WeaponAttackHistory} from '../traits/weaponProfile';
import {normalizeTrait} from '../traits/traitRegistry';

type NativeObservation={map:number;sneakAttackEligible:boolean;history:ReturnType<typeof weaponTraitProfile>['history']};
/** Only these transitions currently have a reviewed narrow consumer path.
 * Finesse/brutal alter attribute-derived attack totals; reach/range/grip
 * require geometry and item statistics. Do not pass these into combat. */
const supported=new Set(['agile','sweep','forceful','backswing']);
export type WeaponTraitShadowResult=
 | {ok:true;before:NativeObservation;after:NativeObservation;trace:ReturnType<typeof projectOwnedItemSets>['trace']}
 | {ok:false;issues:readonly RuleIssue[]};
/** Observe native consumers on an ephemeral copy of the exact campaign
 * weapon record. This never writes a projected weapon or activates a feat.
 * Other-tags have no complete native weapon base and cannot be supplied here. */
export function observeWeaponTraitMutation(
 sheet:Pick<CharacterSheet,'id'|'weapons'>,weaponId:string,provenance:'fresh-native'|'unknown'|'baked',
 rows:readonly OwnedItemSetMutation[],scopeFor:(item:ItemSetBase,row:OwnedItemSetMutation)=>RuntimeContext|undefined,
 facts:WeaponTraitFacts,history:readonly WeaponAttackHistory[],previousAttacks:number,isFlurryTarget=false
):WeaponTraitShadowResult{
 const reject=(code:string,message:string):WeaponTraitShadowResult=>({ok:false,issues:[{code,ruleId:weaponId,message}]});
 if(provenance!=='fresh-native'||!sheet.id||!Array.isArray(sheet.weapons)||
   sheet.weapons.some(w=>!w||typeof w.id!=='string'||!w.id.trim()||!Array.isArray(w.traits)||w.traits.some(t=>typeof t!=='string'))||
   new Set(sheet.weapons.map(w=>w.id)).size!==sheet.weapons.length)
   return reject('invalid-weapon-inventory','Fresh campaign weapon records with unique IDs required');
 const weapon=sheet.weapons.find(w=>w.id===weaponId);
 if(!weapon||facts.actorId!==sheet.id||facts.weaponId!==weaponId||!Number.isSafeInteger(previousAttacks)||previousAttacks<0)
   return reject('unbound-weapon-observation','Exact owner, weapon and attack count required');
 if(rows.some(r=>r.stamp.acquisition.ownerId!==sheet.id||r.target.ownerId!==sheet.id||r.target.itemId!==weaponId||
    r.target.scope!=='weapon'||r.property!=='traits'||!supported.has(normalizeTrait(r.token,'weapon').id)))
   return reject('unsupported-weapon-transition','Only reviewed selected-weapon membership transitions may reach this observation');
 // Never use empty other-tags as predicate completeness. Only the caller's
 // reviewed scope supplies predicate facts; this adapter exposes no tag options.
 const item:ItemSetBase={ownerId:sheet.id,itemId:weapon.id,scope:'weapon',provenance:'fresh-native',traits:weapon.traits,otherTags:[]};
 const projected=projectOwnedItemSets(sheet.id,[item],rows,scopeFor);
 if(projected.issues.length)return {ok:false,issues:projected.issues};
 const read=(w:WeaponAttack):NativeObservation=>({
   map:computeMAP(previousAttacks,w.traits,isFlurryTarget),
   sneakAttackEligible:sneakAttackWeaponEligible(w),
   history:weaponTraitProfile(w.traits,facts,history).history
 });
 return {ok:true,before:read(weapon),after:read({...weapon,traits:[...projected.items[0].traits]}),trace:projected.trace};
}
