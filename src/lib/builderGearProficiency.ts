import { nativeAncestryWeaponRank } from './ancestryFeatEffects';
import { familiarCategory, type DedicationResult } from './archetypeDedications';
import { getClassWeaponRank } from './pf2eClassProgression';
import type { WeaponCatalogItem } from '../data/characterBuilder/types';
import type { ImportedFeat, ProficiencyRank, WeaponGroup } from '../types/pf2e';
import type { VersatileChoices } from './versatileHeritageChoices';

export interface WeaponRankSources {
  className: string;
  level: number;
  subclassName?: string;
  fighterWeaponGroup?: WeaponGroup;
  feats: readonly ImportedFeat[];
  versatileChoices?: VersatileChoices;
  dedications?: Pick<DedicationResult, 'familiarityGroups' | 'twoHandedMeleeFamiliarity' | 'martialWeapons'>;
}

/** The rank a new character has with a catalog weapon, from its class,
 * ancestry familiarity, general feats and archetype dedications. */
export function builderWeaponRank(item: WeaponCatalogItem, from: WeaponRankSources): ProficiencyRank {
  const { className, level, subclassName, fighterWeaponGroup, dedications } = from;
  const category = dedications ? familiarCategory(dedications, item) : item.category;
  const rank = Math.max(
    getClassWeaponRank(className, level, category, item.group, fighterWeaponGroup, subclassName),
    nativeAncestryWeaponRank(className, level, item, from.feats, fighterWeaponGroup, subclassName, from.versatileChoices),
  );
  return (category === 'martial' && dedications?.martialWeapons ? Math.max(rank, 2) : rank) as ProficiencyRank;
}
