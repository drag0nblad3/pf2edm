import { checkedDie, type DieRoller } from './checks';
import { stackModifiers, type NumericModifier } from './modifiers';

/** Already-authorized base-dice changes for one attack. These are not
 * equipment mutations and do not affect striking-rune-dependent riders. */
export type WeaponDiceOverride = {
  id: string;
  priority: number;
  outcome?: 'hit' | 'critical';
} & ({mode:'upgrade'|'downgrade'} | {mode:'faces'|'count'; value:number});
const faces = [4,6,8,10,12] as const;
export function resolveWeaponDice(base:{count:number;faces:number},critical:boolean,
  changes:readonly WeaponDiceOverride[]=[]){
  if (!Number.isSafeInteger(base.count)||base.count<0||!Number.isSafeInteger(base.faces)||base.faces<1)
    throw new RangeError('Invalid weapon dice base');
  const ids=new Set<string>();
  for(const change of changes){
    if(!change.id||ids.has(change.id)||!Number.isSafeInteger(change.priority)||
       (change.outcome!==undefined&&!['hit','critical'].includes(change.outcome))||
       !['upgrade','downgrade','faces','count'].includes(change.mode)||
       (change.mode==='faces'&&!faces.some(f=>f===change.value))||
       (change.mode==='count'&&(!Number.isSafeInteger(change.value)||change.value<0||change.value>10)))
      throw new RangeError('Invalid weapon dice override: '+change.id);
    ids.add(change.id);
  }
  const applicable=changes.filter(c=>c.outcome===undefined||c.outcome===(critical?'critical':'hit'))
    .sort((a,b)=>a.priority-b.priority||(a.id<b.id?-1:a.id>b.id?1:0));
  let count=base.count, sides=base.faces;
  // PF2e weapon damage dice increase by at most one size step; an increase
  // and a decrease offset one another. Explicit face/count overrides follow.
  const up=applicable.some(c=>c.mode==='upgrade'),down=applicable.some(c=>c.mode==='downgrade');
  const step=Number(up)-Number(down),index=faces.findIndex(f=>f===sides);
  if(index>=0)sides=faces[Math.max(0,Math.min(faces.length-1,index+step))];
  for(const change of applicable){
    if(change.mode==='faces')sides=change.value;
    if(change.mode==='count')count=change.value;
  }
  return {count,faces:sides,appliedIds:applicable.map(c=>c.id)};
}

export interface WeaponDamageInput {
  weaponDice: number;
  dieSize: number;
  flat: number;
  /** Additional scoped damage candidates, not already included in flat. */
  modifiers?: readonly NumericModifier[];
  critical: boolean;
  criticalImmune?: boolean;
  /** Actual striking rune dice count (1-4); not other bonus weapon dice. */
  strikingDice: 1 | 2 | 3 | 4;
  deadlyDie?: number;
  fatalDie?: number;
  /** Preselected action-local base changes; the Fatal critical override follows. */
  diceOverrides?: readonly WeaponDiceOverride[];
}
function dice(count: number, sides: number, roll: DieRoller): number[] {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(sides) || sides < 1) throw new RangeError('Invalid damage dice');
  return Array.from({ length: count }, () => sides===1?1:checkedDie(roll, sides));
}
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
/** Weapon base damage only. Other components (precision, runes, splash, etc.)
 * are separately constructed by the caller. Critical-only dice are never doubled.
 */
export function rollWeaponDamage(input: WeaponDamageInput, roll: DieRoller) {
  if (!Number.isSafeInteger(input.flat) || !Number.isSafeInteger(input.weaponDice) || input.weaponDice < 1
    || ![1, 2, 3, 4].includes(input.strikingDice)) throw new RangeError('Invalid weapon damage input');
  const modifiers = stackModifiers(input.modifiers ?? []);
  const profile = resolveWeaponDice({count:input.weaponDice,faces:input.dieSize},input.critical,input.diceOverrides);
  const size = input.critical && input.fatalDie ? input.fatalDie : profile.faces;
  const baseDice = dice(profile.count, size, roll);
  const base = Math.max(1, sum(baseDice) + input.flat + modifiers.total);
  const multiplier = input.critical && !input.criticalImmune ? 2 : 1;
  const deadly = input.critical && input.deadlyDie ? dice(Math.max(1, input.strikingDice - 1), input.deadlyDie, roll) : [];
  const fatal = input.critical && input.fatalDie ? dice(1, input.fatalDie, roll) : [];
  return { baseDice, size, base, modifiers, multiplier, deadly, fatal, total: base * multiplier + sum(deadly) + sum(fatal) };
}

/** A critical damage cut may consume only a proven doubled contribution.
 * The original rolled amount is the floor; critical-only bonus dice and
 * unrelated components do not authorize an inferred doubling. */
export function boundedCriticalDamageReduction(original:number,multiplier:number,limit:number):number{
 if(multiplier!==2||!Number.isSafeInteger(original)||!Number.isSafeInteger(limit)||original<=0||limit<=0)return 0;
 return Math.min(original,limit);
}
