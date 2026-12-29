import type { AdventurePathSubsystem } from '../../../lib/campaigns/apFramework/types';
import type {
  ChainsApState,
  CharacterOathRelicRecord,
  CoverIdentityStatus,
  HeatTier,
  InfernalLoopholeId,
  OathRelicAction,
  OathRelicAlignment,
  OathRelicAspectId,
  OathRelicStance,
  OathRelicTier,
  SafehouseHeatAction,
} from './types';

export interface InfernalLoopholeSpec {
  readonly id: InfernalLoopholeId;
  readonly actNumber: 1 | 2 | 3 | 4 | 5 | 6;
  readonly title: string;
  readonly targetBoss: string;
  readonly sourceClause: string;
  readonly tacticalPayoff: string;
}

export const INFERNAL_LOOPHOLES: readonly InfernalLoopholeSpec[] = [
  {
    id: 'loophole-1-vex-witness',
    actNumber: 1,
    title: 'Loophole I · Unwitnessed Probate Rider',
    targetBoss: 'Magistrate Cassian Vex (Act I Climax)',
    sourceClause: 'Blackmail packet intercepted in Velvet Alley proves Vex forged his own witness signatures.',
    tacticalPayoff: 'Strips Vex’s opening infernal-contract buff (starts Frightened 1 & Off-Guard) and causes his Enforcer to desert.',
  },
  {
    id: 'loophole-2-opera-notary',
    actNumber: 2,
    title: 'Loophole II · Expired Westcrown Martial Charter',
    targetBoss: 'Lictor-Adjutant Corvinus (Act II Boss)',
    sourceClause: 'Original imperial bank deeds show Hellknight curfew warrants lapsed without Chancellery counter-seal.',
    tacticalPayoff: 'Neutralizes Corvinus’s Dottari backup squad and grants +2 circumstance to Society/Diplomacy appeals.',
  },
  {
    id: 'loophole-3-malphas-audit',
    actNumber: 3,
    title: 'Loophole III · Double-Counted Tithe Quorum',
    targetBoss: 'Arch-Scrivener Malphas (Act III Boss)',
    sourceClause: 'Relay-keep scrying logs reveal Ravounel coastal parishes were billed twice under contradictory jurisdiction.',
    tacticalPayoff: 'Nullifies Malphas’s Contract-Shield ward and strips his opening infernal-writ reaction.',
  },
  {
    id: 'loophole-4-foundry-tithe',
    actNumber: 4,
    title: 'Loophole IV · Unauthorized Nidal Sub-Lease',
    targetBoss: 'Barbed-Charter Heresy Devil Ayngavhaul (Act IV Boss)',
    sourceClause: 'Rust-Chain Foundry shipping tallies prove House Thrune pledged border ley-lines to Nidal without Dis consent.',
    tacticalPayoff: 'Forces Ayngavhaul to dismiss its Shadow-Enforcer witness at initiative roll.',
  },
  {
    id: 'loophole-5-egorian-signet',
    actNumber: 5,
    title: 'Loophole V · Counterfeit Imperial Seal Die',
    targetBoss: 'Handmaiden Gylou & High Inquisitor Valerius (Act V)',
    sourceClause: 'Treasury counter-signet exposes forged red-wax seals used to rubber-stamp Egorian soul foreclosures.',
    tacticalPayoff: 'Cancels the Sanctum alarm glyph and lowers Inquisitor Valerius’s opening spell DC by 2 for Round 1.',
  },
  {
    id: 'loophole-6-thrune-breach',
    actNumber: 6,
    title: 'Loophole VI · Material Breach of the Ashen Crown',
    targetBoss: 'Arch-Factor Baalzerek, Lord of the Ashen Crown (Act VII Finale)',
    sourceClause: 'Iron-Gate Registry addendum proves House Thrune defaulted on its own first-century tribute clause.',
    tacticalPayoff: 'Cracks Baalzerek’s iron immunity/ward and empowers the party to legally shred the Ashen Crown Charter at Level 20.',
  },
];

