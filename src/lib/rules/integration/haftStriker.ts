import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {resolveEquipmentReference} from '../../equipmentCompendium';

/** Haft Striker Stance (fighter, ranger or rogue 4). */
export const HAFT_STRIKER_STANCE='feats:pKNnFOuHBkJEvmS1';
export const twoHandedMelee=(w:WeaponAttack):boolean=>!w.isRanged&&!w.haftOf&&
 (w.handsRequired??(resolveEquipmentReference(w.equipmentSourceId,[w.name],'weapon')?.usage==='held-in-two-hands'?2:1))===2;
export const hasStrikingHaft=(w:WeaponAttack):boolean=>twoHandedMelee(w)&&['hammer','spear','polearm'].includes((w.group??'').toLowerCase());
type Wielder=Partial<Pick<Combatant,'stanceState'|'heldWeaponHands'|'weapons'>>;
/** The haft strikes only in the stance, on a weapon held in both hands. */
export const haftReady=(actor:Wielder,haft:Pick<WeaponAttack,'haftOf'>):boolean=>actor.stanceState?.active?.id===HAFT_STRIKER_STANCE&&!!haft.haftOf&&actor.heldWeaponHands?.[haft.haftOf]===2;
/** The weapon and its own haft stand for two melee weapons, each in a different hand. */
export const haftPair=(actor:Wielder,first:WeaponAttack,second:WeaponAttack):boolean=>first.haftOf===second.id&&haftReady(actor,first)||second.haftOf===first.id&&haftReady(actor,second);
