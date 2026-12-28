import {CONSTRUCT_INNOVATION,ownedPrototype,isOwnedConstructInnovation} from './constructCompanion';
import type {CharacterSheet,Combatant,DailyResources,WeaponAttack,InventoryItemEntry} from '../../../types/pf2e';
import {ARMOR_INNOVATION,ownedArmorInnovation,wornArmorInnovationId} from './inventorArmorInnovation';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {normalizeTraits} from '../traits/traitRegistry';
import {equipmentWeaponRange,lookupEquipment} from '../../equipmentCompendium';

export const INNOVATION='class-features:jIAgXe2FetAKBwt7';
export const WEAPON_INNOVATION='class-features:bok3P78CMchFibxC';
export const ENTANGLING_FORM='class-features:Z1au5zxYcjZvdQpd';
export const CLOCKWORK_CELERITY='feats:dxUbA1dUEcVHnU5s';
export const UNSTABLE_EFFECT='innovation.unstable-check';
/** Feats whose action has the unstable trait. */
export const MEGATON_STRIKE='feats:BEqXsP6UqARzpEFD',WUKONG_EXTENSION='feats:aJBnBvbwqxQRhNZF',OIL_FIRE='feats:cexPKeX0kBKGd2TR',EXPLOSIVE_LEAP='feats:UVsMJwHpQHjVZLTK';
export const UNSTABLE_FEATS:ReadonlySet<string>=new Set(['feats:hlX7jYoS1s6srZC2','feats:cgHpgpUeZdMXyCY4','feats:obGGzuPcgO5Xiz6P',MEGATON_STRIKE,WUKONG_EXTENSION,OIL_FIRE,EXPLOSIVE_LEAP,CLOCKWORK_CELERITY]);
export const EXPLODE='actions:naKVqd8POxcnGclz';
export const DYNAMIC_WEIGHTING='class-features:O9wpXEKtKYJOMIlK';
export const COMPLEX_SIMPLICITY='class-features:qIOKqT93h6CX6V4k';
export const BLUNT_SHOT='class-features:O3r84Uv6HytaSIbX';
type Physical='bludgeoning'|'piercing'|'slashing';
const physical=['bludgeoning','piercing','slashing'] as const;
const short={bludgeoning:'B',piercing:'P',slashing:'S'} as const;
type Modification=typeof ENTANGLING_FORM|typeof DYNAMIC_WEIGHTING|typeof COMPLEX_SIMPLICITY|typeof BLUNT_SHOT;
type WeaponModificationChoice={id:Modification;name:string;label:string;types:readonly Physical[]};
export const weaponModificationChoices:readonly WeaponModificationChoice[]=[
 {id:ENTANGLING_FORM,name:'Entangling Form',label:'Weapon Innovation — primary melee weapon (Entangling Form)',types:[]},
 {id:BLUNT_SHOT,name:'Blunt Shot',label:'Weapon Innovation — primary ranged weapon (Blunt Shot)',types:[]},
 ...physical.map<WeaponModificationChoice>(t=>({id:DYNAMIC_WEIGHTING,name:'Dynamic Weighting',label:'Weapon Innovation — eligible one-handed melee weapon (Dynamic Weighting, versatile '+short[t]+')',types:[t]})),
 ...physical.flatMap((a,i)=>physical.slice(i+1).map<WeaponModificationChoice>(b=>({id:COMPLEX_SIMPLICITY,name:'Complex Simplicity',label:'Weapon Innovation — simple weapon (Complex Simplicity, versatile '+short[a]+' and '+short[b]+')',types:[a,b]}))),
];
export type WeaponInnovation={itemId:string;weaponId:string;documentId:string;modification:Modification;versatile?:readonly Physical[]};
export const MANIFOLD_ALLOY='class-features:y62b9R6RUBbkZECA',ATTACK_REFINER='class-features:ZcoOMwEY8FX7UzMo',DEADLY_STRIKE='class-features:KcK3d8zw0bCEoaEG',ENHANCED_DAMAGE='class-features:KmFz27FVNXYWwgIc',EXTENSIBLE_WEAPON='class-features:YQs4G9YK3VskY2F6',IMPOSSIBLE_ALLOY='class-features:2xVLO3JDe4gYlqv4',MOMENTUM_ENHANCER='class-features:g9UMdKV1TxNdhpDO';
export const AERODYNAMIC_CONSTRUCTION='class-features:7Zw83ysONrNhJMr8';
export const ADVANCED_RANGEFINDER='class-features:P1GbGEePC8zDi8K4',OMNIRANGE_STABILIZERS='class-features:GoMoEtTu9uP7nxkg';
const weaponBreakthrough='class-features:78HIjRbGoONMpF31',weaponRevolution='class-features:tXbadIT3LzwuSR19';
type WeaponChoiceRecord=Pick<NonNullable<Combatant['feats']>[number],'publishedFeatSourceId'>;
export function weaponProgressionChoices(owned:readonly WeaponChoiceRecord[],level:number){
 const ids=new Set(owned.map(f=>f.publishedFeatSourceId));
 if(!ids.has(WEAPON_INNOVATION))return [];
 const melee=ids.has(ENTANGLING_FORM)||ids.has(DYNAMIC_WEIGHTING);
 const ranged=ids.has(BLUNT_SHOT); // exact initial choice guarantees a supported ranged weapon
 // Only offer melee-only choices where the initial acquisition itself
 // guarantees a melee weapon. Complex Simplicity may be ranged.
 const earlier=[{id:MANIFOLD_ALLOY,name:'Manifold Alloy'},...(melee?[{id:ENTANGLING_FORM,name:'Entangling Form'},{id:AERODYNAMIC_CONSTRUCTION,name:'Aerodynamic Construction'}]:[]),...(ranged?[{id:ADVANCED_RANGEFINDER,name:'Advanced Rangefinder'}]:[])];
 if(level===7)return earlier.filter(m=>!ids.has(m.id));
 if(level!==15)return [];
 return [...earlier,{id:ATTACK_REFINER,name:'Attack Refiner'},{id:DEADLY_STRIKE,name:'Deadly Strike'},{id:IMPOSSIBLE_ALLOY,name:'Impossible Alloy'},...(!ids.has(COMPLEX_SIMPLICITY)?[{id:ENHANCED_DAMAGE,name:'Enhanced Damage'}]:[]),...(melee?[{id:EXTENSIBLE_WEAPON,name:'Extensible Weapon'},{id:MOMENTUM_ENHANCER,name:'Momentum Enhancer'}]:[]),...(ranged?[{id:OMNIRANGE_STABILIZERS,name:'Omnirange Stabilizers'}]:[])].filter(m=>!ids.has(m.id));
}
function acquiredWeaponUpgrade(a:Owner,level:7|15){
 if(!selectedModification(a))return;
 const rows=weaponProgressionChoices(a.feats.filter(f=>f.level<level),level).filter(m=>ownsClassChoice(a,{className:'Inventor',level,parentId:level===7?weaponBreakthrough:weaponRevolution,choiceId:m.id}));
 return rows.length===1?rows[0].id:undefined;
}
function projectedUpgradeTraits(pc:CharacterSheet,w:WeaponAttack):WeaponAttack{
 const earlier=acquiredWeaponUpgrade(pc,7),upgrade=acquiredWeaponUpgrade(pc,15);
 let traits=[...w.traits],reachFt=w.reachFt,rangeIncrementFt=w.rangeIncrementFt;
 const add=(t:string)=>{if(!traits.some(x=>x.toLowerCase()===t.toLowerCase()))traits.push(t);};
 if(!w.isRanged){
  if(earlier===ENTANGLING_FORM||upgrade===ENTANGLING_FORM){add('Disarm');add('Grapple');add('Trip');}
  if(earlier===AERODYNAMIC_CONSTRUCTION||upgrade===AERODYNAMIC_CONSTRUCTION){add('Sweep');add('Versatile S');}
 }
 if(upgrade===ATTACK_REFINER){add('Backswing');add('Forceful');}
 if(upgrade===MOMENTUM_ENHANCER&&!w.isRanged&&w.reload===0)add('Agile');
 if(upgrade===DEADLY_STRIKE){
  const original=lookupEquipment(w.equipmentSourceId??'');
  const existing=normalizeTraits(original?.t??traits,'weapon').active.find(t=>t.id==='deadly')?.parameter;
  const die=existing?.kind==='dice'?Math.min(12,existing.sides+4):8;
  traits=traits.filter(t=>!/^deadly(?:\s|-)/i.test(t));
  traits.push('Deadly '+(existing?.kind==='dice'&&existing.count>1?existing.count:'')+'d'+die);
 }
 if(upgrade===EXTENSIBLE_WEAPON&&!w.isRanged){
  const original=lookupEquipment(w.equipmentSourceId??'');
  const nativeReach=normalizeTraits(original?.t??[],'weapon').active.find(t=>t.id==='reach');
  const baseReach=nativeReach?.parameter?.kind==='feet'?nativeReach.parameter.value:nativeReach?10:5;
  reachFt=Math.max(reachFt,baseReach+(nativeReach?10:5));
  traits=traits.filter(t=>!/^reach(?:\s|-|$)/i.test(t));traits.push('Reach');
 }
 // Use the original compendium range so repeated character projection
 // never compounds either upgrade. Both modifications may coexist.
 if(w.isRanged){
  const original=lookupEquipment(w.equipmentSourceId??'');
  const base=equipmentWeaponRange(original);
  const rangefinder=earlier===ADVANCED_RANGEFINDER||upgrade===ADVANCED_RANGEFINDER;
  const stabilizers=upgrade===OMNIRANGE_STABILIZERS;
  if(base!==undefined&&(rangefinder||stabilizers)){
   const hadVolley=normalizeTraits(original?.t??[],'weapon').inputs.some(t=>t.id==='volley');
   if(rangefinder)add('Backstabber');
   if(stabilizers&&hadVolley)traits=traits.filter(t=>!/^volley(?:\s|-|$)/i.test(t));
   rangeIncrementFt=base+(rangefinder?20:0)+(stabilizers&&!hadVolley?Math.max(50,base):0);
  }
 }
 return {...w,traits,reachFt,rangeIncrementFt};
}
export function innovationWeaponMaterialGrants(a:Combatant,w:WeaponAttack):readonly string[]{
 if(wieldedInnovation(a)?.id!==w.id)return [];
 const b=acquiredWeaponUpgrade(a as Combatant&Owner,7),r=acquiredWeaponUpgrade(a as Combatant&Owner,15);
 const manifold=b===MANIFOLD_ALLOY||r===MANIFOLD_ALLOY;
 return [...(r===IMPOSSIBLE_ALLOY?['abysium','adamantine','djezet','inubrix','noqual','orichalcum','siccatite']:[]),...(manifold?['cold-iron','silver']:[])];
}
type Owner=Pick<CharacterSheet,'id'|'className'|'level'|'feats'>;
function selectedModification(pc:Owner){
 const matches=weaponModificationChoices.filter(m=>ownsClassChoice(pc,{className:'Inventor',level:1,parentId:INNOVATION,choiceId:WEAPON_INNOVATION,action:{id:m.id,cost:'passive'}}));
 const ids=new Set(matches.map(m=>m.id));if(ids.size!==1)return;
 const extra=pc.feats.find(f=>f.publishedFeatSourceId===matches[0].id)?.extra;
 return matches.find(m=>m.types.length===0?!extra:extra===m.types.join(','));
}
function currentModification(pc:Owner,i:WeaponInnovation){
 const m=selectedModification(pc);
 return m&&m.id===i.modification&&JSON.stringify(m.types)===JSON.stringify(i.versatile??[])?m:undefined;
}
function eligibleWeapon(w:WeaponAttack){
 const item=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 return !!item&&item.type==='weapon'&&item.l===0&&item.ra==='common'&&['ORC','OGL'].includes(item.license)&&
 ['simple','martial'].includes(w.weaponCategory??item.category??'')&&!w.traits.some(t=>['unarmed','consumable'].includes(t.toLowerCase()));
}
/** Validate against the unmodified source, not traits previously projected
 * onto this weapon. No implicit choice of a redundant alternate damage type. */
