import type {Combatant,WeaponAttack} from '../../../types/pf2e';

/** Shared weapon predicate for Sneak Attack, Sly Striker, and Devise a
 * Stratagem. The pinned equipment archive distinguishes a ranged weapon
 * with bare "thrown" from a melee weapon with a distance-bearing thrown
 * trait (e.g. "thrown-20"). The latter still requires agile or finesse
 * in ranged mode. Do not infer categories from weapon names. */
export function sneakAttackWeaponEligible(weapon:WeaponAttack):boolean {
 const traits=weapon.traits.map(t=>t.trim().toLowerCase());
 const agileOrFinesse=traits.includes('agile')||traits.includes('finesse');
 const thrownMelee=traits.some(t=>/^thrown(?:-|\s+)\d+(?:\s*(?:ft\.?|feet))?$/.test(t));
 return agileOrFinesse||weapon.isRanged&&!thrownMelee;
}

/** Builder labels include "Racket"; imported feature names may not. Accept
 * only the exact known short or suffixed choice, never substring matches. */
export function rogueRacketName(value:string|undefined):string{
 return (value??'').trim().toLowerCase().replace(/\s+racket$/,'');
}

/** Remaster Ruffian: expands (rather than restricts) ordinary Sneak Attack.
 * Only source-known weapon categories qualify. Normal grip-adjusted die is
 * used, not the temporary fatal critical die or number of striking dice. */
export function rogueSneakAttackWeaponEligible(actor:Pick<Combatant,'side'|'className'|'level'|'playerSubclass'>,weapon:WeaponAttack,normalDie:number):boolean {
 if(sneakAttackWeaponEligible(weapon))return true;
 if(actor.side!=='pc'||actor.level<1||actor.className?.trim().toLowerCase()!=='rogue'||rogueRacketName(actor.playerSubclass)!=='ruffian')return false;
 if(weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')||!Number.isInteger(normalDie)||normalDie<1)return false;
 return weapon.weaponCategory==='simple'?normalDie<=8:
  (weapon.weaponCategory==='martial'||weapon.weaponCategory==='advanced')&&normalDie<=6;
}
