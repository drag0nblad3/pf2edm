/**
 * Compatibility re-export for the promoted Companion, Construct, Eidolon, Familiar & Class Entity sprite atlas.
 * Canonical live modules:
 * - `src/data/companionSpriteMetadata.ts` (pure metadata & URI helpers)
 * - `src/lib/companionSpriteMatcher.ts` (deterministic sprite matching)
 * - `src/data/companionSpriteAtlas.ts` (browser 4x4 sheet slicer + cutout cache)
 */
export {
  COMPANION_SPRITE_SHEETS as COMPANION_HOLDING_SHEETS,
  COMPANION_SPRITE_LIST as COMPANION_HOLDING_SPRITES,
  type CompanionSheetId as CompanionHoldingSheetId,
  type CompanionSpriteSize as HoldingEntitySize,
  type CompanionSheetDef as CompanionHoldingSheetDef,
  type CompanionSpriteCell as CompanionHoldingSpriteCell,
} from '../companionSpriteAtlas';