function modificationEligible(w:WeaponAttack,m:WeaponModificationChoice){
 if(!eligibleWeapon(w))return false;
 const item=lookupEquipment(w.equipmentSourceId!)!;
 const damage=item.stats.damage as {damageType?:string;die?:string}|undefined;
 const types=normalizeTraits(item.t,'weapon');
 const base=damage?.damageType;
 const original=new Set([base,...types.active.flatMap(t=>t.id==='versatile'&&t.parameter?.kind==='damage-type'?[t.parameter.value]:[])]);
 if(m.id===ENTANGLING_FORM)return !w.isRanged;
 if(m.id===BLUNT_SHOT)return w.isRanged&&['piercing','bludgeoning'].includes(base??'')&&Number.isSafeInteger(w.rangeIncrementFt)&&w.rangeIncrementFt!>0&&!types.inputs.some(t=>['thrown','combination','capacity','repeating','scatter'].includes(t.id));
 if(m.types.some(t=>original.has(t)))return false;
 if(m.id===COMPLEX_SIMPLICITY)return item.category==='simple'&&m.types.length===2&&/^d(4|6|8|10|12)$/.test(damage?.die??'')&&!types.inputs.some(t=>['two-hand','thrown','fatal-aim','combination'].includes(t.id));
 // This initial slice excludes thrown weapons (tethered), existing two-hand
 // profiles and unsupported grip traits rather than overwrite them.
 return !w.isRanged&&item.usage==='held-in-one-hand'&&
  !types.inputs.some(t=>['agile','attached','attached-to-shield','free-hand','thrown','two-hand'].includes(t.id))&&
  /^d(4|6|8|10)$/.test(damage?.die??'')&&
  (m.types[0]==='bludgeoning'||original.has('bludgeoning'));
}
/** One explicitly selected primary weapon, one exact modification grant.
 * No lookup by displayed weapon name and no modification of secondary copies. */
