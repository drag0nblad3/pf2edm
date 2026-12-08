import type { AttributeKey, CharacterSheet, ConditionInstance } from '../../../types/pf2e';
import type { EffectCheckModifier } from '../../../lib/rules/effects/conditions';

/**
 * Act VI · Session 22 Legendary Chronicle Boon Contract
 *
 * Composable native-mechanics spec for the three Resonance Key paths forged in
 * Session 22 (Echoes of the Fallen Pathfinders). Each path grants:
 *   1. A signature high-level magic item from the pinned equipment compendium
 *      (non-artifact, non-intelligent: Weapon for Swords, Utility Shield for Scrolls,
 *      Staff for Spells)
 *   2. A permanent +1 status bonus to each character's class Key Attribute
 *      (modeled strictly through native EffectCheckModifier entries so PF2e
 *      status-bonus non-stacking rules apply automatically across attacks,
 *      skills, saves, perception, and DCs)
 *   3. Unique dialogue gates & alternate-route skips in Sessions 23, 24, 25, and 26
 */

export type ChronicleBoonFlag =
  | 's22_boon_swords_vanguard'
  | 's22_boon_scrolls_foresight'
  | 's22_boon_spells_aegis';

export interface ChronicleBoonPathSpec {
  flag: ChronicleBoonFlag;
  school: 'Swords' | 'Scrolls' | 'Spells';
  title: string;
  subtitle: string;
  signatureItem: {
    name: string;
    equipmentSourceId: string;
    gpValue: number;
    description: string;
  };
  keyAttributeBonusSummary: string;
  futureSessionPayoffs: {
    session23: string;
    session24: string;
    actSeven: string;
  };
}

export const SESSION_22_CHRONICLE_BOON_PATHS: Record<ChronicleBoonFlag, ChronicleBoonPathSpec> = {
  s22_boon_swords_vanguard: {
    flag: 's22_boon_swords_vanguard',
    school: 'Swords',
    title: 'Aspect of the Swords · Vanguard of the Open Road',
    subtitle: 'Forged in the Maze of the Open Road alongside Master Marcos Farabellus',
    signatureItem: {
      name: 'Blade of Four Energies (Greater)',
      equipmentSourceId: 'equipment:AWUzApS5PPwt3TCI',
      gpValue: 20000,
      description:
        'Level 18 +3 greater striking shifting elemental blade from the Maze’s deepest armory; reshapes to match any frontline warrior’s weapon style and cycles Greater Corrosive, Flaming, Frost, or Shock energy each round.',
    },
    keyAttributeBonusSummary:
      'Permanent +1 status bonus to checks and DCs governed by each character’s class Key Attribute (applied via native status modifier stacking).',
    futureSessionPayoffs: {
      session23:
        'Unique vanguard dialogue with Sorrina Westyr & Axiomite commanders; grants +2 Initiative in Fight 1 and Blessed in the Axis Climax.',
      session24:
        'Unlocks the Swords Vanguard Bridge Charge alternate route to break straight past the 6-foe Starstone Bridge Siege Wave (Fight 2) and unique Decemvirate tactical dialogue.',
      actSeven:
        'Unlocks Vanguard breach shortcuts inside the Starstone Chasm (Session 25) and frontline clash bonuses against the First Age Echo (Session 26).',
    },
  },
  s22_boon_scrolls_foresight: {
    flag: 's22_boon_scrolls_foresight',
    school: 'Scrolls',
    title: 'Aspect of the Scrolls · Memory of the First Chronicles',
    subtitle: 'Forged in the Maze of the Open Road alongside Master Kreighton Shaine',
    signatureItem: {
      name: 'Reflecting Shield',
      equipmentSourceId: 'equipment:La9qYc5NHsg423Jb',
      gpValue: 18000,
      description:
        'Uncommon Level 18 mirror-bright high-grade silver utility buckler that keeps your hand free for scrolls and tools, functions as a Spellguard Shield (+2 circumstance to saves against spells when raised), and reflects an enemy spell back at its caster once per day.',
    },
    keyAttributeBonusSummary:
      'Permanent +1 status bonus to checks and DCs governed by each character’s class Key Attribute (applied via native status modifier stacking).',
    futureSessionPayoffs: {
      session23:
        'Unlocks the First-Age Charter Arbitration skip to bypass the 6-foe Axiom Faultline Tribunal (Fight 2) bloodlessly, plus unique dialogue and Off-Guard Round 1 in the Axis Climax.',
      session24:
        'Strips construct resistance in the Outer Cathedral Seals (Fight 3) and unlocks Decemvirate archive dialogue & seal-decoding shortcuts.',
      actSeven:
        'Unlocks First-Age Archive lore skips in Session 25 and reveals the Awakened Echo’s blind-spots in Session 26.',
    },
  },
  s22_boon_spells_aegis: {
    flag: 's22_boon_spells_aegis',
    school: 'Spells',
    title: 'Aspect of the Spells · Harmonic Aegis',
    subtitle: 'Forged in the Maze of the Open Road alongside Master Sorrina Westyr',
    signatureItem: {
      name: 'Staff of Providence (True)',
      equipmentSourceId: 'equipment:pIagOwW8EFBaKW3k',
      gpValue: 64000,
      description:
        'Level 20 foresight and warding staff bearing Guidance, Bless, See the Unseen, Cleanse Affliction, Dispelling Globe (ranks 4–9), Scintillating Safeguard, Truesight, Energy Aegis, Divine Inspiration, Foresight, and Overwhelming Presence.',
    },
    keyAttributeBonusSummary:
      'Permanent +1 status bonus to checks and DCs governed by each character’s class Key Attribute (applied via native status modifier stacking).',
    futureSessionPayoffs: {
      session23:
        'Unlocks the Harmonic Fault-Seal skip to collapse the planar tear past the 6-foe Axiom Faultline Tribunal (Fight 2), plus Blessed in Fight 3 and unique planar dialogue with Sorrina Westyr.',
      session24:
        'Unlocks Starstone Ward-Inversion dialogue with the Decemvirate (helping skip Fight 2) and starts the squad Blessed in the Outer Cathedral Seals (Fight 3).',
      actSeven:
        'Stabilizes reality-warping Chasm hazards in Session 25 and primes your squad Blessed entering the Level 23 Grand Finale in Session 26.',
    },
  },
};