export interface OathRelicGiftSpec {
  readonly id: string;
  readonly aspect: OathRelicAspectId;
  readonly aspectLabel: string;
  readonly alignment: OathRelicAlignment;
  readonly tier: 'minor' | 'major' | 'grand';
  readonly minLevel: 2 | 5 | 9 | 13 | 17;
  readonly name: string;
  readonly pf2eEffect: string;
  readonly nativePrimitive: string;
}

export const OATH_RELIC_GIFTS: readonly OathRelicGiftSpec[] = [
  // Light (Purify)
  {
    id: 'chains-gift-light-minor',
    aspect: 'light',
    aspectLabel: 'Light (Purify)',
    alignment: 'purify',
    tier: 'minor',
    minLevel: 2,
    name: 'Dawn-Rose Flare',
    pf2eEffect: '2 actions, 1/10 min: 20-ft burst of radiant light reveals invisible/concealed foes (DC = class DC Fortitude vs. Dazzled 1 round).',
    nativePrimitive: 'SaveActivity + RevealHidden',
  },
  {
    id: 'chains-gift-light-major',
    aspect: 'light',
    aspectLabel: 'Light (Purify)',
    alignment: 'purify',
    tier: 'major',
    minLevel: 9,
    name: 'Beacon of the Unbound Rose',
    pf2eEffect: '1 action, 1/hr: Counteract darkness/shadow effects and grant allies in 30 ft +1 status to Perception vs. Nidal stealth.',
    nativePrimitive: 'Counteract + Aura',
  },
  {
    id: 'chains-gift-light-grand',
    aspect: 'light',
    aspectLabel: 'Light (Purify)',
    alignment: 'purify',
    tier: 'grand',
    minLevel: 17,
    name: 'Sunbreak Verdict',
    pf2eEffect: '2 actions, 1/day: 60-ft line deals 10d6 spirit/vitality damage with Holy trait; fiends blinded 1 round on failed Reflex.',
    nativePrimitive: 'SaveActivity + HolyDamage',
  },
  // Celestial (Purify)
  {
    id: 'chains-gift-celestial-minor',
    aspect: 'celestial',
    aspectLabel: 'Celestial (Purify)',
    alignment: 'purify',
    tier: 'minor',
    minLevel: 2,
    name: 'Sanctified Oath-Brand',
    pf2eEffect: 'Passive: Weapons gain the Holy trait and +1 status to saves against Frightened or devil mental effects.',
    nativePrimitive: 'DamageAlteration(Holy) + SaveBonus',
  },
  {
    id: 'chains-gift-celestial-major',
    aspect: 'celestial',
    aspectLabel: 'Celestial (Purify)',
    alignment: 'purify',
    tier: 'major',
    minLevel: 9,
    name: 'Halo Against Hellfire',
    pf2eEffect: 'Reaction, 1/hr: Grant an ally within 30 ft fire & unholy resistance 10 against an infernal Strike or spell.',
    nativePrimitive: 'Reaction + Resistance',
  },
  {
    id: 'chains-gift-celestial-grand',
    aspect: 'celestial',
    aspectLabel: 'Celestial (Purify)',
    alignment: 'purify',
    tier: 'grand',
    minLevel: 17,
    name: 'Choir of Broken Chains',
    pf2eEffect: '2 actions, 1/day: Remove Grabbed, Restrained, Frightened, and attempt Counteract on one planar binding in 30 ft.',
    nativePrimitive: 'CleanseCondition + Counteract',
  },
  // Air (Purify)
  {
    id: 'chains-gift-air-minor',
    aspect: 'air',
    aspectLabel: 'Air (Purify)',
    alignment: 'purify',
    tier: 'minor',
    minLevel: 2,
    name: 'Canal-Breeze Escape',
    pf2eEffect: '1 action, 1/10 min: Step 10 ft or gain +2 status to Escape grapples, manacles, and barbed chains.',
    nativePrimitive: 'Mobility + EscapeBonus',
  },
  {
    id: 'chains-gift-air-major',
    aspect: 'air',
    aspectLabel: 'Air (Purify)',
    alignment: 'purify',
    tier: 'major',
    minLevel: 9,
    name: 'Rooftop Zephyr Stride',
    pf2eEffect: '1 action, 1/hr: Gain a 30-ft Fly Speed until end of turn, ignoring curfew barricades and difficult rubble.',
    nativePrimitive: 'TempSpeed(Fly)',
  },
  {
    id: 'chains-gift-air-grand',
    aspect: 'air',
    aspectLabel: 'Air (Purify)',
    alignment: 'purify',
    tier: 'grand',
    minLevel: 17,
    name: 'Gale of Ravounel',
    pf2eEffect: '2 actions, 1/day: 30-ft emanation pushes foes 20 ft (Fortitude) and disperses toxic/brimstone clouds.',
    nativePrimitive: 'ForcedMovement + DispelCloud',
  },
  // Fire (Subvert)
  {
    id: 'chains-gift-fire-minor',
    aspect: 'fire',
    aspectLabel: 'Fire (Subvert)',
    alignment: 'subvert',
    tier: 'minor',
    minLevel: 2,
    name: 'Brimstone-Searing Edge',
    pf2eEffect: '1 action, 1/10 min: Next Strike deals +1d6 acid/force brimstone lash (bypasses devils’ fire immunity!).',
    nativePrimitive: 'StrikeRider(Acid/Force)',
  },
  {
    id: 'chains-gift-fire-major',
    aspect: 'fire',
    aspectLabel: 'Fire (Subvert)',
    alignment: 'subvert',
    tier: 'major',
    minLevel: 9,
    name: 'Stolen Furnace Ward',
    pf2eEffect: 'Passive: Gain fire resistance equal to half level; when struck by fire, redirect 2d6 force damage back at attacker.',
    nativePrimitive: 'Resistance(Fire) + Thorns(Force)',
  },
  {
    id: 'chains-gift-fire-grand',
    aspect: 'fire',
    aspectLabel: 'Fire (Subvert)',
    alignment: 'subvert',
    tier: 'grand',
    minLevel: 17,
    name: 'Dis Furnace Unchained',
    pf2eEffect: '2 actions, 1/day: 20-ft burst deals 10d6 spirit + force slag damage that melts devil resistance for 1 round.',
    nativePrimitive: 'SaveActivity + StripResistance',
  },
  // Shadow (Subvert)
  {
    id: 'chains-gift-shadow-minor',
    aspect: 'shadow',
    aspectLabel: 'Shadow (Subvert)',
    alignment: 'subvert',
    tier: 'minor',
    minLevel: 2,
    name: 'Velvet-Alley Cloak',
    pf2eEffect: '1 action, 1/10 min: Become Concealed until end of next turn while in dim light or darkness; +1 status to Stealth.',
    nativePrimitive: 'Condition(Concealed) + SkillBonus',
  },
  {
    id: 'chains-gift-shadow-major',
    aspect: 'shadow',
    aspectLabel: 'Shadow (Subvert)',
    alignment: 'subvert',
    tier: 'major',
    minLevel: 9,
    name: 'Nidal Veil-Step',
    pf2eEffect: '1 action, 1/hr: Teleport 30 ft from one shadow to another; target of your next Strike is Off-Guard.',
    nativePrimitive: 'Teleport + OffGuard',
  },
  {
    id: 'chains-gift-shadow-grand',
    aspect: 'shadow',
    aspectLabel: 'Shadow (Subvert)',
    alignment: 'subvert',
    tier: 'grand',
    minLevel: 17,
    name: 'Eclipse of the Opera-Crypt',
    pf2eEffect: '2 actions, 1/day: Wrap up to 4 allies in mobile shadow-concealment for 1 minute without blocking ally sight.',
    nativePrimitive: 'PartyBuff(Concealed)',
  },
  // Mind (Subvert)
  {
    id: 'chains-gift-mind-minor',
    aspect: 'mind',
    aspectLabel: 'Mind (Subvert)',
    alignment: 'subvert',
    tier: 'minor',
    minLevel: 2,
    name: 'Counter-Subpoena Glare',
    pf2eEffect: '1 action, 1/10 min: Target within 30 ft attempts Will save or becomes Stupefied 1 (2 on crit fail) and loses reactions.',
    nativePrimitive: 'SaveActivity + Stupefied',
  },
  {
    id: 'chains-gift-mind-major',
    aspect: 'mind',
    aspectLabel: 'Mind (Subvert)',
    alignment: 'subvert',
    tier: 'major',
    minLevel: 9,
    name: 'Clause-Breaker Telepathy',
    pf2eEffect: 'Passive: 60-ft silent cell telepathy; +2 status to Deception, Society, and Legal Lore in courtroom or gala scenes.',
    nativePrimitive: 'Telepathy + SkillBonus',
  },
  {
    id: 'chains-gift-mind-grand',
    aspect: 'mind',
    aspectLabel: 'Mind (Subvert)',
    alignment: 'subvert',
    tier: 'grand',
    minLevel: 17,
    name: 'Injunction of Silence',
    pf2eEffect: '2 actions, 1/day: Bind an enemy spellcaster or devil (Will save) from speaking verbal/concentrate decrees for 2 rounds.',
    nativePrimitive: 'SaveActivity + Silence',
  },
  // Metal (Either)
  {
    id: 'chains-gift-metal-minor',
    aspect: 'metal',
    aspectLabel: 'Metal (Either)',
    alignment: 'either',
    tier: 'minor',
    minLevel: 2,
    name: 'Silver-Edge Re-Forging',
    pf2eEffect: 'Passive: Equipped weapon counts as Silver to trigger devil weaknesses; +1 status to Force Open iron locks.',
    nativePrimitive: 'DamageAlteration(Silver)',
  },
  {
    id: 'chains-gift-metal-major',
    aspect: 'metal',
    aspectLabel: 'Metal (Either)',
    alignment: 'either',
    tier: 'major',
    minLevel: 9,
    name: 'Shatter Manacle Ward',
    pf2eEffect: 'Reaction, 1/10 min: Reduce slashing/piercing damage from devil claws or construct halberds by 10 and disarm grab.',
    nativePrimitive: 'Reaction + DamageReduction',
  },
  {
    id: 'chains-gift-metal-grand',
    aspect: 'metal',
    aspectLabel: 'Metal (Either)',
    alignment: 'either',
    tier: 'grand',
    minLevel: 17,
    name: 'Adamantine Charter-Breaker',
    pf2eEffect: '2 actions, 1/day: Strikes treat targets as having Hardness 0 and bypass all physical/silver/adamantine devil resistances for 1 minute.',
    nativePrimitive: 'BypassResistance(AllPhysical)',
  },
];

