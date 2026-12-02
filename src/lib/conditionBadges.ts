import { Combatant, ConditionInstance } from '../types/pf2e';

export type ModifierKind = 'status' | 'circumstance' | 'item' | 'untyped';

export interface StatBadgeItem {
  id: string;
  stat: 'AC' | 'ATK' | 'SAVE' | 'ALL' | 'DMG' | 'ACT' | 'VIS' | 'HP';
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

export function modTypeShort(t?: ModifierKind): string {
  switch (t) {
    case 'status':
      return 'Status';
    case 'circumstance':
      return 'Circ';
    case 'item':
      return 'Item';
    default:
      return '';
  }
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
    case 'Evil Eye Floor':
      return [{id:'evil-eye-floor',stat:'ALL',deltaLabel:'−1 min',polarity:'debuff',modType:'status',sourceName:'Evil Eye',tooltip:'Sickened cannot be reduced below 1 while the sustaining caster sees the target.'}];
    case 'Mirror Images':
      return [{id:'mirror',stat:'VIS',deltaLabel:`${val} images`,polarity:'buff',sourceName:'Mirror Image',tooltip:'Images can intercept attacks until destroyed.'}];
    case 'Tangle Vine':
      return [{id:'vine',stat:'ALL',deltaLabel:'−10 ft',polarity:'debuff',modType:'circumstance',sourceName:'Tangle Vine',tooltip:`Escape against spell DC ${c.effectDC ?? '?'}.`}];
    case 'Tangle Vine Immobilized':
      return [{id:'vine-hold',stat:'ACT',deltaLabel:'Immobilized',polarity:'debuff',sourceName:'Tangle Vine',tooltip:'Escape to remove vine.'}];
    case 'Briny Eyes':
      return [{id:'briny',stat:'VIS',deltaLabel:'Blinded',polarity:'debuff',sourceName:'Briny Bolt',tooltip:'Interact to wipe eyes and remove blindness.'}];
    case 'Weapon Surge':
      return [{id:'surge',stat:'ATK',deltaLabel:'+1 next',polarity:'buff',modType:'status',sourceName:'Weapon Surge',tooltip:`Next Strike with selected weapon gains +1 status attack and ${val}d6 spirit.`}];
    case 'Glimpse Weakness':
      return [{id:'glimpse',stat:'DMG',deltaLabel:`+${val} next`,polarity:'debuff',sourceName:'Glimpse Weakness',tooltip:'Next eligible allied Strike deals extra precision damage.'}];
    case 'Ancestral Attack':
    case 'Ancestral Save Penalty':
      return [{id:c.name,stat:c.name==='Ancestral Attack'?'ATK':'SAVE',deltaLabel:`${c.name==='Ancestral Attack'?'+':'−'}${val} once`,polarity:c.name==='Ancestral Attack'?'buff':'debuff',modType:'status',sourceName:'Ancestral Memories',tooltip:'Applies to the next eligible spell attack or saving throw.'}];
    case 'Invisible Spell':
      return [{id:'invisibility',stat:'VIS',deltaLabel:'Invisible',polarity:'buff',sourceName:'Invisibility',tooltip:'Undetected until located; hostile actions end rank 2 Invisibility.'}];
    case 'Sanctuary':
      return [{id:'sanctuary',stat:'ALL',deltaLabel:'Will gate',polarity:'buff',sourceName:'Sanctuary',tooltip:'Attackers must save before attacking; hostile actions end the ward.'}];
    case 'Revealed by Light':
      return [{id:'revealed',stat:'VIS',deltaLabel:'Outlined',polarity:'debuff',sourceName:'Revealing Light / Faerie Fire',tooltip:'Invisible creatures become concealed; ordinary concealment is suppressed.'}];
    case 'Blurred':
      return [{id:'blur',stat:'VIS',deltaLabel:'DC 5',polarity:'buff',sourceName:'Blur',tooltip:'Concealed, but cannot Hide from Blur alone.'}];
    case 'Ward AC':
      return [{id:'ward-ac',stat:'AC',deltaLabel:'+1',polarity:'buff',modType:'status',sourceName:'Protective Wards',tooltip:'+1 status AC while inside aura.'}];
    case 'Protected':
    case 'Reinforced Eidolon':
      return [{id:c.name,stat:'AC',deltaLabel:'+1',polarity:'buff',modType:'status',sourceName:c.name,tooltip:'+1 status to AC and saving throws.'},{id:c.name+'-save',stat:'SAVE',deltaLabel:'+1',polarity:'buff',modType:'status',sourceName:c.name,tooltip:'+1 status to saves.'}];
    case 'Energy Resistance':
      return [{id:'resist-'+c.damageType,stat:'HP',deltaLabel:`Resist ${val}`,polarity:'buff',sourceName:'Resist Energy',tooltip:`Resistance ${val} to ${c.damageType}.`}];
    case 'Speed Status Bonus':
      return [{id:'speed-bonus',stat:'ALL',deltaLabel:`+${val} ft`,polarity:'buff',modType:'status',sourceName:'Increased Speed',tooltip:`+${val} ft status to Speed.`}];
    case 'Speed Status Penalty':
    case 'Speed Circumstance Penalty':
      return [{id:c.name,stat:'ALL',deltaLabel:`−${val} ft`,polarity:'debuff',modType:c.name==='Speed Status Penalty'?'status':'circumstance',sourceName:'Reduced Speed',tooltip:`−${val} ft to Speeds.`}];
    case 'Frostbite Weakness':
      return [{id:'frostbite',stat:'HP',deltaLabel:`Weak ${val}`,polarity:'debuff',sourceName:'Frostbite',tooltip:`Temporary weakness ${val} to bludgeoning.`}];
    case 'Lay on Hands AC Bonus':
      return [{id:'holy-ac',stat:'AC',deltaLabel:'+2',polarity:'buff',modType:'status',sourceName:'Lay on Hands',tooltip:'+2 status AC for one round.'}];
    case 'Lay on Hands AC Penalty':
      return [{id:'holy-ac-penalty',stat:'AC',deltaLabel:'−2',polarity:'debuff',modType:'status',sourceName:'Lay on Hands',tooltip:'−2 status AC for one round.'}];
    case 'Soothed':
      return [{id:'soothed',stat:'SAVE',deltaLabel:'+2 mental',polarity:'buff',modType:'status',sourceName:'Soothe',tooltip:'+2 status to saves against mental effects.'}];
    case 'Bane Penalty':
      return [{id:'bane',stat:'ATK',deltaLabel:'-1',polarity:'debuff',modType:'status',sourceName:'Bane',tooltip:'-1 status to attacks while within the Bane aura.'}];
    case 'Guidance':
      return [{id:'guidance',stat:'ALL',deltaLabel:'+1 once',polarity:'buff',modType:'status',sourceName:'Guidance',tooltip:'Optional +1 status bonus to one eligible roll; does not increase DCs.'}];
    case 'Magic Shield':
      return [{id:'magic-shield',stat:'AC',deltaLabel:'+1',polarity:'buff',modType:'circumstance',sourceName:'Magic Shield',tooltip:`+1 circumstance AC; magical Shield Block Hardness ${val}.`}];
    case 'Runic Weapon':
      return [{id:`runic-${c.weaponId}`,stat:'ATK',deltaLabel:`+${val}`,polarity:'buff',modType:'item',sourceName:'Runic Weapon',tooltip:`Selected weapon gains at least +${val} potency and ${val+1} weapon dice.`}];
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
          deltaLabel: '+1',
          polarity: 'buff',
          modType: 'status',
          sourceName: 'Courageous Anthem',
          tooltip: 'Courageous Anthem: +1 status bonus to attack rolls, damage, and saves vs fear.',
        },
      ];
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
