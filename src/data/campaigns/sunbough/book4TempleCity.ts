import type { AdventurePathSubsystem } from '../../../lib/campaigns/apFramework/types';
import type { DegreeOfSuccess } from '../../../types/pf2e';
import { ensureCharacterAcademia, applyStudyIncrement } from './academia';
import type {
  Book4DelegateId,
  Book4DignitaryId,
  Book4TempleCityState,
  Book4TempleCitySubsystemAction,
  SunboughApState,
} from './types';

function evaluateDegree(d20: number, total: number, dc: number): DegreeOfSuccess {
  let step: number;
  if (total >= dc + 10) step = 3;
  else if (total >= dc) step = 2;
  else if (total <= dc - 10) step = 0;
  else step = 1;
  if (d20 === 20) step = Math.min(3, step + 1);
  if (d20 === 1) step = Math.max(0, step - 1);
  return (['criticalFailure', 'failure', 'success', 'criticalSuccess'] as const)[step];
}

export interface Book4DelegateSpec {
  readonly id: Book4DelegateId;
  readonly name: string;
  readonly house: string;
  readonly role: string;
  readonly biasTarget: Book4DignitaryId;
  readonly biasKind: 'crit-fail-to-fail' | 'crit-downgrade' | 'fail-worsen' | 'success-to-crit' | 'fortune-reroll';
  readonly secondaryBiasTarget?: Book4DignitaryId;
  readonly secondaryBiasKind?: 'fail-worsen';
  readonly biasSummary: string;
}

export const BOOK4_DELEGATES: readonly Book4DelegateSpec[] = [
  {
    id: 'asunna',
    name: 'Lore-Keeper Asunna',
    house: 'Chroniclers’ Hearth',
    role: 'Scale-Kin Diplomatic Historian',
    biasTarget: 'mbele',
    biasKind: 'crit-fail-to-fail',
    biasSummary: 'Shields against critical failures when negotiating with Guildmaster Mbele Numbari.',
  },
  {
    id: 'izenna',
    name: 'Instructor Izenna Mezitan',
    house: 'Cascade Weavers',
    role: 'Winged Archaeologist Seeking Atonement',
    biasTarget: 'temba-safu',
    biasKind: 'crit-downgrade',
    biasSummary: 'Suspicion from Inquisitor-Chief Temba Safu downgrades critical successes to normal successes.',
  },
  {
    id: 'koride',
    name: 'Instructor Koride',
    house: 'Monsoon Scribes',
    role: 'Naturalist & Secret Courier Suspect',
    biasTarget: 'four-pillars',
    biasKind: 'crit-downgrade',
    secondaryBiasTarget: 'sihara',
    secondaryBiasKind: 'fail-worsen',
    biasSummary: 'Abrasive bearing downgrades crits with the Four Pillars and worsens failures with Sihara.',
  },
  {
    id: 'mafika',
    name: 'Coach Mafika',
    house: 'Sunstorm Wardens',
    role: 'Tempest-Sun Martial Instructor',
    biasTarget: 'workana',
    biasKind: 'fail-worsen',
    biasSummary: 'Rival martial pride worsens failures to critical failures with Spear-Marshal Workana.',
  },
  {
    id: 'nhyra',
    name: 'Lore-Keeper Nhyra',
    house: 'Chroniclers’ Hearth',
    role: 'Arts & Ceramic Historian',
    biasTarget: 'wekes',
    biasKind: 'success-to-crit',
    biasSummary: 'Shared love of Mzalan artistry upgrades normal successes to critical successes with Chronicler Wekes.',
  },
  {
    id: 'tunde',
    name: 'Lore-Keeper Tunde Osei',
    house: 'Verdant Canopy',
    role: 'Senior Faculty Mentor & Archivist',
    biasTarget: 'zubar',
    biasKind: 'fortune-reroll',
    biasSummary: 'Calm spiritual humility grants a fortune reroll on Influence checks with Arch-Cantor Zubar.',
  },
];

export interface Book4DignitarySpec {
  readonly id: Book4DignitaryId;
  readonly name: string;
  readonly title: string;
  readonly dc: number;
  readonly maxInfluence: number;
  readonly winOverThreshold: number;
  readonly keySkills: readonly string[];
  readonly unlockSummary: string;
}