const CHRONICLE_BOON_FLAGS: readonly ChronicleBoonFlag[] = [
  's22_boon_swords_vanguard',
  's22_boon_scrolls_foresight',
  's22_boon_spells_aegis',
];

export function activeChronicleBoon(worldFlags: readonly string[]): ChronicleBoonPathSpec | undefined {
  const flagSet = new Set(worldFlags);
  const found = CHRONICLE_BOON_FLAGS.find((flag) => flagSet.has(flag));
  return found ? SESSION_22_CHRONICLE_BOON_PATHS[found] : undefined;
}

const VALID_ATTRS: readonly AttributeKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

function isAttributeKey(value: string | undefined): value is AttributeKey {
  return Boolean(value && (VALID_ATTRS as readonly string[]).includes(value));
}

/**
 * Resolves a character's class Key Attribute directly from canonical CharacterSheet.keyAbility,
 * falling back to the highest attribute modifier on CharacterSheet.attributes if unset.
 */
export function resolveCharacterKeyAttribute(
  pc: Pick<CharacterSheet, 'keyAbility' | 'attributes'>,
): AttributeKey {
  if (isAttributeKey(pc.keyAbility)) return pc.keyAbility;
  let best: AttributeKey = 'str';
  let bestMod = pc.attributes?.str ?? -99;
  for (const attr of VALID_ATTRS.slice(1)) {
    const mod = pc.attributes?.[attr] ?? -99;
    if (mod > bestMod) {
      best = attr;
      bestMod = mod;
    }
  }
  return best;
}

/**
 * Produces standard composable PF2e EffectCheckModifier entries representing a
 * permanent +1 status bonus tied to the character's class Key Attribute.
 * Because these are typed `'status'`, the native modifier stacker automatically
 * enforces PF2e's non-stacking rule against other status bonuses (e.g., Blessed).
 */
export function buildKeyAttributeStatusModifiers(keyAttr: AttributeKey): EffectCheckModifier[] {
  const selectors: Array<EffectCheckModifier['selector']> = [
    'attack',
    'skill',
    'save',
    'perception',
  ];
  return selectors.flatMap((selector) => [
    { kind: 'check', selector, attribute: keyAttr, type: 'status', value: 1 },
    { kind: 'dc', selector, attribute: keyAttr, type: 'status', value: 1 },
  ]);
}

/**
 * Builds an encounter-start ConditionInstance using native `checkModifiers`
 * whenever the party holds one of the three Session 22 Legendary Chronicle Boons.
 */
export function buildChronicleBoonCondition(
  pc: Pick<CharacterSheet, 'keyAbility' | 'attributes'>,
  worldFlags: readonly string[],
): ConditionInstance | null {
  const boon = activeChronicleBoon(worldFlags);
  if (!boon) return null;
  const keyAttr = resolveCharacterKeyAttribute(pc);
  return {
    name: 'Chronicle Boon',
    sourceId: boon.flag,
    applicationId: `${boon.flag}:${keyAttr}`,
    checkModifiers: buildKeyAttributeStatusModifiers(keyAttr),
  };
}
