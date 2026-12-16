import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-monster-standalone-thrown.json';
import {ownsPhysicalRoot} from './physicalWeaponModes';
type Profile=Omit<WeaponAttack,'group'|'propertyRunes'|'loaded'>;
export interface StandaloneThrownRecord {
 parentId:string;itemId:string|null;weaponId:string;name:string;quantity:number|null;initiallyReady:boolean;profile:Profile;
}
export const standaloneThrownRecords=catalog.records as unknown as readonly StandaloneThrownRecord[];
const byRoot=new Map(standaloneThrownRecords.map(r=>[r.parentId,r]));
export function standaloneThrownProfile(parentId:string):Profile|undefined{
 const row=byRoot.get(parentId);return row?structuredClone(row.profile):undefined;
}
export const standaloneThrownRecord=(parentId:string)=>byRoot.get(parentId);
export const isStandaloneThrownId=(id:string)=>standaloneThrownRecords.some(r=>r.weaponId===id&&r.quantity!==null);
export function reviewedStandaloneProfile(a:Combatant):WeaponAttack|undefined{
 const row=byRoot.get(a.monsterSaveRoot?.parentId??'');
 if(!row||!ownsPhysicalRoot(a,{parentId:row.parentId,revision:catalog.revision}))return;
 const candidates=a.weapons.filter(w=>w.id===row.weaponId);
 if(candidates.length!==1)return;
 const w=candidates[0],s=row.profile,delta=w.attackBonus-s.attackBonus;
 if(verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)===undefined||w.damageBonus!==s.damageBonus+delta||
  w.name!==s.name||w.group!=='other'||w.isRanged!==true||w.rangeIncrementFt!==s.rangeIncrementFt||
  w.reachFt!==s.reachFt||w.reload!==s.reload||w.handsRequired!==s.handsRequired||w.attackHands!==s.attackHands||
  w.damageDice!==s.damageDice||w.damageDie!==s.damageDie||w.damageType!==s.damageType||
  w.propertyRunes.length||w.attackEffects?.length||
  JSON.stringify(w.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))!==JSON.stringify(s.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))||
  JSON.stringify([...w.traits].sort())!==JSON.stringify([...s.traits].sort()))return;
 return w;
}

export function reviewedStandaloneThrow(a:Combatant):WeaponAttack|undefined{
 const row=standaloneThrownRecord(a.monsterSaveRoot?.parentId??'');
 return row?.quantity!=null?reviewedStandaloneProfile(a):undefined;
}
