import { Combatant, ConditionInstance } from '../types/pf2e';

export type ModifierKind = 'status' | 'circumstance' | 'item' | 'untyped';

export interface StatBadgeItem {
  id: string;
  stat: 'AC' | 'ATK' | 'SAVE' | 'ALL' | 'DMG' | 'ACT' | 'VIS' | 'HP' | 'ATH' | 'SPD' | 'SKILL';
  deltaLabel: string;
  polarity: 'debuff' | 'buff' | 'warning';
  modType?: ModifierKind;
  sourceName: string;
  tooltip: string;
}

export interface PersistentDamageBadge {
  id: string;
  formula: string;
  damageType: string;
  colorClass: string;
  borderClass: string;
  tooltip: string;
}

export interface CombatantConditionSummary {
  statBadges: StatBadgeItem[];
  persistentDamages: PersistentDamageBadge[];
}

export function modTypeLetter(t?: ModifierKind): string {
  switch (t) {
    case 'status':
      return 'S';
    case 'circumstance':
      return 'C';
    case 'item':
      return 'I';
    default:
      return '';
  }
}

function describeCondition(c: ConditionInstance): StatBadgeItem[] {
  const val = c.value ?? 1;
  switch (c.name) {
    case 'Frightened':
      return [
        {
          id: `frightened-${val}`,
          stat: 'ALL',
          deltaLabel: `-${val}`,
          polarity: 'debuff',
          modType: 'status',
          sourceName: `Frightened ${val}`,
          tooltip: `Frightened ${val}: -${val} status penalty to AC, attacks, saves, and skill checks.`,
        },
      ];
    case 'Sickened':
      return [
        {
          id: `sickened-${val}`,
          stat: 'ALL',
          deltaLabel: `-${val}`,
          polarity: 'debuff',
          modType: 'status',
          sourceName: `Sickened ${val}`,
          tooltip: `Sickened ${val}: -${val} status penalty to all checks and DCs.`,
        },
      ];
    case 'Off-Guard':
      return [
        {
          id: 'off-guard',
          stat: 'AC',
          deltaLabel: '-2',
          polarity: 'debuff',
          modType: 'circumstance',
          sourceName: 'Off-Guard',
          tooltip: 'Off-Guard: -2 circumstance penalty to AC.',
        },
      ];
    case 'Prone':
      return [
        {
          id: 'prone-ac',
          stat: 'AC',
          deltaLabel: '-2',
          polarity: 'debuff',
          modType: 'circumstance',
          sourceName: 'Prone',
          tooltip: 'Prone (Off-Guard): -2 circumstance penalty to AC.',
        },
        {
          id: 'prone-atk',
          stat: 'ATK',
          deltaLabel: '-2',
          polarity: 'debuff',
          modType: 'circumstance',
          sourceName: 'Prone',
          tooltip: 'Prone: -2 circumstance penalty to attack rolls.',
        },
      ];
    case 'Clumsy':
      return [
        {
          id: `clumsy-ac-${val}`,
          stat: 'AC',
          deltaLabel: `-${val}`,
          polarity: 'debuff',
          modType: 'status',
          sourceName: `Clumsy ${val}`,
          tooltip: `Clumsy ${val}: -${val} status penalty to AC, Reflex saves, and Dexterity checks.`,
        },
        {
          id: `clumsy-ref-${val}`,
          stat: 'SAVE',
          deltaLabel: `Ref -${val}`,
          polarity: 'debuff',
          modType: 'status',
          sourceName: `Clumsy ${val}`,
          tooltip: `Clumsy ${val}: -${val} status penalty to Reflex saves.`,
        },
      ];
    case 'Enfeebled':
      return [
        {
          id: `enfeebled-${val}`,
          stat: 'ATK',
          deltaLabel: `-${val}`,
          polarity: 'debuff',
          modType: 'status',
          sourceName: `Enfeebled ${val}`,
          tooltip: `Enfeebled ${val}: -${val} status penalty to Strength-based attack rolls and damage.`,
        },
      ];
    case 'Grabbed':
    case 'Restrained':
      return [
        {
          id: c.name.toLowerCase(),
          stat: 'AC',
          deltaLabel: '-2',
          polarity: 'debuff',
          modType: 'circumstance',
          sourceName: c.name,
          tooltip: `${c.name}: Off-Guard (-2 circumstance penalty to AC) and Immobilized.`,
        },
      ];
    case 'Drowning':
      return [{ id: 'drowning', stat: 'ACT', deltaLabel: 'Water', polarity: 'debuff', sourceName: 'Drowning',
        tooltip: 'Drowning: holding its breath. The only action it can take is Expel Water, a Fortitude save.' }];
    case 'Stuck Weapon':
      return [{ id: 'stuck-weapon', stat: 'ACT', deltaLabel: 'Stuck', polarity: 'debuff', sourceName: 'Stuck Weapon',
        tooltip: 'Stuck Weapon: a creature holds one weapon fast. It cannot Strike until an Athletics check (1 action, attack) pulls it free.' }];
    case 'Dust Form':
      return [{ id: 'dust-form', stat: 'SPD', deltaLabel: 'Dust', polarity: 'buff', sourceName: 'Dust Form',
        tooltip: 'Dust Form: a cloud of dust. It flies and can cast spells, and it cannot Strike.' }];
    case 'Attached Larva':
      return [{ id: 'attached-larva', stat: 'HP', deltaLabel: 'Larva', polarity: 'debuff', sourceName: 'Attached Larva',
        tooltip: 'Attached Larva: persistent bleed cannot end until it is removed with an Escape or by area damage.' }];
    case 'Slowed':
    case 'Stunned':
      return [
        {
          id: `${c.name.toLowerCase()}-${val}`,
          stat: 'ACT',
          deltaLabel: `-${val}◆`,
          polarity: 'debuff',
          sourceName: `${c.name} ${val}`,
          tooltip: `${c.name} ${val}: Lose ${val} action(s) at the start of your turn.`,
        },
      ];
    case 'Dazzled':
      return [
        {
          id: 'dazzled',
          stat: 'VIS',
          deltaLabel: 'DC 5',
          polarity: 'warning',
          sourceName: 'Dazzled',
          tooltip: 'Dazzled: All creatures are Concealed to you (DC 5 flat check to target).',
        },
      ];
    case 'Concealed':
      return [
        {
          id: 'concealed',
          stat: 'VIS',
          deltaLabel: 'DC 5',
          polarity: 'buff',
          sourceName: 'Concealed',
          tooltip: 'Concealed: Attackers must pass a DC 5 flat check to hit you.',
        },
      ];
    case 'Hidden':
      return [
        {
          id: 'hidden',
          stat: 'VIS',
          deltaLabel: 'DC 11',
          polarity: 'buff',
          sourceName: 'Hidden',
          tooltip: 'Hidden: Attackers must pass a DC 11 flat check to hit you.',
        },
      ];
    case 'Shield Raised':
      return [
        {
          id: 'shield-raised',
          stat: 'AC',
          deltaLabel: '+2',
          polarity: 'buff',
          modType: 'circumstance',
          sourceName: 'Shield Raised',
          tooltip: 'Shield Raised: +2 circumstance bonus to AC (enables Shield Block).',
        },
      ];
    case 'Taking Cover':
      return [
        {
          id: 'taking-cover',
          stat: 'AC',
          deltaLabel: '+4',
          polarity: 'buff',
          modType: 'circumstance',
          sourceName: 'Greater Cover',
          tooltip: 'Taking Cover: +4 circumstance bonus to AC.',
        },
      ];
    case 'Blessed':
      return [
        {
          id: 'blessed',
          stat: 'ATK',
          deltaLabel: '+1',
          polarity: 'buff',
          modType: 'status',
          sourceName: 'Blessed',
          tooltip: 'Bless: +1 status bonus to attack rolls.',
        },
      ];
    case 'Courageous':
      return [
        {
          id: 'courageous',
          stat: 'ATK',
          deltaLabel: '+'+val,
          polarity: 'buff',
          modType: 'status',
          sourceName: 'Courageous Anthem',
          tooltip: 'Courageous Anthem: +'+val+' status bonus to attack rolls, damage, and saves vs fear.',
        },
      ];
    case 'Song of Strength':
      return [{id:'song-of-strength',stat:'ATH',deltaLabel:'+'+val,polarity:'buff',modType:'status',sourceName:'Song of Strength',tooltip:'+'+val+' status bonus to Athletics checks and DCs against Athletics actions.'}];
    case 'Raging':
      return [
        {
          id: 'raging',
          stat: 'DMG',
          deltaLabel: '+2',
          polarity: 'buff',
          modType: 'status',
          sourceName: 'Raging',
          tooltip: 'Remastered Rage: +2 melee damage (no AC penalty).',
        },
      ];
    case 'Boosted':
      return [
        {
          id: 'boosted',
          stat: 'DMG',
          deltaLabel: '+2/die',
          polarity: 'buff',
          modType: 'status',
          sourceName: 'Boost Eidolon',
          tooltip: 'Boost Eidolon: +2 status bonus to unarmed damage per weapon damage die.',
        },
      ];
    case 'Quickened':
      return [
        {
          id: 'quickened',
          stat: 'ACT',
          deltaLabel: '+1◆',
          polarity: 'buff',
          sourceName: 'Quickened',
          tooltip: 'Quickened: Gain 1 extra action each turn.',
        },
      ];
    case 'Dying':
      return [
        {
          id: `dying-${val}`,
          stat: 'HP',
          deltaLabel: `Dying ${val}`,
          polarity: 'debuff',
          sourceName: `Dying ${val}`,
          tooltip: `Dying ${val}: Unconscious. Roll DC ${10 + val} recovery check each turn.`,
        },
      ];
    case 'Wounded':
      return [
        {
          id: `wounded-${val}`,
          stat: 'HP',
          deltaLabel: `Wnd ${val}`,
          polarity: 'warning',
          sourceName: `Wounded ${val}`,
          tooltip: `Wounded ${val}: If reduced to 0 HP again, add +${val} to Dying value.`,
        },
      ];
    case 'Disarmed':
      return [
        {
          id: 'disarmed',
          stat: 'ATK',
          deltaLabel: '-2',
          polarity: 'debuff',
          modType: 'circumstance',
          sourceName: 'Disarmed',
          tooltip: 'Disarmed: -2 circumstance penalty to attacks with your weapon until you spend 1◆ Interact to regrip it.',
        },
      ];
    case 'Aided':
      return [
        {
          id: `aided-${val}`,
          stat: 'ATK',
          deltaLabel: `+${val}`,
          polarity: 'buff',
          modType: 'circumstance',
          sourceName: 'Aided',
          tooltip: `Aided: +${val} circumstance bonus to your next attack roll or skill check this round.`,
        },
      ];
    case 'Item Effect':
      return [
        ...(c.checkModifiers ?? []).filter((m, i, all) => all.findIndex(o => o.value === m.value && (o.selector === 'ac') === (m.selector === 'ac')) === i).map((m): StatBadgeItem => ({
          id: `item-effect-${m.selector}-${m.value}`,
          stat: m.selector === 'attack' ? 'ATK' : m.selector === 'skill' ? 'SKILL' : m.selector === 'ac' ? 'AC' : 'SAVE',
          deltaLabel: String(m.value),
          polarity: m.value < 0 ? 'debuff' : 'buff',
          modType: m.type,
          sourceName: 'Item effect',
          tooltip: `${m.value} ${m.type} penalty to ${m.selector === 'attack' ? 'attack rolls' : m.selector === 'skill' ? 'skill checks' : m.selector === 'ac' ? 'AC' : 'saves'}${m.anyEffectTraits ? ` against ${m.anyEffectTraits.join(', ')}` : ''}${c.escapeBound ? ` until it Escapes (DC ${c.spellDC})` : ''}.`,
        })),
        ...(c.conditionSpeedPenaltyFt ? [{
          id: 'item-effect-speed',
          stat: 'SPD' as const,
          deltaLabel: String(c.conditionSpeedPenaltyFt),
          polarity: 'debuff' as const,
          modType: 'status' as const,
          sourceName: 'Item effect',
          tooltip: `${c.conditionSpeedPenaltyFt} ft status penalty to Speed${c.endsWhenHealed ? ' until it regains a Hit Point' : ''}.`,
        }] : []),
      ];
    default:
      return [];
  }
}