export const BOOK4_DIGNITARIES: readonly Book4DignitarySpec[] = [
  {
    id: 'kiruka',
    name: 'Speaker Kiruka',
    title: 'Voice of Sol-King Wakena',
    dc: 32,
    maxInfluence: 8,
    winOverThreshold: 8,
    keySkills: ['diplomacy', 'society', 'religion'],
    unlockSummary: '2: Escort-free travel · 3: Four Pillars access · 4: 2 rounds/wk · 5: Necropolis Research · 8: Sol-King Audience.',
  },
  {
    id: 'four-pillars',
    name: 'Council of Four Pillars',
    title: 'High Priests Dzoni, Gondwa, Onam & Simbala',
    dc: 30,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['religion', 'diplomacy', 'society'],
    unlockSummary: '2 Influence per High Priest (8 total); winning over the Council lifts Arch-Cantor Zubar’s standing.',
  },
  {
    id: 'mbele',
    name: 'Guildmaster Mbele Numbari',
    title: 'Rival Merchant Guildmaster',
    dc: 29,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['deception', 'diplomacy', 'society'],
    unlockSummary: 'Starts hostile (-2 Contact penalty below 2); alliance grants +2 Influence bonus, 5% trade discount & Merchant’s Eyepiece.',
  },
  {
    id: 'sihara',
    name: 'Sihara of the Radiant Pride',
    title: 'Clandestine Rebel Leader (Off-Limits to Official Envoys)',
    dc: 31,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['stealth', 'diplomacy', 'deception'],
    unlockSummary: 'Persuading her to pause raids grants Speaker Kiruka +1 Influence and unlocks curfew bypass & rebel armaments.',
  },
  {
    id: 'temba-safu',
    name: 'Inquisitor-Chief Temba Safu',
    title: 'Head of Mzala’s Secret Police',
    dc: 32,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['intimidation', 'deception', 'society'],
    unlockSummary: 'Never mention the Radiant Pride (-2 rage penalty); Influence 8 unlocks 1 Lethal Assassination Favor for Session 15!',
  },
  {
    id: 'wekes',
    name: 'Chronicler Wekes',
    title: 'Voice of the People',
    dc: 28,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['performance', 'diplomacy', 'crafting'],
    unlockSummary: 'Wins civic affection, free citywide palanquin transport, and a 5,000 gp honorary embassy residence.',
  },
  {
    id: 'workana',
    name: 'Spear-Marshal Workana',
    title: 'Master of Spears & Army Commander',
    dc: 31,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['athletics', 'intimidation', 'deception'],
    unlockSummary: 'Influence 4 triggers the Exhibition Spar & Combat Ruse track; Influence 8 gifts masterwork solar armaments.',
  },
  {
    id: 'zubar',
    name: 'Arch-Cantor Zubar',
    title: 'Head Priest of the Sun-Temple',
    dc: 31,
    maxInfluence: 8,
    winOverThreshold: 6,
    keySkills: ['religion', 'diplomacy', 'occultism'],
    unlockSummary: 'Gains +1 per Four Pillars milestone; grants a Level 14 temple relic and permanent fire-resistance blessing.',
  },
];

export const KIRUKA_MILESTONES: readonly { readonly points: number; readonly label: string }[] = [
  { points: 2, label: 'Escort-Free Travel in Mzala' },
  { points: 3, label: 'Council of Four Pillars Access' },
  { points: 4, label: 'Two Social Rounds per Week' },
  { points: 5, label: 'Western Necropolis Practical Research' },
  { points: 6, label: 'Ancient Mzalan Language & Court Etiquette' },
  { points: 7, label: '+2 Circumstance Bonus from Palace Servants' },
  { points: 8, label: 'Formal Audience With Sol-King Wakena' },
];

export function createInitialBook4State(): Book4TempleCityState {
  return {
    embassyCommissioned: false,
    korideLettersConfronted: false,
    activeDelegateId: 'tunde',
    dignitaryInfluence: {
      kiruka: 0,
      'four-pillars': 0,
      mbele: 0,
      sihara: 0,
      'temba-safu': 0,
      wekes: 0,
      workana: 0,
      zubar: 0,
    },
    wonOverDignitaries: [],
    cityLawStrikes: 0,
    combatRusePoints: 0,
    assassinationFavorStatus: 'locked',
    necropolisResearchCount: 0,
    necropolisBarred: false,
    wakenaAudienceHeld: false,
    twilightLanternFound: false,
    middayLanternFound: false,
    sewelAllied: false,
    gambulaOutcome: 'unresolved',
    umandaOutcome: 'unresolved',
    dajermaApotheosis: 'unresolved',
    tabletsRecovered: 0,
    goldenPlateMapFound: false,
    canopyWrestlingWon: false,
    stampedeRescued: false,
    nemesisWellVisionSeen: false,
    osiburaResearchCount: 0,
    treasurePoints: 0,
    redeemedOsiburaRewards: [],
    siegeWavesCleared: 0,
    workanaSiegeOutcome: 'pending',
    eclipseAidTriggered: false,
    dimariBroughtToSunbough: false,
  };
}