export function initialWeaponInnovation(pc:CharacterSheet,primaryWeaponId:string):WeaponInnovation|undefined{
 const m=selectedModification(pc);if(pc.source!=='builder'||!m)return;
 const w=pc.weapons.find(w=>w.id===primaryWeaponId);
 const rows=pc.inventory?.filter(i=>i.linkedWeaponId===primaryWeaponId)??[];
 if(!w||!modificationEligible(w,m)||rows.length!==1||rows[0].equipmentSourceId!==w.equipmentSourceId||rows[0].quantity!==1)return;
 return {itemId:rows[0].id,weaponId:w.id,documentId:w.equipmentSourceId!,modification:m.id,...(m.types.length?{versatile:m.types}:{})};
}
export function projectWeaponInnovation(pc:CharacterSheet):WeaponInnovation|undefined{
 const i=pc.weaponInnovation;
 const m=i&&currentModification(pc,i);if(!i||!m)return;
 const rows=pc.inventory?.filter(row=>row.id===i.itemId)??[],w=pc.weapons.filter(w=>w.id===i.weaponId);
 if(rows.length!==1||w.length!==1||rows[0].linkedWeaponId!==i.weaponId||rows[0].equipmentSourceId!==i.documentId||rows[0].quantity!==1||
 rows[0].category!=='weapon'||rows[0].carryState==='dropped'||w[0].equipmentSourceId!==i.documentId||!modificationEligible(w[0],m))return;
 return i;
}
/** Reject an otherwise valid tagged choice that failed physical acquisition.
 * Preview sheets can stay incomplete while the user changes gear. */