function styleForPersistentType(damageType: string): { colorClass: string; borderClass: string } {
  const dt = damageType.toLowerCase();
  if (dt.includes('bleed')) {
    return { colorClass: 'text-[#FF7B77]', borderClass: 'border-[#E26A66]/60 bg-[#E26A66]/18' };
  }
  if (dt.includes('fire')) {
    return { colorClass: 'text-[#FDBA74]', borderClass: 'border-[#F97316]/60 bg-[#F97316]/18' };
  }
  if (dt.includes('acid') || dt.includes('poison')) {
    return { colorClass: 'text-[#A3E635]', borderClass: 'border-[#84CC16]/60 bg-[#84CC16]/18' };
  }
  if (dt.includes('cold')) {
    return { colorClass: 'text-[#67E8F9]', borderClass: 'border-[#22D3EE]/60 bg-[#22D3EE]/18' };
  }
  if (dt.includes('electr')) {
    return { colorClass: 'text-[#93C5FD]', borderClass: 'border-[#3B82F6]/60 bg-[#3B82F6]/18' };
  }
  return { colorClass: 'text-[#F5C563]', borderClass: 'border-[#D4A24C]/60 bg-[#D4A24C]/18' };
}

export function getCombatantConditionSummary(
  combatant: Combatant,
  isFlanked = false
): CombatantConditionSummary {
  const statBadges: StatBadgeItem[] = [];
  const persistentDamages: PersistentDamageBadge[] = [];

  for (const c of combatant.conditions) {
    if (c.name === 'Persistent Damage') {
      const formula = c.damageFormula ?? '1d4';
      const damageType = c.damageType ?? 'bleed';
      const style = styleForPersistentType(damageType);
      persistentDamages.push({
        id: `pd-${damageType}-${formula}`,
        formula,
        damageType,
        colorClass: style.colorClass,
        borderClass: style.borderClass,
        tooltip: `Persistent ${damageType} damage (${formula}) at the end of turn, then DC 15 flat check to stop.`,
      });
    } else {
      statBadges.push(...describeCondition(c));
    }
  }

  if (isFlanked && !statBadges.some((b) => b.stat === 'AC' && b.modType === 'circumstance' && b.polarity === 'debuff')) {
    statBadges.push({
      id: 'flanked-ac',
      stat: 'AC',
      deltaLabel: '-2',
      polarity: 'debuff',
      modType: 'circumstance',
      sourceName: 'Flanked',
      tooltip: 'Flanked (Off-Guard): -2 circumstance penalty to AC against flanking attackers.',
    });
  }

  return { statBadges, persistentDamages };
}
