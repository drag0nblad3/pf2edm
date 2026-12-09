import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {npcCombatStock} from './npcCombatInventory';
import {ownsPhysicalRoot} from './physicalWeaponModes';

/** Exact standalone thrown profiles whose Foundry melee action has no range
 * field, only a parameterized thrown trait. The carried item's explicit
 * quantity is owned by npcCombatInventory. Reuse the existing draw/throw
 * resource settlement; no creature-specific attack executor. */
type Profile=Omit<WeaponAttack,'group'|'propertyRunes'|'loaded'>;
const rows=[{
 stock:npcCombatStock.dart,
 profile:{id:npcCombatStock.dart.weaponId,name:'Dart',attackBonus:8,
  damageDice:1,damageDie:4,damageBonus:-1,damageType:'piercing',isRanged:true,
  rangeIncrementFt:20,reachFt:5,reload:0,handsRequired:1,attackHands:1,
  traits:['agile','thrown 20'],damageComponents:[{formula:'1d4-1',type:'piercing'}],attackEffects:[]} satisfies Profile,
}];
export function standaloneThrownProfile(parentId:string):Profile|undefined{
 const row=rows.find(r=>r.stock.parentId===parentId);
 return row?structuredClone(row.profile):undefined;
}
export const isStandaloneThrownId=(id:string)=>rows.some(r=>r.profile.id===id);
export function reviewedStandaloneThrow(a:Combatant):WeaponAttack|undefined{
 const row=rows.find(r=>r.stock.parentId===a.monsterSaveRoot?.parentId);
 if(!row||!ownsPhysicalRoot(a,{parentId:row.stock.parentId,revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'}))return;
 const candidates=a.weapons.filter(w=>w.id===row.profile.id);
 if(candidates.length!==1)return;
 const w=candidates[0],s=row.profile,delta=w.attackBonus-s.attackBonus;
 if(![-2,0,2].includes(delta)||w.damageBonus!==s.damageBonus+delta||
  w.name!==s.name||w.group!=='other'||w.isRanged!==true||w.rangeIncrementFt!==s.rangeIncrementFt||
  w.reachFt!==s.reachFt||w.reload!==s.reload||w.handsRequired!==s.handsRequired||w.attackHands!==s.attackHands||
  w.damageDice!==s.damageDice||w.damageDie!==s.damageDie||w.damageType!==s.damageType||
  w.propertyRunes.length||w.attackEffects?.length||
  JSON.stringify(w.damageComponents)!==JSON.stringify(s.damageComponents)||
  JSON.stringify([...w.traits].sort())!==JSON.stringify([...s.traits].sort()))return;
 return w;
}
