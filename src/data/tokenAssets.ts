export { FULLBODY_TOKEN_ASSETS, NPC_GENERATED_PORTRAITS } from './tokenAssetCatalog';
export { FUTURE_SESSION_BATTLEMAPS, CHAPTER_BATTLEMAP_PREVIEWS, resolveBattlemapAsset } from './battlemapAssets';
export { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from './tokenAssetResolver';
export { resolveRequestedTokenAsset } from './requestedTokenAssets';
export {
  ENEMY_SPRITE_MAP,
  ENEMY_SPRITE_ENTRIES,
  lookupEnemySprite,
  resolveEnemySpriteUrl,
  auditEnemySprites,
  auditPlacedEnemySprites,
  type EnemySpriteAssetKey,
  type EnemySpriteCatalogKey,
  type EnemySpriteCoverage,
  type EnemySpriteEntry,
  type EnemySpriteSheetCell,
  type EnemySpriteAuditCreature,
  type EnemySpriteAuditReport,
  type PlacedEnemySpriteAudit,
  type PlacedEnemySpriteSource,
} from './enemySpriteMap';
export {
  BESTIARY_SPRITE_URI_PREFIX,
  BESTIARY_FALLBACK_SHEET_METADATA,
  BESTIARY_FALLBACK_SPRITES,
  bestiarySpriteUri,
  isBestiarySpriteUri,
  parseBestiarySpriteUri,
  pickBestiaryVariant,
  type BestiaryFallbackSheetId,
  type BestiaryFallbackSpriteId,
  type BestiaryFallbackSheetMeta,
  type BestiaryFallbackSpriteCell,
} from './bestiaryFallbackSpriteMetadata';