export function heatTierForValue(heat: number): HeatTier {
  if (heat >= 6) return 'Compromised Door';
  if (heat >= 4) return 'Inquisitor Sweep';
  if (heat >= 2) return 'Curfew Watch';
  return 'Ghost Cell';
}

export function createInitialChainsState(): ChainsApState {
  return {
    schemaVersion: 1,
    safehouseHeat: 1,
    heatTier: 'Ghost Cell',
    compromisedSweepActive: false,
    sweepsSurvived: 0,
    coverIdentityStatus: 'Fresh',
    collectedLoopholes: [],
    invokedLoopholes: [],
    characterRelics: [
      {
        characterId: 'pc-chains-1',
        characterName: 'Cell Vanguard',
        relicName: 'Cracked Brass Thrune Seal',
        primaryAspect: 'light',
        stance: 'purify',
        tier: 'Dormant',
        awakenedGiftIds: [],
        nullifyClauseUsed: false,
      },
      {
        characterId: 'pc-chains-2',
        characterName: 'Opera Infiltrator',
        relicName: 'Snapped Iron Court-Manacle',
        primaryAspect: 'shadow',
        stance: 'subvert',
        tier: 'Dormant',
        awakenedGiftIds: [],
        nullifyClauseUsed: false,
      },
    ],
    factionStandings: {
      'unbound-rose-cell': 2,
      'ravounel-sympathizers': 1,
      'house-thrune-chancellery': -2,
      'nidal-velvet-brokers': 0,
      'chancellery-of-dis': -1,
    },
    solvedMysteryIds: [],
    failedMysteryAttempts: {},
    chronicleLog: [
      'Cell established beneath the Sunken Proscenium Opera-Crypt. Thrune Scrutiny Heat: 1 (Ghost Cell).',
    ],
  };
}

