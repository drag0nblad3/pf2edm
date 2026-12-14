import type {AttributeKey,ImportedFeat,WeaponAttack,WeaponGroup} from '../types/pf2e';
import {WEAPON_CATALOG} from '../data/characterBuilder/equipment';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {getClassWeaponRank} from './pf2eClassProgression';
import {mundaneWeaponProfile} from './inventoryWeapon';
const rows=[
 {key:'claws',sourceId:'feats:uMjczqcXuteoP7lf',name:'Claws',die:6,damageType:'slashing'},
 {key:'wings',sourceId:'feats:cJNRNyZbwVofYiUS',name:'Wing',die:4,damageType:'bludgeoning'},
] as const;
export function archetypeNaturalWeaponId(id:string){return rows.some(r=>id==='wpn-b-'+r.sourceId);}
export function archetypeNaturalWeapons(feats:readonly ImportedFeat[],className:string,level:number,mods:Record<AttributeKey,number>,group:WeaponGroup|undefined,subclass:string|undefined,thief:boolean):WeaponAttack[]{
 const fist=WEAPON_CATALOG.find(w=>w.id==='fist');
 if(!fist)return [];
 const rank=getClassWeaponRank(className,level,'unarmed','brawling',group,subclass);
 return rows.flatMap(r=>ownedArchetypeGrant({side:'pc',level,feats},r.key)?[
 mundaneWeaponProfile({...fist,id:r.key,name:r.name,die:r.die,damageType:r.damageType,traits:['Agile','Finesse','Unarmed']},'wpn-b-'+r.sourceId,className,level,mods,rank,thief)]:[]);
}