export function ensureBook4State(state: SunboughApState): Book4TempleCityState {
  return state.book4 ?? createInitialBook4State();
}

export function computeTotalBook4Influence(b4: Book4TempleCityState): number {
  return Object.values(b4.dignitaryInfluence).reduce((sum, v) => sum + v, 0);
}

export function computeWakenaPolicyTier(totalInfluence: number): {
  readonly tier: 0 | 1 | 2 | 3 | 4 | 5;
  readonly label: string;
  readonly summary: string;
} {
  if (totalInfluence >= 64) {
    return {
      tier: 5,
      label: 'Tier 5 · Historic Sun-Temple Reform',
      summary: 'Full repeal of the outsider death penalty, permanent Sunbough chapterhouse, and Wakena’s lifetime Golden Seal.',
    };
  }
  if (totalInfluence >= 60) {
    return {
      tier: 4,
      label: 'Tier 4 · Open Gates & Diplomatic Charter',
      summary: 'Accredited outsiders gain lawful movement throughout Mzala with no escort requirement.',
    };
  }
  if (totalInfluence >= 54) {
    return {
      tier: 3,
      label: 'Tier 3 · Exile Replaces Execution',
      summary: 'Death penalty repealed in favor of banishment; Sunbough permitted an official cultural archive.',
    };
  }
  if (totalInfluence >= 48) {
    return {
      tier: 2,
      label: 'Tier 2 · Trade Quarter Amnesty',
      summary: 'Foreign merchants may trade inside Mzala’s Eastern Gate between sunrise and sunset.',
    };
  }
  if (totalInfluence >= 42) {
    return {
      tier: 1,
      label: 'Tier 1 · Discretionary Speaker Pardons',
      summary: 'Speaker Kiruka gains authority to issue temporary clemency writs to foreign envoys.',
    };
  }
  return {
    tier: 0,
    label: 'Tier 0 · Death Penalty Unchanged',
    summary: 'Outsiders remain barred under pain of death outside your delegation’s temporary pass (need 42+ total Influence).',
  };
}

export function computeCombatRuseTier(rusePoints: number): {
  readonly debuffValue: 0 | 1 | 2 | 3 | 4;
  readonly wagerGp: number;
  readonly label: string;
} {
  if (rusePoints >= 16) {
    return { debuffValue: 4, wagerGp: 5000, label: 'Master Ruse · Workana starts Clumsy 4 & Enfeebled 4 (5,000 gp wager)' };
  }
  if (rusePoints >= 12) {
    return { debuffValue: 3, wagerGp: 3000, label: 'Deep Ruse · Workana starts Clumsy 3 & Enfeebled 3 (3,000 gp wager)' };
  }
  if (rusePoints >= 8) {
    return { debuffValue: 2, wagerGp: 1500, label: 'Sharp Ruse · Workana starts Clumsy 2 & Enfeebled 2 (1,500 gp wager)' };
  }
  if (rusePoints >= 4) {
    return { debuffValue: 1, wagerGp: 500, label: 'Subtle Ruse · Workana starts Clumsy 1 & Enfeebled 1 (500 gp wager)' };
  }
  return { debuffValue: 0, wagerGp: 100, label: 'No Ruse · Workana fights at full strength (100 gp wager)' };
}

export function computeCityLawStatus(strikes: number): string {
  if (strikes >= 3) return 'Strike 3 / 3 · Arrest & Expulsion Warrant (Speaker Intervention Required)';
  if (strikes === 2) return 'Strike 2 / 3 · 100 gp Civic Fine Levied (One Step From Arrest)';
  if (strikes === 1) return 'Strike 1 / 3 · Formal Jackal Guard Warning Issued';
  return 'Clean Standing (0 / 3 Strikes)';
}

export const book4TempleCitySubsystem: AdventurePathSubsystem<
  SunboughApState,
  Book4TempleCitySubsystemAction