export function innovationConstructionIssue(pc:CharacterSheet):string|undefined{
 if(pc.className!=='Inventor'||pc.source!=='builder')return;
 const choices=pc.feats.filter(f=>f.publishedFeatSourceId===WEAPON_INNOVATION||f.publishedFeatSourceId===ARMOR_INNOVATION||f.publishedFeatSourceId===CONSTRUCT_INNOVATION);
 if(choices.length!==1)return 'Choose exactly one supported innovation.';
 if(choices[0].publishedFeatSourceId===WEAPON_INNOVATION&&!projectWeaponInnovation(pc))return 'Choose a compatible primary weapon and modification. Versatile choices must add a damage type the weapon cannot already deal.';
 if(choices[0].publishedFeatSourceId===CONSTRUCT_INNOVATION&&!pc.companions?.some(c=>ownedPrototype(pc,c)))return 'The chosen construct innovation could not be acquired.';
 if(choices[0].publishedFeatSourceId===ARMOR_INNOVATION&&!ownedArmorInnovation(pc))return 'The selected armor innovation could not be acquired. Choose a supported suit and modification.';
}
export function innovationWeaponTraits(pc:CharacterSheet,w:WeaponAttack):WeaponAttack{
 const i=projectWeaponInnovation(pc);
 if(i?.weaponId!==w.id)return w;
 const extra:string[]=i.modification===ENTANGLING_FORM?['Disarm','Grapple','Trip']:i.modification===BLUNT_SHOT?['Concussive','Ranged Trip']:(i.versatile??[]).map(t=>'Versatile '+short[t]);
 if(i.modification===DYNAMIC_WEIGHTING){
  const die=(lookupEquipment(i.documentId)?.stats.damage as {die:string}).die;
  extra.push('Two-Hand d'+(Number(die.slice(1))+2));
 }
 const traits=[...w.traits];for(const trait of extra)if(!traits.some(t=>t.toLowerCase()===trait.toLowerCase()))traits.push(trait);
 return projectedUpgradeTraits(pc,{...w,traits});
}
/** A persistent upgrade is a live base-dice contribution, not a second
 * stored weapon die. The shared resolver deduplicates size-step changes. */