export function isValidChainsState(value: unknown): value is ChainsApState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    v.schemaVersion === 1 &&
    typeof v.safehouseHeat === 'number' &&
    typeof v.heatTier === 'string' &&
    typeof v.coverIdentityStatus === 'string' &&
    Array.isArray(v.collectedLoopholes) &&
    Array.isArray(v.characterRelics) &&
    Array.isArray(v.solvedMysteryIds)
  );
}

export function getActSevenCharterStakes(state: ChainsApState): {
  readonly loopholesCollected: number;
  readonly loopholesInvoked: number;
  readonly disBreachUnlocked: boolean;
  readonly baalzerekCondition: string;
} {
  const count = state.collectedLoopholes.length;
  const invoked = state.invokedLoopholes.length;
  const voidingSolved = state.solvedMysteryIds.includes('chains-mystery-voiding-seal');
  const disBreachUnlocked =
    count >= 5 || state.collectedLoopholes.includes('loophole-6-thrune-breach') || voidingSolved;

  if (disBreachUnlocked && voidingSolved) {
    return {
      loopholesCollected: count,
      loopholesInvoked: invoked,
      disBreachUnlocked: true,
      baalzerekCondition:
        'Ashen Crown Charter Legally Shattered: Baalzerek loses planar immunity, starts Frightened 2 & Stupefied 1, and his Eremite witness stands down.',
    };
  }
  if (count >= 3) {
    return {
      loopholesCollected: count,
      loopholesInvoked: invoked,
      disBreachUnlocked,
      baalzerekCondition:
        'Contested Charter: Invoked Loopholes strip Baalzerek’s opening defensive ward and disable one Chancellery trap.',
    };
  }
  return {
    loopholesCollected: count,
    loopholesInvoked: invoked,
    disBreachUnlocked: false,
    baalzerekCondition:
      'Uncontested Iron Charter: Baalzerek fights at full Pit Fiend authority with intact Chancellery wards—recover more Loopholes across Acts I–VI!',
  };
}

