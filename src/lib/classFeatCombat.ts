import type { Combatant, DegreeOfSuccess, WeaponAttack } from '../types/pf2e';
import { availableHands, weaponHands, weaponHeld, weaponReady, weaponAttackHands } from './playerRules';

export function classFeatFlourish(key: string | undefined, traits: readonly string[] = []): boolean {
  return ['sudden_charge','hunted_shot','flurry_of_blows','vicious_swing','slam_down'].includes(key ?? '') ||
    traits.some(t => t.toLowerCase() === 'flourish');
}
export function damagingStrikeEffect(damage: number, immunities: readonly string[] = [], fear = false): boolean {
  return damage > 0 && (!fear || !immunities.some(t => ['fear','mental','emotion','frightened'].includes(t.toLowerCase())));
}
const sizes = ['tiny','small','medium','large','huge','gargantuan'];
/** Null indicates no legal follow-up Trip with the chosen weapon/free hand.
 * A two-handed weapon waives the free-hand requirement, not reach or size limits.
 */
export function slamDownTripTraits(actor: Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'size'|'skillRanks'|'feats'>,
  weapon: WeaponAttack, targetSize: string | undefined, distance: number): string[] | null {
  if (weapon.isRanged || (actor.skillRanks?.athletics ?? 0) < 2) return null;
  const tripWeapon = weapon.traits.some(t => t.toLowerCase() === 'trip');
  if (distance > (tripWeapon ? weapon.reachFt : 5)) return null;
  if (!tripWeapon && weaponHands(weapon) !== 2 && availableHands(actor) < 1) return null;
  const a = sizes.indexOf((actor.size ?? 'medium').toLowerCase());
  const b = sizes.indexOf((targetSize ?? 'medium').toLowerCase());
  const titan = actor.feats?.some(f => f.name.toLowerCase() === 'titan wrestler');
  const limit = titan ? ((actor.skillRanks?.athletics ?? 0) >= 8 ? 3 : 2) : 1;
  if (a >= 0 && b >= 0 && b - a > limit) return null;
  return tripWeapon ? weapon.traits : [];
}
export function exactingMapIncrement(degree: DegreeOfSuccess): number { return degree === 'failure' ? 0 : 1; }

type HandActor = Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'weapons'|'combatGrabHands'>;
export function canDuelingParry(actor: HandActor): boolean {
  const held = actor.weapons.filter(w=>weaponHands(w)>0 && weaponHeld(actor,w));
  return held.length===1 && !held[0].isRanged && weaponHands(held[0])===1 &&
    weaponAttackHands(held[0])===1 && availableHands(actor)>=1 && !actor.shieldHeld;
}
export function snaggingWeapon(actor: HandActor, distance: number): WeaponAttack | undefined {
  if(availableHands(actor)<1 || distance>5)return;
  return actor.weapons.find(w=>!w.isRanged && weaponReady(actor,w) && distance<=w.reachFt && weaponAttackHands(w)<=1);
}
export function distractingFeintPenalty(conditions: Combatant['conditions']): number {
  return conditions.some(c=>c.name==='Off-Guard' && c.distractingFeint) ? 2 : 0;
}
/** Permanently remove conditional effects when their requirements cease.
 * Distance is supplied by the board's shared 3D distance implementation.
 */
export function pruneClassFeatConditions(units: Combatant[], distance: (a:Combatant,b:Combatant)=>number):Combatant[]{
  let changed=false;
  const grabCounts=new Map<string,number>();
  const grabValid=(unit:Combatant,c:Combatant['conditions'][number])=>{
    const source=units.find(a=>a.id===c.sourceId);
    return !unit.defeated&&!!source&&!source.defeated&&!source.conditions.some(k=>['Unconscious','Dying','Paralyzed'].includes(k.name))&&distance(source,unit)<=5;
  };
  for(const unit of units)for(const c of unit.conditions)if(c.combatGrab&&c.sourceId&&grabValid(unit,c))grabCounts.set(c.sourceId,(grabCounts.get(c.sourceId)??0)+1);
  const next=units.map(unit=>{
    const count=grabCounts.get(unit.id)??0;
    const handChanged=(unit.combatGrabHands??0)!==count;
    const actor=handChanged?{...unit,combatGrabHands:count}:unit;
    const conditions=unit.conditions.filter(c=>{
      if(c.combatGrab)return grabValid(unit,c);
      if(c.name==='Dueling Parry') return canDuelingParry(actor) && !unit.defeated && !unit.conditions.some(k=>k.name==='Disarmed'&&(k.value??1)>=2);
      if(c.name==='Off-Guard'&&c.snaggingStrike){
        const source=units.find(a=>a.id===c.sourceId);
        return !!source&&!source.defeated&&distance(source,unit)<=5;
      }
      return true;
    });
    if(conditions.length===unit.conditions.length&&!handChanged)return unit;
    changed=true;return {...actor,conditions};
  });
  return changed?next:units;
}