export function innovationWeaponDieStep(a:Combatant,w:WeaponAttack){
 const i=a.weaponInnovation;
 if(!i||wieldedInnovation(a)?.id!==w.id||i.documentId!==w.equipmentSourceId)return [];
 const source=i.modification===COMPLEX_SIMPLICITY?COMPLEX_SIMPLICITY:acquiredWeaponUpgrade(a as Combatant&Owner,15)===ENHANCED_DAMAGE?ENHANCED_DAMAGE:undefined;
 return source?[{id:source+'/weapon-die-step',priority:0,mode:'upgrade' as const}]:[];
}
export function isInnovationStartingGrant(pc:CharacterSheet,item:InventoryItemEntry){
 const i=projectWeaponInnovation(pc);
 return i?.itemId===item.id&&item.linkedWeaponId===i.weaponId&&item.itemLevel===0;
}
export function wieldedInnovation(a:Combatant):WeaponAttack|undefined{
 if(a.side!=='pc'||a.masterCombatantId||a.defeated||!a.weaponInnovation)return;
 const i=a.weaponInnovation,m=currentModification({id:a.id,className:a.className??'',level:a.level,feats:a.feats??[]},i),rows=a.weapons.filter(w=>w.id===i.weaponId&&w.equipmentSourceId===i.documentId),w=rows[0];
 return rows.length===1&&m&&w&&modificationEligible(w,m)&&(a.heldWeaponHands?.[w.id]??0)>=(w.attackHands??w.handsRequired??1)?w:undefined;
}

/** Common physical item authority for weapon and worn armor activities. */
/** Exact acquired innovation, not a trait copied onto a different item. */
export function ownedBluntShot(a:Combatant,w:WeaponAttack){
 return a.weaponInnovation?.modification===BLUNT_SHOT&&wieldedInnovation(a)?.id===w.id&&w.equipmentSourceId===a.weaponInnovation.documentId&&w.isRanged;
}
/** Variable Core (inventor L1): the damage type of Explode and of an innovation that blows up. */
export const VARIABLE_CORE='feats:4KkzwOu2OKYLKSXQ';
export const VARIABLE_CORE_TYPES=['Acid','Cold','Electricity'] as const;
export function innovationCoreType(owner:Pick<Combatant,'side'|'className'|'level'|'feats'>):string{
 const extra=owner.feats?.find(f=>f.publishedFeatSourceId===VARIABLE_CORE)?.extra;
 return acquiredClassFeat(owner,'inventor','variable core',1)&&VARIABLE_CORE_TYPES.some(t=>t===extra)?extra!.toLowerCase():'fire';
}
export function activeInnovationItemId(a:Combatant):string|undefined{
 if(a.defeated)return;
 return wieldedInnovation(a)?a.weaponInnovation?.itemId:wornArmorInnovationId(a);
}
/** Stable owner-ledger identity shared by encounter and recovery paths.
 * Prefix separates independent companion IDs from equipment instance IDs. */
export function constructInnovationResourceId(companionId:string){return 'construct:'+companionId;}
/** Only an already-paid delegated action may continue after owner defeat. */
export function activeConstructInnovation(state:readonly Combatant[],owner:Combatant,settlingPaidAction=false){
 if(owner.defeated&&!settlingPaidAction)return;
 const construct=state.find(c=>isOwnedConstructInnovation(state,owner,c));
 if(!construct||construct.defeated||construct.currentHp<=0||!construct.id.startsWith('comb-comp-')||construct.id.length==='comb-comp-'.length)return;
 return {construct,itemId:constructInnovationResourceId(construct.id.slice('comb-comp-'.length))};
}
export function retuneInnovation(pc:CharacterSheet,daily:DailyResources|undefined):DailyResources|undefined{
 const prototype=pc.companions?.find(c=>ownedPrototype(pc,c)&&!c.constructDestroyed&&(c.currentHp??c.maxHp)>0);
 const itemId=projectWeaponInnovation(pc)?.itemId??ownedArmorInnovation(pc)?.id??(prototype?constructInnovationResourceId(prototype.id):undefined);
 if(!itemId||daily?.unstableInnovationItemId!==itemId)return daily;
 const next={...daily};delete next.unstableInnovationItemId;return next;
}
export function planInnovationRetuning(eligible:readonly CharacterSheet[],daily:Readonly<Record<string,DailyResources>>,busyPcId?:string){
 const retuning=eligible.filter(p=>p.id!==busyPcId&&retuneInnovation(p,daily[p.id])!==daily[p.id]);
 return {ids:new Set(retuning.map(p=>p.id)),note:retuning.length?retuning.map(p=>p.name).join(', ')+' retune innovation':undefined,apply:(prev:Record<string,DailyResources>)=>{
  const next={...prev};for(const p of retuning)next[p.id]=retuneInnovation(p,prev[p.id])??prev[p.id];return next;
 }};
}