> = {
  id: 'book4-temple-city',
  name: 'Book 4 · Mzala Diplomacy, Eclipse Shrine & Osibura Siege',
  description:
    'Tracks the 7-dignitary Mzala Influence Board, Sunbough Delegation Biases, Speaker Kiruka’s 8-point Gate, 3-Strike City Laws, Combat Ruse Points, Temba Safu’s Assassination Favor, Sun & Moon Lanterns, Dajerma’s Apotheosis, Osibura Treasure Points, and the 5-wave Golden Siege.',
  validateAction(state, action) {
    const b4 = ensureBook4State(state);
    if (action.type === 'SELECT_DELEGATE') {
      if (!BOOK4_DELEGATES.some((d) => d.id === action.delegateId)) {
        return { ok: false, reason: `Unknown Book 4 delegate "${action.delegateId}".` };
      }
    }
    if (action.type === 'INFLUENCE_DIGNITARY') {
      if (!BOOK4_DIGNITARIES.some((d) => d.id === action.dignitaryId)) {
        return { ok: false, reason: `Unknown Mzala dignitary "${action.dignitaryId}".` };
      }
      if (action.dignitaryId === 'four-pillars' && b4.dignitaryInfluence.kiruka < 3) {
        return {
          ok: false,
          reason: 'Council of Four Pillars hearings require Speaker Kiruka Influence 3+ first.',
        };
      }
    }
    if (action.type === 'PERFORM_NECROPOLIS_RESEARCH') {
      if (b4.necropolisBarred) {
        return { ok: false, reason: 'Your delegation has been barred from the Western Necropolis after a critical mishap.' };
      }
      if (b4.dignitaryInfluence.kiruka < 5) {
        return { ok: false, reason: 'Western Necropolis Practical Research unlocks at Speaker Kiruka Influence 5+.' };
      }
    }
    if (action.type === 'HOLD_WAKENA_AUDIENCE' && b4.dignitaryInfluence.kiruka < 8) {
      return { ok: false, reason: 'An audience with Sol-King Wakena requires Speaker Kiruka Influence 8.' };
    }
    if (action.type === 'REDEEM_TREASURE_POINTS') {
      if (action.cost > b4.treasurePoints) {
        return {
          ok: false,
          reason: `Insufficient Osibura Treasure Points (${b4.treasurePoints} available, needs ${action.cost}).`,
        };
      }
    }
    if (action.type === 'UPDATE_OSIBURA_AND_SIEGE' && action.spendAssassinationFavor) {
      if (b4.assassinationFavorStatus !== 'ready') {
        return {
          ok: false,
          reason: 'Inquisitor-Chief Temba Safu’s Assassination Favor is not ready (requires Temba Safu Influence 8).',
        };
      }
    }
    return { ok: true };
  },
  applyAction(state, action) {
    const b4 = ensureBook4State(state);

    if (action.type === 'COMMISSION_MZALA_EMBASSY') {
      const nextB4: Book4TempleCityState = {
        ...b4,
        embassyCommissioned: true,
        korideLettersConfronted: b4.korideLettersConfronted || Boolean(action.korideLettersConfronted),
      };
      const summary = action.korideLettersConfronted
        ? 'Commissioned as Sunbough Envoys to Mzala after confronting Instructor Koride over her Book 3 secret letters.'
        : 'Commissioned by High Sun-Warden Oyambe as Sunbough Envoys to the Sun-Temple City of Mzala (Book 4).';
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: Math.max(state.bookNumber, 4) as SunboughApState['bookNumber'],
          book4: nextB4,
          log: [
            { id: `b4-embassy-${state.log.length + 1}`, month: state.academicMonth, category: 'diplomacy', summary },
            ...state.log,
          ].slice(0, 60),
        },
        worldFlagsAdded: [
          's12_embassy_commissioned',
          ...(action.korideLettersConfronted ? ['s12_koride_letters_confronted'] : []),
        ],
        logEntry: summary,
      };
    }

    if (action.type === 'SELECT_DELEGATE') {
      const spec = BOOK4_DELEGATES.find((d) => d.id === action.delegateId)!;
      const summary = `Assigned ${spec.name} (${spec.house}) as active diplomatic partner — ${spec.biasSummary}`;
      return {
        ok: true,
        state: {
          ...state,
          book4: { ...b4, activeDelegateId: action.delegateId },
          log: [
            { id: `b4-del-${state.log.length + 1}`, month: state.academicMonth, category: 'diplomacy', summary },
            ...state.log,
          ].slice(0, 60),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'INFLUENCE_DIGNITARY') {
      const spec = BOOK4_DIGNITARIES.find((d) => d.id === action.dignitaryId)!;
      const delegate = BOOK4_DELEGATES.find((d) => d.id === b4.activeDelegateId)!;

      let circumstance = 0;
      if (b4.dignitaryInfluence.mbele < 2 && action.dignitaryId !== 'mbele' && action.dignitaryId !== 'sihara') {
        circumstance -= 2;
      }
      if (b4.dignitaryInfluence.kiruka >= 7 && action.dignitaryId !== 'kiruka') {
        circumstance += 2;
      }
      if (action.dignitaryId === 'temba-safu' && action.mentionedRebels) {
        circumstance -= 2;
      }

      let effectiveD20 = action.d20;
      let biasNote = '';
      if (
        delegate.biasTarget === action.dignitaryId &&
        delegate.biasKind === 'fortune-reroll' &&
        typeof action.rerollD20 === 'number'
      ) {
        effectiveD20 = Math.max(action.d20, action.rerollD20);
        biasNote = ` (${delegate.name} fortune reroll: kept ${effectiveD20})`;
      }

      const total = effectiveD20 + action.modifier + circumstance;
      let degree = evaluateDegree(effectiveD20, total, spec.dc);

      const activeBiasKind =
        delegate.biasTarget === action.dignitaryId
          ? delegate.biasKind
          : delegate.secondaryBiasTarget === action.dignitaryId
            ? delegate.secondaryBiasKind
            : undefined;

      if (activeBiasKind === 'crit-fail-to-fail' && degree === 'criticalFailure') {
        degree = 'failure';
        biasNote = ` (${delegate.name} shielded critical failure → failure)`;
      } else if (activeBiasKind === 'crit-downgrade' && degree === 'criticalSuccess') {
        degree = 'success';
        biasNote = ` (${delegate.name} friction downgraded critical success → success)`;
      } else if (activeBiasKind === 'fail-worsen' && degree === 'failure') {
        degree = 'criticalFailure';
        biasNote = ` (${delegate.name} friction worsened failure → critical failure)`;
      } else if (activeBiasKind === 'success-to-crit' && degree === 'success') {
        degree = 'criticalSuccess';
        biasNote = ` (${delegate.name} shared artistry upgraded success → critical success!)`;
      }

      let delta = 0;
      if (degree === 'criticalSuccess') delta = 2;
      else if (degree === 'success') delta = 1;
      else if (degree === 'criticalFailure') delta = -1;

      const prevScore = b4.dignitaryInfluence[action.dignitaryId];
      const nextScore = Math.max(0, Math.min(spec.maxInfluence, prevScore + delta));
      const nextInfluence = {
        ...b4.dignitaryInfluence,
        [action.dignitaryId]: nextScore,
      };

      const newlyWonOver =
        action.dignitaryId !== 'kiruka' &&
        nextScore >= spec.winOverThreshold &&
        !b4.wonOverDignitaries.includes(action.dignitaryId);
      const nextWonOver = newlyWonOver
        ? [...b4.wonOverDignitaries, action.dignitaryId]
        : b4.wonOverDignitaries;

      if (newlyWonOver && nextInfluence.kiruka < 8) {
        nextInfluence.kiruka = Math.min(8, nextInfluence.kiruka + 1);
      }
      if (action.dignitaryId === 'four-pillars' && prevScore < 4 && nextScore >= 4) {
        nextInfluence.zubar = Math.min(8, nextInfluence.zubar + 1);
      }

      const assassinationReady =
        nextInfluence['temba-safu'] >= 8 && b4.assassinationFavorStatus === 'locked'
          ? 'ready'
          : b4.assassinationFavorStatus;

      const flags: string[] = [];
      if (newlyWonOver) flags.push(`b4_won_${action.dignitaryId}`);
      if (nextInfluence.kiruka >= 8) flags.push('s12_kiruka_audience_unlocked');
      if (assassinationReady === 'ready' && b4.assassinationFavorStatus === 'locked') {
        flags.push('s12_temba_assassination_favor');
      }

      const summary =
        `${action.characterName} lobbied ${spec.name} (${action.skill} ${total} vs DC ${spec.dc}, ${degree}${biasNote}): ` +
        `Influence ${prevScore} → ${nextScore}/${spec.maxInfluence}` +
        (newlyWonOver ? ` · Won over! Speaker Kiruka rose to ${nextInfluence.kiruka}/8.` : '.') +
        (assassinationReady === 'ready' && b4.assassinationFavorStatus === 'locked'
          ? ' Unlocked Temba Safu’s Lethal Assassination Favor!'
          : '');

      return {
        ok: true,
        state: {
          ...state,
          book4: {
            ...b4,
            dignitaryInfluence: nextInfluence,
            wonOverDignitaries: nextWonOver,
            assassinationFavorStatus: assassinationReady,
          },
          log: [
            { id: `b4-inf-${state.log.length + 1}`, month: state.academicMonth, category: 'diplomacy', summary, degree },
            ...state.log,
          ].slice(0, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: newlyWonOver ? 40 : delta > 0 ? 15 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'RECORD_CITY_LAW_STRIKE') {
      const nextStrikes = Math.min(3, b4.cityLawStrikes + 1);
      const fineGp = nextStrikes === 2 ? -100 : 0;
      const summary = `Mzala City Law Strike ${nextStrikes}/3 (${action.reason}) — ${computeCityLawStatus(nextStrikes)}.`;
      return {
        ok: true,
        state: {
          ...state,
          book4: { ...b4, cityLawStrikes: nextStrikes },
          log: [
            { id: `b4-law-${state.log.length + 1}`, month: state.academicMonth, category: 'diplomacy', summary },
            ...state.log,
          ].slice(0, 60),
        },
        goldDeltaGp: fineGp,
        worldFlagsAdded: nextStrikes >= 3 ? ['s12_mzala_arrest_warrant'] : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'RECORD_COMBAT_RUSE') {
      const nextPoints = Math.max(0, b4.combatRusePoints + action.pointsDelta);
      const tier = computeCombatRuseTier(nextPoints);
      const summary =
        `Combat Ruse Points ${b4.combatRusePoints} → ${nextPoints}` +
        (action.note ? ` (${action.note})` : '') +
        ` — ${tier.label}.`;
      return {
        ok: true,
        state: {
          ...state,
          book4: { ...b4, combatRusePoints: nextPoints },
          log: [
            { id: `b4-ruse-${state.log.length + 1}`, month: state.academicMonth, category: 'diplomacy', summary },
            ...state.log,
          ].slice(0, 60),
        },
        worldFlagsAdded: nextPoints >= 4 ? ['s12_workana_ruse_set'] : undefined,
        xpAwarded: action.pointsDelta > 0 ? 20 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'PERFORM_NECROPOLIS_RESEARCH') {
      const dc = 30;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegree(action.d20, total, dc);
      const currentChar = ensureCharacterAcademia(state, action.characterId);
      let nextChar = currentChar;
      let barred = b4.necropolisBarred;

      if (degree === 'criticalSuccess') {
        nextChar = applyStudyIncrement(currentChar, 'primary', 2, action.characterLevel);
      } else if (degree === 'success') {
        nextChar = applyStudyIncrement(currentChar, 'primary', 1, action.characterLevel);
      } else if (degree === 'criticalFailure') {
        barred = true;
      }

      const summary =
        degree === 'criticalFailure'
          ? `${action.characterName} disturbed a cursed tomb during Western Necropolis Practical Research (${total} vs DC ${dc}) — gained Doomed 1 and barred from further Necropolis entry!`
          : `${action.characterName} completed a month of Western Necropolis Practical Research (${total} vs DC ${dc}, ${degree}) — primary branch now Lv ${nextChar.primaryLevel}.`;

      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: nextChar },
          book4: {
            ...b4,
            necropolisResearchCount: b4.necropolisResearchCount + 1,
            necropolisBarred: barred,
          },
          log: [
            { id: `b4-necro-${state.log.length + 1}`, month: state.academicMonth, category: 'academia', summary, degree },
            ...state.log,
          ].slice(0, 60),
        },
        xpAwarded: degree === 'criticalSuccess' ? 40 : degree === 'success' ? 20 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'HOLD_WAKENA_AUDIENCE') {
      const totalInf = computeTotalBook4Influence(b4);
      const policy = computeWakenaPolicyTier(totalInf);
      const summary = `Held Audience with Sol-King Wakena (${totalInf} Total Influence) — ${policy.label}. Accepted One Last Request: clear the Shrine of the Eclipse & recover the Tablets of Fire.`;
      return {
        ok: true,
        state: {
          ...state,
          book4: { ...b4, wakenaAudienceHeld: true },
          log: [
            { id: `b4-wakena-${state.log.length + 1}`, month: state.academicMonth, category: 'diplomacy', summary },
            ...state.log,
          ].slice(0, 60),
        },
        worldFlagsAdded: ['s12_wakena_audience_complete', `s12_wakena_policy_tier_${policy.tier}`],
        xpAwarded: 80,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_ECLIPSE_SHRINE') {
      const nextB4: Book4TempleCityState = {
        ...b4,
        twilightLanternFound: action.twilightLanternFound ?? b4.twilightLanternFound,
        middayLanternFound: action.middayLanternFound ?? b4.middayLanternFound,
        sewelAllied: action.sewelAllied ?? b4.sewelAllied,
        gambulaOutcome: action.gambulaOutcome ?? b4.gambulaOutcome,
        umandaOutcome:
          action.dajermaApotheosis === 'ascended'
            ? 'freed'
            : (action.umandaOutcome ?? b4.umandaOutcome),
        dajermaApotheosis: action.dajermaApotheosis ?? b4.dajermaApotheosis,
        tabletsRecovered: action.tabletsRecovered !== undefined
          ? Math.max(0, Math.min(4, action.tabletsRecovered))
          : b4.tabletsRecovered,
        goldenPlateMapFound: action.goldenPlateMapFound ?? b4.goldenPlateMapFound,
      };
      const flags: string[] = [];
      if (nextB4.twilightLanternFound) flags.push('s13_twilight_lantern');
      if (nextB4.middayLanternFound) flags.push('s13_midday_lantern');
      if (nextB4.sewelAllied) flags.push('s13_sewel_allied');
      if (nextB4.gambulaOutcome === 'allied') flags.push('s13_gambula_allied');
      if (nextB4.dajermaApotheosis === 'ascended') flags.push('s13_dajerma_ascended');
      if (nextB4.tabletsRecovered >= 4) flags.push('s13_tablets_recovered');
      if (nextB4.goldenPlateMapFound) flags.push('s13_golden_map_found');

      const summary =
        `Shrine of the Eclipse updated — Lanterns: ${nextB4.twilightLanternFound ? 'Twilight' : '—'}/${nextB4.middayLanternFound ? 'Midday' : '—'}, ` +
        `Dajerma: ${nextB4.dajermaApotheosis}, Gambula: ${nextB4.gambulaOutcome}, Tablets: ${nextB4.tabletsRecovered}/4` +
        (nextB4.goldenPlateMapFound ? ' · Golden Plate Map of Osibura secured!' : '.');

      return {
        ok: true,
        state: {
          ...state,
          book4: nextB4,
          log: [
            { id: `b4-shrine-${state.log.length + 1}`, month: state.academicMonth, category: 'expedition', summary },
            ...state.log,
          ].slice(0, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: action.dajermaApotheosis === 'ascended' && b4.dajermaApotheosis !== 'ascended' ? 120 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'PERFORM_OSIBURA_RESEARCH') {
      const dc = 32;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegree(action.d20, total, dc);
      const currentChar = ensureCharacterAcademia(state, action.characterId);
      let nextChar = currentChar;
      let tpDelta = 0;

      if (degree === 'criticalSuccess') {
        nextChar = applyStudyIncrement(currentChar, 'primary', 2, action.characterLevel);
        tpDelta = action.takeSecretGamble ? 2 : 1;
      } else if (degree === 'success') {
        nextChar = applyStudyIncrement(currentChar, 'primary', 1, action.characterLevel);
        tpDelta = 1;
      }

      const nextTp = Math.min(4, b4.treasurePoints + tpDelta);
      const summary =
        `${action.characterName} conducted Osibura Practical Research (${total} vs DC ${dc}, ${degree})` +
        (tpDelta > 0 ? ` — earned +${tpDelta} Treasure Point${tpDelta > 1 ? 's' : ''} (${nextTp}/4) & Primary Branch Lv ${nextChar.primaryLevel}.` : '.');

      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: nextChar },
          book4: {
            ...b4,
            osiburaResearchCount: b4.osiburaResearchCount + 1,
            treasurePoints: nextTp,
          },
          log: [
            { id: `b4-osibura-res-${state.log.length + 1}`, month: state.academicMonth, category: 'academia', summary, degree },
            ...state.log,
          ].slice(0, 60),
        },
        xpAwarded: tpDelta > 0 ? 30 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'REDEEM_TREASURE_POINTS') {
      const nextTp = Math.max(0, b4.treasurePoints - action.cost);
      const rewardLabel = `${action.rewardName} (${action.cost} TP)`;
      const goldBonus = action.cost === 1 && /1,?000\s*gp/i.test(action.rewardName) ? 1000 : 0;
      const summary = `Redeemed ${action.cost} Osibura Treasure Point${action.cost > 1 ? 's' : ''} at the Bazaar of Favors for ${action.rewardName} (${nextTp}/4 TP remaining).`;
      return {
        ok: true,
        state: {
          ...state,
          book4: {
            ...b4,
            treasurePoints: nextTp,
            redeemedOsiburaRewards: [...b4.redeemedOsiburaRewards, rewardLabel],
          },
          log: [
            { id: `b4-tp-${state.log.length + 1}`, month: state.academicMonth, category: 'campus', summary },
            ...state.log,
          ].slice(0, 60),
        },
        goldDeltaGp: goldBonus,
        logEntry: summary,
      };
    }

    // UPDATE_OSIBURA_AND_SIEGE
    const usedAssassination = Boolean(action.spendAssassinationFavor);
    const nextTp = action.stampedeRescued && !b4.stampedeRescued
      ? Math.min(4, b4.treasurePoints + 1)
      : b4.treasurePoints;

    const nextB4: Book4TempleCityState = {
      ...b4,
      canopyWrestlingWon: action.canopyWrestlingWon ?? b4.canopyWrestlingWon,
      stampedeRescued: action.stampedeRescued ?? b4.stampedeRescued,
      nemesisWellVisionSeen: action.nemesisWellVisionSeen ?? b4.nemesisWellVisionSeen,
      treasurePoints: nextTp,
      siegeWavesCleared:
        action.siegeWavesCleared !== undefined
          ? Math.max(0, Math.min(5, action.siegeWavesCleared))
          : b4.siegeWavesCleared,
      assassinationFavorStatus: usedAssassination ? 'spent' : b4.assassinationFavorStatus,
      workanaSiegeOutcome: usedAssassination
        ? 'assassinated'
        : (action.workanaSiegeOutcome ?? b4.workanaSiegeOutcome),
      eclipseAidTriggered: action.eclipseAidTriggered ?? b4.eclipseAidTriggered,
      dimariBroughtToSunbough: action.dimariBroughtToSunbough ?? b4.dimariBroughtToSunbough,
    };

    const flags: string[] = [];
    if (nextB4.canopyWrestlingWon) flags.push('s14_canopy_wrestling_won');
    if (nextB4.stampedeRescued) flags.push('s14_stampede_rescued');
    if (nextB4.nemesisWellVisionSeen) flags.push('s14_nemesis_well_vision');
    if (usedAssassination) flags.push('s15_workana_assassinated');
    if (nextB4.eclipseAidTriggered) flags.push('s15_eclipse_aid_triggered');
    if (nextB4.dimariBroughtToSunbough) flags.push('s15_book4_complete', 's15_crimson_gate_revealed');

    const summary = usedAssassination
      ? 'Invoked Inquisitor-Chief Temba Safu’s Assassination Favor — Spear-Marshal Workana falls silently before Wave 4 begins (full Severe 14 XP awarded)!'
      : `Osibura & Siege updated — Waves Cleared: ${nextB4.siegeWavesCleared}/5, Treasure Points: ${nextB4.treasurePoints}/4, Workana: ${nextB4.workanaSiegeOutcome}` +
        (nextB4.eclipseAidTriggered ? ' · Dajerma’s Total Solar Eclipse active!' : '') +
        (nextB4.dimariBroughtToSunbough ? ' · Elder Dimari arrived at Sunbough & revealed the Crimson Gate!' : '.');

    return {
      ok: true,
      state: {
        ...state,
        book4: nextB4,
        log: [
          { id: `b4-siege-${state.log.length + 1}`, month: state.academicMonth, category: 'siege', summary },
          ...state.log,
        ].slice(0, 60),
      },
      worldFlagsAdded: flags.length ? flags : undefined,
      xpAwarded: usedAssassination ? 120 : action.stampedeRescued && !b4.stampedeRescued ? 30 : 0,
      logEntry: summary,
    };
  },
  summarize(state) {
    const b4 = ensureBook4State(state);
    const totalInf = computeTotalBook4Influence(b4);
    const policy = computeWakenaPolicyTier(totalInf);
    return [
      { label: 'Speaker Kiruka Gate', value: `${b4.dignitaryInfluence.kiruka} / 8` },
      { label: 'Wakena Policy', value: `Tier ${policy.tier} (${totalInf} Inf)` },
      { label: 'Siege Ritual Waves', value: `${b4.siegeWavesCleared} / 5` },
    ];
  },
};
