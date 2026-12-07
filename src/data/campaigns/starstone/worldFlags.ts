import type { WorldFlagMetadata } from '../../../types/pf2e';
import { OPENING_WORLD_FLAGS } from './worldFlagsOpening';
import { LEDGER_WORLD_FLAGS } from './worldFlagsLedger';
import { ISLANDANDGUNWORKS_WORLD_FLAGS } from './worldFlagsIslandAndGunworks';
import { ACT_THREE_WORLD_FLAGS } from './worldFlagsActThree';
import { ACT_FOUR_WORLD_FLAGS } from './worldFlagsActFour';
import { ACT_FIVE_WORLD_FLAGS } from './worldFlagsActFive';

export const WORLD_FLAG_CATALOG: Record<string, WorldFlagMetadata> = {
  ...OPENING_WORLD_FLAGS,
  ...LEDGER_WORLD_FLAGS,
  ...ISLANDANDGUNWORKS_WORLD_FLAGS,
  ...ACT_THREE_WORLD_FLAGS,
  ...ACT_FOUR_WORLD_FLAGS,
  ...ACT_FIVE_WORLD_FLAGS,
};
