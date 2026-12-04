import type {CharacterSheet,WeaponAttack} from '../../../types/pf2e';
import {weaponHands} from '../../playerRules';
import {explicitRuneTier} from './equipmentProvenance';
/** Exact archive base equipment:FNDq4NFSN0g2HKWO is +1, no striking.
 * Accept only a single inventory entry with an unambiguous fundamental label.
 * No inferred rune effects from additional words or multiple copies. */
export function handwrapsFundamentalRunes(name:string){
 const match=name.trim().match(/^(?:\+([1-3])\s+)?(?:(major striking|greater striking|striking)\s+)?handwraps of mighty blows$/i);
 if(!match)return undefined;
 const potency=Number(match[1]??1) as 1|2|3;
 const label=match[2]?.toLowerCase();
 const striking=label==='major striking'?3:label==='greater striking'?2:label==='striking'?1:0;
 if(label&&!match[1])return undefined;
 return {potency,striking} as const;
}
export function ownedEidolonHandwraps(pc:Pick<CharacterSheet,'equipment'>):string[]{
 return pc.equipment.filter(n=>handwrapsFundamentalRunes(n)&&pc.equipment.filter(m=>m.trim().toLowerCase()===n.trim().toLowerCase()).length===1);
}
export function eligibleEidolonWeapon(w:WeaponAttack):boolean {
 const p=explicitRuneTier(w.potency),s=explicitRuneTier(w.striking);
 return !!w.id&&weaponHands(w)>0&&p!==undefined&&p>0&&s!==undefined&&w.damageDice===s+1;
}

/** A selection is a confirmation, not proof of independent physical ownership.
 * Reject contradictory alternatives, duplicate records and unrecognized runes. */
export function confirmedEidolonInvestment(pc:Pick<CharacterSheet,'className'|'equipment'|'weapons'|'eidolonInvestedWeaponId'|'eidolonInvestedHandwraps'>){
 if(typeof pc.className!=='string'||pc.className.trim().toLowerCase()!=='summoner'||(pc.eidolonInvestedWeaponId&&pc.eidolonInvestedHandwraps))return;
 if(pc.eidolonInvestedHandwraps){
  const label=pc.eidolonInvestedHandwraps;
  if(!ownedEidolonHandwraps(pc).includes(label))return;
  return {kind:'handwraps' as const,id:label,slot:'worngloves'};
 }
 if(pc.eidolonInvestedWeaponId){
  const w=pc.weapons.filter(w=>w.id===pc.eidolonInvestedWeaponId);
  if(w.length===1&&eligibleEidolonWeapon(w[0]))return {kind:'weapon' as const,id:w[0].id,slot:undefined};
 }
}
