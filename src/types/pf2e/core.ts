
export type AttributeKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type SkillKey =
  | 'acrobatics'
  | 'arcana'
  | 'athletics'
  | 'crafting'
  | 'deception'
  | 'diplomacy'
  | 'intimidation'
  | 'medicine'
  | 'nature'
  | 'occultism'
  | 'performance'
  | 'religion'
  | 'society'
  | 'stealth'
  | 'survival'
  | 'thievery';

export type SaveKey = 'fortitude' | 'reflex' | 'will';

export type ProficiencyRank = 0 | 2 | 4 | 6 | 8; // U / T / E / M / L

export type DegreeOfSuccess = 'criticalFailure' | 'failure' | 'success' | 'criticalSuccess';

export type VisionType = 'normal' | 'low-light' | 'darkvision';

export type LightLevel = 'bright' | 'dim' | 'dark';

export type PfsFaction =
  | "Envoy's Alliance"
  | 'Grand Archive'
  | 'Horizon Hunters'
  | 'Radiant Oath'
  | 'Verdant Wheel'
  | 'Vigilant Seal';

export type ExplorationActivity =
  | 'Scout'
  | 'Avoid Notice'
  | 'Deception Initiative (GM)'
  | 'Solo Dancer Initiative'
  | 'Gladiator Performance Initiative'
  | 'After You (go last)'
  | 'Detect Magic'
  | 'Investigate'
  | 'Search'
  | 'Defend'
  | 'Repeat a Spell'
  | 'Follow the Expert';

export type WeaponGroup =
  | 'sword'
  | 'axe'
  | 'hammer'
  | 'flail'
  | 'knife'
  | 'bow'
  | 'spear'
  | 'polearm'
  | 'pick'
  | 'brawling'
  | 'club'
  | 'firearm'
  | 'sling'
  | 'crossbow'
  | 'dart'
  | 'shield'
  | 'bomb'
  | 'other';

export type RangerTerrain='aquatic'|'arctic'|'desert'|'forest'|'mountain'|'plains'|'sky'|'swamp'|'underground';