function tierForGiftCount(count: number): OathRelicTier {
  if (count >= 5) return 'Grand';
  if (count === 4) return 'Major 2';
  if (count === 3) return 'Major 1';
  if (count === 2) return 'Minor 2';
  if (count === 1) return 'Minor 1';
  return 'Dormant';
}

function aspectAlignment(aspect: OathRelicAspectId): OathRelicAlignment {
  if (aspect === 'light' || aspect === 'celestial' || aspect === 'air') return 'purify';
  if (aspect === 'fire' || aspect === 'shadow' || aspect === 'mind') return 'subvert';
  return 'either';
}

function combinedStance(primary: OathRelicStance, secondary: OathRelicAspectId): OathRelicStance {
  const secAlign = aspectAlignment(secondary);
  if (secAlign === 'either') return primary;
  if (primary === 'mixed') return 'mixed';
  return primary === secAlign ? primary : 'mixed';
}

export const safehouseHeatSubsystem: AdventurePathSubsystem<ChainsApState, SafehouseHeatAction> = {
  id: 'chains-safehouse-heat',
  name: 'Safehouse Heat & Infernal Loopholes',
  description:
    'Manage Thrune Scrutiny (Heat 0–6), forged Cover Identities, and six Infernal Loopholes that strip boss buffs and shatter the Ashen Crown Charter.',
  applyAction(state, action) {
    if (action.type === 'adjust-heat') {
      const nextHeat = Math.max(0, Math.min(6, state.safehouseHeat + action.delta));
      const nextTier = heatTierForValue(nextHeat);
      const compromised = nextHeat >= 6 ? true : state.compromisedSweepActive;
      const logEntry = `Heat ${action.delta >= 0 ? `+${action.delta}` : action.delta} -> ${nextHeat}/6 (${nextTier}): ${action.reason}`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          safehouseHeat: nextHeat,
          heatTier: nextTier,
          compromisedSweepActive: compromised,
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'run-broadsheet-counter-rumor') {
      const nextHeat = Math.max(0, state.safehouseHeat - 1);
      const nextTier = heatTierForValue(nextHeat);
      const nextCover: CoverIdentityStatus =
        state.coverIdentityStatus === 'Burned' ? 'Suspected' : 'Fresh';
      const logEntry = `Broadsheet Counter-Rumor printed by Daria Ironquill: Heat -> ${nextHeat}/6 (${nextTier}), Cover Papers -> ${nextCover}.`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          safehouseHeat: nextHeat,
          heatTier: nextTier,
          coverIdentityStatus: nextCover,
          factionStandings: {
            ...state.factionStandings,
            'unbound-rose-cell': Math.min(5, (state.factionStandings['unbound-rose-cell'] ?? 0) + 1),
          },
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'resolve-compromised-sweep') {
      const logEntry =
        'Compromised Door Sweep repelled! Cell rotated canal hatches; Heat dropped cleanly back to 2 (Curfew Watch).';
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          safehouseHeat: 2,
          heatTier: 'Curfew Watch',
          compromisedSweepActive: false,
          sweepsSurvived: state.sweepsSurvived + 1,
          coverIdentityStatus: 'Suspected',
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'set-cover-status') {
      const logEntry = `Cover Identities -> ${action.status}: ${action.reason}`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          coverIdentityStatus: action.status,
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'collect-loophole') {
      if (state.collectedLoopholes.includes(action.loopholeId)) {
        return { ok: false, state, reason: 'Loophole already notarized.' };
      }
      const spec = INFERNAL_LOOPHOLES.find((l) => l.id === action.loopholeId);
      const logEntry = `Loophole Secured — ${spec?.title ?? action.loopholeId}: ${spec?.tacticalPayoff ?? 'Verified by Corvin Talos.'}`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          collectedLoopholes: [...state.collectedLoopholes, action.loopholeId],
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'invoke-loophole') {
      if (
        !state.collectedLoopholes.includes(action.loopholeId) ||
        state.invokedLoopholes.includes(action.loopholeId)
      ) {
        return { ok: false, state, reason: 'Loophole unavailable or already invoked.' };
      }
      const spec = INFERNAL_LOOPHOLES.find((l) => l.id === action.loopholeId);
      const logEntry = `Loophole Invoked — ${spec?.title ?? action.loopholeId} against ${spec?.targetBoss ?? 'Devil Boss'}!`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          invokedLoopholes: [...state.invokedLoopholes, action.loopholeId],
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    return { ok: false, state, reason: 'Unhandled Safehouse Heat action.' };
  },
  summarize(state) {
    return [
      { label: 'Thrune Heat', value: `${state.safehouseHeat}/6 (${state.heatTier})` },
      { label: 'Cover', value: state.coverIdentityStatus },
      { label: 'Loopholes', value: `${state.collectedLoopholes.length}/6 (${state.invokedLoopholes.length} invoked)` },
    ];
  },
};

export const oathRelicSubsystem: AdventurePathSubsystem<ChainsApState, OathRelicAction> = {
  id: 'chains-oath-relics',
  name: 'Unbound Oath-Relics (Purify vs. Subvert)',
  description:
    'Reforge seized Thrune seals into personal relics—choosing Purify (Milani radiance) or Subvert (stolen infernal spark) with transparent faction ripples.',
  applyAction(state, action) {
    if (action.type === 'forge-oath-relic') {
      const existing = state.characterRelics.find((r) => r.characterId === action.characterId);
      const record: CharacterOathRelicRecord = {
        characterId: action.characterId,
        characterName: action.characterName,
        relicName: action.relicName,
        primaryAspect: action.primaryAspect,
        stance: action.stance,
        tier: 'Dormant',
        awakenedGiftIds: [],
        nullifyClauseUsed: false,
      };
      const nextRelics = existing
        ? state.characterRelics.map((r) => (r.characterId === action.characterId ? record : r))
        : [...state.characterRelics, record];
      const nextFactions = { ...state.factionStandings };
      if (action.stance === 'purify') {
        nextFactions['unbound-rose-cell'] = Math.min(5, (nextFactions['unbound-rose-cell'] ?? 0) + 1);
      } else {
        nextFactions['chancellery-of-dis'] = Math.min(5, (nextFactions['chancellery-of-dis'] ?? 0) + 1);
      }
      const logEntry = `Oath-Relic Forged: ${action.characterName} claimed "${action.relicName}" (${action.primaryAspect} · ${action.stance.toUpperCase()}).`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          characterRelics: nextRelics,
          factionStandings: nextFactions,
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'awaken-secondary-aspect') {
      const nextRelics = state.characterRelics.map((r) => {
        if (r.characterId !== action.characterId || r.primaryAspect === action.secondaryAspect) return r;
        return {
          ...r,
          secondaryAspect: action.secondaryAspect,
          stance: combinedStance(r.stance, action.secondaryAspect),
        };
      });
      const logEntry = `Secondary Oath Aspect Awakened (${action.secondaryAspect}) for ${action.characterId}.`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          characterRelics: nextRelics,
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'awaken-gift') {
      const gift = OATH_RELIC_GIFTS.find((g) => g.id === action.giftId);
      if (!gift) return { ok: false, state, reason: 'Unknown Oath-Relic Gift.' };
      const nextRelics = state.characterRelics.map((r) => {
        if (r.characterId !== action.characterId) return r;
        if (r.awakenedGiftIds.includes(gift.id)) return r;
        const nextGifts = [...r.awakenedGiftIds, gift.id];
        return {
          ...r,
          awakenedGiftIds: nextGifts,
          tier: tierForGiftCount(nextGifts.length),
        };
      });
      const nextFactions = { ...state.factionStandings };
      if (gift.alignment === 'purify') {
        nextFactions['unbound-rose-cell'] = Math.min(5, (nextFactions['unbound-rose-cell'] ?? 0) + 1);
      } else if (gift.alignment === 'subvert') {
        nextFactions['nidal-velvet-brokers'] = Math.min(5, (nextFactions['nidal-velvet-brokers'] ?? 0) + 1);
      }
      const logEntry = `Oath-Relic Gift Awakened: ${gift.name} (${gift.aspectLabel}) — ${gift.nativePrimitive}.`;
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          characterRelics: nextRelics,
          factionStandings: nextFactions,
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'use-nullify-clause') {
      const nextRelics = state.characterRelics.map((r) =>
        r.characterId === action.characterId
          ? { ...r, tier: 'Capstone' as const, nullifyClauseUsed: true }
          : r,
      );
      const logEntry =
        'Level 20 Capstone Nullify Clause invoked: bypassed one devil resistance and severed an infernal binding!';
      return {
        ok: true,
        logEntry,
        state: {
          ...state,
          characterRelics: nextRelics,
          chronicleLog: [logEntry, ...state.chronicleLog].slice(0, 20),
        },
      };
    }

    if (action.type === 'rest-recharge-capstone') {
      return {
        ok: true,
        logEntry: 'Daily Oath-Relic Capstone refreshed.',
        state: {
          ...state,
          characterRelics: state.characterRelics.map((r) => ({ ...r, nullifyClauseUsed: false })),
        },
      };
    }

    return { ok: false, state, reason: 'Unhandled Oath-Relic action.' };
  },
  summarize(state) {
    const gifts = state.characterRelics.reduce((sum, r) => sum + r.awakenedGiftIds.length, 0);
    return [
      { label: 'Oath-Relics', value: `${state.characterRelics.length}` },
      { label: 'Awakened Gifts', value: `${gifts}` },
    ];
  },
};
