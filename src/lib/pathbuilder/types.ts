import type { FreeArchetypeRule } from '../rules/core/campaignArchetypePolicy';
import {
  ClericDoctrineChoice,
  WeaponGroup,
} from '../../types/pf2e';

export interface PathbuilderParseOptions {
  targetLevel?: number;
  /** Explicit user confirmation, not inferred from exported equipment or display names. */
  fighterWeaponGroup?: WeaponGroup;
  autoSyncLevel?: boolean;
  /** Actual user-confirmed Cleric doctrine, not a guessed export label. */
  clericDoctrine?: ClericDoctrineChoice;
  /** When true (default), audits carried gear value against PF2e starting wealth for targetLevel and clears out-of-band gear for cash. */
  auditEquipmentWealth?: boolean;
  /** Whether the campaign uses the Free Archetype variant rule. When set, the import report checks the character's archetype slots against it. */
  freeArchetype?: FreeArchetypeRule;
}
